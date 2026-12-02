import * as React from 'react';
import { render } from '@testing-library/react';
import { MenuSplitGroup } from './MenuSplitGroup';
import { isConformant } from '../../testing/isConformant';
import { MenuList } from '../MenuList/MenuList';
import { MenuItem } from '../MenuItem/MenuItem';
import { Menu } from '../Menu/Menu';
import { MenuTrigger } from '../MenuTrigger/MenuTrigger';
import { MenuPopover } from '../MenuPopover/MenuPopover';
import { MenuItemCheckbox } from '../MenuItemCheckbox/MenuItemCheckbox';
import { MenuItemRadio } from '../MenuItemRadio/MenuItemRadio';
import { MenuItemSwitch } from '../MenuItemSwitch/MenuItemSwitch';
import { useMenuItemBase_unstable } from '../MenuItem/useMenuItemBase';
import { renderMenuItem_unstable } from '../MenuItem/renderMenuItem';
import { useMenuItemCheckboxBase_unstable } from '../MenuItemCheckbox/useMenuItemCheckbox';
import { renderMenuItemCheckbox_unstable } from '../MenuItemCheckbox/renderMenuItemCheckbox';
import { useMenuItemRadioBase_unstable } from '../MenuItemRadio/useMenuItemRadio';
import { renderMenuItemRadio_unstable } from '../MenuItemRadio/renderMenuItemRadio';
import { useMenuItemSwitchBase_unstable } from '../MenuItemSwitch/useMenuItemSwitch';
import { renderMenuItemSwitch_unstable } from '../MenuItemSwitch/renderMenuItemSwitch';
import type { MenuItemProps } from '../MenuItem/MenuItem.types';
import type { MenuItemCheckboxProps } from '../MenuItemCheckbox/MenuItemCheckbox.types';
import type { MenuItemRadioProps } from '../MenuItemRadio/MenuItemRadio.types';
import type { MenuItemSwitchProps } from '../MenuItemSwitch/MenuItemSwitch.types';
import { menuSplitGroupMultilineAttr } from './useMenuSplitGroupStyles.styles';

describe('MenuSplitGroup', () => {
  isConformant({
    Component: MenuSplitGroup,
    displayName: 'MenuSplitGroup',
  });

  it('renders a default state', () => {
    const result = render(<MenuSplitGroup>Default MenuSplitGroup</MenuSplitGroup>);
    expect(result.container).toMatchSnapshot();
  });

  describe('multiline main item', () => {
    const inSplitGroup = (item: React.ReactNode) => (
      <MenuList>
        <MenuSplitGroup data-testid="group">{item}</MenuSplitGroup>
      </MenuList>
    );
    const renderInSplitGroup = (item: React.ReactNode) => render(inSplitGroup(item));

    const BaseMenuItem = (props: MenuItemProps) => renderMenuItem_unstable(useMenuItemBase_unstable(props, null));
    const BaseMenuItemCheckbox = (props: MenuItemCheckboxProps) =>
      renderMenuItemCheckbox_unstable(useMenuItemCheckboxBase_unstable(props, null));
    const BaseMenuItemRadio = (props: MenuItemRadioProps) =>
      renderMenuItemRadio_unstable(useMenuItemRadioBase_unstable(props, null));
    const BaseMenuItemSwitch = (props: MenuItemSwitchProps) =>
      renderMenuItemSwitch_unstable(useMenuItemSwitchBase_unstable(props, null));

    it.each([
      ['MenuItem', <MenuItem key="item" subText="Sub text" />],
      ['MenuItemCheckbox', <MenuItemCheckbox key="item" name="n" value="v" subText="Sub text" />],
      ['MenuItemRadio', <MenuItemRadio key="item" name="n" value="v" subText="Sub text" />],
      ['MenuItemSwitch', <MenuItemSwitch key="item" name="n" value="v" subText="Sub text" />],
    ])('sets the multiline attribute when %s has subText', (_, item) => {
      const { getByTestId } = renderInSplitGroup(item);

      expect(getByTestId('group').hasAttribute(menuSplitGroupMultilineAttr)).toBe(true);
    });

    it('does not set the multiline attribute when the item has no subText', () => {
      const { getByTestId } = renderInSplitGroup(<MenuItem />);

      expect(getByTestId('group').hasAttribute(menuSplitGroupMultilineAttr)).toBe(false);
    });

    it('toggles the multiline attribute when subText is added or removed', () => {
      const { getByTestId, rerender } = renderInSplitGroup(<MenuItem />);
      const group = getByTestId('group');

      rerender(inSplitGroup(<MenuItem subText="Sub text" />));
      expect(group.hasAttribute(menuSplitGroupMultilineAttr)).toBe(true);

      rerender(inSplitGroup(<MenuItem />));
      expect(group.hasAttribute(menuSplitGroupMultilineAttr)).toBe(false);
    });

    it.each([
      ['useMenuItemBase_unstable', <BaseMenuItem key="item" subText="Sub text" />],
      ['useMenuItemCheckboxBase_unstable', <BaseMenuItemCheckbox key="item" name="n" value="v" subText="Sub text" />],
      ['useMenuItemRadioBase_unstable', <BaseMenuItemRadio key="item" name="n" value="v" subText="Sub text" />],
      ['useMenuItemSwitchBase_unstable', <BaseMenuItemSwitch key="item" name="n" value="v" subText="Sub text" />],
    ])('is not affected by an item built from %s', (_, item) => {
      const { getByTestId } = renderInSplitGroup(item);

      expect(getByTestId('group').hasAttribute(menuSplitGroupMultilineAttr)).toBe(false);
    });

    it('keeps the multiline attribute when a multiline item is replaced by another multiline item', () => {
      const { getByTestId, rerender } = renderInSplitGroup(<MenuItem key="a" subText="Sub text" />);
      const group = getByTestId('group');

      rerender(inSplitGroup(<MenuItemCheckbox key="b" name="n" value="v" subText="Sub text" />));

      expect(group.hasAttribute(menuSplitGroupMultilineAttr)).toBe(true);
    });

    it('keeps the multiline attribute after a submenu with multiline items opens and closes', () => {
      const SplitWithSubmenu = ({ open }: { open: boolean }) => (
        <MenuList>
          <MenuSplitGroup data-testid="group">
            <MenuItem subText="main">Main</MenuItem>
            <Menu open={open}>
              <MenuTrigger disableButtonEnhancement>
                <MenuItem aria-label="Open submenu" />
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  <MenuItem subText="sub">Sub</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </MenuSplitGroup>
        </MenuList>
      );

      const { getByTestId, rerender } = render(<SplitWithSubmenu open={false} />);
      const group = getByTestId('group');
      expect(group.hasAttribute(menuSplitGroupMultilineAttr)).toBe(true);

      rerender(<SplitWithSubmenu open />);
      expect(group.hasAttribute(menuSplitGroupMultilineAttr)).toBe(true);

      rerender(<SplitWithSubmenu open={false} />);
      expect(group.hasAttribute(menuSplitGroupMultilineAttr)).toBe(true);
    });
  });
});
