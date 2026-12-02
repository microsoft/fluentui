'use client';

import * as React from 'react';
import { useCallbackRef, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import {
  createPositionManager,
  getAutoSizeDimensions,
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
  PositioningConfigurationFnOptions,
  PositioningImperativeRef,
  PositioningOptions,
  PositioningProps,
  PositioningVirtualElement,
  UsePositioningReturn,
} from '@fluentui/react-positioning';
import type { PositioningTarget } from './types';
import { ABOVE, BEFORE, BELOW, CENTER, END, START } from './constants';
import { fromFloatingPlacement, normalizeAlign, normalizeFloatingAlign } from './utils/placement';
import {
  createPlacementMeasure,
  getPlacementString,
  getPositionArea,
  shorthandToPositionArea,
  snapshot,
} from './utils';

export type TargetElement = HTMLElement | PositioningVirtualElement;

type PositioningEndEvent = Parameters<NonNullable<PositioningOptions['onPositioningEnd']>>[0];

/** The `position-try-fallbacks` used when no `fallbackPositions` are passed */
const DEFAULT_FLIP = 'flip-block, flip-inline, flip-block flip-inline';

// Space-separated lists keep the minified output compact
const MARGINS = 'margin-top margin-right margin-bottom margin-left';
/**
 * Reset by both engines, the user agent styles of `[popover]` and `<dialog>` set `inset: 0`. Written as longhands:
 * restoring the `inset` shorthand would also remove a side that a consumer changed since.
 */
const INSETS = 'top right bottom left';

/** The longhands that CSS anchor positioning writes, restored when it stops positioning the container */
const CSS_STYLES = (
  `position ${INSETS} ${MARGINS} margin-block-start margin-block-end margin-inline-start ` +
  'margin-inline-end position-anchor position-area position-try-fallbacks align-self justify-self'
).split(' ');

/**
 * The longhands that `@fluentui/react-positioning` writes with the options, restored when it stops positioning the
 * container: once when its position manager is created (and the insets of this hook), with each update, and the sizing
 * that each update clears before it measures. Only these: a consumer may change the others (e.g. its height without
 * `autoSize`) while it positions.
 */
const getJavaScriptStyles = ({ autoSize, matchTargetSize, useTransform }: PositioningConfigurationFnOptions) => {
  const dimensions = getAutoSizeDimensions(autoSize);
  const transform = useTransform !== false;
  return [
    `right bottom ${MARGINS}${transform ? ' left top' : ''}`,
    `position ${transform ? 'transform' : 'left top'}` +
      dimensions.map(dimension => ` overflow-${dimension === 'width' ? 'x' : 'y'}`).join('') +
      (matchTargetSize ? ' --fui-match-target-size' + (dimensions.includes('width') ? '' : ' width') : ''),
    (dimensions.length ? 'box-sizing' : '') + dimensions.map(dimension => ` ${dimension} max-${dimension}`).join(''),
  ].map(list => list.split(' ').filter(Boolean));
};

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
): boolean =>
  // CSS can only anchor to an element, whose anchor name is in the tree scope (document or shadow root) of the container
  (!!target &&
    (!('nodeType' in target) ||
      (target.isConnected && container.isConnected && target.getRootNode() !== container.getRootNode()))) ||
  // The arrow points to the center of the target
  !!arrow ||
  !!options.autoSize ||
  !!options.shiftToCoverTarget ||
  !!options.unstable_disableTether ||
  typeof options.offset === 'function' ||
  (typeof options.flipBoundaryPadding === 'object'
    ? Object.values(options.flipBoundaryPadding).some(Boolean)
    : !!options.flipBoundaryPadding) ||
  !!(options.flipBoundary || options.overflowBoundary || options.overflowBoundaryPadding);

/**
 * Appends a name to the `anchor-name` list of the target, so that several positioned containers can share a target
 * (e.g. a Tooltip on hover and a Menu on click attached to the same button). Returns a function that removes only this
 * name, keeping the others that are still in use.
 */
const addAnchorName = (target: HTMLElement, name: string) => {
  const { style } = target;
  const previous = style.getPropertyValue('anchor-name');
  style.setProperty('anchor-name', previous ? `${previous}, ${name}` : name);

  return () => {
    const remaining = style
      .getPropertyValue('anchor-name')
      .split(/\s*,\s*/)
      .filter(value => value && value !== name)
      .join(', ');
    if (remaining) {
      style.setProperty('anchor-name', remaining);
    } else {
      style.removeProperty('anchor-name');
    }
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
 * inline styles and attributes that the engine writes to what the container had before, unless they were changed since
 * the engine completed its writes (e.g. by a consumer `style` that changes in the same commit).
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
      requestedPosition === ABOVE || requestedPosition === BELOW || requestedAlign === CENTER
        ? requestedAlign
        : requestedAlign === START
        ? ('top' as const)
        : ('bottom' as const),
    position: requestedPosition,
    strategy: options.strategy ?? 'fixed',
  };
  // The options object is new on every render, the container is positioned again when one of these changes
  const requestedValues = OPTION_KEYS.map(key => requestedOptions[key]);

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
    // What is restored once the engine stops positioning, unless it was changed since it was recorded: the styles that
    // are written once (of CSS anchor positioning, or when the JavaScript engine starts), recorded after they are
    // written, and the attributes, recorded after each update too. The JavaScript engine only writes with a target.
    const [writtenOnce, writtenByUpdates, clearedByUpdates] = getJavaScriptStyles(resolved);
    const styles = snapshot(
      container,
      !javascript ? (matchTargetSize === 'width' ? [...CSS_STYLES, 'width'] : CSS_STYLES) : target ? writtenOnce : [],
      [],
    );
    const attributes = snapshot(container, [], ATTRIBUTES);
    // The styles that the JavaScript engine writes with each update, of the container and of the arrow, recorded when
    // an update completes: until then everything is restored (e.g. the strategy of the first update). What an update
    // clears before it measures is restored too.
    const updates =
      javascript && target
        ? [snapshot(container, writtenByUpdates, []), snapshot(container, clearedByUpdates, [], true)].concat(
            arrowEl ? [snapshot(arrowEl, ['left', 'top'], [])] : [],
          )
        : [];
    const snapshots = [styles, attributes, ...updates];
    const stops: (() => void)[] = [];
    const set = (property: string, value: string | null) =>
      value === null ? container.style.removeProperty(property) : container.style.setProperty(property, value);

    const onEnd = (event: Event) => {
      const positioningEnd = event as PositioningEndEvent;
      const rtl = win.getComputedStyle(container).direction === 'rtl';
      container.setAttribute(DATA_PLACEMENT, fromFloatingPlacement(positioningEnd.detail.placement, rtl));
      [attributes, ...updates].forEach(([record]) => record());
      onPositioningEndRef.current?.(positioningEnd);
    };
    container.addEventListener(POSITIONING_END_EVENT, onEnd);
    container.setAttribute(DATA_PLACEMENT, getPlacementString(position, align));
    if (!javascript || target) {
      INSETS.split(' ').forEach(side => set(side, 'auto'));
    }

    // Measures what CSS positions instead of positioning it in JavaScript
    let measure: (() => ComputePositionResult | null) | undefined;
    if (!javascript) {
      // The function form of the offset positions in JavaScript
      const mainAxis = typeof offset === 'number' ? offset : (typeof offset === 'object' && offset?.mainAxis) || 0;
      const crossAxis = (typeof offset === 'object' && offset?.crossAxis) || 0;
      const blockPosition = position === ABOVE || position === BELOW;
      const setAxisMargin = (axis: 'block' | 'inline', px: number) => {
        if (px) {
          set(`margin-${axis}-start`, `${px}px`);
          set(`margin-${axis}-end`, `${px}px`);
        }
      };

      set('position', strategy);
      set('margin', '0');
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
        set('position-try-fallbacks', null);
      } else {
        set('position-area', getPositionArea(position, align));
        // Workaround for https://crbug.com/438334710: Chromium (<=130-ish) doesn't apply the implicit `anchor-center`
        // self-alignment that the spec defines for single-keyword `position-area` values or `span-all`.
        set('place-self', align === CENTER ? 'anchor-center' : null);
        set(
          'position-try-fallbacks',
          resolved.pinned
            ? null
            : resolved.fallbackPositions?.length
            ? resolved.fallbackPositions.map(shorthandToPositionArea).join(', ')
            : DEFAULT_FLIP,
        );
      }

      if (target && 'nodeType' in target) {
        measure = createPlacementMeasure(container, target, {
          position,
          align: resolved.align,
          coverTarget,
          crossAxis,
          strategy,
        });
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
      });
      updateRef.current = manager.updatePosition;
      stops.push(manager.dispose);
    }
    styles[0]();
    attributes[0]();

    return () => {
      stops.forEach(stop => stop());
      updateRef.current = undefined;
      container.removeEventListener(POSITIONING_END_EVENT, onEnd);
      snapshots.forEach(([, restore]) => restore());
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
