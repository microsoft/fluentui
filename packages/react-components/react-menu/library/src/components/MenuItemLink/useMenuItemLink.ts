'use client';

import type * as React from 'react';
import type { ARIAButtonElement } from '@fluentui/react-aria';
import type { ExtractSlotProps, Slot } from '@fluentui/react-utilities';
import { slot } from '@fluentui/react-utilities';
import type { MenuItemLinkProps, MenuItemLinkState } from './MenuItemLink.types';
import { useMenuItem_unstable } from '../MenuItem/useMenuItem';
import { useMenuItemBase_unstable } from '../MenuItem/useMenuItemBase';
import type { MenuItemProps } from '../MenuItem/MenuItem.types';

/**
 * Create the state required to render MenuItemLink.
 *
 * The returned state can be modified with hooks such as useMenuItemLinkStyles_unstable,
 * before being passed to renderMenuItemLink_unstable.
 *
 * @param props - props from this instance of MenuItemLink
 * @param ref - reference to root HTMLElement of MenuItemLink
 */
export const useMenuItemLink_unstable = (
  props: MenuItemLinkProps,
  ref: React.Ref<HTMLAnchorElement>,
): MenuItemLinkState => {
  // casting because the root slot changes from div to a.
  // The base hook merges the ref with its own ref to the item, which it uses to focus the item on mouse move and to
  // move focus by a typed character.
  const baseState = useMenuItem_unstable(props as MenuItemProps, ref as React.Ref<ARIAButtonElement<'div'>>);
  // FIXME: casting because the root slot changes from div to a,
  // ideal solution would be to extract common logic from useMenuItem_unstable root
  // and use it in both without assuming element type
  const _props = {
    ...getAnchorProps(props),
    ...(baseState.root as ExtractSlotProps<Slot<'a'>>),
    tabIndex: props.tabIndex,
  };

  return {
    ...baseState,
    components: {
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      ...baseState.components,
      root: 'a',
    },
    root: slot.always(
      {
        role: 'menuitem',
        ..._props,
      },
      { elementType: 'a' },
    ),
  };
};

/**
 * Base hook for MenuItemLink, mirrors `useMenuItemLink_unstable` but composes with
 * `useMenuItemBase_unstable`.
 *
 * @param props - props from this instance of MenuItemLink
 * @param ref - reference to root HTMLElement of MenuItemLink
 */
export const useMenuItemLinkBase_unstable = (
  props: MenuItemLinkProps,
  ref: React.Ref<HTMLAnchorElement>,
): MenuItemLinkState => {
  // casting because the root slot changes from div to a. The base hook merges the ref with its own ref to the item.
  const baseState = useMenuItemBase_unstable(props as MenuItemProps, ref as React.Ref<ARIAButtonElement<'div'>>);
  const _props = {
    ...getAnchorProps(props),
    ...(baseState.root as ExtractSlotProps<Slot<'a'>>),
    tabIndex: props.tabIndex,
  };

  return {
    ...baseState,
    components: {
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      ...baseState.components,
      root: 'a',
    },
    root: slot.always(
      {
        role: 'menuitem',
        ..._props,
      },
      { elementType: 'a' },
    ),
  };
};

/**
 * Leaves out the slot and component props of MenuItemLink, which are not attributes of its anchor.
 */
const getAnchorProps = (props: MenuItemLinkProps) => {
  const { icon, content, secondaryContent, checkmark, disabled, ...anchorProps } = props;
  return anchorProps;
};
