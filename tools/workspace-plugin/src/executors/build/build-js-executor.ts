import { type PromiseExecutor } from '@nx/devkit';

import runBuildExecutor from './executor';
import { type BuildExecutorSchema } from './schema';

const runBuildJsExecutor: PromiseExecutor<BuildExecutorSchema> = async (schema, context) => {
  // Always enforce JS-only semantics, both when configured directly without explicit
  // `generateApi: false` and when CLI overrides (e.g. `--generateApi=true` or `--compileJs=false`)
  // are forwarded from `build` via `dependsOn: [{ target: 'build-js', params: 'forward' }]`.
  return runBuildExecutor(
    {
      ...schema,
      compileJs: true,
      generateApi: false,
    },
    context,
  );
};

export default runBuildJsExecutor;
