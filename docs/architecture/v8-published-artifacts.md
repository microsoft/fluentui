# v8 published artifacts (post TypeScript 6)

TypeScript 6 removed `target: es5` and `module: amd`. v8 packages (`packages/react` &
friends) publish exactly those artifacts, so the way they are produced changed even though the
published contract did not. This page documents the contract and what consumers can observe.

## Module configuration

v8 packages emit their published JavaScript with `tsc` directly (via `just-scripts build`), so the
`module` compiler option controls the shipped artifact. To keep the CommonJS output byte-stable,
v8 packages keep `module: commonjs`.

TypeScript 6 deprecates the classic Node resolver (`moduleResolution: node`/`node10`) with
`TS5107`, and the modern resolvers (`node16`/`nodenext`) cannot be paired with `module: commonjs`
(`TS5110`). Because changing `module` would change the published artifact, v8 stays on
`module: commonjs` + `moduleResolution: node10` and silences the deprecation with
`ignoreDeprecations: "6.0"` in `tsconfig.base.v8.json`. This is a scoped, maintenance-only stopgap:
`node10` is removed in TypeScript 7, at which point v8 (or its resolver) must be revisited.

v9 packages differ: they emit JS via SWC, the JavaScript compiler configured in `.swcrc`, so `tsc`
only type-checks and emits declarations. They use the non-deprecated `module: esnext` +
`moduleResolution: bundler`, which supports extensionless relative imports without affecting their
shipped JS.

## What each artifact is and how it is produced

The table compares the module format, ECMAScript baseline, and build tools for each published artifact.

| Artifact       | Module format | ECMAScript baseline                                 | Produced by                             |
| -------------- | ------------- | --------------------------------------------------- | --------------------------------------- |
| `lib`          | ESM           | `ships-es5` -> ES5, otherwise the tsconfig `target` | `tsc` (+ SWC downlevel for `ships-es5`) |
| `lib-commonjs` | CommonJS      | `ships-es5` -> ES5, otherwise the tsconfig `target` | `tsc` (+ SWC downlevel for `ships-es5`) |
| `lib-amd`      | AMD           | always ES5                                          | SWC, from the emitted `lib`             |
| `dist`         | bundle / dts  | n/a                                                 | webpack / API Extractor                 |

- `tsc` type checks, emits declarations and modern JS.
- SWC downlevels/re-modularizes that output (`scripts/tasks/src/swc/transpile.ts`), which is the
  same split converged packages shipping AMD (`@fluentui/react-portal-compat`) already used.
- `lib-amd` is a fully derived directory: it always mirrors `lib` and stale files are pruned.

### `ships-es5` is explicit project metadata

Whether a package publishes ES5 **cannot** be derived from any other metadata - eg
`@fluentui/react-icons-mdl2` ships AMD but its `lib`/`lib-commonjs` were emitted as ES2019. Every
project whose tsconfig declared `target: es5` before the migration therefore carries the
`ships-es5` tag in its `project.json`, and that tag is the only thing which enables the downlevel
step (`ts:downlevel`) - see `scripts/tasks/src/metadata-utils.ts#shipsES5`.

`verify-packaging` asserts the published files actually match this contract (module shape,
ECMAScript baseline, declaration counterparts, `lib-amd`/`lib` parity).

## Behaviour changes for consumers

### 1. SWC downlevel helpers are shared in ESM and CommonJS

TypeScript 6 removed `target: es5`, so the ES5/AMD downlevel moved out of the compiler into SWC.
ESM and CommonJS artifacts import shared helpers from `@swc/helpers` instead of duplicating their
implementations in every file. Packages tagged `ships-es5` declare `@swc/helpers: ^0.5.23` as a
runtime dependency. The packaging check verifies the dependency's minimum version and helper paths.
The downlevel transform matches TypeScript's previous ES5 method assignments
instead of adding ES2015 constructor checks and property descriptors.
Public fields and computed properties retain assignment semantics, and default parameters retain the
previous function arity. Computed properties and array destructuring are lowered first with Babel's
existing transforms because SWC's assumptions do not independently preserve their legacy semantics.
Iteration follows the project's resolved `downlevelIteration` setting: indexed iteration by default,
or iterator-aware loops and destructuring when enabled. `api-docs` retains its existing opt-in so
Map entries still produce documentation files.

AMD artifacts keep their helpers inline: the shared helper package provides ESM/CommonJS entry
points, not AMD modules that existing browser loaders can load. Before downleveling ESM in place,
the build retains its original compiler output and source maps in the existing build manifest.
AMD generation uses that snapshot only when its input and output hashes match, preserving source
maps and preventing shared-helper imports from leaking into AMD.

The snapshot is a build cache under the package's `node_modules/.cache`, not a published artifact.
Removing it, or restoring only `lib` from another cache, requires fresh TypeScript ESM emit before
AMD generation. If helper imports remain without a matching snapshot, the build fails with a
rebuild instruction rather than publishing AMD that would fail in a browser.

### 2. `esModuleInterop` is unchanged for v8

TypeScript 6 defaults `esModuleInterop` to `true`, including for `module: commonjs`. The v8 base
explicitly sets it to `false` under the same scoped `ignoreDeprecations: "6.0"` exemption as its
legacy resolver. This preserves the plain `require('react')` form and module identity of
`import * as React from 'react'` instead of introducing a namespace wrapper.

The v9 base sets `esModuleInterop: true` explicitly because the Nx SWC loader otherwise defaults it
to `false`. That setting only affects v9 declaration/type-checking, not the v8 CJS emit.
