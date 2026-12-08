'use client';

import * as React from 'react';
import { slot, useIsomorphicLayoutEffect, useMergedRefs } from '@fluentui/react-utilities';
import { toDataAttributeValue } from '../../../utils/toDataAttributeValue';
import { CarouselViewportProvider, useCarouselContext } from '../carouselContext';
import { flattenChildren } from '../carouselUtils';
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
  const { viewportRef, viewportId, paged, playing, busy, buttons, nav, direction, setPageCount } = useCarouselContext();
  const { children, ...rest } = props;

  const pages = React.useMemo(() => flattenChildren(children), [children]);
  const pageCount = pages.length;
  const pageContexts = React.useMemo(
    () => Array.from({ length: pageCount }, (_, pageIndex) => ({ pageCount, pageIndex })),
    [pageCount],
  );

  useIsomorphicLayoutEffect(() => setPageCount(pageCount), [pageCount, setPageCount]);

  useIsomorphicLayoutEffect(() => () => setPageCount(0), [setPageCount]);

  return {
    components: { root: 'div' },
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
        'aria-atomic': paged || undefined,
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
