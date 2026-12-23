import type { AtomMotion } from '@fluentui/react-motion';
import { layer, resolveChoreography, sequence } from '../../src/choreography/choreography';
import {
  effectiveFillKernel,
  normalizeTimelineFillKernel,
  stableOrderKernel,
  withoutBackwardKernel,
  type FillRow,
} from './choreographyFillKernels';

const PROP_OPACITY = 1;
const PROP_TRANSFORM = 2;
const PROP_FILTER = 3;

const PROP_NAME: Record<number, string> = {
  [PROP_OPACITY]: 'opacity',
  [PROP_TRANSFORM]: 'transform',
  [PROP_FILTER]: 'filter',
};

const PROP_ID: Record<string, number> = {
  opacity: PROP_OPACITY,
  transform: PROP_TRANSFORM,
  filter: PROP_FILTER,
};

function makeKeyframesForProps(propIds: number[]): Keyframe[] {
  const startFrame: Keyframe = {};
  const endFrame: Keyframe = {};
  for (const id of propIds) {
    if (id === PROP_OPACITY) {
      startFrame.opacity = 0;
      endFrame.opacity = 1;
    } else if (id === PROP_TRANSFORM) {
      startFrame.transform = 'translateY(8px)';
      endFrame.transform = 'translateY(0px)';
    } else if (id === PROP_FILTER) {
      startFrame.filter = 'blur(4px)';
      endFrame.filter = 'blur(0px)';
    }
  }
  return [startFrame, endFrame];
}

function extractPropIds(atom: AtomMotion): number[] {
  const seen = new Set<number>();
  const keyframes = Array.isArray(atom.keyframes) ? atom.keyframes : [];
  for (const frame of keyframes) {
    for (const key of Object.keys(frame as Record<string, unknown>)) {
      if (key in PROP_ID) {
        seen.add(PROP_ID[key]);
      }
    }
  }
  return Array.from(seen).sort((a, b) => a - b);
}

describe('choreographyFillKernels formal correspondence', () => {
  it('matches effectiveFillKernel across authored fill modes, choreographed flag, and signedStart', () => {
    const authoredFills: Array<FillMode | undefined> = [undefined, 'none', 'forwards', 'backwards', 'both', 'auto'];
    const starts = [-20, 0, 50];

    for (const authoredFill of authoredFills) {
      for (const signedStart of starts) {
        for (const choreographed of [false, true]) {
          const atom: AtomMotion = {
            keyframes: [{ opacity: 0 }, { opacity: 1 }],
            duration: 100,
            delay: signedStart,
            ...(authoredFill !== undefined ? { fill: authoredFill } : {}),
          };
          const resolved = resolveChoreography(choreographed ? sequence([atom]) : atom);
          expect(resolved).toHaveLength(1);
          const expectedFill = effectiveFillKernel(authoredFill ?? '', choreographed, signedStart);
          expect(resolved[0].fill ?? '').toBe(expectedFill);
        }
      }
    }
  });

  it('matches withoutBackwardKernel and normalizeTimelineFillKernel on out-of-order, repeated, mixed-property, and multi-target timelines', () => {
    const scenarios: Array<{
      name: string;
      rows: Array<{
        target: string;
        targetId: number;
        pseudoElement?: string;
        signedStart: number;
        authoredFill?: FillMode;
        properties: number[];
      }>;
    }> = [
      {
        name: 'out-of-order delayed atoms on same target and property',
        rows: [
          { target: '.a', targetId: 1, signedStart: 200, authoredFill: 'both', properties: [PROP_OPACITY] },
          { target: '.a', targetId: 1, signedStart: 50, authoredFill: 'both', properties: [PROP_OPACITY] },
        ],
      },
      {
        name: 'mixed repeated and fresh properties in a later positive-start step',
        rows: [
          { target: '.a', targetId: 1, signedStart: 0, authoredFill: 'both', properties: [PROP_OPACITY] },
          {
            target: '.a',
            targetId: 1,
            signedStart: 120,
            authoredFill: 'both',
            properties: [PROP_OPACITY, PROP_TRANSFORM],
          },
          {
            target: '.a',
            targetId: 1,
            signedStart: 240,
            authoredFill: 'backwards',
            properties: [PROP_TRANSFORM, PROP_FILTER],
          },
        ],
      },
      {
        name: 'equal-start ties and non-positive starts are never stripped',
        rows: [
          { target: '.a', targetId: 1, signedStart: -50, authoredFill: 'both', properties: [PROP_OPACITY] },
          { target: '.a', targetId: 1, signedStart: 0, authoredFill: 'both', properties: [PROP_OPACITY] },
          { target: '.a', targetId: 1, signedStart: 100, authoredFill: 'both', properties: [PROP_TRANSFORM] },
          { target: '.a', targetId: 1, signedStart: 100, authoredFill: 'both', properties: [PROP_TRANSFORM] },
        ],
      },
      {
        name: 'distinct targets and distinct pseudoElements stay independent',
        rows: [
          { target: '.a', targetId: 1, signedStart: 0, authoredFill: 'both', properties: [PROP_OPACITY] },
          { target: '.b', targetId: 2, signedStart: 100, authoredFill: 'both', properties: [PROP_OPACITY] },
          {
            target: '.a',
            targetId: 3,
            pseudoElement: '::before',
            signedStart: 100,
            authoredFill: 'both',
            properties: [PROP_OPACITY],
          },
          {
            target: '.a',
            targetId: 3,
            pseudoElement: '::before',
            signedStart: 200,
            authoredFill: 'backwards',
            properties: [PROP_OPACITY],
          },
        ],
      },
      {
        name: 'explicit fill auto and none remain untouched',
        rows: [
          { target: '.a', targetId: 1, signedStart: 0, authoredFill: 'both', properties: [PROP_OPACITY] },
          { target: '.a', targetId: 1, signedStart: 100, authoredFill: 'auto', properties: [PROP_OPACITY] },
          { target: '.a', targetId: 1, signedStart: 200, authoredFill: 'none', properties: [PROP_OPACITY] },
        ],
      },
    ];

    const root = document.createElement('div');
    const elA = document.createElement('div');
    elA.className = 'a';
    const elB = document.createElement('div');
    elB.className = 'b';
    root.appendChild(elA);
    root.appendChild(elB);

    for (const scenario of scenarios) {
      const choreography = scenario.rows.map(r =>
        layer(r.target, {
          keyframes: makeKeyframesForProps(r.properties),
          duration: 100,
          delay: r.signedStart,
          ...(r.authoredFill !== undefined ? { fill: r.authoredFill } : {}),
          ...(r.pseudoElement !== undefined ? { pseudoElement: r.pseudoElement } : {}),
        }),
      );

      const prodAtoms = resolveChoreography(choreography, { rootElement: root });

      const kernelInput: FillRow[] = scenario.rows.map((r, ordinal) => ({
        ordinal,
        effectTargetId: r.targetId,
        signedStart: r.signedStart,
        fill: effectiveFillKernel(r.authoredFill ?? '', true, r.signedStart),
        properties: r.properties,
      }));
      const kernelOutput = normalizeTimelineFillKernel(kernelInput);

      // Verify stableOrderKernel produces the same chronological start order.
      const ordered = stableOrderKernel(kernelInput);
      for (let i = 1; i < ordered.length; i++) {
        expect(ordered[i - 1].signedStart).toBeLessThanOrEqual(ordered[i].signedStart);
      }

      // Compare emitted count, delays, fills, and sorted property sets 1-to-1!
      expect(prodAtoms).toHaveLength(kernelOutput.length);
      for (let i = 0; i < kernelOutput.length; i++) {
        const expected = kernelOutput[i];
        const actual = prodAtoms[i];
        expect(actual.delay ?? 0).toBe(expected.signedStart);
        expect(actual.fill ?? '').toBe(expected.fill);
        expect(extractPropIds(actual)).toEqual([...expected.properties].sort((a, b) => a - b));
      }
    }
  });

  it('matches withoutBackwardKernel for all FillMode values and verifies reducedMotion independent normalization', () => {
    expect(withoutBackwardKernel('both')).toBe('forwards');
    expect(withoutBackwardKernel('backwards')).toBe('none');
    expect(withoutBackwardKernel('forwards')).toBe('forwards');
    expect(withoutBackwardKernel('none')).toBe('none');
    expect(withoutBackwardKernel('auto')).toBe('auto');

    // Main timeline has different properties than reducedMotion timeline; reducedMotion must normalize
    // independently using its own reduced-motion start times and properties.
    const seq = sequence([
      {
        keyframes: [{ transform: 'translateX(0px)' }, { transform: 'translateX(10px)' }],
        duration: 100,
        fill: 'both',
        reducedMotion: {
          keyframes: [{ opacity: 0 }, { opacity: 1 }],
          duration: 100,
          delay: 0,
          fill: 'both',
        },
      },
      {
        keyframes: [{ transform: 'translateX(10px)' }, { transform: 'translateX(20px)' }],
        duration: 100,
        fill: 'both',
        reducedMotion: {
          keyframes: [{ opacity: 1 }, { opacity: 0.5 }],
          duration: 100,
          delay: 50,
          fill: 'both',
        },
      },
    ]);

    const resolved = resolveChoreography(seq);
    expect(resolved).toHaveLength(2);
    // Main timeline: second atom repeats transform at start=100 -> fill stripped to 'forwards'.
    expect(resolved[1].fill).toBe('forwards');
    // ReducedMotion timeline: second atom repeats opacity at reducedStart=50 -> reducedMotion.fill stripped to 'forwards'.
    expect(resolved[1].reducedMotion?.fill).toBe('forwards');
    expect(PROP_NAME[PROP_OPACITY]).toBe('opacity');
  });

  it('matches normalizeTimelineFillKernel under exact authored property IDs', () => {
    const PROP_MARGIN = 10;
    const PROP_MARGIN_LEFT = 11;

    // Exact repeated property (`marginLeft`) followed by mixed repeated + fresh (`opacity`) splits into 3 atoms.
    const repeatedProdAtoms = resolveChoreography(
      sequence([
        { keyframes: [{ marginLeft: '0px' }, { marginLeft: '20px' }], duration: 100 },
        {
          keyframes: [
            { marginLeft: '20px', opacity: 0 },
            { marginLeft: '0px', opacity: 1 },
          ],
          duration: 100,
        },
      ]),
    );

    const repeatedKernelOutput = normalizeTimelineFillKernel([
      {
        ordinal: 0,
        effectTargetId: 1,
        signedStart: 0,
        fill: effectiveFillKernel('', true, 0),
        properties: [PROP_MARGIN_LEFT],
      },
      {
        ordinal: 1,
        effectTargetId: 1,
        signedStart: 100,
        fill: effectiveFillKernel('', true, 100),
        properties: [PROP_MARGIN_LEFT, PROP_OPACITY],
      },
    ]);

    expect(repeatedProdAtoms).toHaveLength(repeatedKernelOutput.length);
    expect(repeatedProdAtoms.map(a => a.delay ?? 0)).toEqual(repeatedKernelOutput.map(r => r.signedStart));
    expect(repeatedProdAtoms.map(a => a.fill ?? '')).toEqual(repeatedKernelOutput.map(r => r.fill));
    expect(repeatedProdAtoms[1].keyframes).toEqual([{ marginLeft: '20px' }, { marginLeft: '0px' }]);
    expect(repeatedProdAtoms[2].keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }]);

    // Distinct authored property names (`margin` vs `marginLeft`) map to distinct property IDs and do not split.
    const distinctProdAtoms = resolveChoreography(
      sequence([
        { keyframes: [{ margin: '0px' }, { margin: '20px' }], duration: 100 },
        {
          keyframes: [
            { marginLeft: '20px', opacity: 0 },
            { marginLeft: '0px', opacity: 1 },
          ],
          duration: 100,
        },
      ]),
    );

    const distinctKernelOutput = normalizeTimelineFillKernel([
      {
        ordinal: 0,
        effectTargetId: 1,
        signedStart: 0,
        fill: effectiveFillKernel('', true, 0),
        properties: [PROP_MARGIN],
      },
      {
        ordinal: 1,
        effectTargetId: 1,
        signedStart: 100,
        fill: effectiveFillKernel('', true, 100),
        properties: [PROP_MARGIN_LEFT, PROP_OPACITY],
      },
    ]);

    expect(distinctProdAtoms).toHaveLength(distinctKernelOutput.length);
    expect(distinctProdAtoms.map(a => a.delay ?? 0)).toEqual(distinctKernelOutput.map(r => r.signedStart));
    expect(distinctProdAtoms.map(a => a.fill ?? '')).toEqual(distinctKernelOutput.map(r => r.fill));
  });
});
