// @ts-check

const fs = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');

const JSDOMEnvironment = require('jest-environment-jsdom').default;

const { isWatchModeArgv, shouldUseConformanceCache } = require('./shared');

const CONFORMANCE_TS_CACHE_GLOBAL = '__FLUENT_CONFORMANCE_TS_CACHE__';
const DEFAULT_MAX_CACHED_PROGRAMS = 2;
const MAX_CACHED_CONFIGS = 8;

const conformancePackageJson = path.resolve(__dirname, '../../../packages/react-conformance/package.json');
const requireFromConformance = createRequire(conformancePackageJson);

/**
 * Stable JSON serialization for compiler options so identical configurations
 * map to the same cache key regardless of key insertion order.
 *
 * @param {unknown} value
 * @returns {string}
 */
function canonicalizeValue(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(item => canonicalizeValue(item)).join(',')}]`;
  }
  const entries = Object.entries(value)
    .filter(([, v]) => v !== undefined && typeof v !== 'function')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalizeValue(v)}`).join(',')}}`;
}

/**
 * Creates a bounded host-realm cache for `@fluentui/react-conformance`'s
 * `ts.Program` and `react-docgen-typescript` `FileParser` instances.
 *
 * Both `typescript` and `react-docgen-typescript` are lazy-loaded on first use,
 * so test suites that do not invoke `isConformant` pay zero startup or memory cost.
 * Because programs and parsers live in the host worker realm (never inside a test
 * file's JSDOM VM sandbox), finished JSDOM contexts are garbage-collected normally.
 *
 * @param {{
 *   maxEntries?: number;
 *   loadTypescript?: () => typeof import('typescript');
 *   loadDocgen?: () => typeof import('react-docgen-typescript');
 * }} [options]
 */
function createConformanceTsCache(options = {}) {
  const maxEntries = Math.max(1, options.maxEntries ?? DEFAULT_MAX_CACHED_PROGRAMS);
  const loadTypescript = options.loadTypescript ?? (() => requireFromConformance('typescript'));
  const loadDocgen = options.loadDocgen ?? (() => requireFromConformance('react-docgen-typescript'));

  /** @type {typeof import('typescript') | undefined} */
  let tsModule;
  /** @type {typeof import('react-docgen-typescript') | undefined} */
  let docgenModule;

  /** @type {Map<string, import('typescript').Program>} */
  const programCache = new Map();
  /** @type {WeakMap<import('typescript').Program, ReturnType<typeof import('react-docgen-typescript').withCompilerOptions>>} */
  const parserCache = new WeakMap();
  /** @type {Map<string, { mtimeMs: number; size: number; compilerOptions: import('typescript').CompilerOptions; optionsHash: string }>} */
  const parsedConfigCache = new Map();

  const stats = {
    programBuilds: 0,
    programCacheHits: 0,
    programEvictions: 0,
    parserBuilds: 0,
    parserCacheHits: 0,
  };

  /**
   * @returns {typeof import('typescript')}
   */
  function getTs() {
    if (tsModule) {
      return tsModule;
    }
    const loaded = loadTypescript();
    tsModule = loaded;
    return loaded;
  }

  /**
   * @returns {typeof import('react-docgen-typescript')}
   */
  function getDocgen() {
    if (docgenModule) {
      return docgenModule;
    }
    const loaded = loadDocgen();
    docgenModule = loaded;
    return loaded;
  }

  /**
   * @param {string} resolvedTsconfigPath
   */
  function getParsedConfig(resolvedTsconfigPath) {
    const stat = fs.statSync(resolvedTsconfigPath);
    const cached = parsedConfigCache.get(resolvedTsconfigPath);
    if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
      return cached;
    }

    const ts = getTs();
    const basePath = path.dirname(resolvedTsconfigPath);
    const { config, error } = ts.readConfigFile(resolvedTsconfigPath, filename => fs.readFileSync(filename, 'utf8'));

    if (error !== undefined) {
      const errorText =
        `Cannot load custom tsconfig.json from provided path: ${resolvedTsconfigPath}, ` +
        `with error code: ${error.code}, message: ${error.messageText}`;
      throw new Error(errorText);
    }

    const { options: compilerOptions, errors } = ts.parseJsonConfigFileContent(
      config,
      ts.sys,
      basePath,
      {},
      resolvedTsconfigPath,
    );

    if (errors && errors.length) {
      throw errors[0];
    }

    const entry = {
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      compilerOptions,
      optionsHash: canonicalizeValue(compilerOptions),
    };

    parsedConfigCache.delete(resolvedTsconfigPath);
    parsedConfigCache.set(resolvedTsconfigPath, entry);
    while (parsedConfigCache.size > MAX_CACHED_CONFIGS) {
      const oldestKey = parsedConfigCache.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      parsedConfigCache.delete(oldestKey);
    }

    return entry;
  }

  /**
   * @param {string} sourcePath
   * @param {{ configDir?: string; configName?: string }} [programOptions]
   */
  function createTsProgram(sourcePath, programOptions = {}) {
    const ts = getTs();
    const { configName, configDir } = programOptions;
    const tsconfigPath = ts.findConfigFile(configDir ?? sourcePath, fs.existsSync, configName);

    if (!tsconfigPath) {
      throw new Error(`Cannot find ${configName}`);
    }

    const resolvedTsconfigPath = path.resolve(tsconfigPath);
    const rootFile = path.resolve(path.dirname(resolvedTsconfigPath), 'src', 'index.ts');
    const { compilerOptions, optionsHash } = getParsedConfig(resolvedTsconfigPath);
    const cacheKey = `${resolvedTsconfigPath}\0${rootFile}\0${optionsHash}`;

    let program = programCache.get(cacheKey);
    if (program) {
      // Refresh LRU position.
      programCache.delete(cacheKey);
      programCache.set(cacheKey, program);
      stats.programCacheHits += 1;
    } else {
      if (!fs.existsSync(rootFile)) {
        throw new Error(`Index file does not exist at expected path ${rootFile}`);
      }

      program = ts.createProgram([rootFile], compilerOptions);
      programCache.set(cacheKey, program);
      stats.programBuilds += 1;

      while (programCache.size > maxEntries) {
        const oldestKey = programCache.keys().next().value;
        if (oldestKey === undefined) {
          break;
        }
        programCache.delete(oldestKey);
        stats.programEvictions += 1;
      }
    }

    if (!program.getSourceFile(sourcePath)) {
      throw new Error(`Component file "${sourcePath}" does not appear to be referenced from the project index file`);
    }

    return program;
  }

  /**
   * @param {string} componentPath
   * @param {import('typescript').Program} program
   */
  function getComponentDoc(componentPath, program) {
    let parser = parserCache.get(program);
    if (parser) {
      stats.parserCacheHits += 1;
    } else {
      const { withCompilerOptions } = getDocgen();
      parser = withCompilerOptions(program.getCompilerOptions(), {
        propFilter: prop => !/@types[\\/]react[\\/]|\breact[\\/]index\.d\.ts$/.test(prop.parent?.fileName || ''),
      });
      parserCache.set(program, parser);
      stats.parserBuilds += 1;
    }

    if (!program.getSourceFile(componentPath)) {
      throw new Error(`Component file "${componentPath}" does not appear to be referenced from the project index file`);
    }

    return parser.parseWithProgramProvider(componentPath, () => program);
  }

  return {
    createTsProgram,
    getComponentDoc,
    getStats: () => ({ ...stats, size: programCache.size }),
    clear: () => {
      programCache.clear();
      parsedConfigCache.clear();
    },
  };
}

// Worker-process-scoped cache shared across test files executed by this Jest worker.
const workerCache = createConformanceTsCache();

class ConformanceCacheJsdomEnvironment extends JSDOMEnvironment {
  /**
   * @param {import('@jest/environment').JestEnvironmentConfig} config
   * @param {import('@jest/environment').EnvironmentContext} context
   */
  constructor(config, context) {
    super(config, context);
    const globalConfig = config && config.globalConfig;
    const isWatch = Boolean(globalConfig && (globalConfig.watch || globalConfig.watchAll)) || isWatchModeArgv();
    if (!isWatch) {
      this.global[CONFORMANCE_TS_CACHE_GLOBAL] = workerCache;
    } else {
      workerCache.clear();
    }
  }

  async teardown() {
    delete this.global[CONFORMANCE_TS_CACHE_GLOBAL];
    await super.teardown();
  }
}

ConformanceCacheJsdomEnvironment.CONFORMANCE_TS_CACHE_GLOBAL = CONFORMANCE_TS_CACHE_GLOBAL;
ConformanceCacheJsdomEnvironment.DEFAULT_MAX_CACHED_PROGRAMS = DEFAULT_MAX_CACHED_PROGRAMS;
ConformanceCacheJsdomEnvironment.createConformanceTsCache = createConformanceTsCache;
ConformanceCacheJsdomEnvironment.shouldUseConformanceCache = shouldUseConformanceCache;

module.exports = ConformanceCacheJsdomEnvironment;
module.exports.default = ConformanceCacheJsdomEnvironment;
module.exports.TestEnvironment = ConformanceCacheJsdomEnvironment;
