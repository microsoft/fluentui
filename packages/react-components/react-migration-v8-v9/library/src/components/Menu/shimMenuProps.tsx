import * as React from 'react';

import { Icon } from '@fluentui/react';
import type { IContextualMenuItem, IContextualMenuProps } from '@fluentui/react';
import { getIntrinsicElementProps } from '@fluentui/react-components';
import type { MenuItemProps, MenuGroupHeaderProps, MenuItemCheckboxProps, MenuProps } from '@fluentui/react-components';

export const shimMenuProps = (props: IContextualMenuProps): Partial<MenuProps> => {
  return {
    hasIcons: props?.items.some(i => i.iconProps),
    hasCheckmarks: props?.items.some(i => i.canCheck || i.checked),
  };
};

export const shimMenuItemProps = (props: IContextualMenuItem): MenuItemProps => {
  //TODO: Handle menuItem.onRenderIcon
  const icon = props.iconProps ? <Icon {...props.iconProps} /> : undefined;

  return {
    // Only forward native DOM props; v8-only item fields (e.g. `text`, `data`, `key`) must not reach the DOM.
    // `name` and `itemType` are v8 item model fields that collide with native attribute names.
    ...getIntrinsicElementProps('div', props as React.HTMLAttributes<HTMLDivElement> & IContextualMenuItem, [
      'name',
      'itemType',
    ]),
    disabled: props.disabled,
    'aria-label': props.ariaLabel,
    children: props.text,
    icon,
    secondaryContent: props.secondaryText,
  } as MenuItemProps;
};

export const shimMenuItemCheckboxProps = (props: IContextualMenuItem): MenuItemCheckboxProps => {
  return {
    ...shimMenuItemProps(props),
    name: props.text || 'name',
    value: props.value || 'value',
  };
};

export const shimMenuHeaderProps = (props: IContextualMenuItem): MenuGroupHeaderProps => {
  return {
    children: props.sectionProps?.title,
  };
};
