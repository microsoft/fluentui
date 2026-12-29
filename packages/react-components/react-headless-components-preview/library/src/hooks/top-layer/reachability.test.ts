import * as fs from 'node:fs';
import * as path from 'node:path';
import * as ts from 'typescript';

const srcRoot = path.resolve(__dirname, '../..');

const resolveRelative = (from: string, specifier: string): string | undefined => {
  const base = path.resolve(path.dirname(from), specifier);
  return [`${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')].find(candidate =>
    fs.existsSync(candidate),
  );
};

/**
 * Source modules statically reachable from an entry point through relative imports, as paths relative to `src`.
 */
const reachableModules = (entry: string): string[] => {
  const seen = new Set<string>();
  const pending = [path.join(srcRoot, entry)];
  while (pending.length) {
    const file = pending.pop()!;
    if (seen.has(file)) {
      continue;
    }
    seen.add(file);
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
    for (const statement of source.statements) {
      // Type-only imports and exports are erased from the build output.
      const specifier =
        (ts.isImportDeclaration(statement) && !statement.importClause?.isTypeOnly) ||
        (ts.isExportDeclaration(statement) && !statement.isTypeOnly)
          ? statement.moduleSpecifier
          : undefined;
      const resolved =
        specifier && ts.isStringLiteral(specifier) && specifier.text.startsWith('.')
          ? resolveRelative(file, specifier.text)
          : undefined;
      if (resolved) {
        pending.push(resolved);
      }
    }
  }
  return [...seen].map(file => path.relative(srcRoot, file).split(path.sep).join('/'));
};

describe('top-layer module reachability', () => {
  it.each(['dropdown.ts', 'combobox.ts'])(
    '%s reaches only the top-layer modules a listbox needs, not the index',
    entry => {
      const topLayer = reachableModules(entry)
        .filter(file => file.startsWith('hooks/top-layer/'))
        .sort();

      expect(topLayer).toEqual([
        'hooks/top-layer/escapeStack.ts',
        'hooks/top-layer/hintLayers.ts',
        'hooks/top-layer/topLayerParent.ts',
        'hooks/top-layer/useElementListeners.ts',
        'hooks/top-layer/useLayerOpenState.ts',
        'hooks/top-layer/useLayerPresence.ts',
        'hooks/top-layer/utils.ts',
      ]);
    },
  );
});
