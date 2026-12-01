'use client';

import * as React from 'react';
import { useToaster as useToasterState, useToastAnnounce } from '@fluentui/react-toast';
import type { ToastAnnounce, ToastPosition } from '@fluentui/react-toast';
import type { ToasterProps, ToasterState } from './Toaster.types';
import type { ExtractSlotProps, Slot } from '@fluentui/react-utilities';
import { slot, useEventCallback, useIsomorphicLayoutEffect, useMergedRefs } from '@fluentui/react-utilities';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { Escape } from '@fluentui/keyboard-keys';
import { ToastContainer } from '../ToastContainer';
import { useLayerOpenState } from '../../../hooks/top-layer';

/**
 * Create the state required to render the Toaster.
 */
export const useToaster = (props: ToasterProps): ToasterState => {
  const {
    toasterId,
    position,
    timeout,
    pauseOnWindowBlur,
    pauseOnHover,
    priority,
    offset,
    shortcuts,
    limit,
    announce: announceProp,
    ...rest
  } = props;

  const playAllToastsRef = React.useRef<() => void>(() => undefined);
  const toasterShortcuts = React.useMemo(
    () =>
      shortcuts
        ? {
            focus: (e: KeyboardEvent) => {
              const isFocusShortcut = shortcuts.focus(e);
              if (isFocusShortcut) {
                Promise.resolve().then(() => playAllToastsRef.current());
              }
              return isFocusShortcut;
            },
          }
        : undefined,
    [shortcuts],
  );
  const { toastsToRender, isToastVisible, queuedToastIds, playAllToasts, tryRestoreFocus, closeAllToasts } =
    useToasterState<HTMLDivElement>({
      toasterId,
      position,
      timeout,
      pauseOnWindowBlur,
      pauseOnHover,
      priority,
      shortcuts: toasterShortcuts,
      limit,
      // Headless toasts have no exit transition, so closed toasts are removed immediately.
      removeOnClose: true,
    });
  useIsomorphicLayoutEffect(() => {
    playAllToastsRef.current = playAllToasts;
  }, [playAllToasts]);

  const announceRef = React.useRef<ToastAnnounce>(() => null);
  const announce = React.useCallback<ToastAnnounce>((message, options) => announceRef.current(message, options), []);
  const { dir } = useFluent();

  const { onKeyDown: onKeyDownProp, ...rootProps } = slot.always<ExtractSlotProps<Slot<'div'>>>(rest, {
    elementType: 'div',
  });
  const onKeyDown = useEventCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    // Leave Escape that a popover or dialog inside a toast already handled.
    if (e.key === Escape && !e.isDefaultPrevented()) {
      e.preventDefault();
      closeAllToasts();
    }
    onKeyDownProp?.(e);
  });

  const usePositionSlot = (toastPosition: ToastPosition) => {
    const { announceToast, toasterRef } = useToastAnnounce(announceProp ?? announce);
    const popoverRef = React.useRef<HTMLDivElement>(null);
    const positionHasToasts = toastsToRender.has(toastPosition);
    const positionHasVisibleToasts = toastsToRender.get(toastPosition)?.some(toast => isToastVisible(toast.toastId));

    // Unmounted when the position has no toasts. Toasts restore focus themselves.
    useLayerOpenState(popoverRef, { open: !!positionHasVisibleToasts, mode: 'manual' });

    return slot.optional<ExtractSlotProps<Slot<'div'>>>(positionHasToasts ? {} : null, {
      defaultProps: {
        ref: useMergedRefs(toasterRef, popoverRef),
        children: toastsToRender.get(toastPosition)?.map(toast => (
          <ToastContainer
            {...toast}
            tryRestoreFocus={tryRestoreFocus}
            intent={toast.intent}
            announce={announceToast}
            key={toast.order}
            visible={isToastVisible(toast.toastId)}
            queued={queuedToastIds.has(toast.toastId)}
          >
            {toast.content as React.ReactNode}
          </ToastContainer>
        )),
        focusgroup: 'toolbar block itemcontrols',
        onKeyDown,
        popover: 'manual' as const,
        'data-toaster-position': toastPosition,
        role: 'list',
        ...rootProps,
      } as ExtractSlotProps<Slot<'div'>>,
      elementType: 'div',
    });
  };

  const bottomStart = usePositionSlot('bottom-start');
  const bottomEnd = usePositionSlot('bottom-end');
  const topStart = usePositionSlot('top-start');
  const topEnd = usePositionSlot('top-end');
  const top = usePositionSlot('top');
  const bottom = usePositionSlot('bottom');

  return {
    dir,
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
    bottomStart,
    bottomEnd,
    topStart,
    topEnd,
    top,
    bottom,
    announceRef,
    offset,
    announce: announceProp ?? announce,
    renderAriaLive: !announceProp,
  };
};
