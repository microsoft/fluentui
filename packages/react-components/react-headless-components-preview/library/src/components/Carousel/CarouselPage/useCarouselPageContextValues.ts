'use client';

import * as React from 'react';
import type { CarouselPageContextValue } from '../carouselContext';
import type { CarouselPageContextValues, CarouselPageState } from './CarouselPage.types';

export const useCarouselPageContextValues = (state: CarouselPageState): CarouselPageContextValues => {
  const { registerCard } = state;
  const carouselPage: CarouselPageContextValue = React.useMemo(() => ({ registerCard }), [registerCard]);
  return { carouselPage };
};
