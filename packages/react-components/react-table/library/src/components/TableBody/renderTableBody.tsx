/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */
import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import type { TableBodyState, TableBodySlots } from './TableBody.types';
import * as React from 'react';
import type { TableRowProps } from '../TableRow/TableRow.types';
import type { TableSelectionCellProps } from '../TableSelectionCell/TableSelectionCell.types';
import { TableRadioSetContextProvider } from '../../contexts/tableRadioSetContext';
import { isTableComponent } from '../../utils/tableComponentTypes';

const isFragment = (
  child: React.ReactElement,
): child is React.ReactElement<React.ComponentProps<typeof React.Fragment>> => child.type === React.Fragment;

const hasCustomSlot = (value: unknown): boolean =>
  value !== undefined &&
  (value === null ||
    typeof value !== 'object' ||
    React.isValidElement(value) ||
    Array.isArray(value) ||
    'as' in value ||
    ('children' in value && typeof value.children === 'function'));

const hasCustomRadioIndicator = (radioIndicator: TableSelectionCellProps['radioIndicator']): boolean => {
  if (radioIndicator === undefined) {
    return false;
  }

  if (
    radioIndicator === null ||
    hasCustomSlot(radioIndicator) ||
    hasCustomSlot(radioIndicator.root) ||
    hasCustomSlot(radioIndicator.input)
  ) {
    return true;
  }

  const { input } = radioIndicator;
  const type = input && 'type' in input ? input.type : 'type' in radioIndicator ? radioIndicator.type : 'radio';
  const role = input && 'role' in input ? input.role : radioIndicator.role;
  return type !== 'radio' || (role !== undefined && role !== 'radio');
};

const getRowRadioCount = (children: TableRowProps['children']): number | undefined => {
  if (typeof children === 'function') {
    return undefined;
  }

  let radioCount = 0;
  let isSupported = true;

  const visit = (nodes: React.ReactNode): void => {
    React.Children.forEach(nodes, child => {
      if (child === null || typeof child === 'boolean') {
        return;
      }

      if (!React.isValidElement(child)) {
        isSupported = false;
        return;
      }

      if (isFragment(child)) {
        visit(child.props.children);
        return;
      }

      if (isTableComponent(child, 'cell')) {
        if (typeof child.props.children === 'function') {
          isSupported = false;
        }
        return;
      }

      if (isTableComponent(child, 'selectionCell')) {
        if (typeof child.props.children === 'function') {
          isSupported = false;
          return;
        }

        // eslint-disable-next-line @typescript-eslint/no-deprecated -- preserve the legacy visibility prop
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

      if (!React.isValidElement(child)) {
        isSupported = false;
        return;
      }

      if (isFragment(child)) {
        visit(child.props.children);
        return;
      }

      if (!isTableComponent(child, 'row')) {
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

const wrapRowsWithMetadata = (
  children: React.ReactNode,
  positions: Array<number | undefined> | undefined,
): React.ReactNode => {
  let rowIndex = 0;
  const setSize = positions?.filter(position => position !== undefined).length ?? 0;

  const wrap = (nodes: React.ReactNode): React.ReactNode => {
    // Children.map assigns keys to fragments, which would break transparent-fragment reconciliation.
    if (React.isValidElement(nodes) && isFragment(nodes) && nodes.key === null) {
      return React.cloneElement(nodes, {}, wrap(nodes.props.children));
    }

    return React.Children.map(nodes, child => {
      if (!React.isValidElement(child)) {
        return child;
      }

      if (isFragment(child)) {
        return React.cloneElement(child, {}, wrap(child.props.children));
      }

      if (isTableComponent(child, 'row')) {
        const position = positions?.[rowIndex++];
        return (
          <TableRadioSetContextProvider
            key={child.key}
            value={position === undefined ? undefined : { position, setSize }}
          >
            {child}
          </TableRadioSetContextProvider>
        );
      }

      return child;
    });
  };

  return wrap(children);
};

/**
 * Render the final JSX of TableBody
 */
export const renderTableBody_unstable = (state: TableBodyState): JSXElement => {
  assertSlots<TableBodySlots>(state);

  const positions = getRowsMetadata(state.root.children);
  const children = wrapRowsWithMetadata(state.root.children, positions);

  return (
    <TableRadioSetContextProvider value={undefined}>
      <state.root>{children}</state.root>
    </TableRadioSetContextProvider>
  );
};
