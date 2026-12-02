import { getClippingRect, toPhysicalPlacement } from '@fluentui/react-positioning';
import type { Alignment, ComputePositionResult, Position, PositioningRect } from '@fluentui/react-positioning';

type FloatingPlacement = ComputePositionResult['placement'];

export interface MeasurePlacementOptions {
  position: Position;
  /** The alignment in the format of `@fluentui/react-positioning` */
  align?: Alignment;
  /** The placement of a covered target can't be measured, it is the configured one */
  coverTarget?: boolean;
  /** The cross axis offset, it moves aligned edges apart */
  crossAxis: number;
  strategy: 'absolute' | 'fixed';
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
 * physical, and its alignment is logical on the inline axis, as the placements of `@fluentui/react-positioning`. An
 * edge that is moved by the cross axis offset is aligned too. When both edges are aligned (e.g. with
 * `matchTargetSize`, with or without a cross axis offset), every alignment fits: the alignment is the configured one,
 * as in JavaScript.
 */
const detectPlacement = (
  target: Element,
  container: Element,
  crossAxis: number,
  rtl: boolean,
  configured: FloatingPlacement,
): FloatingPlacement | undefined => {
  const r = target.getBoundingClientRect();
  const f = container.getBoundingClientRect();
  const side =
    f.bottom <= r.top + TOLERANCE
      ? 'top'
      : f.top >= r.bottom - TOLERANCE
      ? 'bottom'
      : f.right <= r.left + TOLERANCE
      ? 'left'
      : f.left >= r.right - TOLERANCE
      ? 'right'
      : undefined;
  if (!side) {
    return undefined;
  }
  const block = side === 'top' || side === 'bottom';
  const startDelta = Math.abs(block ? f.left - r.left : f.top - r.top);
  const endDelta = Math.abs(block ? f.right - r.right : f.bottom - r.bottom);
  const isOffset = (delta: number) => Math.abs(delta - Math.abs(crossAxis)) <= TOLERANCE;
  // Equal extents, as both deltas are equal, aligned or moved by the cross axis offset
  if (Math.abs(startDelta - endDelta) <= TOLERANCE && (startDelta <= TOLERANCE || isOffset(startDelta))) {
    const [configuredSide, alignment] = configured.split('-');
    // The configured alignment is of the other axis when the side flipped to it
    return alignment && (configuredSide === 'top' || configuredSide === 'bottom') === block
      ? `${side}-${alignment as 'start'}`
      : side;
  }
  const start =
    startDelta <= TOLERANCE ? true : endDelta <= TOLERANCE ? false : isOffset(startDelta) || (!isOffset(endDelta) && 0);
  // `0` is centered, the physical start of `above` and `below` is the logical end in RTL
  return start === 0 ? side : `${side}-${start !== (block && rtl) ? 'start' : 'end'}`;
};

/**
 * Creates the measurement of a container that CSS anchor positioning positions, for the position manager of
 * `@fluentui/react-positioning`: the placement that CSS resolved, and the visibility of the target and the container.
 * Overlap (e.g. `coverTarget` and negative offsets) can't determine a side, then the placement is the configured one.
 * A target that stops rendering while the container is rendered is reported as hidden with the last placement.
 * Visibility can't be determined without a layout viewport (e.g. in jsdom), as in `@fluentui/react-positioning`. A
 * container that isn't rendered isn't measured.
 */
export function createPlacementMeasure(
  container: HTMLElement,
  target: HTMLElement,
  { position, align, coverTarget, crossAxis, strategy }: MeasurePlacementOptions,
): () => ComputePositionResult | null {
  let last: FloatingPlacement | undefined;

  return () => {
    const win = container.ownerDocument.defaultView;
    if (!win || !isRendered(container)) {
      return null;
    }
    const rtl = win.getComputedStyle(container).direction === 'rtl';
    const targetHidden = !isRendered(target);
    const configured = toPhysicalPlacement(align, position, rtl)!;
    const placement =
      (targetHidden ? last : !coverTarget && detectPlacement(target, container, crossAxis, rtl, configured)) ||
      configured;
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
