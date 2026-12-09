import { fireEvent } from '@testing-library/react';

/**
 * Presses Tab on `target` the way Tabster sees it: a `tabster:movefocus` event is dispatched with the Tab keydown as
 * its related event. By default the keydown is stopped before React handles it, isolating the movefocus handling path;
 * pass `propagateKeyDown` to let React's `onKeyDown` also handle the same event.
 */
export function pressTabWithTabsterMoveFocus(
  target: HTMLElement,
  { propagateKeyDown = false }: { propagateKeyDown?: boolean } = {},
): void {
  const doc = target.ownerDocument;
  const onKeyDown = (event: KeyboardEvent) => {
    if (!propagateKeyDown) {
      event.stopImmediatePropagation();
    }
    doc.dispatchEvent(new CustomEvent('tabster:movefocus', { cancelable: true, detail: { relatedEvent: event } }));
  };

  doc.addEventListener('keydown', onKeyDown, true);
  try {
    fireEvent.keyDown(target, { key: 'Tab' });
  } finally {
    doc.removeEventListener('keydown', onKeyDown, true);
  }
}
