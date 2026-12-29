'use client';

import * as React from 'react';
import { slot, useIsomorphicLayoutEffect, useMergedRefs } from '@fluentui/react-utilities';
import { toDataAttributeValue } from '../../../utils/toDataAttributeValue';
import { useCarouselContext } from '../carouselContext';
import type { CarouselViewportProps, CarouselViewportState } from './CarouselViewport.types';

/**
 * Create the state required to render CarouselViewport.
 *
 * Groups its children into pages, reports the slide count to `Carousel`, and exposes the live region
 * that announces settled groups.
 */
export const useCarouselViewport = (
  props: CarouselViewportProps,
  ref: React.Ref<HTMLDivElement>,
): CarouselViewportState => {
  const context = useCarouselContext();
  const { groupSize, setSlideCount } = context;
  const { children, ...rest } = props;
  const slides = React.useMemo(() => React.Children.toArray(children), [children]);
  const pages = React.useMemo(
    () =>
      Array.from({ length: Math.ceil(slides.length / groupSize) }, (_, i) =>
        slides.slice(i * groupSize, (i + 1) * groupSize),
      ),
    [slides, groupSize],
  );
  useIsomorphicLayoutEffect(() => setSlideCount(slides.length), [slides.length, setSlideCount]);
  useIsomorphicLayoutEffect(() => () => setSlideCount(0), [setSlideCount]);
  const viewportRef = useMergedRefs(ref, context.viewportRef);
  // A tab panel whose slides include no `CarouselCard` becomes a focus stop itself. Cards register after render, so
  // the server markup, which has no tab panels yet, is unaffected.
  const [cards, setCards] = React.useState<ReadonlySet<number>>(() => new Set());
  const registerCard = React.useCallback((slide: number) => {
    setCards(current => new Set(current).add(slide));
    return () =>
      setCards(current => {
        const next = new Set(current);
        next.delete(slide);
        return next;
      });
  }, []);
  const { nav } = context;

  return {
    components: { root: 'div' },
    root: Object.assign(
      slot.always(
        {
          ...rest,
          ref: viewportRef,
          id: context.viewportId,
          // A static collection has nothing to announce; a paged one announces settled groups unless playing.
          'aria-live': context.paged && !context.playing ? ('polite' as const) : ('off' as const),
          'aria-atomic': context.paged || undefined,
          'aria-busy': context.busy,
        },
        { elementType: 'div' },
      ),
      {
        'data-group-size': groupSize,
        'data-paged': toDataAttributeValue(context.paged),
        'data-buttons': toDataAttributeValue(context.buttons),
        'data-nav': toDataAttributeValue(context.nav),
        'data-transitioning': toDataAttributeValue(context.busy),
        // Set only while transitioning, so page animations can key off the direction of travel.
        'data-direction': context.busy
          ? context.direction === 1
            ? ('next' as const)
            : ('previous' as const)
          : undefined,
      },
    ),
    pages,
    idPrefix: context.idPrefix,
    groupSize,
    activeIndex: context.activeIndex,
    outgoingIndex: context.outgoingIndex,
    paged: context.paged,
    nav,
    focusablePages: pages.map((page, i) => nav && !page.some((_, j) => cards.has(i * groupSize + j))),
    registerCard,
    getPageLabel: context.getPageLabel,
    getSlideLabel: context.getSlideLabel,
  };
};
