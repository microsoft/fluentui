import type {
  PositioningBoundary,
  PositioningOptions,
  PositioningPlacement,
  PositioningRect,
  Side,
  SideObject,
} from '../../types';
import { getBoundary } from '../getBoundary';
import { getClippingRect } from '../geometry/clipping';
import { getWindow } from '../geometry/domHelpers';
import type { Axis, ComputePositionMeasureContext } from './types';

// Tiny helpers shared by the core pipeline and its features, each is bundled only when it is used

export const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];
export const lengthOf = (axis: Axis): 'width' | 'height' => (axis === 'x' ? 'width' : 'height');
export const startOf = (axis: Axis): 'left' | 'top' => (axis === 'x' ? 'left' : 'top');
export const endOf = (axis: Axis): 'right' | 'bottom' => (axis === 'x' ? 'right' : 'bottom');
export const sides = (top: number, right: number, bottom: number, left: number): SideObject => ({
  top,
  right,
  bottom,
  left,
});
export const normalizePadding = (
  padding: NonNullable<PositioningOptions['overflowBoundaryPadding']>,
  isRtl: boolean,
): SideObject =>
  typeof padding === 'number'
    ? sides(padding, padding, padding, padding)
    : sides(
        padding.top ?? 0,
        padding[isRtl ? 'start' : 'end'] ?? 0,
        padding.bottom ?? 0,
        padding[isRtl ? 'end' : 'start'] ?? 0,
      );
export const splitPlacement = (placement: PositioningPlacement): [Side, ('start' | 'end')?] =>
  placement.split('-') as [Side, ('start' | 'end')?];
export const alignmentAxis = (side: Side): Axis => (side === 'top' || side === 'bottom' ? 'x' : 'y');
export const clamp = (min: number, value: number, max: number): number => Math.max(min, Math.min(value, max));

/** The visible area of the element within the boundary (the clipping ancestors by default), in viewport pixels */
export const clipElement = (
  { container, strategy }: ComputePositionMeasureContext,
  element: Element,
  boundary?: PositioningBoundary | null,
): PositioningRect =>
  getClippingRect(
    element,
    getBoundary(container, boundary as PositioningBoundary) || 'clippingAncestors',
    getWindow(container),
    strategy,
  );

/**
 * The clipping rect that flipping (`flip`) or shifting and sizing (`shift`) keep the floating element in, measured once
 * per measurement. An explicit boundary clips the target, otherwise the clipping ancestors of the container are used:
 * without explicit boundaries flipping and shifting share one measurement.
 */
export const boundaryClip = (context: ComputePositionMeasureContext, kind: 'flip' | 'shift'): PositioningRect => {
  const { clips, options, referenceElement, container } = context;
  const { flipBoundary, overflowBoundary } = options;
  const clip = (boundary?: PositioningBoundary | null) =>
    clipElement(context, boundary ? referenceElement : container, boundary);
  const flipClip = () => (clips.flip ??= clip(flipBoundary));
  return kind === 'flip'
    ? flipClip()
    : (clips.shift ??= flipBoundary || overflowBoundary ? clip(overflowBoundary) : flipClip());
};

/** How far the container overflows the flip or the overflow boundary on each side, minus the boundary padding */
export const boundaryOverflow = (context: ComputePositionMeasureContext, kind: 'flip' | 'shift'): SideObject =>
  context.overflow(
    boundaryClip(context, kind),
    undefined,
    normalizePadding(
      context.options[kind === 'flip' ? 'flipBoundaryPadding' : 'overflowBoundaryPadding'] ?? 0,
      context.isRtl ?? false,
    ),
  );
