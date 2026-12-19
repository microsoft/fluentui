/**
 * Returns the active element within the shadow DOM context of the given element.
 *
 * @param element - The element whose shadow root will be checked for the active element.
 * @returns The active element within the shadow root, or the document's active element if not in a shadow root.
 * @internal
 */
export function getRootActiveElement(element: Node): Element | null {
  const rootNode = element.getRootNode();

  if (rootNode instanceof ShadowRoot) {
    return rootNode.activeElement;
  }

  return document.activeElement;
}

/**
 * Returns an element by ID from the node's document or fragment root.
 * If the root does not support ID lookup, searches the owner document instead.
 *
 * @param node - The node that determines where to search.
 * @param id - The element ID.
 * @internal
 */
export function getElementByIdFromRoot(node: Node, id: string): HTMLElement | null {
  const rootNode = node.getRootNode();

  if (rootNode.nodeType === Node.DOCUMENT_NODE || rootNode.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
    return (rootNode as Document | DocumentFragment).getElementById(id) as HTMLElement | null;
  }

  return rootNode.ownerDocument?.getElementById(id) ?? null;
}
