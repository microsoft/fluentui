'use client';

import * as React from 'react';
import { useFieldControlProps_unstable } from '@fluentui/react-field';
import {
  useControllableState,
  mergeCallbacks,
  useId,
  useIsomorphicLayoutEffect,
  useMergedRefs,
  slot,
} from '@fluentui/react-utilities';
import type { CheckboxBaseProps, CheckboxBaseState, CheckboxProps, CheckboxState } from './Checkbox.types';
import {
  Checkmark12Filled,
  Checkmark16Filled,
  Square12Filled,
  Square16Filled,
  CircleFilled,
} from '@fluentui/react-icons';
import { Label } from '@fluentui/react-label';
import { useFocusWithin } from '@fluentui/react-tabster';

/**
 * Create the state required to render Checkbox.
 *
 * The returned state can be modified with hooks such as useCheckboxStyles_unstable,
 * before being passed to renderCheckbox_unstable.
 *
 * @param props - props from this instance of Checkbox
 * @param ref - reference to `<input>` element of Checkbox
 */
export const useCheckbox_unstable = (props: CheckboxProps, ref: React.Ref<HTMLInputElement>): CheckboxState => {
  const { shape = 'square', size = 'medium', ...checkboxProps } = props;

  const state = useCheckboxBase_unstable(checkboxProps, ref);

  // Focus-within ref drives the styled focus outline; applied here rather than in the base hook
  // so the base hook does not depend on react-tabster (keyborg).
  // eslint-disable-next-line react-hooks/immutability
  state.root.ref = useMergedRefs(state.root.ref, useFocusWithin<HTMLSpanElement>());

  // Override indicator children with size+shape-appropriate icon
  const mixed = state.checked === 'mixed';
  let checkmarkIcon;
  if (mixed) {
    if (shape === 'circular') {
      checkmarkIcon = <CircleFilled />;
    } else {
      checkmarkIcon = size === 'large' ? <Square16Filled /> : <Square12Filled />;
    }
  } else if (state.checked) {
    checkmarkIcon = size === 'large' ? <Checkmark16Filled /> : <Checkmark12Filled />;
  }

  if (state.indicator) {
    state.indicator.children ??= checkmarkIcon;
  }

  return {
    shape,
    size,
    ...state,
    components: {
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      ...state.components,
      label: Label,
    },
    label: slot.optional(props.label, {
      defaultProps: {
        ...state.label,
        size: 'medium',
      },
      elementType: Label,
    }),
  };
};

/**
 * Base hook for Checkbox component, which manages state related to checked state, ARIA attributes,
 * and slot structure without design props or focus management.
 *
 * @param props - props from this instance of Checkbox
 * @param ref - reference to `<input>` element of Checkbox
 */
export const useCheckboxBase_unstable = (
  props: CheckboxBaseProps,
  ref: React.Ref<HTMLInputElement>,
): CheckboxBaseState => {
  'use no memo'; // justified: compiler would optimize useCheckboxBase_unstable — manual opt-out to preserve runtime behavior

  // Merge props from surrounding <Field>, if any
  props = useFieldControlProps_unstable(props, { supportsLabelFor: true, supportsRequired: true });

  const {
    checked: checkedProp,
    defaultChecked,
    labelPosition = 'after',
    onChange,
    // Slots
    root,
    input,
    label,
    indicator,
    // `className` and `style` go to the root slot, the rest of the native props go to the primary `input` slot.
    className,
    style,
    ...inputProps
  } = props;
  const { disabled = false, required } = props;

  const [checked, setChecked] = useControllableState({
    defaultState: defaultChecked,
    state: checkedProp,
    initialState: false,
  });

  const mixed = checked === 'mixed';
  const id = useId('checkbox-', inputProps.id);

  const state: CheckboxBaseState = {
    checked,
    disabled,
    labelPosition,
    components: {
      root: 'span',
      input: 'input',
      indicator: 'div',
      label: 'label',
    },
    root: slot.always(root, {
      defaultProps: { className, style },
      elementType: 'span',
    }),
    input: slot.always(input, {
      defaultProps: {
        type: 'checkbox',
        id,
        ref,
        checked: checked === true,
        ...inputProps,
      },
      elementType: 'input',
    }),
    label: slot.optional(label, {
      defaultProps: {
        htmlFor: id,
        disabled,
        required,
      },
      elementType: 'label',
    }),
    indicator: slot.optional(indicator, {
      renderByDefault: true,
      defaultProps: {
        'aria-hidden': true,
      },
      elementType: 'div',
    }),
  };

  // The mixed state of the last render, also if `onChange` renders synchronously with `flushSync`
  const mixedRef = React.useRef(mixed);

  // eslint-disable-next-line react-hooks/refs
  state.input.onChange = mergeCallbacks(state.input.onChange, ev => {
    const inputElement = ev.currentTarget;
    const val = inputElement.indeterminate ? 'mixed' : inputElement.checked;
    onChange?.(ev, { checked: val });
    setChecked(val);

    // The browser clears indeterminate on a click, and the effect below does not run when checked stays "mixed".
    inputElement.indeterminate = mixedRef.current;
  });

  // Create a ref object for the input element so we can use it to set the indeterminate prop.
  // Use useMergedRefs, since the ref might be undefined or a function-ref (no .current)
  const inputRef = useMergedRefs(state.input.ref);
  state.input.ref = inputRef;

  // Set the <input> element's checked and indeterminate properties based on our tri-state property.
  // Since indeterminate can only be set via javascript, it has to be done in a layout effect.
  useIsomorphicLayoutEffect(() => {
    mixedRef.current = mixed;
    if (inputRef.current) {
      inputRef.current.indeterminate = mixed;
    }
  }, [inputRef, mixed]);

  return state;
};
