import { Tree, updateJson, getProjects, formatFiles, joinPathFragments } from '@nx/devkit';
import semver from 'semver';
import { VersionBumpGeneratorSchema } from './schema';
import {
  getProjectConfig,
  packageJsonHasBeachballConfig,
  printUserLogs,
  UserLog,
  isPackageConverged,
  isToolsPackage,
  getNpmScope,
} from '../../utils';
import { PackageJson } from '../../types';

export default async function (tree: Tree, schema: VersionBumpGeneratorSchema) {
  const userLog: UserLog = [];
  const validatedSchema = validateSchema(tree, schema);

  if (validatedSchema.all) {
    runBatchMigration(tree, validatedSchema, userLog);
  } else {
    runMigrationOnProject(tree, validatedSchema, userLog);
  }

  await formatFiles(tree);

  return () => {
    printUserLogs(userLog);
  };
}

function runMigrationOnProject(tree: Tree, schema: ValidatedSchema, userLog: UserLog) {
  const options = normalizeOptions(tree, schema);
  const packageJsonPath = options.paths.packageJson;

  if (schema.exclude.includes(schema.name)) {
    userLog.push({ type: 'info', message: `excluding ${schema.name} from version bump` });
    return;
  }

  updateJson(tree, packageJsonPath, (packageJson: PackageJson) => {
    const nextVersion = bumpVersion(packageJson, schema);

    // explicitVersion, versionSuffix, or nightly releases should bypass beachball disallowed changetypes
    if (
      (schema.explicitVersion || schema.versionSuffix || schema.bumpType === 'nightly') &&
      packageJsonHasBeachballConfig(packageJson) &&
      packageJson.beachball?.disallowedChangeTypes
    ) {
      packageJson.beachball.disallowedChangeTypes = [];
    }
    packageJson.version = nextVersion;

    return packageJson;
  });

  if (!schema.bumpType || schema.bumpType === 'nightly') {
    pinPackageDependents(tree, schema, userLog);
  }
}

/** Pins dependent workspace ranges so nightly and experimental releases publish exact dependency versions. */
function pinPackageDependents(tree: Tree, schema: ValidatedSchema, userLog: UserLog) {
  const dependencyName = `@${getNpmScope(tree)}/${schema.name}`;

  getProjects(tree).forEach(project => {
    const packageJsonPath = joinPathFragments(project.root, 'package.json');
    updateJson<PackageJson>(tree, packageJsonPath, packageJson => {
      for (const depType of ['dependencies', 'devDependencies'] as const) {
        const dependencies = packageJson[depType];
        if (dependencies?.[dependencyName]) {
          dependencies[dependencyName] = 'workspace:*';
          userLog.push({
            type: 'info',
            message: `pinning ${depType} entry ${dependencyName} in ${packageJsonPath}`,
          });
        }
      }

      return packageJson;
    });
  });
}

function runBatchMigration(tree: Tree, schema: ValidatedSchema, userLog: UserLog) {
  const projects = getProjects(tree);
  const scopeFilter = schema.scope === 'tools' ? isToolsPackage : isPackageConverged;

  projects.forEach((project, projectName) => {
    if (scopeFilter(tree, project)) {
      runMigrationOnProject(
        tree,
        {
          name: projectName,
          all: false,
          scope: schema.scope,
          bumpType: schema.bumpType,
          prereleaseTag: schema.prereleaseTag,
          explicitVersion: schema.explicitVersion,
          versionSuffix: schema.versionSuffix,
          exclude: schema.exclude,
        },
        userLog,
      );
    }
  });
}

function bumpVersion(
  packageJson: PackageJson,
  schema: Pick<ValidatedSchema, 'bumpType' | 'prereleaseTag' | 'explicitVersion' | 'versionSuffix'>,
) {
  const { bumpType, prereleaseTag, explicitVersion: version, versionSuffix } = schema;

  if (version) {
    return version;
  }

  if (versionSuffix) {
    return `${packageJson.version}-${versionSuffix}`;
  }

  if (bumpType === 'nightly') {
    // initialize the prerelease tag so that prerelease doesn't bump to 0.0.1
    packageJson.version = '0.0.0-empty';
  }

  const semverVersion = semver.parse(packageJson.version);
  if (!semverVersion) {
    throw new Error(`Cannot parse version ${packageJson.version} of ${packageJson.name}`);
  }

  if (bumpType === 'nightly') {
    semverVersion.inc('prerelease', prereleaseTag);
  } else if (bumpType) {
    semverVersion.inc(bumpType, prereleaseTag);
  }

  return semverVersion.version;
}

function normalizeOptions(tree: Tree, options: ValidatedSchema) {
  const defaults = {};
  const project = getProjectConfig(tree, { packageName: options.name });

  return {
    ...defaults,
    ...options,
    ...project,
  };
}

export const validBumpTypes = [
  'prerelease',
  'major',
  'premajor',
  'minor',
  'preminor',
  'patch',
  'prepatch',
  'nightly',
] as const;

export const validScopes = ['vNext', 'tools'] as const;

interface ValidatedSchema
  extends Required<Omit<VersionBumpGeneratorSchema, 'exclude' | 'explicitVersion' | 'bumpType' | 'versionSuffix'>> {
  bumpType?: (typeof validBumpTypes)[number];
  explicitVersion?: string;
  versionSuffix?: string;
  exclude: string[];
  scope: (typeof validScopes)[number];
}

function validateSchema(tree: Tree, schema: VersionBumpGeneratorSchema) {
  if ((schema.name && schema.all) || (!schema.name && !schema.all)) {
    throw new Error('--name and --all are mutually exclusive');
  }

  if (!schema.explicitVersion && !schema.bumpType && !schema.versionSuffix) {
    throw new Error('Either --bumpType, --explicitVersion, or --versionSuffix must be provided');
  }

  if (schema.versionSuffix && (schema.bumpType || schema.explicitVersion)) {
    throw new Error('--versionSuffix is mutually exclusive with --bumpType and --explicitVersion');
  }

  if (schema.versionSuffix && !schema.all) {
    throw new Error('--versionSuffix requires --all');
  }

  const validateBumpType = (type?: string): type is ValidatedSchema['bumpType'] => {
    return !!type && validBumpTypes.includes(type as NonNullable<ValidatedSchema['bumpType']>);
  };

  if (schema.bumpType && !validateBumpType(schema.bumpType)) {
    throw new Error(`${schema.bumpType} is not a valid bumpType, please use one of ${validBumpTypes}`);
  }

  const scope = schema.scope ?? 'vNext';
  if (!validScopes.includes(scope as (typeof validScopes)[number])) {
    throw new Error(`${scope} is not a valid scope, please use one of ${validScopes}`);
  }

  const validatedSchema: ValidatedSchema = {
    bumpType: schema.bumpType as ValidatedSchema['bumpType'],
    prereleaseTag: schema.prereleaseTag ?? '',
    all: schema.all ?? false,
    name: schema.name ?? '',
    explicitVersion: schema.explicitVersion,
    versionSuffix: schema.versionSuffix,
    exclude: schema.exclude ? schema.exclude.split(',') : [],
    scope: scope,
  };

  return validatedSchema;
}
