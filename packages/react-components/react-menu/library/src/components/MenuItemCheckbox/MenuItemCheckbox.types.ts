import type { MenuItemSelectableProps, MenuItemSelectableState } from '../../selectable/index';
import type { MenuItemProps, MenuItemState } from '../MenuItem/MenuItem.types';

export type MenuItemCheckboxProps = MenuItemProps &
  Partial<MenuItemSelectableProps> & {
    /**
     * Controls the checked state of the item directly instead of reading from
     * `MenuListContext.checkedValues`.
     *
     * When provided, `name` and `value` are optional and clicking the item only
     * calls `onClick` without updating `MenuListContext.checkedValues`.
     */
    checked?: boolean;
  };

export type MenuItemCheckboxState = MenuItemState & MenuItemSelectableState;
