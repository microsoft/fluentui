/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import { CarouselCardContext, CarouselContext } from './carouselContext';
import type { CarouselContextValues, CarouselSlots, CarouselState } from './Carousel.types';

export const renderCarousel = (state: CarouselState, contextValues: CarouselContextValues): JSXElement => {
  assertSlots<CarouselSlots>(state);
  return (
    <CarouselContext.Provider value={contextValues.carousel}>
      <CarouselCardContext.Provider value={contextValues.card}>
        <state.root />
      </CarouselCardContext.Provider>
    </CarouselContext.Provider>
  );
};
