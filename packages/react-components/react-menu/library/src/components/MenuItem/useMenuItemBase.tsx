'use client';

import * as React from 'react';
import { useEventCallback, useMergedRefs, slot } from '@fluentui/react-utilities';
import { useCharacterSearch } from './useCharacterSearch';
import { useMenuTriggerContext_unstable } from '../../contexts/menuTriggerContext';
import { useMenuListContext_unstable } from '../../contexts/menuListContext';
import { useMenuContext_unstable } from '../../contexts/menuContext';
import type { MenuItemProps, MenuItemState } from './MenuItem.types';
import type { ARIAButtonElement, ARIAButtonElementIntersection, ARIAButtonProps } from '@fluentui/react-aria';
import { useARIAButtonProps } from '@fluentui/react-aria';
import { Enter, Space } from '@fluentui/keyboard-keys';
import { useIsInMenuSplitGroup } from '../../contexts/menuSplitGroupContext';

/**
 * Base hook for MenuItem component, produces state required to render the component.
 * It doesn't set any design-related props specific to MenuItem such as submenu indicator icon,
 * nor the layout-only MenuSplitGroup multiline notification and the development-only nesting validation
 * (see `useMenuItemStyledBehaviors`).
 */
export const useMenuItemBase_unstable = (
  props: MenuItemProps,
  ref: React.Ref<ARIAButtonElement<'div'>>,
): MenuItemState => {
  const isSubmenuTrigger = useMenuTriggerContext_unstable();
  const persistOnClickContext = useMenuContext_unstable(context => context.persistOnItemClick);
  const {
    as = 'div',
    disabled = false,
    hasSubmenu = isSubmenuTrigger,
    persistOnClick = persistOnClickContext,
    content: _content, // `content` is a slot and it's type clashes with the HTMLElement `content` attribute
    icon,
    checkmark,
    submenuIndicator,
    secondaryContent,
    subText,
    ...rest
  } = props;
  const { hasIcons, hasCheckmarks } = useIconAndCheckmarkAlignment({ hasSubmenu });
  const setOpen = useMenuContext_unstable(context => context.setOpen);
  const open = useMenuContext_unstable(context => context.open);

  const innerRef = React.useRef<ARIAButtonElementIntersection<'div'>>(null);
  const dismissedWithKeyboardRef = React.useRef(false);

  const state: MenuItemState = {
    hasSubmenu,
    submenuOpen: hasSubmenu && open,
    disabled,
    persistOnClick,
    components: {
      root: 'div',
      icon: 'span',
      checkmark: 'span',
      submenuIndicator: 'span',
      content: 'span',
      secondaryContent: 'span',
      subText: 'span',
    },
    root: slot.always(
      useARIAButtonProps<'div', ARIAButtonProps<'div'>>(as, {
        role: 'menuitem',
        ...rest,
        disabled: false,
        disabledFocusable: disabled,
        ref: useMergedRefs(ref, innerRef) as React.Ref<ARIAButtonElementIntersection<'div'>>,
        onKeyDown: useEventCallback(event => {
          props.onKeyDown?.(event);
          if (!event.isDefaultPrevented() && (event.key === Space || event.key === Enter)) {
            dismissedWithKeyboardRef.current = true;
          }
        }),
        onMouseMove: useEventCallback(event => {
          // WebKit also dispatches a `mousemove`, with a movement of 0, when the list scrolls under a resting mouse, such as
          // with the arrow keys. The focus stays where the keyboard moved it then. Events from scripts have a movement of 0
          // too, unless they set one.
          const { isTrusted, movementX, movementY } = event.nativeEvent;
          const isResting = isTrusted && movementX === 0 && movementY === 0;
          if (!isResting && event.currentTarget.ownerDocument.activeElement !== event.currentTarget) {
            innerRef.current?.focus();
          }

          props.onMouseMove?.(event);
        }),
        onClick: useEventCallback(event => {
          if (!hasSubmenu && !persistOnClick) {
            setOpen(event, {
              open: false,
              keyboard: dismissedWithKeyboardRef.current,
              bubble: true,
              type: 'menuItemClick',
              event,
            });
            dismissedWithKeyboardRef.current = false;
          }

          props.onClick?.(event);
        }),
      }),
      { elementType: 'div' },
    ),
    icon: slot.optional(icon, { renderByDefault: hasIcons, elementType: 'span' }),
    checkmark: slot.optional(checkmark, {
      renderByDefault: hasCheckmarks,
      elementType: 'span',
    }),
    submenuIndicator: slot.optional(submenuIndicator, {
      renderByDefault: hasSubmenu,
      elementType: 'span',
    }),
    content: slot.optional(props.content, {
      renderByDefault: !!props.children,
      defaultProps: { children: props.children },
      elementType: 'span',
    }),
    secondaryContent: slot.optional(secondaryContent, { elementType: 'span' }),
    subText: slot.optional(subText, { elementType: 'span' }),
  };
  useCharacterSearch(state, innerRef);
  return state;
};

const useIconAndCheckmarkAlignment = (options: { hasSubmenu: boolean }) => {
  const { hasSubmenu } = options;
  const hasIcons = useMenuListContext_unstable(context => context.hasIcons);
  const hasCheckmarks = useMenuListContext_unstable(context => context.hasCheckmarks);
  const isSplitItemTrigger = useIsInMenuSplitGroup() && hasSubmenu;

  return {
    hasIcons: hasIcons && !isSplitItemTrigger,
    hasCheckmarks: hasCheckmarks && !isSplitItemTrigger,
  };
};
