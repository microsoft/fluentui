import type * as React from 'react';
import type { ComponentProps, ComponentState, EventData, EventHandler, Slot } from '@fluentui/react-utilities';
import type { CarouselCardContextValue, CarouselContextValue } from './carouselContext';

export type CarouselSlots = {
  /** The labeled `role="region"` container. */
  root: Slot<'div'>;
};

/** A zero-based group selection, not an individual slide index. */
export type CarouselIndexChangeData = EventData<'select', React.SyntheticEvent | Event> & {
  /** Zero-based index of the requested group. */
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
    /** Number of slides shown together. The last group can contain fewer slides. Defaults to 1. */
    groupSize?: 1 | 2 | 3 | 4;
    /** Controlled zero-based group index. */
    activeIndex?: number;
    /** Uncontrolled zero-based group index to start at. Defaults to 0. */
    defaultActiveIndex?: number;
    /** Called when a control or autoplay requests another group; in controlled mode, pass the new `activeIndex`. */
    onActiveIndexChange?: EventHandler<CarouselIndexChangeData>;
    /** Wrap sequential navigation and playback. Defaults to false. */
    circular?: boolean;
    /**
     * Integer milliseconds between settled groups, from 1000 to 2147483647. Out-of-range values are clamped and
     * non-finite values use the default. Defaults to 4000.
     */
    autoplayInterval?: number;
    /** Localize a one-based group position. Defaults to "Page 1 of 3". */
    getPageLabel?: (position: number, total: number) => string;
    /** Localize a one-based slide position. Defaults to "Slide 1 of 5". */
    getSlideLabel?: (position: number, total: number) => string;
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
    };
  };

export type CarouselContextValues = {
  carousel: CarouselContextValue;
  /** Narrow slice for `CarouselCard`, so cards skip page-change renders. Falls back to `carousel` when omitted. */
  card?: CarouselCardContextValue;
};
