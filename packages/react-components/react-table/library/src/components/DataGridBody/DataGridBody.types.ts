import type * as React from 'react';
import type { TableRowData } from '../../hooks';
import type { TableBodySlots, TableBodyProps, TableBodyState } from '../TableBody/TableBody.types';

export type DataGridBodySlots = TableBodySlots;

export type RowRenderFunction<TItem = unknown> = (row: TableRowData<TItem>, ...rest: unknown[]) => React.ReactNode;

/**
 * DataGridBody Props
 */
export type DataGridBodyProps<TItem = unknown> = Omit<TableBodyProps, 'children'> & {
  /**
   * Render function for rows. Receives the row and its zero-based index in the rendered (sorted) row order,
   * for example to set `aria-posinset={index + 1}` on a single-selection radio.
   */
  children: (row: TableRowData<TItem>, index: number) => React.ReactNode;
};

/**
 * State used in rendering DataGridBody
 */
export type DataGridBodyState = TableBodyState & {
  rows: TableRowData<unknown>[];

  renderRow: RowRenderFunction;
};
