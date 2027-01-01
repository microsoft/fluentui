'use client';

import * as React from 'react';
import { useControllableState, useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import type {
  TableColumnId,
  TableRowData,
  SortState,
  TableSortState,
  TableFeaturesState,
  UseTableSortOptions,
} from './types';

const noop = (): void => undefined;

export const defaultTableSortState: TableSortState<unknown> = {
  getSortDirection: () => 'ascending',
  setColumnSort: noop,
  sort: <TRowState extends TableRowData<unknown>>(rows: TRowState[]) => [...rows],
  sortColumn: undefined,
  sortDirection: 'ascending',
  toggleColumnSort: noop,
};

export function useTableSort<TItem>(options: UseTableSortOptions) {
  // False positive, these plugin hooks are intended to be run on every render
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return (tableState: TableFeaturesState<TItem>): TableFeaturesState<TItem> => useTableSortState(tableState, options);
}

export function useTableSortState<TItem>(
  tableState: TableFeaturesState<TItem>,
  options: UseTableSortOptions,
): TableFeaturesState<TItem> {
  const { columns } = tableState;
  const { sortState, defaultSortState, onSortChange: onSortChangeProp = noop } = options;

  const [sorted, setSorted] = useControllableState<SortState>({
    initialState: {
      sortDirection: 'ascending' as const,
      sortColumn: undefined,
    },
    defaultState: defaultSortState,
    state: sortState,
  });

  const { sortColumn, sortDirection } = sorted;

  const onSortChange = useEventCallback(onSortChangeProp);

  // The sort state of the latest toggleColumnSort or setColumnSort call, until the next render.
  const latestSortedRef = React.useRef(sorted);
  useIsomorphicLayoutEffect(() => {
    latestSortedRef.current = sorted;
  }, [sorted]);

  const toggleColumnSort = useEventCallback((e: React.SyntheticEvent, columnId: TableColumnId | undefined) => {
    // Without a sortState prop, toggle from the state of the latest call, so that two calls before a render chain as
    // state updaters do.
    const current = sortState ?? latestSortedRef.current;
    const newState: SortState = {
      sortColumn: columnId,
      sortDirection:
        current.sortColumn === columnId && current.sortDirection === 'ascending' ? 'descending' : 'ascending',
    };

    latestSortedRef.current = newState;
    // Call onSortChange outside of the state updater, as setColumnSort does. React can run an updater while it
    // renders, and runs it twice in StrictMode.
    onSortChange?.(e, newState);
    setSorted(newState);
  });

  const setColumnSort: TableSortState<TItem>['setColumnSort'] = (e, nextSortColumn, nextSortDirection) => {
    const newState = { sortColumn: nextSortColumn, sortDirection: nextSortDirection };
    latestSortedRef.current = newState;
    onSortChange?.(e, newState);
    setSorted(newState);
  };

  const sort = React.useCallback(
    <TRowState extends TableRowData<TItem>>(rows: TRowState[]) => {
      // Look up the column once, not on every comparison.
      const sortColumnDef = columns.find(column => column.columnId === sortColumn);
      const mod = sortDirection === 'ascending' ? 1 : -1;

      return rows.slice().sort((a, b) => {
        if (!sortColumnDef?.compare) {
          return 0;
        }

        return sortColumnDef.compare(a.item, b.item) * mod;
      });
    },
    [columns, sortColumn, sortDirection],
  );

  const getSortDirection: TableSortState<TItem>['getSortDirection'] = (columnId: TableColumnId) => {
    return sortColumn === columnId ? sortDirection : undefined;
  };

  return {
    ...tableState,
    sort: {
      sort,
      sortColumn,
      sortDirection,
      setColumnSort,
      toggleColumnSort,
      getSortDirection,
    },
  };
}
