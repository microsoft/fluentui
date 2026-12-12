import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vm from 'node:vm';

import * as ts from 'typescript';

import { transpileEmittedJs } from './transpile';

/**
 * Smoke tests for the module interoperability shape of the published v8 artifacts.
 *
 * v8 packages explicitly disable `esModuleInterop`, preserving the plain `require` form used before
 * TypeScript 6 changed its default. The AMD output, however, is produced by the SWC module transform
 * (TypeScript 6 removed `module: amd`), which wraps namespace/default imports with
 * `_interop_require_wildcard`. AMD helpers remain inlined for browser loaders, while ESM and
 * CommonJS downleveling share helpers from `@swc/helpers`.
 *
 * @see ../../../../docs/architecture/v8-published-artifacts.md
 */
describe(`esModuleInterop`, () => {
  const tmpRoot = path.join(__dirname, '../../tmp');
  let root: string;

  /**
   * mimics `tsc` ESM emit of
   * ```ts
   * import * as dep from 'dep';
   * import defaultDep from 'dep';
   * export function getNamespace() { return dep; }
   * export function getDefault() { return defaultDep; }
   * ```
   */
  const esmOutput = [
    `import * as dep from 'dep';`,
    `import defaultDep from 'dep';`,
    `export function getNamespace() { return dep; }`,
    `export function getDefault() { return defaultDep; }`,
  ].join('\n');

  beforeEach(() => {
    fs.mkdirSync(tmpRoot, { recursive: true });
    root = fs.mkdtempSync(path.join(tmpRoot, 'interop-'));
    fs.mkdirSync(path.join(root, 'lib'), { recursive: true });
    fs.writeFileSync(path.join(root, 'lib/index.js'), esmOutput, 'utf-8');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  /**
   * Minimal AMD loader - `define(deps, factory)` with `require`/`exports` injection, which is all
   * the emitted modules use.
   */
  function loadAmd(code: string, modules: Record<string, unknown>) {
    const exports: Record<string, unknown> = {};
    const requireFn = (id: string) => {
      if (!(id in modules)) {
        throw new Error(`AMD module "${id}" is not provided`);
      }
      return modules[id];
    };
    const define = (dependencies: string[], factory: (...args: unknown[]) => void) => {
      factory(
        ...dependencies.map(dependency => {
          if (dependency === 'require') {
            return requireFn;
          }
          if (dependency === 'exports') {
            return exports;
          }
          return requireFn(dependency);
        }),
      );
    };

    vm.runInNewContext(code, { define, console });

    return exports;
  }

  it.each([
    'tsconfig.base.v8.json',
    'packages/react/tsconfig.json',
    'packages/utilities/tsconfig.json',
    'packages/merge-styles/tsconfig.json',
  ])(`should preserve CommonJS dependency identity with %s`, async configFile => {
    const configPath = path.resolve(__dirname, '../../../..', configFile);
    const config = ts.readConfigFile(configPath, ts.sys.readFile);
    const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(configPath));
    const { outputText } = ts.transpileModule(
      `import * as dep from 'dep'; export function getNamespace() { return dep; }`,
      { compilerOptions: options },
    );

    fs.mkdirSync(path.join(root, 'lib-commonjs'));
    fs.writeFileSync(path.join(root, 'lib-commonjs/index.js'), outputText);
    await transpileEmittedJs({
      root,
      inputPath: 'lib-commonjs',
      outputPath: 'lib-commonjs',
      module: 'commonjs',
      target: 'es5',
    });

    const dep = { value: 'named export' };
    const exports: Record<string, unknown> = {};
    const code = fs.readFileSync(path.join(root, 'lib-commonjs/index.js'), 'utf-8');
    vm.runInNewContext(code, { exports, require: () => dep });

    expect((exports.getNamespace as () => unknown)()).toBe(dep);
  });

  it(`should wrap namespace and default imports of the AMD output`, async () => {
    fs.writeFileSync(
      path.join(root, 'lib/index.js'),
      `${esmOutput}
       class Base { inherited() { return 'base'; } }
       export class Child extends Base { copy() { return { ...dep }; } }`,
    );
    await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib', module: 'es6', target: 'es5' });
    const repeated = await transpileEmittedJs({
      root,
      inputPath: 'lib',
      outputPath: 'lib',
      module: 'es6',
      target: 'es5',
    });
    expect(repeated.transpiled).toEqual([]);
    await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' });

    const code = fs.readFileSync(path.join(root, 'lib-amd/index.js'), 'utf-8');

    expect(code).toMatch(/^define\(\[/);
    // the interop helper is inlined, so the AMD dependency list declares no `@swc/helpers` module
    const amdDependencies = code.slice(0, code.indexOf(']'));
    expect(amdDependencies).not.toContain('@swc/helpers');
    expect(code).not.toContain('@swc/helpers/');
    expect(code).toContain('function _interop_require_wildcard');

    // a CommonJS style dependency, ie one without `__esModule`
    const dep = { a: 'named export' };
    const dependencies: Record<string, unknown> = { dep };

    const module = loadAmd(code, dependencies) as {
      getNamespace: () => Record<string, unknown>;
      getDefault: () => unknown;
      Child: new () => { copy: () => unknown; inherited: () => string };
    };

    const namespace = module.getNamespace();

    // interop namespace: own properties are re-exposed, the module itself becomes `default`
    expect(namespace.a).toEqual('named export');
    expect(namespace.default).toBe(dep);
    expect(module.getDefault()).toBe(dep);
    // ...it is a copy, not the module object itself
    expect(namespace).not.toBe(dep);
    // ...and it is stable - every access returns the very same namespace object
    expect(module.getNamespace()).toBe(namespace);
    expect(new module.Child().copy()).toEqual(namespace);
    expect(new module.Child().inherited()).toBe('base');
  });

  it(`should pass ESM dependencies through untouched`, async () => {
    await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' });

    const code = fs.readFileSync(path.join(root, 'lib-amd/index.js'), 'utf-8');
    const dep = { __esModule: true, a: 'named export', default: 'the default' };
    const dependencies: Record<string, unknown> = { dep };

    const module = loadAmd(code, dependencies) as {
      getNamespace: () => Record<string, unknown>;
      getDefault: () => unknown;
    };

    // real ES modules are not wrapped, so module identity is preserved
    expect(module.getNamespace()).toBe(dep);
    expect(module.getDefault()).toEqual('the default');
  });

  it(`should not introduce interop into the ESM output`, async () => {
    await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib', module: 'es6', target: 'es5' });

    const code = fs.readFileSync(path.join(root, 'lib/index.js'), 'utf-8');

    expect(code).toContain(`import * as dep from 'dep'`);
    expect(code).not.toContain('_interop_require');
  });
});
