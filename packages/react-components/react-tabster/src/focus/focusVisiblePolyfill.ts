import { getParent, isHTMLElement } from '@fluentui/react-utilities';
import type { KeyborgFocusInEvent } from 'keyborg';
import { KEYBORG_FOCUSIN, createKeyborg, disposeKeyborg } from 'keyborg';

import { FOCUS_VISIBLE_ATTR } from './constants';

/**
 * Because `addEventListener` type override falls back to 2nd definition (evt name is unknown string literal)
 * evt is being typed as a base class of MouseEvent -> `Event`.
 * This type is used to override `listener` calls to make TS happy
 */
type ListenerOverride = (evt: Event) => void;

type FocusVisibleState = {
  /**
   * Current element with focus visible in state
   */
  current: HTMLElement | undefined;
};

type HTMLElementWithFocusVisibleScope = {
  focusVisible: boolean | undefined;
} & HTMLElement;

/**
 * Tracks which active polyfill scopes currently own the focus-visible attribute on an element,
 * so disposing one scope does not clear the indicator while another active scope still owns it.
 */
const focusVisibleOwners = new WeakMap<HTMLElement, Set<FocusVisibleState>>();

/**
 * @internal
 * @param scope - Applies the ponyfill to all DOM children
 * @param targetWindow - window
 */
export function applyFocusVisiblePolyfill(scope: HTMLElement, targetWindow: Window): () => void {
  if ((scope as HTMLElementWithFocusVisibleScope).focusVisible) {
    // Focus visible polyfill already applied at this element
    return () => undefined;
  }

  const state: FocusVisibleState = {
    current: undefined,
  };

  const keyborg = createKeyborg(targetWindow);

  function registerElementIfNavigating(el: EventTarget | HTMLElement | null) {
    if (keyborg.isNavigatingWithKeyboard() && isHTMLElement(el) && scopeContains(scope, el)) {
      if (state.current && state.current !== el) {
        disposeCurrentElement();
      }
      state.current = el;
      let owners = focusVisibleOwners.get(el);
      if (!owners) {
        owners = new Set();
        focusVisibleOwners.set(el, owners);
      }
      owners.add(state);
      el.setAttribute(FOCUS_VISIBLE_ATTR, '');
    }
  }

  function disposeCurrentElement() {
    const el = state.current;
    if (el) {
      state.current = undefined;
      const owners = focusVisibleOwners.get(el);
      owners?.delete(state);
      if (!owners || owners.size === 0) {
        focusVisibleOwners.delete(el);
        el.removeAttribute(FOCUS_VISIBLE_ATTR);
      }
    }
  }

  // When navigation mode changes remove the focus-visible selector
  keyborg.subscribe(isNavigatingWithKeyboard => {
    if (!isNavigatingWithKeyboard) {
      disposeCurrentElement();
    } else {
      registerElementIfNavigating(getActiveElement(targetWindow.document));
    }
  });

  // Keyborg's focusin event is delegated so it's only registered once on the window
  // and contains metadata about the focus event
  const keyborgListener = (e: KeyborgFocusInEvent) => {
    disposeCurrentElement();
    const target = e.composedPath()[0];
    registerElementIfNavigating(target);
  };

  // Make sure that when focus leaves the scope, the focus visible class is removed
  const blurListener = (e: FocusEvent) => {
    if (!e.relatedTarget || (isHTMLElement(e.relatedTarget) && !scopeContains(scope, e.relatedTarget))) {
      disposeCurrentElement();
    }
  };

  scope.addEventListener(KEYBORG_FOCUSIN, keyborgListener as ListenerOverride);
  scope.addEventListener('focusout', blurListener);
  (scope as HTMLElementWithFocusVisibleScope).focusVisible = true;

  registerElementIfNavigating(getActiveElement(targetWindow.document));

  // Return disposer
  return () => {
    disposeCurrentElement();

    scope.removeEventListener(KEYBORG_FOCUSIN, keyborgListener as ListenerOverride);
    scope.removeEventListener('focusout', blurListener);
    (scope as HTMLElementWithFocusVisibleScope).focusVisible = undefined;

    disposeKeyborg(keyborg);
  };
}

/**
 * Checks DOM containment across shadow roots while ignoring virtual parents (e.g. portals),
 * matching the real/shadow DOM subtree where focusin/focusout events bubble for this scope.
 */
function scopeContains(scope: HTMLElement, target: Node | null): boolean {
  let current = target;
  while (current) {
    if (current === scope) {
      return true;
    }
    current = getParent(current, { skipVirtual: true });
  }
  return false;
}

function getActiveElement(doc: Document): Element | null {
  let ae = doc.activeElement;
  while (ae?.shadowRoot?.activeElement) {
    ae = ae.shadowRoot.activeElement;
  }
  return ae;
}
