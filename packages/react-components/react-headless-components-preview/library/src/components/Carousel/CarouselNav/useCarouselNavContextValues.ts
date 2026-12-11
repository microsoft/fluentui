'use client';

import * as React from 'react';
import type { CarouselNavContextValue } from '../carouselContext';
import type { CarouselNavContextValues, CarouselNavState } from './CarouselNav.types';

export const useCarouselNavContextValues = (state: CarouselNavState): CarouselNavContextValues => {
  const { registerTab } = state;
  const carouselNav: CarouselNavContextValue = React.useMemo(() => ({ registerTab }), [registerTab]);

  return { carouselNav };
};
