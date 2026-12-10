import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { DataGridSelectionCell } from './DataGridSelectionCell';
import { isConformant } from '../../testing/isConformant';
import type { DataGridSelectionCellProps } from '../../../dist/index';
import { dataGridSelectionCellClassNames } from './useDataGridSelectionCellStyles.styles';
import { mockDataGridContext } from '../../testing/mockDataGridContext';
import { DataGridContextProvider } from '../../contexts/dataGridContext';
import { DataGridHeader } from '../DataGridHeader/DataGridHeader';
import { DataGrid } from '../DataGrid/DataGrid';
import { DataGridBody } from '../DataGridBody/DataGridBody';
import { DataGridCell } from '../DataGridCell/DataGridCell';
import { DataGridRow } from '../DataGridRow/DataGridRow';
import { TableContextProvider, tableContextDefaultValue } from '../../contexts/tableContext';
import { TableRowIdContextProvider } from '../../contexts/rowIdContext';
import { useDataGridSelectionCellBase_unstable } from './useDataGridSelectionCell';
import { renderDataGridSelectionCell_unstable } from './renderDataGridSelectionCell';
import { createTableColumn } from '../../hooks';
import type { TableRowData } from '../../hooks';
import type { DataGridSelectionCellBaseProps } from './DataGridSelectionCell.types';

type Item = { name: string };
const items: Item[] = [{ name: 'Charlie' }, { name: 'Alpha' }, { name: 'Bravo' }];
const columns = [
  createTableColumn<Item>({
    columnId: 'name',
    compare: (a, b) => a.name.localeCompare(b.name),
    renderCell: item => item.name,
  }),
];

const renderSingleSelectGrid = (overrideAlphaPosition = false) => (
  <DataGrid
    items={items}
    columns={columns}
    selectionMode="single"
    sortable
    defaultSortState={{ sortColumn: 'name', sortDirection: 'ascending' }}
  >
    <DataGridBody<Item>>
      {({ item, rowId }) => (
        <DataGridRow<Item>
          key={rowId}
          selectionCell={
            overrideAlphaPosition && item.name === 'Alpha'
              ? { radioIndicator: { 'aria-posinset': 8, 'aria-setsize': 10 } }
              : undefined
          }
        >
          {({ renderCell, columnId }) => <DataGridCell key={columnId}>{renderCell(item)}</DataGridCell>}
        </DataGridRow>
      )}
    </DataGridBody>
  </DataGrid>
);

describe('DataGridSelectionCell', () => {
  isConformant<DataGridSelectionCellProps>({
    Component: DataGridSelectionCell,
    displayName: 'DataGridSelectionCell',
    testOptions: {
      'has-static-classnames': [
        {
          props: {
            type: 'checkbox',
          },
          expectedClassNames: {
            root: dataGridSelectionCellClassNames.root,
            checkboxIndicator: dataGridSelectionCellClassNames.checkboxIndicator,
          },
        },
        {
          props: {
            type: 'radio',
          },
          expectedClassNames: {
            root: dataGridSelectionCellClassNames.root,
            radioIndicator: dataGridSelectionCellClassNames.radioIndicator,
          },
        },
      ],
    },
  });

  it('should render radio selection indicator if selection mode is single select', () => {
    const ctx = mockDataGridContext({ selectableRows: true }, { selection: { selectionMode: 'single' } });
    const { queryByRole } = render(
      <DataGridContextProvider value={ctx}>
        <DataGridSelectionCell />
      </DataGridContextProvider>,
    );

    expect(queryByRole('radio')).not.toBeNull();
  });

  it('should render checkbox selection indicator if selection mode is multi select', () => {
    const ctx = mockDataGridContext({ selectableRows: true }, { selection: { selectionMode: 'multiselect' } });
    const { queryByRole } = render(
      <DataGridContextProvider value={ctx}>
        <DataGridSelectionCell />
      </DataGridContextProvider>,
    );

    expect(queryByRole('checkbox')).not.toBeNull();
  });

  it('sets positions using the sorted row order', () => {
    const { getAllByRole } = render(renderSingleSelectGrid());
    const rows = getAllByRole('row');
    const radios = getAllByRole('radio');

    expect(rows.map(row => row.textContent?.trim())).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(radios.map(radio => radio.getAttribute('aria-posinset'))).toEqual(['1', '2', '3']);
    expect(radios.map(radio => radio.getAttribute('aria-setsize'))).toEqual(['3', '3', '3']);
  });

  it('preserves explicit radio positions', () => {
    const { getAllByRole } = render(renderSingleSelectGrid(true));
    const radios = getAllByRole('radio');

    expect(radios.map(radio => radio.getAttribute('aria-posinset'))).toEqual(['8', '2', '3']);
    expect(radios.map(radio => radio.getAttribute('aria-setsize'))).toEqual(['10', '3', '3']);
  });

  it('reuses row positions across selection updates that do not change row order', () => {
    const rows: TableRowData<unknown>[] = ['row-1', 'row-2', 'row-3'].map(rowId => ({ item: rowId, rowId }));
    const calls = { getRows: 0, sort: 0 };
    const getRows = <TRowState extends TableRowData<unknown>>() => {
      calls.getRows++;
      return rows as unknown as TRowState[];
    };
    const sort = <TRowState extends TableRowData<unknown>>(unsorted: TRowState[]) => {
      calls.sort++;
      return [...unsorted].reverse();
    };
    const ctx = mockDataGridContext(
      { items: ['row-1', 'row-2', 'row-3'], getRows },
      { selection: { selectionMode: 'single' }, sort: { sort } },
    );
    const renderCells = (contextValue: typeof ctx) => (
      <TableContextProvider value={{ ...tableContextDefaultValue, sortable: true }}>
        <DataGridContextProvider value={contextValue}>
          {rows.map(({ rowId }) => (
            <TableRowIdContextProvider key={rowId} value={rowId}>
              <DataGridSelectionCell />
            </TableRowIdContextProvider>
          ))}
        </DataGridContextProvider>
      </TableContextProvider>
    );
    const { getAllByRole, rerender } = render(renderCells(ctx));

    expect(getAllByRole('radio').map(radio => radio.getAttribute('aria-posinset'))).toEqual(['3', '2', '1']);
    expect(calls).toEqual({ getRows: 1, sort: 1 });

    rerender(renderCells({ ...ctx, selection: { ...ctx.selection, isRowSelected: () => true } }));

    expect(getAllByRole('radio').map(radio => radio.getAttribute('aria-posinset'))).toEqual(['3', '2', '1']);
    expect(calls).toEqual({ getRows: 1, sort: 1 });
  });

  it.each([
    { rowId: 'row-1', radioIndicator: undefined, position: '1', setSize: '1' },
    { rowId: 'missing-row', radioIndicator: undefined, position: null, setSize: null },
    { rowId: 'row-1', radioIndicator: { 'aria-posinset': 8 }, position: '8', setSize: '1' },
  ])('sets a valid position for the base hook when rowId is $rowId', ({ rowId, radioIndicator, position, setSize }) => {
    const rows: TableRowData<unknown>[] = [{ item: 'Alpha', rowId: 'row-1' }];
    const ctx = mockDataGridContext(
      {
        items: ['Alpha'],
        getRows: <TRowState extends TableRowData<unknown>>() => rows as unknown as TRowState[],
      },
      { selection: { selectionMode: 'single' } },
    );
    const BaseSelectionCell = ({ radioIndicator: indicator }: Pick<DataGridSelectionCellBaseProps, 'radioIndicator'>) =>
      renderDataGridSelectionCell_unstable(
        useDataGridSelectionCellBase_unstable({ radioIndicator: indicator }, React.createRef()),
      );
    const { getByRole } = render(
      <TableContextProvider value={{ ...tableContextDefaultValue, sortable: false }}>
        <DataGridContextProvider value={ctx}>
          <TableRowIdContextProvider value={rowId}>
            <BaseSelectionCell radioIndicator={radioIndicator} />
          </TableRowIdContextProvider>
        </DataGridContextProvider>
      </TableContextProvider>,
    );

    const radio = getByRole('radio');
    expect(radio.getAttribute('aria-posinset')).toBe(position);
    expect(radio.getAttribute('aria-setsize')).toBe(setSize);
  });

  it('should render checked checkbox if row is selected', () => {
    const isRowSelected = () => true;
    const ctx = mockDataGridContext(
      { selectableRows: true },
      { selection: { isRowSelected, selectionMode: 'multiselect' } },
    );
    const { getByRole } = render(
      <DataGridContextProvider value={ctx}>
        <DataGridSelectionCell />
      </DataGridContextProvider>,
    );

    expect((getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
  });

  it('should render aria-selected=true on cell if row is selected', () => {
    const isRowSelected = () => true;
    const ctx = mockDataGridContext(
      { selectableRows: true },
      { selection: { isRowSelected, selectionMode: 'multiselect' } },
    );
    const { getByRole } = render(
      <DataGridContextProvider value={ctx}>
        <DataGridSelectionCell />
      </DataGridContextProvider>,
    );

    expect(getByRole('gridcell').getAttribute('aria-selected')).toBe('true');
  });

  it('should render aria-selected=false on cell if row is not selected', () => {
    const isRowSelected = () => false;
    const ctx = mockDataGridContext(
      { selectableRows: true },
      { selection: { isRowSelected, selectionMode: 'multiselect' } },
    );
    const { getByRole } = render(
      <DataGridContextProvider value={ctx}>
        <DataGridSelectionCell />
      </DataGridContextProvider>,
    );

    expect(getByRole('gridcell').getAttribute('aria-selected')).toBe('false');
  });

  describe('in header', () => {
    it('should render indeterminate checkbox if some rows are selected in multiselect mode', () => {
      const someRowsSelected = true;
      const allRowsSelected = false;
      const ctx = mockDataGridContext(
        { selectableRows: true },
        { selection: { someRowsSelected, allRowsSelected, selectionMode: 'multiselect' } },
      );
      const { getByRole } = render(
        <DataGridHeader>
          <DataGridContextProvider value={ctx}>
            <DataGridSelectionCell />
          </DataGridContextProvider>
        </DataGridHeader>,
      );

      expect((getByRole('checkbox') as HTMLInputElement).indeterminate).toBe(true);
    });

    it('should render checked checkbox if all rows are selected in multiselect mode', () => {
      const allRowsSelected = true;
      const ctx = mockDataGridContext(
        { selectableRows: true },
        { selection: { allRowsSelected, selectionMode: 'multiselect' } },
      );
      const { getByRole } = render(
        <DataGridHeader>
          <DataGridContextProvider value={ctx}>
            <DataGridSelectionCell />
          </DataGridContextProvider>
        </DataGridHeader>,
      );

      expect((getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
    });

    it('should not render a radio in the header in single-select mode', () => {
      const allRowsSelected = true;
      const ctx = mockDataGridContext(
        { selectableRows: true },
        { selection: { allRowsSelected, selectionMode: 'single' } },
      );
      const { queryByRole } = render(
        <DataGridHeader>
          <DataGridContextProvider value={ctx}>
            <DataGridSelectionCell />
          </DataGridContextProvider>
        </DataGridHeader>,
      );

      expect(queryByRole('radio') as HTMLInputElement).toBeFalsy();
    });

    it('should toggle all rows in multiselect mode', () => {
      const toggleAllRows = jest.fn();
      const ctx = mockDataGridContext(
        { selectableRows: true },
        { selection: { toggleAllRows, selectionMode: 'multiselect' } },
      );
      const { getByRole } = render(
        <DataGridHeader>
          <DataGridContextProvider value={ctx}>
            <DataGridSelectionCell />
          </DataGridContextProvider>
        </DataGridHeader>,
      );

      fireEvent.click(getByRole('checkbox'));
      expect(toggleAllRows).toHaveBeenCalledTimes(1);
    });

    it('should render aria-selected false if no rows are selected', () => {
      const ctx = mockDataGridContext(
        { selectableRows: true },
        { selection: { allRowsSelected: false, someRowsSelected: false, selectionMode: 'multiselect' } },
      );
      const { getByRole } = render(
        <DataGridHeader>
          <DataGridContextProvider value={ctx}>
            <DataGridSelectionCell />
          </DataGridContextProvider>
        </DataGridHeader>,
      );

      expect(getByRole('gridcell').getAttribute('aria-selected')).toBe('false');
    });

    it('should render aria-selected true if all rows are selected', () => {
      const ctx = mockDataGridContext(
        { selectableRows: true },
        { selection: { allRowsSelected: true, someRowsSelected: true, selectionMode: 'multiselect' } },
      );
      const { getByRole } = render(
        <DataGridHeader>
          <DataGridContextProvider value={ctx}>
            <DataGridSelectionCell />
          </DataGridContextProvider>
        </DataGridHeader>,
      );

      expect(getByRole('gridcell').getAttribute('aria-selected')).toBe('true');
    });
  });
});
