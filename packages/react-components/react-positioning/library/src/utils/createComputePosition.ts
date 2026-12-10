import type { SideObject } from '../types';
import { getCoordinateSpace, getReferenceRect } from './geometry/coordinateSpace';
import { getDimensions } from './geometry/dimensions';
import { getRoot, getStyle, rect, setInlineStyle } from './geometry/domHelpers';
import { fromPhysicalPlacement } from './fromPhysicalPlacement';
import { alignmentAxis, endOf, lengthOf, sides, splitPlacement, startOf } from './features/shared';
import type {
  ComputePositionContext,
  ComputePositionFn,
  ComputePositionResult,
  PositioningFeature,
  PositioningFeatureHooks,
} from './features/types';

/** The phases of a pass, in their order */
const PHASES = ['base', 'offset', 'cover', 'flip', 'shift', 'size', 'hide', 'arrow'] as const;

/** The offset is part of the core pipeline, it runs in the `offset` phase */
const offsetHooks: PositioningFeatureHooks = {
  offset: context => {
    const { options, reference, floating, side, align, main, cross, isStart, coords } = context;
    const { offset } = options;
    // Only an arrow adjustment can restart the pipeline after arrowData has been set.
    if (offset && !context.arrowData) {
      const raw =
        typeof offset === 'function'
          ? offset({ positionedRect: floating, targetRect: reference, ...fromPhysicalPlacement(side, align) })
          : offset;
      const value = typeof raw === 'number' ? { mainAxis: raw } : raw;
      const delta = (context.delta = {
        [cross]: (value.mainAxis || 0) * (isStart ? -1 : 1),
        [main]: (value.crossAxis || 0) * (context.rtl && main === 'x' ? -1 : 1),
      } as ComputePositionContext['delta']);
      coords.x += delta.x;
      coords.y += delta.y;
    }
  },
};

/**
 * Creates a Fluent-specific positioning pipeline with only the passed features, so that the features that aren't
 * passed aren't bundled. The pipeline places the container next to the target and applies the offset, the features
 * add flipping, shifting, sizing, visibility and the arrow. Measurements and all coordinates use the floating
 * containing block's CSS pixels; clipping rectangles use viewport pixels.
 * @internal
 */
export const createComputePosition =
  (features: readonly PositioningFeature[] = []): ComputePositionFn =>
  async (
    target,
    container,
    { placement = 'bottom', strategy, options = {}, isRtl, arrow, stopped, setStyle: write = setInlineStyle },
  ) => {
    const context = {
      target,
      container,
      options,
      strategy,
      isRtl,
      arrow,
      placement,
      // An empty value removes the property
      setStyle: (property: string, value = '') => write(container, property, value),
      // Core accepts 51 resets (including the initial auto-size style reset), then runs one pass without restarting
      resets: 51,
    } as ComputePositionContext;
    // An already stopped computation doesn't set up its features, so that they don't reset styles (e.g. `autoSize`)
    if (stopped?.()) {
      return null;
    }
    // Features are set up (e.g. reset their styles) before the reset microtasks
    const hooks = [offsetHooks, ...features.map(feature => feature(context))];
    // Load-bearing: like Floating UI (awaits of the reset middleware, the floating dimensions and the offset parent),
    // reads the target three microtasks after the reset, so observers of these writes and of the manager's position
    // write, and updates they queue at most two microtasks later (e.g. React commits of updates made during a resize
    // event), move it first ("measures an auto-sized list after observers..." regressions). A run started within the
    // wait measures the auto-size styles of the previous one, like Floating UI. Later measurements are synchronous.
    await await await 0;
    if (stopped?.()) {
      return null;
    }
    const coords = (context.coords = { x: 0, y: 0 });
    context.delta = { x: 0, y: 0 };
    context.rtl = getStyle(container).direction === 'rtl';
    context.referenceElement = 'nodeType' in target ? target : target.contextElement || getRoot(container);
    context.overflow = (bounds, box = { ...context.floating, ...coords }, inset = sides(0, 0, 0, 0)) => {
      const { space } = context;
      const result = {} as SideObject;
      for (const axis of ['x', 'y'] as const) {
        const length = lengthOf(axis);
        const axisScale = space.scale[axis];
        const origin = space[axis];
        result[startOf(axis)] = (bounds[axis] - (box[axis] * axisScale + origin) + inset[startOf(axis)]) / axisScale;
        result[endOf(axis)] =
          ((box[axis] + box[length]) * axisScale + origin - bounds[axis] - bounds[length] + inset[endOf(axis)]) /
          axisScale;
      }
      return result;
    };
    (context.remeasure = () => {
      // Resizing the container can move its containing block and change the scrollbars of its ancestors, so the
      // coordinate space and the clipping rects are measured together with the rects. The rects are measured first,
      // so that the measure hooks of the features read fresh values.
      const space = (context.space = getCoordinateSpace(container, strategy));
      const { width, height } = getDimensions(container);
      context.reference = getReferenceRect(target, context.referenceElement, container, space, strategy);
      context.floating = rect(0, 0, width, height);
      context.clips = {};
      hooks.forEach(hook => hook.measure?.(context));
    })();

    // Size changes restart with fresh measurements; flips restart with a new candidate; only an arrow reset keeps coords.
    for (let resetsLeft = context.resets; resetsLeft >= 0; resetsLeft--) {
      const { reference, floating } = context;
      const [side, align] = splitPlacement(context.placement);
      // `main` is the alignment axis, `cross` is the axis that leads away from the target.
      const main = alignmentAxis(side);
      const cross = main === 'x' ? 'y' : 'x';
      const isStart = side === startOf(cross);
      const alignsToStart = align === (context.rtl && main === 'x' ? 'end' : 'start');
      Object.assign(context, { side, align, main, cross, isStart, alignsToStart, resetsLeft });
      if (!context.keepCoords) {
        const mainLength = lengthOf(main);
        const crossLength = lengthOf(cross);
        const referenceHalf = reference[mainLength] / 2;
        const floatingHalf = floating[mainLength] / 2;
        coords[main] = reference[main] + referenceHalf - floatingHalf;
        coords[cross] = reference[cross] + (isStart ? -floating[crossLength] : reference[crossLength]);
        if (align) {
          coords[main] += (referenceHalf - floatingHalf) * (alignsToStart ? -1 : 1);
        }
      }
      context.keepCoords = false;
      // The last pass ignores restarts, so that every hook runs (e.g. `hide` initializes its overflow)
      if (!PHASES.some(phase => hooks.some(hook => hook[phase]?.(context) && resetsLeft)) && !context.keepCoords) {
        break;
      }
    }
    const result: ComputePositionResult = {
      ...coords,
      placement: context.placement,
      arrow: context.arrowData,
      referenceHidden: false,
      escaped: false,
      intersecting: false,
    };
    hooks.forEach(hook => hook.result?.(context, result));
    return result;
  };
