import * as React from 'react';
import type { JSXElement } from '@fluentui/react-utilities';
import type { DataGridBaseState, DataGridContextValues } from './DataGrid.types';
import { renderTable_unstable } from '../Table/renderTable';
import { DataGridContextProvider } from '../../contexts/dataGridContext';
import { DataGridRowPositionContextProvider } from '../../contexts/dataGridRowPositionContext';

/**
 * Render the final JSX of DataGrid
 */

export const renderDataGrid_unstable = (state: DataGridBaseState, contextValues: DataGridContextValues): JSXElement => {
  return (
    <DataGridContextProvider value={contextValues.dataGrid}>
      {/* A nested DataGrid must not inherit the position of the outer row that contains it */}
      <DataGridRowPositionContextProvider value={undefined}>
        {renderTable_unstable(state, contextValues)}
      </DataGridRowPositionContextProvider>
    </DataGridContextProvider>
  );
};
