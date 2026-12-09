import type * as React from 'react';
import type { EventData, EventHandler } from '@fluentui/react-utilities';
import type { TableBodyProps } from '../TableBody/TableBody.types';
import type { TableColumnDefinition, TableRowId } from '../../hooks/types';

export type TableSingleSelectionBodyOnSelectionChangeData = EventData<'click', React.SyntheticEvent> & {
  selectedItems: Set<TableRowId>;
};

/**
 * Props for a body that renders a complete, ordered set of single-selectable rows.
 *
 * This component owns each row and its selection cell so consumers do not need to
 * calculate radio set positions or render selection controls themselves.
 */
export type TableSingleSelectionBodyProps<TItem> = Omit<TableBodyProps, 'children'> & {
  /**
   * The complete ordered set of rows represented by this body.
   *
   * Filtering and sorting should be applied before passing items. Virtualized
   * subsets and remote totals are not supported.
   */
  items: TItem[];
  /**
   * Columns whose cell content is rendered for each item.
   */
  columns: TableColumnDefinition<TItem>[];
  /**
   * Returns a stable, unique identifier for each item.
   */
  getRowId: (item: TItem) => TableRowId;
  /**
   * Returns the accessible name for an item's selection radio.
   */
  getSelectionLabel: (item: TItem) => string;
  /**
   * Controlled selected row IDs.
   */
  selectedItems?: Iterable<TableRowId>;
  /**
   * Initial selected row IDs for uncontrolled selection.
   */
  defaultSelectedItems?: Iterable<TableRowId>;
  /**
   * Called when the selected row changes.
   */
  onSelectionChange?: EventHandler<TableSingleSelectionBodyOnSelectionChangeData>;
};
