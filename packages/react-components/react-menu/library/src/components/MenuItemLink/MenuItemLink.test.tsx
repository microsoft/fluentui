import * as React from 'react';
import { createEvent, fireEvent, render } from '@testing-library/react';
import { MenuItemLink } from './MenuItemLink';
import { isConformant } from '../../testing/isConformant';
import { Enter, Space } from '@fluentui/keyboard-keys';
import { mockUseMenuContext } from '../../testing/mockUseMenuContext';
import { MenuTriggerContextProvider } from '../../contexts/menuTriggerContext';
import { MenuListProvider } from '../../contexts/menuListContext';
import type { MenuItemLinkProps } from './MenuItemLink.types';
import { renderMenuItemLink_unstable } from './renderMenuItemLink';
import { useMenuItemLinkBase_unstable } from './useMenuItemLink';

jest.mock('../../contexts/menuContext');

describe('MenuItemLink', () => {
  isConformant({
    Component: MenuItemLink,
    displayName: 'MenuItemLink',
    testOptions: {
      'has-static-classnames': [
        {
          props: {
            icon: 'Test Icon',
            checkmark: 'Test Checkmark',
            submenuIndicator: 'Test Submenu Indicator',
            content: 'Test Content',
            secondaryContent: 'Test Secondary Content',
          },
        },
      ],
    },
  });

  // TODO add more tests here, and create visual regression tests in /apps/vr-tests

  it('renders a default state', () => {
    const result = render(<MenuItemLink href="#">Default MenuItemLink</MenuItemLink>);
    expect(result.container).toMatchSnapshot();
  });

  it('should focus the item on mousemove', () => {
    // Arrange
    const { getByRole } = render(<MenuItemLink href="#">Item</MenuItemLink>);

    // Act
    const menuitem = getByRole('menuitem');
    fireEvent.mouseMove(menuitem);

    // Assert
    expect(document.activeElement).toBe(menuitem);
  });

  it('should focus the item on mousemove with the base hook', () => {
    // Arrange
    const BaseLink = React.forwardRef<HTMLAnchorElement, MenuItemLinkProps>((props, ref) =>
      renderMenuItemLink_unstable(useMenuItemLinkBase_unstable(props, ref)),
    );
    const { getByRole } = render(<BaseLink href="#">Item</BaseLink>);

    // Act
    const menuitem = getByRole('menuitem');
    fireEvent.mouseMove(menuitem);

    // Assert
    expect(document.activeElement).toBe(menuitem);
  });

  it('should pass the item to the first character navigation of the list on a character keydown', () => {
    // Arrange
    const setFocusByFirstCharacter = jest.fn();
    const { getByRole } = render(
      <MenuListProvider value={{ setFocusByFirstCharacter }}>
        <MenuItemLink href="#">Item</MenuItemLink>
      </MenuListProvider>,
    );

    // Act
    const menuitem = getByRole('menuitem');
    fireEvent.keyDown(menuitem, { key: 'i' });

    // Assert
    expect(setFocusByFirstCharacter).toHaveBeenCalledTimes(1);
    expect(setFocusByFirstCharacter).toHaveBeenCalledWith(expect.anything(), menuitem);
  });

  it('should swallow click events is `disabled` prop is set', () => {
    // Arrange
    const spy = jest.fn();
    const { getByRole } = render(
      <MenuItemLink disabled onClick={spy} href={''}>
        Item
      </MenuItemLink>,
    );

    // Act
    fireEvent.click(getByRole('menuitem'));

    // Assert
    expect(spy).toHaveBeenCalledTimes(0);
  });

  it.each([Enter, Space])('should swallow %s keydown events if `disabled` prop is set', key => {
    // Arrange
    const spy = jest.fn();
    const { getByRole } = render(
      <MenuItemLink disabled onClick={spy} href={''}>
        Item
      </MenuItemLink>,
    );

    // Act
    fireEvent.keyDown(getByRole('menuitem'), { key });

    // Assert
    expect(spy).toHaveBeenCalledTimes(0);
  });

  it('should dismiss on click', () => {
    // Arrange
    const setOpen = jest.fn();
    mockUseMenuContext({ setOpen });
    const { getByRole } = render(<MenuItemLink href={''}>Item</MenuItemLink>);

    // Act
    fireEvent.click(getByRole('menuitem'));

    // Assert
    expect(setOpen).toHaveBeenCalledTimes(1);
    expect(setOpen).toHaveBeenCalledWith(expect.anything(), {
      open: false,
      bubble: true,
      keyboard: false,
      type: 'menuItemClick',
      event: expect.anything(),
    });
  });

  it('should not call setOpen if persistOnItemClick is true in context', () => {
    // Arrange
    const setOpen = jest.fn();
    mockUseMenuContext({ setOpen, persistOnItemClick: true });
    const { getByRole } = render(<MenuItemLink href={''}>Item</MenuItemLink>);

    // Act
    fireEvent.click(getByRole('menuitem'));

    // Assert
    expect(setOpen).toHaveBeenCalledTimes(0);
  });

  it('should not keyboard click for a default prevented event', () => {
    // Arrange
    mockUseMenuContext();
    const onClick = jest.fn();
    const { getByRole } = render(
      <MenuItemLink onClick={onClick} href={''}>
        Item
      </MenuItemLink>,
    );

    // Act
    const event = createEvent.keyDown(getByRole('menuitem'), { key: Enter });
    event.preventDefault();
    fireEvent(getByRole('menuitem'), event);

    // Assert
    expect(onClick).toHaveBeenCalledTimes(0);
  });

  it('should not call setOpen if the menu item controls a submenu', () => {
    // Arrange
    const setOpen = jest.fn();
    mockUseMenuContext({ setOpen });
    const { getByRole } = render(
      <MenuTriggerContextProvider value={true}>
        <MenuItemLink href={''}>Item</MenuItemLink>
      </MenuTriggerContextProvider>,
    );

    // Act
    fireEvent.click(getByRole('menuitem'));

    // Assert
    expect(setOpen).toHaveBeenCalledTimes(0);
  });
});
