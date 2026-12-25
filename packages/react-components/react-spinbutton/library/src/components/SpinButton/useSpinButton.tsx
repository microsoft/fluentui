'use client';

import * as React from 'react';
import { useFieldControlProps_unstable } from '@fluentui/react-field';
import {
  mergeCallbacks,
  useControllableState,
  useTimeout,
  slot,
  useMergedRefs,
  useIsomorphicLayoutEffect,
} from '@fluentui/react-utilities';
import { ArrowUp, ArrowDown, End, Enter, Escape, Home, PageDown, PageUp } from '@fluentui/keyboard-keys';
import type {
  SpinButtonBaseProps,
  SpinButtonBaseState,
  SpinButtonProps,
  SpinButtonState,
  SpinButtonSpinState,
  SpinButtonChangeEvent,
  SpinButtonBounds,
} from './SpinButton.types';
import { calculatePrecision, precisionRound, getBound, clamp } from '../../utils/index';
import { ChevronUp16Regular, ChevronDown16Regular } from '@fluentui/react-icons';
import { useOverrides_unstable as useOverrides } from '@fluentui/react-shared-contexts';

type InternalState = {
  value: number | null;
  spinState: SpinButtonSpinState;
  spinTime: number;
  spinDelay: number;
  previousTextValue?: string;
  atBound: SpinButtonBounds;
};

// A single tap on a trackpad can take ~200-250ms before mouseup fires. Keep the initial
// repeat delay above that range so a tap is treated as one click while a true hold still
// triggers repeat behavior.
const DEFAULT_SPIN_DELAY_MS = 300;
const MIN_SPIN_DELAY_MS = 80;
const MAX_SPIN_TIME_MS = 1000;

// This is here to give an ease for the mouse held down case.
// Exact easing it to be defined. Once it is we'll likely
// pull this out into a util function in the SpinButton package.
const lerp = (start: number, end: number, percent: number): number => start + (end - start) * percent;

/**
 * Create the base state required to render SpinButton without design-specific props.
 *
 * @param props - props from this instance of SpinButton (without appearance/size)
 * @param ref - reference to root HTMLElement of SpinButton
 */
export const useSpinButtonBase_unstable = (
  props: SpinButtonBaseProps,
  ref: React.Ref<HTMLInputElement>,
): SpinButtonBaseState => {
  // Merge props from surrounding <Field>, if any
  props = useFieldControlProps_unstable(props, { supportsLabelFor: true, supportsRequired: true });

  // `className` and `style` go to the root slot, all other native props go to the primary `input` slot.
  const {
    className,
    style,
    value,
    displayValue,
    defaultValue,
    min,
    max,
    stepPage = 1,
    precision: precisionFromProps,
    onChange,
    root,
    input,
    incrementButton,
    decrementButton,
    ...inputProps
  } = props;
  // `step` is also a native input attribute, so it keeps reaching the `input` slot.
  const step = props.step ?? 1;

  const precision = React.useMemo(() => {
    return precisionFromProps ?? Math.max(calculatePrecision(step), 0);
  }, [precisionFromProps, step]);

  const [currentValue, setCurrentValue] = useControllableState({
    state: value,
    defaultState: defaultValue,
    initialState: 0,
  });

  const inputRef = React.useRef<HTMLInputElement>(null);

  const isControlled = value !== undefined;

  const [textValue, setTextValue] = React.useState<string | undefined>(undefined);
  const [keyboardSpinState, setKeyboardSpinState] = React.useState<SpinButtonSpinState>('rest');

  const internalState = React.useRef<InternalState>({
    value: currentValue,
    spinState: 'rest',
    spinTime: 0,
    spinDelay: DEFAULT_SPIN_DELAY_MS,
    atBound: currentValue !== null ? getBound(precisionRound(currentValue, precision), min, max) : 'none',
  });

  const [setStepTimeout, clearStepTimeout] = useTimeout();

  const resetSpin = React.useCallback(() => {
    clearStepTimeout();
    internalState.current.spinState = 'rest';
    internalState.current.spinDelay = DEFAULT_SPIN_DELAY_MS;
    internalState.current.spinTime = 0;
  }, [clearStepTimeout]);

  const stepValue = (
    e: SpinButtonChangeEvent,
    direction: 'up' | 'down' | 'upPage' | 'downPage',
    startFrom?: string,
  ) => {
    let startValue = internalState.current.value;
    if (startFrom) {
      const num = parseFloat(startFrom);
      if (!isNaN(num)) {
        startValue = num;
      }
    }
    const val = startValue;
    const dir = direction === 'up' || direction === 'upPage' ? 1 : -1;
    const stepSize = direction === 'upPage' || direction === 'downPage' ? stepPage : step;

    if (val === null) {
      const stepStart = min === undefined ? 0 : min;
      const nullStep = clamp(stepStart + stepSize * dir, min, max);
      commit(e, nullStep);
      return;
    }

    let newValue = val + stepSize * dir;
    if (!Number.isNaN(newValue)) {
      newValue = clamp(newValue, min, max);
    }

    commit(e, newValue);

    if (internalState.current.spinState !== 'rest') {
      setStepTimeout(() => {
        // Ease the step speed a bit
        internalState.current.spinTime += internalState.current.spinDelay;
        internalState.current.spinDelay = lerp(
          DEFAULT_SPIN_DELAY_MS,
          MIN_SPIN_DELAY_MS,
          internalState.current.spinTime / MAX_SPIN_TIME_MS,
        );
        stepValue(e, direction);
      }, internalState.current.spinDelay);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!internalState.current.previousTextValue) {
      internalState.current.previousTextValue = textValue ?? String(currentValue);
    }
    const newValue = e.target.value;
    setTextValue(newValue);
    if (inputRef.current) {
      // we need to set this here using the IDL attribute directly, because otherwise the timing of the ARIA value update
      // is not in sync with the user-entered native input value, and some screen readers end up reading the wrong value.
      inputRef.current.ariaValueNow = newValue;
    }
  };

  const handleIncrementMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    commit(e, currentValue, textValue);
    internalState.current.spinState = 'up';
    stepValue(e, 'up');
  };

  const handleDecrementMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    commit(e, currentValue, textValue);
    internalState.current.spinState = 'down';
    stepValue(e, 'down');
  };

  const handleStepMouseUpOrLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    resetSpin();
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    commit(e, currentValue, textValue);
    internalState.current.previousTextValue = undefined;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    let nextKeyboardSpinState: SpinButtonSpinState = 'rest';

    if (e.currentTarget.readOnly) {
      return;
    }

    if (e.key === ArrowUp) {
      stepValue(e, 'up', textValue);
      nextKeyboardSpinState = 'up';
    } else if (e.key === ArrowDown) {
      stepValue(e, 'down', textValue);
      nextKeyboardSpinState = 'down';
    } else if (e.key === PageUp) {
      e.preventDefault();
      stepValue(e, 'upPage', textValue);
      nextKeyboardSpinState = 'up';
    } else if (e.key === PageDown) {
      e.preventDefault();
      stepValue(e, 'downPage', textValue);
      nextKeyboardSpinState = 'down';
    } else if (!e.shiftKey && e.key === Home && min !== undefined) {
      commit(e, min);
      nextKeyboardSpinState = 'down';
    } else if (!e.shiftKey && e.key === End && max !== undefined) {
      commit(e, max);
      nextKeyboardSpinState = 'up';
    } else if (e.key === Enter) {
      commit(e, currentValue, textValue);
      internalState.current.previousTextValue = undefined;
    } else if (e.key === Escape) {
      if (internalState.current.previousTextValue) {
        setTextValue(undefined);
        internalState.current.previousTextValue = undefined;
      }
    }

    if (keyboardSpinState !== nextKeyboardSpinState) {
      setKeyboardSpinState(nextKeyboardSpinState);
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (keyboardSpinState !== 'rest') {
      setKeyboardSpinState('rest');
      internalState.current.spinState = 'rest';
    }
  };

  const commit = (e: SpinButtonChangeEvent, newValue?: number | null, newDisplayValue?: string) => {
    const valueChanged = newValue !== undefined && currentValue !== newValue;
    const displayValueChanged =
      newDisplayValue !== undefined &&
      internalState.current.previousTextValue !== undefined &&
      internalState.current.previousTextValue !== newDisplayValue;

    let roundedValue;
    if (valueChanged) {
      roundedValue = precisionRound(newValue!, precision);
      setCurrentValue(roundedValue);
      internalState.current.value = roundedValue;
    } else if (displayValueChanged && !isControlled) {
      const nextValue = parseFloat(newDisplayValue as string);
      if (!isNaN(nextValue)) {
        setCurrentValue(precisionRound(nextValue, precision));
        internalState.current.value = precisionRound(nextValue, precision);
      }
    }

    if (valueChanged || displayValueChanged) {
      onChange?.(e, { value: roundedValue, displayValue: newDisplayValue });
    }

    setTextValue(undefined);
  };

  let valueToDisplay;
  if (textValue !== undefined) {
    valueToDisplay = textValue;
  } else if (value === null || currentValue === null) {
    valueToDisplay = displayValue ?? '';
    // eslint-disable-next-line react-hooks/refs
    internalState.current.value = null;
    // eslint-disable-next-line react-hooks/refs
    internalState.current.atBound = 'none';
  } else {
    const roundedValue = precisionRound(currentValue, precision);
    // eslint-disable-next-line react-hooks/refs
    internalState.current.value = roundedValue;
    // eslint-disable-next-line react-hooks/refs
    internalState.current.atBound = getBound(roundedValue, min, max);
    if (isControlled) {
      valueToDisplay = displayValue ?? String(roundedValue);
    } else {
      valueToDisplay = String(roundedValue);
    }
  }

  const state: SpinButtonBaseState = {
    spinState: keyboardSpinState,
    // eslint-disable-next-line react-hooks/refs
    atBound: internalState.current.atBound,

    components: {
      root: 'span',
      input: 'input',
      incrementButton: 'button',
      decrementButton: 'button',
    },
    root: slot.always(root, {
      defaultProps: { className, style },
      elementType: 'span',
    }),
    input: slot.always(input, {
      defaultProps: {
        autoComplete: 'off',
        role: 'spinbutton',
        type: 'text',
        ...inputProps,
      },
      elementType: 'input',
    }),
    incrementButton: slot.always(incrementButton, {
      defaultProps: {
        tabIndex: -1,
        disabled:
          inputProps.readOnly ||
          inputProps.disabled ||
          // eslint-disable-next-line react-hooks/refs
          internalState.current.atBound === 'max' ||
          // eslint-disable-next-line react-hooks/refs
          internalState.current.atBound === 'both',
        'aria-label': 'Increment value',
        type: 'button',
      },
      elementType: 'button',
    }),
    decrementButton: slot.always(decrementButton, {
      defaultProps: {
        tabIndex: -1,
        disabled:
          inputProps.readOnly ||
          inputProps.disabled ||
          // eslint-disable-next-line react-hooks/refs
          internalState.current.atBound === 'min' ||
          // eslint-disable-next-line react-hooks/refs
          internalState.current.atBound === 'both',
        'aria-label': 'Decrement value',
        type: 'button',
      },
      elementType: 'button',
    }),
  };

  // eslint-disable-next-line react-hooks/refs
  const incrementDisabled = !!state.incrementButton.disabled;
  // eslint-disable-next-line react-hooks/refs
  const decrementDisabled = !!state.decrementButton.disabled;

  // React calls no onMouseUp on a disabled button. So a button that gets disabled while it is held, for example because the
  // value reached `max`, has to stop here.
  useIsomorphicLayoutEffect(() => {
    const { spinState } = internalState.current;
    if ((spinState === 'up' && incrementDisabled) || (spinState === 'down' && decrementDisabled)) {
      resetSpin();
    }
  }, [incrementDisabled, decrementDisabled, resetSpin]);

  const valueNow = value === null || currentValue === null ? null : precisionRound(currentValue, precision);

  // handleInputChange writes the typed text to aria-valuenow, and React does not know about that. Put the value back when
  // the text is gone, for example after Escape.
  useIsomorphicLayoutEffect(() => {
    if (textValue === undefined && inputRef.current) {
      inputRef.current.ariaValueNow = valueNow === null ? null : String(valueNow);
    }
  }, [textValue, valueNow]);

  // eslint-disable-next-line react-hooks/refs
  state.input.value = valueToDisplay;
  // eslint-disable-next-line react-hooks/refs
  state.input.ref = useMergedRefs(inputRef, ref);
  // eslint-disable-next-line react-hooks/refs
  state.input['aria-valuemin'] = min;
  // eslint-disable-next-line react-hooks/refs
  state.input['aria-valuemax'] = max;
  // eslint-disable-next-line react-hooks/refs
  state.input['aria-valuenow'] = internalState.current.value ?? undefined;
  // eslint-disable-next-line react-hooks/refs
  state.input['aria-valuetext'] = state.input['aria-valuetext'] ?? ((value !== undefined && displayValue) || undefined);
  // eslint-disable-next-line react-hooks/refs
  state.input.onChange = mergeCallbacks(state.input.onChange, handleInputChange);
  // eslint-disable-next-line react-hooks/refs
  state.input.onInput = mergeCallbacks(state.input.onInput, handleInputChange);
  // eslint-disable-next-line react-hooks/refs
  state.input.onBlur = mergeCallbacks(state.input.onBlur, handleBlur);
  // eslint-disable-next-line react-hooks/refs
  state.input.onKeyDown = mergeCallbacks(state.input.onKeyDown, handleKeyDown);
  // eslint-disable-next-line react-hooks/refs
  state.input.onKeyUp = mergeCallbacks(state.input.onKeyUp, handleKeyUp);

  // eslint-disable-next-line react-hooks/refs
  state.incrementButton.onMouseDown = mergeCallbacks(handleIncrementMouseDown, state.incrementButton.onMouseDown);
  // eslint-disable-next-line react-hooks/refs
  state.incrementButton.onMouseUp = mergeCallbacks(state.incrementButton.onMouseUp, handleStepMouseUpOrLeave);
  // eslint-disable-next-line react-hooks/refs
  state.incrementButton.onMouseLeave = mergeCallbacks(state.incrementButton.onMouseLeave, handleStepMouseUpOrLeave);

  // eslint-disable-next-line react-hooks/refs
  state.decrementButton.onMouseDown = mergeCallbacks(handleDecrementMouseDown, state.decrementButton.onMouseDown);
  // eslint-disable-next-line react-hooks/refs
  state.decrementButton.onMouseUp = mergeCallbacks(state.decrementButton.onMouseUp, handleStepMouseUpOrLeave);
  // eslint-disable-next-line react-hooks/refs
  state.decrementButton.onMouseLeave = mergeCallbacks(state.decrementButton.onMouseLeave, handleStepMouseUpOrLeave);

  // eslint-disable-next-line react-hooks/refs
  return state;
};

/**
 * Create the state required to render SpinButton.
 *
 * The returned state can be modified with hooks such as useSpinButtonStyles_unstable,
 * before being passed to renderSpinButton_unstable.
 *
 * @param props - props from this instance of SpinButton
 * @param ref - reference to root HTMLElement of SpinButton
 */
export const useSpinButton_unstable = (props: SpinButtonProps, ref: React.Ref<HTMLInputElement>): SpinButtonState => {
  const overrides = useOverrides();

  const { appearance = overrides.inputDefaultAppearance ?? 'outline', size = 'medium', ...baseProps } = props;

  const state = useSpinButtonBase_unstable(baseProps, ref);

  state.incrementButton.children ??= <ChevronUp16Regular />;
  state.decrementButton.children ??= <ChevronDown16Regular />;

  return { ...state, appearance, size };
};
