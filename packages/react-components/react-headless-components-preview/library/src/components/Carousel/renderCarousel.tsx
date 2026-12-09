/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import { CarouselCardContext, CarouselContext } from './carouselContext';
import type { CarouselContextValues, CarouselSlots, CarouselState } from './Carousel.types';

export const renderCarousel = (state: CarouselState, contextValues: CarouselContextValues): JSXElement => {
  assertSlots<CarouselSlots>(state);
  const { carousel, card } = contextValues;
  // Custom context values may omit `card`, or spread the hook's values and then override `carousel` fields.
  // Use the narrow slice only while it matches the final carousel value; otherwise cards read `carousel`.
  const cardValue =
    card && card.getSlideLabel === carousel.getSlideLabel && card.slideCount === carousel.slideCount ? card : carousel;
  return (
    <CarouselContext.Provider value={carousel}>
      <CarouselCardContext.Provider value={cardValue}>
        <state.root />
      </CarouselCardContext.Provider>
    </CarouselContext.Provider>
  );
};
