import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import * as ts from 'typescript';
import webpack from 'webpack';

import { findSyntaxAboveTarget } from '../ecma-syntax';

import { transpileEmittedJs } from './transpile';

function findModernSyntax(code: string) {
  return findSyntaxAboveTarget(code, 'es5').map(feature => feature.name);
}

describe(`transpileEmittedJs`, () => {
  const tmpRoot = path.join(__dirname, '../../tmp');
  let root: string;

  /**
   * mimics `tsc` ESM emit with `target: ES2015` + `sourceMap` + `inlineSources`
   */
  const esmOutput = [
    `import { Base } from './base';`,
    `export class Greeter extends Base {`,
    `  greet = (name) => \`hello \${name}\`;`,
    `}`,
    `//# sourceMappingURL=index.js.map`,
  ].join('\n');

  const commonjsOutput = [
    `"use strict";`,
    `Object.defineProperty(exports, "__esModule", { value: true });`,
    `exports.greet = void 0;`,
    `const base_1 = require("./base");`,
    `const greet = (name) => \`hello \${name}\`;`,
    `exports.greet = greet;`,
    `//# sourceMappingURL=index.js.map`,
  ].join('\n');

  const sourceMap = JSON.stringify({
    version: 3,
    file: 'index.js',
    sourceRoot: '../src/',
    sources: ['index.ts'],
    names: [],
    mappings: 'AAAA',
    sourcesContent: [`export const greet = (name: string) => \`hello \${name}\`;`],
  });

  function createFile(filePath: string, content: string) {
    fs.mkdirSync(path.dirname(path.join(root, filePath)), { recursive: true });
    fs.writeFileSync(path.join(root, filePath), content, 'utf-8');
  }

  function readFile(filePath: string) {
    return fs.readFileSync(path.join(root, filePath), 'utf-8');
  }

  beforeEach(() => {
    fs.mkdirSync(tmpRoot, { recursive: true });
    root = fs.mkdtempSync(path.join(tmpRoot, 'transpile-'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it.each(['require => resolve(require("./lazy").value)', 'function (require) { resolve(require("./lazy").value); }'])(
    `should preserve webpack require.ensure callbacks: %s`,
    async callback => {
      createFile('lib/index.js', `export const load = () => new Promise(resolve => require.ensure([], ${callback}));`);
      createFile('lib/index.js.map', sourceMap);
      createFile('lib/lazy.js', `export const value = 'lazy loaded';`);

      await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib', module: 'es6', target: 'es5' });
      expect(JSON.parse(readFile('lib/index.js.map')).sources).toEqual(['../src/index.ts']);

      await new Promise<void>((resolve, reject) => {
        webpack(
          {
            mode: 'development',
            target: 'node',
            context: root,
            entry: './lib/index.js',
            output: { path: path.join(root, 'bundle'), filename: 'index.cjs', library: { type: 'commonjs2' } },
          },
          (error, stats) => {
            if (error || stats?.hasErrors()) {
              reject(error ?? new Error(stats?.toString()));
            } else {
              resolve();
            }
          },
        );
      });

      const actual = spawnSync(
        process.execPath,
        ['-e', `require(${JSON.stringify(path.join(root, 'bundle/index.cjs'))}).load().then(console.log)`],
        { encoding: 'utf-8' },
      );
      expect(actual.stderr).toBe('');
      expect(actual.status).toBe(0);
      expect(actual.stdout.trim()).toBe('lazy loaded');
    },
  );

  it(`should downlevel ESM output in place and keep the module format`, async () => {
    createFile('lib/index.js', esmOutput);
    createFile('lib/index.js.map', sourceMap);

    const result = await transpileEmittedJs({
      root,
      inputPath: 'lib',
      outputPath: 'lib',
      module: 'es6',
      target: 'es5',
    });

    const actual = readFile('lib/index.js');

    expect(result.files).toEqual(['index.js']);
    expect(result.transpiled).toEqual(['index.js']);
    // module format is untouched
    expect(actual).toContain(`import { Base } from './base'`);
    expect(actual).toContain('export');
    // ES2015+ syntax is gone
    expect(findModernSyntax(actual)).toEqual([]);
  });

  it(`should downlevel CommonJS output in place without re-wrapping it`, async () => {
    createFile('lib-commonjs/index.js', commonjsOutput);
    createFile('lib-commonjs/index.js.map', sourceMap);

    await transpileEmittedJs({
      root,
      inputPath: 'lib-commonjs',
      outputPath: 'lib-commonjs',
      module: 'commonjs',
      target: 'es5',
    });

    const actual = readFile('lib-commonjs/index.js');

    expect(actual).toContain(`require("./base")`);
    expect(actual).toContain('exports.greet');
    expect(findModernSyntax(actual)).toEqual([]);
    // it's a script, not an ESM module wrapped into cjs
    expect(actual).not.toContain('_interop_require_default');
  });

  it(`should create AMD output from ESM output`, async () => {
    createFile('lib/index.js', esmOutput);
    createFile('lib/index.js.map', sourceMap);
    createFile('lib/nested/other.js', esmOutput);
    createFile('lib/nested/other.js.map', sourceMap);

    const result = await transpileEmittedJs({
      root,
      inputPath: 'lib',
      outputPath: 'lib-amd',
      module: 'amd',
      target: 'es5',
    });

    const actual = readFile('lib-amd/index.js');

    expect(result.files.sort()).toEqual(['index.js', path.join('nested', 'other.js')]);
    expect(actual).toMatch(/^define\(\[/);
    expect(findModernSyntax(actual)).toEqual([]);
    // source output is left untouched
    expect(readFile('lib/index.js')).toEqual(esmOutput);
    expect(fs.existsSync(path.join(root, 'lib-amd/nested/other.js'))).toBe(true);
  });

  it(`should chain source maps of the compiler emitted output`, async () => {
    createFile('lib/index.js', esmOutput);
    createFile('lib/index.js.map', sourceMap);

    await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib', module: 'es6', target: 'es5' });
    await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' });

    const actual = readFile('lib-amd/index.js');
    const actualSourceMap = JSON.parse(readFile('lib-amd/index.js.map'));

    // the `//# sourceMappingURL` comment of the input must not end up within the AMD module factory
    expect(actual.match(/\/\/# sourceMappingURL/g)).toHaveLength(1);
    expect(actual.endsWith('//# sourceMappingURL=index.js.map')).toBe(true);

    expect(
      actualSourceMap.sources.map((source: string) => path.posix.join(actualSourceMap.sourceRoot || '', source)),
    ).toEqual(['../src/index.ts']);
    expect(actualSourceMap.sourcesContent[0]).toContain('const greet');
  });

  it(`should not emit source maps if the compiler didn't`, async () => {
    createFile('lib/index.js', `export var noop = function () {};`);

    await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' });

    expect(readFile('lib-amd/index.js')).not.toContain('sourceMappingURL');
    expect(fs.existsSync(path.join(root, 'lib-amd/index.js.map'))).toBe(false);
  });

  it(`should throw an actionable error if there is no compiler output to transpile`, async () => {
    await expect(
      transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' }),
    ).rejects.toThrow(/cannot transpile "lib" -> "lib-amd".*tsc compilation needs to run first/s);
  });

  describe(`helpers`, () => {
    it.each(['es6', 'commonjs', 'amd'] as const)(
      `should execute TypeScript object and JSX spread output without Object.assign in %s`,
      async module => {
        const source = `
          const React = { createElement: (_tag: string, props: unknown) => props };
          export class Stylesheet {
            config: { enabled: boolean; prefix: string };
            constructor(config = {}) {
              this.config = { ...{ enabled: true, prefix: 'css' }, ...config };
            }
          }
          export const element = (props: object) => <div {...props} title="kept" />;
          export const copy = (value: object) => ({ ...value });
          export const shadowed = () => {
            const Object = { assign: () => 'local' };
            return Object.assign();
          };
        `;
        const { outputText } = ts.transpileModule(source, {
          fileName: 'index.tsx',
          compilerOptions: {
            target: ts.ScriptTarget.ES2015,
            module: module === 'commonjs' ? ts.ModuleKind.CommonJS : ts.ModuleKind.ESNext,
            jsx: ts.JsxEmit.React, // eslint-disable-line @fluentui/no-global-react -- TypeScript enum, not a React global.
          },
        });
        expect(outputText).toContain('Object.assign');
        createFile('lib/index.js', outputText);
        await transpileEmittedJs({
          root,
          inputPath: 'lib',
          outputPath: 'lib',
          module: module === 'amd' ? 'es6' : module,
          target: 'es5',
        });
        if (module === 'amd') {
          await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module, target: 'es5' });
        }
        const filePath = path.join(root, module === 'amd' ? 'lib-amd/index.js' : 'lib/index.js');
        if (module === 'es6') {
          fs.copyFileSync(filePath, `${filePath}.mjs`);
        }
        const load =
          module === 'es6'
            ? `await import(${JSON.stringify(pathToFileURL(`${filePath}.mjs`).href)})`
            : module === 'commonjs'
            ? `createRequire(${JSON.stringify(filePath)})(${JSON.stringify(filePath)})`
            : `vm.runInThisContext(fs.readFileSync(${JSON.stringify(filePath)}, 'utf8'))`;
        const result = spawnSync(
          process.execPath,
          [
            '--input-type=module',
            '-e',
            `
          import assert from 'node:assert/strict';
          import { createRequire } from 'node:module';
          import fs from 'node:fs';
          import vm from 'node:vm';
          let amdExports;
          globalThis.define = (dependencies, factory) => {
            amdExports = {};
            factory(...dependencies.map(name => {
              if (name === 'require') return () => { throw new Error('Unexpected AMD dependency'); };
              assert.equal(name, 'exports');
              return amdExports;
            }));
          };
          Object.assign = undefined;
          const loaded = ${load};
          const { Stylesheet, element, copy, shadowed } = ${module === 'amd' ? 'amdExports' : 'loaded'};
          assert.deepEqual(new Stylesheet().config, { enabled: true, prefix: 'css' });
          assert.deepEqual(new Stylesheet({ prefix: 'custom' }).config, { enabled: true, prefix: 'custom' });
          assert.deepEqual(element({ id: 'value' }), { id: 'value', title: 'kept' });
          const inherited = Object.create({ ignored: true });
          inherited.own = 'kept';
          assert.deepEqual(copy(inherited), { own: 'kept' });
          assert.deepEqual(copy(null), {});
          assert.equal(shadowed(), 'local');
        `,
          ],
          { encoding: 'utf-8' },
        );
        expect({ status: result.status, stderr: result.stderr }).toEqual({ status: 0, stderr: '' });
      },
    );

    it(`should share helpers across ESM files instead of duplicating them`, async () => {
      const files = ['a.js', 'b.js', 'c.js'];

      for (const fileName of files) {
        createFile(`lib/${fileName}`, esmOutput);
      }

      await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib', module: 'es6', target: 'es5' });

      for (const fileName of files) {
        const actual = readFile(`lib/${fileName}`);

        expect(actual).toMatch(/from ["']@swc\/helpers\/_\/_inherits/);
        expect(actual).not.toMatch(/function _inherits\(/);
      }
    });

    it.each(['es6', 'commonjs'] as const)(`should execute %s output with the real shared helpers`, async module => {
      createFile(
        'lib/index.js',
        `class Base { greet() { return 'hello'; } }
         export class Child extends Base { value = 'child'; }
         export const spread = value => ({ ...value, extra: true });
         export const computed = key => ({ [key]: 'value' });
         export const mixed = (value, key) => ({ ...value, [key]: 'value' });
         export const spreadIntoProto = (proto, value) => ({ __proto__: proto, ...value });
         export const defaultValue = (value = 'default') => value;
         export const destructure = input => { const [first, second] = input; return [first, second]; };
         export const parameter = ([first, second]) => [first, second];
         export const iterate = input => { const values = []; for (const value of input) values.push(value); return values; };`,
      );
      await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib', module, target: 'es5' });
      const filePath = path.join(root, 'lib', module === 'es6' ? 'index.mjs' : 'index.js');
      if (module === 'es6') {
        fs.copyFileSync(path.join(root, 'lib/index.js'), filePath);
      }

      const load =
        module === 'es6'
          ? `await import(${JSON.stringify(pathToFileURL(filePath).href)})`
          : `createRequire(${JSON.stringify(filePath)})(${JSON.stringify(filePath)})`;
      const result = spawnSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          `import assert from 'node:assert/strict';
           import { createRequire } from 'node:module';
           const { Child, spread, computed, mixed, spreadIntoProto, defaultValue, destructure, parameter, iterate } = ${load};
           assert.equal(new Child().greet(), 'hello');
           assert.equal(new Child().value, 'child');
           assert.equal(Object.prototype.propertyIsEnumerable.call(Object.getPrototypeOf(Child.prototype), 'greet'), true);
           assert.deepEqual(spread({ value: 1 }), { value: 1, extra: true });
           const symbol = Symbol('kept');
           assert.deepEqual(mixed({ [symbol]: true }, 'computed'), { [symbol]: true, computed: 'value' });
           Object.defineProperty(Object.prototype, 'legacyComputedSetter', { configurable: true, set(value) { this.observed = value; } });
           assert.equal(computed('legacyComputedSetter').observed, 'value');
           delete Object.prototype.legacyComputedSetter;
           const proto = { set key(value) { this.observed = value; } };
           const spreadResult = spreadIntoProto(proto, { key: 'value' });
           assert.equal(spreadResult.observed, 'value');
           assert.equal(Object.prototype.hasOwnProperty.call(spreadResult, 'key'), false);
           assert.equal(defaultValue(), 'default');
           assert.equal(defaultValue.length, 1);
           const indexed = ['first', 'second'];
           indexed[Symbol.iterator] = function* () { yield 'changed'; };
           assert.deepEqual(destructure(indexed), ['first', 'second']);
           assert.deepEqual(parameter(indexed), ['first', 'second']);
           assert.deepEqual(iterate(String.fromCharCode(0xd83d, 0xde00)), [String.fromCharCode(0xd83d), String.fromCharCode(0xde00)]);`,
        ],
        { encoding: 'utf-8' },
      );

      expect({ status: result.status, stderr: result.stderr }).toEqual({ status: 0, stderr: '' });
    });

    it(`should inline helpers in AMD output as well`, async () => {
      createFile('lib/index.js', esmOutput);

      await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' });

      const actual = readFile('lib-amd/index.js');

      // the AMD dependency list (everything up to the first `]`) declares no `@swc/helpers` module
      const amdDependencies = actual.slice(0, actual.indexOf(']'));
      expect(amdDependencies).not.toContain('@swc/helpers');
      expect(actual).toMatch(/function _inherits\(/);
    });

    it.each(['missing', 'missing-original', 'changed-map', 'changed-output-map', 'changed-output'])(
      `should reject AMD generation with %s cached compiler input`,
      async state => {
        createFile('lib/index.js', esmOutput);
        await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib', module: 'es6', target: 'es5' });
        const manifestPath = path.join(root, 'node_modules/.cache/fluentui-swc-transpile/lib.json');
        if (state === 'missing') {
          fs.rmSync(manifestPath);
        } else if (state === 'missing-original' || state === 'changed-map') {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
          if (state === 'missing-original') {
            delete manifest.files['index.js'].original;
          } else {
            manifest.files['index.js'].original.sourceMap = 'corrupt map';
          }
          fs.writeFileSync(manifestPath, JSON.stringify(manifest));
        } else if (state === 'changed-output-map') {
          createFile('lib/index.js.map', sourceMap);
        } else {
          fs.appendFileSync(path.join(root, 'lib/index.js'), '\n// changed');
        }

        await expect(
          transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' }),
        ).rejects.toThrow(/Rebuild the ESM output with tsc/);
      },
    );

    it(`should allow helper paths in strings without external helper imports`, async () => {
      createFile('lib/index.js', `export const message = 'from "@swc/helpers/_/_class_call_check"';`);

      await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' });

      expect(readFile('lib-amd/index.js')).toContain('message');
    });
  });

  describe(`idempotency`, () => {
    it(`should regenerate derived output when iteration settings change`, async () => {
      createFile(
        'lib/index.js',
        'export const entries = map => { const result = []; for (const entry of map) result.push(entry); return result; };',
      );
      const options = { root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' } as const;
      await transpileEmittedJs(options);
      const indexedOutput = readFile('lib-amd/index.js');

      const result = await transpileEmittedJs({ ...options, downlevelIteration: true });

      expect(result.transpiled).toEqual(['index.js']);
      expect(readFile('lib-amd/index.js')).not.toEqual(indexedOutput);
      expect((await transpileEmittedJs({ ...options, downlevelIteration: true })).transpiled).toEqual([]);
    });

    it(`should require fresh compiler emit when in-place iteration settings change`, async () => {
      createFile('lib/index.js', esmOutput);
      const options = { root, inputPath: 'lib', outputPath: 'lib', module: 'es6', target: 'es5' } as const;
      await transpileEmittedJs(options);

      await expect(transpileEmittedJs({ ...options, downlevelIteration: true })).rejects.toThrow(
        /Rebuild the output with tsc/,
      );

      createFile('lib/index.js', esmOutput);
      expect((await transpileEmittedJs({ ...options, downlevelIteration: true })).transpiled).toEqual(['index.js']);
    });

    it(`should accept unchanged compiler input when iteration settings change`, async () => {
      const source = '"use strict";\nexports.answer = 42;\n';
      createFile('lib-commonjs/index.js', source);
      const options = {
        root,
        inputPath: 'lib-commonjs',
        outputPath: 'lib-commonjs',
        module: 'commonjs',
        target: 'es5',
      } as const;
      await transpileEmittedJs(options);
      expect(readFile('lib-commonjs/index.js')).toEqual(source);

      await expect(transpileEmittedJs({ ...options, downlevelIteration: true })).resolves.not.toThrow();
    });

    it(`should not transpile already transpiled in place output again`, async () => {
      createFile('lib/index.js', esmOutput);
      createFile('lib/index.js.map', sourceMap);

      const first = await transpileEmittedJs({
        root,
        inputPath: 'lib',
        outputPath: 'lib',
        module: 'es6',
        target: 'es5',
      });
      const firstOutput = readFile('lib/index.js');

      const second = await transpileEmittedJs({
        root,
        inputPath: 'lib',
        outputPath: 'lib',
        module: 'es6',
        target: 'es5',
      });

      expect(first.transpiled).toEqual(['index.js']);
      expect(second.transpiled).toEqual([]);
      // the output (and its source map) is byte identical, it was not re-transformed nor re-chained
      expect(readFile('lib/index.js')).toEqual(firstOutput);
    });

    it(`should transpile again when the compiler emitted new output`, async () => {
      createFile('lib/index.js', esmOutput);

      await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib', module: 'es6', target: 'es5' });

      createFile('lib/index.js', `export const other = () => 'changed';`);

      const result = await transpileEmittedJs({
        root,
        inputPath: 'lib',
        outputPath: 'lib',
        module: 'es6',
        target: 'es5',
      });

      expect(result.transpiled).toEqual(['index.js']);
      expect(readFile('lib/index.js')).toContain('changed');
      expect(findModernSyntax(readFile('lib/index.js'))).toEqual([]);
    });

    it(`should transpile again when the target changed`, async () => {
      createFile('lib/index.js', esmOutput);

      await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib', module: 'es6', target: 'es5' });
      const result = await transpileEmittedJs({
        root,
        inputPath: 'lib',
        outputPath: 'lib',
        module: 'es6',
        target: 'es2015',
      });

      expect(result.transpiled).toEqual(['index.js']);
    });

    it(`should not transpile unchanged derived output again, but restore deleted files`, async () => {
      createFile('lib/index.js', esmOutput);
      createFile('lib/nested/other.js', esmOutput);

      await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' });

      fs.rmSync(path.join(root, 'lib-amd/nested/other.js'));

      const result = await transpileEmittedJs({
        root,
        inputPath: 'lib',
        outputPath: 'lib-amd',
        module: 'amd',
        target: 'es5',
      });

      expect(result.transpiled).toEqual([path.join('nested', 'other.js')]);
      expect(readFile('lib-amd/nested/other.js')).toMatch(/^define\(\[/);
    });
  });

  describe(`stale outputs`, () => {
    it(`should prune derived output which has no compiler emitted counterpart anymore`, async () => {
      createFile('lib/index.js', esmOutput);
      createFile('lib/removed.js', esmOutput);

      await transpileEmittedJs({ root, inputPath: 'lib', outputPath: 'lib-amd', module: 'amd', target: 'es5' });

      expect(fs.existsSync(path.join(root, 'lib-amd/removed.js'))).toBe(true);

      fs.rmSync(path.join(root, 'lib/removed.js'));

      const result = await transpileEmittedJs({
        root,
        inputPath: 'lib',
        outputPath: 'lib-amd',
        module: 'amd',
        target: 'es5',
      });

      expect(result.pruned).toEqual(['removed.js']);
      expect(fs.existsSync(path.join(root, 'lib-amd/removed.js'))).toBe(false);
      expect(fs.existsSync(path.join(root, 'lib-amd/index.js'))).toBe(true);
    });

    it(`should never prune in place output`, async () => {
      createFile('lib/index.js', esmOutput);

      const result = await transpileEmittedJs({
        root,
        inputPath: 'lib',
        outputPath: 'lib',
        module: 'es6',
        target: 'es5',
      });

      expect(result.pruned).toEqual([]);
      expect(fs.existsSync(path.join(root, 'lib/index.js'))).toBe(true);
    });
  });
});
