'use client';

import * as React from 'react';
import {
  isHTMLElement,
  useMergedRefs,
  useControllableState,
  useEventCallback,
  useIsomorphicLayoutEffect,
} from '@fluentui/react-utilities';
import { useAnnounce, useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';

import { CAROUSEL_ACTIVE_ITEM, CAROUSEL_ITEM } from './constants';
import { useCarouselWalker_unstable } from './useCarouselWalker';
import { createCarouselStore } from './createCarouselStore';
import type { CarouselStore, UseCarouselOptions } from './Carousel.types';
import type { CarouselContextValue } from './CarouselContext';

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
        return;
      }

      const allItems = root.querySelectorAll(`[${CAROUSEL_ITEM}]`);
      for (let i = 0; i < allItems.length; i++) {
        store.addValue(allItems[i].getAttribute(CAROUSEL_ITEM)!);
      }

      if (!win) {
        releaseRootRef.current = () => store.clear();
        return;
      }

      const config: MutationObserverInit = {
        attributes: true,
        attributeFilter: [CAROUSEL_ITEM, CAROUSEL_ACTIVE_ITEM],
        childList: true,
        subtree: true,
      };

      // Callback function to execute when mutations are observed
      const callback: MutationCallback = mutationList => {
        for (const mutation of mutationList) {
          for (const addedNode of Array.from(mutation.addedNodes)) {
            if (isHTMLElement(addedNode) && addedNode.hasAttribute(CAROUSEL_ITEM)) {
              const newValue = addedNode.getAttribute(CAROUSEL_ITEM)!;
              const newNode = carouselWalker.find(newValue);
              if (!newNode?.value) {
                return;
              }

              const previousNode = carouselWalker.prevPage(newNode?.value);
              store.insertValue(newValue, previousNode?.value ?? null);
            }
          }

          for (const removedNode of Array.from(mutation.removedNodes)) {
            if (isHTMLElement(removedNode) && removedNode?.hasAttribute(CAROUSEL_ITEM)) {
              const removedValue = removedNode.getAttribute(CAROUSEL_ITEM)!;

              store.removeValue(removedValue);
            }
          }
        }

        // Selector-based context updates can commit cards after the carousel's layout effect.
        announcePage();
      };

      const observer = new win.MutationObserver(callback);
      observer.observe(root, config);

      releaseRootRef.current = () => {
        observer.disconnect();
        pendingAnnouncementRef.current = null;
        store.clear();
      };
    },
    [announcePage, carouselWalker, store, win],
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
