'use client';

import * as React from 'react';
import { slot, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { useCarouselPageContext, useCarouselSlideContext } from '../carouselContext';
import type { CarouselCardProps, CarouselCardState } from './CarouselCard.types';

/**
 * Create the state required to render CarouselCard.
 *
 * The slide stays a focus stop for its position and accessible name. Embedded actions keep their own tab order and
 * keys.
 */
export const useCarouselCard = (props: CarouselCardProps, ref: React.Ref<HTMLDivElement>): CarouselCardState => {
  const registerCard = useCarouselPageContext()?.registerCard;
  // A card that can't take focus leaves the panel without a keyboard stop, so it doesn't count.
  const focusable =
    !props.hidden && !(props as { inert?: unknown }).inert && (props.tabIndex === undefined || props.tabIndex >= 0);

  useIsomorphicLayoutEffect(() => (focusable ? registerCard?.() : undefined), [registerCard, focusable]);

  const labelledBy = props['aria-labelledby'];
  const name = props['aria-label'];
  const slide = useCarouselSlideContext();
  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    React.useEffect(() => {
      if (registerCard && !slide && focusable) {
        // eslint-disable-next-line no-console
        console.warn(
          'CarouselCard: this card has no slide position, so no card in the carousel is numbered. The carousel ' +
            'numbers slides only when every child of CarouselViewport is a CarouselPage whose children are ' +
            'CarouselCards, or content like headings and text. Mark custom page and card components with ' +
            'markCarouselPart, or name every card with its position, like "1 of 5".',
        );
      }
    }, [registerCard, slide, focusable]);
  }

  return {
    components: { root: 'div' },
    root: slot.always(
      {
        tabIndex: 0,
        // Localizable, so focus recovery finds cards by `data-carousel-card` instead.
        'aria-roledescription': 'slide',
        ...props,
        // The position is part of the name; `aria-labelledby` replaces it entirely.
        'aria-label': slide && !labelledBy ? slide.getSlideLabel(slide.position, slide.total, name) : name,
        'data-carousel-card': '',
        ref,
        role: 'group',
      },
      { elementType: 'div' },
    ),
  };
};
