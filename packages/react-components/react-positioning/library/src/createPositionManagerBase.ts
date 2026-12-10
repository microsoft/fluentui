import { isHTMLElement } from '@fluentui/react-utilities';
import type {
  OnPositioningEndEventDetail,
  PositionManager,
  PositioningOptions,
  PositioningPlacement,
  Strategy,
  TargetElement,
} from './types';
import type { ComputePositionFn, ComputePositionResult } from './utils/features/types';
import { getWindow, px, setInlineStyle } from './utils/geometry/domHelpers';
import { debounce } from './utils/debounce';
import { listScrollParents } from './utils/listScrollParents';
import {
  DATA_POSITIONING_ESCAPED,
  DATA_POSITIONING_HIDDEN,
  DATA_POSITIONING_INTERSECTING,
  DATA_POSITIONING_PLACEMENT,
  POSITIONING_END_EVENT,
} from './constants';
import { createResizeObserver } from './utils/createResizeObserver';

/** @internal */
export interface PositionManagerBaseOptions {
  /**
   * The positioned element
   */
  container: HTMLElement;
  /**
   * Element that the container will be anchored to
   */
  target: TargetElement;
  /**
   * Arrow that points from the container to the target
   */
  arrow: HTMLElement | null;
  /**
   * The value of the css `position` property
   * @default absolute
   */
  strategy: Strategy;
  /** Positioning options resolved by the configuration context */
  options?: PositioningOptions;
  isRtl?: boolean;
  /**
   * [Floating UI placement](https://floating-ui.com/docs/computePosition#placement)
   */
  placement?: PositioningPlacement;
  /** Measures a container that is positioned otherwise (e.g. by CSS) instead of positioning it, `null` skips the update */
  measure?: () => ComputePositionResult | null;
  /**
   * Computes the position of the container (e.g. `createComputePosition()` with the needed features), unless it is
   * measured. Without `compute` and `measure` the container isn't positioned.
   */
  compute?: ComputePositionFn;
  /**
   * Writes an inline style of the container (also the styles that it starts with, e.g. the `margin` shorthand) or the
   * arrow (e.g. to record what it writes)
   */
  setStyle?: (element: HTMLElement, property: string, value: string) => void;
  /**
   * Writes an attribute of the container, `null` removes it: the placement and the visibility attributes, before the
   * completion is dispatched (e.g. to record what it writes)
   */
  setAttribute?: (element: HTMLElement, name: string, value: string | null) => void;
}

/**
 * Creates a position manager that positions the container with the passed `compute` function, or measures it with the
 * passed `measure` function, so that only the positioning features that are used are bundled.
 * @internal
 * @returns manager that handles positioning out of the react lifecycle
 */
export function createPositionManagerBase(managerOptions: PositionManagerBaseOptions): PositionManager {
  let isDestroyed = false;
  const {
    container,
    target,
    arrow,
    strategy,
    options = {},
    measure,
    compute,
    setStyle = setInlineStyle,
    setAttribute = (element, name, value) =>
      value === null ? element.removeAttribute(name) : element.setAttribute(name, value),
  } = managerOptions;
  // Modifies whether the container is positioned using transform
  const { useTransform = true, disableUpdateOnResize } = options;
  const targetWindow = getWindow(container) as (Window & typeof globalThis) | null;
  // Containers of documents without a window (e.g. `DOMParser`) can't be positioned, and without `compute` and `measure`
  // nothing positions the container: neither its styles are written nor are listeners added
  if (!targetWindow || !(measure || compute)) {
    const noop = () => undefined;
    return { updatePosition: noop, dispose: noop };
  }

  let observed = !measure;
  // An update that a resize notification starts can resize the container, and a size that changes while the
  // notifications are delivered raises a "ResizeObserver loop completed with undelivered notifications" error. So the
  // container is not observed during that update, and is observed again in the next frame. Observing it again
  // reports its size, which needs no update when it is the size that was reported before. An update doesn't write
  // the styles of a measured container, so it stays observed.
  let reobserveFrame = 0;
  let reobserved = false;
  let containerSize = '';
  // When the dimensions of the target or the container change - trigger a position update,
  // unless disabled by the `disableUpdateOnResize` option
  const resizeObserver = disableUpdateOnResize
    ? null
    : createResizeObserver(targetWindow, entries => {
        const containerEntry = entries.find(entry => entry.target === container);
        const size = containerEntry && `${containerEntry.contentRect.width}x${containerEntry.contentRect.height}`;
        const unchanged = reobserved && entries.length === 1 && size === containerSize;
        reobserved = false;
        containerSize = size ?? containerSize;
        // If content rect dimensions to go 0 -> very likely that `display: none` is being used to hide the element
        // In this case don't update and let users update imperatively
        // A measured container is measured before the first notification, and measures hidden elements too
        if (
          !unchanged &&
          observed &&
          (measure || entries.every(entry => entry.contentRect.width > 0 && entry.contentRect.height > 0))
        ) {
          if (!measure && !reobserveFrame) {
            resizeObserver?.unobserve(container);
            reobserveFrame = targetWindow.requestAnimationFrame(() => {
              reobserveFrame = 0;
              reobserved = true;
              resizeObserver?.observe(container);
            });
          }
          updatePosition();
        }
        observed = true;
      });

  let isFirstUpdate = true;
  // Only the latest update is applied: an earlier computation that completes later is outdated
  let updateGeneration = 0;
  // The window and the scroll parents of the container and the target, the target is only observed
  // when it is an element as virtual elements are not part of the DOM
  const scrollTargets = new Set<EventTarget>([targetWindow]);
  const elements = isHTMLElement(target) ? [container, target] : [container];
  const listenToScroll = (scrollTarget: EventTarget) => {
    scrollTargets.add(scrollTarget);
    scrollTarget.addEventListener('scroll', updatePosition, { passive: true });
  };

  // Writes the styles in their order, a measured container isn't written
  const setStyles = (element: HTMLElement, styles: Record<string, string>) =>
    (element === container && measure) ||
    Object.entries(styles).forEach(([property, value]) => setStyle(element, property, value));
  // When the container is first resolved, set position `fixed` to avoid scroll jumps.
  // Without this scroll jumps can occur when the element is rendered initially and receives focus
  setStyles(container, { position: 'fixed', left: '0', top: '0', margin: '0' });

  const forceUpdate = () => {
    // debounced update can still occur afterwards
    // early return to avoid memory leaks
    if (isDestroyed) {
      return;
    }

    if (isFirstUpdate) {
      elements.forEach(element => {
        listScrollParents(element, true).forEach(listenToScroll);
        resizeObserver && resizeObserver.observe(element, measure ? { box: 'border-box' } : undefined);
      });

      isFirstUpdate = false;
    }

    const generation = ++updateGeneration;
    const isStale = () => isDestroyed || generation !== updateGeneration;
    setStyles(container, { position: strategy });
    (measure
      ? Promise.resolve(measure())
      : compute!(target, container, {
          ...managerOptions,
          // A superseded computation doesn't overwrite the styles of a later one
          setStyle: (element, property, value) => {
            if (!isStale()) {
              setStyle(element, property, value);
            }
          },
          stopped: isStale,
        })
    )
      .then(result => {
        // Promise can still resolve after destruction or after a later update started
        // early return to avoid applying outdated position
        if (isStale() || !result) {
          // A container that isn't measured yet (e.g. hidden) is updated by the first notification
          if (!isStale()) {
            observed = true;
          }
          return;
        }
        const { x, y, placement, arrow: arrowCoordinates, intersecting, escaped, referenceHidden } = result;

        if (arrow && arrowCoordinates) {
          setStyles(arrow, { left: px(arrowCoordinates.x), top: px(arrowCoordinates.y) });
        }
        // Presence-only flags keep `toggleAttribute` semantics: only written when their presence changes
        const toggleFlag = (name: string, present: boolean) => {
          if (container.hasAttribute(name) !== present) {
            setAttribute(container, name, present ? '' : null);
          }
        };
        setAttribute(container, DATA_POSITIONING_PLACEMENT, placement);
        toggleFlag(DATA_POSITIONING_INTERSECTING, intersecting);
        toggleFlag(DATA_POSITIONING_ESCAPED, escaped);
        toggleFlag(DATA_POSITIONING_HIDDEN, referenceHidden);

        // Round so that the coordinates land on device pixels.
        // This prevents blurriness in cases where the browser doesn't apply pixel snapping, such as when other
        // effects like `backdrop-filter: blur()` are applied to the container, and the browser is zoomed in.
        // See https://github.com/microsoft/fluentui/issues/26764 for more info.
        const devicePixelRatio = targetWindow.devicePixelRatio || 1;
        const left = px(Math.round(x * devicePixelRatio) / devicePixelRatio);
        const top = px(Math.round(y * devicePixelRatio) / devicePixelRatio);
        setStyles(
          container,
          useTransform
            ? {
                // Layer acceleration can disable subpixel rendering which causes slightly
                // blurry text on low PPI displays, so we want to use 2D transforms instead
                transform: devicePixelRatio <= 1 ? `translate(${left}, ${top})` : `translate3d(${left}, ${top}, 0)`,
              }
            : { left, top },
        );

        container.dispatchEvent(
          new CustomEvent<OnPositioningEndEventDetail>(POSITIONING_END_EVENT, {
            detail: {
              placement,
              escaped,
              referenceHidden,
            },
          }),
        );
      })
      .catch(err => {
        // https://github.com/floating-ui/floating-ui/issues/1845
        // FIXME for node > 14
        // node 15 introduces promise rejection which means that any components
        // tests need to be `it('', async () => {})` otherwise there can be race conditions with
        // JSDOM being torn down before this promise is resolved so globals like `window` and `document` don't exist
        // Unless all tests that ever use `usePositioning` are turned into async tests, any logging during testing
        // will actually be counter productive
        if (process.env.NODE_ENV === 'development') {
          // eslint-disable-next-line no-console
          console.error('[usePositioning]: Failed to calculate position', err);
        }
      });
  };

  const updatePosition = debounce(forceUpdate);

  const dispose = () => {
    isDestroyed = true;

    targetWindow.removeEventListener('resize', updatePosition);
    scrollTargets.forEach(scrollTarget => {
      scrollTarget.removeEventListener('scroll', updatePosition);
    });
    scrollTargets.clear();

    resizeObserver && resizeObserver.disconnect();
    if (reobserveFrame) {
      targetWindow.cancelAnimationFrame(reobserveFrame);
    }
  };

  listenToScroll(targetWindow);
  targetWindow.addEventListener('resize', updatePosition);

  // Update the position on initialization
  updatePosition();

  return {
    updatePosition,
    dispose,
  };
}
