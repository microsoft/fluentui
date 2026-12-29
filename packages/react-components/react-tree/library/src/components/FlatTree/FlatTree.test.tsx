import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { FlatTree } from './FlatTree';
import type { HeadlessFlatTreeItemProps } from './useHeadlessFlatTree';
import { useHeadlessFlatTree_unstable } from './useHeadlessFlatTree';
import { FlatTreeItem } from '../FlatTreeItem';
import { TreeItemLayout } from '../TreeItemLayout';

describe('FlatTree', () => {
  isConformant({
    Component: FlatTree,
    displayName: 'FlatTree',
    disabledTests: ['consistent-callback-args'],
  });

  // TODO add more tests here, and create visual regression tests in /apps/vr-tests

  it('renders a default state', () => {
    const result = render(<FlatTree>Default FlatTree</FlatTree>);
    expect(result.container).toMatchSnapshot();
  });

  describe.each([
    ['a backslash', 'C:\\folder'],
    ['a quote', '19" rack'],
  ])('with %s in the value of an item', (_, parentValue) => {
    const Example = () => {
      const tree = useHeadlessFlatTree_unstable<HeadlessFlatTreeItemProps>(
        [{ value: parentValue }, { value: 'child', parentValue }],
        { defaultOpenItems: [parentValue] },
      );
      const items = Array.from(tree.items());

      return (
        <>
          <button onClick={() => tree.getElementFromItem(items[0])?.focus()}>Focus the parent</button>
          <FlatTree {...tree.getTreeProps()} aria-label="Tree">
            {items.map(item => (
              <FlatTreeItem key={item.value} {...item.getTreeItemProps()}>
                <TreeItemLayout>{item.value}</TreeItemLayout>
              </FlatTreeItem>
            ))}
          </FlatTree>
        </>
      );
    };

    it('should move the focus from a child to its parent with ArrowLeft', () => {
      const { getAllByRole } = render(<Example />);
      const [parent, child] = getAllByRole('treeitem');

      child.focus();
      fireEvent.keyDown(child, { key: 'ArrowLeft' });
      expect(document.activeElement).toBe(parent);
    });

    it('should find the element of the item with getElementFromItem', () => {
      const { getAllByRole, getByRole } = render(<Example />);

      fireEvent.click(getByRole('button'));
      expect(document.activeElement).toBe(getAllByRole('treeitem')[0]);
    });
  });
});
