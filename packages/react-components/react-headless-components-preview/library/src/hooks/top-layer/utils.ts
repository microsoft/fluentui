import { elementContains } from '@fluentui/react-utilities';

export const log = (level: 'warn' | 'error', message: string): void => {
  // eslint-disable-next-line no-console
  console[level](`@fluentui/react-headless-components-preview [top layer]: ${message}`);
};

/**
 * The focused element in the element's own root. Inside a shadow root, `document.activeElement` is only the host.
 */
export const getActiveElement = (element: Element): Element | null => {
  const root = element.getRootNode();
  const ShadowRootConstructor = element.ownerDocument.defaultView?.ShadowRoot;
  const shadowActiveElement =
    ShadowRootConstructor && root instanceof ShadowRootConstructor ? root.activeElement : null;
  return shadowActiveElement ?? element.ownerDocument.activeElement;
};

/**
 * The focused element, followed into open shadow roots: the control itself rather than its shadow host.
 */
export const getDeepActiveElement = (targetDocument: Document): Element | null => {
  let activeElement = targetDocument.activeElement;
  while (activeElement?.shadowRoot?.activeElement) {
    activeElement = activeElement.shadowRoot.activeElement;
  }
  return activeElement;
};

export const isDialogElement = (element: Element | null | undefined): element is HTMLDialogElement =>
  !!element && typeof (element as HTMLDialogElement).showModal === 'function';

/**
 * Falls back to the class `@oddbird/popover-polyfill` sets where `:popover-open` is unsupported (jsdom, old engines).
 */
export const isPopoverOpen = (element: Element): boolean => {
  try {
    return element.matches(':popover-open');
  } catch {
    return element.classList.contains(':popover-open');
  }
};

export const isInTopLayer = (element: HTMLElement): boolean =>
  (isDialogElement(element) && element.open) || isPopoverOpen(element);

/**
 * Whether a `<dialog>` is open modally, not as a popover. Falls back to `open` where `:modal` is unsupported
 * (jsdom).
 */
export const isModal = (element: HTMLDialogElement): boolean => {
  try {
    return element.matches(':modal');
  } catch {
    return element.open;
  }
};

const isLayerElement = (node: EventTarget): boolean => !!(node as Element).matches?.('[popover], dialog');

/**
 * Whether the Escape `event` is for `layer`: not when it comes from a popover or dialog nested inside it, including one
 * inside a shadow root. Content portaled out of `layer`, to the page or into a layer that encloses it (also across a
 * shadow root), still counts.
 * Call it while the event is dispatched.
 */
export const isEscapeForLayer = (layer: Element, event: Event): boolean => {
  const targetLayer = event.composedPath().find(isLayerElement) as Element | undefined;
  return !targetLayer || elementContains(targetLayer, layer);
};

/**
 * Whether the focused control takes the Escape `event` as its default action, as a search field with text does to clear
 * it. The browser then closes no top-layer element on it, so no layer should either.
 * Call it while the event is dispatched.
 */
export const isNativeEscapeAction = (event: Event): boolean => {
  const target = event.composedPath()[0] as Partial<HTMLInputElement> | undefined;
  return (
    target?.tagName === 'INPUT' && target.type === 'search' && !!target.value && !target.readOnly && !target.disabled
  );
};

/**
 * Calls `onFinished` once the finite animations on the element and its pseudo-elements (`::backdrop`, `::before`,
 * `::after`) end, or right away when none run. Animations on descendants are ignored. Returns a cancel function.
 */
export const waitForAnimations = (element: HTMLElement, onFinished: () => void): (() => void) => {
  const animations = (element.getAnimations?.({ subtree: true }) ?? []).filter(animation => {
    const effect = animation.effect;
    return (
      effect &&
      'target' in effect &&
      effect.target === element &&
      animation.playState === 'running' &&
      Number.isFinite(effect.getComputedTiming().endTime)
    );
  });

  if (animations.length === 0) {
    onFinished();
    return () => undefined;
  }

  let cancelled = false;
  let remaining = animations.length;
  const handleAnimationFinished = () => {
    if (!cancelled && --remaining === 0) {
      onFinished();
    }
  };
  animations.forEach(animation => {
    animation.finished.then(handleAnimationFinished, handleAnimationFinished);
  });

  return () => {
    cancelled = true;
  };
};
