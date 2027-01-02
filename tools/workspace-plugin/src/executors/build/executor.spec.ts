import { type ExecutorContext, logger, stripIndents } from '@nx/devkit';

import { BuildExecutorSchema } from './schema';
import executor from './executor';
import buildJsExecutor from './build-js-executor';
import { join } from 'node:path';
import { existsSync, readFileSync, readdirSync, appendFileSync, writeFileSync } from 'node:fs';

// ===== mocks start =====
import { rm } from 'node:fs/promises';
import { measureStart, measureEnd } from '../../utils';
// ===== mocks end =====

const options: BuildExecutorSchema = {
  sourceRoot: 'src',
  outputPathRoot: 'libs/proj/dist',
  moduleOutput: [
    {
      module: 'commonjs',
      outputPath: 'lib-commonjs',
    },
    {
      module: 'es6',
      outputPath: 'lib',
    },
  ],
  assets: [
    {
      input: 'libs/proj/',
      output: 'assets/',
      glob: '*.md',
    },
  ],
  generateApi: true,
  clean: true,
};

const workspaceRoot = join(__dirname, '__fixtures__/executor');

const context: ExecutorContext = {
  root: workspaceRoot,
  cwd: process.cwd(),
  isVerbose: false,
  projectName: 'proj',
  projectsConfigurations: {
    version: 2,
    projects: {
      proj: {
        root: 'libs/proj',
        name: 'proj',
      },
    },
  },
  nxJsonConfiguration: {},
  projectGraph: { nodes: {}, dependencies: {} },
};

jest.mock('node:fs/promises', () => {
  const actualFs = jest.requireActual('node:fs/promises');

  return {
    ...actualFs,
    rm: jest.fn(actualFs.rm),
  };
});

jest.mock('../../utils', () => {
  return {
    measureStart: jest.fn(),
    measureEnd: jest.fn(),
  };
});

const rmMock = rm as jest.Mock;
const measureStartMock = measureStart as jest.Mock;
const measureEndMock = measureEnd as jest.Mock;

describe('Build Executor', () => {
  beforeEach(() => {
    // mute api extractor - START
    jest.spyOn(console, 'log').mockImplementation(() => {
      return;
    });
    jest.spyOn(console, 'warn').mockImplementation(() => {
      return;
    });
    // mute api extractor - END
  });

  it('runs build and api-generation and fails on api update', async () => {
    const loggerLogSpy = jest.spyOn(logger, 'log').mockImplementation(() => {
      return;
    });
    const loggerVerboseSpy = jest.spyOn(logger, 'verbose').mockImplementation(() => {
      return;
    });

    const output = await executor(options, context);
    expect(output.success).toBe(true);

    const loggerLogSpyCalls = loggerLogSpy.mock.calls.flat();
    const [clearLogs, ...restOfLogs] = loggerLogSpyCalls;

    expect(stripIndents`${clearLogs}`).toEqual(stripIndents`
      Cleaning outputs:

       - ${workspaceRoot}/libs/proj/lib-commonjs
       - ${workspaceRoot}/libs/proj/lib
       - ${workspaceRoot}/libs/proj/dist/assets/spec.md
    `);

    expect(restOfLogs).toEqual([
      'Compiling with SWC for module:es6...',
      'Processing griffel AOT with babel: 1 files',
      'Compiling with SWC for module:commonjs...',
    ]);

    expect(loggerVerboseSpy.mock.calls.flat()).toEqual([
      `Applying transforms: 0`,
      `babel: transformed ${workspaceRoot}/libs/proj/lib/greeter.styles.js`,
      `Applying transforms: 0`,
    ]);

    expect(rmMock.mock.calls.flat()).toEqual([
      `${workspaceRoot}/libs/proj/lib-commonjs`,
      {
        force: true,
        recursive: true,
      },
      `${workspaceRoot}/libs/proj/lib`,
      {
        force: true,
        recursive: true,
      },
      `${workspaceRoot}/libs/proj/dist/assets/spec.md`,
      {
        force: true,
        recursive: true,
      },
    ]);

    expect(measureStartMock).toHaveBeenCalledTimes(2);
    expect(measureEndMock).toHaveBeenCalledTimes(2);

    // =====================
    // assert build Assets
    // =====================
    expect(existsSync(join(workspaceRoot, 'libs/proj/etc', 'proj.api.md'))).toBe(true);
    expect(existsSync(join(workspaceRoot, 'libs/proj/dist', 'index.d.ts'))).toBe(true);
    expect(existsSync(join(workspaceRoot, 'libs/proj/dist/assets', 'spec.md'))).toBe(true);
    expect(readdirSync(join(workspaceRoot, 'libs/proj/lib'))).toEqual([
      'greeter.js',
      'greeter.js.map',
      'greeter.styles.js',
      'greeter.styles.js.map',
      'index.js',
      'index.js.map',
      'utils',
    ]);
    expect(readdirSync(join(workspaceRoot, 'libs/proj/lib-commonjs'))).toEqual([
      'greeter.js',
      'greeter.js.map',
      'greeter.styles.js',
      'greeter.styles.js.map',
      'index.js',
      'index.js.map',
      'utils',
    ]);

    // ====================================
    // assert generateAPI output based on settings
    // ====================================
    expect(readFileSync(join(workspaceRoot, 'libs/proj/dist/index.d.ts'), 'utf-8')).toMatchInlineSnapshot(`
      "export declare function greeter(greeting: string, user: User): string;

      declare type User = {
          name: string;
          hometown?: {
              name: string;
          };
      };

      export { }
      "
    `);
    expect(readFileSync(join(workspaceRoot, 'libs/proj/etc/proj.api.md'), 'utf-8')).toMatchInlineSnapshot(`
      "## API Report File for \\"proj\\"

      > Do not edit this file. It is a report generated by [API Extractor](https://api-extractor.com/).

      \`\`\`ts

      // @public (undocumented)
      export function greeter(greeting: string, user: User): string;

      // (No @packageDocumentation comment for this package)

      \`\`\`
      "
    `);

    // ====================================
    // assert swc output based on settings
    // ====================================
    expect(readFileSync(join(workspaceRoot, 'libs/proj/lib/greeter.js'), 'utf-8')).toMatchInlineSnapshot(`
      "import { useStyles } from './greeter.styles';
      export function greeter(greeting, user) {
          const styles = useStyles();
          return \`<h1 class=\\"\${styles}\\">\${greeting} \${user.name} from \${user.hometown?.name}</h1>\`;
      }
      "
    `);
    expect(readFileSync(join(workspaceRoot, 'libs/proj/lib/greeter.js.map'), 'utf-8')).toMatchInlineSnapshot(
      `"{\\"version\\":3,\\"sources\\":[\\"../src/greeter.ts\\"],\\"sourcesContent\\":[\\"import { useStyles } from './greeter.styles';\\\\nexport function greeter(greeting: string, user: User): string {\\\\n  const styles = useStyles();\\\\n  return \`<h1 class=\\\\\\"\${styles}\\\\\\">\${greeting} \${user.name} from \${user.hometown?.name}</h1>\`;\\\\n}\\\\n\\\\ntype User = {\\\\n  name: string;\\\\n  hometown?: {\\\\n    name: string;\\\\n  };\\\\n};\\\\n\\"],\\"names\\":[\\"useStyles\\",\\"greeter\\",\\"greeting\\",\\"user\\",\\"styles\\",\\"name\\",\\"hometown\\"],\\"mappings\\":\\"AAAA,SAASA,SAAS,QAAQ,mBAAmB;AAC7C,OAAO,SAASC,QAAQC,QAAgB,EAAEC,IAAU;IAClD,MAAMC,SAASJ;IACf,OAAO,CAAC,WAAW,EAAEI,OAAO,EAAE,EAAEF,SAAS,CAAC,EAAEC,KAAKE,IAAI,CAAC,MAAM,EAAEF,KAAKG,QAAQ,EAAED,KAAK,KAAK,CAAC;AAC1F\\"}"`,
    );

    expect(readFileSync(join(workspaceRoot, 'libs/proj/lib-commonjs/greeter.js'), 'utf-8')).toMatchInlineSnapshot(`
      "\\"use strict\\";
      Object.defineProperty(exports, \\"__esModule\\", {
          value: true
      });
      Object.defineProperty(exports, \\"greeter\\", {
          enumerable: true,
          get: function() {
              return greeter;
          }
      });
      const _greeterstyles = require(\\"./greeter.styles\\");
      function greeter(greeting, user) {
          const styles = (0, _greeterstyles.useStyles)();
          return \`<h1 class=\\"\${styles}\\">\${greeting} \${user.name} from \${user.hometown?.name}</h1>\`;
      }
      "
    `);

    for (const [outputFile, sourceFile, expectedSource] of [
      ['lib/greeter.js.map', 'src/greeter.ts', '../src/greeter.ts'],
      ['lib/utils/nested.js.map', 'src/utils/nested.ts', '../../src/utils/nested.ts'],
      ['lib-commonjs/greeter.js.map', 'src/greeter.ts', '../src/greeter.ts'],
      ['lib-commonjs/utils/nested.js.map', 'src/utils/nested.ts', '../../src/utils/nested.ts'],
    ]) {
      const map = JSON.parse(readFileSync(join(workspaceRoot, 'libs/proj', outputFile), 'utf-8'));
      expect(map.sources).toEqual([expectedSource]);
      expect(map.sourcesContent).toEqual([readFileSync(join(workspaceRoot, 'libs/proj', sourceFile), 'utf-8')]);
    }

    // =====================
    // assert griffel AOT
    // =====================
    expect(readFileSync(join(workspaceRoot, 'libs/proj/lib/greeter.styles.js'), 'utf-8')).toMatchInlineSnapshot(`
      "import { __styles } from '@griffel/react';
      export const useStyles = /*#__PURE__*/__styles({
        root: {
          sj55zd: \\"fe3e8s9\\"
        }
      }, {
        d: [\\".fe3e8s9{color:red;}\\"]
      });"
    `);
    expect(readFileSync(join(workspaceRoot, 'libs/proj/lib-commonjs/greeter.styles.js'), 'utf-8'))
      .toMatchInlineSnapshot(`
      "\\"use strict\\";
      Object.defineProperty(exports, \\"__esModule\\", {
          value: true
      });
      Object.defineProperty(exports, \\"useStyles\\", {
          enumerable: true,
          get: function() {
              return useStyles;
          }
      });
      const _react = require(\\"@griffel/react\\");
      const useStyles = /*#__PURE__*/ (0, _react.__styles)({
          root: {
              sj55zd: \\"fe3e8s9\\"
          }
      }, {
          d: [
              \\".fe3e8s9{color:red;}\\"
          ]
      });
      "
    `);

    // ==================
    // update api public surface to simulate out of date api.md which will fail the executor
    // ==================

    const publicApiFilePath = join(workspaceRoot, 'libs/proj/src/index.ts');
    const originalApiContent = readFileSync(publicApiFilePath);
    const existingEnvVariableCi = process.env.CI;

    appendFileSync(publicApiFilePath, `export const hello='new public api';\n`);
    // force api-extractor CI behaviors to fail on both Local/CI
    process.env.CI = 'true';

    const outputFailed = await executor(options, context);
    expect(outputFailed.success).toBe(false);

    // cleanup
    writeFileSync(publicApiFilePath, originalApiContent, 'utf-8');
    if (existingEnvVariableCi) {
      process.env.CI = existingEnvVariableCi;
    }
  }, 60000);

  describe(`#enableGriffelRawStyles`, () => {
    it('generates raw styles files when enableGriffelRawStyles is enabled', async () => {
      const loggerLogSpy = jest.spyOn(logger, 'log').mockImplementation(() => {
        return;
      });
      const optionsWithRawStyles: BuildExecutorSchema = {
        ...options,
        enableGriffelRawStyles: true,
      };

      const output = await executor(optionsWithRawStyles, context);
      expect(output.success).toBe(true);

      expect(loggerLogSpy.mock.calls.flat()).toContain('💅 Griffel RAW styles output enabled');

      // =====================
      // assert raw styles files are generated
      // =====================
      expect(existsSync(join(workspaceRoot, 'libs/proj/lib/greeter.styles.raw.js'))).toBe(true);
      expect(existsSync(join(workspaceRoot, 'libs/proj/lib/greeter.styles.raw.js.map'))).toBe(true);
      expect(existsSync(join(workspaceRoot, 'libs/proj/lib-commonjs/greeter.styles.raw.js'))).toBe(true);
      expect(existsSync(join(workspaceRoot, 'libs/proj/lib-commonjs/greeter.styles.raw.js.map'))).toBe(true);

      // =====================
      // assert raw styles content matches the original SWC-compiled styles (before Griffel transformation)
      // =====================
      expect(readFileSync(join(workspaceRoot, 'libs/proj/lib/greeter.styles.raw.js'), 'utf-8')).toMatchInlineSnapshot(`
      "import { makeStyles } from '@griffel/react';
      export const useStyles = makeStyles({
          root: {
              color: 'red'
          }
      });
      "
    `);
      expect(readFileSync(join(workspaceRoot, 'libs/proj/lib-commonjs/greeter.styles.raw.js'), 'utf-8'))
        .toMatchInlineSnapshot(`
      "\\"use strict\\";
      Object.defineProperty(exports, \\"__esModule\\", {
          value: true
      });
      Object.defineProperty(exports, \\"useStyles\\", {
          enumerable: true,
          get: function() {
              return useStyles;
          }
      });
      const _react = require(\\"@griffel/react\\");
      const useStyles = (0, _react.makeStyles)({
          root: {
              color: 'red'
          }
      });
      "
    `);

      // =====================
      // showcase that babel transformation creates invalid source map - which differs with raw styles source maps produced by SWC-compiled source maps (before Griffel transformation)
      // =====================
      const originalMapContent = readFileSync(join(workspaceRoot, 'libs/proj/lib/greeter.styles.js.map'), 'utf-8');
      const rawMapContent = readFileSync(join(workspaceRoot, 'libs/proj/lib/greeter.styles.raw.js.map'), 'utf-8');
      expect(rawMapContent).not.toBe(originalMapContent);

      const originalMapContentCommonjs = readFileSync(
        join(workspaceRoot, 'libs/proj/lib-commonjs/greeter.styles.js.map'),
        'utf-8',
      );
      const rawMapContentCommonjs = readFileSync(
        join(workspaceRoot, 'libs/proj/lib-commonjs/greeter.styles.raw.js.map'),
        'utf-8',
      );
      expect(rawMapContentCommonjs).not.toBe(originalMapContentCommonjs);
    }, 60000);

    it('does not generate raw styles files when enableGriffelRawStyles is disabled', async () => {
      const loggerLogSpy = jest.spyOn(logger, 'log').mockImplementation(() => {
        return;
      });
      const optionsWithoutRawStyles: BuildExecutorSchema = {
        ...options,
        enableGriffelRawStyles: false,
      };

      const output = await executor(optionsWithoutRawStyles, context);
      expect(output.success).toBe(true);

      expect(loggerLogSpy.mock.calls.flat()).not.toContain('💅 Griffel RAW styles output enabled');

      // =====================
      // assert raw styles files are NOT generated
      // =====================
      expect(existsSync(join(workspaceRoot, 'libs/proj/lib/greeter.styles.raw.js'))).toBe(false);
      expect(existsSync(join(workspaceRoot, 'libs/proj/lib/greeter.styles.raw.js.map'))).toBe(false);
      expect(existsSync(join(workspaceRoot, 'libs/proj/lib-commonjs/greeter.styles.raw.js'))).toBe(false);
      expect(existsSync(join(workspaceRoot, 'libs/proj/lib-commonjs/greeter.styles.raw.js.map'))).toBe(false);
    }, 60000);
  });

  describe(`#__esmFirst`, () => {
    const esmFirstContext: ExecutorContext = {
      root: workspaceRoot,
      cwd: process.cwd(),
      isVerbose: false,
      projectName: 'esm-first-proj',
      projectsConfigurations: {
        version: 2,
        projects: {
          'esm-first-proj': {
            root: 'libs/esm-first-proj',
            name: 'esm-first-proj',
          },
        },
      },
      nxJsonConfiguration: {},
      projectGraph: { nodes: {}, dependencies: {} },
    };

    it('renames lib-commonjs output to *.cjs, rewrites relative require() extensions, and copies dist/*.d.cts', async () => {
      const esmFirstOptions: BuildExecutorSchema = {
        sourceRoot: 'src',
        outputPathRoot: 'libs/esm-first-proj/dist',
        moduleOutput: [
          { module: 'es6', outputPath: 'lib' },
          { module: 'commonjs', outputPath: 'lib-commonjs' },
        ],
        assets: [],
        generateApi: true,
        clean: true,
        __esmFirst: true,
      };

      const output = await executor(esmFirstOptions, esmFirstContext);
      expect(output.success).toBe(true);

      // ESM (`lib`) output keeps *.js, with fully-resolved relative specifiers (resolveFully, driven by .swcrc's jsc.baseUrl)
      expect(readdirSync(join(workspaceRoot, 'libs/esm-first-proj/lib')).sort()).toEqual([
        'greeter.js',
        'greeter.js.map',
        'helper.js',
        'helper.js.map',
        'index.js',
        'index.js.map',
      ]);
      const greeterEsm = readFileSync(join(workspaceRoot, 'libs/esm-first-proj/lib/greeter.js'), 'utf-8');
      expect(greeterEsm).toContain(`./helper.js`);

      // commonjs output is renamed to *.cjs and its relative `require()` is rewritten to the `.cjs` extension
      expect(readdirSync(join(workspaceRoot, 'libs/esm-first-proj/lib-commonjs')).sort()).toEqual([
        'greeter.cjs',
        'greeter.cjs.map',
        'helper.cjs',
        'helper.cjs.map',
        'index.cjs',
        'index.cjs.map',
      ]);
      const greeterCjs = readFileSync(join(workspaceRoot, 'libs/esm-first-proj/lib-commonjs/greeter.cjs'), 'utf-8');
      expect(greeterCjs).toContain(`require("./helper.cjs")`);
      expect(greeterCjs).not.toContain(`./helper.js`);

      // package.json itself is never modified by this temporary flag
      expect(readFileSync(join(workspaceRoot, 'libs/esm-first-proj/package.json'), 'utf-8')).toBe(
        '{\n  "name": "esm-first-proj"\n}\n',
      );

      // `copyCjsTypes` is driven by the same `isEsmPackage` flag as the `.cjs` rename - unified via `options.isEsmPackage`
      expect(existsSync(join(workspaceRoot, 'libs/esm-first-proj/dist/index.d.cts'))).toBe(true);
      expect(readFileSync(join(workspaceRoot, 'libs/esm-first-proj/dist/index.d.cts'), 'utf-8')).toBe(
        readFileSync(join(workspaceRoot, 'libs/esm-first-proj/dist/index.d.ts'), 'utf-8'),
      );
    }, 60000);

    it('fails fast when ESM-first postprocessing is enabled but .swcrc is missing "jsc.baseUrl"', async () => {
      // `libs/proj/.swcrc` has no `jsc.baseUrl`, so its commonjs output never gets extensioned relative
      // `require()` specifiers - renaming those files to `.cjs` would ship an unrequireable package.
      const optionsWithoutBaseUrl: BuildExecutorSchema = {
        ...options,
        __esmFirst: true,
      };

      await expect(executor(optionsWithoutBaseUrl, context)).rejects.toThrow(/jsc\.baseUrl/);
    });
  });

  describe(`#reactCompiler`, () => {
    const reactCompilerContext: ExecutorContext = {
      root: workspaceRoot,
      cwd: process.cwd(),
      isVerbose: false,
      projectName: 'react-compiler-proj',
      projectsConfigurations: {
        version: 2,
        projects: {
          'react-compiler-proj': {
            root: 'libs/react-compiler-proj',
            name: 'react-compiler-proj',
          },
        },
      },
      nxJsonConfiguration: {},
      projectGraph: { nodes: {}, dependencies: {} },
    };

    it('applies react-compiler transforms to ESM output (without styles)', async () => {
      jest.spyOn(logger, 'log').mockImplementation(() => {
        return;
      });
      jest.spyOn(logger, 'verbose').mockImplementation(() => {
        return;
      });

      const reactCompilerOptions: BuildExecutorSchema = {
        sourceRoot: 'src',
        outputPathRoot: 'libs/react-compiler-proj/dist',
        moduleOutput: [
          { module: 'es6', outputPath: 'lib' },
          { module: 'commonjs', outputPath: 'lib-commonjs' },
        ],
        assets: [],
        generateApi: false,
        clean: true,
        reactCompiler: true,
      };

      const output = await executor(reactCompilerOptions, reactCompilerContext);
      expect(output.success).toBe(true);

      // assert react-compiler memoization cache is present in ESM output
      expect(readFileSync(join(workspaceRoot, 'libs/react-compiler-proj/lib/Counter.js'), 'utf-8'))
        .toMatchInlineSnapshot(`
        "import { c as _c } from \\"react/compiler-runtime\\";
        import * as React from 'react';
        export function Counter(t0) {
            const $ = _c(2);
            const { initialCount: t1 } = t0;
            const initialCount = t1 === undefined ? 0 : t1;
            const [count, setCount] = React.useState(initialCount);
            let t2;
            if ($[0] !== count) {
                t2 = /*#__PURE__*/ React.createElement(\\"div\\", null, /*#__PURE__*/ React.createElement(\\"p\\", null, \\"Count: \\", count), /*#__PURE__*/ React.createElement(\\"button\\", {
                    onClick: ()=>setCount(count + 1)
                }, \\"Increment\\"));
                $[0] = count;
                $[1] = t2;
            } else {
                t2 = $[1];
            }
            return t2;
        }
        "
      `);

      // assert intermediate directory is cleaned up
      expect(existsSync(join(workspaceRoot, 'libs/react-compiler-proj/temp/react-compiler-intermediate'))).toBe(false);
    }, 60000);

    it('applies react-compiler before griffel AOT (with styles)', async () => {
      jest.spyOn(logger, 'log').mockImplementation(() => {
        return;
      });
      jest.spyOn(logger, 'verbose').mockImplementation(() => {
        return;
      });

      const optionsWithReactCompiler: BuildExecutorSchema = {
        ...options,
        reactCompiler: true,
      };

      const output = await executor(optionsWithReactCompiler, context);
      expect(output.success).toBe(true);

      // assert greeter.js ESM output is valid (react-compiler ran on TS source, SWC compiled from intermediate)
      expect(readFileSync(join(workspaceRoot, 'libs/proj/lib/greeter.js'), 'utf-8')).toMatchInlineSnapshot(`
        "import { useStyles } from './greeter.styles';
        export function greeter(greeting, user) {
            const styles = useStyles();
            return \`<h1 class=\\"\${styles}\\">\${greeting} \${user.name} from \${user.hometown?.name}</h1>\`;
        }
        "
      `);

      // assert griffel AOT still applied correctly on styles files
      expect(readFileSync(join(workspaceRoot, 'libs/proj/lib/greeter.styles.js'), 'utf-8')).toMatchInlineSnapshot(`
        "import { __styles } from '@griffel/react';
        export const useStyles = /*#__PURE__*/__styles({
          root: {
            sj55zd: \\"fe3e8s9\\"
          }
        }, {
          d: [\\".fe3e8s9{color:red;}\\"]
        });"
      `);

      // assert intermediate directory is cleaned up
      expect(existsSync(join(workspaceRoot, 'libs/proj/temp/react-compiler-intermediate'))).toBe(false);
    }, 60000);
  });

  describe(`#generateApi: false`, () => {
    it('skips generate-api and copyCjsTypes without touching dist declarations', async () => {
      jest.spyOn(logger, 'log').mockImplementation(() => {
        return;
      });
      jest.spyOn(logger, 'verbose').mockImplementation(() => {
        return;
      });

      const projDistDir = join(workspaceRoot, 'libs/react-compiler-proj/dist');
      const sentinelDts = join(projDistDir, 'index.d.ts');
      const sentinelDcts = join(projDistDir, 'index.d.cts');
      const swcrcPath = join(workspaceRoot, 'libs/react-compiler-proj/.swcrc');
      const originalSwcrc = readFileSync(swcrcPath, 'utf-8');

      // Enable jsc.baseUrl temporarily so __esmFirst passes the resolveFully guard.
      const parsedSwcrc = JSON.parse(originalSwcrc);
      parsedSwcrc.jsc = { ...parsedSwcrc.jsc, baseUrl: '.' };
      writeFileSync(swcrcPath, JSON.stringify(parsedSwcrc, null, 2), 'utf-8');

      try {
        await rm(projDistDir, { recursive: true, force: true });
        require('node:fs').mkdirSync(projDistDir, { recursive: true });
        writeFileSync(sentinelDts, 'export declare const sentinel: true;\n', 'utf-8');

        const jsOnlyContext: ExecutorContext = {
          ...context,
          projectName: 'react-compiler-proj',
          projectsConfigurations: {
            version: 2,
            projects: {
              'react-compiler-proj': {
                root: 'libs/react-compiler-proj',
                name: 'react-compiler-proj',
              },
            },
          },
        };

        const jsOnlyOptions: BuildExecutorSchema = {
          sourceRoot: 'src',
          outputPathRoot: 'libs/react-compiler-proj',
          moduleOutput: [
            { module: 'es6', outputPath: 'lib' },
            { module: 'commonjs', outputPath: 'lib-commonjs' },
          ],
          assets: [],
          generateApi: false,
          __esmFirst: true,
          clean: true,
        };

        const output = await executor(jsOnlyOptions, jsOnlyContext);
        expect(output.success).toBe(true);

        // JS outputs exist (with .cjs rename), while dist/*.d.ts is untouched and *.d.cts was not created.
        expect(existsSync(join(workspaceRoot, 'libs/react-compiler-proj/lib/Counter.js'))).toBe(true);
        expect(existsSync(join(workspaceRoot, 'libs/react-compiler-proj/lib-commonjs/Counter.cjs'))).toBe(true);
        expect(readFileSync(sentinelDts, 'utf-8')).toBe('export declare const sentinel: true;\n');
        expect(existsSync(sentinelDcts)).toBe(false);
      } finally {
        writeFileSync(swcrcPath, originalSwcrc, 'utf-8');
        await rm(projDistDir, { recursive: true, force: true });
      }
    }, 60000);
  });

  describe(`#compileJs: false`, () => {
    it('skips cleanOutput, JS compilation, and asset copy while emitting declarations without touching lib', async () => {
      jest.spyOn(logger, 'log').mockImplementation(() => {
        return;
      });
      jest.spyOn(logger, 'verbose').mockImplementation(() => {
        return;
      });

      const libDir = join(workspaceRoot, 'libs/proj/lib');
      const sentinelJs = join(libDir, 'sentinel.js');
      require('node:fs').mkdirSync(libDir, { recursive: true });
      writeFileSync(sentinelJs, 'export const sentinel = true;\n', 'utf-8');
      rmMock.mockClear();

      try {
        const output = await executor({ ...options, compileJs: false }, context);
        expect(output.success).toBe(true);
        expect(rmMock).not.toHaveBeenCalled();
        expect(readFileSync(sentinelJs, 'utf-8')).toBe('export const sentinel = true;\n');
        expect(existsSync(join(workspaceRoot, 'libs/proj/dist/index.d.ts'))).toBe(true);
      } finally {
        await rm(sentinelJs, { force: true });
      }
    }, 60000);
  });

  describe('build-js executor wrapper', () => {
    it('enforces JS-only build even when generateApi is omitted or overridden with compileJs: false', async () => {
      jest.spyOn(logger, 'log').mockImplementation(() => {
        return;
      });
      jest.spyOn(logger, 'verbose').mockImplementation(() => {
        return;
      });

      const projDistDir = join(workspaceRoot, 'libs/react-compiler-proj/dist');
      const sentinelDts = join(projDistDir, 'index.d.ts');
      require('node:fs').mkdirSync(projDistDir, { recursive: true });
      writeFileSync(sentinelDts, 'export declare const untouched: true;\n', 'utf-8');

      const jsContext: ExecutorContext = {
        root: workspaceRoot,
        cwd: process.cwd(),
        isVerbose: false,
        projectName: 'react-compiler-proj',
        projectsConfigurations: {
          version: 2,
          projects: {
            'react-compiler-proj': {
              root: 'libs/react-compiler-proj',
              name: 'react-compiler-proj',
            },
          },
        },
        nxJsonConfiguration: {},
        projectGraph: { nodes: {}, dependencies: {} },
      };

      const baseJsOptions: BuildExecutorSchema = {
        sourceRoot: 'src',
        outputPathRoot: 'libs/react-compiler-proj',
        moduleOutput: [
          { module: 'es6', outputPath: 'lib' },
          { module: 'commonjs', outputPath: 'lib-commonjs' },
        ],
        assets: [],
        clean: true,
      };

      try {
        // Explicit `build-js` target omitting `generateApi` must default to JS-only.
        const omittedRes = await buildJsExecutor(baseJsOptions, jsContext);
        expect(omittedRes.success).toBe(true);
        expect(existsSync(join(workspaceRoot, 'libs/react-compiler-proj/lib/Counter.js'))).toBe(true);
        expect(readFileSync(sentinelDts, 'utf-8')).toBe('export declare const untouched: true;\n');

        // Forwarded CLI flags from `build` (`--generateApi=true --compileJs=false`) must still run JS-only.
        const forwardedRes = await buildJsExecutor(
          { ...baseJsOptions, generateApi: true, compileJs: false },
          jsContext,
        );
        expect(forwardedRes.success).toBe(true);
        expect(existsSync(join(workspaceRoot, 'libs/react-compiler-proj/lib/Counter.js'))).toBe(true);
        expect(readFileSync(sentinelDts, 'utf-8')).toBe('export declare const untouched: true;\n');
      } finally {
        await rm(projDistDir, { recursive: true, force: true });
      }
    }, 60000);
  });
});
