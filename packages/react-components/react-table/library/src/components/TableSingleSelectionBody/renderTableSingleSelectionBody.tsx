'use client';

import * as React from 'react';
import type { JSXElement } from '@fluentui/react-utilities';
import { useEventCallback } from '@fluentui/react-utilities';
import { TableBody } from '../TableBody/TableBody';
import { TableCell } from '../TableCell/TableCell';
import { TableRow } from '../TableRow/TableRow';
import { TableSelectionCell } from '../TableSelectionCell/TableSelectionCell';
import type { TableColumnDefinition, TableRowData, TableSelectionState } from '../../hooks/types';
import type { TableSingleSelectionBodyState } from './useTableSingleSelectionBody';

export const renderTableSingleSelectionBody_unstable = <TItem,>(
  state: TableSingleSelectionBodyState<TItem>,
): JSXElement => {
  return (
    <TableBody {...state.bodyProps} ref={state.ref}>
      {state.rows.map((row, index) => (
        <TableSingleSelectionBodyRow
          key={row.rowId}
          row={row}
          index={index}
          setSize={state.rows.length}
          columns={state.columns}
          selection={state.selection}
          getSelectionLabel={state.getSelectionLabel}
        />
      ))}
    </TableBody>
  );
};

type TableSingleSelectionBodyRowProps<TItem> = {
  row: TableRowData<TItem>;
  index: number;
  setSize: number;
  columns: TableColumnDefinition<TItem>[];
  selection: TableSelectionState;
  getSelectionLabel: (item: TItem) => string;
};

const TableSingleSelectionBodyRow = <TItem,>({
  row,
  index,
  setSize,
  columns,
  selection,
  getSelectionLabel,
}: TableSingleSelectionBodyRowProps<TItem>): JSXElement => {
  const selected = selection.isRowSelected(row.rowId);
  const onClick = useEventCallback((event: React.MouseEvent<HTMLTableRowElement>) => {
    if (!event.defaultPrevented) {
      selection.toggleRow(event, row.rowId);
    }
  });

  return (
    <TableRow aria-selected={selected} appearance={selected ? 'brand' : 'none'} onClick={onClick}>
      <TableSelectionCell
        checked={selected}
        type="radio"
        radioIndicator={{
          'aria-label': getSelectionLabel(row.item),
          'aria-posinset': index + 1,
          'aria-setsize': setSize,
        }}
      />
      {columns.map(column => (
        <TableCell key={column.columnId}>{column.renderCell(row.item)}</TableCell>
      ))}
    </TableRow>
  );
};
