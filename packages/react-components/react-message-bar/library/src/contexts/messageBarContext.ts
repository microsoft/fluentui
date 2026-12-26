'use client';

import * as React from 'react';

export type MessageBarContextValue = {
  layout: 'multiline' | 'singleline' | 'auto';
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  actionsRef: React.MutableRefObject<HTMLDivElement | null>;
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  bodyRef: React.MutableRefObject<HTMLDivElement | null>;
  titleId: string;
  /**
   * MessageBarTitle calls this with its id when it mounts, so that `aria-labelledby` of MessageBar points at it.
   * Returns the function to call when the title unmounts.
   */
  registerTitle?: (id: string) => () => void;
};
const messageBarContext = React.createContext<MessageBarContextValue | undefined>(undefined);

export const messageBarContextDefaultValue: MessageBarContextValue = {
  titleId: '',
  layout: 'singleline',
  actionsRef: React.createRef(),
  bodyRef: React.createRef(),
};

export const MessageBarContextProvider = messageBarContext.Provider;
export const useMessageBarContext = (): MessageBarContextValue =>
  React.useContext(messageBarContext) ?? messageBarContextDefaultValue;
