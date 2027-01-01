import type { HeadlessFlatTreeItemProps } from '../FlatTree';
import type { TreeItemProps, TreeItemValue } from '../TreeItem';

export type FlattenTreeItem<Props extends TreeItemProps> = Omit<Props, 'subtree' | 'itemType'> & {
  value: TreeItemValue;
  subtree?: FlattenTreeItem<Props>[];
};

export type FlattenedTreeItem<Props extends TreeItemProps> = HeadlessFlatTreeItemProps & Props;

function flattenTreeRecursive<Props extends TreeItemProps>(
  items: FlattenTreeItem<Props>[],
  result: FlattenedTreeItem<Props>[],
  parent?: HeadlessFlatTreeItemProps & Props,
  level = 1,
): FlattenedTreeItem<Props>[] {
  items.forEach(({ subtree, ...item }, index) => {
    const flatTreeItem = {
      'aria-level': level,
      'aria-posinset': index + 1,
      'aria-setsize': items.length,
      parentValue: parent?.value,
      ...item,
    } as FlattenedTreeItem<Props>;
    result.push(flatTreeItem);
    if (subtree !== undefined) {
      flattenTreeRecursive<Props>(subtree, result, flatTreeItem, level + 1);
    }
  });
  return result;
}

/**
 * Converts a nested structure to a flat one which can be consumed by `useFlatTreeItems`
 * @example
 * ```tsx
 * const defaultItems = flattenTree_unstable([
 *  {
 *    children: <TreeItemLayout>level 1, item 1</TreeItemLayout>,
 *    subtree: [
 *      {
 *        children: <TreeItemLayout>level 2, item 1</TreeItemLayout>,
 *      },
 *      {
 *        children: <TreeItemLayout>level 2, item 2</TreeItemLayout>,
 *      },
 *      {
 *        children: <TreeItemLayout>level 2, item 3</TreeItemLayout>,
 *      },
 *    ],
 *  },
 *  {
 *    children: <TreeItemLayout>level 1, item 2</TreeItemLayout>,
 *    subtree: [
 *      {
 *        children: <TreeItemLayout>level 2, item 1</TreeItemLayout>,
 *        subtree: [
 *          {
 *            children: <TreeItemLayout>level 3, item 1</TreeItemLayout>,
 *            subtree: [
 *              {
 *                children: <TreeItemLayout>level 4, item 1</TreeItemLayout>,
 *              },
 *            ],
 *          },
 *        ],
 *      },
 *    ],
 *  },
 * ]);
 * ```
 */
// eslint-disable-next-line @typescript-eslint/naming-convention
export const flattenTree_unstable = <Props extends TreeItemProps>(
  items: FlattenTreeItem<Props>[],
): FlattenedTreeItem<Props>[] => flattenTreeRecursive(items, []);
