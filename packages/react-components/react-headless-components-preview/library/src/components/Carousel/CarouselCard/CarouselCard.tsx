'use client';

import type { ForwardRefComponent } from '@fluentui/react-utilities';
import { composeComponent } from '../../../utils/composeComponent';
import type { CarouselCardProps } from './CarouselCard.types';
import { renderCarouselCard } from './renderCarouselCard';
import { useCarouselCard } from './useCarouselCard';

/** One slide card inside `CarouselPage`. Provide `aria-label` or `aria-labelledby`. */
export const CarouselCard: ForwardRefComponent<CarouselCardProps> = /*#__PURE__*/ composeComponent(
  'CarouselCard',
  useCarouselCard,
  renderCarouselCard,
);
