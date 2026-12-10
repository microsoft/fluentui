'use client';

import * as React from 'react';

// Core types live here to avoid circular deps with Dialog.types.ts
export type DialogModalType = 'modal' | 'non-modal' | 'alert';

export type DialogOpenChangeData =
  | { type: 'escapeKeyDown'; open: boolean; event: React.KeyboardEvent<HTMLDialogElement> }
  | { type: 'backdropClick'; open: boolean; event: React.MouseEvent<HTMLDialogElement> }
  | { type: 'surfaceToggle'; open: boolean; event: Event }
  | { type: 'triggerClick'; open: boolean; event: React.MouseEvent };

export type DialogContextValue = {
  open: boolean;
  modalType: DialogModalType;
  dialogTitleId: string;
  isNestedDialog: boolean;
  inertTrapFocus: boolean;
  unmountOnClose: boolean;
  requestOpenChange: (data: DialogOpenChangeData) => void;
};

/**
 * The headless Dialog context value, with fields the headless parts share beyond `DialogContextValue`.
 * @internal
 */
export type DialogInternalContextValue = DialogContextValue & {
  /** The id `DialogSurface` points `aria-labelledby` at: a `DialogTitle`'s custom `id`, else `dialogTitleId`. */
  labelledById?: string;
  /** Registers the custom `id` of a mounted `DialogTitle`; returns its unregistration. */
  registerTitleId?: (id: string) => () => void;
};

/**
 * The headless Dialog state, with fields the headless context shares beyond `DialogState`.
 * @internal
 */
export type DialogInternalStateFields = Pick<DialogInternalContextValue, 'labelledById' | 'registerTitleId'>;

export type DialogSurfaceContextValue = boolean;

const defaultDialogContextValue: DialogContextValue = {
  open: false,
  modalType: 'modal',
  dialogTitleId: '',
  isNestedDialog: false,
  inertTrapFocus: false,
  unmountOnClose: true,
  requestOpenChange() {
    /* noop */
  },
};

export const DialogContext = React.createContext<DialogContextValue | undefined>(undefined);

export const DialogSurfaceContext = React.createContext<DialogSurfaceContextValue | undefined>(undefined);

export const useDialogContext = (): DialogContextValue => React.useContext(DialogContext) ?? defaultDialogContextValue;

/** @internal */
export const useDialogInternalContext = (): DialogInternalContextValue => useDialogContext();

export const useDialogSurfaceContext = (): DialogSurfaceContextValue => React.useContext(DialogSurfaceContext) ?? false;
