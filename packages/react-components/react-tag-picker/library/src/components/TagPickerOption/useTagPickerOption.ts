'use client';

import type * as React from 'react';
import { slot } from '@fluentui/react-utilities';
import { useOption_unstable } from '@fluentui/react-combobox';
import type { TagPickerOptionProps, TagPickerOptionState } from './TagPickerOption.types';

/**
 * Create the state required to render TagPickerOption.
 *
 * The returned state can be modified with hooks such as useTagPickerOptionStyles_unstable,
 * before being passed to renderTagPickerOption_unstable.
 *
 * @param props - props from this instance of TagPickerOption
 * @param ref - reference to root HTMLDivElement of TagPickerOption
 */
export const useTagPickerOption_unstable = (
  props: TagPickerOptionProps,
  ref: React.Ref<HTMLDivElement>,
): TagPickerOptionState => {
  // `media` and `secondaryContent` are TagPickerOption slots: keep them out of the option root.
  const { media, secondaryContent, ...optionProps } = props;
  const optionState = useOption_unstable(optionProps, ref);
  const state: TagPickerOptionState = {
    components: {
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      ...optionState.components,
      media: 'div',
      secondaryContent: 'span',
    },
    media: slot.optional(media, {
      elementType: 'div',
    }),
    secondaryContent: slot.optional(secondaryContent, {
      elementType: 'span',
    }),
    root: slot.always(
      {
        ...optionState.root,
        role: 'option',
        'aria-selected': props['aria-selected'] ?? optionState.selected,
        'aria-checked': props['aria-checked'],
      },
      {
        elementType: 'div',
      },
    ),
  };

  return state;
};
