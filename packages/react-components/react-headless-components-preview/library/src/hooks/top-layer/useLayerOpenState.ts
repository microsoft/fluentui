'use client';

import * as React from 'react';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useEventCallback, useForceUpdate, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { isInTopLayer, isPopoverOpen, log } from './utils';
import { markLayerShown, pushEscapeLayer } from './escapeStack';
import type { EscapeLayer } from './escapeStack';
import { beginNativeHint, confirmNativeHint, settleHintRequest, showHint } from './hintLayers';
import { useTopLayerParent } from './topLayerParent';
import type { TopLayerParent } from './topLayerParent';
import type {
  DialogAdapter,
  LayerLifecycleCallbacks,
  ToggleEvent,
  TopLayerMode,
  TopLayerOpenChangeData,
  UseLayerOpenStateOptions,
} from './types';
import { useElementListeners } from './useElementListeners';

const POPOVER_EVENTS = ['beforetoggle', 'toggle'];
const DIALOG_EVENTS = [...POPOVER_EVENTS, 'cancel', 'close'];

const showPopover = (element: HTMLElement): boolean => {
  if (isPopoverOpen(element)) {
    return false;
  }

  if (typeof element.showPopover !== 'function') {
    if (process.env.NODE_ENV !== 'production') {
      log(
        'warn',
        'the Popover API is not supported in this browser. Include a popover polyfill for better browser support.',
      );
    }

    return false;
  }

  try {
    element.showPopover();
    // A `beforetoggle` listener can cancel the show.
    return isPopoverOpen(element);
  } catch {
    return false;
  }
};

/**
 * Open state of a top-layer element, kept in sync with the browser: shows and hides the element with the Popover API,
 * and reports opens and closes the browser makes. Compose with `useLayerPresence` for mounting and exit animations.
 * For `mode="modal"`, use `useDialogLayerOpenState`.
 */
export const useLayerOpenState = (
  ref: React.RefObject<HTMLElement | null>,
  options: UseLayerOpenStateOptions,
): TopLayerParent => useLayerOpenStateWith(ref, options);

/**
 * The shared implementation. Only `useDialogLayerOpenState` passes `dialog` and `lifecycle`; only Tooltip passes `hint`,
 * the hide request of a logical hint (`hintLayers.ts`), registered each time the element enters the top layer.
 *
 * Returns the element as the top-layer parent of the layers rendered in it: pass it to `provideTopLayerParent`, so a
 * nested layer opened in the same commit is shown after it, above it.
 */
export const useLayerOpenStateWith = (
  ref: React.RefObject<HTMLElement | null>,
  options: UseLayerOpenStateOptions<TopLayerMode>,
  dialog?: DialogAdapter,
  lifecycle?: LayerLifecycleCallbacks,
  handlesEscape = false,
  hint?: () => void,
): TopLayerParent => {
  const { open, mode } = options;
  const { targetDocument } = useFluent();
  const parent = useTopLayerParent();

  const [syncToken, resync] = React.useReducer((count: number) => count + 1, 0);
  const scheduleDevCloseCheck = useForceUpdate();

  const openRef = React.useRef(false);
  const shownElement = React.useRef<HTMLElement | null>(null);
  const shownPopoverMode = React.useRef<string | null>(null);
  // An element the browser started opening, already passed to `onBeforeShow`.
  const nativeShowElement = React.useRef<HTMLElement | null>(null);
  const warnedNativeOpen = React.useRef(false);
  const devCloseCheckPending = React.useRef(false);
  // Where the element is between show and hide, so each hide callback runs once per close.
  const phase = React.useRef<'hidden' | 'shown' | 'hiding'>('hidden');
  // Set while this hook shows the element; its events then aren't a browser open.
  const ownShow = React.useRef(false);
  // Set while the show waits for the parent to be shown; the show is then still a fresh one.
  const pendingShow = React.useRef(false);
  // Shows of nested layers waiting for this element to be shown.
  const [deferredShows] = React.useState(() => new Set<() => void>());
  // An element the browser is opening while `open` may already be true, e.g. a controlled layer it closed earlier.
  const nativeOpenElement = React.useRef<HTMLElement | null>(null);
  // The logical hint registration of the element while it is in the top layer: made as it enters it, whether this hook
  // or the browser showed it, so not by an effect replay or for an element not rendered yet.
  const hintRegistration = React.useRef<{ element: HTMLElement; release: () => void } | undefined>(undefined);
  const releaseHint = () => {
    hintRegistration.current?.release();
    hintRegistration.current = undefined;
  };
  const registerHint = (element: HTMLElement, nativeOpen = false) => {
    if (hint && targetDocument) {
      releaseHint();
      hintRegistration.current = { element, release: showHint(targetDocument, hint, element, nativeOpen) };
    }
  };
  React.useEffect(
    () => () => {
      // Kept through a Strict Mode replay, where the element stays shown: released once it left the top layer.
      const registered = hintRegistration.current?.element;
      if (registered && !(registered.isConnected && isPopoverOpen(registered))) {
        releaseHint();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const notifyBeforeHide = (element: HTMLElement) => {
    if (phase.current === 'shown') {
      phase.current = 'hiding';
      lifecycle?.onBeforeHide(element);
    }
  };

  const notifyHide = (element: HTMLElement) => {
    if (phase.current !== 'hidden') {
      phase.current = 'hidden';
      lifecycle?.onHide(element);
    }
  };

  const reportNativeClose = (data: TopLayerOpenChangeData) => {
    if (!openRef.current) {
      return;
    }

    options.onOpenChange?.(false, data);

    if (process.env.NODE_ENV !== 'production') {
      devCloseCheckPending.current = true;
      scheduleDevCloseCheck();
    }
  };

  const handleBeforeToggle = (event: Event) => {
    const element = event.currentTarget as HTMLElement;
    if ((event as ToggleEvent).newState === 'closed') {
      notifyBeforeHide(element);
    } else {
      shownPopoverMode.current = element.getAttribute('popover');
      if (ownShow.current) {
        return;
      }
      // A browser open puts the element at the top of the top layer. Marked now, as its `toggle` event is queued and
      // a layer React shows in the meantime is above it.
      nativeOpenElement.current = element;
      if (targetDocument) {
        markLayerShown(targetDocument, element);
        if (hint) {
          // Registered on its `toggle` event, unless a hint shown meanwhile supersedes it: then it is asked to hide, or
          // closed without a report if `open` is false.
          beginNativeHint(
            targetDocument,
            () => (openRef.current ? hint() : isPopoverOpen(element) && element.hidePopover()),
            element,
          );
        }
      }
      // A browser open: call `onBeforeShow` now, before `[autofocus]` takes focus, not once React accepts the open.
      if (!openRef.current && nativeShowElement.current !== element) {
        nativeShowElement.current = element;
        lifecycle?.onBeforeShow(element);
      }
    }
  };

  const handleToggle = (event: Event) => {
    const element = event.currentTarget as HTMLElement;
    const newState = (event as ToggleEvent).newState;
    if ((newState === 'open') !== isInTopLayer(element)) {
      return;
    }

    if (newState === 'open') {
      const nativeOpen = nativeOpenElement.current === element;
      nativeOpenElement.current = null;
      // Only if `open` stayed true, e.g. a controlled layer the browser closed: an open React didn't accept isn't
      // registered, so the hint shown before stays.
      if (nativeOpen && openRef.current && targetDocument && confirmNativeHint(targetDocument, element)) {
        registerHint(element, true);
      }

      if (openRef.current) {
        // Shown again while `open` stayed true, e.g. a controlled layer the browser closed: track it as shown.
        if (nativeOpen) {
          resync();
        }
        return;
      }

      if (options.onOpenChange) {
        options.onOpenChange(true, { type: 'native-open', event });
      } else if (process.env.NODE_ENV !== 'production' && !warnedNativeOpen.current) {
        warnedNativeOpen.current = true;
        log(
          'warn',
          'the browser opened a top-layer element while `open` is false (e.g. a `popovertarget` invoker). ' +
            'Pass `onOpenChange` to sync it into React state.',
        );
      }

      resync();
      return;
    }

    if (dialog?.usesDialogEvents(element, mode)) {
      return;
    }

    if (openRef.current && element.getAttribute('popover') !== shownPopoverMode.current) {
      resync();
      return;
    }

    releaseHint();
    notifyHide(element);
    reportNativeClose({ type: 'light-dismiss', event });
  };

  const handleDialogEvent = (event: Event) => {
    const element = event.currentTarget as HTMLElement;
    if (event.target === element) {
      if (event.type === 'cancel') {
        notifyBeforeHide(element);
      } else if (!isInTopLayer(element)) {
        notifyHide(element);
      }
    }
    dialog?.handleEvent(event, type => reportNativeClose({ type, event }));
  };

  const handleEvent = useEventCallback((event: Event) => {
    if (event.type === 'beforetoggle') {
      handleBeforeToggle(event);
    } else if (event.type === 'toggle') {
      handleToggle(event);
    } else {
      handleDialogEvent(event);
    }
  });

  useIsomorphicLayoutEffect(() => {
    if (open && openRef.current && ref.current !== shownElement.current) {
      resync();
    }

    if (process.env.NODE_ENV !== 'production' && devCloseCheckPending.current) {
      devCloseCheckPending.current = false;
      if (open) {
        log(
          'warn',
          '`open` stayed true after `onOpenChange(false)`. The browser already closed the element, so it stays ' +
            'hidden until `open` changes.',
        );
      }
    }
  });

  // A layer the browser closes on Escape takes every Escape in its document, so older layers yield to it.
  const [browserEscapeLayer] = React.useState<EscapeLayer>(() => ({
    isShown: () => !!ref.current && isInTopLayer(ref.current),
    takes: () => true,
    element: () => ref.current,
  }));
  const browserClosesOnEscape = !handlesEscape && (mode === 'auto' || mode === 'hint' || mode === 'modal');
  useIsomorphicLayoutEffect(() => {
    if (open && browserClosesOnEscape && targetDocument) {
      return pushEscapeLayer(targetDocument, browserEscapeLayer);
    }
  }, [open, browserClosesOnEscape, targetDocument, browserEscapeLayer]);

  // Whether the show effect showed, or tried to show, the element for the current open.
  const showAttempted = React.useRef(false);
  const topLayerParent = React.useMemo<TopLayerParent>(
    () => ({
      // `open` from the render, as nested layers check it in their effects, which run before this hook's (and before
      // React attaches the element's ref).
      isPending: () => open && !showAttempted.current,
      defer: show => {
        deferredShows.add(show);
        return () => deferredShows.delete(show);
      },
    }),
    [open, deferredShows],
  );

  useElementListeners(ref, handleEvent, element =>
    dialog?.usesDialogEvents(element, mode) ? DIALOG_EVENTS : POPOVER_EVENTS,
  );

  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    const wasOpen = openRef.current;
    openRef.current = open;

    if (!open) {
      nativeShowElement.current = null;
      pendingShow.current = false;
      showAttempted.current = false;
      if (!element) {
        return;
      }

      if (isInTopLayer(element)) {
        notifyBeforeHide(element);
      }

      releaseHint();
      if (isPopoverOpen(element)) {
        element.hidePopover();
      } else {
        dialog?.hide(element);
      }

      if (!isInTopLayer(element)) {
        notifyHide(element);
      }

      return;
    }

    const fresh = !wasOpen || shownElement.current !== element || pendingShow.current;
    shownElement.current = element;

    const flushDeferredShows = () => {
      for (const deferredShow of [...deferredShows]) {
        deferredShows.delete(deferredShow);
        deferredShow();
      }
    };

    if (!element) {
      releaseHint();
      // Nothing to show them above.
      showAttempted.current = true;
      flushDeferredShows();
      return;
    }

    const show = () => {
      pendingShow.current = false;
      if (fresh && nativeShowElement.current !== element) {
        lifecycle?.onBeforeShow(element);
      }
      nativeShowElement.current = null;

      ownShow.current = true;
      let shown: boolean;
      try {
        shown = dialog?.show(element, mode) ?? showPopover(element);
      } finally {
        ownShow.current = false;
      }
      if (targetDocument) {
        if (shown) {
          markLayerShown(targetDocument, element);
        }
        // The open request this show made while a logical hint was shown: settled now, so the hint hides in this
        // commit, or is kept if the show was canceled.
        settleHintRequest(targetDocument, element);
      }
      if (shown) {
        registerHint(element);
      }

      if (isInTopLayer(element)) {
        phase.current = 'shown';
      }

      if (fresh && (shown || isInTopLayer(element))) {
        options.onShow?.(element);
      }

      // Then the nested layers that opened with it, above it.
      showAttempted.current = true;
      flushDeferredShows();
    };

    // Shown once the layer it is in is: React runs this effect before the parent's.
    if (parent?.isPending()) {
      pendingShow.current = true;
      return parent.defer(show);
    }
    show();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, open, mode, syncToken, parent]);

  return topLayerParent;
};
