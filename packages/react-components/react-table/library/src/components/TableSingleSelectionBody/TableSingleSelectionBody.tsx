'use client';

import * as React from 'react';
import { useTableSingleSelectionBody_unstable } from './useTableSingleSelectionBody';
import { renderTableSingleSelectionBody_unstable } from './renderTableSingleSelectionBody';
import type { TableSingleSelectionBodyProps } from './TableSingleSelectionBody.types';
import type { ForwardRefComponent, JSXElement } from '@fluentui/react-utilities';

/**
 * Renders a complete ordered set of rows with managed single selection.
 */
export const TableSingleSelectionBody: ForwardRefComponent<TableSingleSelectionBodyProps<unknown>> &
  (<TItem>(props: TableSingleSelectionBodyProps<TItem>) => JSXElement) = React.forwardRef<
  HTMLDivElement,
  TableSingleSelectionBodyProps<unknown>
>((props, ref) => {
  const state = useTableSingleSelectionBody_unstable(props, ref);
  return renderTableSingleSelectionBody_unstable(state);
}) as ForwardRefComponent<TableSingleSelectionBodyProps<unknown>> &
  (<TItem>(props: TableSingleSelectionBodyProps<TItem>) => JSXElement);

TableSingleSelectionBody.displayName = 'TableSingleSelectionBody';
