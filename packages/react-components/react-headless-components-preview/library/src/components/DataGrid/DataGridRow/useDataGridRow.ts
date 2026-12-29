'use client';

import type * as React from 'react';
import { slot } from '@fluentui/react-utilities';
import { useDataGridContext_unstable, useDataGridRowBase_unstable } from '@fluentui/react-table';
import type { CellRenderBaseFunction } from '@fluentui/react-table';

import type { DataGridContextValue } from '../DataGrid.types';
import type { DataGridRowProps, DataGridRowState } from './DataGridRow.types';
import { DataGridSelectionCell } from '../DataGridSelectionCell';
import { toDataAttributeValue } from '../../../utils';

/**
 * Returns the state for a DataGridRow component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderDataGridRow`.
 *
 * When row selection is enabled on the DataGrid, the row renders a `DataGridSelectionCell` before its cells.
 */
export const useDataGridRow = (props: DataGridRowProps, ref: React.Ref<HTMLElement>): DataGridRowState => {
  const { selectionCell, children, ...baseProps } = props;
  // The base hook types the context with the focus modes of the styled grid, but the headless DataGrid only provides
  // its own focus modes, which the render function and the state are typed with
  const baseState = useDataGridRowBase_unstable({ ...baseProps, children: children as CellRenderBaseFunction }, ref);
  // The render function of a header row may forward the column sizing props to its header cells, so the header row
  // re-renders when they change, for example while a column is resized. Body rows do not subscribe.
  useDataGridContext_unstable(ctx =>
    baseState.isHeaderRow ? ctx.columnSizing_unstable.getTableHeaderCellProps : null,
  );

  const state: DataGridRowState = {
    ...baseState,
    dataGridContextValue: baseState.dataGridContextValue as DataGridContextValue,
    components: {
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      ...baseState.components,
      selectionCell: DataGridSelectionCell,
    },
    selectionCell: slot.optional(selectionCell, {
      renderByDefault: baseState.selectable,
      elementType: DataGridSelectionCell,
    }),
  };

  state.root['data-selected'] = toDataAttributeValue(state.selectable && state.selected && !state.isHeaderRow);
  state.root['data-header-row'] = toDataAttributeValue(state.isHeaderRow);

  return state;
};
