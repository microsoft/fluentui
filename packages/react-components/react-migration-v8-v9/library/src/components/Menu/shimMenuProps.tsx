import * as React from 'react';

import { Icon } from '@fluentui/react';
import type { IContextualMenuItem, IContextualMenuProps } from '@fluentui/react';
import { getIntrinsicElementProps } from '@fluentui/react-components';
import type {
  MenuItemProps,
  MenuGroupHeaderProps,
  MenuItemCheckboxProps,
  MenuDividerProps,
  MenuProps,
} from '@fluentui/react-components';

// v9's native props allow-list only contains bubble-phase event handlers, so capture variants
// (e.g. `onPointerDownCapture`) are forwarded when their base handler would be.
// `name` and `itemType` are v8 item model fields that collide with native attribute names.
const getDivProps = (props: IContextualMenuItem): Record<string, unknown> => {
  const result: Record<string, unknown> = getIntrinsicElementProps(
    'div',
    props as React.HTMLAttributes<HTMLDivElement> & IContextualMenuItem,
    ['name', 'itemType'],
  );

  for (const [key, value] of Object.entries(props)) {
    if (/^on[A-Z]\w*Capture$/.test(key) && !(key in result)) {
      const baseName = key.slice(0, -'Capture'.length);

      if (baseName in getIntrinsicElementProps('div', { [baseName]: value })) {
        result[key] = value;
      }
    }
  }

  return result;
};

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
    ...getDivProps(props),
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

export const shimMenuDividerProps = (props: IContextualMenuItem): MenuDividerProps => {
  // Dividers render a plain div, so menu item slots (`icon`, `secondaryContent`) and `disabled` don't apply.
  return {
    ...getDivProps(props),
    'aria-label': props.ariaLabel,
    children: props.text,
  } as MenuDividerProps;
};

export const shimMenuHeaderProps = (props: IContextualMenuItem): MenuGroupHeaderProps => {
  return {
    children: props.sectionProps?.title,
  };
};
