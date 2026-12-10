'use client';

import type * as React from 'react';
import { mergeCallbacks, useControllableState } from '@fluentui/react-utilities';
import { useSwitchBase_unstable } from '@fluentui/react-switch';

import type { SwitchProps, SwitchState } from './Switch.types';
import { toDataAttributeValue } from '../../utils';

/**
 * Returns the state for a Switch component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderSwitch`.
 */
export const useSwitch = (props: SwitchProps, ref: React.Ref<HTMLInputElement>): SwitchState => {
  const state: SwitchState = useSwitchBase_unstable(props, ref);

  const [checked, setChecked] = useControllableState({
    state: state.input.checked,
    defaultState: state.input.defaultChecked,
    initialState: false,
  });

  // eslint-disable-next-line react-hooks/immutability
  state.input.onChange = mergeCallbacks(state.input.onChange, (ev: React.ChangeEvent<HTMLInputElement>) =>
    setChecked(ev.currentTarget.checked),
  );

  // Set data attributes for disabled, disabledFocusable, and checked states to simplify styling.
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-disabled'] = toDataAttributeValue(state.input.disabled || state.disabledFocusable);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-disabled-focusable'] = toDataAttributeValue(state.disabledFocusable);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-checked'] = toDataAttributeValue(checked);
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
