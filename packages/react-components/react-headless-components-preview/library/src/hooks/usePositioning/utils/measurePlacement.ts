/* eslint-disable no-bitwise -- the sides are indices, of which XOR 1 is the opposite one */
import { getClippingRect, toPhysicalPlacement } from '@fluentui/react-positioning';
import type {
  Alignment,
  ComputePositionResult,
  Position,
  PositioningRect,
  PositioningShorthandValue,
} from '@fluentui/react-positioning';
import { END, PHYSICAL_SIDES, START } from '../constants';
import { opposite } from './placement';

type FloatingPlacement = ComputePositionResult['placement'];

export interface MeasurePlacementOptions {
  position: Position;
  /** The alignment in the format of `@fluentui/react-positioning` */
  align?: Alignment;
  /** The placement of a covered target can't be measured, it is the configured one */
  coverTarget?: boolean;
  /** The main axis offset, the margin of the axis of the position */
  mainAxis: number;
  /** The cross axis offset, the margin of the other axis: it moves aligned edges apart */
  crossAxis: number;
  /** A pinned container has no fallbacks, its placement is the configured one */
  pinned?: boolean;
  /** The fallbacks, without them the configured placement flips on both axes */
  fallbackPositions?: PositioningShorthandValue[];
  strategy: 'absolute' | 'fixed';
  /** Whether the placement is resolved for RTL, by default the direction of the container */
  rtl?: boolean;
}

/** Subpixel layout differences between the edges of the target and the container */
const TOLERANCE = 2;

/**
 * An element is rendered when it has at least one box (it is not `display: none`). Unlike its rect size, this ignores
 * transforms such as `scale(0)` and keeps 0×0 point anchors and 0px-tall or 0px-wide elements.
 */
const isRendered = (element: Element): boolean => element.getClientRects().length > 0;

/** Whether one of the sides of the rect is completely outside of the clipping rect, an empty clip shows nothing */
const isClipped = (rect: DOMRect, clip: PositioningRect): boolean =>
  clip.width <= 0 ||
  clip.height <= 0 ||
  rect.right <= clip.x ||
  rect.left >= clip.x + clip.width ||
  rect.bottom <= clip.y ||
  rect.top >= clip.y + clip.height;

/**
 * The placement of the container next to the target from their rects, `undefined` when they overlap. Its side is
 * physical, and its alignment is logical on the inline axis, as the placements of `@fluentui/react-positioning`. The
 * margins (the offsets) are on both sides of each axis: an aligned edge is as far inside the edge of the target as the
 * margin of its axis (e.g. the horizontal one for `top` and `bottom`), a centered container has the center of the target. CSS only places the container at one of the candidates,
 * the first one that is measured is its placement: e.g. when the offset also centers a start aligned container, the
 * first candidate of both. Without one, it is the first candidate on a measured side, or else what is measured (e.g. of
 * a container that a consumer moved), centered first.
 */
const detectPlacement = (
  target: Element,
  container: Element,
  mainAxis: number,
  crossAxis: number,
  /** Whether the configured side is on the block axis, whose margin is then the main axis offset */
  configuredBlock: boolean,
  rtl: boolean,
  candidates: string[],
): string | undefined => {
  const r = target.getBoundingClientRect();
  const f = container.getBoundingClientRect();
  const near = (delta: number) => Math.abs(delta) <= TOLERANCE;
  // A container can be next to more than one side (e.g. of a 1px high target)
  // The opposite edge of the container is at most at the edge of the target, e.g. its bottom at the top of the target
  const sides = PHYSICAL_SIDES.filter(
    (side, index) => (index & 1 ? -1 : 1) * (f[opposite(side) as 'top'] - r[side as 'top']) <= TOLERANCE,
  );
  const measured = sides.flatMap(side => {
    const block = /^[tb]/.test(side);
    // The differences of the edges of the other axis (e.g. left and right of `top`)
    const [startDiff, endDiff] = PHYSICAL_SIDES.filter((other, index) => index >> 1 === +block).map(
      other => f[other as 'top'] - r[other as 'top'],
    );
    // The physical start of `above` and `below` is the logical end in RTL
    const start = block && rtl ? END : START;
    // The margin of the other axis, as CSS writes them for the configured position
    const margin = block === configuredBlock ? crossAxis : mainAxis;
    return [
      near(startDiff + endDiff) && side,
      near(startDiff - margin) && `${side}-${start}`,
      near(endDiff + margin) && `${side}-${opposite(start)}`,
    ].filter(Boolean) as string[];
  });
  return (
    candidates.find(candidate => measured.includes(candidate)) ??
    candidates.find(candidate => sides.includes(candidate.split('-')[0])) ??
    measured[0] ??
    sides[0]
  );
};

/**
 * Creates the measurement of a container that CSS anchor positioning positions, for the position manager of
 * `@fluentui/react-positioning`: the placement that CSS resolved, and the visibility of the target and the container.
 * Overlap (e.g. `coverTarget` and negative offsets) can't determine a side, then the placement is the configured one,
 * as it is for a `pinned` container.
 * A target that stops rendering while the container is rendered is reported as hidden with the last placement.
 * Visibility can't be determined without a layout viewport (e.g. in jsdom), as in `@fluentui/react-positioning`. A
 * container that isn't rendered isn't measured.
 */
export function createPlacementMeasure(
  container: HTMLElement,
  target: HTMLElement,
  {
    position,
    align,
    coverTarget,
    mainAxis,
    crossAxis,
    pinned,
    fallbackPositions,
    strategy,
    rtl: rtlOption,
  }: MeasurePlacementOptions,
): () => ComputePositionResult | null {
  let last: FloatingPlacement | undefined;

  return () => {
    const win = container.ownerDocument.defaultView;
    if (!win || !isRendered(container)) {
      return null;
    }
    const rtl = rtlOption ?? win.getComputedStyle(container).direction === 'rtl';
    const targetHidden = !isRendered(target);
    const configured = toPhysicalPlacement(align, position, rtl)!;
    // The placements that CSS can place the container at: the configured one and the fallbacks, or its flips
    const [side, alignment = ''] = configured.split('-');
    const flipped = opposite(side);
    const candidates = fallbackPositions?.length
      ? [
          configured,
          ...fallbackPositions.map(fallback => {
            const [fallbackPosition, fallbackAlign] = fallback.split('-');
            return toPhysicalPlacement(fallbackAlign as Alignment, fallbackPosition as Position, rtl)!;
          }),
        ]
      : // The configured one, flipped on the axis of the side, on the other axis, and on both
        [alignment && `-${alignment}`, alignment && `-${opposite(alignment)}`].flatMap(suffix => [
          side + suffix,
          flipped + suffix,
        ]);
    const block = /^[tb]/.test(side);
    // A pinned container is at its configured placement, unless the writing mode of its containing block maps the
    // configured side to the other axis (e.g. `block-end` is on the left in `vertical-rl`)
    const detected =
      !targetHidden &&
      !coverTarget &&
      detectPlacement(target, container, mainAxis, crossAxis, block, rtl, pinned ? [configured] : candidates);
    const placement = ((targetHidden
      ? last
      : pinned && /^[tb]/.test(detected as string) === block
      ? configured
      : detected) || configured) as FloatingPlacement;
    if (!targetHidden) {
      last = placement;
    }

    const { clientWidth, clientHeight } = container.ownerDocument.documentElement;
    const clip = !!(clientWidth || clientHeight) && getClippingRect(target, 'clippingAncestors', win, strategy);
    return {
      x: 0,
      y: 0,
      placement,
      intersecting: false,
      referenceHidden: targetHidden || (!!clip && isClipped(target.getBoundingClientRect(), clip)),
      escaped: !!clip && isClipped(container.getBoundingClientRect(), clip),
    };
  };
}
