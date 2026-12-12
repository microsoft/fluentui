'use client';

import type * as React from 'react';
import { useSliderBase_unstable } from '@fluentui/react-slider';

import type { SliderProps, SliderState } from './Slider.types';
import { toDataAttributeValue } from '../../utils';

/**
 * Returns the state for a Slider component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderSlider`.
 */
export const useSlider = (props: SliderProps, ref: React.Ref<HTMLInputElement>): SliderState => {
  const state: SliderState = useSliderBase_unstable(props, ref);

  // Set data attributes for disabled and vertical states to simplify styling of these states.
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-disabled'] = toDataAttributeValue(state.disabled);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-orientation'] = state.vertical ? 'vertical' : 'horizontal';
  // Only `true` marks the control invalid, `grammar` and `spelling` are not a validation failure.
  const ariaInvalid = state.input['aria-invalid'];
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-invalid'] = toDataAttributeValue(ariaInvalid === true || ariaInvalid === 'true');

  return state;
};
