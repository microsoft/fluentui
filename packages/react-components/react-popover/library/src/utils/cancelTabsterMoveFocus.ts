import { TabsterMoveFocusEventName, type TabsterMoveFocusEvent } from '@fluentui/react-tabster';

/**
 * In a focusable group, Tabster moves the focus to the group on Escape. It queues that move before React handles the
 * key press and dispatches `tabster:movefocus` first. This cancels the move that belongs to `keyDownEvent`.
 */
export function cancelTabsterMoveFocus(keyDownEvent: KeyboardEvent, targetDocument: Document | undefined): void {
  const onMoveFocus = (e: TabsterMoveFocusEvent) => {
    if (e.detail.relatedEvent === keyDownEvent) {
      e.preventDefault();
    }
  };

  targetDocument?.addEventListener(TabsterMoveFocusEventName, onMoveFocus);
  // Tabster has set its timer of 0 ms already, so it runs before this one
  targetDocument?.defaultView?.setTimeout(() => {
    targetDocument.removeEventListener(TabsterMoveFocusEventName, onMoveFocus);
  }, 0);
}
