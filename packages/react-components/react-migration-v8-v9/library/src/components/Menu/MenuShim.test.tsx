import * as React from 'react';

import { fireEvent, render } from '@testing-library/react';
import { MenuList } from '@fluentui/react-components';
import { ContextualMenuItemType } from '@fluentui/react';
import type { IContextualMenuItem } from '@fluentui/react';
import { MenuItemShim } from './MenuShim';
import { shimMenuItemProps } from './shimMenuProps';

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
      titleCapture: 'Not an event',
      data: { id: 42 },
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
    expect(root.hasAttribute('titlecapture')).toBe(false);
    expect(onRenderIcon).not.toHaveBeenCalled();

    const shimProps = shimMenuItemProps(item);
    expect(shimProps).toHaveProperty('onPointerDownCapture', onPointerDownCapture);
    expect(Object.prototype.hasOwnProperty.call(shimProps, 'onRenderIcon')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(shimProps, 'text')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(shimProps, 'data')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(shimProps, 'titleCapture')).toBe(false);
  });

  it('does not leak menu item slots or v8 item fields to the divider DOM', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const item = {
      key: 'divider-1',
      itemType: ContextualMenuItemType.Divider,
      text: 'Divider text',
      secondaryText: 'Internal note',
      iconProps: { iconName: 'Add' },
      disabled: true,
      ariaLabel: 'Section break',
      'data-testid': 'menu-divider',
    } as IContextualMenuItem;

    const { getByTestId } = render(
      <MenuList>
        <MenuItemShim {...item} />
      </MenuList>,
    );
    const root = getByTestId('menu-divider');

    expect(root.getAttribute('aria-label')).toBe('Section break');
    expect(root.textContent).toBe('Divider text');
    expect(root.hasAttribute('secondarycontent')).toBe(false);
    expect(root.hasAttribute('icon')).toBe(false);
    expect(root.hasAttribute('disabled')).toBe(false);
    expect(root.hasAttribute('itemtype')).toBe(false);
    expect(root.querySelector('i')).toBeNull();
    expect(consoleError).not.toHaveBeenCalled();

    consoleError.mockRestore();
  });
});
