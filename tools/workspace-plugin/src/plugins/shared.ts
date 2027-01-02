import { getPackageManagerCommand, readJsonFile, type CreateNodesContextV2 } from '@nx/devkit';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const projectConfigGlob = '**/project.json';

export function assertProjectExists(projectRoot: string, context: CreateNodesContextV2) {
  const siblingFiles = readdirSync(join(context.workspaceRoot, projectRoot));

  if (siblingFiles.includes('package.json') && siblingFiles.includes('project.json')) {
    return true;
  }

  return false;
}

export function resolveRootTsconfigInput(projectRoot: string, workspaceRoot: string): string {
  const absProjectRoot = join(workspaceRoot, projectRoot);
  for (const fileName of ['tsconfig.lib.json', 'tsconfig.json']) {
    const tsconfigPath = join(absProjectRoot, fileName);
    if (!existsSync(tsconfigPath)) {
      continue;
    }
    try {
      const parsed = readJsonFile<{ extends?: string }>(tsconfigPath);
      const extended = typeof parsed.extends === 'string' ? parsed.extends : '';
      const match = extended.match(/(?:^|[/\\])(tsconfig\.base[^/\\]*\.json)$/);
      if (match) {
        return `{workspaceRoot}/${match[1]}`;
      }
    } catch {
      // Fall through to default root tsconfig input.
    }
  }

  return '{workspaceRoot}/tsconfig.base.json';
}

export interface TaskBuilderConfig {
  pmc?: ReturnType<typeof getPackageManagerCommand>;
}
