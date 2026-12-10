'use client';

import * as React from 'react';
import { useCallbackRef, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import {
  POSITIONING_END_EVENT,
  POSITIONING_OPTION_KEYS as OPTION_KEYS,
  usePositioningConfiguration,
} from '@fluentui/react-positioning';
import type {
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
import { usePositioningEngine } from './PositioningEngineContext';
import type {
  PositioningEngineConfig,
  PositioningPluginContext,
  PositioningPluginInstance,
  PositioningSnapshotPlugin,
} from './PositioningEngineContext';
import {
  getPlacementString,
  getPositionArea,
  isBlockPosition,
  normalizeAlign,
  normalizeFloatingAlign,
  shorthandToPositionArea,
} from './utils/placement';

export type TargetElement = HTMLElement | PositioningVirtualElement;

/** The options of `usePositioning()` */
export type UsePositioningOptions = PositioningProps &
  PositioningOptions & {
    /**
     * The opt-in parts of the positioning, which override the ones of a `PositioningEngineProvider`: e.g. the JavaScript
     * fallback of `@fluentui/react-headless-components-preview/positioning-js`
     */
    engine?: PositioningEngineConfig;
  };

type PositioningEndEvent = Parameters<NonNullable<PositioningOptions['onPositioningEnd']>>[0];

/** The `position-try-fallbacks` used when no `fallbackPositions` are passed */
const DEFAULT_FLIP = 'flip-block, flip-inline, flip-block flip-inline';

/** The physical longhands of the margin, written by its shorthand */
const MARGINS = PHYSICAL_SIDES.map(side => `margin-${side}`);

/** The physical placement of the container, in the format of the `position` and `align` options */
const DATA_PLACEMENT = 'data-placement';

/**
 * The prefix of the anchor names of this copy of the module: its token keeps the names of separately bundled copies
 * (e.g. of two apps on one page) apart, each instance appends its count
 */
const ANCHOR_NAME_PREFIX = `--popover-anchor-${Math.random().toString(36).slice(2, 8)}-`;
let anchorCount = 0;

/**
 * Whether CSS can't anchor to the target: it can only anchor to an element, whose anchor name is in the tree scope
 * (document or shadow root) of the container
 */
const cannotAnchor = (target: PositioningTarget | null, container: HTMLElement): boolean =>
  !!target &&
  (!('nodeType' in target) ||
    (target.isConnected && container.isConnected && target.getRootNode() !== container.getRootNode()));

/**
 * Whether the options need JavaScript: CSS anchor positioning can't express them.
 */
export const needsJavaScript = (
  options: PositioningConfigurationFnOptions,
  target: PositioningTarget | null,
  arrow: HTMLElement | null,
  container: HTMLElement,
  padding = options.flipBoundaryPadding,
): boolean =>
  cannotAnchor(target, container) ||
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

/**
 * Records the inline declarations or (with `attributes`) the attributes that are written to an element, and removes
 * them when restored: the lightweight alternative of the `snapshot` plugin, which restores what the element had. A
 * declaration (its value and priority) or an attribute is only removed while it is still as it was last written, so
 * that changes since (e.g. by a consumer) are kept. A write records its property and, for a shorthand, the longhands
 * that follow it: the shorthand is only removed while all of its longhands are unchanged too, as removing it would
 * remove a longhand that changed.
 */
const track: PositioningSnapshotPlugin = (element, attributes) => {
  const { style } = element;
  const read = (name: string) =>
    attributes ? element.getAttribute(name) : `${style.getPropertyValue(name)}!${style.getPropertyPriority(name)}`;
  // The value of each written declaration or attribute after its last write
  const values = new Map<string, string | null>();
  const longhandsOf = new Map<string, string[]>();
  return [
    (names, write) => {
      const result = write();
      const [property, ...longhands] = names;
      if (longhands.length) {
        longhandsOf.set(property, longhands);
      }
      names.forEach(name => values.set(name, read(name)));
      return result;
    },
    () => {
      const unchanged = [...values.keys()].filter(name => read(name) === values.get(name));
      unchanged.forEach(name => {
        if (attributes) {
          element.removeAttribute(name);
        } else if (!longhandsOf.get(name)?.some(longhand => !unchanged.includes(longhand))) {
          style.removeProperty(name);
        }
      });
    },
  ];
};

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
 * Positions an element next to a target with CSS anchor positioning. The opt-in parts, of a `PositioningEngineProvider`
 * or the `engine` option, add the JavaScript fallback (when the browser doesn't support anchor positioning, or when an
 * option can't be expressed in CSS), the placement measurement and the precise restore of the styles: e.g.
 * `<PositioningEngineProvider {...createFullPositioningEngine()}>` of
 * `@fluentui/react-headless-components-preview/positioning-js`. Without a fallback, a container that CSS can't
 * position only gets its `data-placement`: e.g. next to a virtual element (a `target` or `setTarget()` without
 * `nodeType`, as of a context menu), which CSS can't anchor to, so it needs a `PositioningEngineProvider` with a
 * JavaScript fallback such as `createJsPositioningFallback()`.
 */
export function usePositioning(options: UsePositioningOptions): UsePositioningReturn {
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
  // The options object is new on every render, the container is positioned again when one of these changes
  const requestedValues = OPTION_KEYS.map(key => requestedOptions[key]);

  const { dir } = useFluent();

  const [triggerEl, setTriggerEl] = React.useState<HTMLElement | null>(null);
  const [containerEl, setContainerEl] = React.useState<HTMLElement | null>(null);
  const [arrowEl, setArrowEl] = React.useState<HTMLElement | null>(null);
  const [imperativeTarget, setImperativeTarget] = React.useState<PositioningTarget | null>(null);
  const target: PositioningTarget | null = imperativeTarget ?? customTarget ?? triggerEl;

  const configure = usePositioningConfiguration();
  const contextEngine = usePositioningEngine();
  const { fallback, measurePlacement, snapshot, forceFallback } = { ...contextEngine, ...options.engine };
  // Only written in layout effects, never rendered, so it doesn't need to match between the server and the client
  const [anchorName] = React.useState(() => ANCHOR_NAME_PREFIX + ++anchorCount);
  // Updates the position with the plugin that positions the container, a disposed plugin doesn't update anymore
  const updateRef = React.useRef<(() => void) | undefined>(undefined);
  // The latest callback, the listener of the container calls it
  const onPositioningEndRef = React.useRef(onPositioningEnd);
  // An update requested before the plugin exists (e.g. by a callback `positioningRef` or a synchronous
  // `onPositioningEnd` while the plugin starts) is applied once it exists. Reset on every commit, so that a request of a
  // previous commit or of a disabled state isn't applied later.
  const pendingUpdateRef = React.useRef(false);
  useIsomorphicLayoutEffect(() => {
    onPositioningEndRef.current = onPositioningEnd;
    pendingUpdateRef.current = false;
  });

  // Assigned before the layout effect that starts the plugins: a plugin can complete synchronously, and the callback of
  // the completion can update the position with a new `positioningRef`
  React.useImperativeHandle<PositioningImperativeRef, PositioningImperativeRef>(
    positioningRef,
    () => ({
      setTarget: setImperativeTarget,
      updatePosition: () => {
        if (updateRef.current) {
          updateRef.current();
        } else {
          pendingUpdateRef.current = true;
        }
      },
    }),
    [],
  );

  // The configuration can read the committed elements (e.g. their attributes), so it is applied after the commit
  useIsomorphicLayoutEffect(() => {
    const container = containerEl;
    const win = container?.ownerDocument.defaultView;
    if (!enabled || !container || !win) {
      pendingUpdateRef.current = false;
      return;
    }

    const configured = configure({
      container,
      arrow: arrowEl,
      options: Object.fromEntries(OPTION_KEYS.map((key, index) => [key, requestedValues[index]])),
    });
    // A configuration may return options without a position, all engines must then use the same default
    const resolved = { ...configured, position: configured.position ?? ABOVE };
    const { position, offset, coverTarget, matchTargetSize } = resolved;
    // Literal, as a configuration may leave it out: then it is `absolute`, as for `@fluentui/react-positioning`
    const strategy = resolved.strategy === 'fixed' ? 'fixed' : 'absolute';
    // As the JavaScript engine does, e.g. a configuration that changes only `above` with `start` to `before` centers it
    const align = normalizeFloatingAlign(position, resolved.align ?? CENTER);
    const supported = !!win.CSS?.supports?.('(anchor-name: --a) and (position-area: top)');
    const javascript =
      !!fallback && (!!forceFallback || !supported || needsJavaScript(resolved, target, arrowEl, container));
    // Without a fallback, CSS positions what it can express: an option that needs JavaScript is ignored
    const css = !javascript && supported && !cannotAnchor(target, container);
    // Whether a plugin positions the container or measures its placement
    const plugin = !!target && (javascript || (css && !!measurePlacement && 'nodeType' in target));
    // What is restored once the engine stops positioning: the styles of the container and the arrow, and its attributes,
    // recorded when they are written (by a plugin through `setStyle` and `setAttribute`, also while an update is still
    // measuring). The `snapshot` plugin restores what they were, otherwise what is still as written is removed. What is
    // never written (e.g. a visibility attribute that a consumer sets) isn't restored.
    const recorder = snapshot ?? track;
    const [recordStyles, restoreStyles] = recorder(container);
    const [recordAttributes, restoreAttributes] = recorder(container, true);
    const arrowRecorder = arrowEl && recorder(arrowEl);
    const stops: (() => void)[] = [];
    // An empty value removes the property. The snapshot restores the longhands, the removal the shorthand too while its
    // longhands are unchanged (not every implementation removes a shorthand with its longhands, e.g. jsdom).
    const set = (property: string, value: string, longhands = [property]) =>
      recordStyles(snapshot || longhands.includes(property) ? longhands : [property, ...longhands], () =>
        container.style.setProperty(property, value),
      );
    const setAttribute = (name: string, value: string | null) =>
      recordAttributes([name], () =>
        value === null ? container.removeAttribute(name) : container.setAttribute(name, value),
      );
    const setPlacement = (placement: string) => setAttribute(DATA_PLACEMENT, placement);

    setPlacement(getPlacementString(position, align));
    if (css || (javascript && target)) {
      // Reset by both engines, the user agent styles of `[popover]` and `<dialog>` set `inset: 0`. Written as longhands:
      // restoring the `inset` shorthand would also remove a side that a consumer changed since.
      PHYSICAL_SIDES.forEach(side => set(side, 'auto'));
    }

    // The function form of the offset positions in JavaScript
    const mainAxis = typeof offset === 'number' ? offset : (offset as OffsetObject | undefined)?.mainAxis || 0;
    const crossAxis = (offset as OffsetObject | undefined)?.crossAxis || 0;
    if (css) {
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
        stops.push(addAnchorName(target, anchorName));
      }
    }

    // Added before the plugin starts, which can complete synchronously (e.g. a custom fallback). A plugin writes
    // `data-placement` and the visibility attributes before it dispatches the completion that the callback reads.
    const onEnd = (event: PositioningEndEvent) => onPositioningEndRef.current?.(event);
    container.addEventListener(POSITIONING_END_EVENT, onEnd as EventListener);

    // The plugin updates the position or the placement: on scroll, resize and `updatePosition()`, and it writes the
    // visibility attributes, and dispatches the completion after updating `data-placement`
    let instance: PositioningPluginInstance | undefined;
    if (target && plugin) {
      const context: PositioningPluginContext = {
        container,
        target,
        arrow: arrowEl,
        options: resolved,
        strategy,
        isRtl: dir === 'rtl',
        setStyle: (element, property, value) =>
          element !== container
            ? arrowRecorder?.[0]([property], () => element.style.setProperty(property, value))
            : set(property, value, property === 'margin' ? MARGINS : [property]),
        setPlacement,
        setAttribute,
      };
      if (javascript) {
        instance = fallback!(context);
      } else if (measurePlacement && 'nodeType' in target) {
        instance = measurePlacement({ ...context, target, mainAxis, crossAxis });
      }
    }
    // `updateRef` is unset while the plugin starts, so an update requested meanwhile is pending
    const pendingUpdate = pendingUpdateRef.current;
    pendingUpdateRef.current = false;
    if (instance) {
      const pluginInstance = instance;
      updateRef.current = () => pluginInstance.updatePosition();
      stops.push(() => pluginInstance.dispose());
      if (pendingUpdate) {
        pluginInstance.updatePosition();
      }
    } else {
      updateRef.current = undefined;
    }

    return () => {
      stops.forEach(stop => stop());
      updateRef.current = undefined;
      pendingUpdateRef.current = false;
      container.removeEventListener(POSITIONING_END_EVENT, onEnd as EventListener);
      restoreStyles();
      restoreAttributes();
      arrowRecorder?.[1]();
    };
    // `requestedValues` has a fixed length, so the dependencies are still the individual option values
    /* eslint-disable react-hooks/exhaustive-deps */
  }, [
    enabled,
    containerEl,
    arrowEl,
    target,
    configure,
    dir,
    anchorName,
    fallback,
    measurePlacement,
    snapshot,
    forceFallback,
    ...requestedValues,
  ]);
  /* eslint-enable react-hooks/exhaustive-deps */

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

const CSS_ONLY_ENGINE: PositioningEngineConfig = {
  fallback: undefined,
  measurePlacement: undefined,
  snapshot: undefined,
  forceFallback: false,
};

/**
 * Positions an element next to a target with CSS anchor positioning only, ignoring the plugins of a
 * `PositioningEngineProvider`.
 */
export function useCssPositioning(options: PositioningProps & PositioningOptions): UsePositioningReturn {
  return usePositioning({ ...options, engine: CSS_ONLY_ENGINE });
}
