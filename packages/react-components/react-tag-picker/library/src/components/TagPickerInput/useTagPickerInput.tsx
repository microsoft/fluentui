'use client';

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import type {
  TagPickerInputBaseProps,
  TagPickerInputBaseState,
  TagPickerInputProps,
  TagPickerInputState,
} from './TagPickerInput.types';
import { useActiveDescendantContext } from '@fluentui/react-aria';
import { useTagPickerContext_unstable } from '../../contexts/TagPickerContext';
import { useMergedRefs, useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { ArrowLeft, Backspace, Enter, Space } from '@fluentui/keyboard-keys';
import { useInputTriggerSlot, useSelectOptionOnMoveFocus } from '@fluentui/react-combobox';
import { useFieldControlProps_unstable } from '@fluentui/react-field';
import { tagPickerInputCSSRules } from '../../utils/tokens';
import { useFocusFinders } from '@fluentui/react-tabster';
import { useTabsterEscapeIgnore } from '../../utils/useTabsterEscapeIgnore';

const noopClearSelection = () => undefined;

/**
 * Create the base state required to render TagPickerInput, without design-only props.
 * The Base hook omits Tabster-driven focus management; consumers can re-add it via the
 * styled wrapper {@link useTagPickerInput_unstable} or by composing their own keydown handler.
 *
 * @param props - props from this instance of TagPickerInput (without appearance)
 * @param ref - reference to root HTMLInputElement of TagPickerInput
 */
export const useTagPickerInputBase_unstable = (
  props: TagPickerInputBaseProps,
  ref: React.Ref<HTMLInputElement>,
): TagPickerInputBaseState => {
  // NOTE: `supportsSize` is intentionally not used here. `TagPickerInput` has no `size` prop, its size comes from
  // `TagPickerContext` and uses a different scale (`'medium' | 'large' | 'extra-large'`) than `Field` size.
  const {
    clearable: _clearable,
    // `input` is a void element and cannot have inner HTML
    dangerouslySetInnerHTML: _dangerouslySetInnerHTML,
    ...fieldProps
  } = useFieldControlProps_unstable(props, {
    supportsLabelFor: true,
    supportsRequired: true,
  });
  const { controller: activeDescendantController } = useActiveDescendantContext();
  const contextDisabled = useTagPickerContext_unstable(ctx => ctx.disabled);

  const triggerRef = useTagPickerContext_unstable(ctx => ctx.triggerRef as React.RefObject<HTMLInputElement>);
  const selectedOptions = useTagPickerContext_unstable(ctx => ctx.selectedOptions);
  const setValue = useTagPickerContext_unstable(ctx => ctx.setValue);
  const setOpen = useTagPickerContext_unstable(ctx => ctx.setOpen);
  const setHasFocus = useTagPickerContext_unstable(ctx => ctx.setHasFocus);
  const open = useTagPickerContext_unstable(ctx => ctx.open);
  const popoverId = useTagPickerContext_unstable(ctx => (ctx.noPopover ? undefined : ctx.popoverId));
  const selectOption = useTagPickerContext_unstable(ctx => ctx.selectOption);
  const getOptionById = useTagPickerContext_unstable(ctx => ctx.getOptionById);
  const contextValue = useTagPickerContext_unstable(ctx => ctx.value);
  const multiselect = useTagPickerContext_unstable(ctx => ctx.selectionMode === 'multiselect');

  const { value = contextValue, disabled = contextDisabled } = fieldProps;

  const isTypingRef = React.useRef(false);

  const root = useInputTriggerSlot(
    {
      type: 'text',
      value: value ?? '',
      'aria-controls': open ? popoverId : undefined,
      disabled,
      ...fieldProps,
      onKeyDown: useEventCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
        fieldProps.onKeyDown?.(event);
        const activeOptionId = activeDescendantController.active();
        const activeOption = activeOptionId ? getOptionById(activeOptionId) : undefined;
        // The shared trigger already closes single selection unless the active option is disabled.
        const shouldClose = multiselect || activeOption?.disabled;
        if (event.key === Space) {
          if (open && !isTypingRef.current && shouldClose) {
            setOpen(event, false);
          }
        } else if (event.key === Enter) {
          if (open) {
            ReactDOM.unstable_batchedUpdates(() => {
              setValue(undefined);
              if (shouldClose) {
                setOpen(event, false);
              }
            });
          } else {
            setOpen(event, true);
          }
        }
        isTypingRef.current =
          event.key.length === 1 && event.code !== Space && !event.altKey && !event.ctrlKey && !event.metaKey;
      }),
    },
    useMergedRefs(triggerRef, ref),
    {
      activeDescendantController,
      freeform: false,
      state: {
        // Typing must not clear the selected tag; single mode only needs multiselect:false for Tab selection.
        clearSelection: noopClearSelection,
        getOptionById,
        open,
        selectedOptions,
        selectOption,
        setHasFocus,
        setOpen,
        setValue,
        multiselect,
        value: fieldProps.value,
      },
    },
  );

  return {
    components: {
      root: 'input',
    },
    root,
    disabled,
  };
};

/**
 * Create the state required to render TagPickerInput.
 *
 * The returned state can be modified with hooks such as useTagPickerInputStyles_unstable,
 * before being passed to renderTagPickerInput_unstable.
 *
 * @param props - props from this instance of TagPickerInput
 * @param ref - reference to root HTMLInputElement of TagPickerInput
 */
export const useTagPickerInput_unstable = (
  props: TagPickerInputProps,
  ref: React.Ref<HTMLInputElement>,
): TagPickerInputState => {
  const tagPickerGroupRef = useTagPickerContext_unstable(ctx => ctx.tagPickerGroupRef);
  const { findLastFocusable } = useFocusFinders();

  const onKeyDown = useEventCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    props.onKeyDown?.(event);
    if (
      (event.key === ArrowLeft || event.key === Backspace) &&
      event.currentTarget.selectionStart === 0 &&
      event.currentTarget.selectionEnd === 0 &&
      tagPickerGroupRef.current
    ) {
      findLastFocusable(tagPickerGroupRef.current)?.focus();
    }
  });

  const { appearance: _appearance, ...baseProps } = props;
  const baseState = useTagPickerInputBase_unstable({ ...baseProps, onKeyDown }, ref);
  const open = useTagPickerContext_unstable(ctx => ctx.open);
  const size = useTagPickerContext_unstable(ctx => ctx.size);
  const triggerRef = useTagPickerContext_unstable(ctx => ctx.triggerRef as React.RefObject<HTMLInputElement>);
  const selectedOptions = useTagPickerContext_unstable(ctx => ctx.selectedOptions);
  const getOptionById = useTagPickerContext_unstable(ctx => ctx.getOptionById);
  const selectOption = useTagPickerContext_unstable(ctx => ctx.selectOption);
  const multiselect = useTagPickerContext_unstable(ctx => ctx.selectionMode === 'multiselect');
  const { controller: activeDescendantController } = useActiveDescendantContext();
  const selectOptionOnMoveFocusRef = useSelectOptionOnMoveFocus<HTMLInputElement>({
    activeDescendantController,
    getOptionById,
    multiselect,
    open,
    selectOption,
  });
  const rootRef = useMergedRefs(baseState.root.ref, selectOptionOnMoveFocusRef);

  // Stretching the input while typing is a styling concern, so it lives here rather than in the base hook.
  useIsomorphicLayoutEffect(() => {
    if (!triggerRef.current) {
      return;
    }
    setTagPickerInputStretchStyle(triggerRef.current);
  }, [selectedOptions, triggerRef]);

  useIsomorphicLayoutEffect(() => {
    if (triggerRef.current) {
      const input = triggerRef.current;
      const cb = () => setTagPickerInputStretchStyle(input);
      input.addEventListener('input', cb);
      return () => {
        input.removeEventListener('input', cb);
      };
    }
  }, [triggerRef]);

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

/**
 * while typing the user might need a bit more of space to see the text,
 * which means the input should stretch to 100% width
 * occupying a whole new line.
 *
 * This function will set the CSS variable `--width` to `100%` if the scrollWidth is greater than the offsetWidth,
 * meaning the text is overflowing the input.
 *
 * @param input - input element to apply the style
 * @returns void
 */
const setTagPickerInputStretchStyle = (input: HTMLInputElement) => {
  // first we need to remove the CSS variable
  // to properly calculate the difference between scrollWidth and offsetWidth
  input.style.removeProperty(tagPickerInputCSSRules.width);
  if (input.scrollWidth > input.offsetWidth + 1) {
    input.style.setProperty(tagPickerInputCSSRules.width, '100%');
  } else {
    input.style.removeProperty(tagPickerInputCSSRules.width);
  }
};
