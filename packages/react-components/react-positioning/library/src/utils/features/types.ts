import type {
  PositioningOptions,
  PositioningPlacement,
  PositioningRect,
  Side,
  SideObject,
  Strategy,
  TargetElement,
} from '../../types';
import type { CoordinateSpace } from '../geometry/coordinateSpace';

export type Axis = 'x' | 'y';
export type Coords = Record<Axis, number>;

/** @internal */
export type ComputePositionOptions = {
  placement?: PositioningPlacement;
  strategy: Strategy;
  options?: PositioningOptions;
  isRtl?: boolean;
  arrow?: HTMLElement | null;
  /** Writes an inline style of the container */
  setStyle?: (element: HTMLElement, property: string, value: string) => void;
  /** Stops writing once it returns true (e.g. after the position manager is disposed) */
  stopped?: () => boolean;
};

/** @internal */
export type ComputePositionResult = Coords & {
  placement: PositioningPlacement;
  /** Arrow offset along the alignment axis, `undefined` without an arrow */
  arrow?: Partial<Coords>;
  /** The floating element is outside of the clipping boundary of the target, `false` without a layout viewport */
  escaped: boolean;
  /** The target is outside of its clipping boundary, `false` without a layout viewport */
  referenceHidden: boolean;
  /** The floating element crosses the top or bottom clipping edge */
  intersecting: boolean;
};

/**
 * Computes the position of a container next to a target, with the features it was created with. Resolves to `null`
 * when the computation was stopped (`stopped`) before it measured.
 * @internal
 */
export type ComputePositionFn = (
  target: TargetElement,
  container: HTMLElement,
  options: ComputePositionOptions,
) => Promise<ComputePositionResult | null>;

/**
 * The values of a computation that a feature can use when it is set up, before the reset microtasks and before anything
 * is measured.
 * @internal
 */
export interface ComputePositionSetupContext {
  target: TargetElement;
  container: HTMLElement;
  options: PositioningOptions;
  strategy: Strategy;
  isRtl: boolean | undefined;
  arrow: HTMLElement | null | undefined;
  /** The requested placement during the setup, then the placement of the current pass */
  placement: PositioningPlacement;
  /** Writes an inline style of the container, an empty value removes it */
  setStyle: (property: string, value?: string) => void;
  /** The number of restarts that a computation accepts before it runs its last pass */
  resets: number;
}

/**
 * The state of one computation once it measured, which the `measure` hooks of its features can use: only the values
 * that are set before the first pass. Measurements and all coordinates use the floating containing block's CSS pixels;
 * clipping rectangles use viewport pixels.
 * @internal
 */
export interface ComputePositionMeasureContext extends ComputePositionSetupContext {
  /** The direction of the container */
  rtl: boolean;
  /** The target element, or the element that a virtual target is relative to */
  referenceElement: Element;
  space: CoordinateSpace;
  /** The target rect in the container's coordinate space */
  reference: PositioningRect;
  /** The size of the container, at `0, 0` */
  floating: PositioningRect;
  /** The clipping rects of the latest measurement, in viewport pixels: each is measured once by the first feature that needs it */
  clips: { flip?: PositioningRect; shift?: PositioningRect; visibility?: PositioningRect };
  coords: Coords;
  /** The offset applied by the latest pass */
  delta: Coords;
  /** Measures the rects, the coordinate space and the clipping rects again */
  remeasure: () => void;
  /**
   * How far the box (in container coordinates, the container at the current coordinates by default) overflows the
   * bounds (in viewport coordinates) on each side, minus the inset
   */
  overflow: (bounds: PositioningRect, box?: PositioningRect, inset?: SideObject) => SideObject;
}

/**
 * The state of one computation in a pass, shared by the phase and result hooks of its features: the measured values and
 * the values of the current pass.
 * @internal
 */
export interface ComputePositionContext extends ComputePositionMeasureContext {
  /** The side of the placement of the current pass */
  side: Side;
  /** The alignment of the placement of the current pass */
  align?: 'start' | 'end';
  /** The alignment axis */
  main: Axis;
  /** The axis that leads away from the target */
  cross: Axis;
  /** Whether the side is the start of the cross axis (`top` or `left`) */
  isStart: boolean;
  /** Whether the container aligns to the start of the main axis (logical in RTL) */
  alignsToStart: boolean;
  /** The restarts that are left, the last pass (`0`) runs every hook and can't restart */
  resetsLeft: number;
  /** The axes that shifting keeps in the overflow boundary in the current pass, set by `shiftFeature` */
  shifted?: Partial<Record<Axis, boolean>>;
  /** Keeps the coordinates of the next pass, only an arrow adjustment sets it */
  keepCoords: boolean;
  arrowData?: Partial<Coords>;
}

/**
 * A hook of one phase of a pass. Returning `true` restarts the computation with another pass, except in the last pass.
 * @internal
 */
export type PositioningPhaseHook = (context: ComputePositionContext) => boolean | void;

/**
 * The hooks that a feature adds to one computation. A pass places the container next to the target, then runs the
 * phases in this order, each in the order that the features were passed in: `base` (`matchTargetSize`), `offset`
 * (the core offset), `cover` (`coverTarget`), `flip`, `shift`, `size` (`autoSize`), `hide`, `arrow`.
 * @internal
 */
export interface PositioningFeatureHooks {
  /** Measures clipping rects together with the rects, before the values of a pass are set */
  measure?: (context: ComputePositionMeasureContext) => void;
  base?: PositioningPhaseHook;
  offset?: PositioningPhaseHook;
  cover?: PositioningPhaseHook;
  flip?: PositioningPhaseHook;
  shift?: PositioningPhaseHook;
  size?: PositioningPhaseHook;
  hide?: PositioningPhaseHook;
  arrow?: PositioningPhaseHook;
  /** Completes the result once the last pass ran */
  result?: (context: ComputePositionContext, result: ComputePositionResult) => void;
}

/**
 * An optional part of the positioning pipeline that `createComputePosition()` composes. It is set up for each
 * computation, before the reset microtasks, and returns the hooks that it adds to it.
 * @internal
 */
export type PositioningFeature = (context: ComputePositionSetupContext) => PositioningFeatureHooks;
