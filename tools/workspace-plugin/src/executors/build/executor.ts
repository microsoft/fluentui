import { type ExecutorContext, type PromiseExecutor } from '@nx/devkit';

import { compileSwc } from './lib/swc';
import { compileWithGriffelStylesAOT, compileWithReactCompiler, hasStylesFilesToProcess } from './lib/babel';
import { assetGlobsToFiles, copyAssets } from './lib/assets';
import { cleanOutput } from './lib/clean';
import { cjsRenameTransforms, copyCjsTypes } from './lib/cjs-extension';
import { NormalizedOptions, normalizeOptions, processAsyncQueue, runInParallel, runSerially } from './lib/shared';

import { measureEnd, measureStart } from '../../utils';
import { type GenerateApiExecutorSchema } from '../generate-api/schema';

import { type BuildExecutorSchema } from './schema';

const runExecutor: PromiseExecutor<BuildExecutorSchema> = async (schema, context) => {
  measureStart('BuildExecutor');

  const options = normalizeOptions(schema, context);
  const assetFiles = assetGlobsToFiles(options.assets ?? [], context.root, options.outputPathRoot);

  const success = await runSerially(
    () => (options.compileJs ? cleanOutput(options, assetFiles) : Promise.resolve(true)),
    () =>
      runInParallel(
        () => (options.compileJs ? runBuild(options, context) : Promise.resolve(true)),
        async () => {
          if (!options.generateApi) {
            return true;
          }
          const generateApiSchema: GenerateApiExecutorSchema =
            typeof options.generateApi === 'object' ? options.generateApi : {};
          const { default: generateApiExecutor } = await import('../generate-api/executor');
          const res = await generateApiExecutor(generateApiSchema, context);
          return res.success;
        },
      ),
    () => (options.compileJs ? copyAssets(assetFiles) : Promise.resolve(true)),
    () => (options.generateApi ? copyCjsTypes(options) : Promise.resolve(true)),
  );

  measureEnd('BuildExecutor');

  return { success };
};

export default runExecutor;

// ===========

async function runBuild(options: NormalizedOptions, _context: ExecutorContext): Promise<boolean> {
  if (hasStylesFilesToProcess(options)) {
    return compileWithGriffelStylesAOT(options);
  }

  if (options.reactCompiler) {
    return compileWithReactCompiler(options);
  }

  const compilationQueue = options.moduleOutput.map(outputConfig => {
    return compileSwc(outputConfig, options, cjsRenameTransforms(outputConfig, options));
  });

  return processAsyncQueue(compilationQueue);
}
