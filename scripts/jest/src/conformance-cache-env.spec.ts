import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';

const ConformanceCacheJsdomEnvironment = require('./conformance-cache-env');
const requireFromConformance = createRequire(
  path.resolve(__dirname, '../../../packages/react-conformance/package.json'),
);

const { createConformanceTsCache, shouldUseConformanceCache } = ConformanceCacheJsdomEnvironment;

function createTempProject(rootDir: string, name: string, compilerOptions: Record<string, unknown> = {}) {
  const projectDir = path.join(rootDir, name);
  const srcDir = path.join(projectDir, 'src');
  fs.mkdirSync(srcDir, { recursive: true });

  const componentPath = path.join(srcDir, 'Component.tsx');
  const indexPath = path.join(srcDir, 'index.ts');
  const tsconfigPath = path.join(projectDir, 'tsconfig.json');

  fs.writeFileSync(
    componentPath,
    [
      'export interface ComponentProps { label?: string; }',
      'export const Component = (_props: ComponentProps) => null;',
    ].join('\n'),
    'utf8',
  );
  fs.writeFileSync(indexPath, "export { Component } from './Component';\n", 'utf8');
  fs.writeFileSync(
    tsconfigPath,
    JSON.stringify({
      compilerOptions: {
        target: 'ES2019',
        module: 'ESNext',
        jsx: 'preserve',
        strict: true,
        ...compilerOptions,
      },
      include: ['src'],
    }),
    'utf8',
  );

  return { projectDir, componentPath, indexPath, tsconfigPath };
}

describe('conformance-cache-env', () => {
  describe('shouldUseConformanceCache', () => {
    it('enables caching in CI environments when not in watch mode', () => {
      expect(shouldUseConformanceCache({ CI: 'true' }, ['node', 'jest'])).toBe(true);
      expect(shouldUseConformanceCache({ GITHUB_ACTIONS: 'true' }, ['node', 'jest'])).toBe(true);
      expect(shouldUseConformanceCache({ TF_BUILD: 'True' }, ['node', 'jest'])).toBe(true);
    });

    it('disables caching locally by default and in watch mode', () => {
      expect(shouldUseConformanceCache({}, ['node', 'jest'])).toBe(false);
      expect(shouldUseConformanceCache({ CI: 'false' }, ['node', 'jest'])).toBe(false);
      expect(shouldUseConformanceCache({ CI: 'true' }, ['node', 'jest', '--watch'])).toBe(false);
      expect(shouldUseConformanceCache({ CI: 'true' }, ['node', 'jest', '--watchAll'])).toBe(false);
      expect(shouldUseConformanceCache({ CI: 'true' }, ['node', 'jest', '--watch=true'])).toBe(false);
      expect(shouldUseConformanceCache({ CI: 'true' }, ['node', 'jest', '--watchAll=true'])).toBe(false);
      expect(shouldUseConformanceCache({ FLUENT_JEST_CONFORMANCE_CACHE: '1' }, ['node', 'jest', '--watch'])).toBe(
        false,
      );
      expect(shouldUseConformanceCache({ FLUENT_JEST_CONFORMANCE_CACHE: '1' }, ['node', 'jest', '--watch=true'])).toBe(
        false,
      );
      expect(shouldUseConformanceCache({ CI: 'true' }, ['node', 'jest', '--watch=false'])).toBe(true);
      expect(shouldUseConformanceCache({ CI: 'true' }, ['node', 'jest', '--watchAll=false'])).toBe(true);
    });

    it('respects FLUENT_JEST_CONFORMANCE_CACHE explicit opt-in and opt-out', () => {
      expect(shouldUseConformanceCache({ CI: 'true', FLUENT_JEST_CONFORMANCE_CACHE: '0' }, ['node', 'jest'])).toBe(
        false,
      );
      expect(shouldUseConformanceCache({ CI: 'true', FLUENT_JEST_CONFORMANCE_CACHE: 'false' }, ['node', 'jest'])).toBe(
        false,
      );
      expect(shouldUseConformanceCache({ FLUENT_JEST_CONFORMANCE_CACHE: '1' }, ['node', 'jest'])).toBe(true);
    });
  });

  describe('createConformanceTsCache', () => {
    let tmpDir: string;

    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fluent-conformance-cache-'));
    });

    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('lazy-loads typescript and react-docgen-typescript only when invoked', () => {
      const loadTypescript = jest.fn(() => requireFromConformance('typescript'));
      const loadDocgen = jest.fn(() => requireFromConformance('react-docgen-typescript'));

      const cache = createConformanceTsCache({ maxEntries: 2, loadTypescript, loadDocgen });
      expect(loadTypescript).not.toHaveBeenCalled();
      expect(loadDocgen).not.toHaveBeenCalled();

      const proj = createTempProject(tmpDir, 'lazy');
      const program = cache.createTsProgram(proj.componentPath);
      expect(loadTypescript).toHaveBeenCalledTimes(1);
      expect(loadDocgen).not.toHaveBeenCalled();

      const docs = cache.getComponentDoc(proj.componentPath, program);
      expect(loadDocgen).toHaveBeenCalledTimes(1);
      expect(docs.map((d: { displayName: string }) => d.displayName)).toEqual(['Component']);
    });

    it('reuses ts.Program and FileParser across repeated calls for the same project', () => {
      const cache = createConformanceTsCache({ maxEntries: 2 });
      const proj = createTempProject(tmpDir, 'reuse');

      const program1 = cache.createTsProgram(proj.componentPath);
      const program2 = cache.createTsProgram(proj.componentPath);

      expect(program2).toBe(program1);

      const docs1 = cache.getComponentDoc(proj.componentPath, program1);
      const docs2 = cache.getComponentDoc(proj.componentPath, program2);

      expect(docs1).toEqual(docs2);
      expect(cache.getStats()).toEqual({
        programBuilds: 1,
        programCacheHits: 1,
        programEvictions: 0,
        parserBuilds: 1,
        parserCacheHits: 1,
        size: 1,
      });
    });

    it('isolates cache entries when compiler options or config files differ', () => {
      const cache = createConformanceTsCache({ maxEntries: 2 });
      const proj = createTempProject(tmpDir, 'configs', { strict: true });
      const altTsconfigPath = path.join(proj.projectDir, 'tsconfig.alt.json');
      fs.writeFileSync(
        altTsconfigPath,
        JSON.stringify({
          compilerOptions: { target: 'ES2020', module: 'CommonJS', jsx: 'preserve', strict: false },
          include: ['src'],
        }),
        'utf8',
      );

      const defaultProgram = cache.createTsProgram(proj.componentPath);
      const altProgram = cache.createTsProgram(proj.componentPath, {
        configDir: proj.projectDir,
        configName: 'tsconfig.alt.json',
      });

      expect(altProgram).not.toBe(defaultProgram);
      expect(cache.getStats().programBuilds).toBe(2);
      expect(cache.getStats().size).toBe(2);
    });

    it('enforces bounded LRU eviction at maxEntries', () => {
      const cache = createConformanceTsCache({ maxEntries: 2 });
      const p1 = createTempProject(tmpDir, 'p1');
      const p2 = createTempProject(tmpDir, 'p2');
      const p3 = createTempProject(tmpDir, 'p3');

      const prog1 = cache.createTsProgram(p1.componentPath);
      const prog2 = cache.createTsProgram(p2.componentPath);
      // Touch p1 so p2 becomes least-recently used.
      expect(cache.createTsProgram(p1.componentPath)).toBe(prog1);

      const prog3 = cache.createTsProgram(p3.componentPath);
      expect(prog3).not.toBe(prog1);
      expect(prog3).not.toBe(prog2);
      expect(cache.getStats().size).toBe(2);
      expect(cache.getStats().programEvictions).toBe(1);

      // p1 should still be cached; p2 must rebuild.
      expect(cache.createTsProgram(p1.componentPath)).toBe(prog1);
      const rebuiltProg2 = cache.createTsProgram(p2.componentPath);
      expect(rebuiltProg2).not.toBe(prog2);
      expect(cache.getStats().size).toBe(2);
      expect(cache.getStats().programEvictions).toBe(2);
    });

    it('throws the expected error when a component is not referenced from src/index.ts', () => {
      const cache = createConformanceTsCache({ maxEntries: 2 });
      const proj = createTempProject(tmpDir, 'orphan');
      const orphanPath = path.join(proj.projectDir, 'src', 'Orphan.tsx');
      fs.writeFileSync(orphanPath, 'export const Orphan = () => null;\n', 'utf8');

      expect(() => cache.createTsProgram(orphanPath)).toThrow(
        `Component file "${orphanPath}" does not appear to be referenced from the project index file`,
      );
    });
  });

  describe('ConformanceCacheJsdomEnvironment', () => {
    let originalArgv: string[];

    beforeEach(() => {
      originalArgv = process.argv;
      process.argv = ['node', 'jest'];
    });

    afterEach(() => {
      process.argv = originalArgv;
    });

    function createEnvironment(globalConfig: { watch?: boolean; watchAll?: boolean }) {
      return new ConformanceCacheJsdomEnvironment(
        {
          globalConfig,
          projectConfig: {
            testEnvironmentOptions: {},
            globals: {},
          },
        },
        {
          console,
          docblockPragmas: {},
          testPath: __filename,
        },
      );
    }

    it('installs the host-realm cache when watch and watchAll are false', async () => {
      const env = createEnvironment({ watch: false, watchAll: false });
      try {
        expect(env.global[ConformanceCacheJsdomEnvironment.CONFORMANCE_TS_CACHE_GLOBAL]).toBeDefined();
      } finally {
        await env.teardown();
      }
    });

    it('omits the host-realm cache when Jest globalConfig enables watch or watchAll', async () => {
      const watchEnv = createEnvironment({ watch: true, watchAll: false });
      try {
        expect(watchEnv.global[ConformanceCacheJsdomEnvironment.CONFORMANCE_TS_CACHE_GLOBAL]).toBeUndefined();
      } finally {
        await watchEnv.teardown();
      }

      const watchAllEnv = createEnvironment({ watch: false, watchAll: true });
      try {
        expect(watchAllEnv.global[ConformanceCacheJsdomEnvironment.CONFORMANCE_TS_CACHE_GLOBAL]).toBeUndefined();
      } finally {
        await watchAllEnv.teardown();
      }
    });
  });
});
