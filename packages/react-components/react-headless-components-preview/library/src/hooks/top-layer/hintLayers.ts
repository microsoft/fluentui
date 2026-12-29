import { isPopoverOpen } from './utils';

/**
 * Logical `hint` popovers, like tooltips, shown as `manual` popovers so their Escape, outside click and replacement
 * follow the page and the Escape stack instead of racing the browser. As with `popover="hint"`, one is shown per
 * document: showing another one, a plain `hint` popover or an `auto` popover hides it, and showing one hides a plain
 * `hint` popover.
 *
 * Each cause is a single request, consumed once whichever path (an own show, the browser's `toggle` event) settles it,
 * so a hide callback runs once per request even when React commits synchronously in between.
 */
type Hint = { hide: () => void; element: HTMLElement };

type DocumentHints = {
  /** The logical hint registered as shown, while its element is in the top layer. */
  shown?: Hint;
  /** Mounted observers: the listeners below are added while there is one. */
  observers: number;
  /** Plain `hint` popovers the browser was asked to open and not seen closed since, from `beforetoggle` on. */
  nativeHints: Set<HTMLElement>;
  /** `auto` and `hint` popovers asked to open while a logical hint was shown: hidden once each open is confirmed. */
  requests: Map<HTMLElement, Hint>;
  /**
   * Logical hints the browser started showing (`beforetoggle`), in that order, not yet registered: one is confirmed on
   * its queued `toggle` event, so a hint shown in the meantime is newer and supersedes it.
   */
  pending: Map<HTMLElement, Hint>;
  onBeforeToggle: (event: Event) => void;
  onToggle: (event: Event) => void;
};

const documents = new WeakMap<Document, DocumentHints>();

type PopoverElement = HTMLElement & { popover?: string | null };

/** The shown logical hint, if its element is still in the top layer. */
const currentHint = (hints: DocumentHints): Hint | undefined =>
  hints.shown && isPopoverOpen(hints.shown.element) ? hints.shown : undefined;

/** Settles the open request of `element`: once it is open, the logical hint shown when it was asked to open hides. */
const settle = (hints: DocumentHints, element: HTMLElement) => {
  const hint = hints.requests.get(element);
  if (!hint) {
    return;
  }
  hints.requests.delete(element);
  // Not if the open was canceled, nor when another hint was shown since.
  if (isPopoverOpen(element) && currentHint(hints) === hint) {
    hint.hide();
  }
};

const getDocumentHints = (targetDocument: Document): DocumentHints => {
  let hints = documents.get(targetDocument);
  if (!hints) {
    const created: DocumentHints = {
      observers: 0,
      nativeHints: new Set(),
      requests: new Map(),
      pending: new Map(),
      // The toggle events don't bubble: captured on the document. `beforetoggle` is dispatched synchronously in
      // `showPopover()`, before the element is shown; `toggle` is queued, and confirms an open the browser made.
      onBeforeToggle: event => {
        const target = event.target as PopoverElement;
        if ((event as ToggleEvent).newState !== 'open' || (target.popover !== 'auto' && target.popover !== 'hint')) {
          return;
        }
        if (target.popover === 'hint') {
          created.nativeHints.add(target);
        }
        const hint = currentHint(created);
        // A popover opened in the hint keeps it shown, as with `hint` popovers.
        if (hint && !event.composedPath().includes(hint.element)) {
          created.requests.set(target, hint);
        } else {
          created.requests.delete(target);
        }
      },
      onToggle: event => {
        const target = event.target as HTMLElement;
        if ((event as ToggleEvent).newState === 'open') {
          settle(created, target);
        } else {
          created.requests.delete(target);
          created.nativeHints.delete(target);
        }
      },
    };
    hints = created;
    documents.set(targetDocument, hints);
  }
  return hints;
};

/**
 * Observes the popovers opening in `targetDocument` while a logical hint may show there; returns its end. A plain
 * `hint` popover shown before the first observer is not known.
 */
export const observeHints = (targetDocument: Document): (() => void) => {
  const hints = getDocumentHints(targetDocument);
  if (hints.observers++ === 0) {
    targetDocument.addEventListener('beforetoggle', hints.onBeforeToggle, true);
    targetDocument.addEventListener('toggle', hints.onToggle, true);
  }
  return () => {
    if (--hints.observers === 0) {
      targetDocument.removeEventListener('beforetoggle', hints.onBeforeToggle, true);
      targetDocument.removeEventListener('toggle', hints.onToggle, true);
      hints.nativeHints.clear();
      hints.requests.clear();
      hints.pending.clear();
    }
  };
};

/**
 * Registers `element`, just put in the top layer, as the shown logical hint, hidden by `hide`: the logical hint shown
 * before is asked to hide, once, and a plain `hint` popover shown that doesn't contain it is hidden. Returns its
 * removal, for when it leaves the top layer. `nativeOpen` registers an open confirmed with `confirmNativeHint`, shown
 * when its `beforetoggle` was dispatched rather than now.
 */
export const showHint = (
  targetDocument: Document,
  hide: () => void,
  element: HTMLElement,
  nativeOpen = false,
): (() => void) => {
  const hints = getDocumentHints(targetDocument);
  const previous = currentHint(hints);
  const hint: Hint = { hide, element };
  hints.shown = hint;

  // The logical hints the browser started showing before this one, not registered yet: superseded, so not registered
  // later. Those it started showing after a confirmed browser open, in the same task, are newer: they stay, and
  // replace this one when they are confirmed.
  if (!nativeOpen) {
    hints.pending.delete(element);
  }
  for (const pendingHint of [...hints.pending.values()]) {
    hints.pending.delete(pendingHint.element);
    if (pendingHint.element === element) {
      break;
    }
    if (isPopoverOpen(pendingHint.element)) {
      pendingHint.hide();
    }
  }

  for (const nativeHint of [...hints.nativeHints]) {
    // Checked now, not on its queued `toggle`: it can be opened in the same task.
    if (!isPopoverOpen(nativeHint)) {
      hints.nativeHints.delete(nativeHint);
    } else if (!nativeHint.contains(element)) {
      nativeHint.hidePopover();
    }
  }

  if (previous && previous.element !== element) {
    previous.hide();
  }

  return () => {
    if (hints.shown === hint) {
      hints.shown = undefined;
    }
  };
};

/**
 * Settles the open request of `element` right after this library tried to show it, so the logical hint shown before
 * hides in the same commit, not on the queued `toggle` event (which then finds nothing to do).
 */
export const settleHintRequest = (targetDocument: Document, element: HTMLElement): void => {
  const hints = documents.get(targetDocument);
  if (hints) {
    settle(hints, element);
  }
};

/**
 * Records that the browser started showing the logical hint `element` (its `beforetoggle` event), hidden by `hide` if a
 * logical hint is shown after it but before the open is confirmed with `confirmNativeHint`.
 */
export const beginNativeHint = (targetDocument: Document, hide: () => void, element: HTMLElement): void => {
  const hints = getDocumentHints(targetDocument);
  hints.pending.delete(element);
  hints.pending.set(element, { hide, element });
};

/**
 * Confirms the open `beginNativeHint` recorded: whether `element` is to be registered with `showHint`, passing
 * `nativeOpen`, now, i.e. it is shown and no logical hint was shown since it started opening. Kept recorded until then,
 * so the registration knows which browser opens began after it.
 */
export const confirmNativeHint = (targetDocument: Document, element: HTMLElement): boolean => {
  const hints = documents.get(targetDocument);
  if (!hints?.pending.has(element)) {
    return false;
  }
  if (!isPopoverOpen(element)) {
    hints.pending.delete(element);
    return false;
  }
  return true;
};
