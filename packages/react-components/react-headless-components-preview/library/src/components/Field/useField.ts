'use client';

import type * as React from 'react';
import { useFieldBase_unstable } from '@fluentui/react-field';

import type { FieldProps, FieldState } from './Field.types';
import { toDataAttributeValue } from '../../utils';

/**
 * Returns the state for a Field component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderField`.
 */
export const useField = (props: FieldProps, ref: React.Ref<HTMLDivElement>): FieldState => {
  const state: FieldState = useFieldBase_unstable(props, ref);

  // eslint-disable-next-line react-hooks/immutability
  state.root['data-validation-state'] = state.validationState;
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-required'] = toDataAttributeValue(state.required);

  if (state.validationMessageIcon) {
    state.validationMessageIcon['aria-hidden'] ??= true;
  }

  if (state.label) {
    // Headless renders a plain <label>, which has no `required` attribute. The root carries data-required.
    // eslint-disable-next-line react-hooks/immutability
    state.label.required = undefined;
  }

  return state;
};
