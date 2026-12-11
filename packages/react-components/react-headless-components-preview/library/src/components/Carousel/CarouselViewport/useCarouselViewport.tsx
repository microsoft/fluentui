'use client';

import * as React from 'react';
import { slot, useIsomorphicLayoutEffect, useMergedRefs } from '@fluentui/react-utilities';
import { toDataAttributeValue } from '../../../utils/toDataAttributeValue';
import { CarouselViewportProvider, useCarouselContext } from '../carouselContext';
import type { CarouselViewportContextValue } from '../carouselContext';
import { countStaticSlides, flattenChildren } from '../carouselUtils';
import { CarouselPage } from '../CarouselPage/CarouselPage';
import { CarouselCard } from '../CarouselCard/CarouselCard';
import type { CarouselViewportProps, CarouselViewportState } from './CarouselViewport.types';

/**
 * Create the state required to render CarouselViewport.
 *
 * Treats each child (fragments flattened) as one page, reports the page count to `Carousel`, and exposes the live
 * region that announces settled pages.
 */
export const useCarouselViewport = (
  props: CarouselViewportProps,
  ref: React.Ref<HTMLDivElement>,
): CarouselViewportState => {
  const { viewportRef, viewportId, paged, playing, busy, buttons, nav, direction, setPageCount, getPage } =
    useCarouselContext();
  const { children, ...rest } = props;

  const pages = React.useMemo(() => flattenChildren(children), [children]);
  const pageCount = pages.length;
  // Slide positions are known while rendering, on the server too, when each page's slides are visible here.
  const slideCounts = React.useMemo(
    () => pages.map(page => countStaticSlides(page.node, CarouselPage, CarouselCard)),
    [pages],
  );
  // A primitive key keeps the page contexts stable while only the page elements change.
  const slideCountKey = slideCounts.map(count => count ?? '?').join(',');
  const pageContexts = React.useMemo((): CarouselViewportContextValue[] => {
    const counts = pageCount ? slideCountKey.split(',').map(count => (count === '?' ? undefined : Number(count))) : [];
    const known = counts.every(count => count !== undefined);
    const slideTotal = known ? counts.reduce<number>((sum, count) => sum + (count ?? 0), 0) : undefined;
    const values: CarouselViewportContextValue[] = [];
    for (let pageIndex = 0, offset = 0; pageIndex < counts.length; offset += counts[pageIndex] ?? 0, pageIndex++) {
      values.push({
        pageCount,
        pageIndex,
        slideOffset: known ? offset : undefined,
        slideCount: known ? counts[pageIndex] : undefined,
        slideTotal,
      });
    }
    return values;
  }, [pageCount, slideCountKey]);

  useIsomorphicLayoutEffect(() => setPageCount(pageCount), [pageCount, setPageCount]);

  useIsomorphicLayoutEffect(() => () => setPageCount(0), [setPageCount]);

  if (process.env.NODE_ENV !== 'production') {
    // Pages register from their refs, which attach before this effect runs.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useIsomorphicLayoutEffect(() => {
      const missing = pages.findIndex((_, pageIndex) => !getPage(pageIndex));
      if (missing !== -1) {
        // eslint-disable-next-line no-console
        console.warn(
          `CarouselViewport: child ${
            missing + 1
          } of ${pageCount} renders no CarouselPage. It still counts as a page, ` +
            'but the carousel can neither hide it nor link it to its tab. Render one CarouselPage for each child.',
        );
      }
    }, [pages, pageCount, getPage]);
  }

  return {
    components: { root: 'div' },
    pageCount,
    root: slot.always(
      {
        ...rest,
        children: pages.map((page, pageIndex) => (
          <CarouselViewportProvider key={page.key} value={pageContexts[pageIndex]}>
            {page.node}
          </CarouselViewportProvider>
        )),
        ref: useMergedRefs(ref, viewportRef),
        id: viewportId,
        // A static collection has nothing to announce; a paged one announces settled pages unless playing.
        'aria-live': paged && !playing ? ('polite' as const) : ('off' as const),
        'aria-busy': busy,
        'data-paged': toDataAttributeValue(paged),
        'data-buttons': toDataAttributeValue(buttons),
        'data-nav': toDataAttributeValue(nav),
        'data-transitioning': toDataAttributeValue(busy),
        // Set only while transitioning, so page animations can key off the direction of travel.
        'data-direction': busy ? (direction === 1 ? ('next' as const) : ('previous' as const)) : undefined,
      },
      { elementType: 'div' },
    ),
  };
};
