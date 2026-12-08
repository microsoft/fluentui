'use client';

import * as React from 'react';
import { slot } from '@fluentui/react-utilities';
import { toDataAttributeValue } from '../../../utils/toDataAttributeValue';
import { useCarouselContext, useCarouselViewportContext } from '../carouselContext';
import { inertProps } from '../carouselUtils';
import type { CarouselPageProps, CarouselPageState } from './CarouselPage.types';

/**
 * Create the state required to render CarouselPage.
 *
 * Applies the carousel-managed page attributes after the consumer's props, so they always win.
 */
export const useCarouselPage = (props: CarouselPageProps, ref: React.Ref<HTMLElement>): CarouselPageState => {
  const { idPrefix, activeIndex, outgoingIndex, paged, nav, pageCount, getPageLabel } = useCarouselContext();
  const viewport = useCarouselViewportContext();
  const pageIndex = viewport?.pageIndex;
  const inViewport = pageIndex !== undefined;
  const inactive = inViewport && paged && activeIndex !== pageIndex;
  // A tab panel whose slides include no `CarouselCard` becomes a focus stop itself. Cards register after render, so
  // the server markup, which has no tab panels yet, is unaffected.
  const [cardCount, setCardCount] = React.useState(0);
  const registerCard = React.useCallback(() => {
    setCardCount(count => count + 1);
    return () => setCardCount(count => count - 1);
  }, []);
  const totalPages = viewport ? viewport.pageCount : pageCount;

  return {
    components: { root: 'div' },
    registerCard: inViewport ? registerCard : undefined,
    root: slot.always(
      {
        ...props,
        ...(inViewport && {
          id: `${idPrefix}-page-${pageIndex + 1}`,
          role: nav ? ('tabpanel' as const) : ('group' as const),
          'aria-label': nav ? undefined : getPageLabel(pageIndex + 1, totalPages),
          'aria-labelledby': nav ? `${idPrefix}-tab-${pageIndex + 1}` : undefined,
          'aria-hidden': inactive || undefined,
          hidden: inactive,
          ...inertProps(inactive),
          tabIndex: nav && cardCount === 0 ? 0 : undefined,
          'data-carousel-page': '',
          'data-active': toDataAttributeValue(!inactive),
          'data-incoming': toDataAttributeValue(outgoingIndex !== undefined && activeIndex === pageIndex),
          'data-outgoing': toDataAttributeValue(outgoingIndex === pageIndex),
        }),
        ref: ref as React.Ref<HTMLDivElement>,
      },
      { elementType: 'div' },
    ),
  };
};
