/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */
import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import type { DataGridBodyState, DataGridBodySlots } from './DataGridBody.types';
import { TableRowIdContextProvider } from '../../contexts/rowIdContext';
import { DataGridRowPositionContextProvider } from '../../contexts/dataGridRowPositionContext';

/**
 * Render the final JSX of DataGridBody
 */
export const renderDataGridBody_unstable = (state: DataGridBodyState): JSXElement => {
  assertSlots<DataGridBodySlots>(state);

  return (
    <state.root>
      {state.rows.map((row, index) => (
        <DataGridRowPositionContextProvider key={row.rowId} value={index + 1}>
          <TableRowIdContextProvider value={row.rowId}>{state.renderRow(row)}</TableRowIdContextProvider>
        </DataGridRowPositionContextProvider>
      ))}
    </state.root>
  );
};
