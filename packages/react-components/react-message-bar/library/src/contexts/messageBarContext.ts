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
   * Called by MessageBarTitle when it mounts, so that MessageBar sets `aria-labelledby` only while a title is rendered.
   * Returns the function to call when the title unmounts.
   */
  registerTitle?: () => () => void;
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
