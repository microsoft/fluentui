'use client';

import type * as React from 'react';
import { useEventCallback } from '@fluentui/react-utilities';
import { useDataGridContext_unstable } from '../../contexts/dataGridContext';
import { useTableRowIdContext } from '../../contexts/rowIdContext';
import { useIsInTableHeader } from '../../contexts/tableHeaderContext';
import { useDataGridRowPositionContext } from '../../contexts/dataGridRowPositionContext';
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
  const { props: selectionCellProps, position, setSize } = useDataGridSelectionCellProps(props);
  const state = useTableSelectionCell_unstable({ subtle, ...selectionCellProps }, ref);

  return applyRadioPosition(state, position, setSize);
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
  const { props: selectionCellProps, position, setSize } = useDataGridSelectionCellProps(props);
  const state = useTableSelectionCellBase_unstable(selectionCellProps, ref);

  return applyRadioPosition(state, position, setSize);
};

/**
 * Props of the underlying table selection cell, shared by the styled and the base DataGridSelectionCell hooks.
 */
function useDataGridSelectionCellProps<TProps extends DataGridSelectionCellBaseProps | DataGridSelectionCellProps>(
  props: TProps,
) {
  const isHeader = useIsInTableHeader();
  const rowId = useTableRowIdContext();
  const position = useDataGridRowPositionContext();
  const type = useDataGridContext_unstable(ctx =>
    ctx.selection.selectionMode === 'multiselect' ? ('checkbox' as const) : ('radio' as const),
  );
  const setSize = useDataGridContext_unstable(ctx => ctx.items.length);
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
    position,
    setSize,
  };
}

const applyRadioPosition = <TState extends DataGridSelectionCellBaseState | DataGridSelectionCellState>(
  state: TState,
  position: number | undefined,
  setSize: number,
): TState => {
  if (state.type !== 'radio' || !state.radioIndicator || position === undefined) {
    return state;
  }

  const radioIndicator = state.radioIndicator;
  const posInSet = radioIndicator['aria-posinset'] ?? position;
  const size = radioIndicator['aria-setsize'] ?? setSize;

  // Consumer values always win, but an inferred value is only added when the pair stays valid.
  // An aria-setsize of -1 means the total is unknown.
  if (size === -1 || posInSet <= size) {
    radioIndicator['aria-posinset'] = posInSet;
    radioIndicator['aria-setsize'] = size;
  }

  return state;
};
