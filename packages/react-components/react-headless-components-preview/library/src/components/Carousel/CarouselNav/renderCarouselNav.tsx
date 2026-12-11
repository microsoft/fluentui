/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import * as React from 'react';
import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import { CarouselNavContext, CarouselNavItemProvider } from '../carouselContext';
import type { CarouselNavContextValues, CarouselNavSlots, CarouselNavState } from './CarouselNav.types';

export const renderCarouselNav = (
  state: CarouselNavState,
  contextValues: CarouselNavContextValues,
): JSXElement | null => {
  assertSlots<CarouselNavSlots>(state);
  if (!state.rendered) {
    return null;
  }
  return (
    <state.root>
      <CarouselNavContext.Provider value={contextValues.carouselNav}>
        {Array.from({ length: state.pageCount }, (_, i) => (
          <React.Fragment key={i}>
            <CarouselNavItemProvider value={i}>{state.renderNavButton(i)}</CarouselNavItemProvider>
          </React.Fragment>
        ))}
      </CarouselNavContext.Provider>
    </state.root>
  );
};
