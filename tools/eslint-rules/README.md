# eslint-rules

Set of internal workspace eslint rules.

> _NOTE:_
>
> Under the hood this leverages nx workspace lint rule registration which happens within `@nx/eslint-plugin` registration.
> With that said to be able to use these rules `@nx` eslint plugin needs to be registered within our eslint config chain ( plugins setup )

## Usage:

Let's say we implement custom lint rule named `uppercase-const`.

Following rule declaration will enable it for particular lint config:

```js
// @filename <project-root>/eslint.config.js
// @ts-check
const fluentPlugin = require('@fluentui/eslint-plugin');

/** @type {import("eslint").Linter.Config[]} */
module.exports = [
  // or 'flat/react-legacy', 'flat/node', etc.
  ...fluentPlugin.configs['flat/core'],
  {
    rules: {
      // pattern: <@nx/workspace>-<custom-rule-name>
      '@nx/workspace-uppercase-const': 'error',
    },
  },
];
```

## Adding new rule:

```sh
npx nx g @fluentui/workspace-plugin:eslint-rule
```

## Consistent package imports

`@nx/workspace-consistent-package-imports` takes no options. Within a package,
use relative source paths instead of its own npm name (including subpaths and
type-only imports). Same-project relative paths may target package resources
outside `sourceRoot`, but configured build outputs are not valid import targets.
Paths into another configured project must use that project's npm package name.
Repository-root paths and paths through workspace symlinks (including
`node_modules`) are resolved to their configured project and rejected when they
bypass the package import; explicit paths into `node_modules` are always
rejected in favor of the dependency's package name. Other bare imports, local
helpers/fixtures, and shared workspace-root resources such as `prettier.config.js`
remain allowed.

The rule checks literal imports, re-exports, dynamic imports, unshadowed
`require`, TypeScript import-equals and import types. Expression-free template
strings are checked where supported; computed specifiers are ignored. It
does not provide automatic fixes or enforce dependency declarations/layering.

Ownership comes from `getProjects(new FsTree(workspaceRoot, false))`, respecting
Nx project discovery and exclusions such as `.nxignore`, not a nearest-manifest
search. Ignored fake manifests cannot introduce package boundaries; genuine
configured nested projects can. Only each encountered project root's
`package.json` supplies its validated npm name. Missing or invalid project/package
metadata raises an explicit configuration error.

Discovery, manifest reads, and directory ownership are cached lazily per
normalized workspace root in one process. No TypeScript program or dependency
graph is requested. Separate workers/processes have separate snapshots.
Metadata edits require an ESLint server reload/new CLI process, or an explicit
host-driven reset; there are no watchers. `resetWorkspaceResolver(workspaceRoot)`
evicts only that normalized workspace's shared resolver. The exported rule then
rebuilds it lazily for the next linted file; already-held resolver references
remain snapshots. When project membership changes, the host must also refresh
Nx's filesystem context (for example, `resetWorkspaceContext` from
`nx/src/utils/workspace-context`) before the next lookup. Resetting Nx alone
does not invalidate the rule's cache.

For isolated tests, `createWorkspaceResolver` creates a fresh resolver and
`createRule` accepts a resolver provider; the factory does not replace the
shared resolver. Resolver `stats` expose discovery, manifest-read, and
uncached-directory lookup counts for focused diagnostics.

## Component style-hook signatures

The internal v9 React config enables `@nx/workspace-style-hook-signature` for exported
`use<Component>Styles` and `use<Component>Styles_unstable` hooks in that component's
`src/components/` directory, including nested components and export aliases.
Every public call signature must accept required component state and return a
bidirectionally assignable state type. TypeScript aliases and constrained,
state-preserving generics are supported; `any`, `unknown`, `never` and `void` are not.
Additional parameters are allowed.

The state check uses the current `ComponentState` element-to-slot map, validating
its entries against `React.ElementType` and supporting rootless components with
optional slots. Nested generic constraints are respected. Slotless states must
match the sibling `render<Component>_unstable` state parameter. Slotted-state and
component-map unions are validated member by member, preserving each state's slot
mapping. The check must be updated when the deprecated `components` field is
removed. Matching is structural, not nominal,
and does not prove that the hook returns the same runtime object. The rule requires
TypeScript parser services and does not rewrite hook bodies.

The internal config works from both the repository root and individual project
directories. Export-all component barrels are checked alongside named exports.

Griffel `makeStyles`/`makeResetStyles` hooks, shared helpers, provider custom-style
callbacks, tests, stories and v8 are outside this contract. The six calendar-compat
`useCalendar{,Day,DayGrid,Month,Picker,Year}Styles_unstable` hooks are explicitly
excluded because they generate class maps from style props, not component state.
The Griffel exclusion follows immutable local aliases and transparent expression
wrappers, but not mutable aliases, factory wrappers or calls to generated hooks.
