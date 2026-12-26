'use client';

import * as React from 'react';
import type { MessageBarContextValues, MessageBarState } from './MessageBar.types';

export function useMessageBarContextValue_unstable(state: MessageBarState): MessageBarContextValues {
  const { layout, actionsRef, bodyRef, titleId, registerTitle } = state;

  const messageBarContext = React.useMemo(
    () => ({
      layout,
      actionsRef,
      bodyRef,
      titleId,
      registerTitle,
    }),
    [layout, actionsRef, bodyRef, titleId, registerTitle],
  );

  return {
    messageBar: messageBarContext,
  };
}
