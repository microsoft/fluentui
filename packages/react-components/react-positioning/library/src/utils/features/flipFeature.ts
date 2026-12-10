import type { Alignment, Position, PositioningPlacement } from '../../types';
import { toPhysicalPlacement } from '../toPhysicalPlacement';
import { boundaryClip, boundaryOverflow, endOf, lengthOf, SIDES, splitPlacement, startOf } from './shared';
import type { PositioningFeature } from './types';

type FlipAttempt = [placement: PositioningPlacement, fitsSide: boolean, score: number];

/** Prefer the least alignment overflow among side fits, otherwise the least total overflow. The first tie wins. */
const bestFit = (
  previous: FlipAttempt | undefined,
  placement: PositioningPlacement,
  overflows: number[],
): FlipAttempt => {
  const fitsSide = overflows[0] <= 0;
  const score = fitsSide ? overflows[1] : overflows.reduce((sum, value) => sum + Math.max(0, value), 0);
  return !previous || (fitsSide !== previous[1] ? fitsSide : score < previous[2])
    ? [placement, fitsSide, score]
    : previous;
};

/**
 * Moves the container to the fallback positions (`fallbackPositions`), or to the opposite side and alignment, when it
 * overflows the flip boundary (`flipBoundary`, `flipBoundaryPadding`), unless it is `pinned`.
 * @internal
 */
export const flipFeature: PositioningFeature = ({ placement: initial, isRtl, options }) => {
  const { pinned, fallbackPositions = [] } = options;
  const [initialSide, initialAlign] = splitPlacement(initial);
  // Without fallbacks: the initial placement, the opposite alignment, the opposite side and both opposites
  const candidates = fallbackPositions.length
    ? [
        initial,
        ...fallbackPositions.map(shorthand => {
          const [position, align] = shorthand.split('-') as [Position, Alignment?];
          return toPhysicalPlacement(align, position, isRtl)!;
        }),
      ]
    : ([initialSide, SIDES[(SIDES.indexOf(initialSide) + 2) % 4]].flatMap(side =>
        initialAlign ? [`${side}-${initialAlign}`, `${side}-${initialAlign === 'start' ? 'end' : 'start'}`] : [side],
      ) as PositioningPlacement[]);
  let candidateIndex = 0;
  let previousBest: FlipAttempt | undefined;
  return {
    measure: context => boundaryClip(context, 'flip'),
    flip: context => {
      const { reference, floating, side, main, alignsToStart, resetsLeft, placement } = context;
      if (resetsLeft && !pinned && !context.arrowData) {
        const values = boundaryOverflow(context, 'flip');
        const mainLength = lengthOf(main);
        // The edge on the alignment axis that overflows first: the end edge for start alignment (logical in RTL),
        // the opposite one when the target is larger than the floating element
        const alignEnd = alignsToStart !== reference[mainLength] > floating[mainLength];
        const overflows = [
          values[side],
          values[(alignEnd ? endOf : startOf)(main)],
          values[(alignEnd ? startOf : endOf)(main)],
        ];
        if (overflows.some(value => value > 0)) {
          const best = bestFit(previousBest, placement, overflows);
          const next = candidates[candidateIndex + 1];
          // Only advancing to another candidate persists this attempt across subsequent resets.
          if (next) {
            previousBest = best;
            candidateIndex++;
          }
          if (next || best[0] !== placement) {
            context.placement = next || best[0];
            return true;
          }
        }
      }
    },
  };
};
