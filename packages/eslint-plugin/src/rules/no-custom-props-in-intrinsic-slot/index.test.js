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
  ],
  invalid: [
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
      errors: [{ messageId: 'customProps', data: { names: '`size`', tags: 'div> | <a', verb: 'is', pronoun: 'it' } }],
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
      errors: [{ messageId: 'customProps', data: { names: '`size`', tags: 'div> | <a', verb: 'is', pronoun: 'it' } }],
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
  ],
});
