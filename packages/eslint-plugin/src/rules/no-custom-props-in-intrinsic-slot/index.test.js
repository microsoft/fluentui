// @ts-check
const { RuleTester } = require('@typescript-eslint/rule-tester');
const path = require('path');
const rule = require('./index');

const fixtureRoot = path.resolve(__dirname, './fixtures/basic');

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: {
      project: path.join(fixtureRoot, 'tsconfig.json'),
      tsconfigRootDir: fixtureRoot,
    },
  },
});

const filename = 'src/component.tsx';

/** Shared prelude: a props type with design props (`size`, `appearance`) next to DOM props. */
const prelude = `
  import type * as React from 'react';
  import { slot, type SlotComponentType } from './slot';

  type Props = React.HTMLAttributes<HTMLDivElement> & {
    size?: 'small' | 'large';
    appearance?: 'filled' | 'outline';
  };
  declare const props: Props;
  declare const ref: React.Ref<HTMLDivElement>;
`;

ruleTester.run('no-custom-props-in-intrinsic-slot', rule, {
  valid: [
    {
      name: 'design props destructured before the spread',
      filename,
      code: `${prelude}
        const { size, appearance, ...rest } = props;
        slot.always({ ref, ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'props that a function component element type accepts are allowed',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<Props>;
        slot.always({ ...props }, { elementType: Custom });
      `,
    },
    {
      name: 'props that a forwardRef component element type accepts are allowed',
      filename,
      code: `${prelude}
        declare const Custom: React.ForwardRefExoticComponent<Props & React.RefAttributes<HTMLDivElement>>;
        slot.always({ ref, ...props }, { elementType: Custom });
      `,
    },
    {
      name: 'props that a class component element type accepts are allowed',
      filename,
      code: `${prelude}
        declare class Custom extends React.Component<Props> {}
        slot.always({ ...props }, { elementType: Custom });
      `,
    },
    {
      name: 'a prop is allowed when any member of a union props type accepts it',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ size?: string } | { appearance?: string }>;
        declare const rest: { size?: string; appearance?: string };
        slot.always({ ...rest }, { elementType: Custom });
      `,
    },
    {
      name: 'a component props index signature accepts matching props',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ [key: string]: unknown }>;
        slot.always({ ...props }, { elementType: Custom });
      `,
    },
    {
      name: 'a component element type with unknown props is not checked',
      filename,
      code: `${prelude}
        declare const Custom: React.ComponentType<any>;
        slot.always({ ...props }, { elementType: Custom });
      `,
    },
    {
      name: 'React.ElementType is not checked',
      filename,
      code: `${prelude}
        declare const elementType: React.ElementType;
        slot.always({ ...props }, { elementType });
      `,
    },
    {
      name: 'a generic component whose props type is a type parameter is not checked',
      filename,
      code: `${prelude}
        declare function Custom<P>(props: P): null;
        slot.always({ ...props }, { elementType: Custom });
      `,
    },
    {
      name: 'a component whose props depend on a type parameter of the enclosing function is not checked',
      filename,
      code: `${prelude}
        function useWrapper<P extends object>(wrapperProps: P & { appearance?: string }) {
          const Custom: React.FC<P & { id?: string }> = () => null;
          return slot.always({ ...wrapperProps }, { elementType: Custom });
        }
      `,
    },
    {
      name: 'a class component takes its props from the instance, whatever its constructor parameters are',
      filename,
      code: `${prelude}
        declare class Label extends React.Component<Props> {
          constructor();
        }
        slot.always({ ...props }, { elementType: Label });
      `,
    },
    {
      name: 'a component number index signature accepts numeric props',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ [index: number]: string }>;
        declare const rest: { 0: string; 1.5: string };
        slot.always({ ...rest }, { elementType: Custom });
      `,
    },
    {
      name: 'a component element type with an "as" that can be a component is not checked',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<React.HTMLAttributes<HTMLDivElement>>;
        declare const rest: Props & { as?: React.ComponentType };
        slot.always({ ...rest }, { elementType: Custom });
      `,
    },
    {
      name: 'an object rest binding without design props is allowed',
      filename,
      code: `${prelude}
        const { size, appearance, ...rest } = props;
        slot.always(rest, { elementType: 'div' });
      `,
    },
    {
      name: 'React FunctionComponent statics of a spread resolved slot are not checked',
      filename,
      code: `${prelude}
        declare const resolved: SlotComponentType<React.HTMLAttributes<HTMLDivElement>>;
        slot.always({ ...resolved }, { elementType: 'div' });
      `,
    },
    {
      name: 'a generic polymorphic component element type is not checked',
      filename,
      code: `${prelude}
        type JSXIntrinsicElement<As extends keyof React.JSX.IntrinsicElements> = React.JSX.IntrinsicElements[As];
        declare function Primitive<As extends keyof React.JSX.IntrinsicElements = 'div'>(
          props: { as?: As } & JSXIntrinsicElement<As>,
        ): null;
        declare const linkProps: React.AnchorHTMLAttributes<HTMLAnchorElement>;
        slot.always({ ...linkProps, as: 'a' }, { elementType: Primitive });
      `,
    },
    {
      name: 'an iterator copied by an object rest binding makes the value a children shorthand',
      filename,
      code: `${prelude}
        declare const value: { size: 'small'; appearance: 'filled'; [Symbol.iterator](): Iterator<string> };
        const { size, ...rest } = value;
        slot.always(rest, { elementType: 'div' });
      `,
    },
    {
      name: 'no spread',
      filename,
      code: `${prelude}
        slot.always({ ref, role: 'group' }, { elementType: 'div' });
      `,
    },
    {
      name: 'data-* attributes, aria-* attributes and "as" are allowed',
      filename,
      code: `${prelude}
        declare const rest: { 'data-foo'?: string; 'aria-label'?: string; as?: 'div' };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'a key set after the spread overrides the spread value',
      filename,
      code: `${prelude}
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { size?: string };
        slot.always({ ...rest, size: undefined }, { elementType: 'div' });
      `,
    },
    {
      name: 'a later spread with a required key overrides the earlier spread value',
      filename,
      code: `${prelude}
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { size?: string };
        declare const overrides: { size: undefined };
        slot.always({ ...rest, ...overrides }, { elementType: 'div' });
      `,
    },
    {
      name: 'symbol-keyed props are ignored',
      filename,
      code: `${prelude}
        declare const marker: unique symbol;
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { [marker]?: string };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'props typed as never are ignored',
      filename,
      code: `${prelude}
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { size?: never };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'a prop valid on one of several tags is allowed',
      filename,
      code: `${prelude}
        declare const rest: React.ButtonHTMLAttributes<HTMLButtonElement>;
        declare const elementType: 'a' | 'button';
        slot.always({ ...rest }, { elementType });
      `,
    },
    {
      name: 'value that is not an object literal is not checked',
      filename,
      code: `${prelude}
        slot.always(props, { elementType: 'div' });
      `,
    },
    {
      name: 'a prop valid on the tag that "as" selects is allowed',
      filename,
      code: `${prelude}
        declare const rest: { as: 'a'; href: string };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'an optional "as" keeps the base tag and adds the alternate tag',
      filename,
      code: `${prelude}
        declare const rest: React.HTMLAttributes<HTMLElement> & { as?: 'a'; href?: string };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'an explicit "as" key selects the tag',
      filename,
      code: `${prelude}
        declare const rest: React.AnchorHTMLAttributes<HTMLAnchorElement>;
        slot.always({ ...rest, as: 'a' as const }, { elementType: 'div' });
      `,
    },
    {
      name: '"as" that can be a component is not checked',
      filename,
      code: `${prelude}
        declare const rest: Props & { as?: 'a' | React.ComponentType };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'an "as" from defaultProps selects the tag unless a later value overrides it',
      filename,
      code: `${prelude}
        declare const rest: { href?: string };
        slot.always({ ...rest }, { elementType: 'div', defaultProps: { as: 'a' } });
      `,
    },
    {
      name: 'an optional "as" in a spread keeps the defaultProps "as" possible',
      filename,
      code: `${prelude}
        declare const rest: { as?: 'span'; href?: string };
        slot.always({ ...rest }, { elementType: 'div', defaultProps: { as: 'a' } });
      `,
    },
    {
      name: 'a computed string-literal "as" key selects the tag',
      filename,
      code: `${prelude}
        declare const rest: { href: string };
        slot.always({ ...rest, ['as']: 'a' }, { elementType: 'div' });
      `,
    },
    {
      name: 'the falsy branch of a conditional spread adds no props',
      filename,
      code: `${prelude}
        declare const enabled: boolean;
        declare const label: string;
        declare const count: number;
        slot.always({ ...(enabled && { title: 'Help' }) }, { elementType: 'div' });
        slot.always({ ...(label && { title: label }) }, { elementType: 'div' });
        slot.always({ ...(count && { tabIndex: count }) }, { elementType: 'div' });
      `,
    },
    {
      name: 'defaultProps from a spread in the options select the tag',
      filename,
      code: `${prelude}
        const opts = { defaultProps: { as: 'a' as const } };
        declare const rest: { href: string };
        slot.always({ ...rest }, { elementType: 'div', ...opts });
      `,
    },
    {
      name: 'an optional defaultProps in an options spread keeps the earlier options possible',
      filename,
      code: `${prelude}
        declare const opts: { defaultProps?: { as: 'span' } };
        declare const rest: { href?: string };
        slot.always({ ...rest }, { elementType: 'div', defaultProps: { as: 'a' }, ...opts });
      `,
    },
    {
      name: 'an elementType from a spread in the options replaces the earlier one',
      filename,
      code: `${prelude}
        declare const opts: { elementType: 'a' };
        declare const rest: { href: string };
        slot.always({ ...rest }, { elementType: 'div', ...opts });
      `,
    },
    {
      name: 'the falsy branch of a conditional options spread keeps the earlier elementType',
      filename,
      code: `${prelude}
        declare const enabled: boolean;
        declare const rest: { href: string };
        slot.always({ ...rest }, { elementType: 'a', ...(enabled && { elementType: 'div' as const }) });
        slot.always({ ...rest }, { elementType: 'a', ...(enabled && { defaultProps: { as: 'div' as const } }) });
      `,
    },
    {
      name: 'an options spread with a string index signature may set any option',
      filename,
      code: `${prelude}
        const opts: Record<string, unknown> = { defaultProps: { as: 'a' } };
        declare const rest: { href: string };
        slot.always({ ...rest }, { elementType: 'div', ...opts });
      `,
    },
    {
      name: 'a defaultProps spread with a string index signature may set "as"',
      filename,
      code: `${prelude}
        declare const anchor: Record<string, 'a'>;
        declare const extra: Record<string, string>;
        declare const rest: { href: string };
        slot.always({ ...rest }, { elementType: 'div', defaultProps: { ...anchor } });
        slot.always({ ...rest }, { elementType: 'div', defaultProps: { ...extra } });
      `,
    },
    {
      name: 'a computed key of a constant "as" selects the tag',
      filename,
      code: `${prelude}
        const k = 'as' as const;
        declare const rest: { href: string };
        slot.always({ ...rest, [k]: 'a' }, { elementType: 'div' });
      `,
    },
    {
      name: 'a computed key that may be "as" is not checked',
      filename,
      code: `${prelude}
        declare const k: string;
        declare const rest: { href: string };
        slot.always({ ...rest, [k]: 'a' }, { elementType: 'div' });
      `,
    },
    {
      name: 'options spread of an unknown type is not checked',
      filename,
      code: `${prelude}
        declare const opts: any;
        slot.always({ ...props }, { elementType: 'div', ...opts });
      `,
    },
    {
      name: 'unknown defaultProps stay unknown unless the value sets a known "as"',
      filename,
      code: `${prelude}
        declare const opts: any;
        declare const k: string;
        declare const optionalAs: { as?: 'span' };
        declare const Component: React.ComponentType;
        slot.always({ ...props }, { ...opts, elementType: 'div' });
        slot.always({ ...props, ...optionalAs }, { ...opts, elementType: 'div' });
        slot.always({ ...props, as: Component }, { ...opts, elementType: 'div' });
        slot.always({ ...props, as: 'div', [k]: 'a' }, { ...opts, elementType: 'div' });
      `,
    },
    {
      name: 'symbol-keyed props are not DOM attributes',
      filename,
      code: `${prelude}
        declare const sym: unique symbol;
        declare const rest: React.HTMLAttributes<HTMLDivElement> & {
          [sym]: string;
          [Symbol.iterator]?: () => Iterator<string>;
        } & Record<typeof sym, string>;
        slot.always({ ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'a required key in a later spread overrides the earlier spread value',
      filename,
      code: `${prelude}
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { size?: string };
        declare const reset: { size: undefined };
        declare const removed: { size: never };
        slot.always({ ...rest, ...reset }, { elementType: 'div' });
        slot.always({ ...rest, ...removed }, { elementType: 'div' });
        slot.always({ ...rest, ...{ size: undefined } }, { elementType: 'div' });
      `,
    },
    {
      name: 'a required null key in a later spread overrides the earlier spread value and is not rendered',
      filename,
      code: `${prelude}
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { size: string };
        declare const reset: { size: null };
        slot.always({ ...rest, ...reset }, { elementType: 'div' });
        slot.always({ ...rest, ...{ size: null } }, { elementType: 'div' });
      `,
    },
    {
      name: 'own class fields and object literal getters in a later spread override the earlier spread value',
      filename,
      code: `${prelude}
        class Reset {
          customProp: undefined = undefined;
          constructor(public size: undefined) {}
        }
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { customProp: string; size: string };
        slot.always({ ...rest, ...new Reset(undefined) }, { elementType: 'div' });
        slot.always(
          { ...rest, ...{ get customProp(): undefined { return undefined; }, size: undefined } },
          { elementType: 'div' },
        );
      `,
    },
    {
      name: 'class prototype methods and accessors are not copied by a spread',
      filename,
      code: `${prelude}
        class AsGetter {
          get as(): 'div' {
            return 'div';
          }
          customProp(): string {
            return '';
          }
        }
        declare const rest: React.AnchorHTMLAttributes<HTMLAnchorElement>;
        slot.always({ ...rest, ...new AsGetter() }, { elementType: 'a' });
      `,
    },
    {
      name: 'private identifier class fields are not copied by a spread',
      filename,
      code: `${prelude}
        class Fields {
          title = 'ok';
          #cache = 1;
        }
        slot.always({ ...new Fields() }, { elementType: 'div' });
      `,
    },
    {
      name: 'object literal setter-only accessors spread as undefined',
      filename,
      code: `${prelude}
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { customProp: string };
        slot.always({ ...{ set size(value: string) {} } }, { elementType: 'div' });
        slot.always({ ...rest, ...{ set customProp(value: string) {} } }, { elementType: 'div' });
      `,
    },
    {
      name: 'object literal accessors with a getter spread the getter type',
      filename,
      code: `${prelude}
        declare const rest: { href: string };
        slot.always(
          { ...rest, ...{ get as(): 'a' { return 'a'; }, set as(value: 'a') {} } },
          { elementType: 'div' },
        );
      `,
    },
    {
      name: 'declare class fields in a later spread may leave the earlier value in place',
      filename,
      code: `${prelude}
        class AsDiv {
          declare as: 'div';
        }
        declare const rest: { href: string };
        slot.always({ ...rest, ...new AsDiv() }, { elementType: 'a' });
      `,
    },
    {
      name: 'ambient class fields in a later spread override the earlier spread value',
      filename,
      code: `${prelude}
        declare class Reset {
          customProp: undefined;
        }
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { customProp: string };
        slot.always({ ...rest, ...new Reset() }, { elementType: 'div' });
      `,
    },
    {
      name: 'uninitialized class fields in a later spread override the earlier spread value with useDefineForClassFields',
      filename,
      languageOptions: {
        parserOptions: {
          project: path.join(fixtureRoot, 'tsconfig.define-class-fields.json'),
          tsconfigRootDir: fixtureRoot,
        },
      },
      code: `${prelude}
        class Reset {
          customProp: undefined;
        }
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { customProp: string };
        slot.always({ ...rest, ...new Reset() }, { elementType: 'div' });
      `,
    },
    {
      name: 'an explicit getter `as` selects the tag',
      filename,
      code: `${prelude}
        declare const rest: { href: string };
        slot.always({ ...rest, get as(): 'a' { return 'a'; } }, { elementType: 'div' });
      `,
    },
    {
      name: 'a render function child decides which props reach the DOM',
      filename,
      code: `${prelude}
        declare const rest: { appearance: 'filled' };
        slot.always({ ...rest, children: () => null }, { elementType: 'div' });
      `,
    },
    {
      name: 'a render function child from a spread decides which props reach the DOM',
      filename,
      code: `${prelude}
        declare const rest: { appearance: 'filled'; children: (C: unknown, p: unknown) => React.ReactNode };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'an explicit iterator makes the value a children shorthand',
      filename,
      code: `${prelude}
        declare const rest: { appearance: 'filled' };
        slot.always({ ...rest, *[Symbol.iterator]() { yield 'text'; } }, { elementType: 'div' });
      `,
    },
    {
      name: 'an iterator copied by a spread makes the value a children shorthand',
      filename,
      code: `${prelude}
        declare const rest: { appearance: 'filled'; [Symbol.iterator](): Iterator<string> };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'a spread React element makes the value a children shorthand',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }>;
        slot.always({ ...element }, { elementType: 'div' });
      `,
    },
    {
      name: 'a spread JSX element makes the value a children shorthand',
      filename,
      code: `${prelude}
        declare const element: React.JSX.Element;
        slot.always({ ...element }, { elementType: 'div' });
      `,
    },
    {
      name: 'a component element type that is an unresolved type parameter is not checked',
      filename,
      code: `${prelude}
        function useWrapper<C extends React.ComponentType<{ id?: string }>>(
          Custom: C,
          wrapperProps: { id?: string; appearance?: string },
        ) {
          // C may be instantiated with a component that also accepts appearance.
          return slot.always({ ...wrapperProps }, { elementType: Custom });
        }
      `,
    },
    {
      name: 'props that a concrete key-remapped mapped props type accepts are allowed',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ [K in 'id' | 'title' as \`input-\${K}\`]?: string }>;
        declare const rest: { 'input-id'?: string; 'input-title'?: string };
        slot.always({ ...rest }, { elementType: Custom });
      `,
    },
    {
      name: 'a function component with a rest props parameter accepts the props of its first argument',
      filename,
      code: `${prelude}
        function Custom(...[componentProps]: [Props]) {
          return null;
        }
        slot.always({ ...props }, { elementType: Custom });
      `,
    },
    {
      name: 'the object rest of an intersection with a JSX element keeps its $$typeof, so the value is a children shorthand',
      filename,
      code: `${prelude}
        declare const element: React.JSX.Element & { meta?: string };
        const { key, ...rest } = element;
        slot.always(rest, { elementType: 'div' });
      `,
    },
    {
      name: 'the object rest of a JSX element keeps its $$typeof, so the value is a children shorthand',
      filename,
      code: `${prelude}
        const { key, ...rest } = <div />;
        slot.always(rest, { elementType: 'div' });
      `,
    },
    {
      name: 'the object rest of an alias of React.ReactElement keeps its $$typeof, so the value is a children shorthand',
      filename,
      code: `${prelude}
        type JSXElement = React.ReactElement<any, any>;
        declare const element: JSXElement;
        const { key, ...rest } = element;
        slot.always(rest, { elementType: 'div' });
      `,
    },
    {
      name: 'a spread object rest of a JSX element keeps its $$typeof, so the value is a children shorthand',
      filename,
      code: `${prelude}
        const { key, ...rest } = <div />;
        slot.always({ ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'the object rest of the object rest of a React element keeps its $$typeof, so the value is a children shorthand',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement & { meta?: string; tracking?: string };
        const { meta, ...first } = element;
        const { tracking, ...second } = first;
        const { key, ...third } = second;
        slot.always(second, { elementType: 'div' });
        slot.always({ ...third, children: 'text' }, { elementType: 'span' });
      `,
    },
    {
      name: 'cyclic object rest bindings are not followed forever',
      filename,
      code: `${prelude}
        // @ts-ignore
        var { a, ...x } = y;
        // @ts-ignore
        var { b, ...y } = x;
        slot.always(x, { elementType: 'div' });
      `,
    },
    {
      name: 'props that an instantiated generic key-remapped mapped props type accepts are allowed',
      filename,
      code: `${prelude}
        type Prefix<T> = { [K in keyof T as \`input-\${string & K}\`]?: T[K] };
        declare const Custom: React.FC<Prefix<{ id: string }>>;
        declare const rest: { 'input-id'?: string };
        slot.always({ ...rest }, { elementType: Custom });
      `,
    },
    {
      name: 'props that a finite conditional key-remapped mapped props type accepts are allowed',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ [K in 'id' | 'internal' as K extends 'internal' ? never : K]?: string }>;
        declare const rest: { id?: string };
        slot.always({ ...rest }, { elementType: Custom });
      `,
    },
    {
      name: 'a component whose key-remapped mapped props depend on an unresolved type parameter is not checked',
      filename,
      code: `${prelude}
        type Prefix<T> = { [K in keyof T as \`input-\${string & K}\`]?: T[K] };
        function useWrapper<T extends { id: string }>(wrapperProps: { 'input-id'?: string; calendar?: object }) {
          const Custom: React.FC<Prefix<T>> = () => null;
          return slot.always({ ...wrapperProps }, { elementType: Custom });
        }
      `,
    },
    {
      name: 'a component whose key remapping references an unresolved outer type parameter is not checked',
      filename,
      code: `${prelude}
        type Prefix<T, P extends string> = { [K in keyof T as \`\${P}-\${string & K}\`]?: T[K] };
        function useWrapper<P extends string>(wrapperProps: { 'input-id'?: string; calendar?: object }) {
          const Custom: React.FC<Prefix<{ id: string }, P>> = () => null;
          return slot.always({ ...wrapperProps }, { elementType: Custom });
        }
      `,
    },
    {
      name: 'a component template literal index signature accepts matching props',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ [key: \`on\${string}\`]: unknown; [key: \`item-\${number}\`]: string }>;
        declare const rest: { onOpen: () => void; on: string; 'item-1': string; 'item-1.5': string };
        slot.always({ ...rest }, { elementType: Custom });
      `,
    },
    {
      name: 'a component index signature with a key type that cannot be decided accepts props it may match',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ [key: Uppercase<string>]: unknown }>;
        declare const Other: React.FC<{ [key: \`\${Uppercase<string>}-x\`]: unknown }>;
        declare const rest: { 'A-x': string; 'a-x': string; calendar: object };
        slot.always({ ...rest }, { elementType: Custom });
        const { calendar, ...restOfRest } = rest;
        slot.always({ ...restOfRest }, { elementType: Other });
      `,
    },
    {
      name: 'a computed key of a template literal type that may be "as" is not checked',
      filename,
      code: `${prelude}
        declare const k: \`a\${string}\`;
        declare const rest: { href: string };
        slot.always({ ...rest, [k]: 'a' }, { elementType: 'div' });
      `,
    },
    {
      name: 'a spread React element after a spread React element keeps the value a children shorthand',
      filename,
      code: `${prelude}
        declare const element: React.JSX.Element;
        declare const other: React.ReactElement<{ appearance: 'filled' }>;
        slot.always({ ...element, ...other }, { elementType: 'div' });
      `,
    },
    {
      name: 'a spread React element after a spread React portal or its object rest restores the children shorthand',
      filename,
      code: `${prelude}
        declare const element: React.JSX.Element;
        declare const portal: React.ReactPortal;
        const { key, ...restOfPortal } = portal;
        slot.always({ ...portal, ...element, ...props }, { elementType: 'div' });
        slot.always({ ...restOfPortal, ...element, ...props }, { elementType: 'div' });
      `,
    },
    {
      name: 'the object rest of a union of a React portal and an object whose type and props are never does not set them',
      filename,
      code: `${prelude}
        type Source = React.ReactPortal | { id: string; props?: never; type?: never };
        declare const source: Source;
        const { ...rest } = source;
        slot.always({ ...rest }, { elementType: 'span' });
      `,
    },
    {
      name: 'a later spread React element restores the children shorthand after a computed key that may be $$typeof',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const extras: { appearance?: string };
        declare const key: '$$typeof' | 'title';
        slot.always({ ...element, ...extras, [key]: undefined, ...element }, { elementType: 'div' });
      `,
    },
    {
      name: 'the object rest of a generic discriminated union narrowed to its React element branch keeps its $$typeof, so the value is a children shorthand',
      filename,
      code: `${prelude}
        type Tagged<K extends string> = { kind: K };
        type Source = (React.ReactPortal & Tagged<'portal'>) | (React.ReactElement & Tagged<'element'>);
        declare const source: Source;
        const { children, ...rest } = source;
        if (rest.kind === 'element') {
          slot.always({ ...rest }, { elementType: 'span' });
        }
      `,
    },
    {
      name: 'the object rest of an object rest of a generic discriminated union narrowed to its React element branch keeps its $$typeof',
      filename,
      code: `${prelude}
        type Tagged<K extends string> = { kind: K };
        type Source = (React.ReactPortal & Tagged<'portal'>) | (React.ReactElement & Tagged<'element'>);
        declare const source: Source;
        const { children, ...first } = source;
        const { key, ...second } = first;
        if (second.kind === 'element') {
          slot.always({ ...second }, { elementType: 'span' });
        }
      `,
    },
    {
      name: 'an object rest of a React element used before it is reassigned keeps its $$typeof there',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement;
        let { key, ...rest } = element;
        slot.always({ ...rest, children: 'text' }, { elementType: 'span' });
        rest = { type: 'div', props: {} };
      `,
    },
    {
      name: 'an object rest of a React portal reassigned before its use does not replace the $$typeof of an earlier spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal;
        declare const plain: Omit<React.ReactPortal, 'key'>;
        const { size, appearance, ...rest } = props;
        let { key, ...restOfPortal } = portal;
        restOfPortal = plain;
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'an object rest of a React portal reassigned before its use to a copy with an explicit $$typeof does not replace the $$typeof of an earlier spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal;
        const { size, appearance, ...rest } = props;
        let { key, ...restOfPortal } = portal;
        restOfPortal = { ...restOfPortal, $$typeof: undefined };
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'an object rest of a React portal reassigned before its use to itself and another value does not replace the $$typeof of an earlier spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal;
        declare const plain: Omit<React.ReactPortal, 'key'>;
        const { size, appearance, ...rest } = props;
        let { key, ...restOfPortal } = portal;
        restOfPortal = restOfPortal && plain;
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'an object rest of a React portal reassigned before its use to a conditional on itself that results in another value does not replace the $$typeof of an earlier spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal;
        declare const plain: Omit<React.ReactPortal, 'key'>;
        const { size, appearance, ...rest } = props;
        let { key, ...restOfPortal } = portal;
        restOfPortal = restOfPortal ? plain : restOfPortal;
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
      `,
    },
    {
      name: 'an object rest of a React portal reassigned to a copy of itself still does not set its inherited type or props',
      filename,
      code: `${prelude}
        declare const portal: React.ReactPortal;
        let { key, ...restOfPortal } = portal;
        restOfPortal = { ...restOfPortal, children: 'text' };
        slot.always({ ...restOfPortal }, { elementType: 'div' });
      `,
    },
    ...['restOfPortal || plain', 'restOfPortal ?? plain', 'restOfPortal ? restOfPortal : plain'].map(value => ({
      name: `an object rest of a React portal reassigned to \`${value}\` still does not set its inherited type or props`,
      filename,
      code: `${prelude}
        declare const portal: React.ReactPortal;
        declare const plain: Omit<React.ReactPortal, 'key'>;
        let { key, ...restOfPortal } = portal;
        restOfPortal = ${value};
        slot.always({ ...restOfPortal }, { elementType: 'div' });
      `,
    })),
  ],
  invalid: [
    ...['plain', 'restOfPortal && plain', 'restOfPortal ? plain : restOfPortal', 'replace ? plain : restOfPortal'].map(
      value => ({
        name: `an object rest of a React portal reassigned to \`${value}\` may set type or props`,
        filename,
        code: `${prelude}
        declare const portal: React.ReactPortal;
        declare const plain: Omit<React.ReactPortal, 'key'>;
        declare const replace: boolean;
        let { key, ...restOfPortal } = portal;
        restOfPortal = ${value};
        slot.always({ ...restOfPortal }, { elementType: 'div' });
      `,
        errors: [
          { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
        ],
      }),
    ),
    {
      name: 'an object rest of a React portal reassigned to a copy of itself that sets type or props sets them',
      filename,
      code: `${prelude}
        declare const portal: React.ReactPortal;
        let { key, ...restOfPortal } = portal;
        restOfPortal = { ...restOfPortal, props: {}, type: 'span' };
        slot.always({ ...restOfPortal }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'an object rest of a React portal reassigned before its use to either itself or another value may still replace the $$typeof of an earlier spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal;
        declare const plain: Omit<React.ReactPortal, 'key'>;
        declare const replace: boolean;
        const { size, ...rest } = props;
        let { key, ...restOfPortal } = portal;
        restOfPortal = replace ? plain : restOfPortal;
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    ...['restOfPortal || plain', 'plain && restOfPortal', 'restOfPortal ? restOfPortal : plain'].map(value => ({
      name: `an object rest of a React portal reassigned before its use to \`${value}\` may still replace the $$typeof of an earlier spread React element`,
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal;
        declare const plain: Omit<React.ReactPortal, 'key'>;
        const { size, ...rest } = props;
        let { key, ...restOfPortal } = portal;
        restOfPortal = ${value};
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    })),
    {
      name: 'an object rest of a React portal reassigned before its use to a copy of itself may still replace the $$typeof of an earlier spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal;
        const { size, ...rest } = props;
        let { key, ...restOfPortal } = portal;
        restOfPortal = { ...restOfPortal, children: 'text' };
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'an object rest of a React portal conditionally reassigned before its use may still replace the $$typeof of an earlier spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal;
        declare const plain: Omit<React.ReactPortal, 'key'>;
        declare const replace: boolean;
        const { size, ...rest } = props;
        let { key, ...restOfPortal } = portal;
        if (replace) {
          restOfPortal = plain;
        }
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'a computed key that may be $$typeof may replace the $$typeof of a spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const extras: { appearance?: string };
        declare const key: '$$typeof' | 'title';
        slot.always({ ...element, ...extras, [key]: undefined }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'the object rest of a discriminated union narrowed to its React portal branch does not set type or props',
      filename,
      code: `${prelude}
        type Source = (React.ReactPortal & { kind: 'portal' }) | { kind: 'other'; props: object; type: string };
        declare const source: Source;
        const { ...rest } = source;
        if (rest.kind === 'portal') {
          slot.always({ ...rest }, { elementType: 'span' });
        }
      `,
      errors: [{ messageId: 'customProps', data: { names: '`kind`', tags: 'span', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'the object rest of a generic discriminated union narrowed to its React portal branch does not set type or props',
      filename,
      code: `${prelude}
        type Tagged<K extends string> = { kind: K };
        type Source = (React.ReactPortal & Tagged<'portal'>) | (React.ReactElement & Tagged<'element'>);
        declare const source: Source;
        const { children, ...rest } = source;
        if (rest.kind === 'portal') {
          slot.always({ ...rest }, { elementType: 'span' });
        }
      `,
      errors: [{ messageId: 'customProps', data: { names: '`kind`', tags: 'span', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'a computed destructured key that may be $$typeof may remove the marker of the object rest of a React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'> & { $$typeof: symbol; meta?: string };
        declare const field: '$$typeof' | 'key';
        const { [field]: ignored, ...rest } = element;
        slot.always({ ...rest }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`meta`, `props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a reassigned object rest of a React element may no longer have its $$typeof',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement;
        let { key, ...rest } = element;
        rest = { type: 'div', props: {} };
        slot.always({ ...rest, children: 'text' }, { elementType: 'span' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'span', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'an object rest of a React element reassigned later in a loop may no longer have its $$typeof',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement;
        declare const items: string[];
        let { key, ...rest } = element;
        for (const item of items) {
          slot.always({ ...rest, children: item }, { elementType: 'span' });
          rest = { type: 'div', props: {} };
        }
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'span', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'an object rest of a React portal used before it is reassigned replaces the $$typeof of an earlier spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal;
        const { size, ...rest } = props;
        let { key, ...restOfPortal } = portal;
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
        restOfPortal = { ...restOfPortal };
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'the object rest of an object rest of a generic discriminated union narrowed to its React portal branch does not set type or props',
      filename,
      code: `${prelude}
        type Tagged<K extends string> = { kind: K };
        type Source = (React.ReactPortal & Tagged<'portal'>) | (React.ReactElement & Tagged<'element'>);
        declare const source: Source;
        const { children, ...first } = source;
        const { key, ...second } = first;
        if (second.kind === 'portal') {
          slot.always({ ...second }, { elementType: 'span' });
        }
      `,
      errors: [{ messageId: 'customProps', data: { names: '`kind`', tags: 'span', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'the object rest of a reassigned object rest of a React element may not have its $$typeof',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement & { meta?: string };
        let { key, ...first } = element;
        first = { type: 'div', props: {}, meta: 'a' };
        const { meta, ...second } = first;
        slot.always(second, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'a chained object rest that destructures $$typeof at any link is a props object',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement & { $$typeof: symbol; meta?: string };
        const { meta, ...first } = element;
        const { $$typeof, ...second } = first;
        slot.always(second, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'a chained object rest whose source is not a rest binding is checked',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement & { meta?: string };
        const { key, ...first } = element;
        const copy = first;
        const { meta, ...second } = copy;
        slot.always(second, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'the object rest of a generic discriminated union with compatible shared tags keeps both branches',
      filename,
      code: `${prelude}
        type Tagged<K extends string> = { kind: K };
        type Source = (React.ReactPortal & Tagged<'node'>) | (React.ReactElement & Tagged<string>);
        declare const source: Source;
        const { children, ...rest } = source;
        if (rest.kind === 'node') {
          slot.always({ ...rest }, { elementType: 'span' });
        }
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`kind`, `props`, `type`', tags: 'span', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'the object rest of a generic union narrowed to a partially overlapping tag keeps the branch that may share it',
      filename,
      code: `${prelude}
        type Tagged<K extends string> = { kind: K };
        type Source = (React.ReactPortal & Tagged<'portal' | 'both'>) | (React.ReactElement & Tagged<'both' | 'element'>);
        declare const source: Source;
        const { children, ...rest } = source;
        declare function isPortalish(value: unknown): value is Tagged<'portal' | 'both'>;
        if (isPortalish(rest)) {
          slot.always({ ...rest }, { elementType: 'span' });
        }
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`kind`, `props`, `type`', tags: 'span', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'the object rest of a generic union narrowed to a tag keeps a branch whose tag is void',
      filename,
      code: `${prelude}
        type Tagged<K> = { kind: K };
        const getElementKind: () => void = () => 'portal';
        type Source = (React.ReactPortal & Tagged<'portal'>) | (React.ReactElement & Tagged<ReturnType<typeof getElementKind>>);
        declare const source: Source;
        const { children, ...rest } = source;
        declare function isPortal(value: unknown): value is Tagged<'portal'>;
        if (isPortal(rest)) {
          slot.always({ ...rest }, { elementType: 'span' });
        }
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`kind`, `props`, `type`', tags: 'span', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a component template literal index signature does not accept props that do not match it',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ [key: \`on\${string}\`]: unknown; [key: \`item-\${number}\`]: string }>;
        declare const rest: { onOpen: () => void; open: boolean; 'item-1': string; 'item-x': string };
        slot.always({ ...rest }, { elementType: Custom });
      `,
      errors: [
        {
          messageId: 'customComponentProps',
          data: { names: '`item-x`, `open`', tags: 'Custom', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a computed key of a template literal type that cannot be "as" is ignored',
      filename,
      code: `${prelude}
        declare const k: \`x\${string}\`;
        slot.always({ ...props, [k]: 'a' }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a spread React portal is not a valid element and does not set its inherited type or props, so custom props are checked',
      filename,
      code: `${prelude}
        declare const portal: React.ReactPortal;
        const { size, ...rest } = props;
        const { key, ...restOfPortal } = portal;
        slot.always({ ...portal, ...rest }, { elementType: 'div' });
        slot.always({ ...restOfPortal, ...rest }, { elementType: 'div' });
        declare const customPortal: React.ReactPortal & { appearance: 'filled' };
        slot.always({ ...customPortal }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'a spread React portal or its object rest replaces the $$typeof of an earlier spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal;
        const { size, ...rest } = props;
        const { key, ...restOfPortal } = portal;
        slot.always({ ...element, ...portal, ...rest }, { elementType: 'div' });
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'the object rest of a React portal with a computed destructured key that may be $$typeof may still replace the $$typeof of an earlier spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }, 'span'>;
        declare const portal: React.ReactPortal & { $$typeof: symbol };
        declare const field: '$$typeof' | 'key';
        const { size, ...rest } = props;
        const { [field]: ignored, ...restOfPortal } = portal;
        slot.always({ ...element, ...restOfPortal, ...rest }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'the object rest of a React portal that destructures $$typeof still does not set its inherited type or props',
      filename,
      code: `${prelude}
        declare const portal: React.ReactPortal & { $$typeof: symbol; appearance?: string };
        declare const Custom: React.FC<{ id?: string }>;
        const { $$typeof, ...restOfPortal } = portal;
        slot.always({ ...restOfPortal }, { elementType: 'div' });
        slot.always({ ...restOfPortal }, { elementType: Custom });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
        {
          messageId: 'customComponentProps',
          data: { names: '`appearance`', tags: 'Custom', verb: 'is', pronoun: 'it' },
        },
      ],
    },
    {
      name: 'the object rest of a union of a React portal and an object without type or props does not set them',
      filename,
      code: `${prelude}
        type Source = (React.ReactPortal & { $$typeof: symbol; appearance?: string }) | { $$typeof: symbol; id: string };
        declare const source: Source;
        const { $$typeof, ...rest } = source;
        slot.always({ ...rest }, { elementType: 'span' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`', tags: 'span', verb: 'is', pronoun: 'it' },
        },
      ],
    },
    {
      name: 'the object rest of a union of a React portal and an object that declares props sets them',
      filename,
      code: `${prelude}
        type Source = React.ReactPortal | { $$typeof: symbol; id: string; props: object };
        declare const source: Source;
        const { $$typeof, ...rest } = source;
        slot.always({ ...rest }, { elementType: 'span' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`props`', tags: 'span', verb: 'is', pronoun: 'it' },
        },
      ],
    },
    {
      name: 'the object rest of a union of a React portal and an object that declares type sets it',
      filename,
      code: `${prelude}
        type Source = React.ReactPortal | { $$typeof: symbol; id: string; type: string };
        declare const source: Source;
        const { $$typeof, ...rest } = source;
        slot.always({ ...rest }, { elementType: 'span' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`type`', tags: 'span', verb: 'is', pronoun: 'it' },
        },
      ],
    },
    {
      name: 'a spread memo component is not a React element, so its props are checked',
      filename,
      code: `${prelude}
        declare const Memo: React.MemoExoticComponent<React.FC<Props>>;
        slot.always({ ...Memo }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps' }],
    },
    {
      name: 'a spread forwardRef component is not a React element, so its props are checked',
      filename,
      code: `${prelude}
        declare const Custom: React.ForwardRefExoticComponent<Props>;
        slot.always({ ...Custom }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps' }],
    },
    {
      name: 'the object rest of a memo or forwardRef component spread with rest props is checked',
      filename,
      code: `${prelude}
        declare const Memo: React.MemoExoticComponent<React.FC<Props>>;
        declare const Custom: React.ForwardRefExoticComponent<Props>;
        const { type, ...restOfMemo } = Memo;
        const { displayName, ...restOfCustom } = Custom;
        const { size, ...restProps } = props;
        slot.always({ ...restOfMemo, ...restProps }, { elementType: 'div' });
        slot.always({ ...restOfCustom, ...restProps }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`$$typeof`, `displayName`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
        {
          messageId: 'customProps',
          data: { names: '`$$typeof`, `propTypes`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'an object rest with a symbol $$typeof that is not a React element is a props object',
      filename,
      code: `${prelude}
        type DatePickerProps = Props & { $$typeof: symbol; calendar?: object; onOpenChange?: () => void };
        declare const datePickerProps: DatePickerProps;
        const { onOpenChange, ...restOfProps } = datePickerProps;
        slot.always(restOfProps, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: {
            names: '`$$typeof`, `appearance`, `calendar`, `size`',
            tags: 'div',
            verb: 'are',
            pronoun: 'them',
          },
        },
      ],
    },
    {
      name: 'a later memo spread replaces the $$typeof of a spread React element',
      filename,
      code: `${prelude}
        declare const element: React.JSX.Element;
        declare const Memo: React.MemoExoticComponent<React.FC<Props>>;
        slot.always({ ...element, ...Memo }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps' }, { messageId: 'customProps' }],
    },
    {
      name: 'a later explicit symbol $$typeof may replace the $$typeof of a spread React element',
      filename,
      code: `${prelude}
        declare const element: React.ReactElement<{ appearance: 'filled' }>;
        declare const marker: symbol;
        slot.always({ ...element, $$typeof: marker }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'props that a concrete key-remapped mapped props type does not accept are reported',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ [K in 'id' | 'title' as \`input-\${K}\`]?: string }>;
        declare const rest: { 'input-id'?: string; calendar?: object };
        slot.always({ ...rest }, { elementType: Custom });
      `,
      errors: [
        { messageId: 'customComponentProps', data: { names: '`calendar`', tags: 'Custom', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'props that an instantiated generic key-remapped mapped props type does not accept are reported',
      filename,
      code: `${prelude}
        type Prefix<T> = { [K in keyof T as \`input-\${string & K}\`]?: T[K] };
        declare const Custom: React.FC<Prefix<{ id: string }>>;
        declare const rest: { 'input-id'?: string; id?: string; calendar?: object };
        slot.always({ ...rest }, { elementType: Custom });
      `,
      errors: [
        {
          messageId: 'customComponentProps',
          data: { names: '`calendar`, `id`', tags: 'Custom', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'props that a key remapping with a resolved outer type parameter does not accept are reported',
      filename,
      code: `${prelude}
        type Prefix<T, P extends string> = { [K in keyof T as \`\${P}-\${string & K}\`]?: T[K] };
        declare const Custom: React.FC<Prefix<{ id: string }, 'input'>>;
        declare const rest: { 'input-id'?: string; calendar?: object };
        slot.always({ ...rest }, { elementType: Custom });
      `,
      errors: [
        { messageId: 'customComponentProps', data: { names: '`calendar`', tags: 'Custom', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'props that a finite conditional key-remapped mapped props type does not accept are reported',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ [K in 'id' | 'internal' as K extends 'internal' ? never : K]?: string }>;
        declare const rest: { id?: string; internal?: string; calendar?: object };
        slot.always({ ...rest }, { elementType: Custom });
      `,
      errors: [
        {
          messageId: 'customComponentProps',
          data: { names: '`calendar`, `internal`', tags: 'Custom', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a spread object rest of a JSX element that destructures $$typeof is a props object',
      filename,
      code: `${prelude}
        const { $$typeof, ...rest } = <div /> as React.JSX.Element & { $$typeof: symbol };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'a later entry that removes $$typeof from a spread object rest of a JSX element makes it a props object',
      filename,
      code: `${prelude}
        const { key, ...rest } = <div />;
        slot.always({ ...rest, $$typeof: undefined }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'props that a function component with a rest props parameter does not accept are reported',
      filename,
      code: `${prelude}
        function Custom(...[componentProps]: [Props]) {
          return null;
        }
        declare const rest: Props & { calendar?: object };
        slot.always({ ...rest }, { elementType: Custom });
      `,
      errors: [
        { messageId: 'customComponentProps', data: { names: '`calendar`', tags: 'Custom', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'the object rest of a JSX element that destructures $$typeof is a props object',
      filename,
      code: `${prelude}
        const { $$typeof, ...rest } = <div /> as React.JSX.Element & { $$typeof: symbol };
        slot.always(rest, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`props`, `type`', tags: 'div', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'a component number index signature does not accept non-numeric or non-canonical numeric props',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ [index: number]: string }>;
        declare const rest: { 0: string; '01': string; foo: string };
        slot.always({ ...rest }, { elementType: Custom });
      `,
      errors: [
        {
          messageId: 'customComponentProps',
          data: { names: '`01`, `foo`', tags: 'Custom', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'props that a concrete mapped props type does not accept are reported',
      filename,
      code: `${prelude}
        type InputProps = Partial<Omit<React.HTMLAttributes<HTMLDivElement>, 'title'>>;
        declare const Custom: React.FC<InputProps>;
        slot.always({ ...props }, { elementType: Custom });
      `,
      errors: [
        {
          messageId: 'customComponentProps',
          data: { names: '`appearance`, `size`, `title`', tags: 'Custom', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'React FunctionComponent statics of a spread ordinary component are reported',
      filename,
      code: `${prelude}
        const Widget: React.FC = () => null;
        Widget.displayName = 'Widget';
        slot.always({ ...Widget }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`displayName`, `propTypes`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'props that the component element type does not accept are reported for an object rest binding',
      filename,
      code: `${prelude}
        type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { appearance?: 'outline' | 'underline' };
        declare const Input: React.ForwardRefExoticComponent<InputProps & React.RefAttributes<HTMLInputElement>>;
        type DatePickerProps = InputProps & {
          calendar?: object;
          open?: boolean;
          popupSurface?: object;
          positioning?: string;
          onOpenChange?: () => void;
        };
        declare const datePickerProps: DatePickerProps;
        const { onOpenChange, ...restOfProps } = datePickerProps;
        slot.always(restOfProps, { elementType: Input });
      `,
      errors: [
        {
          messageId: 'customComponentProps',
          data: {
            names: '`calendar`, `open`, `popupSurface`, `positioning`',
            tags: 'Input',
            verb: 'are',
            pronoun: 'them',
          },
        },
      ],
    },
    {
      name: 'props that a function component element type does not accept are reported',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<React.HTMLAttributes<HTMLDivElement>>;
        slot.always({ ...props }, { elementType: Custom });
      `,
      errors: [
        {
          messageId: 'customComponentProps',
          data: { names: '`appearance`, `size`', tags: 'Custom', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'props that a class component element type does not accept are reported',
      filename,
      code: `${prelude}
        declare class Custom extends React.Component<React.HTMLAttributes<HTMLDivElement>> {}
        slot.always({ ...props }, { elementType: Custom });
      `,
      errors: [
        {
          messageId: 'customComponentProps',
          data: { names: '`appearance`, `size`', tags: 'Custom', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a prop valid on neither the tag nor the component of an element type union is reported',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<{ size?: string }>;
        declare const rest: { size?: string; appearance?: string; title?: string };
        declare const elementType: 'span' | typeof Custom;
        slot.always({ ...rest }, { elementType });
      `,
      errors: [{ messageId: 'customComponentProps' }],
    },
    {
      name: 'a tag "as" does not replace a component element type',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<React.HTMLAttributes<HTMLElement>>;
        declare const rest: React.HTMLAttributes<HTMLElement> & { href?: string };
        slot.always({ ...rest, as: 'a' as const }, { elementType: Custom });
      `,
      errors: [
        { messageId: 'customComponentProps', data: { names: '`href`', tags: 'Custom', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'an object rest binding is checked like a spread',
      filename,
      code: `${prelude}
        const { size, ...rest } = props;
        slot.always(rest, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'an object rest parameter is checked like a spread',
      filename,
      code: `${prelude}
        function useCustom({ size, ...rest }: Props) {
          return slot.always(rest, { elementType: 'div' });
        }
      `,
      errors: [{ messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'an optional iterator may leave the value a props object',
      filename,
      code: `${prelude}
        declare const rest: { appearance: 'filled'; [Symbol.iterator]?: () => Iterator<string> };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'a later conditional spread may set nothing, so it does not override the earlier spread value',
      filename,
      code: `${prelude}
        declare const enabled: boolean;
        slot.always({ ...props, ...(enabled && { size: undefined }) }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a later spread with an optional key does not always override the earlier spread value',
      filename,
      code: `${prelude}
        declare const overrides: { size?: undefined };
        slot.always({ ...props, ...overrides }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'design props spread into slot.always',
      filename,
      code: `${prelude}
        slot.always({ ref, ...props }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a prop that was not destructured',
      filename,
      code: `${prelude}
        const { size, ...rest } = props;
        slot.always({ ...rest }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'slot.optional is checked too',
      filename,
      code: `${prelude}
        slot.optional({ ...props }, { elementType: 'span' });
      `,
      errors: [{ messageId: 'customProps' }],
    },
    {
      name: 'a prop valid on no tag of a union is reported',
      filename,
      code: `${prelude}
        declare const rest: React.HTMLAttributes<HTMLElement> & { disabledFocusable?: boolean };
        declare const elementType: 'a' | 'button';
        slot.always({ ...rest }, { elementType });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`disabledFocusable`', tags: 'a> | <button', verb: 'is', pronoun: 'it' },
        },
      ],
    },
    {
      name: 'a prop valid on neither the base tag nor the "as" tag is reported',
      filename,
      code: `${prelude}
        declare const rest: React.HTMLAttributes<HTMLElement> & { as?: 'a'; href?: string; size?: string };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`size`', tags: 'a> | <div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'an explicit "as" after the spread replaces a component "as" from the spread',
      filename,
      code: `${prelude}
        declare const rest: Props & { as?: React.ComponentType };
        slot.always({ ...rest, as: 'div' }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a required "as" in the value replaces the defaultProps "as"',
      filename,
      code: `${prelude}
        declare const rest: { as: 'div'; href?: string };
        slot.always({ ...rest }, { elementType: 'div', defaultProps: { as: 'a' } });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`href`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'a computed "as" key after the spread replaces a component "as" from the spread',
      filename,
      code: `${prelude}
        declare const rest: Props & { as?: React.ComponentType };
        slot.always({ ...rest, [\`as\`]: 'div' }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a computed string-literal "as" key after the spread replaces a component "as" from the spread',
      filename,
      code: `${prelude}
        declare const rest: Props & { as?: React.ComponentType };
        slot.always({ ...rest, ['as']: 'div' }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'the object branch of a conditional spread is still checked',
      filename,
      code: `${prelude}
        declare const enabled: boolean;
        slot.always({ ...(enabled && { title: 'Help', size: 'small' }) }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`size`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'an explicit defaultProps after an options spread replaces the spread one',
      filename,
      code: `${prelude}
        const opts = { defaultProps: { as: 'a' as const } };
        declare const rest: { href: string };
        slot.always({ ...rest }, { elementType: 'div', ...opts, defaultProps: {} });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`href`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'a required defaultProps in an options spread replaces the earlier one',
      filename,
      code: `${prelude}
        declare const opts: { defaultProps: { title?: string } };
        declare const rest: { href: string };
        slot.always({ ...rest }, { elementType: 'div', defaultProps: { as: 'a' }, ...opts });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`href`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'the object branch of a conditional options spread is checked together with the earlier options',
      filename,
      code: `${prelude}
        declare const enabled: boolean;
        declare const rest: Props & { href: string };
        slot.always({ ...rest }, { elementType: 'a', ...(enabled && { elementType: 'div' as const }) });
        slot.always({ ...rest }, { elementType: 'a', ...(enabled && { defaultProps: { as: 'div' as const } }) });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'a> | <div', verb: 'are', pronoun: 'them' },
        },
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'a> | <div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'explicit options after an unknown options spread or computed key are checked',
      filename,
      code: `${prelude}
        declare const opts: any;
        declare const k: string;
        slot.always({ ...props }, { ...opts, elementType: 'div', defaultProps: {} });
        slot.always({ ...props }, { [k]: 1, elementType: 'div', defaultProps: {} });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a known "as" in the value replaces unknown defaultProps',
      filename,
      code: `${prelude}
        declare const opts: any;
        declare const required: { as: 'span' };
        const k = 'as' as const;
        slot.always({ ...props, as: 'div' }, { ...opts, elementType: 'div' });
        slot.always({ ...props, as: 'span' }, { elementType: 'div', defaultProps: opts });
        slot.always({ ...props, [k]: 'div' }, { ...opts, elementType: 'div' });
        slot.always({ ...props, ...required }, { ...opts, elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'span', verb: 'are', pronoun: 'them' },
        },
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'span', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'explicit options after an options spread with a string index signature are checked',
      filename,
      code: `${prelude}
        const opts: Record<string, unknown> = { defaultProps: { as: 'a' } };
        declare const rest: { href: string };
        slot.always({ ...rest }, { ...opts, elementType: 'div', defaultProps: {} });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`href`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'an index signature that does not apply to the option is ignored',
      filename,
      code: `${prelude}
        declare const opts: { [key: \`data-\${string}\`]: string };
        slot.always({ ...props }, { elementType: 'div', ...opts });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a defaultProps spread with a typed string index signature adds its "as" tags',
      filename,
      code: `${prelude}
        declare const anchor: Record<string, 'a'>;
        declare const rest: { href: string; size: string };
        slot.always({ ...rest }, { elementType: 'div', defaultProps: { ...anchor } });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`size`', tags: 'a> | <div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'an explicit "as" after a computed key that may be "as" selects the tag',
      filename,
      code: `${prelude}
        declare const k: string;
        slot.always({ ...props, [k]: 'a', as: 'div' }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a computed key of a constant "as" after the spread replaces a component "as" from the spread',
      filename,
      code: `${prelude}
        const k = 'as' as const;
        declare const rest: Props & { as?: React.ComponentType };
        slot.always({ ...rest, [k]: 'div' }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a computed key that cannot be the option or "as" is ignored',
      filename,
      code: `${prelude}
        declare const k: 'role' | 'title';
        declare const sym: unique symbol;
        slot.always({ ...props, [k]: 'x' }, { elementType: 'div', [sym]: 1 });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'string-keyed custom props next to symbol-keyed props are reported',
      filename,
      code: `${prelude}
        declare const sym: unique symbol;
        declare const rest: { [sym]: string; title: string; size: string; '__@size': string };
        slot.always({ ...rest }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`__@size`, `size`', tags: 'div', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'a later spread that may leave a key unset keeps the earlier spread value',
      filename,
      code: `${prelude}
        declare const rest: { size: string };
        declare const reset: { size?: undefined };
        declare const enabled: boolean;
        declare const record: Record<string, undefined>;
        slot.always({ ...rest, ...reset }, { elementType: 'div' });
        slot.always({ ...rest, ...(enabled && { size: undefined }) }, { elementType: 'div' });
        slot.always({ ...rest, ...record }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`size`', tags: 'div', verb: 'is', pronoun: 'it' } },
        { messageId: 'customProps', data: { names: '`size`', tags: 'div', verb: 'is', pronoun: 'it' } },
        { messageId: 'customProps', data: { names: '`size`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'a custom key in a later spread is reported on that spread instead of the earlier one',
      filename,
      code: `${prelude}
        declare const rest: { size: string; appearance: string };
        declare const overrides: { size: number };
        slot.always({ ...rest, ...overrides }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`appearance`', tags: 'div', verb: 'is', pronoun: 'it' } },
        { messageId: 'customProps', data: { names: '`size`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
    {
      name: 'class prototype accessors and methods in a later spread do not override the earlier spread value',
      filename,
      code: `${prelude}
        class Reset {
          get customProp(): undefined {
            return undefined;
          }
          size(): void {}
        }
        const rest = { customProp: 'leaks', size: 'small' };
        slot.always({ ...rest, ...new Reset() }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`customProp`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
          column: 23,
        },
      ],
    },
    {
      name: 'class prototype accessors in an options spread do not set the option',
      filename,
      code: `${prelude}
        class Options {
          get elementType(): 'a' {
            return 'a';
          }
        }
        declare const rest: { href: string };
        slot.always({ ...rest }, { elementType: 'div', ...new Options() });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`href`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'private keyword class fields and string keys that look like private names are copied by a spread',
      filename,
      code: `${prelude}
        class Fields {
          title = 'ok';
          private size = 1;
          '__#cache' = 1;
        }
        slot.always({ ...new Fields() }, { elementType: 'div' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`__#cache`, `size`', tags: 'div', verb: 'are', pronoun: 'them' } },
      ],
    },
    {
      name: 'an object literal setter-only `as` spreads as undefined, so `elementType` is rendered',
      filename,
      code: `${prelude}
        declare const rest: { href: string };
        slot.always({ ...rest, ...{ set as(value: 'a') {} } }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`href`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'an explicit setter-only `as` reads as undefined, so `elementType` is rendered',
      filename,
      code: `${prelude}
        declare const rest: { href: string };
        slot.always({ ...rest, set as(value: 'a') {} }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`href`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'a setter-only `as` in defaultProps reads as undefined, so `elementType` is rendered',
      filename,
      code: `${prelude}
        declare const rest: { href: string };
        slot.always({ ...rest }, { elementType: 'div', defaultProps: { set as(value: 'a') {} } });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`href`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'children that may not be a render function do not skip the check',
      filename,
      code: `${prelude}
        declare const children: React.ReactNode | (() => React.ReactNode);
        slot.always({ ...props, children }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'a spread after a render function may replace it with other children',
      filename,
      code: `${prelude}
        declare const more: { children?: React.ReactNode };
        slot.always({ children: () => null, ...props, ...more }, { elementType: 'div' });
      `,
      errors: [
        {
          messageId: 'customProps',
          data: { names: '`appearance`, `size`', tags: 'div', verb: 'are', pronoun: 'them' },
        },
      ],
    },
    {
      name: 'object literal getters are copied by a spread',
      filename,
      code: `${prelude}
        slot.always({ ...{ get size(): string { return 'small'; } } }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`size`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'declare class fields in a later spread do not override the earlier spread value',
      filename,
      code: `${prelude}
        class Reset {
          declare customProp: undefined;
        }
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { customProp: string };
        slot.always({ ...rest, ...new Reset() }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`customProp`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'uninitialized class fields in a later spread do not override the earlier spread value without useDefineForClassFields',
      filename,
      code: `${prelude}
        class Reset {
          customProp: undefined;
        }
        declare const rest: React.HTMLAttributes<HTMLDivElement> & { customProp: string };
        slot.always({ ...rest, ...new Reset() }, { elementType: 'div' });
      `,
      errors: [{ messageId: 'customProps', data: { names: '`customProp`', tags: 'div', verb: 'is', pronoun: 'it' } }],
    },
    {
      name: 'ambient and initialized class fields in a later spread set `as`',
      filename,
      code: `${prelude}
        declare class AmbientAsDiv {
          as: 'div';
        }
        class AsDiv {
          as = 'div' as const;
        }
        declare const rest: { href: string };
        slot.always({ ...rest, ...new AmbientAsDiv() }, { elementType: 'a' });
        slot.always({ ...rest, ...new AsDiv() }, { elementType: 'a' });
      `,
      errors: [
        { messageId: 'customProps', data: { names: '`href`', tags: 'div', verb: 'is', pronoun: 'it' } },
        { messageId: 'customProps', data: { names: '`href`', tags: 'div', verb: 'is', pronoun: 'it' } },
      ],
    },
  ],
});
