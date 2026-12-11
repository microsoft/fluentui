/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import {
  CarouselContext,
  CarouselPageContext,
  CarouselSlideProvider,
  CarouselViewportProvider,
} from './carouselContext';
import type { CarouselContextValues, CarouselSlots, CarouselState } from './Carousel.types';

export const renderCarousel = (state: CarouselState, contextValues: CarouselContextValues): JSXElement => {
  assertSlots<CarouselSlots>(state);
  // A carousel nested in another's page starts outside any viewport, page or slide of its own.
  return (
    <CarouselContext.Provider value={contextValues.carousel}>
      <CarouselViewportProvider value={undefined}>
        <CarouselPageContext.Provider value={undefined}>
          <CarouselSlideProvider value={undefined}>
            <state.root />
          </CarouselSlideProvider>
        </CarouselPageContext.Provider>
      </CarouselViewportProvider>
    </CarouselContext.Provider>
  );
};
