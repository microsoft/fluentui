/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import type { CarouselViewportSlots, CarouselViewportState } from './CarouselViewport.types';

/** Zero pages render nothing, leaving an empty region. */
export const renderCarouselViewport = (state: CarouselViewportState): JSXElement | null => {
  assertSlots<CarouselViewportSlots>(state);

  return state.root.children ? <state.root /> : null;
};
