'use client';

import * as React from 'react';
import { useEventCallback, useId, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import {
  claimPositioningContainer,
  usePositioning as useFloatingPositioning,
  usePositioningConfiguration,
} from '@fluentui/react-positioning';
import type {
  PositioningConfigurationFn,
  PositioningConfigurationFnOptions,
  PositioningImperativeRef,
  PositioningShorthandValue,
  PositioningVirtualElement,
} from '@fluentui/react-positioning';
import type { PositioningReturn, PositioningTarget, UsePositioningOptions } from './types';
import { ABOVE, BEFORE, BELOW, CENTER, END, START } from './constants';
import { fromFloatingPlacement, getPlacementString, normalizeAlign, normalizeFloatingAlign } from './utils/placement';
import {
  getPositionArea,
  restoreAttribute,
  restoreStyles,
  shorthandToPositionArea,
  writeAttribute,
  writeStyles,
} from './utils';
import { usePlacementObserver } from './usePlacementObserver';

export type TargetElement = HTMLElement | PositioningVirtualElement;

type PositioningEndEvent = Parameters<NonNullable<UsePositioningOptions['onPositioningEnd']>>[0];

/** The updates of the hooks that position each container, to reposition the others when one releases it */
const updatesByContainer = new WeakMap<HTMLElement, Set<() => void>>();

const EMPTY_FALLBACK_POSITIONS: PositioningShorthandValue[] = [];

/** The `position-try-fallbacks` used when no `fallbackPositions` are passed */
const DEFAULT_FLIP = 'flip-block, flip-inline, flip-block flip-inline';

/** Written for CSS anchor positioning, removed when `@fluentui/react-positioning` positions the container */
const ANCHOR_STYLES = [
  'position-anchor',
  'position-area',
  'position-try-fallbacks',
  'place-self',
  'align-self',
  'justify-self',
  'margin-block-start',
  'margin-block-end',
  'margin-inline-start',
  'margin-inline-end',
];

/** Written for CSS anchor positioning, restored when it stops positioning the container */
const CSS_STYLES = [
  'position',
  'inset',
  'top',
  'right',
  'bottom',
  'left',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  ...ANCHOR_STYLES,
];

/** The options that `@fluentui/react-positioning` passes to the positioning configuration */
const OPTION_KEYS = [
  'align',
  'arrowPadding',
  'autoSize',
  'coverTarget',
  'disableUpdateOnResize',
  'fallbackPositions',
  'flipBoundary',
  'flipBoundaryPadding',
  'matchTargetSize',
  'offset',
  'overflowBoundary',
  'overflowBoundaryPadding',
  'pinned',
  'position',
  'shiftToCoverTarget',
  'strategy',
  'useTransform',
] as const;

/** The delegated hook receives options that are resolved already, it must not apply the configuration again */
const RESOLVED_CONFIGURATION: PositioningConfigurationFn = ({ options }) => options;

/**
 * The positioning configuration applied to the committed elements, and the engine that it selects. Both engines only
 * position the elements of the resolution, never elements that were committed since.
 */
type Resolution = {
  container: HTMLElement;
  target: PositioningTarget | null;
  arrow: HTMLElement | null;
  options: PositioningConfigurationFnOptions;
  javascript: boolean;
};

type AnyFunction = (...args: unknown[]) => unknown;

const RECT_KEYS = ['x', 'y', 'width', 'height'] as const;

/** Boundaries can be rectangles of any kind (e.g. `DOMRect`, whose values are getters), only these values are read */
const isRect = (value: object): value is Record<(typeof RECT_KEYS)[number], number> =>
  RECT_KEYS.every(key => typeof (value as Record<string, unknown>)[key] === 'number');

/**
 * Options are often literals that are new on every render: e.g. `fallbackPositions` arrays, `offset` and padding
 * objects, boundary rectangles and arrays of elements. Elements (and functions) are compared by identity.
 */
const isSameValue = (a: unknown, b: unknown, depth = 0): boolean => {
  if (Object.is(a, b)) {
    return true;
  }
  if (depth > 2 || !a || !b || typeof a !== 'object' || typeof b !== 'object' || 'nodeType' in a || 'nodeType' in b) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => isSameValue(item, b[index], depth + 1))
    );
  }
  if (isRect(a) || isRect(b)) {
    return isRect(a) && isRect(b) && RECT_KEYS.every(key => a[key] === b[key]);
  }
  const keys = Object.keys(a);
  return (
    Object.getPrototypeOf(a) === Object.getPrototypeOf(b) &&
    keys.length === Object.keys(b).length &&
    keys.every(
      key =>
        Object.prototype.hasOwnProperty.call(b, key) &&
        isSameValue((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], depth + 1),
    )
  );
};

const isSameOptions = (a: PositioningConfigurationFnOptions, b: PositioningConfigurationFnOptions): boolean => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every(key =>
    isSameValue(a[key as keyof PositioningConfigurationFnOptions], b[key as keyof PositioningConfigurationFnOptions]),
  );
};

const isSameResolution = (a: Resolution | null, b: Resolution | null): boolean =>
  a === b ||
  (!!a &&
    !!b &&
    a.container === b.container &&
    a.target === b.target &&
    a.arrow === b.arrow &&
    a.javascript === b.javascript &&
    isSameOptions(a.options, b.options));

/**
 * A dashed ident from an ID. Every character that can't be in an ident unescaped, and `_` (the escape character), is
 * replaced with `_<code unit in hex>_`, so that distinct IDs (e.g. of the prefixes of `IdPrefixProvider`) stay distinct.
 */
const toDashedIdent = (id: string): string =>
  `--${id.replace(/[^A-Za-z0-9-]/g, char => `_${char.charCodeAt(0).toString(16)}_`)}`;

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
    ? Object.values(options.flipBoundaryPadding).some(padding => !!padding)
    : !!options.flipBoundaryPadding) ||
  !!(options.flipBoundary || options.overflowBoundary || options.overflowBoundaryPadding);

/**
 * Positions an element next to a target with CSS anchor positioning. Falls back to `usePositioning()` from
 * `@fluentui/react-positioning` when the browser doesn't support anchor positioning, or when an option can't be
 * expressed with CSS: `autoSize`, `shiftToCoverTarget`, `unstable_disableTether`, function offsets, boundaries, nonzero
 * `flipBoundaryPadding`, arrows, virtual element targets and targets in another tree (e.g. shadow root) than the
 * container.
 * Both paths dispatch `fui-positioningend` on the container and deliver `onPositioningEnd` through its listener.
 * CSS option updates schedule completion after the new styles have been applied.
 * Engine handoffs, disabling and unmounting restore the inline styles and attributes that each engine wrote, unless
 * they were changed since (a change to the value that was written can't be detected). While another hook positions
 * the same container, the styles and attributes that it wrote last are kept instead.
 * A `PositioningConfigurationProvider` is applied once per change of the options or the elements, after they are
 * committed, with the options in the format of `@fluentui/react-positioning`. Its result selects the engine and is what
 * the selected engine positions with: e.g. a configured `autoSize` positions in JavaScript. Neither engine positions
 * the container before the configuration is applied to it.
 */
export function usePositioning(options: UsePositioningOptions): PositioningReturn {
  const { target: customTarget = null, positioningRef, onPositioningEnd, enabled = true } = options;

  // The options in the format of `@fluentui/react-positioning`: the defaults are different, and it centers `before` and
  // `after` with `top` and `bottom`. The strategy stays literal, the delegated hook resolves any strategy to `fixed`.
  const requestedPosition = options.position ?? ABOVE;
  const requestedAlign = normalizeAlign(options.align ?? CENTER);
  const requestedStrategy = options.strategy ?? 'fixed';
  const requestedOptions: PositioningConfigurationFnOptions = {
    ...options,
    align:
      requestedPosition === ABOVE || requestedPosition === BELOW || requestedAlign === CENTER
        ? requestedAlign
        : requestedAlign === START
        ? ('top' as const)
        : ('bottom' as const),
    position: requestedPosition,
    strategy: requestedStrategy,
  };
  // The options object is new on every render, the configuration is applied again when one of these changes
  const requestedValues = OPTION_KEYS.map(key => requestedOptions[key]);

  const { targetDocument } = useFluent();
  // The result doesn't change during the lifetime of the component
  const [supportsAnchors] = React.useState(
    () => !!targetDocument?.defaultView?.CSS?.supports?.('(anchor-name: --a) and (position-area: top)'),
  );

  const [triggerEl, setTriggerEl] = React.useState<HTMLElement | null>(null);
  const [containerEl, setContainerEl] = React.useState<HTMLElement | null>(null);
  const [arrowEl, setArrowEl] = React.useState<HTMLElement | null>(null);
  const [imperativeTarget, setImperativeTarget] = React.useState<PositioningTarget | null>(null);
  const overrideTarget = imperativeTarget ?? customTarget;
  const effectiveTarget: PositioningTarget | null = overrideTarget ?? triggerEl;

  const configure = usePositioningConfiguration();
  const [resolution, setResolution] = React.useState<Resolution | null>(null);
  const configuredRef = React.useRef<{ inputs: unknown[]; options: PositioningConfigurationFnOptions } | null>(null);
  // Function options (e.g. `offset`) are new on every render. The resolution holds stable delegates to the latest ones,
  // so that it only changes (and renders again) when the other options do.
  const delegatesRef = React.useRef(new Map<string, AnyFunction>());
  // The configuration can read the committed elements (e.g. their attributes), so it is applied after the commit. The
  // update renders again before the browser paints.
  useIsomorphicLayoutEffect(() => {
    let next: Resolution | null = null;
    if (containerEl && enabled) {
      const inputs = [configure, containerEl, arrowEl, ...requestedValues];
      const configured = configuredRef.current;
      // A change of the target only selects the engine again
      let resolvedOptions: PositioningConfigurationFnOptions;
      if (configured && inputs.every((input, index) => Object.is(input, configured.inputs[index]))) {
        resolvedOptions = configured.options;
      } else {
        const result = configure({
          container: containerEl,
          arrow: arrowEl,
          options: Object.fromEntries(OPTION_KEYS.map((key, index) => [key, requestedValues[index]])),
        });
        // A configuration may return options without a position, both engines must then use the same default
        resolvedOptions = { ...result, position: result.position ?? ABOVE };
      }
      configuredRef.current = { inputs, options: resolvedOptions };
      const delegates = delegatesRef.current;
      const stableOptions = Object.fromEntries(
        Object.entries(resolvedOptions).map(([key, value]) => {
          if (typeof value !== 'function') {
            return [key, value];
          }
          if (!delegates.has(key)) {
            delegates.set(key, (...args: unknown[]) =>
              (configuredRef.current?.options[key as keyof PositioningConfigurationFnOptions] as AnyFunction)(...args),
            );
          }
          return [key, delegates.get(key)];
        }),
      ) as PositioningConfigurationFnOptions;
      next = {
        container: containerEl,
        target: effectiveTarget,
        arrow: arrowEl,
        options: stableOptions,
        javascript: !supportsAnchors || needsJavaScript(resolvedOptions, effectiveTarget, arrowEl, containerEl),
      };
    } else if (configuredRef.current) {
      // Applied again when it is enabled, the delegates keep calling the latest functions until then
      configuredRef.current.inputs = [];
    }
    setResolution(previous => {
      if (isSameResolution(previous, next)) {
        return previous;
      }
      // Equal options keep their identity (e.g. when only the target changes), so the delegated hook keeps its manager
      return previous && next && isSameOptions(previous.options, next.options)
        ? { ...next, options: previous.options }
        : next;
    });
    // `requestedValues` has a fixed length, so the dependencies are still the individual option values
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configure, containerEl, arrowEl, enabled, effectiveTarget, supportsAnchors, ...requestedValues]);

  // Nothing is positioned until the configuration is applied to the current container
  const active = enabled && containerEl && resolution?.container === containerEl ? resolution : null;
  const jsMode = !!active?.javascript;
  const cssMode = !!active && !active.javascript;
  const resolvedOptions = active?.options ?? requestedOptions;

  const {
    pinned,
    align: alignInput = CENTER,
    position = ABOVE,
    fallbackPositions = EMPTY_FALLBACK_POSITIONS,
    offset,
    coverTarget = false,
    matchTargetSize,
  } = resolvedOptions;
  // Literal, as a configuration may leave it out: then it is `absolute`, as for `@fluentui/react-positioning`
  const strategy = resolvedOptions.strategy === 'fixed' ? 'fixed' : 'absolute';
  // As the JavaScript engine does, e.g. a configuration that changes only `above` with `start` to `before` centers it
  const align = normalizeFloatingAlign(position, alignInput);

  // The function form can't be expressed with CSS, `@fluentui/react-positioning` handles it
  const mainAxis = typeof offset === 'number' ? offset : (typeof offset === 'object' && offset?.mainAxis) || 0;
  const crossAxis = (typeof offset === 'object' && offset?.crossAxis) || 0;
  const blockPosition = position === ABOVE || position === BELOW;

  // The element that CSS anchors to, there is none when the container is positioned in JavaScript
  const anchorTarget = active?.target;
  const anchorEl = cssMode && anchorTarget && 'nodeType' in anchorTarget ? anchorTarget : null;

  // `IdPrefixProvider` keeps separately bundled copies from sharing names
  const anchorName = toDashedIdent(useId('popover-anchor-'));
  const positionArea = getPositionArea(position, align);
  const placement = getPlacementString(position, align);
  const fallbackAreas = React.useMemo(
    () => (fallbackPositions.length > 0 ? fallbackPositions.map(shorthandToPositionArea).join(', ') : DEFAULT_FLIP),
    [fallbackPositions],
  );

  // Other hooks may position the same container: releasing this hook's styles and attributes keeps theirs
  const [{ widthOwner, styleOwner, attributeOwner, claimant }] = React.useState(() => ({
    widthOwner: {},
    styleOwner: {},
    attributeOwner: {},
    claimant: {},
  }));

  // These effects precede the delegated hook: release CSS's width before JS measures it, and release what the position
  // manager wrote on handoff, disable and unmount.
  useIsomorphicLayoutEffect(() => {
    if (!containerEl || !cssMode || matchTargetSize !== 'width') {
      return;
    }
    writeStyles(containerEl, ['width'], widthOwner, () => containerEl.style.setProperty('width', 'anchor-size(width)'));
    return () => restoreStyles(containerEl, widthOwner);
  }, [containerEl, cssMode, matchTargetSize, widthOwner]);

  useIsomorphicLayoutEffect(() => {
    if (containerEl && jsMode) {
      // The manager is disposed in the same commit, the release of the claim also stops its in-flight updates from
      // writing. What other hooks or position managers of the container write is kept.
      return claimPositioningContainer(containerEl, claimant);
    }
  }, [claimant, containerEl, jsMode]);

  const floatingPositioningRef = React.useRef<PositioningImperativeRef>(null);
  const onFloatingPositioningEnd = useEventCallback((event: PositioningEndEvent) => {
    const win = containerEl?.ownerDocument.defaultView;
    if (jsMode && containerEl && win) {
      // The geometry doesn't reflect offsets, the resolved placement of the engine does
      const rtl = win.getComputedStyle(containerEl).direction === 'rtl';
      writeAttribute(containerEl, 'data-placement', fromFloatingPlacement(event.detail.placement, rtl), attributeOwner);
    }
    onPositioningEnd?.(event);
  });
  const { containerRef: floatingContainerRef, arrowRef: floatingArrowRef } = useFloatingPositioning(
    {
      ...resolvedOptions,
      // It positions with `fixed` for any strategy, and with `absolute` without one
      strategy: strategy === 'fixed' ? strategy : undefined,
      target: active?.javascript ? active.target : null,
      positioningRef: floatingPositioningRef,
      // Only once the configuration is applied to the container, so that it doesn't write for options that it changes
      enabled: jsMode,
      onPositioningEnd: onFloatingPositioningEnd,
    },
    RESOLVED_CONFIGURATION,
    claimant,
  );

  // The delegated hook positions as soon as it gets its elements. It only gets the elements that the configuration is
  // applied to: with the options of replaced elements it would write styles that nothing releases, or overwrite the
  // styles that a consumer changed in the same commit.
  const delegatedContainer = active ? containerEl : null;
  const delegatedArrow = active ? active.arrow : null;
  useIsomorphicLayoutEffect(() => {
    floatingArrowRef.current = delegatedArrow;
    floatingContainerRef.current = delegatedContainer;
    return () => {
      floatingContainerRef.current = null;
      floatingArrowRef.current = null;
    };
  }, [delegatedArrow, delegatedContainer, floatingArrowRef, floatingContainerRef]);

  // The delegates keep the position manager when a function option changes, it has to compute the position again
  const functionOptionsRef = React.useRef<unknown[]>([]);
  useIsomorphicLayoutEffect(() => {
    const configuredOptions = configuredRef.current?.options;
    const functionOptions = configuredOptions
      ? [...delegatesRef.current.keys()].map(key => configuredOptions[key as keyof PositioningConfigurationFnOptions])
      : [];
    const changed =
      functionOptions.length !== functionOptionsRef.current.length ||
      functionOptions.some((value, index) => !Object.is(value, functionOptionsRef.current[index]));
    functionOptionsRef.current = functionOptions;
    if (changed && jsMode) {
      floatingPositioningRef.current?.updatePosition();
    }
  });

  const requestPlacementUpdate = usePlacementObserver(
    anchorEl && containerEl,
    anchorEl,
    {
      ...resolvedOptions,
      position,
      align,
      strategy,
    },
    attributeOwner,
  );

  React.useImperativeHandle<PositioningImperativeRef, PositioningImperativeRef>(
    positioningRef,
    () => ({
      setTarget: setImperativeTarget,
      updatePosition: () => (jsMode ? floatingPositioningRef.current?.updatePosition() : requestPlacementUpdate()),
    }),
    [jsMode, requestPlacementUpdate],
  );

  // Releasing the container restores what another hook that positions it wrote last, which may be the position of a
  // previous update (e.g. for another target, or measured while this hook positioned the container): it updates once
  // this hook's position manager is disposed in the same commit.
  const updateSurvivor = useEventCallback(() =>
    jsMode ? floatingPositioningRef.current?.updatePosition() : requestPlacementUpdate(),
  );
  const positioned = !!containerEl && (cssMode || jsMode);
  useIsomorphicLayoutEffect(() => {
    if (!containerEl || !positioned) {
      return;
    }
    let updates = updatesByContainer.get(containerEl);
    if (!updates) {
      updates = new Set();
      updatesByContainer.set(containerEl, updates);
    }
    const survivors = updates;
    survivors.add(updateSurvivor);
    return () => {
      survivors.delete(updateSurvivor);
      const remaining = [...survivors];
      Promise.resolve().then(() => remaining.forEach(update => survivors.has(update) && update()));
    };
  }, [containerEl, positioned, cssMode, updateSurvivor]);

  useIsomorphicLayoutEffect(() => {
    if (!anchorEl) {
      return;
    }

    // `anchor-name` is a comma-separated list. Append this instance's name
    // instead of overwriting so that multiple positioned popovers can share a
    // single trigger (e.g. a Tooltip on hover and a Menu on click attached to
    // the same button) without clobbering each other's anchor. On cleanup we
    // remove only our own name, preserving any others still in use.
    const previous = anchorEl.style.getPropertyValue('anchor-name');
    anchorEl.style.setProperty('anchor-name', previous ? `${previous}, ${anchorName}` : anchorName);

    return () => {
      const remaining = anchorEl.style
        .getPropertyValue('anchor-name')
        .split(',')
        .map(name => name.trim())
        .filter(name => name && name !== anchorName)
        .join(', ');
      if (remaining) {
        anchorEl.style.setProperty('anchor-name', remaining);
      } else {
        anchorEl.style.removeProperty('anchor-name');
      }
    };
  }, [anchorEl, anchorName]);

  useIsomorphicLayoutEffect(() => {
    const node = containerEl;

    if (!node || (!cssMode && !jsMode)) {
      return;
    }

    // Disabling, the other engine and unmounting release the container: restore what this effect wrote
    const set = (property: string, value: string | null) =>
      value === null ? node.style.removeProperty(property) : node.style.setProperty(property, value);
    const setAxisMargin = (axis: 'block' | 'inline', px: number) => {
      if (px) {
        set(`margin-${axis}-start`, `${px}px`);
        set(`margin-${axis}-end`, `${px}px`);
      }
    };

    writeAttribute(node, 'data-placement', placement, attributeOwner);

    writeStyles(node, jsMode ? ANCHOR_STYLES : CSS_STYLES, styleOwner, () => {
      if (jsMode) {
        // Positioned by `@fluentui/react-positioning`, it writes the position and the offsets
        ANCHOR_STYLES.forEach(property => set(property, null));
      } else {
        Object.assign(node.style, { position: strategy, inset: 'auto', margin: '0' });
        setAxisMargin(blockPosition ? 'block' : 'inline', mainAxis);
        setAxisMargin(blockPosition ? 'inline' : 'block', crossAxis);
        set('position-anchor', anchorName);

        if (coverTarget) {
          set('position-area', 'center');
          set('align-self', blockPosition ? (position === ABOVE ? END : START) : align);
          set('justify-self', blockPosition ? align : position === BEFORE ? END : START);
          set('position-try-fallbacks', null);
        } else {
          set('position-area', positionArea);

          /*
           * Workaround for https://crbug.com/438334710: Chromium (<=130-ish) doesn't
           * apply the implicit `anchor-center` self-alignment that the spec defines
           * for single-keyword `position-area` values (`block-start`, `block-end`,
           * `inline-start`, `inline-end`) or `span-all`.
           */
          if (align === CENTER) {
            set('place-self', 'anchor-center');
          } else {
            set('place-self', null);
            set('align-self', null);
            set('justify-self', null);
          }

          set('position-try-fallbacks', pinned ? null : fallbackAreas);
        }
      }
    });

    return () => {
      restoreStyles(node, styleOwner);
      restoreAttribute(node, 'data-placement', attributeOwner);
    };
  }, [
    containerEl,
    cssMode,
    jsMode,
    anchorName,
    positionArea,
    placement,
    fallbackAreas,
    pinned,
    position,
    align,
    mainAxis,
    crossAxis,
    coverTarget,
    blockPosition,
    strategy,
    matchTargetSize,
    styleOwner,
    attributeOwner,
  ]);

  // Closed overlays don't promote their trigger to state until a container exists.
  const triggerNodeRef = React.useRef<HTMLElement | null>(null);
  const containerNodeRef = React.useRef<HTMLElement | null>(null);
  const targetRef = React.useCallback(
    (node: HTMLElement | null) => {
      triggerNodeRef.current = node;
      if (containerNodeRef.current || node === null) {
        setTriggerEl(node);
      }
    },
    [setTriggerEl],
  );
  const containerRef = React.useCallback(
    (node: HTMLElement | null) => {
      containerNodeRef.current = node;
      setContainerEl(node);
      setTriggerEl(node ? triggerNodeRef.current : null);
    },
    [setContainerEl, setTriggerEl],
  );
  const arrowRef = React.useCallback((node: HTMLElement | null) => setArrowEl(node), [setArrowEl]);

  return { targetRef, containerRef, arrowRef };
}
