'use client';

import type * as React from 'react';
import { useDataGridBody_unstable } from '@fluentui/react-table';

import type { RowRenderFunction } from '@fluentui/react-table';

import type { DataGridBodyProps, DataGridBodyState } from './DataGridBody.types';

/**
 * Returns the state for a DataGridBody component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderDataGridBody`.
 */
export const useDataGridBody = <TItem = unknown>(
  props: DataGridBodyProps<TItem>,
  ref: React.Ref<HTMLElement>,
): DataGridBodyState =>
  // The base hook renders the rows of the items of the grid, which are of the item type of the body
  useDataGridBody_unstable({ ...props, children: props.children as RowRenderFunction }, ref);
