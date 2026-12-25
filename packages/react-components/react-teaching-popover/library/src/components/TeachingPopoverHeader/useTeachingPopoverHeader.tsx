'use client';

import * as React from 'react';
import { useEventCallback, slot } from '@fluentui/react-utilities';
import type {
  TeachingPopoverHeaderBaseProps,
  TeachingPopoverHeaderBaseState,
  TeachingPopoverHeaderProps,
  TeachingPopoverHeaderState,
} from './TeachingPopoverHeader.types';

import { Dismiss12Regular, Lightbulb16Regular } from '@fluentui/react-icons';
import { usePopoverContext_unstable } from '@fluentui/react-popover';

/**
 * Base hook that builds TeachingPopoverHeader state for behavior and structure only.
 * Does not add styling defaults such as icon JSX or `appearance` from popover context.
 * @param props - TeachingPopoverHeader properties
 * @param ref - reference to root HTMLElement of TeachingPopoverHeader
 */
export const useTeachingPopoverHeaderBase_unstable = (
  props: TeachingPopoverHeaderBaseProps,
  ref: React.Ref<HTMLDivElement>,
): TeachingPopoverHeaderBaseState => {
  const { dismissButton, icon, ...rest } = props;

  const setOpen = usePopoverContext_unstable(context => context.setOpen);
  const triggerRef = usePopoverContext_unstable(context => context.triggerRef);

  const dismissButtonSlot = slot.optional(dismissButton, {
    renderByDefault: true,
    defaultProps: {
      role: 'button',
      type: 'button',
      'aria-label': 'dismiss',
    },
    elementType: 'button',
  });

  // An explicit `type: undefined` overrides the default, and would make a native button submit an enclosing form.
  if (
    dismissButtonSlot &&
    dismissButtonSlot.type === undefined &&
    (dismissButtonSlot.as === undefined || dismissButtonSlot.as === 'button')
  ) {
    dismissButtonSlot.type = 'button';
  }

  const userDismissButtonOnClick = dismissButtonSlot?.onClick;
  const onDismissButtonClick = useEventCallback((ev: React.MouseEvent<HTMLButtonElement>) => {
    // Consumer handler runs first so it can call `preventDefault()` to cancel dismissal.
    userDismissButtonOnClick?.(ev);

    if (ev.defaultPrevented) {
      return;
    }

    setOpen(ev, false);
    triggerRef.current?.focus();
  });

  if (dismissButtonSlot) {
    dismissButtonSlot.onClick = onDismissButtonClick;
  }

  return {
    components: {
      root: 'div',
      dismissButton: 'button',
      icon: 'div',
    },
    root: slot.always(
      {
        ref,
        ...rest,
      },
      { elementType: 'div' },
    ),
    icon: slot.optional(icon, {
      renderByDefault: true,
      defaultProps: {
        'aria-hidden': true,
      },
      elementType: 'div',
    }),
    dismissButton: dismissButtonSlot,
  };
};

/**
 * Returns the props and state required to render the component
 * @param props - TeachingPopoverHeader properties
 * @param ref - reference to root HTMLElement of TeachingPopoverHeader
 */
export const useTeachingPopoverHeader_unstable = (
  props: TeachingPopoverHeaderProps,
  ref: React.Ref<HTMLDivElement>,
): TeachingPopoverHeaderState => {
  const baseState = useTeachingPopoverHeaderBase_unstable(props, ref);
  const appearance = usePopoverContext_unstable(context => context.appearance);

  const icon =
    baseState.icon && baseState.icon.children === undefined
      ? { ...baseState.icon, children: <Lightbulb16Regular /> }
      : baseState.icon;
  const dismissButton =
    baseState.dismissButton && baseState.dismissButton.children === undefined
      ? { ...baseState.dismissButton, children: <Dismiss12Regular /> }
      : baseState.dismissButton;

  return {
    ...baseState,
    appearance,
    icon,
    dismissButton,
  };
};
