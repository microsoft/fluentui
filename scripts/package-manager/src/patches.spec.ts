import * as fs from 'node:fs';
import * as path from 'node:path';

import { workspaceRoot } from '@nx/devkit';

/**
 * Regression tests for the Yarn `patch:` patches this repo applies (see `.yarn/patches/README.md`) and for the
 * workspace settings the TypeScript 6 tooling depends on.
 *
 * They run against the installed files in `node_modules`, so they also verify that the patches were applied at all.
 */
describe(`patches`, () => {
  describe(`just-task`, () => {
    it(`should not register ts-node with the TypeScript 6 deprecated "node" (node10) module resolution`, () => {
      const patchedModulePath = path.join(workspaceRoot, 'node_modules/just-task/lib/enableTypeScript.js');
      const content = fs.readFileSync(patchedModulePath, 'utf-8');

      expect(content).toContain(`moduleResolution: 'bundler'`);
      expect(content).not.toContain(`moduleResolution: 'node'`);
    });
  });

  describe(`@swc-node/register`, () => {
    // the package `exports` map doesn't expose internals
    const modulePath = path.join(workspaceRoot, 'node_modules/@swc-node/register/lib/read-default-tsconfig.js');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { tsCompilerOptionsToSwcConfig } = require(modulePath);

    /**
     * Nx executes the workspace TypeScript (plugins, generators, executors, `just.config.ts`, ...)
     * through `@swc-node/register`, handing it the raw `compilerOptions` of the root
     * `tsconfig.base.json`. `@swc-node/register` falls back to the pre TypeScript 6 default
     * of `esModuleInterop: false` whenever the option is not spelled out, which drops the interop
     * wrappers and turns every `import x from '<commonjs module>'` into `undefined` at runtime.
     */
    it(`should fall back to "esModuleInterop: false", which the root tsconfig has to compensate for`, () => {
      expect(tsCompilerOptionsToSwcConfig({}, 'file.ts').esModuleInterop).toBe(false);

      const rootTsConfig = JSON.parse(fs.readFileSync(path.join(workspaceRoot, 'tsconfig.base.json'), 'utf-8'));

      expect(rootTsConfig.compilerOptions.esModuleInterop).toBe(true);
      expect(
        tsCompilerOptionsToSwcConfig({ esModuleInterop: rootTsConfig.compilerOptions.esModuleInterop }, 'file.ts')
          .esModuleInterop,
      ).toBe(true);
    });
  });
});
