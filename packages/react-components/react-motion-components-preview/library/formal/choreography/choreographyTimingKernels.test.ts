import type { AtomMotion } from '@fluentui/react-motion';
import { hold, layer, resolveChoreography, sequence, stagger } from '../../src/choreography/choreography';
import {
  activeSpanKernel,
  atomTimingKernel,
  foldSequenceFromKernel,
  holdSummaryKernel,
  memberStartKernel,
  nextSequenceStartKernel,
  parallelMaxKernel,
  shiftSummaryKernel,
  spacerKernel,
  staggerRankKernel,
  type Bound,
  type SequenceChildSpec,
  type TimelineSummary,
} from './choreographyTimingKernels';

const EMPTY_SUMMARY: TimelineSummary = {
  hasEvent: false,
  rawEnd: { unbounded: false, value: 0 },
};

function finiteBound(value: number): Bound {
  return { unbounded: false, value };
}

const UNBOUNDED: Bound = { unbounded: true, value: 0 };

function makeAtom(options: {
  delay?: number;
  duration: number;
  iterations?: number;
  endDelay?: number;
  prop?: 'opacity' | 'transform';
}): AtomMotion {
  const { delay, duration, iterations, endDelay, prop = 'opacity' } = options;
  return {
    keyframes:
      prop === 'opacity' ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'scale(0)' }, { transform: 'scale(1)' }],
    duration,
    ...(delay !== undefined ? { delay } : {}),
    ...(iterations !== undefined ? { iterations } : {}),
    ...(endDelay !== undefined ? { endDelay } : {}),
  };
}

function makeElement(className: string): HTMLElement {
  const el = document.createElement('div');
  el.className = className;
  return el;
}

describe('choreographyTimingKernels formal correspondence', () => {
  it('matches atomTimingKernel and nextSequenceStartKernel across origin, delay, duration, iterations, and endDelay', () => {
    const box = makeElement('box');
    const origins = [-50, 0, 100];
    const atomDelays = [-30, 0, 40];
    const durations = [0, 120];
    const iterationCases: Array<{ iterations: number; count: Bound }> = [
      { iterations: 0, count: finiteBound(0) },
      { iterations: 1, count: finiteBound(1) },
      { iterations: 2, count: finiteBound(2) },
      { iterations: Number.POSITIVE_INFINITY, count: UNBOUNDED },
    ];
    const endDelays = [-40, 0, 50];

    for (const origin of origins) {
      for (const atomDelay of atomDelays) {
        for (const duration of durations) {
          for (const { iterations, count } of iterationCases) {
            for (const endDelay of endDelays) {
              const timing = atomTimingKernel(origin, atomDelay, duration, count, endDelay);
              const marker = makeAtom({ duration: 10, prop: 'transform' });
              const first = makeAtom({ delay: atomDelay, duration, iterations, endDelay });

              // Verify activeSpanKernel directly on finite/zero/infinite cases.
              const expectedSpan = activeSpanKernel(duration, count);
              expect(expectedSpan.unbounded).toBe(duration > 0 && count.unbounded);

              // Check single atom emitted delay via layer(origin).
              const singleResolved = resolveChoreography(layer(box, first, { delay: origin }));
              expect(singleResolved).toHaveLength(1);
              expect(singleResolved[0].delay).toBe(timing.start);

              // Check following step in sequence against nextSequenceStartKernel.
              const prevSummary: TimelineSummary = { hasEvent: true, rawEnd: timing.rawEnd };
              const nextStep = nextSequenceStartKernel(origin, prevSummary, 0);

              if (nextStep.status === 'afterUnbounded') {
                expect(() => resolveChoreography(layer(box, sequence([first, marker]), { delay: origin }))).toThrow();
              } else {
                const seqResolved = resolveChoreography(layer(box, sequence([first, marker]), { delay: origin }));
                const markerAtom = seqResolved.find(
                  a => Array.isArray(a.keyframes) && 'transform' in (a.keyframes[0] as Record<string, unknown>),
                );
                expect(markerAtom).toBeDefined();
                expect(markerAtom!.delay).toBe(nextStep.start);
              }
            }
          }
        }
      }
    }
  });

  it('matches shiftSummaryKernel and parallelMaxKernel for layered parallel groups inside sequences', () => {
    const root = makeElement('root');
    const group = makeElement('group');
    const cases = [
      { origin: 0, layerDelta: 50, d1: 100, d2: 250 },
      { origin: 20, layerDelta: -40, d1: 100, d2: 30 },
      { origin: 100, layerDelta: 0, d1: 0, d2: 0 },
    ];

    for (const { origin, layerDelta, d1, d2 } of cases) {
      const s1: TimelineSummary = { hasEvent: true, rawEnd: finiteBound(d1) };
      const s2: TimelineSummary = { hasEvent: true, rawEnd: finiteBound(d2) };
      const groupSummary = shiftSummaryKernel(origin + layerDelta, parallelMaxKernel(s1, s2));
      const next = nextSequenceStartKernel(origin, groupSummary, 25);

      const marker = makeAtom({ duration: 15, prop: 'transform' });
      const resolved = resolveChoreography(
        layer(
          root,
          sequence(
            [layer(group, [makeAtom({ duration: d1 }), makeAtom({ duration: d2 })], { delay: layerDelta }), marker],
            { gap: 25 },
          ),
          { delay: origin },
        ),
      );
      const markerAtom = resolved.find(
        a => Array.isArray(a.keyframes) && 'transform' in (a.keyframes[0] as Record<string, unknown>),
      );
      expect(markerAtom?.delay).toBe(next.start);
    }
  });

  it('matches foldSequenceFromKernel for empty subtrees, negative-gap total extent, and error conditions', () => {
    const root = makeElement('root');
    // Case 1: Empty subtrees are transparent (neither advance cursor nor trigger gap doubling).
    const specsWithEmpties: SequenceChildSpec[] = [
      { hasEvent: false, relativeEnd: finiteBound(0) },
      { hasEvent: true, relativeEnd: finiteBound(100) },
      { hasEvent: false, relativeEnd: finiteBound(0) },
      { hasEvent: true, relativeEnd: finiteBound(60) },
    ];
    const foldWithEmpties = foldSequenceFromKernel(50, 20, specsWithEmpties, 0, EMPTY_SUMMARY, EMPTY_SUMMARY);
    expect(foldWithEmpties.status).toBe('ok');

    const marker = makeAtom({ duration: 10, prop: 'transform' });
    const prodWithEmpties = resolveChoreography(
      layer(
        root,
        sequence(
          [sequence([[], makeAtom({ duration: 100 }), sequence([]), makeAtom({ duration: 60 })], { gap: 20 }), marker],
          { gap: 0 },
        ),
        { delay: 50 },
      ),
    );
    const markerWithEmpties = prodWithEmpties.find(
      a => Array.isArray(a.keyframes) && 'transform' in (a.keyframes[0] as Record<string, unknown>),
    );
    expect(markerWithEmpties?.delay).toBe(foldWithEmpties.totalExtent.rawEnd.value);

    // Case 2: Negative gap where a shorter second step finishes earlier than the longer first step.
    // Total extent must remain max(firstEnd, secondEnd) = 300, not shrink to 250!
    const overlapSpecs: SequenceChildSpec[] = [
      { hasEvent: true, relativeEnd: finiteBound(300) },
      { hasEvent: true, relativeEnd: finiteBound(50) },
    ];
    const overlapFold = foldSequenceFromKernel(0, -100, overlapSpecs, 0, EMPTY_SUMMARY, EMPTY_SUMMARY);
    expect(overlapFold.status).toBe('ok');
    expect(overlapFold.lastPresent.rawEnd.value).toBe(250);
    expect(overlapFold.totalExtent.rawEnd.value).toBe(300);

    const prodOverlap = resolveChoreography(
      sequence([sequence([makeAtom({ duration: 300 }), makeAtom({ duration: 50 })], { gap: -100 }), marker], {
        gap: 0,
      }),
    );
    const overlapMarker = prodOverlap.find(
      a => Array.isArray(a.keyframes) && 'transform' in (a.keyframes[0] as Record<string, unknown>),
    );
    expect(overlapMarker?.delay).toBe(overlapFold.totalExtent.rawEnd.value);

    // Case 3: Negative gap pulling a step before sequence origin -> status 'beforeOrigin' & prod throws.
    const beforeOriginFold = foldSequenceFromKernel(
      100,
      -150,
      [
        { hasEvent: true, relativeEnd: finiteBound(100) },
        { hasEvent: true, relativeEnd: finiteBound(50) },
      ],
      0,
      EMPTY_SUMMARY,
      EMPTY_SUMMARY,
    );
    expect(beforeOriginFold.status).toBe('beforeOrigin');
    expect(() =>
      resolveChoreography(
        layer(root, sequence([makeAtom({ duration: 100 }), makeAtom({ duration: 50 })], { gap: -150 }), {
          delay: 100,
        }),
      ),
    ).toThrow();

    // Case 4: Trailing empty child after an unbounded step is transparent (does not return 'afterUnbounded').
    const emptyAfterUnboundedFold = foldSequenceFromKernel(
      0,
      0,
      [
        { hasEvent: true, relativeEnd: UNBOUNDED },
        { hasEvent: false, relativeEnd: finiteBound(0) },
      ],
      0,
      EMPTY_SUMMARY,
      EMPTY_SUMMARY,
    );
    expect(emptyAfterUnboundedFold.status).toBe('ok');
    expect(emptyAfterUnboundedFold.totalExtent.rawEnd.unbounded).toBe(true);
    const prodEmptyAfterInfinite = resolveChoreography(
      sequence([makeAtom({ duration: 100, iterations: Number.POSITIVE_INFINITY }), [], sequence([])]),
    );
    expect(prodEmptyAfterInfinite).toHaveLength(1);

    // Case 5: Trailing empty child under a negative gap is transparent (does not return 'beforeOrigin').
    const emptyUnderNegativeGapFold = foldSequenceFromKernel(
      100,
      -150,
      [
        { hasEvent: true, relativeEnd: finiteBound(100) },
        { hasEvent: false, relativeEnd: finiteBound(0) },
      ],
      0,
      EMPTY_SUMMARY,
      EMPTY_SUMMARY,
    );
    expect(emptyUnderNegativeGapFold.status).toBe('ok');
    expect(emptyUnderNegativeGapFold.totalExtent.rawEnd.value).toBe(200);
    const prodEmptyUnderNegativeGap = resolveChoreography(
      layer(root, sequence([makeAtom({ duration: 100 }), [], sequence([])], { gap: -150 }), { delay: 100 }),
    );
    expect(prodEmptyUnderNegativeGap).toHaveLength(1);
    expect(prodEmptyUnderNegativeGap[0].delay).toBe(100);
  });

  it('matches staggerRankKernel and memberStartKernel for forward and reversed stagger orderings', () => {
    const root = makeElement('root');
    const items = [makeElement('item-0'), makeElement('item-1'), makeElement('item-2')];
    const origins = [0, 75];
    const intervals = [0, 40];
    const memberDelays = [-10, 0, 25];

    for (const origin of origins) {
      for (const interval of intervals) {
        for (const reverse of [false, true]) {
          const members = memberDelays.map((d, idx) => layer(items[idx], makeAtom({ duration: 100 }), { delay: d }));
          const resolved = resolveChoreography(
            layer(root, stagger(members, { startInterval: interval, order: reverse ? 'reverse' : 'forward' }), {
              delay: origin,
            }),
          );

          for (let i = 0; i < members.length; i++) {
            const rank = staggerRankKernel(members.length, i, reverse);
            const expectedStart = memberStartKernel(origin, memberDelays[i], interval, members.length, i, reverse);
            const atom = resolved.find(a => a.target === items[i]);
            expect(atom).toBeDefined();
            expect(atom!.delay).toBe(expectedStart);
            expect(rank).toBe(reverse ? members.length - 1 - i : i);
          }
        }
      }
    }
  });

  it('matches holdSummaryKernel and spacerKernel for trailing holds, covered holds, and infinite peers', () => {
    // Trailing hold extends beyond animated paint end -> spacer emitted with exact (delay, duration).
    const holdAfterAnim = spacerKernel(finiteBound(200), holdSummaryKernel(200, 150));
    expect(holdAfterAnim).toEqual({ emit: true, delay: 200, duration: 150 });
    const prodTrailing = resolveChoreography(sequence([makeAtom({ duration: 200 }), hold(150)]));
    expect(prodTrailing).toHaveLength(2);
    expect(prodTrailing[1]).toMatchObject({
      keyframes: [],
      delay: holdAfterAnim.delay,
      duration: holdAfterAnim.duration,
    });

    // Hold covered by a longer parallel track -> no spacer emitted.
    const coveredHold = spacerKernel(finiteBound(400), holdSummaryKernel(200, 150));
    expect(coveredHold).toEqual({ emit: false, delay: 0, duration: 0 });
    const prodCovered = resolveChoreography([
      makeAtom({ duration: 400 }),
      sequence([makeAtom({ duration: 200 }), hold(150)]),
    ]);
    expect(prodCovered.filter(a => Array.isArray(a.keyframes) && a.keyframes.length === 0)).toHaveLength(0);

    // Hold in parallel with an infinite track -> no spacer emitted.
    const infinitePeer = spacerKernel(UNBOUNDED, holdSummaryKernel(0, 300));
    expect(infinitePeer).toEqual({ emit: false, delay: 0, duration: 0 });
    const prodInfinite = resolveChoreography([
      makeAtom({ duration: 100, iterations: Number.POSITIVE_INFINITY }),
      hold(300),
    ]);
    expect(prodInfinite.filter(a => Array.isArray(a.keyframes) && a.keyframes.length === 0)).toHaveLength(0);
  });
});
