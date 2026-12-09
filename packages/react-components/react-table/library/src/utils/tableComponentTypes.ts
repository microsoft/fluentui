import type * as React from 'react';
import type { TableCellProps } from '../components/TableCell/TableCell.types';
import type { TableRowProps } from '../components/TableRow/TableRow.types';
import type { TableSelectionCellProps } from '../components/TableSelectionCell/TableSelectionCell.types';

export const tableComponentType = Symbol.for('@fluentui/react-table/component-type');

type TableComponentProps = {
  cell: TableCellProps;
  row: TableRowProps;
  selectionCell: TableSelectionCellProps;
};

export const isTableComponent = <Type extends keyof TableComponentProps>(
  element: React.ReactElement,
  type: Type,
): element is React.ReactElement<TableComponentProps[Type]> => {
  const component: unknown = element.type;
  return (
    typeof component === 'object' &&
    component !== null &&
    tableComponentType in component &&
    component[tableComponentType] === type
  );
};
