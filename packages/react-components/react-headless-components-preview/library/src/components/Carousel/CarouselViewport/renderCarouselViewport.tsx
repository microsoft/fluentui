/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import * as React from 'react';
import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import {
  CarouselCardRegistrationContext,
  CarouselItemIndexContext,
  CarouselSlideLabelContext,
} from '../carouselContext';
import type { CarouselViewportSlots, CarouselViewportState } from './CarouselViewport.types';

/** Zero slides render nothing, leaving an empty region. */
export const renderCarouselViewport = (state: CarouselViewportState): JSXElement | null => {
  assertSlots<CarouselViewportSlots>(state);
  const { pages, idPrefix, groupSize, getPageLabel, getSlideLabel, paged, nav } = state;
  if (!pages.length) {
    return null;
  }
  const slideCount = pages.reduce((count, page) => count + page.length, 0);
  return (
    <CarouselCardRegistrationContext.Provider value={state.registerCard}>
      <state.root>
        {pages.map((page, i) => {
          const inactive = paged && state.activeIndex !== i;
          return (
            <div
              key={i}
              id={`${idPrefix}-page-${i + 1}`}
              role={nav ? 'tabpanel' : 'group'}
              aria-label={nav ? undefined : getPageLabel(i + 1, pages.length)}
              aria-labelledby={nav ? `${idPrefix}-tab-${i + 1}` : undefined}
              tabIndex={state.focusablePages[i] ? 0 : undefined}
              aria-hidden={inactive || undefined}
              hidden={inactive}
              ref={node => {
                node?.toggleAttribute('inert', inactive);
              }}
              data-carousel-page=""
              data-active={inactive ? undefined : ''}
              data-incoming={state.outgoingIndex !== undefined && state.activeIndex === i ? '' : undefined}
              data-outgoing={state.outgoingIndex === i ? '' : undefined}
            >
              <div data-carousel-slides="">
                {page.map((child, j) => {
                  const index = i * groupSize + j;
                  return (
                    <CarouselItemIndexContext.Provider
                      key={React.isValidElement(child) && child.key !== null ? child.key : j}
                      value={index}
                    >
                      <CarouselSlideLabelContext.Provider value={getSlideLabel(index + 1, slideCount)}>
                        {child}
                      </CarouselSlideLabelContext.Provider>
                    </CarouselItemIndexContext.Provider>
                  );
                })}
              </div>
            </div>
          );
        })}
      </state.root>
    </CarouselCardRegistrationContext.Provider>
  );
};
