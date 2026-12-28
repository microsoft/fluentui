import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { DataGrid } from './DataGrid';
import { isConformant } from '../../testing/isConformant';
import type { DataGridProps } from './DataGrid.types';
import type { TableColumnDefinition, TableRowData } from '../../hooks';
import { createTableColumn } from '../../hooks';
import { DataGridBody } from '../DataGridBody/DataGridBody';
import { DataGridRow } from '../DataGridRow/DataGridRow';
import { DataGridCell } from '../DataGridCell/DataGridCell';
import { DataGridHeader } from '../DataGridHeader/DataGridHeader';
import { DataGridHeaderCell } from '../DataGridHeaderCell/DataGridHeaderCell';

const measureElementRef = jest.fn();
jest.mock('../../hooks/useMeasureElement', () => {
  return { useMeasureElement: () => ({ width: 1000, measureElementRef }) };
});

interface Item {
  first: string;
  second: string;
  third: string;
}

const testColumns: TableColumnDefinition<Item>[] = [
  createTableColumn({ columnId: 'first', renderHeaderCell: () => 'first', renderCell: item => item.first }),
  createTableColumn({ columnId: 'second', renderHeaderCell: () => 'second', renderCell: item => item.second }),
  createTableColumn({ columnId: 'third', renderHeaderCell: () => 'third', renderCell: item => item.third }),
];
const testItems: Item[] = [
  { first: 'first', second: 'second', third: 'third' },
  { first: 'first', second: 'second', third: 'third' },
  { first: 'first', second: 'second', third: 'third' },
];

describe('DataGrid', () => {
  isConformant<DataGridProps>({
    Component: DataGrid,
    displayName: 'DataGrid',
    requiredProps: {
      items: testItems,
      columns: testColumns,
    },
    testOptions: {
      'make-styles-overrides-win': {
        callCount: 2,
      },
      'consistent-callback-args': {
        legacyCallbacks: ['onSortChange', 'onSelectionChange', 'onColumnResize'],
      },
    },
    // TODO: https://github.com/microsoft/fluentui/issues/19618
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);

  it('renders a default state', () => {
    const result = render(
      <DataGrid items={testItems} columns={testColumns}>
        <DataGridHeader>
          <DataGridRow>
            {({ renderHeaderCell, columnId }: TableColumnDefinition<Item>) => (
              <DataGridCell key={columnId}>{renderHeaderCell()}</DataGridCell>
            )}
          </DataGridRow>
        </DataGridHeader>
        <DataGridBody>
          {({ item, rowId }: TableRowData<Item>) => (
            <DataGridRow key={rowId}>
              {({ renderCell, columnId }: TableColumnDefinition<Item>) => (
                <DataGridCell key={columnId}>{renderCell(item)}</DataGridCell>
              )}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>,
    );
    expect(result.container).toMatchSnapshot();
  });

  it('should render tabster attributes when `focusMode` has value `cell`', () => {
    const result = render(
      <DataGrid items={testItems} columns={testColumns} focusMode="cell">
        <DataGridHeader>
          <DataGridRow>
            {({ renderHeaderCell, columnId }: TableColumnDefinition<Item>) => (
              <DataGridCell key={columnId}>{renderHeaderCell()}</DataGridCell>
            )}
          </DataGridRow>
        </DataGridHeader>
        <DataGridBody>
          {({ item, rowId }: TableRowData<Item>) => (
            <DataGridRow key={rowId}>
              {({ renderCell, columnId }: TableColumnDefinition<Item>) => (
                <DataGridCell key={columnId}>{renderCell(item)}</DataGridCell>
              )}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>,
    );

    expect(result.getByRole('grid').getAttribute('data-tabster')).toMatchInlineSnapshot(
      `"{\\"mover\\":{\\"cyclic\\":false,\\"direction\\":3,\\"memorizeCurrent\\":true}}"`,
    );
  });

  it('should none render tabster attributes when `focusMode` has value `none`', () => {
    const result = render(
      <DataGrid items={testItems} columns={testColumns} focusMode="none">
        <DataGridHeader>
          <DataGridRow>
            {({ renderHeaderCell, columnId }: TableColumnDefinition<Item>) => (
              <DataGridCell key={columnId}>{renderHeaderCell()}</DataGridCell>
            )}
          </DataGridRow>
        </DataGridHeader>
        <DataGridBody>
          {({ item, rowId }: TableRowData<Item>) => (
            <DataGridRow key={rowId}>
              {({ renderCell, columnId }: TableColumnDefinition<Item>) => (
                <DataGridCell key={columnId}>{renderCell(item)}</DataGridCell>
              )}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>,
    );

    expect(result.getByRole('grid').hasAttribute('data-tabster')).toBe(false);
  });

  it('should render tabster attributes when `focusMode` prop is not set', () => {
    const result = render(
      <DataGrid items={testItems} columns={testColumns}>
        <DataGridHeader>
          <DataGridRow>
            {({ renderHeaderCell, columnId }: TableColumnDefinition<Item>) => (
              <DataGridCell key={columnId}>{renderHeaderCell()}</DataGridCell>
            )}
          </DataGridRow>
        </DataGridHeader>
        <DataGridBody>
          {({ item, rowId }: TableRowData<Item>) => (
            <DataGridRow key={rowId}>
              {({ renderCell, columnId }: TableColumnDefinition<Item>) => (
                <DataGridCell key={columnId}>{renderCell(item)}</DataGridCell>
              )}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>,
    );

    expect(result.getByRole('grid').getAttribute('data-tabster')).toMatchInlineSnapshot(
      `"{\\"mover\\":{\\"cyclic\\":false,\\"direction\\":3,\\"memorizeCurrent\\":true}}"`,
    );
  });

  it('should call onSortChange once, outside of rendering, when a sortable header is clicked in StrictMode', () => {
    const sortableColumns: TableColumnDefinition<Item>[] = [
      createTableColumn({
        columnId: 'first',
        compare: (a, b) => a.first.localeCompare(b.first),
        renderHeaderCell: () => 'first',
        renderCell: item => item.first,
      }),
    ];
    const onSortChange = jest.fn();
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const Parent = () => {
      const [sortDirection, setSortDirection] = React.useState('');

      return (
        <>
          <span>{sortDirection}</span>
          <DataGrid
            items={testItems}
            columns={sortableColumns}
            sortable
            onSortChange={(e, state) => {
              onSortChange(state);
              setSortDirection(state.sortDirection);
            }}
          >
            <DataGridHeader>
              <DataGridRow>
                {({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}
              </DataGridRow>
            </DataGridHeader>
          </DataGrid>
        </>
      );
    };

    const { getByRole } = render(
      <React.StrictMode>
        <Parent />
      </React.StrictMode>,
    );
    fireEvent.click(getByRole('button', { name: /first/ }));

    const renderPhaseUpdates = consoleError.mock.calls.filter(args =>
      String(args[0]).includes('Cannot update a component'),
    );
    consoleError.mockRestore();
    expect(onSortChange).toHaveBeenCalledTimes(1);
    expect(renderPhaseUpdates).toHaveLength(0);
  });
});
