'use client';

import type * as React from 'react';
import { useRadioGroupBase_unstable } from '@fluentui/react-radio';
import type { RadioGroupProps, RadioGroupState } from './RadioGroup.types';
import { toDataAttributeValue } from '../../utils';

export const useRadioGroup = (props: RadioGroupProps, ref: React.Ref<HTMLDivElement>): RadioGroupState => {
  // `layout` is not a valid attribute on the root `div`, it is shared with the radios through context.
  const { layout = 'vertical', ...baseProps } = props;
  const state = useRadioGroupBase_unstable(baseProps, ref);
  const ariaInvalid = state.root['aria-invalid'];
  return {
    ...state,
    layout,
    root: {
      ...state.root,
      'data-disabled': toDataAttributeValue(state.disabled),
      'data-invalid': toDataAttributeValue(ariaInvalid === true || ariaInvalid === 'true'),
      'data-orientation': layout === 'vertical' ? 'vertical' : 'horizontal',
    },
  };
};
