import * as keys from '@fluentui/keyboard-keys';
import type * as React from 'react';

/**
 * enum of actions available in any type of managed dropdown control
 * e.g. combobox, select, datepicker, menu
 */
export type DropdownActions =
  | 'Close'
  | 'CloseSelect'
  | 'First'
  | 'Last'
  | 'Next'
  | 'None'
  | 'Open'
  | 'PageDown'
  | 'PageUp'
  | 'Previous'
  | 'Select'
  | 'Tab'
  | 'Type';

export interface DropdownActionOptions {
  open?: boolean;
  multiselect?: boolean;
}

/**
 * Converts a keyboard interaction into a defined action
 */
export function getDropdownActionFromKey(
  e: KeyboardEvent | React.KeyboardEvent,
  options: DropdownActionOptions = {},
): DropdownActions {
  const { open = true, multiselect = false } = options;
  const code = e.key;
  const { altKey, ctrlKey, key, metaKey } = e;

  // typing action occurs whether open or closed
  if (key.length === 1 && code !== keys.Space && !altKey && !ctrlKey && !metaKey) {
    return 'Type';
  }

  // while an IME (e.g. Korean, Japanese, Chinese input) is composing, Enter commits the text,
  // Escape cancels it and arrow keys move through candidates, so the dropdown must not act on them
  if (isComposing(e)) {
    return 'None';
  }

  // handle opening the dropdown if closed
  if (!open) {
    if (code === keys.ArrowDown || code === keys.ArrowUp || code === keys.Enter || code === keys.Space) {
      return 'Open';
    }

    // if the dropdown is closed and an action did not match the above, do nothing
    return 'None';
  }

  // select or close actions
  if ((code === keys.ArrowUp && altKey) || code === keys.Enter || (!multiselect && code === keys.Space)) {
    return 'CloseSelect';
  }
  if (multiselect && code === keys.Space) {
    return 'Select';
  }
  if (code === keys.Escape) {
    return 'Close';
  }

  // navigation interactions
  if (code === keys.ArrowDown) {
    return 'Next';
  }
  if (code === keys.ArrowUp) {
    return 'Previous';
  }
  if (code === keys.Home) {
    return 'First';
  }
  if (code === keys.End) {
    return 'Last';
  }
  if (code === keys.PageUp) {
    return 'PageUp';
  }
  if (code === keys.PageDown) {
    return 'PageDown';
  }
  if (code === keys.Tab) {
    return 'Tab';
  }

  // if nothing matched, return none
  return 'None';
}

export function isComposing(e: KeyboardEvent | React.KeyboardEvent): boolean {
  const nativeEvent = 'nativeEvent' in e ? e.nativeEvent : e;
  // keyCode 229 covers Safari, which fires the keydown that ends a composition after compositionend
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  return nativeEvent.isComposing || nativeEvent.keyCode === 229;
}
