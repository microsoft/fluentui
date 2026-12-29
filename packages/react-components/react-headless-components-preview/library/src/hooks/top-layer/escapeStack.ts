/**
 * Shared Escape ordering for top-layer elements, one stack per document. Every open layer that can take an Escape
 * registers here, so each one can tell whether a newer layer owns the key:
 * - `browser`: the browser closes it on Escape (`auto` popovers, a modal dialog left to `cancel`). Takes every Escape in
 *   its document, as the browser does;
 * - `layer`: closed by its React `onKeyDown`. Takes the Escapes it saw while they bubbled through its React tree,
 *   portals included;
 * - `document`: closed by a window listener, like a tooltip. Takes the Escapes its `scope` accepts.
 *
 * The owner of an Escape is the newest shown layer that takes it. Layers are ordered as the browser orders the top
 * layer, by when their element was last shown (`markLayerShown`); a layer registered before its element is shown counts
 * from its registration, and one registered after keeps the time its element was shown. Nested layers are shown after
 * the layer they are in (see `topLayerParent.ts`), so they are newer.
 */
export type EscapeLayer = {
  /**
   * False while open but hidden, e.g. after the browser closed a controlled layer.
   */
  isShown: () => boolean;
  /**
   * Whether this layer takes the Escape `event`. Called while it is dispatched.
   */
  takes: (event: KeyboardEvent) => boolean;
  /**
   * The top-layer element, if any.
   */
  element: () => HTMLElement | null;
};

type StackEntry = { layer: EscapeLayer; order: number };

type DocumentStack = {
  entries: StackEntry[];
  counter: number;
  // When each element was last shown.
  shownOrder: WeakMap<HTMLElement, number>;
};

const stacks = new WeakMap<Document, DocumentStack>();

const getStack = (targetDocument: Document): DocumentStack => {
  let stack = stacks.get(targetDocument);
  if (!stack) {
    stack = { entries: [], counter: 0, shownOrder: new WeakMap() };
    stacks.set(targetDocument, stack);
  }
  return stack;
};

const sortEntries = (stack: DocumentStack) => {
  // Stable, so layers of one element keep their registration order.
  stack.entries.sort((a, b) => a.order - b.order);
};

/**
 * Adds `layer` to the stack of `targetDocument`; returns its removal.
 */
export const pushEscapeLayer = (targetDocument: Document, layer: EscapeLayer): (() => void) => {
  const stack = getStack(targetDocument);
  const element = layer.element();
  const shownOrder = element && layer.isShown() ? stack.shownOrder.get(element) : undefined;
  const entry: StackEntry = { layer, order: shownOrder ?? ++stack.counter };
  stack.entries.push(entry);
  sortEntries(stack);
  return () => {
    const index = stack.entries.indexOf(entry);
    if (index !== -1) {
      stack.entries.splice(index, 1);
    }
  };
};

/**
 * Records that `element` was just put at the top of the top layer, by this package or the browser, and moves its layers
 * to the top of the stack of `targetDocument`.
 */
export const markLayerShown = (targetDocument: Document, element: HTMLElement): void => {
  const stack = getStack(targetDocument);
  const order = ++stack.counter;
  stack.shownOrder.set(element, order);
  for (const entry of stack.entries) {
    if (entry.layer.element() === element) {
      entry.order = order;
    }
  }
  sortEntries(stack);
};

/**
 * The newest shown layer in `targetDocument` that takes `event`, newer than `after` when given.
 */
export const findEscapeOwner = (
  targetDocument: Document,
  event: KeyboardEvent,
  after?: EscapeLayer,
): EscapeLayer | undefined => {
  const entries = stacks.get(targetDocument)?.entries ?? [];
  const oldest = after ? entries.findIndex(entry => entry.layer === after) + 1 : 0;
  for (let index = entries.length - 1; index >= oldest; index--) {
    const layer = entries[index].layer;
    if (layer.isShown() && layer.takes(event)) {
      return layer;
    }
  }
  return undefined;
};

/**
 * The newest shown layer in `targetDocument` that takes `event` and is newer than the layers of `element`; for a
 * component that handles Escape itself, to leave it to a newer layer such as a tooltip above it.
 */
export const findEscapeOwnerAbove = (
  targetDocument: Document,
  event: KeyboardEvent,
  element: HTMLElement,
): EscapeLayer | undefined => {
  const entries = stacks.get(targetDocument)?.entries ?? [];
  let own: EscapeLayer | undefined;
  for (const entry of entries) {
    if (entry.layer.element() === element) {
      own = entry.layer;
    }
  }
  return own ? findEscapeOwner(targetDocument, event, own) : undefined;
};
