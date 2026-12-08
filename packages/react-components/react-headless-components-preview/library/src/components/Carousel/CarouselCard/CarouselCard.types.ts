import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';

export type CarouselCardSlots = {
  /**
   * A focusable `role="group"` slide card. Accepts arbitrary content. As a direct child of a `CarouselPage` inside
   * `CarouselViewport`, its `aria-label` is `Carousel`'s `getSlideLabel(position, total, ariaLabel)`, like
   * "2 of 5: Meadow"; elsewhere, name it yourself.
   */
  root: Slot<'div'>;
};

export type CarouselCardProps = ComponentProps<CarouselCardSlots>;

export type CarouselCardState = ComponentState<CarouselCardSlots>;
