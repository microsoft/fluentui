import { isHTMLElement } from '@fluentui/react-utilities';
import type {
  OnPositioningEndEventDetail,
  PositionManager,
  PositioningOptions,
  PositioningPlacement,
  Strategy,
  TargetElement,
} from './types';
import { computePosition, MATCH_TARGET_SIZE_PROPERTY } from './utils/computePosition';
import { getWindow, px } from './utils/domGeometry';
import { debounce } from './utils';
import { listScrollParents } from './utils/listScrollParents';
import {
  DATA_POSITIONING_ESCAPED,
  DATA_POSITIONING_HIDDEN,
  DATA_POSITIONING_INTERSECTING,
  DATA_POSITIONING_PLACEMENT,
  POSITIONING_END_EVENT,
} from './constants';
import { createResizeObserver } from './utils/createResizeObserver';
import { createElementWriter } from './utils/elementWrites';

interface PositionManagerOptions {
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
  /** Releasing the claim of the claimant on the container releases what this manager wrote, see `usePositioning()` */
  claimant?: object;
}

/**
 * @internal
 * @returns manager that handles positioning out of the react lifecycle
 */
export function createPositionManager(managerOptions: PositionManagerOptions): PositionManager {
  let isDestroyed = false;
  const { container, target, arrow, strategy, options = {}, claimant } = managerOptions;
  // Modifies whether the container is positioned using transform
  const { useTransform = true, disableUpdateOnResize, matchTargetSize } = options;
  const targetWindow = getWindow(container) as (Window & typeof globalThis) | null;
  // Containers of documents without a window (e.g. `DOMParser`) can't be positioned
  if (!targetWindow) {
    const noop = () => undefined;
    return { updatePosition: noop, dispose: noop };
  }

  // When the dimensions of the target or the container change - trigger a position update,
  // unless disabled by the `disableUpdateOnResize` option
  const resizeObserver = disableUpdateOnResize
    ? null
    : createResizeObserver(targetWindow, entries => {
        // If content rect dimensions to go 0 -> very likely that `display: none` is being used to hide the element
        // In this case don't update and let users update imperatively
        if (entries.every(entry => entry.contentRect.width > 0 && entry.contentRect.height > 0)) {
          updatePosition();
        }
      });

  let isFirstUpdate = true;
  // The window and the scroll parents of the container and the target, the target is only observed
  // when it is an element as virtual elements are not part of the DOM
  const scrollTargets = new Set<EventTarget>([targetWindow]);
  const elements = isHTMLElement(target) ? [container, target] : [container];
  const listenToScroll = (scrollTarget: EventTarget) => {
    scrollTargets.add(scrollTarget);
    scrollTarget.addEventListener('scroll', updatePosition, { passive: true });
  };

  const writer = createElementWriter(container, claimant);
  const setStyles = (styles: Record<string, string>) =>
    Object.entries(styles).forEach(([property, value]) => writer.setStyle(property, value));

  // When the container is first resolved, set position `fixed` to avoid scroll jumps.
  // Without this scroll jumps can occur when the element is rendered initially and receives focus
  setStyles({ position: 'fixed', left: '0px', top: '0px', margin: '0px' });

  // What every update rewrites after measuring, writes of a previous manager of the container for anything else (e.g.
  // the size of options that this one doesn't have) are released before measuring. Only a width that matches the
  // target is rewritten, another one (e.g. of `autoSize`) would be measured as the size of the container.
  const rewritten: Parameters<typeof writer.releasePrevious>[0] = [
    DATA_POSITIONING_PLACEMENT,
    DATA_POSITIONING_INTERSECTING,
    DATA_POSITIONING_ESCAPED,
    DATA_POSITIONING_HIDDEN,
    ...(useTransform ? ['transform'] : []),
    ...(matchTargetSize
      ? [MATCH_TARGET_SIZE_PROPERTY, ['width', `var(${MATCH_TARGET_SIZE_PROPERTY})`] as [string, string]]
      : []),
  ];

  const forceUpdate = () => {
    // debounced update can still occur afterwards
    // early return to avoid memory leaks
    if (isDestroyed) {
      return;
    }

    if (isFirstUpdate) {
      elements.forEach(element => {
        listScrollParents(element).forEach(listenToScroll);
        resizeObserver && resizeObserver.observe(element);
      });

      isFirstUpdate = false;
    }

    writer.setStyle('position', strategy);
    writer.releasePrevious(rewritten);
    computePosition(target, container, { ...managerOptions, writer })
      .then(({ x, y, placement, arrow: arrowCoordinates, intersecting, escaped, referenceHidden }) => {
        // Promise can still resolve after destruction
        // early return to avoid applying outdated position
        if (isDestroyed) {
          return;
        }

        if (arrow && arrowCoordinates) {
          Object.assign(arrow.style, { left: px(arrowCoordinates.x), top: px(arrowCoordinates.y) });
        }
        writer.setAttribute(DATA_POSITIONING_PLACEMENT, placement);
        writer.setAttribute(DATA_POSITIONING_INTERSECTING, intersecting ? '' : null);
        writer.setAttribute(DATA_POSITIONING_ESCAPED, escaped ? '' : null);
        writer.setAttribute(DATA_POSITIONING_HIDDEN, referenceHidden ? '' : null);

        // Round so that the coordinates land on device pixels.
        // This prevents blurriness in cases where the browser doesn't apply pixel snapping, such as when other
        // effects like `backdrop-filter: blur()` are applied to the container, and the browser is zoomed in.
        // See https://github.com/microsoft/fluentui/issues/26764 for more info.
        const devicePixelRatio = targetWindow.devicePixelRatio || 1;
        const left = px(Math.round(x * devicePixelRatio) / devicePixelRatio);
        const top = px(Math.round(y * devicePixelRatio) / devicePixelRatio);
        setStyles(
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
    // An in-flight update must not write over the next manager of the container
    writer.stop();

    targetWindow.removeEventListener('resize', updatePosition);
    scrollTargets.forEach(scrollTarget => {
      scrollTarget.removeEventListener('scroll', updatePosition);
    });
    scrollTargets.clear();

    resizeObserver && resizeObserver.disconnect();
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
