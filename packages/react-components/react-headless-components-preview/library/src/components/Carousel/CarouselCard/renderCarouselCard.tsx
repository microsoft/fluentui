/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import { CarouselSlideProvider } from '../carouselContext';
import type { CarouselCardSlots, CarouselCardState } from './CarouselCard.types';

export const renderCarouselCard = (state: CarouselCardState): JSXElement => {
  assertSlots<CarouselCardSlots>(state);
  // The slide position belongs to this card only.
  return (
    <CarouselSlideProvider value={undefined}>
      <state.root />
    </CarouselSlideProvider>
  );
};
