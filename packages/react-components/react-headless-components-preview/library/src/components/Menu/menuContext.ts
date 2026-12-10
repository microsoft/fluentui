import type * as React from 'react';
import type { MenuContextValue } from '@fluentui/react-menu';

export { MenuProvider, useMenuContext_unstable as useMenuContext } from '@fluentui/react-menu';
export type { MenuContextValue } from '@fluentui/react-menu';

/**
 * The headless Menu context value, with fields the headless parts share beyond `MenuContextValue`.
 * @internal
 */
export type MenuInternalContextValue = MenuContextValue & {
  /** Whether the popover moves focus to its first item once shown; false when a hover opened it. */
  focusFirstItemOnShowRef?: React.RefObject<boolean>;
};
