import type * as React from 'react';
import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';

export type CarouselViewportSlots = {
  /** Clips the groups. Each direct child is one slide, usually a `CarouselCard`. */
  root: Slot<'div'>;
};

export type CarouselViewportProps = ComponentProps<CarouselViewportSlots>;

export type CarouselViewportState = ComponentState<CarouselViewportSlots> & {
  root: {
    /** Slides per group, for laying out the columns. */
    'data-group-size': 1 | 2 | 3 | 4;
    /** Present when the collection pages. */
    'data-paged'?: string;
    /** Present when Previous/Next arrows are rendered. */
    'data-buttons'?: string;
    /** Present when `CarouselNav` is rendered. */
    'data-nav'?: string;
    /** Present while a group change runs. */
    'data-transitioning'?: string;
    /** Direction of travel while a group change runs. */
    'data-direction'?: 'next' | 'previous';
  };
  /** Slides split into groups. The last group can be partially filled. */
  pages: React.ReactNode[][];
  /** Prefix for the generated group and tab ids. */
  idPrefix: string;
  groupSize: 1 | 2 | 3 | 4;
  /** Zero-based selected group. */
  activeIndex: number;
  /** Group playing its exit animation, if any. */
  outgoingIndex: number | undefined;
  /** More than one group, with controls that reach every group. */
  paged: boolean;
  /** Paged, with `CarouselNav` rendered: groups become tab panels. */
  nav: boolean;
  /** Per group: a tab panel with no `CarouselCard`, so the panel itself takes `tabIndex={0}`. */
  focusablePages: boolean[];
  /** Registers a `CarouselCard` by its zero-based slide index. */
  registerCard: (slide: number) => () => void;
  /** Names each group when there is no nav. */
  getPageLabel: (position: number, total: number) => string;
  getSlideLabel: (position: number, total: number) => string;
};
