'use client';

import type * as React from 'react';
import { useActiveDescendantContext } from '@fluentui/react-aria';
import type {
  TagPickerButtonBaseProps,
  TagPickerButtonBaseState,
  TagPickerButtonProps,
  TagPickerButtonState,
} from './TagPickerButton.types';
import { useTagPickerContext_unstable } from '../../contexts/TagPickerContext';
import { useButtonTriggerSlot, useSelectOptionOnMoveFocus } from '@fluentui/react-combobox';
import { useMergedRefs } from '@fluentui/react-utilities';
import { useTabsterEscapeIgnore } from '../../utils/useTabsterEscapeIgnore';

/**
 * Create the base state required to render TagPickerButton, without design-only props.
 *
 * @param props - props from this instance of TagPickerButton (without size, appearance)
 * @param ref - reference to root HTMLButtonElement of TagPickerButton
 */
export const useTagPickerButtonBase_unstable = (
  props: TagPickerButtonBaseProps,
  ref: React.Ref<HTMLButtonElement>,
): TagPickerButtonBaseState => {
  const { controller: activeDescendantController } = useActiveDescendantContext();
  const triggerRef = useTagPickerContext_unstable(ctx => ctx.triggerRef);
  const open = useTagPickerContext_unstable(ctx => ctx.open);
  const value = useTagPickerContext_unstable(ctx => ctx.value);
  const hasSelectedOption = useTagPickerContext_unstable(ctx => ctx.selectedOptions.length > 0);
  const popoverId = useTagPickerContext_unstable(ctx => ctx.popoverId);
  const getOptionById = useTagPickerContext_unstable(ctx => ctx.getOptionById);
  const selectOption = useTagPickerContext_unstable(ctx => ctx.selectOption);
  const multiselect = useTagPickerContext_unstable(ctx => ctx.selectionMode === 'multiselect');
  const setHasFocus = useTagPickerContext_unstable(ctx => ctx.setHasFocus);
  const setOpen = useTagPickerContext_unstable(ctx => ctx.setOpen);
  const contextDisabled = useTagPickerContext_unstable(ctx => ctx.disabled);
  const buttonProps = { ...props, disabled: contextDisabled || props.disabled };

  // casting is required here as triggerRef can either be button or input,
  // but in this case we can assure it's a button
  const root = useButtonTriggerSlot(buttonProps, triggerRef as React.RefObject<HTMLButtonElement>, {
    activeDescendantController,
    defaultProps: {
      type: 'button',
      tabIndex: 0,
      children:
        value ||
        // @ts-expect-error - FIXME: TS2339: Property 'placeholder' does not exist on type 'TagPickerButtonBaseProps'
        props.placeholder,
      'aria-controls': open ? popoverId : undefined,
      ref,
    },
    state: {
      getOptionById,
      open,
      selectOption,
      setHasFocus,
      setOpen,
      multiselect,
    },
  });

  return {
    components: {
      root: 'button',
    },
    root,
    hasSelectedOption,
  };
};

/**
 * Create the state required to render TagPickerButton.
 *
 * The returned state can be modified with hooks such as useTagPickerButtonStyles_unstable,
 * before being passed to renderTagPickerButton_unstable.
 *
 * @param props - props from this instance of TagPickerButton
 * @param ref - reference to root HTMLButtonElement of TagPickerButton
 */
export const useTagPickerButton_unstable = (
  props: TagPickerButtonProps,
  ref: React.Ref<HTMLButtonElement>,
): TagPickerButtonState => {
  const baseState = useTagPickerButtonBase_unstable(props, ref);
  const open = useTagPickerContext_unstable(ctx => ctx.open);
  const size = useTagPickerContext_unstable(ctx => ctx.size);
  const getOptionById = useTagPickerContext_unstable(ctx => ctx.getOptionById);
  const selectOption = useTagPickerContext_unstable(ctx => ctx.selectOption);
  const multiselect = useTagPickerContext_unstable(ctx => ctx.selectionMode === 'multiselect');
  const { controller: activeDescendantController } = useActiveDescendantContext();
  const selectOptionOnMoveFocusRef = useSelectOptionOnMoveFocus<HTMLButtonElement>({
    activeDescendantController,
    getOptionById,
    multiselect,
    open,
    selectOption,
  });
  const rootRef = useMergedRefs(baseState.root.ref, selectOptionOnMoveFocusRef);

  return {
    ...baseState,
    size,
    root: {
      ...useTabsterEscapeIgnore(baseState.root, open),
      ...baseState.root,
      ref: rootRef,
    },
  };
};
