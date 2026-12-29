'use client';

import * as React from 'react';
import { useFieldControlProps_unstable } from '@fluentui/react-field';
import {
  mergeCallbacks,
  useControllableState,
  useEventCallback,
  useTimeout,
  slot,
  useMergedRefs,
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
import {
  useFluent_unstable as useFluent,
  useOverrides_unstable as useOverrides,
} from '@fluentui/react-shared-contexts';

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
// `percent` is clamped to [0, 1] so the delay never goes past `end` (and never turns negative).
const lerp = (start: number, end: number, percent: number): number =>
  start + (end - start) * Math.min(1, Math.max(0, percent));

/**
 * Rounds a value to `precision` without crossing a bound: with `max={1.5}` and precision 0, 1.5 becomes 1 rather
 * than 2. A value within the bounds that has no rounded counterpart there is returned unrounded.
 */
const roundWithinBounds = (value: number, precision: number, min?: number, max?: number): number => {
  const rounded = precisionRound(value, precision);
  if (min !== undefined && max !== undefined && min > max) {
    return rounded;
  }
  const unit = 10 ** -precision;
  let next = rounded;
  if (max !== undefined && next > max) {
    next = precisionRound(rounded - unit, precision);
  } else if (min !== undefined && next < min) {
    next = precisionRound(rounded + unit, precision);
  }
  const isWithinBounds = (candidate: number) =>
    (min === undefined || candidate >= min) && (max === undefined || candidate <= max);
  if (isWithinBounds(next)) {
    return next;
  }
  return isWithinBounds(value) ? value : rounded;
};

/**
 * Rounds the current value for display and stepping. A value within the bounds stays within them even when no value
 * of the given precision fits them, as with `min={0.2}`, `max={0.4}` and precision 0.
 */
const roundValue = (value: number, precision: number, min?: number, max?: number): number =>
  (min === undefined || value >= min) && (max === undefined || value <= max)
    ? roundWithinBounds(value, precision, min, max)
    : precisionRound(value, precision);

/**
 * Like `getBound`, but a value is also at a bound when rounding keeps it from stepping any closer to that bound, as
 * with `max={1.5}`, `step={1}` and precision 0 for the value 1.
 */
const getRoundedBound = (
  value: number,
  step: number,
  precision: number,
  min?: number,
  max?: number,
): SpinButtonBounds => {
  const bound = getBound(value, min, max);
  if (min !== undefined && max !== undefined && min > max) {
    return bound;
  }
  const staysAt = (next: number) =>
    !Number.isNaN(next) && roundWithinBounds(clamp(next, min, max), precision, min, max) === value;
  // Each direction is checked on its own, as a value at one bound may also be unable to step toward the other.
  const atMin = bound === 'min' || bound === 'both' || (min !== undefined && value > min && staysAt(value - step));
  const atMax = bound === 'max' || bound === 'both' || (max !== undefined && value < max && staysAt(value + step));
  if (atMin && atMax) {
    return 'both';
  }
  if (atMin) {
    return 'min';
  }
  return atMax ? 'max' : 'none';
};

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
    atBound:
      currentValue !== null
        ? getRoundedBound(roundValue(currentValue, precision, min, max), step, precision, min, max)
        : 'none',
  });

  const [setStepTimeout, clearStepTimeout] = useTimeout();
  const { targetDocument } = useFluent();

  // Whether the increment and decrement buttons were disabled in the last committed render.
  const spinButtonsDisabledRef = React.useRef({ up: false, down: false });

  // Detaches the document listeners of the mouse spin in progress, if any.
  const removeSpinListenersRef = React.useRef<(() => void) | null>(null);

  const stopSpin = useEventCallback(() => {
    clearStepTimeout();
    internalState.current.spinState = 'rest';
    internalState.current.spinDelay = DEFAULT_SPIN_DELAY_MS;
    internalState.current.spinTime = 0;
    removeSpinListenersRef.current?.();
    removeSpinListenersRef.current = null;
  });

  // Never leave document listeners or a pending spin step behind after unmount.
  React.useEffect(() => stopSpin, [stopSpin]);

  const commit = (e: SpinButtonChangeEvent, newValue?: number | null, newDisplayValue?: string) => {
    // Re-committing the current value (as on blur, Enter or mouse down) must not round it into a different value,
    // which would emit a spurious change and discard any typed text.
    const nextValue =
      newValue === undefined || newValue === null || newValue === currentValue
        ? newValue
        : roundWithinBounds(newValue, precision, min, max);
    const valueChanged = nextValue !== undefined && currentValue !== nextValue;
    const displayValueChanged =
      newDisplayValue !== undefined &&
      internalState.current.previousTextValue !== undefined &&
      internalState.current.previousTextValue !== newDisplayValue;

    let roundedValue;
    if (valueChanged) {
      roundedValue = nextValue!;
      setCurrentValue(roundedValue);
      // A controlled value only changes once the parent accepts it, so the next step starts from the `value` prop.
      if (!isControlled) {
        internalState.current.value = roundedValue;
      }
    } else if (displayValueChanged && !isControlled) {
      const parsedValue = parseFloat(newDisplayValue as string);
      if (!isNaN(parsedValue)) {
        // Rounding must not move a typed value within the bounds outside of them.
        const nextTypedValue = roundValue(parsedValue, precision, min, max);
        setCurrentValue(nextTypedValue);
        internalState.current.value = nextTypedValue;
      }
    }

    if (valueChanged || displayValueChanged) {
      onChange?.(e, { value: roundedValue, displayValue: newDisplayValue });
    }

    setTextValue(undefined);
  };

  const isCommittedValueWithinBounds = () =>
    currentValue !== null && (min === undefined || currentValue >= min) && (max === undefined || currentValue <= max);

  // Without a pending edit, Home and End must not move a committed value within the bounds away from the bound they
  // target, as when rounding keeps the bound itself out of reach.
  const jumpsAway = (target: number, direction: 'up' | 'down') => {
    if (textValue !== undefined || currentValue === null || !isCommittedValueWithinBounds()) {
      return false;
    }
    const roundedTarget = target === currentValue ? target : roundWithinBounds(target, precision, min, max);
    return direction === 'up' ? roundedTarget <= currentValue : roundedTarget >= currentValue;
  };

  const getSteppedValue = (from: number, direction: 'up' | 'down' | 'upPage' | 'downPage') => {
    const dir = direction === 'up' || direction === 'upPage' ? 1 : -1;
    const stepSize = direction === 'upPage' || direction === 'downPage' ? stepPage : step;
    const next = from + stepSize * dir;
    return Number.isNaN(next) ? next : roundWithinBounds(clamp(next, min, max), precision, min, max);
  };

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

    const next = getSteppedValue(val, direction);
    // Without a pending edit, a step from a committed value within the bounds that cannot move it in its direction,
    // as when rounding keeps it at a bound, must not commit (and so emit) a value on the other side. A committed value
    // outside of the bounds is still corrected, even when it displays as within them.
    if (startFrom === undefined && isCommittedValueWithinBounds() && (dir > 0 ? next <= val : next >= val)) {
      return;
    }

    commit(e, next);
  };

  // Each step of a mouse spin runs with the props of the latest render, so a bound, step, onChange or disabled state
  // that changes while the button is held (including one a parent applies from `onChange`) applies to the next step
  // instead of the props from when the spin started.
  const spinStep = useEventCallback((e: SpinButtonChangeEvent, direction: 'up' | 'down', next: () => void) => {
    if (internalState.current.spinState !== direction) {
      return;
    }
    // A disabled button won't receive the mouseup/mouseleave that would otherwise end the spin, so stop it here once
    // its button is disabled or no further step in its direction can change the value.
    const fromValue = internalState.current.value;
    if (
      inputProps.disabled ||
      inputProps.readOnly ||
      spinButtonsDisabledRef.current[direction] ||
      (fromValue !== null && getSteppedValue(fromValue, direction) === fromValue)
    ) {
      stopSpin();
      return;
    }

    stepValue(e, direction);

    setStepTimeout(() => {
      // Ease the step speed a bit
      internalState.current.spinTime += internalState.current.spinDelay;
      internalState.current.spinDelay = lerp(
        DEFAULT_SPIN_DELAY_MS,
        MIN_SPIN_DELAY_MS,
        internalState.current.spinTime / MAX_SPIN_TIME_MS,
      );
      next();
    }, internalState.current.spinDelay);
  });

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

  const startSpin = (e: React.MouseEvent<HTMLButtonElement>, direction: 'up' | 'down') => {
    // Only the primary (left) mouse button spins the value.
    if (e.button !== 0) {
      return;
    }

    // A previous spin may still be active if its end event never arrived.
    stopSpin();
    commit(e, currentValue, textValue);
    internalState.current.spinState = direction;

    // The mouse can be released outside of the button (or over a button that became disabled, which
    // receives no mouse events), so listen on the window, which also receives the events that bubble through
    // the document, to reliably end the spin.
    const doc = e.currentTarget.ownerDocument ?? targetDocument;
    const target: Document | Window | undefined | null = doc?.defaultView ?? doc;
    if (target) {
      target.addEventListener('mouseup', stopSpin);
      target.addEventListener('pointerup', stopSpin);
      target.addEventListener('pointercancel', stopSpin);
      removeSpinListenersRef.current = () => {
        target.removeEventListener('mouseup', stopSpin);
        target.removeEventListener('pointerup', stopSpin);
        target.removeEventListener('pointercancel', stopSpin);
      };
    }

    function spin() {
      spinStep(e, direction, spin);
    }
    spin();
  };

  const handleIncrementMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    startSpin(e, 'up');
  };

  const handleDecrementMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    startSpin(e, 'down');
  };

  const handleStepMouseUpOrLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    stopSpin();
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
      if (!jumpsAway(min, 'down')) {
        commit(e, min);
      }
      nextKeyboardSpinState = 'down';
    } else if (!e.shiftKey && e.key === End && max !== undefined) {
      if (!jumpsAway(max, 'up')) {
        commit(e, max);
      }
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
    const roundedValue = roundValue(currentValue, precision, min, max);
    // eslint-disable-next-line react-hooks/refs
    internalState.current.value = roundedValue;
    // eslint-disable-next-line react-hooks/refs
    internalState.current.atBound = getRoundedBound(roundedValue, step, precision, min, max);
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

  // A held button that becomes disabled gets no mouseup/mouseleave, so end its spin once the render commits.
  React.useEffect(() => {
    spinButtonsDisabledRef.current = { up: incrementDisabled, down: decrementDisabled };
    const { spinState } = internalState.current;
    if ((spinState === 'up' && incrementDisabled) || (spinState === 'down' && decrementDisabled)) {
      stopSpin();
    }
  }, [incrementDisabled, decrementDisabled, stopSpin]);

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
