import type * as React from 'react';
import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';
import type { CarouselNavContextValue } from '../carouselContext';

export type CarouselNavSlots = {
  /** Labeled `role="tablist"` below the viewport. */
  root: Slot<'div'>;
};

/** Renders the nav item for a zero-based group index. */
export type NavButtonRenderFunction = (index: number) => React.ReactNode;

export type CarouselNavProps = Omit<ComponentProps<CarouselNavSlots>, 'children'> & {
  /**
   * Render function called once per group with its zero-based index. Supply exactly one visible, enabled
   * `CarouselNavButton` (or its hook and renderer) for each group. An incomplete tablist is not a navigation route.
   * Each item receives its index from the nav, so `CarouselNavButton` needs no `index` prop. Defaults to
   * `() => <CarouselNavButton />`.
   */
  children?: NavButtonRenderFunction;
};

export type CarouselNavState = ComponentState<CarouselNavSlots> & {
  pageCount: number;
  /**
   * False with fewer than two groups or when hidden or disabled. A nav that owns focus as it becomes unavailable stays
   * mounted as a hidden container until that focus moves into the selected group.
   */
  rendered: boolean;
  /** Tracks the group's operable tab and its optional mount autofocus request, including custom templates. */
  registerTab: (index: number, autoFocusTarget?: HTMLButtonElement) => () => void;
  /** Renders the item for one group. */
  renderNavButton: NavButtonRenderFunction;
};

export type CarouselNavContextValues = {
  carouselNav: CarouselNavContextValue;
};
