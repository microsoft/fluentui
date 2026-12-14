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
import { TableRowIdContextProvider } from '../../contexts/rowIdContext';
import { DataGridRowPositionContextProvider } from '../../contexts/dataGridRowPositionContext';
import { useDataGridSelectionCellBase_unstable } from './useDataGridSelectionCell';
import { renderDataGridSelectionCell_unstable } from './renderDataGridSelectionCell';
import { createTableColumn } from '../../hooks';
import type { SortState } from '../../hooks';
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

  it('updates positions when a controlled sort changes the row order', () => {
    const renderGrid = (sortState: SortState) => (
      <DataGrid items={items} columns={columns} selectionMode="single" sortable sortState={sortState}>
        <DataGridBody<Item>>
          {({ item, rowId }) => (
            <DataGridRow<Item> key={rowId}>
              {({ renderCell, columnId }) => <DataGridCell key={columnId}>{renderCell(item)}</DataGridCell>}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>
    );
    const { getAllByRole, rerender } = render(renderGrid({ sortColumn: 'name', sortDirection: 'ascending' }));

    rerender(renderGrid({ sortColumn: 'name', sortDirection: 'descending' }));

    expect(getAllByRole('row').map(row => row.textContent?.trim())).toEqual(['Charlie', 'Bravo', 'Alpha']);
    expect(getAllByRole('radio').map(radio => radio.getAttribute('aria-posinset'))).toEqual(['1', '2', '3']);
  });

  it('uses the row position from context without reading the rows', () => {
    const getRows = () => {
      throw new Error('Selection cells should not read the rows');
    };
    const ctx = mockDataGridContext(
      { items: ['row-1', 'row-2', 'row-3'], getRows },
      { selection: { selectionMode: 'single' } },
    );
    const { getAllByRole } = render(
      <DataGridContextProvider value={ctx}>
        {[3, 2, 1].map(position => (
          <DataGridRowPositionContextProvider key={position} value={position}>
            <TableRowIdContextProvider value={`row-${position}`}>
              <DataGridSelectionCell />
            </TableRowIdContextProvider>
          </DataGridRowPositionContextProvider>
        ))}
      </DataGridContextProvider>,
    );

    expect(getAllByRole('radio').map(radio => radio.getAttribute('aria-posinset'))).toEqual(['3', '2', '1']);
    expect(getAllByRole('radio').map(radio => radio.getAttribute('aria-setsize'))).toEqual(['3', '3', '3']);
  });

  it('does not inherit the position of an outer row in a nested DataGrid', () => {
    const { getByRole } = render(
      <DataGridRowPositionContextProvider value={3}>
        <DataGrid items={items} columns={columns} selectionMode="single">
          <TableRowIdContextProvider value={0}>
            <DataGridRow<Item>>
              {({ renderCell, columnId }) => <DataGridCell key={columnId}>{renderCell(items[0])}</DataGridCell>}
            </DataGridRow>
          </TableRowIdContextProvider>
        </DataGrid>
      </DataGridRowPositionContextProvider>,
    );

    expect(getByRole('radio').hasAttribute('aria-posinset')).toBe(false);
    expect(getByRole('radio').hasAttribute('aria-setsize')).toBe(false);
  });

  it.each([
    { position: 1, radioIndicator: undefined, expectedPosition: '1', expectedSetSize: '3' },
    { position: undefined, radioIndicator: undefined, expectedPosition: null, expectedSetSize: null },
    { position: 1, radioIndicator: { 'aria-posinset': 2 }, expectedPosition: '2', expectedSetSize: '3' },
    { position: 1, radioIndicator: { 'aria-posinset': 8 }, expectedPosition: '8', expectedSetSize: null },
    { position: 3, radioIndicator: { 'aria-setsize': 2 }, expectedPosition: null, expectedSetSize: '2' },
    { position: 3, radioIndicator: { 'aria-setsize': -1 }, expectedPosition: '3', expectedSetSize: '-1' },
  ])(
    'sets a valid position for the base hook when the row position is $position and radioIndicator is $radioIndicator',
    ({ position, radioIndicator, expectedPosition, expectedSetSize }) => {
      const ctx = mockDataGridContext(
        { items: ['Alpha', 'Bravo', 'Charlie'] },
        { selection: { selectionMode: 'single' } },
      );
      const BaseSelectionCell = ({
        radioIndicator: indicator,
      }: Pick<DataGridSelectionCellBaseProps, 'radioIndicator'>) =>
        renderDataGridSelectionCell_unstable(
          useDataGridSelectionCellBase_unstable({ radioIndicator: indicator }, React.createRef()),
        );
      const { getByRole } = render(
        <DataGridContextProvider value={ctx}>
          <DataGridRowPositionContextProvider value={position}>
            <TableRowIdContextProvider value="row-1">
              <BaseSelectionCell radioIndicator={radioIndicator} />
            </TableRowIdContextProvider>
          </DataGridRowPositionContextProvider>
        </DataGridContextProvider>,
      );

      const radio = getByRole('radio');
      expect(radio.getAttribute('aria-posinset')).toBe(expectedPosition);
      expect(radio.getAttribute('aria-setsize')).toBe(expectedSetSize);
    },
  );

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
