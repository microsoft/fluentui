import { ArrowUp } from '@fluentui/keyboard-keys';
import { isHTMLElement } from '@fluentui/react-utilities';

const TEXT_FIELD_SELECTOR =
  'input:not([type="checkbox" i]):not([type="radio" i]):not([type="range" i]):not([type="color" i]):not([type="file" i])' +
  ':not([type="button" i]):not([type="submit" i]):not([type="reset" i]):not([type="image" i]), ' +
  'textarea, [contenteditable=""], [contenteditable="true" i], [contenteditable="plaintext-only" i]';

/**
 * Whether the user can enter text in the element, so that a key such as Delete belongs to it.
 */
export const isTextField = (element: unknown): boolean =>
  isHTMLElement(element) && element.matches(TEXT_FIELD_SELECTOR);

/**
 * Whether ArrowUp or ArrowDown belongs to the element, because it moves the caret or changes the value.
 * As in the arrow navigation of Tabster, ArrowUp leaves a text field from the start of its text, and ArrowDown from the end.
 */
export const usesArrowKey = (element: unknown, key: string): boolean => {
  if (!isHTMLElement(element)) {
    return false;
  }

  if (element.matches('select, input[type="range" i]')) {
    return true;
  }

  if (
    isTextField(element) &&
    (isHTMLElement(element, { constructorName: 'HTMLInputElement' }) ||
      isHTMLElement(element, { constructorName: 'HTMLTextAreaElement' }))
  ) {
    const { selectionStart, selectionEnd, type, value } = element;
    if (selectionStart === null) {
      // The type has no caret position. ArrowUp and ArrowDown change the value then, for example of "number", but not of "email".
      return type !== 'email';
    }
    const isAtEdge = key === ArrowUp ? selectionEnd === 0 : selectionStart === value.length;
    return !isAtEdge;
  }

  return isTextField(element);
};
