'use client';

import * as React from 'react';
import { slot, useMergedRefs } from '@fluentui/react-utilities';
import { toDataAttributeValue } from '../../../utils/toDataAttributeValue';
import { CarouselSlideProvider, useCarouselContext, useCarouselViewportContext } from '../carouselContext';
import type { CarouselSlideContextValue } from '../carouselContext';
import { flattenChildren, inertProps, isCarouselPart, isSlideHidden } from '../carouselUtils';
import { CarouselCard } from '../CarouselCard/CarouselCard';
import type { CarouselPageProps, CarouselPageState } from './CarouselPage.types';

/**
 * Create the state required to render CarouselPage.
 *
 * Applies the carousel-managed page attributes after the consumer's props, so they always win, registers the page's
 * element with the carousel, and gives each direct `CarouselCard` child its slide position.
 */
export const useCarouselPage = (props: CarouselPageProps, ref: React.Ref<HTMLElement>): CarouselPageState => {
  const {
    idPrefix,
    activeIndex,
    requestedIndex,
    pending,
    outgoingIndex,
    paged,
    nav,
    pageCount,
    getPageLabel,
    getSlideLabel,
    registerPage,
  } = useCarouselContext();
  const viewport = useCarouselViewportContext();
  const pageIndex = viewport?.pageIndex;
  // Another page of the same viewport child holds this index: this one is ordinary content.
  const [duplicate, setDuplicate] = React.useState(false);
  const inViewport = pageIndex !== undefined && !duplicate;
  const totalPages = viewport ? viewport.pageCount : pageCount;
  const inactive = inViewport && paged && activeIndex !== pageIndex;
  // Before the parts register, every page is visible; mark the page that will be selected.
  const active = pending ? pageIndex === Math.min(Math.max(0, requestedIndex), totalPages - 1) : !inactive;
  // A tab panel whose slides include no `CarouselCard` becomes a focus stop itself. Cards register after render, so
  // the server markup, which has no tab panels yet, is unaffected.
  const [cardCount, setCardCount] = React.useState(0);
  const registerCard = React.useCallback(() => {
    setCardCount(count => count + 1);
    return () => setCardCount(count => count - 1);
  }, []);

  // Register from the ref, which attaches before any layout effect reads the registry.
  const unregister = React.useRef<(() => void) | undefined>(undefined);
  const registrationRef = React.useCallback(
    (element: HTMLElement | null) => {
      unregister.current?.();
      unregister.current = element && pageIndex !== undefined ? registerPage(pageIndex, element) : undefined;
      if (element && pageIndex !== undefined) {
        setDuplicate(!unregister.current);
      }
    },
    [registerPage, pageIndex],
  );

  const slideOffset = viewport?.slideOffset;
  const slideCount = viewport?.slideCount;
  const slideTotal = viewport?.slideTotal;
  const slides = React.useMemo((): CarouselSlideContextValue[] => {
    if (slideOffset === undefined || slideCount === undefined || slideTotal === undefined) {
      return [];
    }
    return Array.from({ length: slideCount }, (_, i) => ({
      position: slideOffset + i + 1,
      total: slideTotal,
      getSlideLabel,
    }));
  }, [slideOffset, slideCount, slideTotal, getSlideLabel]);
  const { children } = props;
  // Wrap the direct cards the viewport counted with their positions; hidden cards get none. Keys and wrapper types are
  // the same with and without positions, so children don't remount when positions become known or a card hides.
  let positioned = children;
  if (inViewport && children !== undefined && typeof children !== 'function') {
    const flat = flattenChildren(children);
    const wrapped: React.ReactNode[] = [];
    for (let i = 0, card = 0; i < flat.length; i++) {
      const { key, node } = flat[i];
      if (isCarouselPart(node, CarouselCard, 'card')) {
        const slide = isSlideHidden(node) ? undefined : slides[card++];
        wrapped.push(
          <CarouselSlideProvider key={key} value={slide}>
            {node}
          </CarouselSlideProvider>,
        );
      } else {
        wrapped.push(<React.Fragment key={key}>{node}</React.Fragment>);
      }
    }
    positioned = wrapped;
  }

  return {
    components: { root: 'div' },
    registerCard: inViewport ? registerCard : undefined,
    root: slot.always(
      {
        ...props,
        ...(positioned !== children && { children: positioned }),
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
          'data-active': toDataAttributeValue(active),
          'data-incoming': toDataAttributeValue(outgoingIndex !== undefined && activeIndex === pageIndex),
          'data-outgoing': toDataAttributeValue(outgoingIndex === pageIndex),
        }),
        ref: useMergedRefs(ref, registrationRef) as React.Ref<HTMLDivElement>,
      },
      { elementType: 'div' },
    ),
  };
};
