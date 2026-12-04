# @fluentui/eslint-plugin

**ESLint configuration and custom rules for Fluent UI**

## Configs

Usage: in your [ESLint config file](https://eslint.org/docs/user-guide/configuring), add `{ "extends": ["plugin:@fluentui/<name>"] }` or `{ "extends": ["plugin:@fluentui/eslint-plugin/<name>"] }` (the two are equivalent).

- `react`: react specific configuration for fluentui vNext
- `node`: node specific configuration for fluentui vNext
- `react--legacy`: react specific configuration for fluentui v7,8
- `node--legacy`: node specific configuration for fluentui v7,8
- `imports`: auto import statements sorting configuration

Helpers for customizing configuration are exported under a `configHelpers` object.

### Workspace dependency declarations

Shared v8/v9 lint validates workspace dependency declarations from source manifests with
`import/no-extraneous-dependencies`, without requiring builds or workspace links. Existing rule options and exemptions
remain unchanged. Other import rules retain their configured resolvers; this check does not validate import paths or
package exports.

## Rules

### `ban-context-export`

Exporting context objects as a part of the public API can lead to unexpected usages of context by customers and might
impede future refactoring. To allow customers use context while encapsulating our internals correctly, the developer
should export a provider and hook.

**❌ Don't**

```ts
// src/context.ts
import * as React from 'react';
export const MyContext = React.createContext();

// src/index.ts
export { MyContext } from './context';
```

**✅ Do**

```ts
// src/context.ts
import * as React from 'react';
const MyContext = React.createContext();
export const MyContextProvider = MyContext.Provider;
export const useMyContext = () => React.useContext(MyContext);

// src/index.ts
export { MyContextProvider, useMyContext } from './context';
```

### `ban-imports`

Ban importing or re-exporting from certain paths or modules. You can either ban the entire path, or only certain names. (Inspired by TSLint's [`import-blacklist`](https://palantir.github.io/tslint/rules/import-blacklist/).)

Requires one or more options objects. Either `path` or `pathRegex` is required.

- `path` (`string`): Path or module to ban importing from (non-regex)
- `pathRegex` (`string`): Regex for path or module to ban importing from
- `names` (`(string | { regex: string })[]`, optional): If provided, only ban imports of these names and/or regular expressions. Otherwise, ban all imports from the path.
- `message` (`string[]`, optional): Custom message to show with errors

Example:

```
"@fluentui/ban-imports": [
  "error",
  { "path": "lodash" },
  { "path": "foo", "names": ["bar", { "regex": "^baz" }] },
  { "pathRegex": "^\.", message: "no relative imports" },
  { "pathRegex": "^\.\./(foo|bar)$", "names": ["baz"] }
]
```

### `deprecated-keyboard-event-props`

Prevent using deprecated `KeyboardEvent` props `which` and `keyCode`, and recommend using `@fluentui/keyboard-key` instead.

### `max-len`

Enforces max line length, more performantly than [ESLint's `max-len`](https://eslint.org/docs/rules/max-len).

This rule is significantly faster than the default `max-len` rule because it **does not** support:

- Expanding tabs (only handles spaces for indentation)
- Multi-byte unicode characters (they will be counted as multiple characters)
- Extra options for handling comments, strings, or URLs

(Skipping these extra features lets us do a basic string length check before running any regular expressions or other extra logic, which makes the huge majority of line length checks very fast.)

#### Options

The rule requires an options object containing:

- `max` (required): the maximum line length
- `ignorePatterns` (optional): ignore the line if it matches any of these regular expressions

### `no-custom-props-in-intrinsic-slot`

Reports props that are spread into a `slot.always` / `slot.optional` call for an intrinsic element (for example `elementType: 'div'`) when they are not valid attributes of that element. Such props reach the DOM: React warns about them in development, and they end up as unknown attributes in the markup. When `elementType` is a component (for example `elementType: Input`), props that the component's props type does not accept are reported too, as the component can pass them on to its own DOM elements.

This is a type-aware rule. It reads the type of each spread object, so it also catches props that a component forgot to destructure. A value that is not an object literal is only checked when it is an object rest binding (`const { open, ...rest } = props; slot.always(rest, ...)`), which is checked like `{ ...rest }`; other values may be shorthands. A component's accepted props are the properties (and index signatures) of the first parameter of its call signatures (function, `memo` and `forwardRef` components) or construct signatures (class components); a prop is allowed if any signature, or any member of a union props type, accepts it. When the props type is `any`, `unknown` or a type parameter (as for `React.ElementType`), a generic signature's props type depends on its type parameters (such as a polymorphic `{ as?: As } & JSX.IntrinsicElements[As]`), or the element type is neither a string literal nor a component, the call is not checked. `as` does not replace a component `elementType` (the component receives it as a prop), so the component is checked regardless of a tag `as`. Names starting with `data-` or `aria-`, `as`, `ref`, `key` and `children` are always allowed. Keys set after the spread (explicitly, or by a later spread where every object member has the key as a required property), props that are only ever `undefined` or `null` (React renders no attribute for them) or typed as `never`, symbol keys (React only copies string keys into props), class methods, accessors and `#private` members (object spread does not copy them, so they neither add nor override props) and, for a resolved slot (a `SlotComponentType`), the statics that React's `FunctionComponent` type declares (such as `displayName`, which its type inherits but a slot object never has) are not checked. Spreading an ordinary component still reports them, as they can be set on it. Object literal accessors are copied with their getter type, or as `undefined` when they only have a setter. A later spread where the key is optional, or is a class field that may emit no own property (a `declare` field, or an uninitialized field when the effective `useDefineForClassFields` compiler option is false, so it is only set if the constructor assigns it), keeps the earlier value possible, so the earlier spread is still checked. Primitive members of a spread type (such as the `false` in `...(enabled && { title })`) add no props, so only object members are checked. `elementType` and `defaultProps` are resolved from the options in merge order, including options spreads: an explicit key or a spread with a required property replaces earlier values, while a spread that may leave the property unset (an optional property, a primitive member such as the `false` of `...(enabled && { elementType: 'div' })`, or a matching index signature) adds to them (as does a `declare` class field). Computed keys count as plain keys when their type is a single literal (such as `const key = 'as' as const`). When a spread of type `any`/`unknown`, an index signature of unknown type, or a computed key whose type may be that name (such as `string`) may set an option or `as`, and no later explicit entry replaces it, the call is not checked. Unknown `defaultProps` only make `as` unknown, so a later known `as` in the value (such as `as: 'div'`) still resolves the root. Slots render `as ?? elementType` after merging `{ ...defaultProps, ...value }`, so the rule follows `as` through `defaultProps` and the value's entries with the same merge rules. Every tag that `as` can end up holding counts as a possible root, plus `elementType` when `as` can be unset. When `as` can be a component or an arbitrary string, the call is not checked. When there are several possible tags or components, a prop is allowed if any of them accepts it. Explicit accessor entries are read as object spread copies them: a getter gives its return type and a setter without a getter gives `undefined`. When the merged `children` is always a render function, the slot calls it instead of rendering the element, so the call is not checked. Likewise, `resolveShorthand` wraps iterables and React elements as `{ children: value }`, so a value (including an object rest binding) that always has `Symbol.iterator` or `$$typeof`, or spreads a value typed as a React element, is not checked.

**❌ Don't**

```ts
const root = slot.always({ ref, ...props }, { elementType: 'div' }); // `size`, `appearance` reach the DOM
```

**✅ Do**

```ts
const { size, appearance, ...rest } = props;
const root = slot.always({ ref, ...rest }, { elementType: 'div' });
```

### `no-global-react`

Ban references to the `React` global namespace (in favor of explicitly importing React). Implicit global references cause problems for API Extractor and potentially other tools.

### `no-restricted-imports`

Prevents imports from `forbidden` packages. If a corresponding `preferred` import is provided, the lint error will be automatically fixable.

**Example Configuration:**

```
"@fluentui/no-restricted-imports": [
  'error',
  {
    paths: [
      {
        forbidden: ['@fluentui/react-theme', '@griffel/react`],
        preferred: '@fluentui/react-components',
      },
    ],
  },
  ],
```

**❌ Don't**

```ts
import * as React from 'react';
import { webDarkTheme } from '@fluentui/react-theme';
import { makeStyles } from '@griffel/react';
```

**✅ Do**

```ts
import * as React from 'react';
import { makeStyles, webDarkTheme } from '@fluentui/react-components';
```

### `no-tslint-comments`

Ban `tslint:disable` and `tslint:enable` comments.

### `no-visibility-modifiers`

Prevent visibility modifiers (`public`, `protected`, `private`) from being specified on class members/methods.

Used in Fluent UI only by [`@fluentui/react-northstar`](https://aka.ms/fluent-ui), not `@fluentui/react`.

### `no-context-default-value`

Restricts usage of default values on React context creation. Imports should be provided to declare where the `createContext` function is coming from. For more information why this is necessary please consult [#23624](https://github.com/microsoft/fluentui/issues/23624)

**Example Configuration:**

```
"@fluentui/no-context-default-value": [
  "error",
  {
    imports: ["react", "@fluentui/react-context-selector"]
  }
]
```

**❌ Don't**

```ts
import * as React from 'react';
const context = React.createContext({ someValue: undefined });
```

**✅ Do**

```ts
import * as React from 'react';
const context = React.createContext(undefined);
```

### `ban-instanceof-html-element`

Bans usage of `instanceof HTMLElement` binary expressions as they might cause problems on [multiple realms](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/instanceof#instanceof_and_multiple_realms) environments.

The alternative is to use `isHTMLElement` helper method provided by `@fluentui/react-utilities` packages, since that method does the proper verifications to ensure proper instance comparison.

**❌ Don't**

```ts
event.target instanceof HTMLElement;

event.target instanceof HTMLInputElement;
```

**✅ Do**

```ts
import { isHTMLElement } from '@fluentui/react-components';

isHTMLElement(event.target);

isHTMLElement(event.target, { constructorName: 'HTMLInputElement' });
```
