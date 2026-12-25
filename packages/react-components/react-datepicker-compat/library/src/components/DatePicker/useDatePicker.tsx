'use client';

import * as React from 'react';
import { ArrowDown, Enter, Escape } from '@fluentui/keyboard-keys';
import { Calendar, compareDatePart, DayOfWeek, FirstWeekOfYear } from '@fluentui/react-calendar-compat';
import { CalendarMonthRegular } from '@fluentui/react-icons';
import { defaultDatePickerStrings } from './defaults';
import { Input } from '@fluentui/react-input';
import {
  mergeCallbacks,
  useControllableState,
  useEventCallback,
  useId,
  useMergedRefs,
  useOnClickOutside,
  useOnScrollOutside,
  slot,
  elementContains,
} from '@fluentui/react-utilities';
import { useFieldContext_unstable as useFieldContext } from '@fluentui/react-field';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useModalAttributes } from '@fluentui/react-tabster';
import { usePopupPositioning } from '../../utils/usePopupPositioning';
import type { CalendarProps, ICalendar } from '@fluentui/react-calendar-compat';
import type { DatePickerProps, DatePickerState, DatePickerValidationResultData } from './DatePicker.types';
import type { InputProps, InputOnChangeData } from '@fluentui/react-input';

function isDateOutOfBounds(date: Date, minDate?: Date, maxDate?: Date): boolean {
  return (!!minDate && compareDatePart(minDate!, date) > 0) || (!!maxDate && compareDatePart(maxDate!, date) < 0);
}

function useFocusLogic() {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const preventFocusOpeningPicker = React.useRef(false);

  const focus = React.useCallback(() => {
    inputRef.current?.focus?.();
  }, []);

  const preventNextFocusOpeningPicker = React.useCallback(() => {
    preventFocusOpeningPicker.current = true;
  }, []);

  return [focus, inputRef, preventFocusOpeningPicker, preventNextFocusOpeningPicker] as const;
}

function usePopupVisibility(props: DatePickerProps) {
  const [openState, setOpen] = useControllableState({
    initialState: false,
    defaultState: props.defaultOpen,
    state: props.open,
  });
  const open = openState && !props.disabled;
  const isMounted = React.useRef(false);

  React.useEffect(() => {
    if (props.disabled && openState) {
      setOpen(false);
    }
  }, [props.disabled, openState, setOpen]);

  React.useEffect(
    () => {
      if (isMounted.current && !open) {
        // If DatePicker's menu (Calendar) is closed, run onAfterMenuDismiss
        props.onOpenChange?.(false);
      }
      isMounted.current = true;
    },
    // Should only run on allowTextInput or open change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.allowTextInput, open],
  );

  return [open, setOpen] as const;
}

/**
 * Runs a function that calls callbacks of the app, and nothing else that dismisses the popup until it ends.
 *
 * If one of the callbacks moves the focus, that must not dismiss the popup, or validate the text from before the new date.
 */
function useDismissLock() {
  const isRunning = React.useRef(false);

  const runLocked = React.useCallback((callback: () => void) => {
    if (isRunning.current) {
      return;
    }

    isRunning.current = true;
    try {
      callback();
    } finally {
      isRunning.current = false;
    }
  }, []);

  const isLocked = React.useCallback(() => isRunning.current, []);

  return [runLocked, isLocked] as const;
}

/**
 * The shadow roots that an element is in, the closest one first, and the document.
 */
const getRoots = (element: HTMLElement | null) => {
  const roots: (Document | ShadowRoot)[] = [];
  let node: Node | null = element;
  while (node) {
    const root = node.getRootNode() as Document | ShadowRoot;
    roots.push(root);
    node = 'host' in root ? root.host : null;
  }
  return roots;
};

/**
 * The element that has the focus, as seen from another element.
 *
 * A shadow root has no active element while something outside of it has the focus. The other way round, the outside only sees its host.
 */
const getFocusedElement = (element: HTMLElement | null) => {
  let focused = getRoots(element).find(({ activeElement }) => activeElement)?.activeElement;
  while (focused?.shadowRoot?.activeElement) {
    focused = focused.shadowRoot.activeElement;
  }
  return (focused ?? null) as HTMLElement | null;
};

type PopupRefs = {
  triggerRef: React.RefObject<HTMLElement | null>;
  popupRef: React.RefObject<HTMLElement | null>;
};

const isFocusInside = ({ triggerRef, popupRef }: PopupRefs) =>
  [triggerRef.current, popupRef.current].some(element => elementContains(element, getFocusedElement(element)));

/**
 * Whether an element has the focus that is not in the trigger or the popup and not a parent of one, for example an iframe.
 */
const isFocusOutside = ({ triggerRef, popupRef }: PopupRefs) => {
  const focused = getFocusedElement(triggerRef.current);
  // A click on a place that cannot have the focus gives it to a parent that can, for example to the surface of a Dialog
  const isParent = [triggerRef.current, popupRef.current].some(element => elementContains(focused, element));
  return !!focused && !isParent && !isFocusInside({ triggerRef, popupRef });
};

/**
 * Calls the callback as soon as the focus that was inside the trigger or the popup goes to something outside of them.
 *
 * A click outside is too late to keep the focus there: until the mouse button goes up, the focus trap of the popup may have moved
 * the focus back into it.
 */
function useOnFocusOutside(options: PopupRefs & { callback: () => void; disabled: boolean }) {
  const { triggerRef, popupRef, disabled } = options;
  const callback = useEventCallback(options.callback);
  const wasInside = React.useRef(false);

  const onFocusIn = useEventCallback(() => {
    if (isFocusInside({ triggerRef, popupRef })) {
      wasInside.current = true;
    } else if (wasInside.current && isFocusOutside({ triggerRef, popupRef })) {
      wasInside.current = false;
      callback();
    }
  });

  React.useEffect(() => {
    if (disabled) {
      return;
    }

    wasInside.current = false;
    // An event for a move of the focus inside of a shadow root does not leave that root
    const roots = new Set([...getRoots(triggerRef.current), ...getRoots(popupRef.current)]);
    roots.forEach(root => root.addEventListener('focusin', onFocusIn, true));
    return () => {
      roots.forEach(root => root.removeEventListener('focusin', onFocusIn, true));
    };
  }, [disabled, onFocusIn, popupRef, triggerRef]);
}

function useSelectedDate({ formatDate, onSelectDate, value }: DatePickerProps) {
  const [selectedDate, setSelectedDateState] = useControllableState<Date | null | undefined>({
    initialState: null,
    state: value,
  });
  const [formattedDate, setFormattedDate] = React.useState(() => (value && formatDate ? formatDate(value) : ''));

  const setSelectedDate = (newDate: Date | null | undefined) => {
    onSelectDate?.(newDate);
    setSelectedDateState(newDate);
    setFormattedDate(newDate && formatDate ? formatDate(newDate) : '');
  };

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFormattedDate(value && formatDate ? formatDate(value) : '');
  }, [formatDate, value]);

  return [selectedDate, formattedDate, setSelectedDate, setFormattedDate] as const;
}

const defaultFormatDate = (date?: Date) => (date ? date.toDateString() : '');
const defaultParseDateFromString = (dateStr: string) => {
  const date = Date.parse(dateStr);
  return date ? new Date(date) : null;
};

/**
 * Create the state required to render DatePicker.
 *
 * The returned state can be modified with hooks such as useDatePickerStyles_unstable,
 * before being passed to renderDatePicker_unstable.
 *
 * @param props - props from this instance of DatePicker
 * @param ref - reference to root Input slot
 */
export const useDatePicker_unstable = (props: DatePickerProps, ref: React.Ref<HTMLInputElement>): DatePickerState => {
  const {
    allowTextInput = false,
    allFocusable = false,
    borderless = false,
    dateTimeFormatter,
    defaultOpen = false,
    disableAutoFocus = true,
    firstDayOfWeek = DayOfWeek.Sunday,
    firstWeekOfYear = FirstWeekOfYear.FirstDay,
    formatDate = defaultFormatDate,
    highlightCurrentMonth = false,
    highlightSelectedMonth = false,
    initialPickerDate: initialPickerDateProp,
    inlinePopup = false,
    isMonthPickerVisible = true,
    maxDate,
    minDate,
    mountNode,
    onOpenChange,
    onSelectDate: onUserSelectDate,
    openOnClick = true,
    onValidationResult,
    parseDateFromString = defaultParseDateFromString,
    showCloseButton = false,
    showGoToToday = true,
    showMonthPickerAsOverlay = false,
    showWeekNumbers = false,
    strings = defaultDatePickerStrings,
    today,
    underlined = false,
    value,
    // DatePicker reads these props from `props` below. They must not be forwarded to the root Input,
    // which passes every prop it does not know to the `<input>` element.
    calendar: _calendar,
    open: _open,
    popupSurface: _popupSurface,
    positioning: _positioning,
    ...restOfProps
  } = props;

  const initialPickerDate = React.useMemo(() => initialPickerDateProp ?? new Date(), [initialPickerDateProp]);

  const calendar = React.useRef<ICalendar | null>(null);
  const [focus, rootRef, preventFocusOpeningPicker, preventNextFocusOpeningPicker] = useFocusLogic();
  const [selectedDate, formattedDate, setSelectedDate, setFormattedDate] = useSelectedDate({
    formatDate,
    onSelectDate: onUserSelectDate,
    value,
  });
  const [open, setOpenState] = usePopupVisibility(props);
  const fieldContext = useFieldContext();
  const required = fieldContext?.required ?? props.required;
  const defaultId = useId('datePicker-input');
  const popupSurfaceId = useId('datePicker-popupSurface');

  const validateTextInput = React.useCallback(
    (date: Date | null = null): void => {
      let error: DatePickerValidationResultData['error'];

      if (allowTextInput) {
        if (formattedDate || date) {
          // Don't parse if the selected date has the same formatted string as what we're about to parse.
          // The formatted string might be ambiguous (ex: "1/2/3" or "New Year Eve") and the parser might
          // not be able to come up with the exact same date.
          if (selectedDate && formatDate && formatDate(date ?? selectedDate) === formattedDate) {
            return;
          }
          date = date || parseDateFromString!(formattedDate);

          // Check if date is null or date is an invalid date
          if (!date || isNaN(date.getTime())) {
            // Reset input if formatting is available
            setSelectedDate(selectedDate);
            error = 'invalid-input';
          } else {
            if (isDateOutOfBounds(date, minDate, maxDate)) {
              error = 'out-of-bounds';
            } else {
              setSelectedDate(date);
            }
          }
        } else {
          if (required) {
            error = 'required-input';
          }

          onUserSelectDate?.(date);
        }
      } else if (required && !formattedDate) {
        error = 'required-input';
      }

      onValidationResult?.({ error });
    },
    [
      allowTextInput,
      formatDate,
      formattedDate,
      maxDate,
      minDate,
      onUserSelectDate,
      onValidationResult,
      parseDateFromString,
      required,
      selectedDate,
      setSelectedDate,
    ],
  );

  const setOpen = React.useCallback(
    (newState: boolean, keepFocus = false) => {
      onOpenChange?.(newState);
      setOpenState(newState);

      // The calendar takes the focus from the input when it opens, and the input gets it back when it closes
      if (!keepFocus && !props.disabled) {
        focus();
      }
    },
    [focus, onOpenChange, props.disabled, setOpenState],
  );

  const [runLocked, isLocked] = useDismissLock();

  const dismissDatePickerPopup = React.useCallback(
    (newlySelectedDate?: Date | null, keepFocus?: boolean): void => {
      if (open) {
        runLocked(() => {
          setOpen(false, keepFocus);

          validateTextInput(newlySelectedDate);
          if (!allowTextInput && newlySelectedDate) {
            setSelectedDate(newlySelectedDate);
          }
        });
      }
    },
    [allowTextInput, runLocked, open, setOpen, setSelectedDate, validateTextInput],
  );

  const showDatePickerPopup = React.useCallback((): void => {
    if (!open && !props.disabled) {
      preventNextFocusOpeningPicker();
      setOpen(true);
    }
  }, [open, preventNextFocusOpeningPicker, props.disabled, setOpen]);

  /**
   * Callback for closing the calendar callout
   */
  const calendarDismissed = React.useCallback(
    (newlySelectedDate?: Date): void => {
      preventNextFocusOpeningPicker();
      dismissDatePickerPopup(newlySelectedDate);
    },
    [dismissDatePickerPopup, preventNextFocusOpeningPicker],
  );

  const onInputChange = React.useCallback(
    (_: React.ChangeEvent<HTMLInputElement>, data: InputOnChangeData) => {
      const { value: newValue } = data;

      if (allowTextInput) {
        if (open) {
          dismissDatePickerPopup();
        }

        setFormattedDate(newValue);
      }
    },
    [allowTextInput, dismissDatePickerPopup, open, setFormattedDate],
  );

  const onInputBlur: React.FocusEventHandler<HTMLInputElement> = React.useCallback((): void => {
    if (!isLocked()) {
      validateTextInput();
    }
  }, [isLocked, validateTextInput]);

  const onInputKeyDown = React.useCallback(
    (ev: React.KeyboardEvent<HTMLElement>): void => {
      switch (ev.key) {
        case Enter:
          ev.preventDefault();
          ev.stopPropagation();
          if (!open) {
            validateTextInput();
            showDatePickerPopup();
          } else {
            // When DatePicker allows input date string directly,
            // it is expected to hit another enter to close the popup
            if (props.allowTextInput) {
              dismissDatePickerPopup();
            }
          }
          break;

        case Escape:
          if (open) {
            ev.stopPropagation();
            ev.preventDefault();
            calendarDismissed();
          }
          break;

        case ArrowDown:
          ev.preventDefault();
          if (!open) {
            showDatePickerPopup();
          }
          break;

        default:
          break;
      }
    },
    [calendarDismissed, dismissDatePickerPopup, open, props.allowTextInput, showDatePickerPopup, validateTextInput],
  );

  const onInputFocus: React.FocusEventHandler<HTMLInputElement> = React.useCallback((): void => {
    if (disableAutoFocus) {
      return;
    }

    if (!allowTextInput) {
      if (!preventFocusOpeningPicker.current) {
        showDatePickerPopup();
      }
      // eslint-disable-next-line react-hooks/immutability
      preventFocusOpeningPicker.current = false;
    }
  }, [allowTextInput, disableAutoFocus, preventFocusOpeningPicker, showDatePickerPopup]);

  const onInputClick: React.MouseEventHandler<HTMLInputElement> = React.useCallback((): void => {
    // default openOnClick to !props.disableAutoFocus for legacy support of disableAutoFocus behavior
    if ((props.openOnClick || !props.disableAutoFocus) && !open && !props.disabled) {
      showDatePickerPopup();
      return;
    }

    if (allowTextInput) {
      dismissDatePickerPopup();
    }
  }, [
    allowTextInput,
    dismissDatePickerPopup,
    open,
    props.disabled,
    props.disableAutoFocus,
    props.openOnClick,
    showDatePickerPopup,
  ]);

  const onIconClick = (ev: React.MouseEvent<HTMLElement>): void => {
    ev.preventDefault();
    ev.stopPropagation();
    if (!open && !props.disabled) {
      showDatePickerPopup();
    } else if (props.allowTextInput) {
      dismissDatePickerPopup();
    }
  };

  const inputAppearance: InputProps['appearance'] = underlined
    ? 'underline'
    : borderless
    ? 'filled-lighter'
    : 'outline';

  const [triggerWrapperRef, popupRef] = usePopupPositioning(props);

  const inputRoot = slot.always(props.root, {
    defaultProps: {
      ref: triggerWrapperRef,
    },
    elementType: 'span',
  });
  inputRoot.ref = useMergedRefs(inputRoot.ref, triggerWrapperRef);

  const input = slot.always(props.input, {
    elementType: 'input',
  });
  input.ref = useMergedRefs(input.ref, ref, rootRef);

  // Props to create a semantic but non-focusable button on the element with the click-to-open handler
  // Used for voice control and touch screen reader accessibility
  const inputLabelledBy = props['aria-labelledby'];
  const inputId = props.id ?? defaultId;
  const iconA11yProps = React.useMemo(
    () => ({
      role: 'button',
      'aria-expanded': open,
      'aria-labelledby': inputLabelledBy ?? inputId,
    }),
    [open, inputLabelledBy, inputId],
  );

  const contentAfter = slot.always(props.contentAfter || {}, {
    defaultProps: {
      children: <CalendarMonthRegular />,
      ...iconA11yProps,
    },
    elementType: 'span',
  });
  contentAfter.onClick = useEventCallback(mergeCallbacks(contentAfter.onClick, onIconClick));

  const root = slot.always(restOfProps, {
    defaultProps: {
      appearance: inputAppearance,
      'aria-controls': open ? popupSurfaceId : undefined,
      'aria-expanded': open,
      'aria-haspopup': 'dialog',
      readOnly: !allowTextInput,
      role: 'combobox',
      id: inputId,
    },
    elementType: Input,
  });
  root.root = inputRoot;
  root.input = input;
  root.contentAfter = contentAfter;
  root.onChange = useEventCallback(mergeCallbacks(root.onChange, onInputChange));
  root.onBlur = useEventCallback(mergeCallbacks(root.onBlur, onInputBlur));
  root.onKeyDown = useEventCallback(mergeCallbacks(root.onKeyDown, onInputKeyDown));
  root.onFocus = useEventCallback(mergeCallbacks(root.onFocus, onInputFocus));
  root.onClick = useEventCallback(mergeCallbacks(root.onClick, onInputClick));

  const { modalAttributes } = useModalAttributes({ trapFocus: true, alwaysFocusable: true, legacyTrapFocus: true });
  const popupSurface = open
    ? slot.optional(props.popupSurface, {
        renderByDefault: true,
        defaultProps: {
          'aria-label': 'Calendar',
          'aria-modal': true,
          id: popupSurfaceId,
          role: 'dialog',
          ref: popupRef,
          ...modalAttributes,
        },
        elementType: 'div',
      })
    : undefined;
  const { targetDocument } = useFluent();
  useOnClickOutside({
    element: targetDocument,
    callback: ev => dismissDatePickerPopup(undefined, isFocusOutside({ triggerRef: triggerWrapperRef, popupRef })),
    refs: [triggerWrapperRef, popupRef],
    disabled: !open,
  });
  useOnFocusOutside({
    callback: () => dismissDatePickerPopup(undefined, true),
    triggerRef: triggerWrapperRef,
    popupRef,
    disabled: !open,
  });
  useOnScrollOutside({
    element: targetDocument,
    callback: ev => dismissDatePickerPopup(),
    refs: [triggerWrapperRef, popupRef],
    disabled: !open,
  }); // When the popup is opened, focus should go to the calendar.
  // In v8 this was done by focusing after the callout was positioned, but in v9 this can be simulated by using a
  // useEffect hook.
  React.useEffect(() => {
    if (open && !props.disabled && calendar.current) {
      calendar.current.focus();
    }
  }, [disableAutoFocus, open, props.disabled]);
  // eslint-disable-next-line react-hooks/refs
  const calendarShorthand = slot.always(props.calendar, {
    defaultProps: {
      allFocusable,
      componentRef: calendar,
      dateTimeFormatter,
      firstDayOfWeek,
      firstWeekOfYear,
      highlightCurrentMonth,
      highlightSelectedMonth,
      isMonthPickerVisible,
      maxDate,
      minDate,
      showCloseButton,
      showGoToToday,
      showMonthPickerAsOverlay,
      showWeekNumbers,
      strings,
      today,
      value: selectedDate || initialPickerDate,
    },
    elementType: Calendar,
  });
  const { onDismiss: onCalendarDismiss, onSelectDate: onCalendarSelectDate } = calendarShorthand;
  calendarShorthand.onDismiss = useEventCallback(() => {
    runLocked(() => onCalendarDismiss?.());
    calendarDismissed();
  });
  calendarShorthand.onSelectDate = useEventCallback((date: Date, selectedDateRangeArray?: Date[]) => {
    runLocked(() => onCalendarSelectDate?.(date, selectedDateRangeArray));
    calendarDismissed(date);
  });
  const state: DatePickerState = {
    disabled: !!props.disabled,
    inlinePopup,
    components: { root: Input, calendar: Calendar as React.FC<Partial<CalendarProps>>, popupSurface: 'div' },
    calendar: calendarShorthand,
    mountNode,
    root,
    popupSurface,
  };

  state.root.value = formattedDate;

  return state;
};
