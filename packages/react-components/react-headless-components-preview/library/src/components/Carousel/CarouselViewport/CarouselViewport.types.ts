import type * as React from 'react';
import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';

export type CarouselViewportSlots = {
  /**
   * Clips the pages. Each child (fragments flattened) is one page and should render a `CarouselPage` whose children
   * are its slides, usually `CarouselCard`s.
   */
  root: Slot<'div'>;
};

export type CarouselViewportProps = Omit<ComponentProps<CarouselViewportSlots>, 'children'> & {
  /**
   * The pages. Unlike most slots, the root takes no render function: the viewport renders each child as a page inside
   * the context that gives it its page semantics, so a render function would leave it without pages.
   */
  children?: React.ReactNode;
};

export type CarouselViewportState = ComponentState<CarouselViewportSlots> & {
  root: {
    /** Present when the collection pages. */
    'data-paged'?: string;
    /** Present when Previous/Next arrows are rendered. */
    'data-buttons'?: string;
    /** Present when `CarouselNav` is rendered. */
    'data-nav'?: string;
    /** Present while a page change runs. */
    'data-transitioning'?: string;
    /** Direction of travel while a page change runs. */
    'data-direction'?: 'next' | 'previous';
  };
  /** Number of pages: the viewport's children, fragments flattened. Zero pages render nothing. */
  pageCount: number;
};
