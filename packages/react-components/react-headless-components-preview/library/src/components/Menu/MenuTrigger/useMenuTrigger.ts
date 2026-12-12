'use client';

import * as React from 'react';
import { useMenuTriggerBase_unstable } from '@fluentui/react-menu';
import { applyTriggerPropsToChildren, getTriggerChild } from '@fluentui/react-utilities';
import { useMenuContext } from '../menuContext';
import { MENU_ITEM_SELECTOR } from '../menuItemSelector';
import type { MenuTriggerProps, MenuTriggerState } from '@fluentui/react-menu';

export const useMenuTrigger = (props: MenuTriggerProps): MenuTriggerState => {
  const menuPopoverRef = useMenuContext(ctx => ctx.menuPopoverRef);

  const focusFirst = React.useCallback(() => {
    menuPopoverRef.current?.querySelector<HTMLElement>(MENU_ITEM_SELECTOR)?.focus();
  }, [menuPopoverRef]);

  const open = useMenuContext(ctx => ctx.open);

  // A render function receives `data-open` with the trigger props, so it lands on the element that spreads them.
  const { children } = props;
  const state = useMenuTriggerBase_unstable({
    ...props,
    children:
      typeof children === 'function'
        ? triggerProps => children({ ...triggerProps, 'data-open': open ? '' : undefined } as typeof triggerProps)
        : children,
    focusFirst,
  });

  if (typeof children === 'function') {
    return state;
  }

  // `data-open` goes on the same element as the trigger props, so it reaches through stacked triggers (e.g. Tooltip).
  // Skip the clone when closed unless that element carries its own `data-open`, which must not leak while closed.
  const triggerChild = getTriggerChild<TriggerDataOpenProps>(state.children);
  if (triggerChild && triggerChild.type !== React.Fragment && (open || 'data-open' in triggerChild.props)) {
    return {
      ...state,
      children: applyTriggerPropsToChildren<TriggerDataOpenProps>(state.children, {
        'data-open': open ? '' : undefined,
      }),
    };
  }

  return state;
};

type TriggerDataOpenProps = { 'data-open': '' | undefined };
