'use client';

import * as React from 'react';

export type TableRadioSetMetadata = {
  position: number;
  setSize: number;
};

const tableRadioSetContext = React.createContext<TableRadioSetMetadata | undefined>(undefined);

export const TableRadioSetContextProvider = tableRadioSetContext.Provider;
export const useTableRadioSetMetadata = (): TableRadioSetMetadata | undefined => React.useContext(tableRadioSetContext);
