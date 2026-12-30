import * as React from 'react';
import { render } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import { MenuList } from './MenuList';
import { useMenuListBase_unstable } from './useMenuList';
import { MenuGroup } from '../MenuGroup/MenuGroup';
import { MenuGroupHeader } from '../MenuGroupHeader/MenuGroupHeader';
import { MenuDivider } from '../MenuDivider/MenuDivider';
import { MenuItem } from '../MenuItem/MenuItem';
import { useMenuItemBase_unstable } from '../MenuItem/useMenuItemBase';
import { MenuItemCheckbox } from '../MenuItemCheckbox/MenuItemCheckbox';
import { MenuItemRadio } from '../MenuItemRadio/MenuItemRadio';
import { MenuItemSwitch } from '../MenuItemSwitch/MenuItemSwitch';
import { MenuItemLink } from '../MenuItemLink/MenuItemLink';
import { MenuSplitGroup } from '../MenuSplitGroup/MenuSplitGroup';

const attributeNames = (element: Element) => element.getAttributeNames().sort();

describe('Menu DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { getByTestId } = render(
      <MenuList
        data-testid="list"
        checkedValues={{ checkbox: ['1'], radio: ['1'], switch: ['1'] }}
        hasCheckmarks
        hasIcons
        onCheckedValueChange={jest.fn()}
      >
        <MenuGroup data-testid="group">
          <MenuGroupHeader data-testid="group-header">Header</MenuGroupHeader>
          <MenuItem data-testid="item" checkmark="c" disabled icon="i" persistOnClick secondaryContent="s" subText="t">
            Item
          </MenuItem>
        </MenuGroup>
        <MenuDivider data-testid="divider" />
        <MenuItemCheckbox data-testid="checkbox" name="checkbox" value="1">
          Checkbox
        </MenuItemCheckbox>
        <MenuItemRadio data-testid="radio" name="radio" value="1">
          Radio
        </MenuItemRadio>
        <MenuItemSwitch data-testid="switch" name="switch" switchIndicator="x" value="1">
          Switch
        </MenuItemSwitch>
        <MenuItemLink data-testid="link" href="https://www.bing.com" icon="i">
          Link
        </MenuItemLink>
        <MenuSplitGroup data-testid="split-group">
          <MenuItem>Split item</MenuItem>
        </MenuSplitGroup>
      </MenuList>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();

    expect(attributeNames(getByTestId('list'))).toEqual([
      'aria-labelledby',
      'class',
      'data-tabster',
      'data-testid',
      'role',
    ]);
    expect(attributeNames(getByTestId('group'))).toEqual(['aria-labelledby', 'class', 'data-testid', 'role']);
    expect(attributeNames(getByTestId('group-header'))).toEqual(['class', 'data-testid', 'id']);
    expect(attributeNames(getByTestId('item'))).toEqual(['aria-disabled', 'class', 'data-testid', 'role', 'tabindex']);
    expect(attributeNames(getByTestId('divider'))).toEqual(['aria-hidden', 'class', 'data-testid', 'role']);
    // `name` has always reached the DOM; `value` is component state only
    expect(attributeNames(getByTestId('checkbox'))).toEqual([
      'aria-checked',
      'class',
      'data-testid',
      'name',
      'role',
      'tabindex',
    ]);
    expect(attributeNames(getByTestId('radio'))).toEqual([
      'aria-checked',
      'class',
      'data-testid',
      'name',
      'role',
      'tabindex',
    ]);
    expect(attributeNames(getByTestId('switch'))).toEqual([
      'aria-checked',
      'class',
      'data-testid',
      'name',
      'role',
      'tabindex',
    ]);
    expect(attributeNames(getByTestId('link'))).toEqual(['class', 'data-testid', 'href', 'role']);
    expect(attributeNames(getByTestId('split-group'))).toEqual(['class', 'data-testid', 'role']);
  });
});

describe('Menu base hooks', () => {
  it('useMenuListBase_unstable does not forward component props to the root slot', () => {
    const { result } = renderHook(() =>
      useMenuListBase_unstable(
        {
          defaultCheckedValues: { a: ['1'] },
          hasCheckmarks: true,
          hasIcons: true,
          onCheckedValueChange: jest.fn(),
        },
        React.createRef(),
      ),
    );

    expect(Object.keys(result.current.root).sort()).toEqual(['aria-labelledby', 'ref', 'role']);
  });

  it('useMenuItemBase_unstable does not forward slot and component props to the root slot', () => {
    const { result } = renderHook(() =>
      useMenuItemBase_unstable(
        {
          checkmark: 'c',
          content: 'content',
          disabled: true,
          hasSubmenu: false,
          icon: 'i',
          persistOnClick: true,
          secondaryContent: 's',
          submenuIndicator: 'm',
          subText: 't',
        },
        React.createRef(),
      ),
    );

    expect(Object.keys(result.current.root).sort()).toEqual([
      'aria-disabled',
      'onClick',
      'onKeyDown',
      'onKeyUp',
      'onMouseMove',
      'ref',
      'role',
      'tabIndex',
    ]);
  });
});
