import type * as React from 'react';
import type { ComponentState, Slot } from '@fluentui/react-utilities';
import type {
  DataGridRowBaseProps,
  DataGridRowBaseSlots,
  DataGridRowBaseState,
  TableColumnDefinition,
} from '@fluentui/react-table';
import type { DataGridContextValue } from '../DataGrid.types';
import type { DataGridSelectionCell } from '../DataGridSelectionCell';

/**
 * Renders the cell of a row for a column. It receives the context of the data grid, with its focus mode.
 */
export type CellRenderFunction<TItem = unknown> = (
  column: TableColumnDefinition<TItem>,
  dataGridContextValue: DataGridContextValue,
) => React.ReactNode;

export type DataGridRowSlots = DataGridRowBaseSlots & {
  /**
   * When selection is enabled on the DataGrid, all rows render the selection cell.
   */
  selectionCell?: Slot<typeof DataGridSelectionCell>;
};

export type DataGridRowProps<TItem = unknown> = Omit<DataGridRowBaseProps<TItem>, 'children' | 'selectionCell'> & {
  /**
   * Called for each column to render its cell.
   */
  children: CellRenderFunction<TItem>;
  /**
   * When selection is enabled on the DataGrid, all rows render the selection cell.
   */
  selectionCell?: Slot<typeof DataGridSelectionCell>;
};

export type DataGridRowState = Omit<DataGridRowBaseState, 'renderCell' | 'dataGridContextValue'> &
  Pick<ComponentState<DataGridRowSlots>, 'selectionCell'> & {
    renderCell: CellRenderFunction;
    dataGridContextValue: DataGridContextValue;
    components: { selectionCell: typeof DataGridSelectionCell };
    root: {
      /**
       * Data attribute set when the row is selected.
       */
      'data-selected'?: string;
      /**
       * Data attribute set when the row is inside the DataGrid header.
       */
      'data-header-row'?: string;
    };
  };
