'use client';

import * as React from 'react';
import { useCallbackRef, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import {
  createPositionManager,
  POSITIONING_ESCAPED_ATTRIBUTE,
  POSITIONING_HIDDEN_ATTRIBUTE,
  POSITIONING_INTERSECTING_ATTRIBUTE,
  POSITIONING_PLACEMENT_ATTRIBUTE,
  POSITIONING_END_EVENT,
  POSITIONING_OPTION_KEYS as OPTION_KEYS,
  toPhysicalPlacement,
  usePositioningConfiguration,
} from '@fluentui/react-positioning';
import type {
  ComputePositionResult,
  OffsetObject,
  PositioningConfigurationFnOptions,
  PositioningImperativeRef,
  PositioningOptions,
  PositioningProps,
  PositioningVirtualElement,
  UsePositioningReturn,
} from '@fluentui/react-positioning';
import type { PositioningTarget } from './types';
import { ABOVE, BEFORE, CENTER, END, PHYSICAL_SIDES, START } from './constants';
import { fromFloatingPlacement, isBlockPosition, normalizeAlign, normalizeFloatingAlign } from './utils/placement';
import {
  createPlacementMeasure,
  getPlacementString,
  getPositionArea,
  shorthandToPositionArea,
  snapshot,
  useStableOptionValues,
  writeStyle,
} from './utils';

export type TargetElement = HTMLElement | PositioningVirtualElement;

type PositioningEndEvent = Parameters<NonNullable<PositioningOptions['onPositioningEnd']>>[0];

/** The `position-try-fallbacks` used when no `fallbackPositions` are passed */
const DEFAULT_FLIP = 'flip-block, flip-inline, flip-block flip-inline';

/** The physical longhands of the margin, written by its shorthand */
const MARGINS = PHYSICAL_SIDES.map(side => `margin-${side}`);

/** The physical placement of the container, in the format of the `position` and `align` options */
const DATA_PLACEMENT = 'data-placement';

/** The attributes that either engine writes, restored when it stops positioning the container */
const ATTRIBUTES = [
  DATA_PLACEMENT,
  POSITIONING_PLACEMENT_ATTRIBUTE,
  POSITIONING_INTERSECTING_ATTRIBUTE,
  POSITIONING_ESCAPED_ATTRIBUTE,
  POSITIONING_HIDDEN_ATTRIBUTE,
];

/**
 * The prefix of the anchor names of this copy of the module: its token keeps the names of separately bundled copies
 * (e.g. of two apps on one page) apart, each instance appends its count
 */
const ANCHOR_NAME_PREFIX = `--popover-anchor-${Math.random().toString(36).slice(2, 8)}-`;
let anchorCount = 0;

/**
 * Whether the options need JavaScript: CSS anchor positioning can't express them.
 */
const needsJavaScript = (
  options: PositioningConfigurationFnOptions,
  target: PositioningTarget | null,
  arrow: HTMLElement | null,
  container: HTMLElement,
  padding = options.flipBoundaryPadding,
): boolean =>
  // CSS can only anchor to an element, whose anchor name is in the tree scope (document or shadow root) of the container
  (!!target &&
    (!('nodeType' in target) ||
      (target.isConnected && container.isConnected && target.getRootNode() !== container.getRootNode()))) ||
  // The arrow points to the center of the target
  !!(
    arrow ||
    options.autoSize ||
    options.shiftToCoverTarget ||
    options.unstable_disableTether ||
    options.flipBoundary ||
    options.overflowBoundary ||
    options.overflowBoundaryPadding
  ) ||
  typeof options.offset === 'function' ||
  (typeof padding === 'object' ? Object.values(padding).some(Boolean) : !!padding);

const ANCHOR_NAME = 'anchor-name';

/**
 * Appends a name to the `anchor-name` list of the target, so that several positioned containers can share a target
 * (e.g. a Tooltip on hover and a Menu on click attached to the same button). Returns a function that removes only this
 * name, keeping the others that are still in use.
 */
const addAnchorName = (target: HTMLElement, name: string) => {
  const { style } = target;
  const previous = style.getPropertyValue(ANCHOR_NAME);
  style.setProperty(ANCHOR_NAME, previous ? `${previous}, ${name}` : name);

  return () => {
    const remaining = style
      .getPropertyValue(ANCHOR_NAME)
      .split(/\s*,\s*/)
      .filter(value => value && value !== name)
      .join(', ');
    // An empty value removes the property
    style.setProperty(ANCHOR_NAME, remaining);
  };
};

/**
 * Positions an element next to a target with CSS anchor positioning. Falls back to the position manager of
 * `@fluentui/react-positioning` when the browser doesn't support anchor positioning, or when an option can't be
 * expressed with CSS: `autoSize`, `shiftToCoverTarget`, `unstable_disableTether`, function offsets, boundaries, nonzero
 * `flipBoundaryPadding`, arrows, virtual element targets and targets in another tree (e.g. shadow root) than the
 * container.
 * Both engines dispatch `fui-positioningend` on the container and deliver `onPositioningEnd` through its listener.
 * A `PositioningConfigurationProvider` is applied to the committed elements, with the options in the format of
 * `@fluentui/react-positioning`. Its result selects the engine and is what the selected engine positions with: e.g. a
 * configured `autoSize` positions in JavaScript.
 * Each change of the options or the elements positions again. Engine changes, disabling and unmounting restore the
 * inline styles and attributes that the engine wrote to what the container (and the arrow) had before, unless they were
 * changed since the engine last wrote them (e.g. by a consumer `style` that changes in the same commit).
 */
export function usePositioning(options: PositioningProps & PositioningOptions): UsePositioningReturn {
  const { target: customTarget = null, positioningRef, onPositioningEnd, enabled = true } = options;

  // The options in the format of `@fluentui/react-positioning`: the defaults are different, and it centers `before` and
  // `after` with `top` and `bottom`.
  const requestedPosition = options.position ?? ABOVE;
  const requestedAlign = normalizeAlign(options.align ?? CENTER);
  const requestedOptions: PositioningOptions = {
    ...options,
    align:
      isBlockPosition(requestedPosition) || requestedAlign === CENTER
        ? requestedAlign
        : requestedAlign === START
        ? ('top' as const)
        : ('bottom' as const),
    position: requestedPosition,
    strategy: options.strategy ?? 'fixed',
  };
  // Equal inline objects and arrays keep their previous reference, so only changed values position the container again
  const requestedValues = useStableOptionValues(OPTION_KEYS.map(key => requestedOptions[key]));

  const { dir } = useFluent();

  const [triggerEl, setTriggerEl] = React.useState<HTMLElement | null>(null);
  const [containerEl, setContainerEl] = React.useState<HTMLElement | null>(null);
  const [arrowEl, setArrowEl] = React.useState<HTMLElement | null>(null);
  const [imperativeTarget, setImperativeTarget] = React.useState<PositioningTarget | null>(null);
  const target: PositioningTarget | null = imperativeTarget ?? customTarget ?? triggerEl;

  const configure = usePositioningConfiguration();
  // Only written in layout effects, never rendered, so it doesn't need to match between the server and the client
  const [anchorName] = React.useState(() => ANCHOR_NAME_PREFIX + ++anchorCount);
  // Updates the position with the engine that positions the container, a disposed manager doesn't update anymore
  const updateRef = React.useRef<(() => void) | undefined>(undefined);
  // The latest callback, the listener of the container calls it
  const onPositioningEndRef = React.useRef(onPositioningEnd);
  useIsomorphicLayoutEffect(() => {
    onPositioningEndRef.current = onPositioningEnd;
  });

  // The configuration can read the committed elements (e.g. their attributes), so it is applied after the commit
  useIsomorphicLayoutEffect(() => {
    const container = containerEl;
    const win = container?.ownerDocument.defaultView;
    if (!enabled || !container || !win) {
      return;
    }

    const configured = configure({
      container,
      arrow: arrowEl,
      options: Object.fromEntries(OPTION_KEYS.map((key, index) => [key, requestedValues[index]])),
    });
    // A configuration may return options without a position, both engines must then use the same default
    const resolved = { ...configured, position: configured.position ?? ABOVE };
    const { position, offset, coverTarget, matchTargetSize } = resolved;
    // Literal, as a configuration may leave it out: then it is `absolute`, as for `@fluentui/react-positioning`
    const strategy = resolved.strategy === 'fixed' ? 'fixed' : 'absolute';
    // As the JavaScript engine does, e.g. a configuration that changes only `above` with `start` to `before` centers it
    const align = normalizeFloatingAlign(position, resolved.align ?? CENTER);
    const javascript =
      !win.CSS?.supports?.('(anchor-name: --a) and (position-area: top)') ||
      needsJavaScript(resolved, target, arrowEl, container);
    // What is restored once the engine stops positioning: the styles of the container and the arrow, recorded when
    // either engine writes them (the JavaScript engine through `setStyle`, also while an update is still measuring), and
    // the attributes, recorded after each update too
    const [recordStyles, restoreStyles] = snapshot(container);
    const [recordAttributes, restoreAttributes] = snapshot(container, true);
    const arrowSnapshot = arrowEl && snapshot(arrowEl);
    const stops: (() => void)[] = [];
    // An empty value removes the property
    const set = (property: string, value: string, longhands = [property]) =>
      recordStyles(longhands, () => container.style.setProperty(property, value));
    const setPlacement = (placement: string) =>
      recordAttributes(ATTRIBUTES, () => container.setAttribute(DATA_PLACEMENT, placement));

    const onEnd = (event: PositioningEndEvent) => {
      setPlacement(fromFloatingPlacement(event.detail.placement, win.getComputedStyle(container).direction === 'rtl'));
      onPositioningEndRef.current?.(event);
    };
    container.addEventListener(POSITIONING_END_EVENT, onEnd as EventListener);
    setPlacement(getPlacementString(position, align));
    if (!javascript || target) {
      // Reset by both engines, the user agent styles of `[popover]` and `<dialog>` set `inset: 0`. Written as longhands:
      // restoring the `inset` shorthand would also remove a side that a consumer changed since.
      PHYSICAL_SIDES.forEach(side => set(side, 'auto'));
    }

    // Measures what CSS positions instead of positioning it in JavaScript
    let measure: (() => ComputePositionResult | null) | undefined;
    if (!javascript) {
      // The function form of the offset positions in JavaScript
      const mainAxis = typeof offset === 'number' ? offset : (offset as OffsetObject | undefined)?.mainAxis || 0;
      const crossAxis = (offset as OffsetObject | undefined)?.crossAxis || 0;
      const blockPosition = isBlockPosition(position);

      set('position', strategy);
      set('margin', '0', MARGINS);
      // The offsets are of the logical axes, as `position-area` is
      const setAxisMargin = (axis: 'block' | 'inline', px: number) => {
        if (px) {
          set(`margin-${axis}-start`, `${px}px`);
          set(`margin-${axis}-end`, `${px}px`);
        }
      };
      setAxisMargin(blockPosition ? 'block' : 'inline', mainAxis);
      setAxisMargin(blockPosition ? 'inline' : 'block', crossAxis);
      set('position-anchor', anchorName);
      if (matchTargetSize === 'width') {
        set('width', 'anchor-size(width)');
      }

      if (coverTarget) {
        set('position-area', 'center');
        set('align-self', blockPosition ? (position === ABOVE ? END : START) : align);
        set('justify-self', blockPosition ? align : position === BEFORE ? END : START);
      } else {
        set('position-area', getPositionArea(position, align));
        // Workaround for https://crbug.com/438334710: Chromium (<=130-ish) doesn't apply the implicit `anchor-center`
        // self-alignment that the spec defines for single-keyword `position-area` values or `span-all`.
        set('place-self', align === CENTER ? 'anchor-center' : '', ['align-self', 'justify-self']);
      }
      set(
        'position-try-fallbacks',
        coverTarget || resolved.pinned
          ? ''
          : resolved.fallbackPositions?.length
          ? resolved.fallbackPositions.map(shorthandToPositionArea).join(', ')
          : DEFAULT_FLIP,
      );

      if (target && 'nodeType' in target) {
        measure = createPlacementMeasure(container, target, { ...resolved, mainAxis, crossAxis, strategy });
        stops.push(addAnchorName(target, anchorName));
      }
    }

    // The position manager updates both engines: on scroll, resize and `updatePosition()`, and it writes the
    // visibility attributes and dispatches the completion
    if (target && (javascript || measure)) {
      const isRtl = dir === 'rtl';
      const manager = createPositionManager({
        container,
        target,
        arrow: arrowEl,
        strategy,
        isRtl,
        options: resolved,
        placement: toPhysicalPlacement(resolved.align, position, isRtl),
        measure,
        setStyle: (element, property, value) =>
          element !== container
            ? arrowSnapshot![0]([property], () => writeStyle(element.style, property, value))
            : set(property, value, property === 'margin' ? MARGINS : [property]),
      });
      updateRef.current = manager.updatePosition;
      stops.push(manager.dispose);
    }

    return () => {
      stops.forEach(stop => stop());
      updateRef.current = undefined;
      container.removeEventListener(POSITIONING_END_EVENT, onEnd as EventListener);
      restoreStyles();
      restoreAttributes();
      arrowSnapshot?.[1]();
    };
    // `requestedValues` has a fixed length, so the dependencies are still the individual option values
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, containerEl, arrowEl, target, configure, dir, anchorName, ...requestedValues]);

  React.useImperativeHandle<PositioningImperativeRef, PositioningImperativeRef>(
    positioningRef,
    () => ({
      setTarget: setImperativeTarget,
      updatePosition: () => {
        updateRef.current?.();
      },
    }),
    [],
  );

  // Refs that are objects, as the refs of `usePositioning()` from `@fluentui/react-positioning`, whose `current` setter
  // promotes the element to state. Closed overlays don't promote their trigger until a container exists.
  const targetRef = useCallbackRef<HTMLElement>(null, node => {
    if (containerRef.current || node === null) {
      setTriggerEl(node);
    }
  });
  const containerRef = useCallbackRef<HTMLElement>(null, node => {
    setContainerEl(node);
    setTriggerEl(node ? targetRef.current : null);
  });
  const arrowRef = useCallbackRef<HTMLElement>(null, setArrowEl);

  return { targetRef, containerRef, arrowRef };
}
