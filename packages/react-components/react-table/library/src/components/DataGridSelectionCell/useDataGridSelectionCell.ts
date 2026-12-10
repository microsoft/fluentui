'use client';

import type * as React from 'react';
import { useEventCallback } from '@fluentui/react-utilities';
import { useDataGridContext_unstable } from '../../contexts/dataGridContext';
import { useTableRowIdContext } from '../../contexts/rowIdContext';
import { useIsInTableHeader } from '../../contexts/tableHeaderContext';
import { useTableContext } from '../../contexts/tableContext';
import type { TableRowId } from '../../hooks';
import type { DataGridContextValue } from '../DataGrid/DataGrid.types';
import {
  useTableSelectionCell_unstable,
  useTableSelectionCellBase_unstable,
} from '../TableSelectionCell/useTableSelectionCell';
import type {
  DataGridSelectionCellBaseProps,
  DataGridSelectionCellBaseState,
  DataGridSelectionCellProps,
  DataGridSelectionCellState,
} from './DataGridSelectionCell.types';

/**
 * Create the state required to render DataGridSelectionCell.
 *
 * The returned state can be modified with hooks such as useDataGridSelectionCellStyles_unstable,
 * before being passed to renderDataGridSelectionCell_unstable.
 *
 * @param props - props from this instance of DataGridSelectionCell
 * @param ref - reference to root HTMLElement of DataGridSelectionCell
 */
export const useDataGridSelectionCell_unstable = (
  props: DataGridSelectionCellProps,
  ref: React.Ref<HTMLElement>,
): DataGridSelectionCellState => {
  const subtle = useDataGridContext_unstable(ctx => ctx.subtleSelection);
  const { props: selectionCellProps, rowIndex, rowCount } = useDataGridSelectionCellProps(props);
  const state = useTableSelectionCell_unstable({ subtle, ...selectionCellProps }, ref);

  return applyRadioPosition(state, rowIndex, rowCount);
};

/**
 * Base state hook for DataGridSelectionCell, free of Tabster and of the Fluent `Checkbox` and `Radio`.
 *
 * @param props - props from this instance of DataGridSelectionCell
 * @param ref - reference to root HTMLElement of DataGridSelectionCell
 */
export const useDataGridSelectionCellBase_unstable = (
  props: DataGridSelectionCellBaseProps,
  ref: React.Ref<HTMLElement>,
): DataGridSelectionCellBaseState => {
  const { props: selectionCellProps, rowIndex, rowCount } = useDataGridSelectionCellProps(props);
  const state = useTableSelectionCellBase_unstable(selectionCellProps, ref);

  return applyRadioPosition(state, rowIndex, rowCount);
};

/**
 * Props of the underlying table selection cell, shared by the styled and the base DataGridSelectionCell hooks.
 */
function useDataGridSelectionCellProps<TProps extends DataGridSelectionCellBaseProps | DataGridSelectionCellProps>(
  props: TProps,
) {
  const isHeader = useIsInTableHeader();
  const rowId = useTableRowIdContext();
  const { sortable } = useTableContext();
  const type = useDataGridContext_unstable(ctx =>
    ctx.selection.selectionMode === 'multiselect' ? ('checkbox' as const) : ('radio' as const),
  );
  const rowIndex = useDataGridContext_unstable(ctx => {
    if (isHeader || (props.type ?? type) !== 'radio') {
      return -1;
    }

    return getRowPositions(ctx, !!sortable).get(rowId) ?? -1;
  });
  const rowCount = useDataGridContext_unstable(ctx => ctx.items.length);
  const checked = useDataGridContext_unstable(ctx => {
    if (isHeader && ctx.selection.selectionMode === 'multiselect') {
      return ctx.selection.allRowsSelected ? true : ctx.selection.someRowsSelected ? 'mixed' : false;
    }

    return ctx.selection.isRowSelected(rowId);
  });

  const toggleAllRows = useDataGridContext_unstable(ctx => ctx.selection.toggleAllRows);

  const onClick = useEventCallback((e: React.MouseEvent<HTMLTableCellElement>) => {
    if (isHeader) {
      toggleAllRows(e);
    }

    props.onClick?.(e);
  });

  return {
    props: {
      as: 'div' as const,
      role: 'gridcell',
      checked,
      type,
      invisible: isHeader && type === 'radio',
      'aria-selected': checked === 'mixed' ? undefined : checked,
      radioIndicator: isHeader ? null : undefined,
      ...props,
      onClick,
    },
    rowIndex,
    rowCount,
  };
}

type SortRows = DataGridContextValue['sort']['sort'];
type RowPositions = { sort: SortRows | undefined; positions: Map<TableRowId, number> };

// getRows and sort are stable until their inputs change, unlike the DataGrid context object.
const rowPositionsCache = new WeakMap<DataGridContextValue['getRows'], RowPositions>();

function getRowPositions(ctx: DataGridContextValue, sortable: boolean): Map<TableRowId, number> {
  const sort = sortable ? ctx.sort.sort : undefined;
  const cached = rowPositionsCache.get(ctx.getRows);
  if (cached && cached.sort === sort) {
    return cached.positions;
  }

  const rows = ctx.getRows();
  const positions = new Map<TableRowId, number>();
  (sort ? sort(rows) : rows).forEach((row, index) => {
    if (!positions.has(row.rowId)) {
      positions.set(row.rowId, index);
    }
  });
  rowPositionsCache.set(ctx.getRows, { sort, positions });

  return positions;
}

const applyRadioPosition = <TState extends DataGridSelectionCellBaseState | DataGridSelectionCellState>(
  state: TState,
  rowIndex: number,
  rowCount: number,
): TState => {
  if (state.type === 'radio' && state.radioIndicator && rowIndex >= 0) {
    state.radioIndicator['aria-posinset'] ??= rowIndex + 1;
    state.radioIndicator['aria-setsize'] ??= rowCount;
  }

  return state;
};
