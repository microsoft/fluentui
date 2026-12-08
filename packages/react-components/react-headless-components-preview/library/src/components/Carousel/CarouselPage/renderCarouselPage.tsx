/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import { CarouselPageContext, CarouselViewportProvider } from '../carouselContext';
import type { CarouselPageContextValues, CarouselPageSlots, CarouselPageState } from './CarouselPage.types';

export const renderCarouselPage = (state: CarouselPageState, contextValues: CarouselPageContextValues): JSXElement => {
  assertSlots<CarouselPageSlots>(state);
  // The page's position belongs to this page only: a `CarouselPage` nested inside it is an ordinary element.
  return (
    <CarouselViewportProvider value={undefined}>
      <CarouselPageContext.Provider value={contextValues.carouselPage}>
        <state.root />
      </CarouselPageContext.Provider>
    </CarouselViewportProvider>
  );
};
