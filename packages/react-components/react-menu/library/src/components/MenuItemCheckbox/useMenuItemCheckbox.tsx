'use client';

import * as React from 'react';
import { slot } from '@fluentui/react-utilities';
import { Checkmark16Filled } from '@fluentui/react-icons';
import { useMenuListContext_unstable } from '../../contexts/menuListContext';
import { useMenuItemBase_unstable } from '../MenuItem/useMenuItemBase';
import { useMenuItemStyledBehaviors } from '../MenuItem/useMenuItemStyledBehaviors';
import type { MenuItemCheckboxProps, MenuItemCheckboxState } from './MenuItemCheckbox.types';
import type { ARIAButtonElement, ARIAButtonElementIntersection } from '@fluentui/react-aria';

/** Returns the props and state required to render the component */
export const useMenuItemCheckbox_unstable = (
  props: MenuItemCheckboxProps,
  ref: React.Ref<ARIAButtonElement<'div'>>,
): MenuItemCheckboxState => {
  const state = useMenuItemCheckboxBase_unstable(props, ref);
  useMenuItemStyledBehaviors(props, state);

  // Set default checkmark icon
  if (state.checkmark) {
    state.checkmark.children ??= <Checkmark16Filled />;
  }

  return state;
};

/**
 * Base hook for MenuItemCheckbox component, produces state required to render the component
 */
export const useMenuItemCheckboxBase_unstable = (
  props: MenuItemCheckboxProps,
  ref: React.Ref<ARIAButtonElement<'div'>>,
): MenuItemCheckboxState => {
  const toggleCheckbox = useMenuListContext_unstable(context => context.toggleCheckbox);
  // `value` and `checked` are component state, not DOM attributes of the item's root
  const { value, checked: checkedProp, ...rest } = props;
  const { name } = rest;

  const isControlled = checkedProp !== undefined;

  const contextChecked = useMenuListContext_unstable(context => {
    if (isControlled || name === undefined || value === undefined) {
      return false;
    }
    const checkedItems = context.checkedValues?.[name] || [];
    return checkedItems.indexOf(value) !== -1;
  });

  const checked = isControlled ? checkedProp : contextChecked;

  const state: MenuItemCheckboxState = {
    ...useMenuItemBase_unstable(
      {
        role: 'menuitemcheckbox',
        persistOnClick: true,
        ...rest,
        'aria-checked': checked,
        checkmark: slot.optional(props.checkmark, {
          renderByDefault: true,
          elementType: 'span',
        }),
        onClick: (e: React.MouseEvent<ARIAButtonElementIntersection<'div'>>) => {
          if (!isControlled && name !== undefined && value !== undefined) {
            toggleCheckbox?.(e, name, value, checked);
          }
          props.onClick?.(e);
        },
      },
      ref,
    ),
    name: name ?? '',
    value: value ?? '',
    checked,
  };

  return state;
};
