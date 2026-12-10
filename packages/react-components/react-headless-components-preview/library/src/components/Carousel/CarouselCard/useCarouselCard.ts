'use client';

import * as React from 'react';
import { slot, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { CarouselCardRegistrationContext, CarouselSlideLabelContext, useCarouselItemIndex } from '../carouselContext';
import type { CarouselCardProps, CarouselCardState } from './CarouselCard.types';

/**
 * Create the state required to render CarouselCard.
 *
 * The slide stays a focus stop for its position summary. Embedded actions keep their own tab order and keys.
 */
export const useCarouselCard = (props: CarouselCardProps, ref: React.Ref<HTMLDivElement>): CarouselCardState => {
  // The viewport renders the finished label, so a card re-renders only when its own label changes. Its render-time
  // slide count is also correct on the server, before the root learns it in a layout effect.
  const label = React.useContext(CarouselSlideLabelContext);
  const index = useCarouselItemIndex();
  const registerCard = React.useContext(CarouselCardRegistrationContext);
  // A card that can't take focus leaves the panel without a keyboard stop, so it doesn't count.
  const focusable =
    !props.hidden && !(props as { inert?: unknown }).inert && (props.tabIndex === undefined || props.tabIndex >= 0);
  useIsomorphicLayoutEffect(() => (focusable ? registerCard?.(index) : undefined), [registerCard, index, focusable]);
  return {
    components: { root: 'div' },
    root: Object.assign(
      slot.always(
        {
          'aria-label': label,
          tabIndex: 0,
          // Localizable, so focus recovery finds cards by `data-carousel-card` instead.
          'aria-roledescription': 'slide',
          ...props,
          ref,
          role: 'group',
        },
        { elementType: 'div' },
      ),
      { 'data-carousel-card': '' },
    ),
  };
};
