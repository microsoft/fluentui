/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */
import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import type { TableBodyState, TableBodySlots } from './TableBody.types';
import * as React from 'react';
import { TableCell } from '../TableCell/TableCell';
import { TableRow } from '../TableRow/TableRow';
import { TableRadioSetContextProvider } from '../../contexts/tableRadioSetContext';

const tableSelectionCellMarker = Symbol.for('@fluentui/react-table/table-selection-cell');

type ElementWithChildren = React.ReactElement<{ children?: React.ReactNode }>;
type TableSelectionCellProps = {
  type?: 'checkbox' | 'radio';
  hidden?: boolean;
  invisible?: boolean;
  radioIndicator?: unknown;
};

const isElementWithChildren = (child: React.ReactNode): child is ElementWithChildren =>
  React.isValidElement<{ children?: React.ReactNode }>(child);

const isTableSelectionCell = (
  child: ElementWithChildren,
): child is React.ReactElement<TableSelectionCellProps & { children?: React.ReactNode }> =>
  typeof child.type === 'object' && child.type !== null && tableSelectionCellMarker in child.type;

const hasCustomRadioIndicator = (radioIndicator: unknown): boolean => {
  if (radioIndicator === undefined) {
    return false;
  }

  if (radioIndicator === null || React.isValidElement(radioIndicator)) {
    return true;
  }

  return typeof radioIndicator !== 'object' || 'as' in radioIndicator;
};

const getRowRadioCount = (children: React.ReactNode): number | undefined => {
  let radioCount = 0;
  let isSupported = true;

  const visit = (nodes: React.ReactNode): void => {
    React.Children.forEach(nodes, child => {
      if (child === null || typeof child === 'boolean') {
        return;
      }

      if (!isElementWithChildren(child)) {
        isSupported = false;
        return;
      }

      if (child.type === React.Fragment) {
        visit(child.props.children);
        return;
      }

      if (child.type === TableCell) {
        return;
      }

      if (isTableSelectionCell(child)) {
        if (child.props.type !== 'radio' || child.props.invisible || child.props.hidden) {
          return;
        }

        if (hasCustomRadioIndicator(child.props.radioIndicator)) {
          isSupported = false;
          return;
        }

        radioCount++;
        return;
      }

      isSupported = false;
    });
  };

  visit(children);

  return isSupported && radioCount <= 1 ? radioCount : undefined;
};

const getRowsMetadata = (children: React.ReactNode): Array<number | undefined> | undefined => {
  const rows: number[] = [];
  let isSupported = true;

  const visit = (nodes: React.ReactNode): void => {
    React.Children.forEach(nodes, child => {
      if (child === null || typeof child === 'boolean') {
        return;
      }

      if (!isElementWithChildren(child)) {
        isSupported = false;
        return;
      }

      if (child.type === React.Fragment) {
        visit(child.props.children);
        return;
      }

      if (child.type !== TableRow) {
        isSupported = false;
        return;
      }

      const radioCount = getRowRadioCount(child.props.children);
      if (radioCount === undefined) {
        isSupported = false;
        return;
      }

      rows.push(radioCount);
    });
  };

  visit(children);

  if (!isSupported) {
    return undefined;
  }

  let position = 0;

  return rows.map(radioCount => (radioCount === 1 ? ++position : undefined));
};

const wrapRowsWithMetadata = (children: React.ReactNode, positions: Array<number | undefined>): React.ReactNode => {
  let rowIndex = 0;
  const setSize = positions.filter(position => position !== undefined).length;

  const wrap = (nodes: React.ReactNode): React.ReactNode =>
    React.Children.map(nodes, child => {
      if (!isElementWithChildren(child)) {
        return child;
      }

      if (child.type === React.Fragment) {
        return React.cloneElement(child, {}, wrap(child.props.children));
      }

      if (child.type === TableRow) {
        const position = positions[rowIndex++];
        return (
          <TableRadioSetContextProvider
            key={child.key ?? `table-row-${rowIndex}`}
            value={position === undefined ? undefined : { position, setSize }}
          >
            {child}
          </TableRadioSetContextProvider>
        );
      }

      return child;
    });

  return wrap(children);
};

/**
 * Render the final JSX of TableBody
 */
export const renderTableBody_unstable = (state: TableBodyState): JSXElement => {
  assertSlots<TableBodySlots>(state);

  const positions = getRowsMetadata(state.root.children);
  const children = positions === undefined ? state.root.children : wrapRowsWithMetadata(state.root.children, positions);

  return (
    <TableRadioSetContextProvider value={undefined}>
      <state.root>{children}</state.root>
    </TableRadioSetContextProvider>
  );
};
