import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';
import type { CarouselPageContextValue } from '../carouselContext';

export type CarouselPageSlots = {
  /**
   * One page of slides. Inside `CarouselViewport`, its `id`, `role`, `aria-label`, `aria-labelledby`, `tabIndex`,
   * `aria-hidden`, `hidden`, `inert`, `data-carousel-page`, `data-active`, `data-incoming` and `data-outgoing` are
   * managed by the carousel and replace any supplied value.
   */
  root: Slot<'div', 'section' | 'article'>;
};

export type CarouselPageProps = ComponentProps<CarouselPageSlots>;

export type CarouselPageState = ComponentState<CarouselPageSlots> & {
  /** Registers a focusable `CarouselCard`, while the page is inside a `CarouselViewport`. */
  registerCard: (() => () => void) | undefined;
};

export type CarouselPageContextValues = {
  carouselPage: CarouselPageContextValue;
};
