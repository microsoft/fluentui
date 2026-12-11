'use client';

import * as React from 'react';

const dataGridRowPositionContext = React.createContext<number | undefined>(undefined);

/**
 * Returns the 1-based position of the current DataGrid body row in the rendered row order,
 * or `undefined` when no DataGrid body row provides it.
 */
export const useDataGridRowPositionContext = (): number | undefined => React.useContext(dataGridRowPositionContext);

/**
 * Provides the 1-based position of a DataGrid body row in the rendered row order.
 * Custom DataGrid bodies, such as virtualized ones, should provide it for every row.
 */
export const DataGridRowPositionContextProvider = dataGridRowPositionContext.Provider;
