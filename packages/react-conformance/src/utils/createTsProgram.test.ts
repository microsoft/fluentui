import type * as ts from 'typescript';
import type { ComponentDoc } from 'react-docgen-typescript';

import { CONFORMANCE_TS_CACHE_GLOBAL, getConformanceTsCacheBridge } from './conformanceCache';
import { createTsProgram } from './createTsProgram';
import { getComponentDoc } from './getComponentDoc';

describe('conformanceCache bridge integration', () => {
  const originalBridge = (globalThis as Record<string, unknown>)[CONFORMANCE_TS_CACHE_GLOBAL];

  afterEach(() => {
    if (originalBridge === undefined) {
      delete (globalThis as Record<string, unknown>)[CONFORMANCE_TS_CACHE_GLOBAL];
    } else {
      (globalThis as Record<string, unknown>)[CONFORMANCE_TS_CACHE_GLOBAL] = originalBridge;
    }
  });

  it('returns undefined when no valid host cache bridge is installed', () => {
    delete (globalThis as Record<string, unknown>)[CONFORMANCE_TS_CACHE_GLOBAL];
    expect(getConformanceTsCacheBridge()).toBeUndefined();

    (globalThis as Record<string, unknown>)[CONFORMANCE_TS_CACHE_GLOBAL] = { createTsProgram: 'invalid' };
    expect(getConformanceTsCacheBridge()).toBeUndefined();
  });

  it('delegates createTsProgram and getComponentDoc to the host cache bridge when present', () => {
    const fakeProgram = { kind: 'fake-program' } as unknown as ts.Program;
    const fakeDocs: ComponentDoc[] = [
      {
        filePath: '/fake/Component.tsx',
        displayName: 'FakeComponent',
        description: '',
        props: {},
        methods: [],
      },
    ];

    const bridge = {
      createTsProgram: jest.fn().mockReturnValue(fakeProgram),
      getComponentDoc: jest.fn().mockReturnValue(fakeDocs),
    };

    (globalThis as Record<string, unknown>)[CONFORMANCE_TS_CACHE_GLOBAL] = bridge;

    const options = { configDir: '/fake', configName: 'tsconfig.lib.json' };
    const program = createTsProgram('/fake/src/Component.tsx', options);
    const docs = getComponentDoc('/fake/src/Component.tsx', program);

    expect(program).toBe(fakeProgram);
    expect(docs).toBe(fakeDocs);
    expect(bridge.createTsProgram).toHaveBeenCalledWith('/fake/src/Component.tsx', options);
    expect(bridge.getComponentDoc).toHaveBeenCalledWith('/fake/src/Component.tsx', fakeProgram);
  });
});
