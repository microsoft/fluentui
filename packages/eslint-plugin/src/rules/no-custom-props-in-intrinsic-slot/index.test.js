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
  import { slot } from './slot';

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
      name: 'component element type is not checked',
      filename,
      code: `${prelude}
        declare const Custom: React.FC<Props>;
        slot.always({ ...props }, { elementType: Custom });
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
  ],
  invalid: [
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
