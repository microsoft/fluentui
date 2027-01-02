import * as ts from 'typescript';
import type { ComponentDoc } from 'react-docgen-typescript';

export const CONFORMANCE_TS_CACHE_GLOBAL = '__FLUENT_CONFORMANCE_TS_CACHE__';

export interface ConformanceTsProgramOptions {
  configDir?: string;
  configName?: string;
}

export interface ConformanceTsCacheBridge {
  createTsProgram: (sourcePath: string, options?: Partial<ConformanceTsProgramOptions>) => ts.Program;
  getComponentDoc: (componentPath: string, program: ts.Program) => ComponentDoc[];
}

export function getConformanceTsCacheBridge(): ConformanceTsCacheBridge | undefined {
  const candidate = (globalThis as Record<string, unknown>)[CONFORMANCE_TS_CACHE_GLOBAL];
  if (
    candidate &&
    typeof candidate === 'object' &&
    typeof (candidate as Partial<ConformanceTsCacheBridge>).createTsProgram === 'function' &&
    typeof (candidate as Partial<ConformanceTsCacheBridge>).getComponentDoc === 'function'
  ) {
    return candidate as ConformanceTsCacheBridge;
  }
  return undefined;
}
