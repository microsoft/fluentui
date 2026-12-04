import * as React from 'react';

import { render } from '@testing-library/react';
import { MenuList } from '@fluentui/react-components';
import type { IContextualMenuItem } from '@fluentui/react';
import { MenuItemShim } from './MenuShim';

describe('MenuItemShim', () => {
  it('renders the v8 item text without leaking v8-only item fields to the DOM', () => {
    const item = {
      key: 'item-1',
      text: 'New file',
      data: { id: 42 },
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
  });
});
