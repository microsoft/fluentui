import fs from 'fs';
import path from 'path';

import { ProjectGraph, createProjectGraphAsync, readJsonFile, workspaceRoot } from '@nx/devkit';
import { parseCSV, withRunManyOptions } from 'nx/src/command-line/yargs-utils/shared-options';
import { readYamlFile } from 'nx/src/utils/fileutils';
import { findMatchingProjects } from 'nx/src/utils/find-matching-projects';
import yargs from 'yargs/yargs';

import type { ScopedConfig } from './shared.config';

interface ReleaseScope {
  name: string;
  beachballConfig: string;
  nxScope: string;
}

const releasePipelines = fs
  .readdirSync(workspaceRoot)
  .filter(file => /^azure-pipelines\.release.*?\.yml$/.test(file))
  .sort();

/**
 * This test validates that each `azure-pipelines.release*.yml` file's `nxScope` parameter
 * includes all the packages specified in the corresponding `beachballConfig` file.
 * Otherwise, a package could be published that hasn't been built.
 */
describe('release pipeline package coverage', () => {
  let graph: ProjectGraph;

  /**
   * Collects nxScope and beachballConfig values from parsed pipeline parameters, including
   * conditional branches.
   */
  function getReleaseScopes(value: unknown, name: string): ReleaseScope[] {
    if (!value || typeof value !== 'object') {
      return [];
    }

    if ('beachballConfig' in value || 'nxScope' in value) {
      const { beachballConfig, nxScope } = value as { beachballConfig?: unknown; nxScope?: unknown };
      if (typeof beachballConfig !== 'string' || typeof nxScope !== 'string') {
        throw new Error(`${name}: expected both beachballConfig and nxScope to be strings`);
      }
      return [{ name, beachballConfig, nxScope }];
    }

    // For azure-pipelines.release-experimental.yml, get the releaseGroup conditional branches.
    return Object.entries(value)
      .filter(([key]) => key.startsWith('${{ if '))
      .flatMap(([key, child]) => {
        const label = key.match(/parameters\.releaseGroup, '([^']*)'/)?.[1];
        if (!label) {
          throw new Error(`${name}: could not extract releaseGroup from key "${key}"`);
        }
        return getReleaseScopes(child, label);
      });
  }

  beforeAll(async () => {
    graph = await createProjectGraphAsync({ exitOnError: false });
  });

  describe.each(releasePipelines)('%s', file => {
    const pipeline = readYamlFile<{ extends: { parameters: Record<string, unknown> } }>(path.join(workspaceRoot, file));
    const scopes = getReleaseScopes(pipeline.extends.parameters, 'default');
    if (!scopes.length) {
      throw new Error(`${file}: no release scopes found`);
    }

    it.each(scopes)(
      '$name: nxScope includes all publishable packages from beachballConfig',
      ({ beachballConfig, nxScope }) => {
        const config: ScopedConfig = require(path.join(workspaceRoot, beachballConfig));
        // In fluentui, config.scope (populated by utils.ts) includes actual package paths, not globs.
        const beachballScopedPackages = config.scope.map(packagePath => {
          const packageJsonPath = path.join(workspaceRoot, packagePath, 'package.json');
          return readJsonFile<{ name: string }>(packageJsonPath).name;
        });
        expect(beachballScopedPackages.length).toBeGreaterThan(0);

        // Reuse Nx's internal CLI parser and matcher so aliases, tag selectors, and patterns retain Nx semantics.
        const args = withRunManyOptions(yargs([])).exitProcess(false).strict().parse(nxScope);
        expect(args._).toEqual([]);
        expect(args.projects?.length).toBeGreaterThan(0);
        // Process included and excluded projects based on Nx CLI arguments.
        const includedProjects = Object.fromEntries(
          findMatchingProjects(args.projects, graph.nodes).map(name => [name, graph.nodes[name]]),
        );
        const excludedProjects = new Set(findMatchingProjects(parseCSV(args.exclude), includedProjects));
        const selectedNames = new Set(Object.keys(includedProjects).filter(name => !excludedProjects.has(name)));

        // Extra Nx projects are allowed; only publishable packages missing from nxScope should fail.
        const missingPackages = beachballScopedPackages.filter(
          name => !selectedNames.has(name.replace('@fluentui/', '')),
        );
        expect(missingPackages).toEqual([]);
      },
    );
  });
});
