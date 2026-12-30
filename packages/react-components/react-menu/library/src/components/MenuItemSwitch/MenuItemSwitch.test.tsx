import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { Enter, Space } from '@fluentui/keyboard-keys';
import { isConformant } from '../../testing/isConformant';
import { MenuItemSwitch } from './MenuItemSwitch';
import type { MenuItemSwitchProps } from './MenuItemSwitch.types';
import type { MenuListContextValue } from '../../contexts/menuListContext';
import { MenuListProvider } from '../../contexts/menuListContext';
import { MenuList } from '../MenuList/MenuList';
import { mockUseMenuContext } from '../../testing/mockUseMenuContext';

jest.mock('../../contexts/menuContext');

describe('MenuItemSwitch', () => {
  isConformant<MenuItemSwitchProps>({
    Component: MenuItemSwitch,
    requiredProps: {
      name: 'checkbox',
      value: '1',
    },
    displayName: 'MenuItemSwitch',
    testOptions: {
      'has-static-classnames': [
        {
          props: {
            icon: 'Test Icon',
            content: 'Test Content',
            secondaryContent: 'Test Secondary Content',
            subText: 'Sub text',
          },
        },
      ],
    },
  });

  // TODO add more tests here, and create visual regression tests in /apps/vr-tests

  it('renders a default state', () => {
    const result = render(
      <MenuItemSwitch name="foo" value="foo">
        Default MenuItemSwitch
      </MenuItemSwitch>,
    );
    expect(result.container).toMatchSnapshot();
  });

  const TestMenuListContextProvider = (props: {
    children: React.ReactNode;
    context?: Partial<MenuListContextValue>;
  }) => {
    ``;
    const contextValue: MenuListContextValue = {
      checkedValues: {},
      toggleCheckbox: jest.fn(),
      ...(props.context && props.context),
    };

    return <MenuListProvider value={contextValue}>{props.children}</MenuListProvider>;
  };

  it('should set aria-checked value to true if value is checked', () => {
    // Arrange
    const checkedValues = { test: ['1'] };
    const { getByRole } = render(
      <TestMenuListContextProvider context={{ checkedValues }}>
        <MenuItemSwitch name="test" value="1">
          Checkbox
        </MenuItemSwitch>
      </TestMenuListContextProvider>,
    );

    // Assert
    expect(getByRole('menuitemcheckbox').getAttribute('aria-checked')).toEqual('true');
  });

  it.each([
    ['unchecked', ['1'], true],
    ['checked', [], false],
  ])('should call toggleCheckbox handler on click with %s state', (_, checkedItems, expectedCheckedState) => {
    // Arrange
    const checkboxName = 'name';
    const checkedValues = { [checkboxName]: checkedItems };
    const spy = jest.fn();
    const { getByRole } = render(
      <TestMenuListContextProvider context={{ checkedValues, toggleCheckbox: spy }}>
        <MenuItemSwitch name={checkboxName} value={'1'}>
          Checkbox
        </MenuItemSwitch>
      </TestMenuListContextProvider>,
    );

    // Act
    fireEvent.click(getByRole('menuitemcheckbox'));

    // Assert
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(expect.anything(), checkboxName, '1', expectedCheckedState);
  });

  it.each([[Enter], [Space]])('should call toggleCheckbox with %s key', key => {
    // Arrange
    const spy = jest.fn();
    const { getByRole } = render(
      <TestMenuListContextProvider context={{ toggleCheckbox: spy }}>
        <MenuItemSwitch name="test" value={'1'}>
          Checkbox
        </MenuItemSwitch>
      </TestMenuListContextProvider>,
    );

    // Act
    fireEvent.keyDown(getByRole('menuitemcheckbox'), { key });
    fireEvent.keyUp(getByRole('menuitemcheckbox'), { key });

    // Assert
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('should not call setOpen by default', () => {
    // Arrange
    const setOpen = jest.fn();
    mockUseMenuContext({ setOpen });
    const { getByRole } = render(
      <MenuItemSwitch name="test" value="test">
        Item
      </MenuItemSwitch>,
    );

    // Act
    fireEvent.click(getByRole('menuitemcheckbox'));

    // Assert
    expect(setOpen).toHaveBeenCalledTimes(0);
  });

  it('should reflect controlled checked state without name or value and skip toggleCheckbox', () => {
    const toggleCheckbox = jest.fn();
    const onClick = jest.fn();
    const { getByRole, rerender } = render(
      <TestMenuListContextProvider context={{ toggleCheckbox }}>
        <MenuItemSwitch checked={false} onClick={onClick}>
          Captions
        </MenuItemSwitch>
      </TestMenuListContextProvider>,
    );

    const item = getByRole('menuitemcheckbox');
    expect(item.getAttribute('aria-checked')).toEqual('false');
    expect(item.hasAttribute('checked')).toBe(false);
    expect(item.hasAttribute('name')).toBe(false);

    // Simulate external state update while MenuListContext stays unchanged
    rerender(
      <TestMenuListContextProvider context={{ toggleCheckbox }}>
        <MenuItemSwitch checked={true} onClick={onClick}>
          Captions
        </MenuItemSwitch>
      </TestMenuListContextProvider>,
    );

    expect(item.getAttribute('aria-checked')).toEqual('true');

    fireEvent.click(item);
    expect(toggleCheckbox).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(item, { key: Enter });
    fireEvent.keyUp(item, { key: Enter });
    fireEvent.keyDown(item, { key: Space });
    fireEvent.keyUp(item, { key: Space });
    expect(toggleCheckbox).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('should let controlled checked override MenuListContext checkedValues and skip toggleCheckbox', () => {
    const toggleCheckbox = jest.fn();
    const onClick = jest.fn();
    const { getByRole, rerender } = render(
      <TestMenuListContextProvider context={{ checkedValues: { captions: ['on'] }, toggleCheckbox }}>
        <MenuItemSwitch name="captions" value="on" checked={false} onClick={onClick}>
          Captions
        </MenuItemSwitch>
      </TestMenuListContextProvider>,
    );

    const item = getByRole('menuitemcheckbox');
    expect(item.getAttribute('aria-checked')).toEqual('false');

    fireEvent.click(item);
    expect(toggleCheckbox).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <TestMenuListContextProvider context={{ checkedValues: {}, toggleCheckbox }}>
        <MenuItemSwitch name="captions" value="on" checked={true} onClick={onClick}>
          Captions
        </MenuItemSwitch>
      </TestMenuListContextProvider>,
    );

    expect(item.getAttribute('aria-checked')).toEqual('true');
  });

  it('should sync controlled switch with external state inside MenuList without affecting checkedValues', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const onCheckedValueChange = jest.fn();
    const TestHarness = ({ captionsOn }: { captionsOn: boolean }) => (
      <MenuList onCheckedValueChange={onCheckedValueChange}>
        <MenuItemSwitch checked={captionsOn} onClick={jest.fn()}>
          Captions
        </MenuItemSwitch>
      </MenuList>
    );

    const { getByRole, rerender } = render(<TestHarness captionsOn={false} />);
    const item = getByRole('menuitemcheckbox');
    expect(item.getAttribute('aria-checked')).toEqual('false');
    expect(item.hasAttribute('checked')).toBe(false);
    expect(item.hasAttribute('name')).toBe(false);

    rerender(<TestHarness captionsOn={true} />);
    expect(item.getAttribute('aria-checked')).toEqual('true');

    fireEvent.click(item);
    expect(onCheckedValueChange).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
