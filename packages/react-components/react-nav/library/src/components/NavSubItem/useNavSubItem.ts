'use client';

import * as React from 'react';
import { slot, isHTMLElement } from '@fluentui/react-utilities';
import { useARIAButtonProps } from '@fluentui/react-aria';
import { useNavContext_unstable } from '../NavContext';
import { useNavCategoryContext_unstable } from '../NavCategoryContext';

import type { ARIAButtonSlotProps } from '@fluentui/react-aria';
import type { NavSubItemBaseProps, NavSubItemBaseState, NavSubItemProps, NavSubItemState } from './NavSubItem.types';

/**
 * Create the state required to render NavSubItem.
 *
 * The returned state can be modified with hooks such as useNavSubItemStyles_unstable,
 * before being passed to renderNavSubItem_unstable.
 *
 * @param props - props from this instance of NavSubItem
 * @param ref - reference to root HTMLButtonElement of NavSubItem
 */
export const useNavSubItem_unstable = (
  props: NavSubItemProps,
  ref: React.Ref<HTMLButtonElement | HTMLAnchorElement>,
): NavSubItemState => {
  const { density = 'medium' } = useNavContext_unstable();
  const state = useNavSubItemBase_unstable(props, ref);

  return {
    ...state,
    density,
  };
};

/**
 * Base state used in rendering NavSubItem, excluding any design-related properties such as `density`.
 *
 * @param props - props from this instance of NavSubItem
 * @param ref - reference to root HTMLButtonElement of NavSubItem
 * @returns - The base state of NavSubItem
 */
export const useNavSubItemBase_unstable = (
  props: NavSubItemBaseProps,
  ref: React.Ref<HTMLButtonElement | HTMLAnchorElement>,
): NavSubItemBaseState => {
  const { value: subItemValue, ...rest } = props;
  const { onClick, as, href } = rest;

  const { selectedValue, onRegister, onUnregister, onSelect } = useNavContext_unstable();

  const { value: parentCategoryValue } = useNavCategoryContext_unstable();

  const rootElementType = as || (href ? 'a' : 'button');

  const selected = selectedValue === subItemValue;

  const innerRef = React.useRef<HTMLElement>(null);

  // useARIAButtonProps keeps the latest handler and doesn't call it while the item is disabled
  const onNavSubItemClick = (event: React.MouseEvent<HTMLButtonElement> & React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);

    if (!event.defaultPrevented && isHTMLElement(event.target)) {
      onSelect(event, { type: 'click', event, value: subItemValue, categoryValue: parentCategoryValue });
    }
  };

  const root = slot.always<ARIAButtonSlotProps<'a'>>(
    useARIAButtonProps(rootElementType, {
      'aria-current': selected ? 'page' : 'false',
      ...rest,
      onClick: onNavSubItemClick,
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
      value: subItemValue,
      ref: innerRef,
    });

    return () => {
      onUnregister({ value: subItemValue, ref: innerRef });
    };
  }, [onRegister, onUnregister, innerRef, subItemValue]);

  return {
    components: {
      root: rootElementType,
    },
    root,
    selected,
    value: subItemValue,
  };
};
