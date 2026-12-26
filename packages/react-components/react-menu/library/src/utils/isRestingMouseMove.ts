import type * as React from 'react';

/**
 * WebKit also dispatches a `mousemove`, with a movement of 0, when something scrolls under a resting mouse. While the
 * focus is visible, as after a key press, neither the focus nor a submenu should follow that one. The first mouse event of
 * a page can have a movement of 0 too, and so have events from scripts, but those aren't trusted.
 */
export const isRestingMouseMove = (event: React.MouseEvent): boolean =>
  event.isTrusted &&
  event.movementX === 0 &&
  event.movementY === 0 &&
  !!event.currentTarget.ownerDocument.activeElement?.matches(':focus-visible');
