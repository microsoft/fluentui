import * as React from 'react';

import { fireEvent, render } from '@testing-library/react';
import { MenuList } from '@fluentui/react-components';
import type { IContextualMenuItem } from '@fluentui/react';
import { MenuItemShim } from './MenuShim';

describe('MenuItemShim', () => {
  it('renders the v8 item text without leaking v8-only item fields to the DOM', () => {
    const item = {
      key: 'item-1',
      text: 'New file',
      data: { id: 42 },
      name: 'Legacy name',
      itemType: 0,
      'data-testid': 'menu-item',
    } as IContextualMenuItem;

    const { getByTestId } = render(
      <MenuList>
        <MenuItemShim {...item} />
      </MenuList>,
    );
    const root = getByTestId('menu-item');

    expect(root.getAttribute('role')).toBe('menuitem');
    expect(root.textContent).toContain('New file');
    expect(root.hasAttribute('text')).toBe(false);
    expect(root.hasAttribute('data')).toBe(false);
    expect(root.hasAttribute('name')).toBe(false);
    expect(root.hasAttribute('itemtype')).toBe(false);
  });

  it('forwards native event handlers from the v8 item to the DOM', () => {
    const onAuxClick = jest.fn();
    const item = {
      key: 'item-1',
      text: 'New file',
      onAuxClick,
      'data-testid': 'menu-item',
    } as IContextualMenuItem;

    const { getByTestId } = render(
      <MenuList>
        <MenuItemShim {...item} />
      </MenuList>,
    );
    fireEvent(getByTestId('menu-item'), new MouseEvent('auxclick', { bubbles: true }));

    expect(onAuxClick).toHaveBeenCalledTimes(1);
  });

  it('forwards capture event handlers but not v8 render callbacks from the v8 item to the DOM', () => {
    const onPointerDownCapture = jest.fn();
    const onRenderIcon = jest.fn(() => null);
    const item = {
      key: 'item-1',
      text: 'New file',
      onPointerDownCapture,
      onRenderIcon,
      'data-testid': 'menu-item',
    } as IContextualMenuItem;

    const { getByTestId } = render(
      <MenuList>
        <MenuItemShim {...item} />
      </MenuList>,
    );
    const root = getByTestId('menu-item');
    fireEvent.pointerDown(root);

    expect(onPointerDownCapture).toHaveBeenCalledTimes(1);
    expect(root.hasAttribute('onrendericon')).toBe(false);
    expect(onRenderIcon).not.toHaveBeenCalled();
  });
});
