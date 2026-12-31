import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { getProjects, type ProjectConfiguration, workspaceRoot } from '@nx/devkit';
import { AST_NODE_TYPES, ESLintUtils, type TSESLint, type TSESTree } from '@typescript-eslint/utils';
import { FsTree } from 'nx/src/generators/tree';

export const RULE_NAME = 'consistent-package-imports';

interface PackageOwner {
  root: string;
  name: string;
  outputRoots: string[];
}

interface WorkspaceResolver {
  workspaceRoot: string;
  isWorkspacePath(specifier: string): boolean;
  canonicalPath(filename: string): string;
  ownerOfFile(filename: string): PackageOwner | null;
  stats: Readonly<{ discoveries: number; manifestReads: number; directoryLookups: number }>;
}

type MessageIds = 'selfImport' | 'crossProjectImport' | 'nodeModulesImport';
type Options = [];

function isWithin(root: string, path: string) {
  const pathFromRoot = relative(root, path);
  return pathFromRoot !== '..' && !pathFromRoot.startsWith(`..${sep}`) && !isAbsolute(pathFromRoot);
}

function isPackageName(name: unknown): name is string {
  if (typeof name !== 'string' || name.length === 0 || name.length > 214 || name !== name.toLowerCase()) {
    return false;
  }

  const parts = /^(?:@([^/]+)\/)?([^/]+)$/.exec(name);
  if (!parts || /^[._]/.test(parts[2]) || ['node_modules', 'favicon.ico'].includes(parts[2])) {
    return false;
  }

  return parts.slice(1).every(part => !part || (encodeURIComponent(part) === part && !/[~'!()*]/.test(part)));
}

function configurationError(message: string, cause?: unknown) {
  return new Error(`[${RULE_NAME}] ${message}${cause instanceof Error ? ` ${cause.message}` : ''}`, { cause });
}

function configuredOutputPath(value: string, workspaceRoot: string, projectRoot: string): string | null {
  let outputPath = value.replaceAll('{workspaceRoot}', workspaceRoot).replaceAll('{projectRoot}', projectRoot);
  if (/[{}]/.test(outputPath)) {
    return null;
  }

  const wildcardIndex = outputPath.search(/[*?]/);
  if (wildcardIndex !== -1) {
    outputPath = dirname(outputPath.slice(0, wildcardIndex));
  } else if (extname(outputPath)) {
    outputPath = dirname(outputPath);
  }
  return isAbsolute(outputPath) ? resolve(outputPath) : resolve(workspaceRoot, outputPath);
}

function getProjectOutputRoots(workspaceRoot: string, projectRoot: string, project: ProjectConfiguration): string[] {
  const outputRoots = new Set([
    join(projectRoot, 'dist'),
    join(projectRoot, 'lib'),
    join(projectRoot, 'lib-commonjs'),
    join(projectRoot, 'lib-amd'),
  ]);
  const buildTarget = project.targets?.build;
  for (const output of buildTarget?.outputs ?? []) {
    const outputRoot = configuredOutputPath(output, workspaceRoot, projectRoot);
    if (outputRoot) {
      outputRoots.add(outputRoot);
    }
  }

  const options = buildTarget?.options;
  if (!options) {
    return [...outputRoots];
  }

  const outputPathRoot = typeof options.outputPathRoot === 'string' ? options.outputPathRoot : '{projectRoot}';
  for (const outputPath of [
    options.outputPath,
    ...(Array.isArray(options.moduleOutput)
      ? options.moduleOutput.map((moduleOutput: { outputPath?: string }) => moduleOutput.outputPath)
      : []),
  ]) {
    if (typeof outputPath !== 'string') {
      continue;
    }
    const configuredRoot = options.outputPath ? outputPath : join(outputPathRoot, outputPath);
    const outputRoot = configuredOutputPath(configuredRoot, workspaceRoot, projectRoot);
    if (outputRoot) {
      outputRoots.add(outputRoot);
    }
  }

  if (Array.isArray(options.assets)) {
    const assetOutputRoot = typeof options.outputPath === 'string' ? options.outputPath : outputPathRoot;
    for (const asset of options.assets) {
      if (asset && typeof asset === 'object' && 'output' in asset && typeof asset.output === 'string') {
        const outputRoot = configuredOutputPath(join(assetOutputRoot, asset.output), workspaceRoot, projectRoot);
        if (outputRoot) {
          outputRoots.add(outputRoot);
        }
      }
    }
  }

  return [...outputRoots];
}

/** A lazy, process-local snapshot. Create a fresh resolver after workspace metadata changes. */
export function createWorkspaceResolver(root: string): WorkspaceResolver {
  const normalizedRoot = realpathSync(root);
  const directories = new Map<string, string | null>();
  const owners = new Map<string, PackageOwner | Error>();
  const outputRoots = new Map<string, string[]>();
  const pathPrefixes = new Set(['node_modules']);
  const canonicalPaths = new Map<string, string>();
  const stats = { discoveries: 0, manifestReads: 0, directoryLookups: 0 };
  let discovered = false;
  let discoveryError: Error | undefined;

  function canonicalizePath(filename: string): string {
    const absolutePath = resolve(filename);
    const cachedPath = canonicalPaths.get(absolutePath);
    if (cachedPath) {
      return cachedPath;
    }

    const suffix: string[] = [];
    let current = absolutePath;
    let cachedPrefix: string | undefined;
    while (!cachedPrefix && !existsSync(current)) {
      const parent = dirname(current);
      if (parent === current) {
        break;
      }
      suffix.push(basename(current));
      current = parent;
      cachedPrefix = canonicalPaths.get(current);
    }

    const realPrefix = cachedPrefix ?? realpathSync(current);
    canonicalPaths.set(current, realPrefix);
    const canonicalPath = resolve(realPrefix, ...suffix.reverse());
    canonicalPaths.set(absolutePath, canonicalPath);
    return canonicalPath;
  }

  function discover() {
    if (discovered) {
      if (discoveryError) {
        throw discoveryError;
      }
      return;
    }

    discovered = true;
    stats.discoveries++;
    try {
      const projects = getProjects(new FsTree(normalizedRoot, false));
      directories.set(normalizedRoot, null);
      for (const [name, project] of projects) {
        if (typeof project.root !== 'string') {
          throw configurationError(`Project "${name}" has no configured root.`);
        }
        const projectRoot = resolve(normalizedRoot, project.root);
        if (!isWithin(normalizedRoot, projectRoot)) {
          throw configurationError(`Project "${name}" has a root outside workspace "${normalizedRoot}".`);
        }
        // The workspace itself owns shared resources, not another package's API.
        if (projectRoot !== normalizedRoot) {
          directories.set(projectRoot, projectRoot);
          outputRoots.set(projectRoot, getProjectOutputRoots(normalizedRoot, projectRoot, project));
          pathPrefixes.add(relative(normalizedRoot, projectRoot).split(sep)[0]);
        }
      }
    } catch (cause) {
      discoveryError = configurationError(`Cannot discover configured projects in "${normalizedRoot}".`, cause);
      throw discoveryError;
    }
  }

  function projectRootOf(directory: string): string | null {
    discover();
    if (!isWithin(normalizedRoot, directory)) {
      return null;
    }

    const visited: string[] = [];
    let current = directory;
    while (!directories.has(current)) {
      stats.directoryLookups++;
      visited.push(current);
      current = dirname(current);
    }
    const projectRoot = directories.get(current) ?? null;
    for (const entry of visited) {
      directories.set(entry, projectRoot);
    }
    return projectRoot;
  }

  function isWorkspacePath(specifier: string): boolean {
    const firstPathSegment = specifier.replace(/\\/g, '/').split('/')[0];
    return pathPrefixes.has(firstPathSegment);
  }

  function ownerOfFile(filename: string): PackageOwner | null {
    discover();
    const normalizedFilename = canonicalizePath(filename);
    const projectRoot = projectRootOf(
      directories.get(normalizedFilename) === normalizedFilename ? normalizedFilename : dirname(normalizedFilename),
    );
    if (!projectRoot) {
      return null;
    }

    let owner = owners.get(projectRoot);
    if (!owner) {
      const manifestPath = join(projectRoot, 'package.json');
      stats.manifestReads++;
      try {
        const manifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));
        if (!manifest || typeof manifest !== 'object' || !('name' in manifest) || !isPackageName(manifest.name)) {
          throw configurationError(`Expected a valid npm package name in "${manifestPath}".`);
        }
        owner = {
          root: projectRoot,
          name: manifest.name,
          outputRoots: outputRoots.get(projectRoot) ?? [],
        };
      } catch (cause) {
        owner = configurationError(`Cannot read package ownership metadata at "${manifestPath}".`, cause);
      }
      owners.set(projectRoot, owner);
    }
    if (owner instanceof Error) {
      throw owner;
    }
    return owner;
  }

  return { workspaceRoot: normalizedRoot, isWorkspacePath, canonicalPath: canonicalizePath, ownerOfFile, stats };
}

const workspaceResolvers = new Map<string, WorkspaceResolver>();

export function getWorkspaceResolver(root: string): WorkspaceResolver {
  const normalizedRoot = resolve(root);
  let resolver = workspaceResolvers.get(normalizedRoot);
  if (!resolver) {
    resolver = createWorkspaceResolver(normalizedRoot);
    workspaceResolvers.set(normalizedRoot, resolver);
  }
  return resolver;
}

/** Evict one workspace snapshot; the host refreshes Nx's filesystem context separately. */
export function resetWorkspaceResolver(root: string): void {
  workspaceResolvers.delete(resolve(root));
}

function literalValue(node: TSESTree.Node): string | null {
  if (node.type === AST_NODE_TYPES.Literal && typeof node.value === 'string') {
    return node.value;
  }
  if (node.type === AST_NODE_TYPES.TemplateLiteral && node.expressions.length === 0) {
    return node.quasis[0].value.cooked;
  }
  return null;
}

function isUnshadowedRequire(node: TSESTree.Identifier, sourceCode: TSESLint.SourceCode) {
  let scope: TSESLint.Scope.Scope | null = sourceCode.getScope(node);
  while (scope) {
    const variable = scope.set.get('require');
    if (variable) {
      if ('isValueVariable' in variable && !variable.isValueVariable) {
        scope = scope.upper;
        continue;
      }
      return variable.defs.length === 0;
    }
    scope = scope.upper;
  }
  return true;
}

/** Resolver injection keeps tests on isolated real workspaces without changing ESLint options. */
export function createRule(getResolver: () => WorkspaceResolver): TSESLint.RuleModule<MessageIds, Options> {
  return ESLintUtils.RuleCreator(() => __filename)<Options, MessageIds>({
    name: RULE_NAME,
    meta: {
      type: 'problem',
      docs: {
        description: 'Use relative imports within a package and npm package imports across configured projects',
      },
      schema: [],
      messages: {
        selfImport: 'Import this package ("{{packageName}}") using a relative source path, not "{{specifier}}".',
        crossProjectImport:
          'Import package "{{packageName}}" using its npm package name, not the cross-project path "{{specifier}}".',
        nodeModulesImport: 'Import dependencies by package name, not through a node_modules path ("{{specifier}}").',
      },
    },
    defaultOptions: [],
    create(context) {
      const filename = context.physicalFilename;
      if (!isAbsolute(filename)) {
        return {};
      }
      const resolver = getResolver();
      const owner = resolver.ownerOfFile(filename);
      if (!owner) {
        return {};
      }
      const { name: packageName, root: packageRoot } = owner;

      function checkSpecifier(node: TSESTree.Node) {
        const specifier = literalValue(node);
        if (specifier === null) {
          return;
        }
        if (specifier === packageName || specifier.startsWith(`${packageName}/`)) {
          context.report({ node, messageId: 'selfImport', data: { packageName, specifier } });
          return;
        }
        const isRelativePath = /^\.\.?([/\\]|$)/.test(specifier);
        const isAbsolutePath = isAbsolute(specifier);
        const isWorkspacePath = resolver.isWorkspacePath(specifier);
        const isNodeModulesPath =
          (isRelativePath || isAbsolutePath || isWorkspacePath) && specifier.split(/[\\/]/).includes('node_modules');
        if (!isRelativePath && !isAbsolutePath && !isWorkspacePath) {
          return;
        }
        const targetPath =
          isWorkspacePath && !isRelativePath && !isAbsolutePath
            ? resolve(resolver.workspaceRoot, specifier)
            : resolve(dirname(filename), specifier);
        const canonicalTargetPath = resolver.canonicalPath(targetPath);
        const target = resolver.ownerOfFile(canonicalTargetPath);
        if (isNodeModulesPath && !target) {
          context.report({ node, messageId: 'nodeModulesImport', data: { specifier } });
          return;
        }
        if (
          target?.root === packageRoot &&
          (!isRelativePath ||
            isAbsolutePath ||
            isNodeModulesPath ||
            target.outputRoots.some(outputRoot => isWithin(outputRoot, canonicalTargetPath)))
        ) {
          context.report({ node, messageId: 'selfImport', data: { packageName, specifier } });
        } else if (target && target.root !== packageRoot) {
          context.report({
            node,
            messageId: 'crossProjectImport',
            data: { packageName: target.name, specifier },
          });
        }
      }

      function checkSource(node: { source: TSESTree.Node | null }) {
        if (node.source) {
          checkSpecifier(node.source);
        }
      }

      function checkExternalModuleReference(node: TSESTree.TSExternalModuleReference) {
        checkSpecifier(node.expression);
      }

      function checkRequire(node: TSESTree.CallExpression) {
        if (
          node.callee.type === AST_NODE_TYPES.Identifier &&
          node.callee.name === 'require' &&
          node.arguments.length > 0 &&
          isUnshadowedRequire(node.callee, context.sourceCode)
        ) {
          checkSpecifier(node.arguments[0]);
        }
      }

      return {
        ImportDeclaration: checkSource,
        ExportNamedDeclaration: checkSource,
        ExportAllDeclaration: checkSource,
        ImportExpression: checkSource,
        TSExternalModuleReference: checkExternalModuleReference,
        TSImportType: checkSource,
        CallExpression: checkRequire,
      };
    },
  });
}

export const rule = createRule(() => getWorkspaceResolver(workspaceRoot));
