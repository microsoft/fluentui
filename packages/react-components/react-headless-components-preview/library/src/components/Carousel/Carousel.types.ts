import type * as React from 'react';
import type { ComponentProps, ComponentState, EventData, EventHandler, Slot } from '@fluentui/react-utilities';
import type { CarouselContextValue } from './carouselContext';

export type CarouselSlots = {
  /** The labeled `role="region"` container. */
  root: Slot<'div'>;
};

/** A zero-based page selection, not an individual slide index. */
export type CarouselIndexChangeData = EventData<'select', React.SyntheticEvent | Event> & {
  /** Zero-based index of the requested page. */
  index: number;
  /** What requested the change: Previous, Next, a nav tab, or autoplay. */
  reason: 'previous' | 'next' | 'nav' | 'autoplay';
};

/**
 * The region needs a name: the collection, like "Upcoming meetings", rather than the word "carousel". Either prop
 * is required; `Slot<'div'>` alone would leave both optional.
 */
export type CarouselName = { 'aria-label': string } | { 'aria-labelledby': string };

export type CarouselProps = ComponentProps<CarouselSlots> &
  CarouselName & {
    /** Controlled zero-based page index. */
    activeIndex?: number;
    /** Uncontrolled zero-based page index to start at. Defaults to 0. */
    defaultActiveIndex?: number;
    /** Called when a control or autoplay requests another page; in controlled mode, pass the new `activeIndex`. */
    onActiveIndexChange?: EventHandler<CarouselIndexChangeData>;
    /** Wrap sequential navigation and playback. Defaults to false. */
    circular?: boolean;
    /** Integer milliseconds between settled pages, from 1000 to 2147483647. Defaults to 4000. */
    autoplayInterval?: number;
    /** Localize a one-based page position. Defaults to "Page 1 of 3". */
    getPageLabel?: (position: number, total: number) => string;
    /**
     * Localize a slide's name from its one-based position among all slides and its own `aria-label`, if any.
     * Defaults to "2 of 5" or, with a name, "2 of 5: Meadow".
     */
    getSlideLabel?: (position: number, total: number, name?: string) => string;
  };

export type CarouselState = ComponentState<CarouselSlots> &
  CarouselContextValue & {
    root: {
      /** Present when the collection pages; absent when every slide is visible. */
      'data-paged'?: string;
      /** Present while autoplay is rotating. */
      'data-playing'?: string;
      /** Present when navigation wraps. */
      'data-circular'?: string;
      /**
       * Present in the server render and the first client render, before the carousel knows whether it pages. Every
       * page is still visible; the page that will be selected has `data-active`.
       */
      'data-pending'?: string;
    };
  };

export type CarouselContextValues = {
  carousel: CarouselContextValue;
};
