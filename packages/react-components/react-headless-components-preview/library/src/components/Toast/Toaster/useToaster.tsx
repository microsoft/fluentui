'use client';

import * as React from 'react';
import { useToaster as useToasterState, useToastAnnounce } from '@fluentui/react-toast';
import type { ToastAnnounce, ToastPosition, useToaster as useToasterStateType } from '@fluentui/react-toast';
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
  const { toastsToRender, isToastVisible, playAllToasts, tryRestoreFocus, closeAllToasts } =
    useToasterState<HTMLDivElement>({
      toasterId,
      position,
      timeout,
      pauseOnWindowBlur,
      pauseOnHover,
      priority,
      shortcuts: toasterShortcuts,
      limit,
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

  const positionSlotOptions: PositionSlotOptions = {
    toastsToRender,
    isToastVisible,
    tryRestoreFocus,
    announce: announceProp ?? announce,
    onKeyDown,
    rootProps,
  };
  const bottomStart = usePositionSlot('bottom-start', positionSlotOptions);
  const bottomEnd = usePositionSlot('bottom-end', positionSlotOptions);
  const topStart = usePositionSlot('top-start', positionSlotOptions);
  const topEnd = usePositionSlot('top-end', positionSlotOptions);
  const top = usePositionSlot('top', positionSlotOptions);
  const bottom = usePositionSlot('bottom', positionSlotOptions);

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

type PositionSlotOptions = Pick<
  ReturnType<typeof useToasterStateType<HTMLDivElement>>,
  'toastsToRender' | 'isToastVisible' | 'tryRestoreFocus'
> & {
  announce: ToastAnnounce;
  onKeyDown: React.KeyboardEventHandler<HTMLDivElement>;
  rootProps: ExtractSlotProps<Slot<'div'>>;
};

/**
 * Creates the slot for one toaster position, rendered in the top layer while the position has toasts.
 */
const usePositionSlot = (
  toastPosition: ToastPosition,
  { toastsToRender, isToastVisible, tryRestoreFocus, announce, onKeyDown, rootProps }: PositionSlotOptions,
) => {
  const { announceToast, toasterRef } = useToastAnnounce(announce);
  const popoverRef = React.useRef<HTMLDivElement>(null);
  const positionHasToasts = toastsToRender.has(toastPosition);
  const {
    ref: rootRef,
    id,
    ...restRootProps
  } = rootProps as ExtractSlotProps<Slot<'div'>> & {
    ref?: React.Ref<HTMLDivElement>;
  };

  // Unmounted when the position has no toasts. Toasts restore focus themselves.
  useLayerOpenState(popoverRef, { open: positionHasToasts, mode: 'manual' });

  const ref = useMergedRefs(rootRef, toasterRef, popoverRef);

  return slot.optional<ExtractSlotProps<Slot<'div'>>>(positionHasToasts ? {} : null, {
    defaultProps: {
      ...restRootProps,
      // Every position renders at once, so each gets its own id.
      id: id ? `${id}-${toastPosition}` : undefined,
      ref,
      children: toastsToRender.get(toastPosition)?.map(toast => (
        <ToastContainer
          {...toast}
          tryRestoreFocus={tryRestoreFocus}
          intent={toast.intent}
          announce={announceToast}
          key={toast.toastId}
          visible={isToastVisible(toast.toastId)}
        >
          {toast.content as React.ReactNode}
        </ToastContainer>
      )),
      focusgroup: 'toolbar block itemcontrols',
      onKeyDown,
      popover: 'manual' as const,
      'data-toaster-position': toastPosition,
      role: 'list',
    } as ExtractSlotProps<Slot<'div'>>,
    elementType: 'div',
  });
};
