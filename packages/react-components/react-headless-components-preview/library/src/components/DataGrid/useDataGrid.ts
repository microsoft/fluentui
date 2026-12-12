'use client';

import * as React from 'react';
import {
  useDataGridBase_unstable,
  useDataGridContext_unstable,
  useDataGridContextValues_unstable,
} from '@fluentui/react-table';
import { isHTMLElement } from '@fluentui/react-utilities';

import type { DataGridContextValue, DataGridContextValues, DataGridProps, DataGridState } from './DataGrid.types';
import {
  getKeyboardEventOrigin,
  handleGridNavigationKeyDown,
  moveToRowEdgeFromControl,
  stopAtRowEdge,
} from './dataGridKeyboardNavigation';
import { toDataAttributeValue } from '../../utils';

type GetTableHeaderCellProps = DataGridState['tableState']['columnSizing_unstable']['getTableHeaderCellProps'];

/**
 * Adds `focusgroup="none"` to the generated resize handle, so that the arrow keys resize the column in the keyboard
 * resizing mode instead of moving focus, also with the focusgroup polyfill. The props of the handle, including its ref,
 * handlers and width, are kept.
 */
const optOutResizeHandleFromFocusgroup =
  (getTableHeaderCellProps: GetTableHeaderCellProps): GetTableHeaderCellProps =>
  columnId => {
    const headerCellProps = getTableHeaderCellProps(columnId);
    const { aside } = headerCellProps;
    return React.isValidElement(aside)
      ? {
          ...headerCellProps,
          aside: React.cloneElement(aside as React.ReactElement<{ focusgroup?: string }>, { focusgroup: 'none' }),
        }
      : headerCellProps;
  };

/**
 * Returns the state for a DataGrid component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderDataGrid`.
 *
 * Arrow key navigation uses the `focusgroup` attribute. Browsers without native support need a polyfill.
 * The keys that `focusgroup` does not cover (up and down in the `cell` focus mode, `Home`, `End`, `Ctrl+Home`
 * and `Ctrl+End`) are handled with plain DOM queries. Horizontal navigation stops at row edges, and
 * `Home` and `End` on the built-in sort button, the selection indicator and action buttons stay within the row as well.
 */
export const useDataGrid = (props: DataGridProps, ref: React.Ref<HTMLElement>): DataGridState => {
  const baseState = useDataGridBase_unstable(props, ref) as DataGridState;
  const getBaseHeaderCellProps = baseState.tableState.columnSizing_unstable.getTableHeaderCellProps;
  const getTableHeaderCellProps = React.useMemo(
    () => optOutResizeHandleFromFocusgroup(getBaseHeaderCellProps),
    [getBaseHeaderCellProps],
  );
  // The column sizing plugin is copied, so the base state is not mutated. The context of the grid publishes the copy.
  const state: DataGridState = {
    ...baseState,
    tableState: {
      ...baseState.tableState,
      // eslint-disable-next-line @typescript-eslint/naming-convention
      columnSizing_unstable: { ...baseState.tableState.columnSizing_unstable, getTableHeaderCellProps },
    },
  };

  if (state.focusMode === 'none') {
    // The base hook adds navigation even in this mode, so retain only the consumer's handlers.
    state.root.onKeyDown = props.onKeyDown;
    state.root.onKeyDownCapture = props.onKeyDownCapture;
  } else {
    // The navigation of the base hook is replaced, so it does not run in addition to the navigation below. Its handlers
    // only call the consumer's handlers and its navigation. Only the consumer's handlers run for editable targets,
    // including inherited and plaintext-only editing, in both phases.
    const cellNavigation = state.focusMode === 'cell';
    state.root.onKeyDown = (event: React.KeyboardEvent<HTMLTableElement>) => {
      props.onKeyDown?.(event);
      const origin = getKeyboardEventOrigin(event);
      if (!(isHTMLElement(origin) && origin.isContentEditable)) {
        handleGridNavigationKeyDown(event, { cellNavigation, phase: 'bubble' });
      }
    };
    state.root.onKeyDownCapture = (event: React.KeyboardEvent<HTMLTableElement>) => {
      props.onKeyDownCapture?.(event);
      const origin = getKeyboardEventOrigin(event);
      if (isHTMLElement(origin) && origin.isContentEditable) {
        return;
      }

      handleGridNavigationKeyDown(event, { cellNavigation, phase: 'capture' });
      if (cellNavigation) {
        moveToRowEdgeFromControl(event);
        stopAtRowEdge(event);
      }
    };
  }

  state.root.focusgroup =
    state.focusMode === 'cell' ? 'toolbar inline' : state.focusMode === 'row_unstable' ? 'toolbar block' : undefined;
  state.root['data-sortable'] = toDataAttributeValue(state.sortable);
  state.root['data-focus-mode'] = state.focusMode;
  state.root['data-selection-mode'] = state.selectableRows ? state.tableState.selection.selectionMode : undefined;

  return state;
};

/**
 * Returns the context of the data grid, which exposes its items, columns, sort and selection state.
 */
export const useDataGridContext = useDataGridContext_unstable as <T>(selector: (ctx: DataGridContextValue) => T) => T;

/**
 * Maps the state of the data grid to the values that are passed through context to its children.
 */
export const useDataGridContextValues = useDataGridContextValues_unstable as (
  state: DataGridState,
) => DataGridContextValues;
