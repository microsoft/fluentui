import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';
import type { CarouselName } from '../Carousel.types';

export type CarouselCardSlots = {
  /** A focusable `role="group"` slide card. Accepts arbitrary content. */
  root: Slot<'div'>;
};

export type CarouselCardProps = ComponentProps<CarouselCardSlots> & CarouselName;

export type CarouselCardState = ComponentState<CarouselCardSlots>;
