import * as React from 'react';
import { MenuList } from './MenuList';
import { render } from '@testing-library/react';
import { useHasParentContext } from '@fluentui/react-context-selector';
import { isConformant } from '../../testing/isConformant';
import { MenuListContext } from '../../contexts/menuListContext';
import { MenuItem } from '../MenuItem/MenuItem';
import { MenuItemCheckbox } from '../MenuItemCheckbox/MenuItemCheckbox';
import { MenuItemRadio } from '../MenuItemRadio/MenuItemRadio';
import { MenuItemSwitch } from '../MenuItemSwitch/MenuItemSwitch';
import { useMenuItemBase_unstable } from '../MenuItem/useMenuItemBase';
import { renderMenuItem_unstable } from '../MenuItem/renderMenuItem';
import { useMenuListBase_unstable } from './useMenuList';
import { renderMenuList_unstable } from './renderMenuList';
import { useMenuListContextValues_unstable } from './useMenuListContextValues';
import type { MenuItemProps } from '../MenuItem/MenuItem.types';
import type { MenuListProps } from './MenuList.types';

describe('MenuList', () => {
  isConformant({
    Component: MenuList,
    displayName: 'MenuList',
    disabledTests: [
      // MenuTrigger does not have own styles
      'make-styles-overrides-win',
    ],
    testOptions: {
      'consistent-callback-args': {
        legacyCallbacks: ['onCheckedValueChange'],
      },
    },
  });

  /**
   * Note: see more visual regression tests for MenuList in /apps/vr-tests.
   */
  it('renders a default state', () => {
    const { container } = render(<MenuList>Default MenuList</MenuList>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('set hasMenuListContext to true', () => {
    // Arrange
    let hasMenuListContext: boolean | undefined = false;
    const TestComponent = () => {
      hasMenuListContext = useHasParentContext(MenuListContext);
      return null;
    };

    // Act
    render(
      <MenuList>
        <TestComponent />
      </MenuList>,
    );

    // Assert
    expect(hasMenuListContext).toBe(true);
  });

  describe('nesting validation', () => {
    const BaseMenuItem = (props: MenuItemProps) => renderMenuItem_unstable(useMenuItemBase_unstable(props, null));
    const BaseMenuList = (props: MenuListProps) => {
      const state = useMenuListBase_unstable(props, null);
      return renderMenuList_unstable(state, useMenuListContextValues_unstable(state));
    };

    const renderInMenuGrid = (children: React.ReactNode) => render(<div className="fui-MenuGrid">{children}</div>);

    beforeEach(() => {
      // React logs errors thrown during rendering
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it.each([
      ['MenuItem', 'MenuItem', <MenuItem key="item" />],
      ['MenuItemCheckbox', 'MenuItemCheckbox', <MenuItemCheckbox key="item" name="n" value="v" />],
      ['MenuItemRadio', 'MenuItemRadio', <MenuItemRadio key="item" name="n" value="v" />],
      // MenuItemSwitch has the `menuitemcheckbox` role, so it reports itself as MenuItemCheckbox
      ['MenuItemSwitch', 'MenuItemCheckbox', <MenuItemSwitch key="item" name="n" value="v" />],
    ])('throws in development when %s is nested within MenuGrid', (_, componentName, item) => {
      expect(() => renderInMenuGrid(item)).toThrow(
        `${componentName} is incorrectly nested within MenuGrid. You probably want to wrap it in a MenuList instead.`,
      );
    });

    it('throws in development when MenuList is nested within MenuGrid', () => {
      expect(() => renderInMenuGrid(<MenuList />)).toThrow('MenuList is incorrectly nested within MenuGrid.');
    });

    it('stops validating items at the closest MenuList', () => {
      expect(() =>
        renderInMenuGrid(
          <div className="fui-MenuList">
            <MenuItem />
          </div>,
        ),
      ).not.toThrow();
    });

    it('does not throw when items are nested within a MenuList', () => {
      expect(() =>
        render(
          <MenuList>
            <MenuItem />
            <MenuItemCheckbox name="n" value="v" />
            <MenuItemRadio name="n" value="v" />
            <MenuItemSwitch name="n" value="v" />
          </MenuList>,
        ),
      ).not.toThrow();
    });

    it('does not throw in production (parity: useValidateNesting already skips validation in production)', () => {
      const nodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        expect(() =>
          renderInMenuGrid(
            <MenuList>
              <MenuItem />
            </MenuList>,
          ),
        ).not.toThrow();
      } finally {
        process.env.NODE_ENV = nodeEnv;
      }
    });

    it('is not performed by the base hooks', () => {
      expect(() =>
        renderInMenuGrid(
          <BaseMenuList>
            <BaseMenuItem />
          </BaseMenuList>,
        ),
      ).not.toThrow();
    });
  });
});
