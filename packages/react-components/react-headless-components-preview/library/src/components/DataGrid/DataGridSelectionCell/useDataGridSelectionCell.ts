'use client';

import type * as React from 'react';
import {
  useDataGridContext_unstable,
  useDataGridSelectionCellBase_unstable,
  useIsInTableHeader,
} from '@fluentui/react-table';

import type { DataGridSelectionCellProps, DataGridSelectionCellState } from './DataGridSelectionCell.types';
import { toDataAttributeValue } from '../../../utils';

/**
 * Returns the state for a DataGridSelectionCell component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderDataGridSelectionCell`.
 *
 * The selection indicator is a native input. Give it an accessible name with `checkboxIndicator` or `radioIndicator`.
 * In the header, the cell toggles all rows in the multiselect mode only.
 */
export const useDataGridSelectionCell = (
  props: DataGridSelectionCellProps,
  ref: React.Ref<HTMLElement>,
): DataGridSelectionCellState => {
  const state: DataGridSelectionCellState = useDataGridSelectionCellBase_unstable(props, ref);
  const rowFocusMode = useDataGridContext_unstable(ctx => ctx.focusMode === 'row_unstable');
  const multiselect = useDataGridContext_unstable(ctx => ctx.selection.selectionMode === 'multiselect');
  const isHeader = useIsInTableHeader();

  if (isHeader && !multiselect) {
    // Rows can only be toggled all at once in the multiselect mode, the header cell is an inert placeholder otherwise
    // eslint-disable-next-line react-hooks/immutability
    state.root.onClick = props.onClick;
  }

  // eslint-disable-next-line react-hooks/immutability
  state.root['data-checked'] = state.checked === 'mixed' ? 'mixed' : toDataAttributeValue(state.checked === true);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-selection-type'] = state.type;
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-invisible'] = toDataAttributeValue(state.hidden);
  if (rowFocusMode) {
    // eslint-disable-next-line react-hooks/immutability
    state.root.focusgroup = 'none';
  }

  return state;
};
