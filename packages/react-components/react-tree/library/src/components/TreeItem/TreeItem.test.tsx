import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider_unstable as Provider } from '@fluentui/react-shared-contexts';
import { TreeItem } from './TreeItem';
import { isConformant } from '../../testing/isConformant';
import type { TreeItemProps } from './TreeItem.types';
import { treeItemClassNames } from './useTreeItemStyles.styles';
import { Tree } from '../../Tree';
import { TreeItemLayout } from '../../TreeItemLayout';
import { treeItemLevelToken } from '../../utils/tokens';

describe('TreeItem', () => {
  isConformant<TreeItemProps>({
    Component: TreeItem,
    displayName: 'TreeItem',
    renderOptions: { wrapper: ({ children }) => <Tree>{children}</Tree> },
    getTargetElement(renderResult, attr) {
      return renderResult.container.querySelector(`.${treeItemClassNames.root}`) ?? renderResult.container;
    },
    disabledTests: ['component-has-static-classnames-object', 'consistent-callback-args'],
    testOptions: {
      'has-static-classnames': [
        {
          props: {
            expandIcon: 'Test Expand Icon',
            aside: 'test Aside',
          },
        },
      ],
    },
  });

  // TODO add more tests here, and create visual regression tests in /apps/vr-tests

  it('renders a default state', () => {
    const result = render(
      <Tree>
        <TreeItem value="1" itemType="leaf">
          Default TreeItem
        </TreeItem>
      </Tree>,
    );
    expect(result.container.firstChild).toMatchSnapshot();
  });
  it('should not update open state when the TreeItem is a leaf', () => {
    const handleOpenChange = jest.fn();
    const result = render(
      <Tree onOpenChange={handleOpenChange}>
        <TreeItem onOpenChange={handleOpenChange} itemType="leaf">
          Default TreeItem
        </TreeItem>
      </Tree>,
    );
    fireEvent.click(result.getByText('Default TreeItem'));
    expect(handleOpenChange).not.toHaveBeenCalled();
  });

  it('should set the level CSS variable via inline style for levels greater than 10', () => {
    const depth = 12;
    const openItems: string[] = [];
    const renderNestedTree = (current: number): React.ReactElement => {
      if (current > 1) {
        openItems.push(`item-${current}`);
      }
      return (
        <TreeItem value={`item-${current}`} itemType={current === 1 ? 'leaf' : 'branch'}>
          <span>{`level ${current}`}</span>
          {current > 1 ? <Tree>{renderNestedTree(current - 1)}</Tree> : null}
        </TreeItem>
      );
    };
    const treeContent = renderNestedTree(depth);

    const result = render(<Tree defaultOpenItems={openItems}>{treeContent}</Tree>);

    const treeItems = result.container.querySelectorAll<HTMLElement>(`.${treeItemClassNames.root}`);
    expect(treeItems).toHaveLength(depth);

    // Levels 1..10 are handled by static classes and should not set the inline CSS variable
    // Levels > 10 fall back to an inline CSS variable for the indentation
    treeItems.forEach(item => {
      const ariaLevel = Number(item.getAttribute('aria-level'));
      const inlineLevel = item.style.getPropertyValue(treeItemLevelToken);
      if (ariaLevel > 10) {
        expect(inlineLevel).toBe(String(ariaLevel));
      } else {
        expect(inlineLevel).toBe('');
      }
    });
  });

  describe('RTL keyboard navigation', () => {
    const renderRtlTree = (props: Partial<React.ComponentProps<typeof Tree>> = {}) =>
      render(
        <Provider value={{ dir: 'rtl', targetDocument: document }}>
          <Tree aria-label="Tree" {...props}>
            <TreeItem itemType="branch" value="1">
              <TreeItemLayout>level 1, item 1</TreeItemLayout>
              <Tree>
                <TreeItem itemType="leaf" value="1-1">
                  <TreeItemLayout>level 2, item 1</TreeItemLayout>
                </TreeItem>
              </Tree>
            </TreeItem>
          </Tree>
        </Provider>,
      );
    const getItem = (text: string) => screen.getByText(text).closest<HTMLElement>('[role="treeitem"]')!;

    it('opens a branch and moves into it with ArrowLeft', () => {
      const onOpenChange = jest.fn();
      renderRtlTree({ onOpenChange });

      getItem('level 1, item 1').focus();
      fireEvent.keyDown(getItem('level 1, item 1'), { key: 'ArrowLeft' });
      expect(getItem('level 1, item 1').getAttribute('aria-expanded')).toBe('true');
      expect(onOpenChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ open: true, type: 'ArrowRight', value: '1' }),
      );

      fireEvent.keyDown(getItem('level 1, item 1'), { key: 'ArrowLeft' });
      expect(document.activeElement).toBe(getItem('level 2, item 1'));
    });

    it('moves to the parent and closes a branch with ArrowRight', () => {
      renderRtlTree({ defaultOpenItems: ['1'] });

      getItem('level 2, item 1').focus();
      fireEvent.keyDown(getItem('level 2, item 1'), { key: 'ArrowRight' });
      expect(document.activeElement).toBe(getItem('level 1, item 1'));

      fireEvent.keyDown(getItem('level 1, item 1'), { key: 'ArrowRight' });
      expect(getItem('level 1, item 1').getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(getItem('level 1, item 1'));
    });

    it('follows a native dir="rtl" ancestor without an RTL provider', () => {
      const onOpenChange = jest.fn();
      render(
        <div dir="rtl">
          <Tree aria-label="Tree" onOpenChange={onOpenChange}>
            <TreeItem itemType="branch" value="1">
              <TreeItemLayout>level 1, item 1</TreeItemLayout>
              <Tree>
                <TreeItem itemType="leaf" value="1-1">
                  <TreeItemLayout>level 2, item 1</TreeItemLayout>
                </TreeItem>
              </Tree>
            </TreeItem>
          </Tree>
        </div>,
      );

      getItem('level 1, item 1').focus();
      fireEvent.keyDown(getItem('level 1, item 1'), { key: 'ArrowLeft' });
      expect(getItem('level 1, item 1').getAttribute('aria-expanded')).toBe('true');
      expect(onOpenChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ open: true, type: 'ArrowRight', value: '1' }),
      );

      fireEvent.keyDown(getItem('level 1, item 1'), { key: 'ArrowLeft' });
      expect(document.activeElement).toBe(getItem('level 2, item 1'));

      fireEvent.keyDown(getItem('level 2, item 1'), { key: 'ArrowRight' });
      expect(document.activeElement).toBe(getItem('level 1, item 1'));

      fireEvent.keyDown(getItem('level 1, item 1'), { key: 'ArrowRight' });
      expect(getItem('level 1, item 1').getAttribute('aria-expanded')).toBe('false');
    });

    it.each([
      ['rtl', 'ltr', 'ArrowLeft'],
      ['ltr', 'rtl', 'ArrowRight'],
      ['', 'rtl', 'ArrowLeft'],
    ] as const)(
      'resolves a dir="auto" ancestor from a computed %s direction (provider %s) and opens with %s',
      (computedDirection, providerDir, openKey) => {
        const getComputedStyle = window.getComputedStyle.bind(window);
        const getComputedStyleSpy = jest.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
          const style = getComputedStyle(element, pseudo);
          Object.defineProperty(style, 'direction', { value: computedDirection });
          return style;
        });
        const onOpenChange = jest.fn();
        render(
          <Provider value={{ dir: providerDir, targetDocument: document }}>
            <div dir="auto">
              <Tree aria-label="Tree" onOpenChange={onOpenChange}>
                <TreeItem itemType="branch" value="1">
                  <TreeItemLayout>level 1, item 1</TreeItemLayout>
                  <Tree>
                    <TreeItem itemType="leaf" value="1-1">
                      <TreeItemLayout>level 2, item 1</TreeItemLayout>
                    </TreeItem>
                  </Tree>
                </TreeItem>
              </Tree>
            </div>
          </Provider>,
        );

        getItem('level 1, item 1').focus();
        fireEvent.keyDown(getItem('level 1, item 1'), { key: openKey === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft' });
        expect(getItem('level 1, item 1').getAttribute('aria-expanded')).toBe('false');

        fireEvent.keyDown(getItem('level 1, item 1'), { key: openKey });
        expect(getItem('level 1, item 1').getAttribute('aria-expanded')).toBe('true');
        expect(onOpenChange).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ open: true, type: 'ArrowRight', value: '1' }),
        );

        getComputedStyleSpy.mockRestore();
      },
    );
  });
});
