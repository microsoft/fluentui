'use client';

import * as React from 'react';
import { useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { getScrollAncestors } from '@fluentui/react-positioning';
import type { UsePositioningOptions } from './types';
import type { ComputePositionReturn } from './utils';
import { ABOVE, AFTER, BEFORE, BELOW, CENTER, END, START } from './constants';
import {
  applyVisibility,
  getPlacementString,
  isRendered,
  restoreAttribute,
  updatePlacementAttribute,
  writeAttribute,
} from './utils';
import { DATA_POSITIONING_ESCAPED, DATA_POSITIONING_HIDDEN } from './utils/visibility';
import { normalizeAlign } from './utils/placement';

type PlacementObserverOptions = Pick<
  UsePositioningOptions,
  | 'coverTarget'
  | 'disableUpdateOnResize'
  | 'position'
  | 'align'
  | 'offset'
  | 'pinned'
  | 'fallbackPositions'
  | 'strategy'
  | 'matchTargetSize'
>;

/**
 * Mirrors CSS's resolved placement and visibility into the positioning attributes and completion event.
 * Hidden (unrendered) surfaces retain only size/intersection observers; scroll/resize listeners resume on layout.
 * A target that stops rendering while the surface is rendered is reported as hidden with the last placement.
 * Pass null elements to stop observing. The attributes are written for the owner (e.g. the hook that positions the
 * container), and the visibility attributes are released for it when it stops observing.
 */
export function usePlacementObserver(
  containerEl: HTMLElement | null,
  targetEl: HTMLElement | null,
  options: PlacementObserverOptions,
  owner?: object,
): () => void {
  const {
    coverTarget = false,
    disableUpdateOnResize,
    position = ABOVE,
    align: alignInput = CENTER,
    offset,
    pinned = false,
    strategy = 'fixed',
    matchTargetSize,
  } = options;
  const align = normalizeAlign(alignInput);
  const mainAxis = typeof offset === 'number' ? offset : (typeof offset === 'object' && offset?.mainAxis) || 0;
  const crossAxis = (typeof offset === 'object' && offset?.crossAxis) || 0;
  const fallbackPositions = options.fallbackPositions?.join(',') ?? '';
  const scheduleRef = React.useRef<(() => void) | null>(null);
  const lastPlacementRef = React.useRef<ComputePositionReturn | null>(null);

  const update = useEventCallback(() => {
    const win = containerEl?.ownerDocument.defaultView;
    if (!containerEl || !targetEl || !win || !isRendered(containerEl)) {
      return;
    }

    const rtl = win.getComputedStyle(containerEl).direction === 'rtl';
    // Geometry is physical, but the configured block alignment is logical. Overlap (including coverTarget and
    // negative offsets) can't determine a side: both report the physical configured placement.
    const physicalAlign =
      rtl && (position === ABOVE || position === BELOW) && align !== CENTER ? (align === START ? END : START) : align;
    const physicalPosition =
      rtl && (position === BEFORE || position === AFTER) ? (position === BEFORE ? AFTER : BEFORE) : position;
    const configured = {
      position: physicalPosition,
      align: physicalAlign,
      placement: getPlacementString(physicalPosition, physicalAlign),
    };

    if (!isRendered(targetEl)) {
      // The surface is still visible without its target: keep the last placement, and report the target as hidden
      const placement = lastPlacementRef.current ?? configured;
      writeAttribute(containerEl, 'data-placement', placement.placement, owner);
      applyVisibility(containerEl, targetEl, placement, rtl, true, owner);
      return;
    }

    const measured = !coverTarget && updatePlacementAttribute(targetEl, containerEl, { crossAxis }, owner);
    const placement = measured || configured;
    if (!measured) {
      writeAttribute(containerEl, 'data-placement', placement.placement, owner);
    }
    lastPlacementRef.current = placement;

    applyVisibility(containerEl, targetEl, placement, rtl, false, owner);
  });

  // The last placement is of the elements, not of the subscriptions (e.g. that `disableUpdateOnResize` restarts)
  useIsomorphicLayoutEffect(() => {
    lastPlacementRef.current = null;
  }, [containerEl, targetEl]);

  useIsomorphicLayoutEffect(() => {
    const win = containerEl?.ownerDocument.defaultView;
    if (!containerEl || !targetEl || !win) {
      return;
    }

    let listening = false;
    let active = true;
    let pending = false;
    // Scroll events in shadow roots aren't composed, the window doesn't receive them: listen on the scroll ancestors
    let scrollers: HTMLElement[] = [];
    const stopListening = () => {
      if (listening) {
        listening = false;
        win.removeEventListener('scroll', debouncedUpdate, { capture: true });
        win.removeEventListener('resize', debouncedUpdate);
        scrollers.forEach(scroller => scroller.removeEventListener('scroll', debouncedUpdate));
        scrollers = [];
      }
    };
    const debouncedUpdate = () => {
      if (!pending) {
        pending = true;
        Promise.resolve().then(() => {
          pending = false;
          if (!active) {
            return;
          }
          if (isRendered(containerEl)) {
            update();
          } else {
            stopListening();
          }
        });
      }
    };
    const sync = () => {
      if (isRendered(containerEl)) {
        if (!listening) {
          listening = true;
          win.addEventListener('scroll', debouncedUpdate, { capture: true, passive: true });
          win.addEventListener('resize', debouncedUpdate);
          scrollers = [...new Set([...getScrollAncestors(targetEl), ...getScrollAncestors(containerEl)])];
          scrollers.forEach(scroller => scroller.addEventListener('scroll', debouncedUpdate, { passive: true }));
        }
        debouncedUpdate();
      } else {
        stopListening();
      }
    };
    const resizeObserver = disableUpdateOnResize || !win.ResizeObserver ? null : new win.ResizeObserver(sync);
    resizeObserver?.observe(containerEl, { box: 'border-box' });
    resizeObserver?.observe(targetEl);
    const intersectionObserver = win.IntersectionObserver ? new win.IntersectionObserver(sync) : null;
    intersectionObserver?.observe(containerEl);
    scheduleRef.current = sync;
    sync();

    return () => {
      scheduleRef.current = null;
      active = false;
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      stopListening();
      restoreAttribute(containerEl, DATA_POSITIONING_HIDDEN, owner);
      restoreAttribute(containerEl, DATA_POSITIONING_ESCAPED, owner);
    };
  }, [containerEl, targetEl, disableUpdateOnResize, update, owner]);

  // Option-only changes don't notify observers. Reuse the existing queue rather than recreating observers
  // (which send initial notifications), and measure after later layout effects have applied the CSS.
  useIsomorphicLayoutEffect(() => {
    scheduleRef.current?.();
  }, [
    containerEl,
    targetEl,
    position,
    align,
    coverTarget,
    mainAxis,
    crossAxis,
    pinned,
    fallbackPositions,
    strategy,
    matchTargetSize,
  ]);

  return update;
}
