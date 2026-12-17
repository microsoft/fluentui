import { readJson, stripIndents, Tree } from '@nx/devkit';
import type { Chalk } from 'chalk';
import path from 'path';
import ts from 'typescript';

import { workspacePaths } from './utils';

export function getTsConfigOptionDiagnostics(tree: Tree, configPath: string) {
  const absolutePath = path.posix.join('/', configPath);
  const config = readJson(tree, configPath);
  const parsed = ts.parseJsonConfigFileContent(
    // Only validate options, independently of source discovery and installed ambient types.
    { ...config, files: ['index.ts'], include: [] },
    {
      ...ts.sys,
      readFile: file => tree.read(file, 'utf-8') ?? undefined,
      fileExists: file => tree.exists(file),
      readDirectory: () => [],
    },
    path.posix.dirname(absolutePath),
    undefined,
    absolutePath,
  );
  const program = ts.createProgram([], parsed.options);

  return [...parsed.errors, ...program.getOptionsDiagnostics()].map(diagnostic =>
    ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
  );
}

export function setupCodeowners(tree: Tree, options: { withPlaceholder?: boolean; content: string }) {
  const { withPlaceholder, content } = { withPlaceholder: true, ...options };

  tree.write(
    workspacePaths.github.codeowners,
    stripIndents`
      ${content}
      ${withPlaceholder ? '# <%= NX-CODEOWNER-PLACEHOLDER %>' : ''}
    `,
  );

  return tree;
}

export function disableChalk(chalkInstance: Chalk) {
  chalkInstance.level = 0;
}

export function formatMockedCalls(values: string[][]) {
  return values
    .flat()
    .map(line => line.trim())
    .join('\n');
}
