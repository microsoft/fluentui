'use client';

import * as React from 'react';
import { Escape } from '@fluentui/keyboard-keys';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { isEscapeForLayer, isInTopLayer, isNativeEscapeAction } from './utils';
import { findEscapeOwner, pushEscapeLayer } from './escapeStack';
import type { EscapeLayer } from './escapeStack';
import type { UseLayerEscapeOptions } from './types';

/**
 * Whether the browser leaves Escape to the page: not for an `auto` or `hint` popover. A `popover="hint"` reads back as
 * `manual` where `hint` is unsupported, and the property is missing without the Popover API.
 */
const needsEscapeHandling = (element: HTMLElement): boolean => {
  const popover = (element as HTMLElement & { popover?: string | null }).popover;
  return popover !== 'auto' && popover !== 'hint';
};

/**
 * Closes a top-layer element on Escape where the browser doesn't, or reports every Escape with `when: 'always'`.
 *
 * Every open layer joins the per-document Escape stack (see `escapeStack.ts`), and an Escape goes to one layer only:
 * - an Escape already prevented, by a focused control, a nested layer or the page, is left alone, and so is one the
 *   focused control takes as its default action, like a search field clearing its text;
 * - a layer yields, without preventing the Escape, to a newer shown layer that takes it: a `listen: 'document'` layer
 *   such as a tooltip, a popover the browser closes, or a nested layer the Escape bubbled through;
 * - otherwise `onEscape` runs, then the Escape is prevented, so outer layers and the browser leave it alone. With
 *   `listen: 'layer'` it is also stopped; a window listener only prevents it, so the rest of the page still sees it.
 */
export const useLayerEscape = (
  ref: React.RefObject<HTMLElement | null>,
  options: UseLayerEscapeOptions,
): { onKeyDown: (event: React.KeyboardEvent) => void } => {
  const { open, onEscape, when = 'manual', listen = 'layer', scope } = options;
  const { targetDocument } = useFluent();

  // The last Escape that bubbled through this layer's React tree.
  const lastSeenEvent = React.useRef<KeyboardEvent | null>(null);
  const takes = useEventCallback((event: KeyboardEvent) =>
    listen === 'layer' ? lastSeenEvent.current === event : scope === undefined || scope(event),
  );
  // A browser close leaves a controlled `open` true while the element is hidden.
  const [layer] = React.useState<EscapeLayer>(() => ({
    isShown: () => !!ref.current && isInTopLayer(ref.current),
    takes,
    element: () => ref.current,
  }));

  const handleEscape = (
    event: KeyboardEvent | React.KeyboardEvent,
    nativeEvent: KeyboardEvent,
    isOwner: (element: HTMLElement, doc: Document) => boolean,
  ) => {
    const element = ref.current;
    if (
      event.key !== Escape ||
      // Checked again here: a handler that ran since the Escape was dispatched may have prevented it.
      nativeEvent.defaultPrevented ||
      !open ||
      !element ||
      !targetDocument ||
      (when !== 'always' && !needsEscapeHandling(element)) ||
      isNativeEscapeAction(nativeEvent) ||
      !isOwner(element, targetDocument)
    ) {
      return;
    }
    // Before `preventDefault()`, so `onEscape` can detect a veto.
    onEscape(event);
    event.preventDefault();
    if (listen === 'layer') {
      event.stopPropagation();
    }
  };

  const onKeyDown = useEventCallback((event: React.KeyboardEvent) => {
    if (listen !== 'layer' || event.key !== Escape) {
      return;
    }
    const nativeEvent = event.nativeEvent;
    lastSeenEvent.current = nativeEvent;
    handleEscape(
      event,
      nativeEvent,
      (element, doc) => isEscapeForLayer(element, nativeEvent) && !findEscapeOwner(doc, nativeEvent, layer),
    );
  });

  const onWindowKeyDown = useEventCallback((event: KeyboardEvent) =>
    handleEscape(event, event, (_, doc) => findEscapeOwner(doc, event) === layer),
  );

  // Independent of the element, so one mounted after opening is covered.
  useIsomorphicLayoutEffect(() => {
    if (!open || !targetDocument) {
      return;
    }
    const remove = pushEscapeLayer(targetDocument, layer);
    const targetWindow = targetDocument.defaultView;
    if (listen !== 'document' || !targetWindow) {
      return remove;
    }
    // Last in the bubble phase on the window, so the focused control, every React handler (also React 16, which listens
    // on the document) and every document and window listener can handle, prevent or stop the Escape first. The
    // listener is added again as each key goes down, so it runs after window listeners added since it opened; the
    // browser takes the listeners of a phase when it reaches it.
    const moveToEnd = (event: KeyboardEvent) => {
      if (event.key === Escape) {
        targetWindow.removeEventListener('keydown', onWindowKeyDown);
        targetWindow.addEventListener('keydown', onWindowKeyDown);
      }
    };
    targetWindow.addEventListener('keydown', moveToEnd, true);
    targetWindow.addEventListener('keydown', onWindowKeyDown);
    return () => {
      remove();
      targetWindow.removeEventListener('keydown', moveToEnd, true);
      targetWindow.removeEventListener('keydown', onWindowKeyDown);
    };
  }, [layer, open, listen, onWindowKeyDown, targetDocument]);

  return { onKeyDown };
};
