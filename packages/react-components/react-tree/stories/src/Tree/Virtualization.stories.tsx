/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */
import * as React from 'react';
import type {
  JSXElement,
  FlatTreeProps,
  FlatTreeSlots,
  TreeNavigationData_unstable,
  TreeNavigationEvent_unstable,
  HeadlessFlatTreeItemProps,
  HeadlessFlatTreeItem,
  ForwardRefComponent,
} from '@fluentui/react-components';
import {
  FlatTreeItem,
  TreeItemLayout,
  TreeProvider,
  useFlatTree_unstable,
  useFlatTreeStyles_unstable,
  useFlatTreeContextValues_unstable,
  useHeadlessFlatTree_unstable,
} from '@fluentui/react-components';
import type { ListProps, RowComponentProps } from 'react-window';
import { List as VirtualList, useListRef } from 'react-window';
import { assertSlots } from '@fluentui/react-components';

type ItemProps = HeadlessFlatTreeItemProps & { content: string };

const defaultItems: ItemProps[] = [
  {
    value: 'flatTreeItem_lvl-1_item-1',
    content: `Level 1, item 1`,
  },
  ...Array.from({ length: 300 }, (_, i) => ({
    value: `flatTreeItem_lvl-1_item-1--child:${i}`,
    parentValue: 'flatTreeItem_lvl-1_item-1',
    content: `Item ${i + 1}`,
  })),
  {
    value: 'flatTreeItem_lvl-1_item-2',
    content: `Level 1, item 2`,
  },
  ...Array.from({ length: 300 }, (_, index) => ({
    value: `flatTreeItem_lvl-1_item-2--child:${index}`,
    parentValue: 'flatTreeItem_lvl-1_item-2',
    content: `Item ${index + 1}`,
  })),
];

type RowData = { flatTreeItems: HeadlessFlatTreeItem<ItemProps>[] };

type FixedSizeTreeProps = Omit<FlatTreeProps, 'children'> & {
  listProps: ListProps<RowData>;
};

/**
 * FixedSizeTree is a recomposition of Tree component that uses react-window List to render items.
 */
const FixedSizeTree = React.forwardRef<HTMLElement, FixedSizeTreeProps>((props, ref) => {
  const { listProps, ...flatTreeProps } = props;
  const state = useFlatTree_unstable(flatTreeProps, ref);
  useFlatTreeStyles_unstable(state);
  const contextValues = useFlatTreeContextValues_unstable(state);
  assertSlots<FlatTreeSlots>(state);
  return (
    <TreeProvider value={contextValues.tree}>
      <state.root>
        {/**
         * This element stays between the tree and treeitem
         * Due to accessibility issues this element should have role="none"
         */}
        <VirtualList role="none" {...listProps} />
      </state.root>
    </TreeProvider>
  );
}) as ForwardRefComponent<FixedSizeTreeProps>;

const FixedSizeTreeItem = ({ index, style, flatTreeItems }: RowComponentProps<RowData>) => {
  const flatTreeItem = flatTreeItems[index];
  const { content, ...treeItemProps } = flatTreeItem.getTreeItemProps();
  return (
    <FlatTreeItem {...treeItemProps} style={style}>
      <TreeItemLayout>{content}</TreeItemLayout>
    </FlatTreeItem>
  );
};

export const Virtualization = (): JSXElement => {
  const headlessTree = useHeadlessFlatTree_unstable(defaultItems);
  const listRef = useListRef(null);
  const pendingNavigation = React.useRef<TreeNavigationData_unstable | undefined>(undefined);
  const items = React.useMemo(() => Array.from(headlessTree.items()), [headlessTree]);

  const handleRowsRendered = () => {
    const data = pendingNavigation.current;
    if (!data) {
      return;
    }

    const nextItem = headlessTree.getNextNavigableItem(items, data);
    if (!nextItem || headlessTree.getElementFromItem(nextItem)) {
      pendingNavigation.current = undefined;
      if (nextItem) {
        headlessTree.navigate(data);
      }
    }
  };

  /**
   * Since navigation is not possible due to the fact that not all items are rendered,
   * we need to scroll to the next item and then invoke navigation.
   */
  const handleNavigation = (event: TreeNavigationEvent_unstable, data: TreeNavigationData_unstable) => {
    pendingNavigation.current = undefined;
    const nextItem = headlessTree.getNextNavigableItem(items, data);
    if (!nextItem) {
      return;
    }
    // if the next item is not rendered, scroll to it and try to navigate again
    if (!headlessTree.getElementFromItem(nextItem)) {
      event.preventDefault(); // preventing default disables internal navigation.
      pendingNavigation.current = data;
      listRef.current?.scrollToRow({ index: nextItem.index });
    }
  };

  return (
    <FixedSizeTree
      {...headlessTree.getTreeProps()}
      listProps={{
        listRef,
        rowCount: items.length,
        rowProps: { flatTreeItems: items },
        rowHeight: 32,
        rowComponent: FixedSizeTreeItem,
        onRowsRendered: handleRowsRendered,
        style: { height: 300, width: 300 },
      }}
      onNavigation={handleNavigation}
      aria-label="Virtualization"
    />
  );
};

Virtualization.parameters = {
  docs: {
    description: {
      story: `
A tree **does not** support virtualization by default. To enable it, you'll need to adopt a custom third-party virtualization library.

By utilizing virtualization, the tree only renders the nodes that are currently visible on the screen. This significantly reduces the number of DOM nodes, leading to quicker interaction times for large trees.

This example uses \`react-window@^2.3.0\`, which requires React 18 or 19. For older React versions, use \`react-window@1\`, \`@types/react-window@1\`, and the [v1 \`FixedSizeList\` API](https://react-window-v1.vercel.app/#/api/FixedSizeList), including \`scrollToItem\` instead of \`scrollToRow\`.

In this example of a flat tree with \`react-window\` for virtualization, two main adjustments are necessary:

1. \`Tree\` component must be recomposed using composition API to use \`List\` to wrap root content.
2. Navigation will break as some nodes will not be available on the DOM (since they'll be virtualized). A custom navigation handler scrolls to the target, then \`onRowsRendered\` resumes navigation once the destination element is mounted.
      `,
    },
  },
};
