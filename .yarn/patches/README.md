# Patches

Patches in this folder are applied by Yarn through `patch:` entries in the root `package.json`
`resolutions` (create or update one with `yarn patch <pkg>` / `yarn patch-commit -s <dir>`).

Every patch must be documented here with **what** it changes and **when it can be removed**.

## `just-task@1.5.0` (`just-task-npm-1.5.0-bundler-resolution.patch`)

**What it changes:** `just-task` hardcodes `moduleResolution: 'node'` when it registers `ts-node`
to load `just.config.ts`. `node10` resolution is deprecated in TypeScript 6 (TS5107) and makes every
v8 `just-scripts` target fail before it starts. The patch switches it to `bundler`, which is the
resolution mode the shared tooling configs use. Published v8 output keeps `node10` resolution.

**Removal:** when the v8 build stops using `just-scripts`, or `just-task` stops overriding
`moduleResolution`.

**Tests:** `scripts/package-manager/src/patches.spec.ts`

## `@typescript-eslint/eslint-plugin@8.64.0` (`@typescript-eslint-eslint-plugin-npm-8.64.0-no-deprecated-alias.patch`)

**What it changes:** `no-deprecated` walks alias chains (`export { X as Y }`, re-exports) by reassigning the
symbol it later reports on, so a deprecated alias declaration anywhere in the chain is reported against the
non-deprecated target (`components`, `defaultOptions`, ...). The patch walks the chain with a separate cursor
and stops on cycles, so only symbols that are themselves deprecated are reported.

**Removal:** when an upgraded `@typescript-eslint/eslint-plugin` passes `yarn nx run-many -t lint` without it.

## `storywright@0.0.27-storybook7.14`

Pre-existing patch, unrelated to the TypeScript 6 migration.

## Related TypeScript 6 settings (no patch)

- `@swc-node/register` is a root `devDependency`. It is only an optional peer dependency of `nx`; without it
  Nx falls back to `ts-node`, which hardcodes `moduleResolution: node10` and fails with TS5107 under
  TypeScript 6. Do not set `NX_PREFER_TS_NODE=true` in CI for the same reason.
- `tsconfig.base.json` spells out `"esModuleInterop": true` (already the TypeScript 6 default), because
  `@swc-node/register` falls back to `false` when the option is absent.
