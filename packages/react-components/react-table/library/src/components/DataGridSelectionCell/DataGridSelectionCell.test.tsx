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
import { createTableColumn } from '../../hooks';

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

  it('sets radio positions in sorted row order from the row index passed to the body render function', () => {
    type Item = { name: string };
    const items: Item[] = [{ name: 'Charlie' }, { name: 'Alpha' }, { name: 'Bravo' }];
    const columns = [
      createTableColumn<Item>({
        columnId: 'name',
        compare: (a, b) => a.name.localeCompare(b.name),
        renderCell: item => item.name,
      }),
    ];
    const { getAllByRole } = render(
      <DataGrid
        items={items}
        columns={columns}
        selectionMode="single"
        sortable
        sortState={{ sortColumn: 'name', sortDirection: 'ascending' }}
      >
        <DataGridBody<Item>>
          {({ item, rowId }, index) => (
            <DataGridRow<Item>
              key={rowId}
              selectionCell={{
                radioIndicator: { 'aria-posinset': index + 1, 'aria-setsize': items.length },
              }}
            >
              {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>,
    );

    expect(
      getAllByRole('radio').map(
        radio =>
          `${radio.closest('[role=row]')?.textContent}:${radio.getAttribute('aria-posinset')}/${radio.getAttribute(
            'aria-setsize',
          )}`,
      ),
    ).toEqual(['Alpha:1/3', 'Bravo:2/3', 'Charlie:3/3']);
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
