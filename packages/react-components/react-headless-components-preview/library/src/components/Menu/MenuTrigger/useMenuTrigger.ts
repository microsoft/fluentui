'use client';

import * as React from 'react';
import { useMenuTriggerBase_unstable } from '@fluentui/react-menu';
import { useMenuContext } from '../menuContext';
import { MENU_ITEM_SELECTOR } from '../menuItemSelector';
import type { MenuTriggerProps, MenuTriggerState } from '@fluentui/react-menu';

export const useMenuTrigger = (props: MenuTriggerProps): MenuTriggerState => {
  const menuPopoverRef = useMenuContext(ctx => ctx.menuPopoverRef);

  const focusFirst = React.useCallback(() => {
    menuPopoverRef.current?.querySelector<HTMLElement>(MENU_ITEM_SELECTOR)?.focus();
  }, [menuPopoverRef]);

  const state = useMenuTriggerBase_unstable({ ...props, focusFirst });
  const open = useMenuContext(ctx => ctx.open);

  // Skip the clone when closed unless the child carries its own `data-open`, which must not leak while closed.
  if (React.isValidElement<Record<string, unknown>>(state.children) && (open || 'data-open' in state.children.props)) {
    return {
      ...state,
      children: React.cloneElement(state.children, { 'data-open': open ? '' : undefined }),
    };
  }

  return state;
};
