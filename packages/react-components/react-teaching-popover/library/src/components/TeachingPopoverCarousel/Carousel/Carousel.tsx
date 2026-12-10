'use client';

import * as React from 'react';
import {
  useMergedRefs,
  useControllableState,
  useEventCallback,
  useIsomorphicLayoutEffect,
} from '@fluentui/react-utilities';
import { useAnnounce, useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';

import { CAROUSEL_ACTIVE_ITEM, CAROUSEL_ITEM } from './constants';
import { useCarouselWalker_unstable } from './useCarouselWalker';
import { createCarouselStore, type InternalCarouselStore } from './createCarouselStore';
import type { CarouselStore, UseCarouselOptions } from './Carousel.types';
import type { CarouselContextValue } from './CarouselContext';

const syncStoreWithRoot = (store: InternalCarouselStore, root: HTMLElement | null): void => {
  const values: string[] = [];
  if (root) {
    const items = root.querySelectorAll(`[${CAROUSEL_ITEM}]`);
    for (let i = 0; i < items.length; i++) {
      values.push(items[i].getAttribute(CAROUSEL_ITEM)!);
    }
  }

  // A single atomic update: subscribers never observe an intermediate empty snapshot.
  store.setValues(values);
};

// TODO: Migrate this into an external @fluentui/carousel component
// For now, we won't export this publicly, is only for internal TeachingPopover use until stabilized.
export function useCarousel_unstable(options: UseCarouselOptions): {
  carouselRef: React.RefObject<HTMLDivElement | null>;
  carousel: {
    store: CarouselStore;
    value: string | null;
    selectPageByDirection: (
      event: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>,
      direction: 'next' | 'prev',
    ) => void;
    selectPageByValue: (event: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>, newValue: string) => void;
  };
} {
  const { announcement, onValueChange, onFinish } = options;

  const { targetDocument } = useFluent();
  const win = targetDocument?.defaultView;
  const { ref: carouselRef, walker: carouselWalker } = useCarouselWalker_unstable();
  const [store] = React.useState(() => createCarouselStore());

  const [value, setValue] = useControllableState({
    defaultState: options.defaultValue,
    state: options.value,
    initialState: null,
  });
  const rootRef = React.useRef<HTMLDivElement>(null);
  const releaseRootRef = React.useRef<(() => void) | undefined>(undefined);
  const isMountedRef = React.useRef(false);

  const { announce } = useAnnounce();

  const previousValueRef = React.useRef(value);
  const pendingAnnouncementRef = React.useRef<string | null>(null);

  const announcePage = useEventCallback(() => {
    const pendingValue = pendingAnnouncementRef.current;
    const active = carouselWalker.active();
    if (pendingValue === null || active?.value !== pendingValue) {
      return;
    }

    pendingAnnouncementRef.current = null;
    const text = announcement?.(pendingValue);
    if (text) {
      announce(text, { polite: true });
    }
  });

  useIsomorphicLayoutEffect(() => {
    if (!announcement) {
      pendingAnnouncementRef.current = null;
    }

    if (previousValueRef.current === value) {
      return;
    }

    previousValueRef.current = value;
    pendingAnnouncementRef.current = null;
    if (value === null || !announcement) {
      return;
    }

    pendingAnnouncementRef.current = value;
    announcePage();
  }, [value, announcement, announcePage]);

  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    React.useEffect(() => {
      if (value === null) {
        // eslint-disable-next-line no-console
        console.error(
          'useCarousel: Carousel needs to have a `defaultValue` or `value` prop set. If you want to control the value, use the `value` prop.',
        );
      }
    }, [value]);
  }

  // A callback ref rather than an effect, so a root attached after the first render (or replaced) still gets
  // scanned and observed, without an extra render.
  const observeRoot = React.useCallback(
    (root: HTMLDivElement | null) => {
      releaseRootRef.current?.();
      releaseRootRef.current = undefined;
      if (!root) {
        // The store is not cleared synchronously: a callback ref that changes identity detaches and re-attaches the
        // same root in one commit, and an intermediate empty snapshot would re-render store subscribers forever.
        // An owner commit syncs the store in the layout effect below, a root detached by a child's own state is
        // cleared once the commit is over unless a root was attached in the meantime.
        Promise.resolve().then(() => {
          if (!rootRef.current) {
            syncStoreWithRoot(store, null);
          }
        });
        return;
      }

      syncStoreWithRoot(store, root);

      if (pendingAnnouncementRef.current !== null) {
        // The owner's layout effect does not run when a child mounts the root from its own state. Deferred so the
        // event callback is never invoked from a mounting ref callback, it is a no-op once the announcement is made.
        Promise.resolve().then(() => {
          if (isMountedRef.current && rootRef.current === root) {
            announcePage();
          }
        });
      }

      // `targetDocument` can be omitted from the provider context, the mounted root still has a window.
      const observerWin = win ?? root.ownerDocument?.defaultView;
      if (!observerWin) {
        return;
      }

      const config: MutationObserverInit = {
        attributes: true,
        attributeFilter: [CAROUSEL_ITEM, CAROUSEL_ACTIVE_ITEM],
        childList: true,
        subtree: true,
      };

      // Rescanning (rather than patching the store per mutation) also covers a mounted card whose `value` changes
      // in place, which keeps the store in the same order the carousel walker navigates.
      const callback: MutationCallback = () => {
        syncStoreWithRoot(store, root);
        // Selector-based context updates can commit cards after the carousel's layout effect.
        announcePage();
      };

      const observer = new observerWin.MutationObserver(callback);
      observer.observe(root, config);

      // A pending announcement survives a detach: a callback ref that changes identity re-attaches the same root.
      releaseRootRef.current = () => observer.disconnect();
    },
    [announcePage, store, win],
  );

  // Runs after every carousel commit, once cards are committed and the root is (re-)attached. It keeps the store in
  // sync before the observer's microtask, and announces a destination card whose mutation records were dropped by
  // re-attaching the root.
  useIsomorphicLayoutEffect(() => {
    syncStoreWithRoot(store, rootRef.current);
    announcePage();
  });

  useIsomorphicLayoutEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  React.useEffect(
    () => () => {
      pendingAnnouncementRef.current = null;
    },
    [],
  );

  const updateSlide = useEventCallback(
    (event: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>, newValue: string) => {
      setValue(newValue);
      onValueChange?.(event, { event, type: 'click', value: newValue });
    },
  );

  // A detached carousel has no slides to select.
  const selectPageByValue: CarouselContextValue['selectPageByValue'] = useEventCallback((event, newValue) => {
    if (rootRef.current) {
      updateSlide(event, newValue);
    }
  });

  const selectPageByDirection: CarouselContextValue['selectPageByDirection'] = useEventCallback((event, direction) => {
    const active = carouselWalker.active();

    if (!active?.value) {
      return;
    }

    const newPage =
      direction === 'prev' ? carouselWalker.prevPage(active.value) : carouselWalker.nextPage(active.value);

    if (newPage) {
      updateSlide(event, newPage?.value);
    } else {
      onFinish?.(event, { event, type: 'click', value: active?.value });
    }
  });

  return {
    carouselRef: useMergedRefs(rootRef, carouselRef, observeRoot),
    carousel: {
      store,
      value,
      selectPageByDirection,
      selectPageByValue,
    },
  };
}
