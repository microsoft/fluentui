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
 * Returns an element by ID from the node's root.
 *
 * @param node - The node whose root will be searched.
 * @param id - The element ID.
 * @internal
 */
export function getElementByIdFromRoot(node: Node, id: string): HTMLElement | null {
  const rootNode = node.getRootNode();

  if (rootNode instanceof ShadowRoot) {
    return rootNode.getElementById(id);
  }

  if (rootNode.ownerDocument) {
    return rootNode.ownerDocument.getElementById(id);
  }

  return document.getElementById(id);
}
