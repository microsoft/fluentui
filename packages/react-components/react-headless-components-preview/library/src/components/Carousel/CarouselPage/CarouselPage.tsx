'use client';

import type { ForwardRefComponent } from '@fluentui/react-utilities';
import { composeComponent } from '../../../utils/composeComponent';
import type { CarouselPageProps } from './CarouselPage.types';
import { renderCarouselPage } from './renderCarouselPage';
import { useCarouselPage } from './useCarouselPage';
import { useCarouselPageContextValues } from './useCarouselPageContextValues';

/**
 * One page of slides. Render one for each direct child of `CarouselViewport`, either directly or from a custom
 * component, with the page's slides as its children. The carousel manages its ids, ARIA and selection state. Outside
 * a viewport it renders a plain `div`.
 */
export const CarouselPage: ForwardRefComponent<CarouselPageProps> = /*#__PURE__*/ composeComponent(
  'CarouselPage',
  useCarouselPage,
  useCarouselPageContextValues,
  renderCarouselPage,
);
