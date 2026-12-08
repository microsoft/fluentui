/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import { CarouselPageContext } from '../carouselContext';
import type { CarouselPageContextValues, CarouselPageSlots, CarouselPageState } from './CarouselPage.types';

export const renderCarouselPage = (state: CarouselPageState, contextValues: CarouselPageContextValues): JSXElement => {
  assertSlots<CarouselPageSlots>(state);
  return (
    <CarouselPageContext.Provider value={contextValues.carouselPage}>
      <state.root />
    </CarouselPageContext.Provider>
  );
};
