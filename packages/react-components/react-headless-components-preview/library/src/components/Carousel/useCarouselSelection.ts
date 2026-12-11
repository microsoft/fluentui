'use client';

import * as React from 'react';
import { useControllableState, useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { getActiveElement } from '../../hooks/top-layer/utils';
import { focusCarouselPage } from './carouselUtils';
import { getOwnCarouselAction } from './carouselControls';
import type { CarouselProps, CarouselIndexChangeData } from './Carousel.types';

const isFiniteAndRunning = (animation: Animation): boolean =>
  animation.playState === 'running' &&
  animation.playbackRate !== 0 &&
  Number.isFinite(animation.effect?.getComputedTiming().endTime);

/** Milliseconds left until an animation ends at its current rate; Infinity when it isn't advancing. */
const getRemainingTime = (animation: Animation): number => {
  const endTime = Number(animation.effect?.getComputedTiming().endTime);
  const rate = Math.abs(animation.playbackRate);
  if (animation.playState !== 'running' || !rate || !Number.isFinite(endTime)) {
    return Infinity;
  }
  return Math.max(0, endTime - Number(animation.currentTime ?? 0)) / rate;
};

/** Extra time a page animation gets past its planned end before the change settles without it. */
const SETTLE_GRACE = 1000;

/**
 * A requested index as a whole page number. Fractions round down; NaN selects the first page, while Infinity still
 * clamps to the last.
 */
const toPageIndex = (value: number): number => (Number.isNaN(value) ? 0 : Math.trunc(value));

/** Animations on the page element itself; ones inside the slides (a looping spinner, a hover effect) don't count. */
const getPageAnimations = (page: HTMLElement): Animation[] =>
  typeof page.getAnimations === 'function' ? page.getAnimations() : [];

type SelectionOptions = Pick<CarouselProps, 'activeIndex' | 'defaultActiveIndex' | 'onActiveIndexChange'> & {
  pageCount: number;
  paged: boolean;
  circular: boolean;
  targetDocument: Document | undefined;
  rootRef: React.RefObject<HTMLDivElement | null>;
  documentVisible: boolean;
  viewportRef: React.RefObject<HTMLDivElement | null>;
  /** The element of the page at a zero-based index. */
  getPage: (index: number) => HTMLElement | undefined;
};

type CarouselView = {
  paged: boolean;
  index: number;
  /** The group leaving while a change runs. */
  outgoing: number | undefined;
  busy: boolean;
  direction: 1 | -1;
  /** This carousel's arrow that had focus when the running change started; it stays shown until settlement. */
  anchor: 'previous' | 'next' | undefined;
};

type CarouselSelection = {
  view: CarouselView;
  /** The requested zero-based page, before it is clamped to the rendered pages. */
  requested: number;
  request: (
    index: number,
    reason: CarouselIndexChangeData['reason'],
    event?: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>,
    direction?: 1 | -1,
  ) => void;
  settle: (restoreFocus?: boolean) => void;
};

/**
 * Selection never reads geometry or runs a JavaScript animation loop. A page change marks the pages with
 * `data-incoming` and `data-outgoing`, then settles once the finite animations on both page elements finish.
 */
export function useCarouselSelection(options: SelectionOptions): CarouselSelection {
  const { pageCount, paged, targetDocument, viewportRef, rootRef, getPage } = options;
  const [requested, setRequested] = useControllableState({
    state: options.activeIndex,
    defaultState: options.defaultActiveIndex,
    initialState: 0,
  });
  const target = toPageIndex(requested);
  const index = paged ? Math.min(Math.max(0, target), Math.max(0, pageCount - 1)) : 0;
  // The requested value that has been a rendered page. Only that one is clamped when pages go away: a
  // `defaultActiveIndex` for pages that haven't arrived yet (a placeholder first, then the data) is kept.
  const reached = React.useRef<number | undefined>(undefined);
  const [view, setView] = React.useState<CarouselView>({
    paged,
    index,
    outgoing: undefined,
    busy: false,
    direction: 1,
    anchor: undefined,
  });
  const pending = React.useRef<{ index: number; direction: 1 | -1 } | undefined>(undefined);
  const recovery = React.useRef<Element | null>(null);
  const skipMotion = React.useRef(false);
  // The page that last held focus in this viewport. When it is removed, focus would otherwise drop to the body.
  const focusedPage = React.useRef<Element | null>(null);

  React.useEffect(() => {
    if (!targetDocument) {
      return;
    }
    const onFocusIn = (event: FocusEvent) => {
      const viewport = viewportRef.current;
      let node = event.target as Node | null;
      while (node && node.parentNode !== viewport) {
        node = node.parentNode;
      }
      focusedPage.current = viewport && node?.nodeType === 1 ? (node as Element) : null;
    };
    // Focus moving to nothing (a click on the page background) is not a removal: forget the page. Removing the focused
    // element fires no focusout in some browsers, and when it does, the element is already disconnected.
    const onFocusOut = (event: FocusEvent) => {
      const blurred = event.target as Node | null;
      if (!event.relatedTarget && blurred?.isConnected) {
        focusedPage.current = null;
      }
    };
    targetDocument.addEventListener('focusin', onFocusIn);
    targetDocument.addEventListener('focusout', onFocusOut);
    return () => {
      targetDocument.removeEventListener('focusin', onFocusIn);
      targetDocument.removeEventListener('focusout', onFocusOut);
    };
  }, [targetDocument, viewportRef]);

  const settle = useEventCallback((restoreFocus = true) => {
    // The animations belong to the page styles: removing `data-outgoing` and hiding the group in one commit ends them.
    const anchor = recovery.current;
    recovery.current = null;
    const viewport = viewportRef.current;
    if (restoreFocus && anchor && viewport) {
      // Root-aware: inside a shadow root the document's active element is only the host.
      const active = getActiveElement(viewport);
      // Hiding the outgoing group can make the browser drop focus before settlement; nothing else took it.
      const dropped =
        (!active || active === viewport.ownerDocument.body) &&
        (!anchor.isConnected || !!anchor.closest('[hidden], [inert]'));
      const page = getPage(view.index);
      if (page && (anchor === active || dropped)) {
        focusCarouselPage(page);
      }
    }
    setView(current => (current.busy ? { ...current, busy: false, outgoing: undefined, anchor: undefined } : current));
  });

  useIsomorphicLayoutEffect(() => {
    // Clamp an uncontrolled selection once it has been a rendered page, even if the collection stops paging:
    // shrinking to one page and growing back must not return to a removed page. A selection that was never rendered
    // waits for its page. Zero pages means the viewport is gone for now (unmounted, or hidden by Suspense), not that
    // every page was removed, so it keeps the selection for when the pages come back.
    if (target >= 0 && target < pageCount) {
      reached.current = requested;
    }
    if (reached.current === requested && pageCount > 0 && target >= pageCount && options.activeIndex === undefined) {
      setRequested(pageCount - 1);
    }
    const viewport = viewportRef.current;
    // The focused page was removed, so the browser moved focus to the body: give it to the selected page.
    const removed = focusedPage.current;
    const active = viewport ? getActiveElement(viewport) : null;
    const lost = !!removed && !removed.isConnected && (!active || active === viewport?.ownerDocument.body);
    if (lost) {
      focusedPage.current = null;
    }
    if (view.paged !== paged) {
      // The DOM still shows the static collection. Move only focus the upcoming hidden/inert update would displace.
      if (paged && viewport) {
        const selected = getPage(index);
        if (selected && active && active !== viewport && viewport.contains(active) && !selected.contains(active)) {
          focusCarouselPage(selected);
        }
      }
      pending.current = undefined;
      recovery.current = null;
      setView({ paged, index, outgoing: undefined, busy: false, direction: 1, anchor: undefined });
      return;
    }
    if (view.index === index) {
      const page = lost && paged ? getPage(index) : undefined;
      if (page) {
        focusCarouselPage(page);
      }
      return;
    }
    // Only this carousel's own Previous/Next buttons anchor focus; a nested carousel's are content. Ownership comes
    // from the control registry, so an arrow a render function portals outside the root still counts.
    const action = getOwnCarouselAction(viewportRef, active);
    // Focus in another carousel (or elsewhere on the page) is neither an anchor nor content of this one.
    const focused = active && (action || rootRef.current?.contains(active)) ? active : null;
    const oldPage = getPage(view.index);
    const inContent = !!focused && !!oldPage?.contains(focused);
    const anchor = action === 'previous' || action === 'next' ? action : undefined;
    const boundary =
      !options.circular && ((anchor === 'previous' && index === 0) || (anchor === 'next' && index === pageCount - 1));
    recovery.current = inContent || boundary ? focused : lost ? removed : null;
    skipMotion.current = inContent || lost;
    const direction = pending.current?.index === index ? pending.current.direction : index > view.index ? 1 : -1;
    pending.current = undefined;
    setView({
      paged,
      index,
      outgoing: paged && view.index < pageCount ? view.index : undefined,
      direction,
      busy: true,
      anchor,
    });
  }, [
    index,
    requested,
    options.activeIndex,
    options.circular,
    view.paged,
    view.index,
    target,
    pageCount,
    paged,
    viewportRef,
    rootRef,
    getPage,
    setRequested,
  ]);

  useIsomorphicLayoutEffect(() => {
    if (!view.busy) {
      return;
    }
    const incoming = getPage(view.index);
    const outgoing = view.outgoing === undefined ? undefined : getPage(view.outgoing);
    let disposed = false;
    if (!incoming || !outgoing || targetDocument?.hidden || skipMotion.current || !paged) {
      settle();
      return;
    }
    // getAnimations() flushes styles, so CSS animations started by this commit's data attributes are listed.
    const finite = [...getPageAnimations(incoming), ...getPageAnimations(outgoing)].filter(isFiniteAndRunning);
    if (!finite.length) {
      settle();
      return;
    }
    const completions = finite.map(animation => {
      // updatePlaybackRate() can leave the old rate visible until a pending play task becomes ready.
      const completion = animation.pending
        ? animation.ready.then(() => (!disposed && isFiniteAndRunning(animation) ? animation.finished : undefined))
        : animation.finished;
      // A canceled animation (its attribute or name removed) counts as done.
      return completion.catch(() => undefined);
    });
    Promise.all(completions).then(() => {
      if (!disposed) {
        settle();
      }
    });
    // An animation that is paused or slowed after it started would hold the change, and autoplay with it, forever:
    // past the planned end, settle unless one is still advancing toward its end.
    const win = targetDocument?.defaultView;
    let timer: number | undefined;
    const check = () => {
      const remaining = Math.max(...finite.map(getRemainingTime).filter(Number.isFinite), -1);
      if (remaining < 0 || !finite.some(animation => animation.playState === 'running' && animation.playbackRate)) {
        settle();
      } else {
        timer = win?.setTimeout(check, remaining + SETTLE_GRACE);
      }
    };
    const planned = Math.max(...finite.map(getRemainingTime).filter(Number.isFinite), 0);
    timer = win?.setTimeout(check, planned + SETTLE_GRACE);
    return () => {
      disposed = true;
      win?.clearTimeout(timer);
    };
  }, [
    view.busy,
    view.index,
    view.outgoing,
    view.direction,
    options.documentVisible,
    targetDocument,
    getPage,
    paged,
    settle,
  ]);

  const request = useEventCallback(
    (
      nextIndex: number,
      reason: CarouselIndexChangeData['reason'],
      event?: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>,
      direction: 1 | -1 = nextIndex > view.index ? 1 : -1,
    ) => {
      if (!paged || !Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= pageCount || nextIndex === index) {
        return;
      }
      pending.current = { index: nextIndex, direction };
      setRequested(nextIndex);
      const EventConstructor = targetDocument?.defaultView?.Event;
      const changeEvent = event ?? (EventConstructor && new EventConstructor('autoplay'));
      if (changeEvent) {
        options.onActiveIndexChange?.(changeEvent, { type: 'select', event: changeEvent, index: nextIndex, reason });
      }
    },
  );

  return { view, requested, request, settle };
}
