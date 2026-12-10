'use client';

import * as React from 'react';
import type { ExtractSlotProps, Slot } from '@fluentui/react-utilities';
import { getIntrinsicElementProps, useEventCallback, useMergedRefs, slot } from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useFocusableGroup } from '@fluentui/react-tabster';
import { Escape } from '@fluentui/keyboard-keys';
import type { ToasterProps, ToasterState } from './Toaster.types';
import type { ToasterOptions, ToastOptions, ToastPosition } from '../../state';
import { TOAST_POSITIONS, useToaster } from '../../state';
import type { Announce } from '../AriaLive';
import { ToastContainer } from '../ToastContainer';
import { useToasterFocusManagement_unstable } from './useToasterFocusManagement';
import { useToastAnnounce } from './useToastAnnounce';

/**
 * `createToaster` copies its options onto every toast and they are only read once, on mount.
 * Toasts receive the Toaster settings, the toast lifecycle options and the Toaster props that are valid on a `div`.
 * Other Toaster props are not forwarded to toasts, as they were previously filtered out of the toast root.
 */
const getToasterOptions = (
  props: Omit<ToasterProps, 'offset' | 'announce' | 'mountNode' | 'inline'> &
    Partial<Pick<ToastOptions, 'politeness' | 'intent' | 'onStatusChange'>>,
  nativeProps: object,
): Partial<ToasterOptions> => {
  const {
    position,
    timeout,
    pauseOnWindowBlur,
    pauseOnHover,
    priority,
    toasterId,
    limit,
    shortcuts,
    politeness,
    intent,
    onStatusChange,
  } = props;

  return {
    ...nativeProps,
    position,
    timeout,
    pauseOnWindowBlur,
    pauseOnHover,
    priority,
    toasterId,
    limit,
    shortcuts,
    politeness,
    intent,
    onStatusChange,
  } as Partial<ToasterOptions>;
};

/**
 * Create the state required to render Toaster.
 *
 * @param props - props from this instance of Toaster
 */
export const useToaster_unstable = (props: ToasterProps): ToasterState => {
  const { offset, announce: announceProp, mountNode, inline = false, ...rest } = props;
  const announceRef = React.useRef<Announce>(() => null);
  const nativeProps = getIntrinsicElementProps<ExtractSlotProps<Slot<'div'>>>('div', rest);
  const { toastsToRender, isToastVisible, pauseAllToasts, playAllToasts, tryRestoreFocus, closeAllToasts } =
    useToaster<HTMLDivElement>(getToasterOptions(rest, nativeProps));
  const announce = React.useCallback<Announce>((message, options) => announceRef.current(message, options), []);
  const { dir } = useFluent();

  const { onKeyDown: onKeyDownProp, ...rootProps } = slot.always(nativeProps, {
    elementType: 'div',
  });
  const focusableGroupAttr = useFocusableGroup({
    tabBehavior: 'limited-trap-focus',
    ignoreDefaultKeydown: { Escape: true },
  });
  const onKeyDown = useEventCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === Escape) {
      e.preventDefault();
      closeAllToasts();
    }
    onKeyDownProp?.(e);
  });
  const usePositionSlot = (toastPosition: ToastPosition) => {
    const focusManagementRef = useToasterFocusManagement_unstable(pauseAllToasts, playAllToasts);
    const { announceToast, toasterRef } = useToastAnnounce(announceProp ?? announce);
    return slot.optional<ExtractSlotProps<Slot<'div'>>>(toastsToRender.has(toastPosition) ? rootProps : null, {
      defaultProps: {
        ref: useMergedRefs(focusManagementRef, toasterRef),
        children: toastsToRender.get(toastPosition)?.map(toast => (
          <ToastContainer
            {...toast}
            tryRestoreFocus={tryRestoreFocus}
            intent={toast.intent}
            announce={announceToast}
            // `order` is unique for every dispatched toast, while a `toastId` can be reused once its toast is dismissed
            key={toast.order}
            visible={isToastVisible(toast.toastId)}
          >
            {toast.content as React.ReactNode}
          </ToastContainer>
        )),
        onKeyDown,
        ...focusableGroupAttr,
        'data-toaster-position': toastPosition,
        role: 'list',
        // Explicitly casting because our slot types can't handle data attributes
      } as ExtractSlotProps<Slot<'div'>>,
      elementType: 'div',
    });
  };

  return {
    dir,
    mountNode,
    components: {
      root: 'div',
      bottomStart: 'div',
      bottomEnd: 'div',
      topStart: 'div',
      topEnd: 'div',
      top: 'div',
      bottom: 'div',
    },
    root: slot.always(rootProps, { elementType: 'div' }),
    bottomStart: usePositionSlot(TOAST_POSITIONS.bottomStart),
    bottomEnd: usePositionSlot(TOAST_POSITIONS.bottomEnd),
    topStart: usePositionSlot(TOAST_POSITIONS.topStart),
    topEnd: usePositionSlot(TOAST_POSITIONS.topEnd),
    top: usePositionSlot(TOAST_POSITIONS.top),
    bottom: usePositionSlot(TOAST_POSITIONS.bottom),
    announceRef,
    offset,
    announce: announceProp ?? announce,
    renderAriaLive: !announceProp,
    inline,
  };
};
