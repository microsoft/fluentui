'use client';

import * as React from 'react';
import type { DialogInternalContextValue, DialogInternalStateFields, DialogSurfaceContextValue } from './dialogContext';
import type { DialogContextValues, DialogState } from './Dialog.types';

export const useDialogContextValues = (state: DialogState): DialogContextValues => {
  const {
    open,
    modalType,
    dialogTitleId,
    labelledById,
    registerTitleId,
    isNestedDialog,
    inertTrapFocus,
    unmountOnClose,
    requestOpenChange,
  } = state as DialogState & DialogInternalStateFields;

  const dialog: DialogInternalContextValue = React.useMemo(
    () => ({
      open,
      modalType,
      dialogTitleId,
      labelledById,
      registerTitleId,
      isNestedDialog,
      inertTrapFocus,
      unmountOnClose,
      requestOpenChange,
    }),
    [
      open,
      modalType,
      dialogTitleId,
      labelledById,
      registerTitleId,
      isNestedDialog,
      inertTrapFocus,
      unmountOnClose,
      requestOpenChange,
    ],
  );

  const dialogSurface: DialogSurfaceContextValue = false;

  return { dialog, dialogSurface };
};
