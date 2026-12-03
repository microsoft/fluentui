'use client';

import type * as React from 'react';
import {
  useDataGridBase_unstable,
  useDataGridContext_unstable,
  useDataGridContextValues_unstable,
} from '@fluentui/react-table';
import { isHTMLElement } from '@fluentui/react-utilities';

import type { DataGridContextValue, DataGridContextValues, DataGridProps, DataGridState } from './DataGrid.types';
import { toDataAttributeValue } from '../../utils';

/**
 * Returns the state for a DataGrid component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderDataGrid`.
 *
 * Arrow key navigation uses the `focusgroup` attribute. Browsers without native support need a polyfill.
 * The keys that `focusgroup` does not cover (up and down in the `cell` focus mode, `Home`, `End`, `Ctrl+Home`
 * and `Ctrl+End`) are handled by the base hook with plain DOM queries. Horizontal navigation stops at row edges, and
 * `Home` and `End` on the built-in sort button, the selection indicator and action buttons stay within the row as well.
 */
export const useDataGrid = (props: DataGridProps, ref: React.Ref<HTMLElement>): DataGridState => {
  const state: DataGridState = useDataGridBase_unstable(props, ref) as DataGridState;

  if (state.focusMode === 'none') {
    // The base hook adds navigation even in this mode, so retain only the consumer's handlers.
    // eslint-disable-next-line react-hooks/immutability
    state.root.onKeyDown = props.onKeyDown;
    // eslint-disable-next-line react-hooks/immutability
    state.root.onKeyDownCapture = props.onKeyDownCapture;
  } else {
    const onKeyDown = state.root.onKeyDown;
    const onKeyDownCapture = state.root.onKeyDownCapture;
    // The base hook only leaves the keys to explicit editing hosts, not to inherited or plaintext-only editing,
    // so only the consumer's handlers run for editable targets in both phases
    // eslint-disable-next-line react-hooks/immutability
    state.root.onKeyDown = (event: React.KeyboardEvent<HTMLTableElement>) => {
      if (isHTMLElement(event.target) && event.target.isContentEditable) {
        props.onKeyDown?.(event);
      } else {
        onKeyDown?.(event);
      }
    };
    // eslint-disable-next-line react-hooks/immutability
    state.root.onKeyDownCapture = (event: React.KeyboardEvent<HTMLTableElement>) => {
      if (isHTMLElement(event.target) && event.target.isContentEditable) {
        props.onKeyDownCapture?.(event);
        return;
      }

      onKeyDownCapture?.(event);
      if (state.focusMode === 'cell') {
        moveToRowEdgeFromControl(event);
        stopAtRowEdge(event);
      }
    };
  }

  // eslint-disable-next-line react-hooks/immutability
  state.root.focusgroup =
    state.focusMode === 'cell' ? 'toolbar inline' : state.focusMode === 'row_unstable' ? 'toolbar block' : undefined;
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-sortable'] = toDataAttributeValue(state.sortable);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-focus-mode'] = state.focusMode;
  // eslint-disable-next-line react-hooks/immutability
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

const GRID_SELECTOR = '[role="grid"], [role="treegrid"]';
const ROW_SELECTOR = '[role="row"]';
const CELL_SELECTOR = '[role="gridcell"], [role="columnheader"], [role="rowheader"]';
// The controls from which `Home` and `End` move to the edges of the row: the sort button of a sortable header cell,
// which is always its first child and has no role when it is a native button, the indicator of a selection cell, and
// action buttons, which have no use for these keys. Other widgets, such as sliders, keep them, including native buttons
// whose role is overridden, such as the trigger of a dropdown or a tab.
const ROW_EDGE_CONTROL_SELECTOR = [
  '[role="columnheader"][data-sortable] > :first-child',
  '[data-selection-type] > input[type="checkbox"]',
  '[data-selection-type] > input[type="radio"]',
  'button:not([role])',
  'input[type="button"]:not([role])',
  'input[type="submit"]:not([role])',
  'input[type="reset"]:not([role])',
  '[role="button"]',
].join(',');
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'summary',
  // Editing hosts, whose `contenteditable` values are case-insensitive, are checked with `isContentEditable`
  '[contenteditable]',
  '[tabindex]',
].join(',');
const TEXT_ENTRY_SELECTOR = [
  'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"])',
  'textarea',
  'select',
  '[contenteditable=""]',
  '[contenteditable="true"]',
].join(',');

const isFocusable = (element: HTMLElement): boolean => {
  if (
    // Controls in a disabled fieldset are disabled without the attribute
    element.hasAttribute('disabled') ||
    element.matches(':disabled') ||
    element.closest('[hidden], [inert]') ||
    (isHTMLElement(element, { constructorName: 'HTMLInputElement' }) && element.type === 'hidden')
  ) {
    return false;
  }

  if (typeof element.checkVisibility === 'function') {
    return element.checkVisibility({ visibilityProperty: true });
  }

  const view = element.ownerDocument.defaultView;
  if (!view) {
    return false;
  }

  for (let current: HTMLElement | null = element; current; current = current.parentElement) {
    if (view.getComputedStyle(current).display === 'none') {
      return false;
    }
  }

  return view.getComputedStyle(element).visibility !== 'hidden';
};

const isEditable = (element: HTMLElement): boolean => element.isContentEditable || element.matches(TEXT_ENTRY_SELECTOR);

/**
 * Whether the focusgroup of the grid owns the element, so it navigates from it: the closest focusgroup ancestor of the
 * element is the grid. The owner of a nested focusgroup belongs to the grid unless it opts out with `none`, but its
 * descendants belong to the nested focusgroup.
 */
const isOwnedByGrid = (element: HTMLElement, grid: HTMLElement): boolean =>
  element.parentElement?.closest('[focusgroup]') === grid &&
  !/(^|\s)none(\s|$)/.test(element.getAttribute('focusgroup') ?? '');

/**
 * Whether the element is an item of the focusgroup of the grid, that is, an element it owns in the sequential focus
 * order. Editing hosts are in the sequential focus order without a `tabindex` even though their `tabIndex` is `-1`.
 * The polyfill marks its items with `data-fg-item` and removes all of them except the current one from the sequential
 * focus order, so unmarked elements with a negative `tabindex` are excluded by the author.
 */
const isFocusgroupItem = (element: HTMLElement, grid: HTMLElement): boolean =>
  isOwnedByGrid(element, grid) &&
  isFocusable(element) &&
  (element.hasAttribute('data-fg-item') ||
    element.tabIndex >= 0 ||
    (!element.hasAttribute('tabindex') && element.isContentEditable && !element.parentElement?.isContentEditable));

const stopAtRowEdge = (event: React.KeyboardEvent<HTMLElement>): void => {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')
  ) {
    return;
  }

  const target = event.target;
  const grid = event.currentTarget;
  if (!isHTMLElement(target) || isEditable(target) || !isOwnedByGrid(target, grid)) {
    return;
  }

  const row = target.closest<HTMLElement>(ROW_SELECTOR);
  if (!row || row.closest(GRID_SELECTOR) !== grid) {
    return;
  }

  // Like the focusgroup, resolve the direction from the focused element, so an RTL item in an LTR grid uses RTL keys
  const isRtl = target.ownerDocument.defaultView?.getComputedStyle(target).direction === 'rtl';
  const forward = (event.key === 'ArrowRight') !== isRtl;
  // Like the focusgroup, move from the focused element even if it is not an item, in the order of the tree
  const position = forward ? target.DOCUMENT_POSITION_FOLLOWING : target.DOCUMENT_POSITION_PRECEDING;
  const hasNextItem = [row, ...Array.from(row.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))].some(
    element =>
      element !== target &&
      // eslint-disable-next-line no-bitwise
      !!(target.compareDocumentPosition(element) & position) &&
      isFocusgroupItem(element, grid),
  );
  if (!hasNextItem) {
    event.preventDefault();
  }
};

/**
 * `Home` and `End` on the built-in sort button, the selection indicator or an action button in a cell move to the first
 * and last cell of the row, before the focusgroup moves to the first or last item of the whole grid. The base hook only
 * handles these keys when the cell itself has focus. Other widgets, editable elements, the items of nested focusgroups,
 * elements that opt out with `focusgroup="none"` and events that a capture handler already handled keep the keys.
 */
const moveToRowEdgeFromControl = (event: React.KeyboardEvent<HTMLElement>): void => {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (event.key !== 'Home' && event.key !== 'End')
  ) {
    return;
  }

  const target = event.target;
  const grid = event.currentTarget;
  if (
    !isHTMLElement(target) ||
    !target.matches(ROW_EDGE_CONTROL_SELECTOR) ||
    isEditable(target) ||
    !isOwnedByGrid(target, grid)
  ) {
    return;
  }

  const row = target.closest<HTMLElement>(ROW_SELECTOR);
  if (!row || row.closest(GRID_SELECTOR) !== grid) {
    return;
  }

  const cells = Array.from(row.querySelectorAll<HTMLElement>(CELL_SELECTOR)).filter(
    cell => cell.closest(ROW_SELECTOR) === row,
  );
  if (event.key === 'End') {
    cells.reverse();
  }

  const getCellItems = (cell: HTMLElement): HTMLElement[] =>
    isFocusgroupItem(cell, grid)
      ? [cell]
      : Array.from(cell.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(element =>
          isFocusgroupItem(element, grid),
        );

  const moved = cells.some(cell =>
    getCellItems(cell).some(element => {
      element.focus();
      // In a shadow root, the active element of the document is the shadow host
      return (element.getRootNode() as Document | ShadowRoot).activeElement === element;
    }),
  );
  if (moved) {
    event.preventDefault();
  }
};
