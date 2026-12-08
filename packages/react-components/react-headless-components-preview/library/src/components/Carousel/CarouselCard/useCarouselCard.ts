'use client';

import * as React from 'react';
import { slot, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { useCarouselPageContext } from '../carouselContext';
import type { CarouselCardProps, CarouselCardState } from './CarouselCard.types';

/**
 * Create the state required to render CarouselCard.
 *
 * The slide stays a focus stop for its accessible name. Embedded actions keep their own tab order and keys.
 */
export const useCarouselCard = (props: CarouselCardProps, ref: React.Ref<HTMLDivElement>): CarouselCardState => {
  const registerCard = useCarouselPageContext()?.registerCard;
  // A card that can't take focus leaves the panel without a keyboard stop, so it doesn't count.
  const focusable =
    !props.hidden && !(props as { inert?: unknown }).inert && (props.tabIndex === undefined || props.tabIndex >= 0);

  useIsomorphicLayoutEffect(() => (focusable ? registerCard?.() : undefined), [registerCard, focusable]);

  return {
    components: { root: 'div' },
    root: slot.always(
      {
        tabIndex: 0,
        // Localizable, so focus recovery finds cards by `data-carousel-card` instead.
        'aria-roledescription': 'slide',
        'data-carousel-card': '',
        ...props,
        ref,
        role: 'group',
      },
      { elementType: 'div' },
    ),
  };
};
