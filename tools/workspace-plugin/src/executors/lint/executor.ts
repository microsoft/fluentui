import { type ExecutorContext, type PromiseExecutor } from '@nx/devkit';
import { join } from 'node:path';

import { type LintExecutorSchema } from './schema';
import { buildStandaloneEslintArgs, resolveEslintBin, spawnEslintProcess } from './shared';
import { measureEnd, measureStart } from '../../utils';

const runExecutor: PromiseExecutor<LintExecutorSchema> = async (options, context: ExecutorContext) => {
  measureStart('LintExecutor');

  const project = context.projectsConfigurations!.projects[context.projectName!];
  const projectCwd = join(context.root, project.root);
  const eslintBin = resolveEslintBin(context.root);
  const args = buildStandaloneEslintArgs(options, context.root);

  const result = await spawnEslintProcess(eslintBin, args, projectCwd, 'inherit');

  measureEnd('LintExecutor');

  return { success: result.exitCode === 0 };
};

export default runExecutor;
