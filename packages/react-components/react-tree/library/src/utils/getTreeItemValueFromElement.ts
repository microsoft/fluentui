import type { TreeItemValue } from '../TreeItem';

export const dataTreeItemValueAttrName = 'data-fui-tree-item-value';

export const getTreeItemValueFromElement = (element: HTMLElement): TreeItemValue | null => {
  return element.getAttribute(dataTreeItemValueAttrName) as TreeItemValue | null;
};

/**
 * Finds the element of the item with this value. A value can have a quote or a backslash, for example a file path.
 */
export const queryTreeItemByValue = (root: HTMLElement, value: TreeItemValue): HTMLElement | null =>
  root.querySelector<HTMLElement>(`[${dataTreeItemValueAttrName}="${String(value).replace(/["\\]/g, '\\$&')}"]`);
