import { isHTMLElement } from '@fluentui/react-utilities';

const TEXT_FIELD_SELECTOR =
  'input:not([type="checkbox" i]):not([type="radio" i]):not([type="range" i]):not([type="color" i]):not([type="file" i])' +
  ':not([type="button" i]):not([type="submit" i]):not([type="reset" i]):not([type="image" i]), ' +
  'textarea, [contenteditable=""], [contenteditable="true" i], [contenteditable="plaintext-only" i]';

/**
 * Whether the user can enter text in the element, so that a key such as Delete belongs to it.
 * An element inside of one with `contenteditable` is editable too, without an attribute of its own.
 */
export const isTextField = (element: unknown): boolean =>
  isHTMLElement(element) && (element.isContentEditable || element.matches(TEXT_FIELD_SELECTOR));

/**
 * Whether ArrowUp and ArrowDown belong to the element, because they move the caret or change the value.
 * The listener of the Toaster is native and runs before the handlers of React, so it can't check `defaultPrevented`.
 */
export const needsArrowKeys = (element: unknown): boolean =>
  isTextField(element) ||
  (isHTMLElement(element) &&
    element.matches('select, input[type="range" i], input[type="radio" i], [role="combobox" i]'));
