/** Matches enabled menu items, the ones that can take focus when the menu opens. */
export const MENU_ITEM_SELECTOR =
  ':is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]):not([aria-disabled="true"]):not([disabled])';
