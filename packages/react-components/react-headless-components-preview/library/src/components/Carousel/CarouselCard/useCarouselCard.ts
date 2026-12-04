'use client';

import * as React from 'react';
import { slot, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import {
  CarouselCardRegistrationContext,
  CarouselSlideCountContext,
  useCarouselCardContext,
  useCarouselItemIndex,
} from '../carouselContext';
import type { CarouselCardProps, CarouselCardState } from './CarouselCard.types';

/**
 * Create the state required to render CarouselCard.
 *
 * The slide stays a focus stop for its position summary. Embedded actions keep their own tab order and keys.
 */
export const useCarouselCard = (props: CarouselCardProps, ref: React.Ref<HTMLDivElement>): CarouselCardState => {
  const { getSlideLabel, slideCount } = useCarouselCardContext();
  const index = useCarouselItemIndex();
  // The viewport's render-time count is correct on the server, before the root learns it in a layout effect.
  const total = React.useContext(CarouselSlideCountContext) ?? slideCount;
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
          'aria-label': getSlideLabel(index + 1, Math.max(total, index + 1)),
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
