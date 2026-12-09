'use client';

import type * as React from 'react';
import type { TableRowData, TableSelectionState } from '../../hooks/types';
import { useTableFeatures, useTableSelection } from '../../hooks';
import type { TableSingleSelectionBodyProps } from './TableSingleSelectionBody.types';

export type TableSingleSelectionBodyState<TItem> = {
  bodyProps: Omit<
    TableSingleSelectionBodyProps<TItem>,
    | 'items'
    | 'columns'
    | 'getRowId'
    | 'getSelectionLabel'
    | 'selectedItems'
    | 'defaultSelectedItems'
    | 'onSelectionChange'
  >;
  columns: TableSingleSelectionBodyProps<TItem>['columns'];
  getSelectionLabel: TableSingleSelectionBodyProps<TItem>['getSelectionLabel'];
  ref: React.Ref<HTMLDivElement>;
  rows: TableRowData<TItem>[];
  selection: TableSelectionState;
};

export const useTableSingleSelectionBody_unstable = <TItem>(
  props: TableSingleSelectionBodyProps<TItem>,
  ref: React.Ref<HTMLDivElement>,
): TableSingleSelectionBodyState<TItem> => {
  const {
    columns,
    items,
    getRowId,
    getSelectionLabel,
    selectedItems,
    defaultSelectedItems,
    onSelectionChange,
    ...bodyProps
  } = props;

  const tableState = useTableFeatures({ columns, items, getRowId }, [
    useTableSelection({
      selectionMode: 'single',
      selectedItems,
      defaultSelectedItems,
      onSelectionChange: (event, data) =>
        onSelectionChange?.(event, { type: 'click', event, selectedItems: data.selectedItems }),
    }),
  ]);

  return {
    bodyProps,
    columns,
    getSelectionLabel,
    ref,
    rows: tableState.getRows(),
    selection: tableState.selection,
  };
};
