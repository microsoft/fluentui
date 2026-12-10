'use client';

import * as React from 'react';
import { useMenuContextValues_unstable } from '@fluentui/react-menu';
import type { MenuContextValues, MenuState } from './Menu.types';
import type { MenuInternalContextValue } from './menuContext';

export const useMenuContextValues = (state: MenuState): MenuContextValues => {
  const { menu } = (useMenuContextValues_unstable as (menuState: MenuState) => MenuContextValues)(state);
  const { focusFirstItemOnShowRef } = state as MenuState & Pick<MenuInternalContextValue, 'focusFirstItemOnShowRef'>;

  return {
    menu: React.useMemo(
      (): MenuInternalContextValue => ({ ...menu, focusFirstItemOnShowRef }),
      [menu, focusFirstItemOnShowRef],
    ),
  };
};
