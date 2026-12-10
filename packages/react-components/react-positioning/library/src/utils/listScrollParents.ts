import { findAncestor } from './geometry/ancestors';
import { getDocument } from './geometry/domHelpers';

/**
 * Lists the scroll parents of the node, the closest first, up to and including the body of its document. With
 * `includeHidden`, also the ancestors that hide their overflow, which scripts can scroll.
 */
export const listScrollParents = (node: HTMLElement, includeHidden?: boolean): HTMLElement[] => {
  const body = getDocument(node).body;
  const scrollParents: HTMLElement[] = [];

  findAncestor(node, (parent, { overflow, overflowX, overflowY }) => {
    if (
      parent !== body &&
      (includeHidden ? /auto|scroll|overlay|hidden/ : /auto|scroll|overlay/).test(overflow + overflowY + overflowX)
    ) {
      scrollParents.push(parent as HTMLElement);
    }
  });

  return [...scrollParents, body];
};
