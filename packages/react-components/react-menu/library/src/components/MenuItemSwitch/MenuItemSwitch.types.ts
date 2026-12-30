import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';
import type { MenuItemSlots } from '../MenuItem/MenuItem.types';
import type { MenuItemSelectableState } from '../../selectable/types';
import type { MenuItemCheckboxProps } from '../MenuItemCheckbox/MenuItemCheckbox.types';

export type MenuItemSwitchSlots = Pick<MenuItemSlots, 'root' | 'content' | 'secondaryContent' | 'icon' | 'subText'> & {
  switchIndicator?: Slot<'span'>;
};

/**
 * MenuItemSwitch Props
 */
export type MenuItemSwitchProps = ComponentProps<MenuItemSwitchSlots> &
  Pick<MenuItemCheckboxProps, 'disabled' | 'persistOnClick' | 'name' | 'value' | 'checked'>;

/**
 * State used in rendering MenuItemSwitch
 */
export type MenuItemSwitchState = ComponentState<MenuItemSwitchSlots> &
  MenuItemSelectableState &
  Required<Pick<MenuItemSwitchProps, 'disabled'>>;
