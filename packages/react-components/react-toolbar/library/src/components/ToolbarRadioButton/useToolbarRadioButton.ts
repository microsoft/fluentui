'use client';

import type * as React from 'react';
import { useEventCallback } from '@fluentui/react-utilities';
import { useToggleButtonBase_unstable } from '@fluentui/react-button';
import { useToolbarContext_unstable } from '../Toolbar/ToolbarContext';
import type {
  ToolbarRadioButtonProps,
  ToolbarRadioButtonState,
  ToolbarRadioButtonBaseProps,
  ToolbarRadioButtonBaseState,
} from './ToolbarRadioButton.types';

/**
 * Given user props, defines default props for the RadioButton, calls useButtonState and useChecked, and returns
 * processed state.
 * @param props - User provided props to the RadioButton component.
 * @param ref - User provided ref to be passed to the RadioButton component.
 */
export const useToolbarRadioButton_unstable = (
  props: ToolbarRadioButtonProps,
  ref: React.Ref<HTMLButtonElement | HTMLAnchorElement>,
): ToolbarRadioButtonState => {
  const contextSize = useToolbarContext_unstable(ctx => ctx.size);
  const { appearance = 'subtle', size = contextSize, ...baseProps } = props;
  const state = useToolbarRadioButtonBase_unstable(baseProps, ref);

  return {
    ...state,
    appearance,
    size,
    shape: 'rounded',
  };
};

/**
 * Base hook that builds Toolbar RadioButton state for behavior and structure only.
 * It does not provide any design-related defaults.
 *
 * @internal
 * @param props - User provided props to the RadioButton component.
 * @param ref - User provided ref to be passed to the RadioButton component.
 */
export const useToolbarRadioButtonBase_unstable = (
  props: ToolbarRadioButtonBaseProps,
  ref: React.Ref<HTMLButtonElement | HTMLAnchorElement>,
): ToolbarRadioButtonBaseState => {
  const handleRadio = useToolbarContext_unstable(ctx => ctx.handleRadio);
  const checked = useToolbarContext_unstable(ctx => !!ctx.checkedValues[props.name]?.includes(props.value));

  const { onClick: onClickOriginal } = props;
  const toggleButtonState = useToggleButtonBase_unstable(
    { checked, role: 'radio', 'aria-checked': checked, ...props },
    ref,
  );
  const state: ToolbarRadioButtonBaseState = {
    ...toggleButtonState,
    name: props.name,
    value: props.value,
  };

  const handleOnClick = useEventCallback(
    (e: React.MouseEvent<HTMLButtonElement, MouseEvent> & React.MouseEvent<HTMLAnchorElement, MouseEvent>) => {
      if (state.disabled || state.disabledFocusable) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      handleRadio?.(e, state.name, state.value, state.checked);
      onClickOriginal?.(e);
    },
  );
  // eslint-disable-next-line react-hooks/immutability
  state.root['aria-pressed'] = undefined;
  // eslint-disable-next-line react-hooks/immutability
  state.root.onClick = handleOnClick;

  return state;
};
