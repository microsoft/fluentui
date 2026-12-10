'use client';

import type * as React from 'react';
import { useCheckboxBase_unstable } from '@fluentui/react-checkbox';
import type { CheckboxProps, CheckboxState } from './Checkbox.types';
import { toDataAttributeValue } from '../../utils';

/**
 * Create the state required to render Checkbox.
 *
 * The returned state can be modified with hooks,
 * before being passed to renderCheckbox_unstable.
 *
 * @param props - props from this instance of Checkbox
 * @param ref - reference to root HTMLInputElement of Checkbox
 */
export const useCheckbox = (props: CheckboxProps, ref: React.Ref<HTMLInputElement>): CheckboxState => {
  const state: CheckboxState = useCheckboxBase_unstable(props, ref);

  // Set data attributes for disabled and checked states to simplify styling of these states.
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-disabled'] = toDataAttributeValue(state.disabled);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-checked'] = toDataAttributeValue(state.checked);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-label-position'] = state.labelPosition;
  // Only `true` marks the control invalid, `grammar` and `spelling` are not a validation failure.
  const ariaInvalid = state.input['aria-invalid'];
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-invalid'] = toDataAttributeValue(ariaInvalid === true || ariaInvalid === 'true');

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
