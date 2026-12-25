'use client';

import type * as React from 'react';
import { useEventCallback } from '@fluentui/react-utilities';
import { ArrowLeft, ArrowRight, Backspace } from '@fluentui/keyboard-keys';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useTagPickerContext_unstable, useTagPickerInputBase_unstable } from '@fluentui/react-tag-picker';

import type { TagPickerInputProps, TagPickerInputState } from './TagPickerInput.types';
import { toDataAttributeValue } from '../../../utils';
import { focusLastTag } from '../../../utils/tagFocusUtils';

/**
 * Returns the state for a headless TagPickerInput.
 */
export const useTagPickerInput = (
  props: TagPickerInputProps,
  ref: React.Ref<HTMLInputElement>,
): TagPickerInputState => {
  const tagPickerGroupRef = useTagPickerContext_unstable(ctx => ctx.tagPickerGroupRef);
  const { dir } = useFluent();
  // The key that moves back from the input start, to the last tag, in reading order.
  const previousKey = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const onKeyDown = useEventCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    props.onKeyDown?.(event);
    if (
      (event.key === previousKey || event.key === Backspace) &&
      event.currentTarget.selectionStart === 0 &&
      event.currentTarget.selectionEnd === 0 &&
      tagPickerGroupRef.current
    ) {
      focusLastTag(tagPickerGroupRef.current);
    }
  });

  const state: TagPickerInputState = useTagPickerInputBase_unstable({ ...props, onKeyDown }, ref);

  // eslint-disable-next-line react-hooks/immutability -- decorate base state with data-* attribute
  state.root['data-disabled'] = toDataAttributeValue(state.disabled);

  return state;
};
