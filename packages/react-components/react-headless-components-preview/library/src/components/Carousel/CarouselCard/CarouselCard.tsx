'use client';

import type { ForwardRefComponent } from '@fluentui/react-utilities';
import { composeComponent } from '../../../utils/composeComponent';
import type { CarouselCardProps } from './CarouselCard.types';
import { renderCarouselCard } from './renderCarouselCard';
import { useCarouselCard } from './useCarouselCard';

/** One slide card inside `CarouselPage`, named with its position among all of the carousel's slides. */
export const CarouselCard: ForwardRefComponent<CarouselCardProps> = /*#__PURE__*/ composeComponent(
  'CarouselCard',
  useCarouselCard,
  renderCarouselCard,
);
