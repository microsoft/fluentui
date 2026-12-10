'use client';

import type * as React from 'react';
import { useRadioBase_unstable } from '@fluentui/react-radio';

import type { RadioProps, RadioState } from './Radio.types';
import { toDataAttributeValue } from '../../../utils';

/**
 * Returns the state for a Radio component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderRadio`.
 */
export const useRadio = (props: RadioProps, ref: React.Ref<HTMLInputElement>): RadioState => {
  const state: RadioState = useRadioBase_unstable(props, ref);

  // Set data attribute for disabled state to simplify styling.
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-disabled'] = toDataAttributeValue(state.input.disabled);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-label-position'] = state.labelPosition;

  if (state.label) {
    // Headless renders a plain <label>, which has no `disabled` or `required` attributes. The root carries
    // data-disabled, and the input carries `required`.
    // eslint-disable-next-line react-hooks/immutability
    state.label.disabled = undefined;
    // eslint-disable-next-line react-hooks/immutability
    state.label.required = undefined;
  }

  return state;
};
