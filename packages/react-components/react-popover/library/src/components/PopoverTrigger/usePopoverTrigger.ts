'use client';

import type * as React from 'react';
import {
  applyTriggerPropsToChildren,
  getTriggerChild,
  getReactElementRef,
  mergeCallbacks,
  useMergedRefs,
  useEventCallback,
} from '@fluentui/react-utilities';
import { useMergedTabsterAttributes_unstable, useModalAttributes, useTabsterAttributes } from '@fluentui/react-tabster';
import { usePopoverContext_unstable } from '../../popoverContext';
import type { PopoverTriggerProps, PopoverTriggerState } from './PopoverTrigger.types';
import { useARIAButtonProps } from '@fluentui/react-aria';
import { Escape } from '@fluentui/keyboard-keys';

/**
 * Create the state required to render PopoverTrigger.
 *
 * The returned state can be modified with hooks such as usePopoverTriggerStyles,
 * before being passed to renderPopoverTrigger_unstable.
 *
 * @param props - props from this instance of PopoverTrigger
 */
export const usePopoverTrigger_unstable = (props: PopoverTriggerProps): PopoverTriggerState => {
  const { children, disableButtonEnhancement = false } = props;
  const child = getTriggerChild(children);

  const open = usePopoverContext_unstable(context => context.open);
  const setOpen = usePopoverContext_unstable(context => context.setOpen);
  const toggleOpen = usePopoverContext_unstable(context => context.toggleOpen);
  const triggerRef = usePopoverContext_unstable(context => context.triggerRef);
  const openOnHover = usePopoverContext_unstable(context => context.openOnHover);
  const openOnContext = usePopoverContext_unstable(context => context.openOnContext);
  const { triggerAttributes } = useModalAttributes();

  // Opt the trigger out of tabster's Escape handling while the popover is open. The trigger closes the popover on
  // Escape and keeps the focus, so without this tabster would also escape a parent groupper and move the focus away.
  // A trigger with `openOnContext` gets no Escape handler, and a `disabledFocusable` button such as Button drops it
  // when it renders a `<button>`, so both keep tabster's handling. As an anchor (`as="a"`), such a button keeps it.
  // The hook cannot see the props of the element that a render function returns, so a trigger from a render function
  // keeps tabster's handling as well.
  const mayDropEscapeHandler =
    !child ||
    ('disabledFocusable' in child.props &&
      !!child.props.disabledFocusable &&
      (!('as' in child.props) || child.props.as === undefined || child.props.as === 'button'));
  const ignoreEscapeKeyAttribute = useTabsterAttributes({
    focusable: { ignoreKeydown: { Escape: open && !openOnContext && !mayDropEscapeHandler } },
  });
  const tabsterAttributes = useMergedTabsterAttributes_unstable(triggerAttributes, ignoreEscapeKeyAttribute);

  const onContextMenu = (e: React.MouseEvent<HTMLElement>) => {
    if (openOnContext) {
      e.preventDefault();
      setOpen(e, true);
    }
  };

  const onClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!openOnContext) {
      toggleOpen(e);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === Escape && open && !e.isDefaultPrevented()) {
      setOpen(e, false);
      // stop propagation to avoid conflicting with other elements that listen for `Escape`
      // e,g: Dialog, Popover, Menu and Tooltip
      e.preventDefault();
    }
  };

  const onMouseEnter = (e: React.MouseEvent<HTMLElement>) => {
    if (openOnHover) {
      setOpen(e, true);
    }
  };

  const onMouseLeave = (e: React.MouseEvent<HTMLElement>) => {
    if (openOnHover) {
      setOpen(e, false);
    }
  };

  const contextMenuProps = {
    ...tabsterAttributes,
    'aria-expanded': `${open}`,
    ...child?.props,
    onMouseEnter: useEventCallback(mergeCallbacks(child?.props.onMouseEnter, onMouseEnter)),
    onMouseLeave: useEventCallback(mergeCallbacks(child?.props.onMouseLeave, onMouseLeave)),
    onContextMenu: useEventCallback(mergeCallbacks(child?.props.onContextMenu, onContextMenu)),
    ref: useMergedRefs(triggerRef, getReactElementRef(child)),
  } as const;

  const triggerChildProps = {
    ...contextMenuProps,
    onClick: useEventCallback(mergeCallbacks(child?.props.onClick, onClick)),
    onKeyDown: useEventCallback(mergeCallbacks(child?.props.onKeyDown, onKeyDown)),
  };

  const ariaButtonTriggerChildProps = useARIAButtonProps(
    child?.type === 'button' || child?.type === 'a' ? child.type : 'div',
    triggerChildProps,
  );

  return {
    children: applyTriggerPropsToChildren(
      props.children,
      useARIAButtonProps(
        child?.type === 'button' || child?.type === 'a' ? child.type : 'div',
        openOnContext ? contextMenuProps : disableButtonEnhancement ? triggerChildProps : ariaButtonTriggerChildProps,
      ),
    ),
  };
};
