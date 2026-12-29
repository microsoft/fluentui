'use client';

import * as React from 'react';
import { slot, isHTMLElement } from '@fluentui/react-utilities';
import { useARIAButtonProps } from '@fluentui/react-aria';
import { useNavContext_unstable } from '../NavContext';

import type { ARIAButtonSlotProps } from '@fluentui/react-aria';
import type { NavItemBaseState, NavItemProps, NavItemState } from './NavItem.types';

/**
 * Create the state required to render NavItem.
 *
 * The returned state can be modified with hooks such as useNavItemStyles_unstable,
 * before being passed to renderNavItem_unstable.
 *
 * @param props - props from this instance of NavItem
 * @param ref - reference to root HTMLAnchorElement of NavItem
 */
export const useNavItem_unstable = (
  props: NavItemProps,
  ref: React.Ref<HTMLButtonElement | HTMLAnchorElement>,
): NavItemState => {
  const { density = 'medium' } = useNavContext_unstable();
  const state = useNavItemBase_unstable(props, ref);

  return {
    ...state,
    density,
  };
};

/**
 * NavItemBaseState is the base state used in rendering NavItem,
 * excluding any design-related properties such as `density`.
 *
 * @param props - props from this instance of NavItem
 * @param ref - reference to root HTMLAnchorElement of NavItem
 */
export const useNavItemBase_unstable = (
  props: NavItemProps,
  ref: React.Ref<HTMLButtonElement | HTMLAnchorElement>,
): NavItemBaseState => {
  const { value, icon, ...rest } = props;
  const { onClick, as, href } = rest;

  const { selectedValue, onRegister, onUnregister, onSelect } = useNavContext_unstable();

  const rootElementType = as || (href ? 'a' : 'button');

  const selected = selectedValue === value;

  const innerRef = React.useRef<HTMLElement>(null);

  // useARIAButtonProps keeps the latest handler and doesn't call it while the item is disabled
  const onNavItemClick = (event: React.MouseEvent<HTMLButtonElement> & React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);

    if (!event.defaultPrevented && isHTMLElement(event.target)) {
      onSelect(event, { type: 'click', event, value });
    }
  };

  const root = slot.always<ARIAButtonSlotProps<'a'>>(
    useARIAButtonProps(rootElementType, {
      'aria-current': selected ? 'page' : 'false',
      ...rest,
      onClick: onNavItemClick,
    }),
    {
      elementType: rootElementType,
      defaultProps: {
        ref: ref as React.Ref<HTMLButtonElement & HTMLAnchorElement>,
        type: rootElementType,
      },
    },
  );

  React.useEffect(() => {
    onRegister({
      value,
      ref: innerRef,
    });

    return () => {
      onUnregister({ value, ref: innerRef });
    };
  }, [onRegister, onUnregister, innerRef, value]);

  return {
    components: { root: rootElementType, icon: 'span' },
    root,
    icon: slot.optional(icon, {
      elementType: 'span',
    }),
    selected,
    value,
  };
};
