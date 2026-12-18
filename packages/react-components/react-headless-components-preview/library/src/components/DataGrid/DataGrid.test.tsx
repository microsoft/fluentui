import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { createTableColumn } from '@fluentui/react-table';
import { DataGridBody } from './DataGridBody/DataGridBody';
import { renderDataGridBody } from './DataGridBody/renderDataGridBody';
import { useDataGridBody } from './DataGridBody/useDataGridBody';
import type { DataGridBodyProps } from './DataGridBody/DataGridBody.types';
import { DataGridCell } from './DataGridCell/DataGridCell';
import { DataGridHeader } from './DataGridHeader/DataGridHeader';
import { DataGridHeaderCell } from './DataGridHeaderCell/DataGridHeaderCell';
import { DataGridRow } from './DataGridRow/DataGridRow';
import { renderDataGridRow } from './DataGridRow/renderDataGridRow';
import { useDataGridRow } from './DataGridRow/useDataGridRow';
import type { CellRenderFunction, DataGridRowProps, DataGridRowState } from './DataGridRow/DataGridRow.types';
import { isConformant } from '../../testing/isConformant';
import { DataGrid } from './DataGrid';
import type { DataGridContextValue, DataGridProps } from './DataGrid.types';

describe('DataGrid', () => {
  isConformant<DataGridProps>({
    Component: DataGrid,
    displayName: 'DataGrid',
    requiredProps: { items: [], columns: [] } as DataGridProps,
  });
});

interface Item {
  name: string;
  age: number;
}

const items: Item[] = [
  { name: 'Charlie', age: 30 },
  { name: 'Alice', age: 25 },
  { name: 'Bob', age: 35 },
];

const columns = [
  createTableColumn<Item>({
    columnId: 'name',
    compare: (a, b) => a.name.localeCompare(b.name),
    renderHeaderCell: () => 'Name',
    renderCell: item => item.name,
  }),
  createTableColumn<Item>({
    columnId: 'age',
    renderHeaderCell: () => 'Age',
    renderCell: item => String(item.age),
  }),
];

const renderGrid = (props: Partial<React.ComponentProps<typeof DataGrid>> = {}) => {
  // The selection indicator needs an accessible name, which is only rendered when selection is enabled
  const selectionCell = (label: string, header = false) => {
    if (!props.selectionMode) {
      return undefined;
    }

    // the header of a single select grid has no radio
    return props.selectionMode === 'single'
      ? { radioIndicator: header ? undefined : { 'aria-label': label } }
      : { checkboxIndicator: { 'aria-label': label } };
  };

  return render(
    <DataGrid items={items} columns={columns} aria-label="People" {...props}>
      <DataGridHeader>
        <DataGridRow selectionCell={selectionCell('Select all', true)}>
          {({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}
        </DataGridRow>
      </DataGridHeader>
      <DataGridBody<Item>>
        {({ item, rowId }) => (
          <DataGridRow<Item> key={rowId} selectionCell={selectionCell(`Select ${item.name}`)}>
            {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
          </DataGridRow>
        )}
      </DataGridBody>
    </DataGrid>,
  );
};

const bodyRowNames = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('[role="rowgroup"]:last-of-type [role="row"]')).map(
    row => row.querySelector('[role="gridcell"]:not([data-selection-type])')?.textContent,
  );

describe('DataGrid family', () => {
  it('renders the grid roles and has no axe violations', async () => {
    const { container, getByRole, getAllByRole } = renderGrid({ selectionMode: 'multiselect' });

    expect(getByRole('grid', { name: 'People' })).toBeInTheDocument();
    expect(getAllByRole('rowgroup')).toHaveLength(2);
    expect(getAllByRole('row')).toHaveLength(4);
    expect(getAllByRole('columnheader')).toHaveLength(2);
    expect(await axe(container, { rules: { region: { enabled: false } } })).toHaveNoViolations();
  });

  it('does not add design state, Fluent classes or Tabster attributes', () => {
    const { container } = renderGrid({ selectionMode: 'multiselect' });

    expect(container.querySelector('[class*="fui-"]')).toBeNull();
    expect(container.querySelector('[data-tabster]')).toBeNull();
  });

  describe('focus modes', () => {
    it('uses an inline focusgroup in the cell focus mode, and makes the cells tabbable', () => {
      const { getByRole, getAllByRole } = renderGrid();

      expect(getByRole('grid')).toHaveAttribute('focusgroup', 'toolbar inline');
      expect(getByRole('grid')).toHaveAttribute('data-focus-mode', 'cell');
      getAllByRole('gridcell').forEach(cell => expect(cell.tabIndex).toBe(0));
      getAllByRole('columnheader').forEach(cell => expect(cell.tabIndex).toBe(0));
    });

    it('uses a block focusgroup over the rows in the row focus mode, and opts the cells out of it', () => {
      const { getByRole, getAllByRole } = renderGrid({ focusMode: 'row_unstable', selectionMode: 'multiselect' });
      const [headerRow, ...bodyRows] = getAllByRole('row');

      expect(getByRole('grid')).toHaveAttribute('focusgroup', 'toolbar block');
      expect(getByRole('grid')).toHaveAttribute('data-focus-mode', 'row_unstable');
      expect(headerRow).not.toHaveAttribute('tabindex');
      bodyRows.forEach(row => expect(row.tabIndex).toBe(0));
      getAllByRole('gridcell').forEach(cell => expect(cell).toHaveAttribute('focusgroup', 'none'));
      getAllByRole('columnheader').forEach(cell => expect(cell).toHaveAttribute('focusgroup', 'none'));
    });

    it('adds no focusgroup in the none focus mode', () => {
      const { getByRole, getAllByRole } = renderGrid({ focusMode: 'none' });

      expect(getByRole('grid')).not.toHaveAttribute('focusgroup');
      expect(getByRole('grid')).toHaveAttribute('data-focus-mode', 'none');
      getAllByRole('gridcell').forEach(cell => expect(cell).not.toHaveAttribute('tabindex'));
    });

    it('lets a cell opt out of the keyboard navigation', () => {
      const { getAllByRole } = render(
        <DataGrid items={items} columns={columns} aria-label="People">
          <DataGridBody<Item>>
            {({ item, rowId }) => (
              <DataGridRow<Item> key={rowId}>
                {({ renderCell }) => <DataGridCell focusMode="none">{renderCell(item)}</DataGridCell>}
              </DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>,
      );

      getAllByRole('gridcell').forEach(cell => expect(cell).not.toHaveAttribute('tabindex'));
    });

    it('moves focus to the same column of the next row with the arrow keys', () => {
      const { getAllByRole } = renderGrid();
      const cells = getAllByRole('gridcell');

      cells[1].focus();
      fireEvent.keyDown(cells[1], { key: 'ArrowDown' });
      expect(document.activeElement).toBe(cells[3]);

      fireEvent.keyDown(cells[3], { key: 'ArrowUp' });
      expect(document.activeElement).toBe(cells[1]);
    });

    it('moves focus within a row with Home and End, and within the grid with Ctrl+Home and Ctrl+End', () => {
      const { getAllByRole } = renderGrid();
      const cells = getAllByRole('gridcell');
      const headers = getAllByRole('columnheader');

      cells[2].focus();
      fireEvent.keyDown(cells[2], { key: 'End' });
      expect(document.activeElement).toBe(cells[3]);

      fireEvent.keyDown(cells[3], { key: 'Home' });
      expect(document.activeElement).toBe(cells[2]);

      fireEvent.keyDown(cells[2], { key: 'End', ctrlKey: true });
      expect(document.activeElement).toBe(cells[5]);

      fireEvent.keyDown(cells[5], { key: 'Home', ctrlKey: true });
      expect(document.activeElement).toBe(headers[0]);
    });

    it('keeps Home and End on the built-in sort button and selection indicator within the row', () => {
      const { getAllByRole, getByRole } = renderGrid({ sortable: true, selectionMode: 'multiselect' });
      const nameButton = getByRole('button', { name: 'Name' });
      // the age column is not sortable, its header cell is the focus target
      const ageHeader = getByRole('columnheader', { name: 'Age' });
      const selectAll = getByRole('checkbox', { name: 'Select all' });

      nameButton.focus();
      expect(fireEvent.keyDown(nameButton, { key: 'End' })).toBe(false);
      expect(document.activeElement).toBe(ageHeader);

      selectAll.focus();
      expect(fireEvent.keyDown(selectAll, { key: 'End' })).toBe(false);
      expect(document.activeElement).toBe(ageHeader);

      expect(fireEvent.keyDown(nameButton, { key: 'Home' })).toBe(false);
      expect(document.activeElement).toBe(selectAll);

      const selectAlice = getByRole('checkbox', { name: 'Select Alice' });
      selectAlice.focus();
      expect(fireEvent.keyDown(selectAlice, { key: 'End' })).toBe(false);
      expect(document.activeElement).toBe(getAllByRole('gridcell', { name: '25' })[0]);
    });

    it('moves to the edges of the row with Home and End on action buttons in the cells', () => {
      const { getAllByRole } = renderGrid();
      const cells = getAllByRole('gridcell');
      const doc = cells[0].ownerDocument;
      const roleButton = doc.createElement('div');
      roleButton.setAttribute('role', 'button');
      roleButton.tabIndex = 0;
      const actions = [
        doc.createElement('button'),
        ...['button', 'submit', 'reset'].map(type => Object.assign(doc.createElement('input'), { type })),
        roleButton,
      ];

      for (const action of actions) {
        cells[0].appendChild(action);
        action.focus();
        expect(fireEvent.keyDown(action, { key: 'End' })).toBe(false);
        expect(document.activeElement).toBe(cells[1]);
        action.remove();
      }
    });

    it('leaves Home and End to other widgets, nested focusgroups and opted-out buttons in the cells', () => {
      const { getAllByRole } = renderGrid();
      const cell = getAllByRole('gridcell')[0];
      const slider = cell.ownerDocument.createElement('div');
      slider.setAttribute('role', 'slider');
      slider.tabIndex = 0;
      const tab = cell.ownerDocument.createElement('button');
      tab.setAttribute('role', 'tab');
      const combobox = cell.ownerDocument.createElement('button');
      combobox.setAttribute('role', 'combobox');
      const optedOutButton = cell.ownerDocument.createElement('button');
      optedOutButton.setAttribute('focusgroup', 'none');
      const toolbar = cell.ownerDocument.createElement('div');
      toolbar.setAttribute('focusgroup', 'toolbar');
      const toolbarButton = cell.ownerDocument.createElement('button');
      toolbar.appendChild(toolbarButton);
      cell.append(slider, tab, combobox, optedOutButton, toolbar);

      for (const control of [slider, tab, combobox, optedOutButton, toolbarButton]) {
        control.focus();
        expect(fireEvent.keyDown(control, { key: 'End' })).toBe(true);
        expect(document.activeElement).toBe(control);
      }
    });

    it('moves between rows with the vertical arrow keys on action buttons in the cells', () => {
      const { getAllByRole } = renderGrid();
      const cells = getAllByRole('gridcell');
      const headers = getAllByRole('columnheader');

      for (const type of ['button', 'submit', 'reset']) {
        const action = Object.assign(cells[0].ownerDocument.createElement('input'), { type });
        cells[0].appendChild(action);
        action.focus();
        expect(fireEvent.keyDown(action, { key: 'ArrowUp' })).toBe(false);
        expect(document.activeElement).toBe(headers[0]);
        action.remove();
      }
    });

    it('leaves the vertical arrow keys to nested focusgroups and opted-out elements in the cells', () => {
      const { getAllByRole } = renderGrid();
      const cell = getAllByRole('gridcell')[2];
      const doc = cell.ownerDocument;
      const toolbar = doc.createElement('div');
      toolbar.setAttribute('focusgroup', 'toolbar block');
      const toolbarButton = doc.createElement('button');
      toolbar.appendChild(toolbarButton);
      const optedOutButton = doc.createElement('button');
      optedOutButton.setAttribute('focusgroup', 'none');
      const optedOutWrapper = doc.createElement('div');
      optedOutWrapper.setAttribute('focusgroup', 'none');
      const wrappedButton = doc.createElement('button');
      optedOutWrapper.appendChild(wrappedButton);
      cell.append(toolbar, optedOutButton, optedOutWrapper);

      for (const control of [toolbarButton, optedOutButton, wrappedButton]) {
        for (const key of ['ArrowUp', 'ArrowDown']) {
          control.focus();
          expect(fireEvent.keyDown(control, { key })).toBe(true);
          expect(document.activeElement).toBe(control);
        }
      }
    });

    it('moves past nested focusgroups and opted-out elements in the cells with the vertical arrow keys and End', () => {
      const { getAllByRole } = renderGrid();
      const cells = getAllByRole('gridcell');
      const doc = cells[3].ownerDocument;
      // Like a cell with `focusMode="none"`, the cell itself is not focusable
      cells[3].removeAttribute('tabindex');
      const optedOutButton = doc.createElement('button');
      optedOutButton.setAttribute('focusgroup', 'none');
      const optedOutWrapper = doc.createElement('div');
      optedOutWrapper.setAttribute('focusgroup', 'none');
      optedOutWrapper.appendChild(doc.createElement('button'));
      const toolbar = doc.createElement('div');
      toolbar.setAttribute('focusgroup', 'toolbar');
      toolbar.appendChild(doc.createElement('button'));
      const ownedButton = doc.createElement('button');
      cells[3].append(optedOutButton, optedOutWrapper, toolbar, ownedButton);

      cells[1].focus();
      expect(fireEvent.keyDown(cells[1], { key: 'ArrowDown' })).toBe(false);
      expect(document.activeElement).toBe(ownedButton);
      expect(fireEvent.keyDown(ownedButton, { key: 'ArrowDown' })).toBe(false);
      expect(document.activeElement).toBe(cells[5]);

      cells[2].focus();
      expect(fireEvent.keyDown(cells[2], { key: 'End' })).toBe(false);
      expect(document.activeElement).toBe(ownedButton);
    });

    it('leaves the keys of the cell focus mode to cells that opt out, and keeps Home and End from moving past the current cell', () => {
      const { getAllByRole } = renderGrid();
      const cells = getAllByRole('gridcell');
      cells[3].setAttribute('focusgroup', 'none');

      for (const key of ['Home', 'End', 'ArrowUp', 'ArrowDown']) {
        cells[3].focus();
        expect(fireEvent.keyDown(cells[3], { key })).toBe(true);
        expect(document.activeElement).toBe(cells[3]);
      }

      cells[2].focus();
      expect(fireEvent.keyDown(cells[2], { key: 'End' })).toBe(false);
      expect(document.activeElement).toBe(cells[2]);
    });

    it('moves only to the elements that the grid owns with Ctrl+Home and Ctrl+End, also from the elements it does not own', () => {
      const { getAllByRole } = renderGrid();
      const cells = getAllByRole('gridcell');
      const headers = getAllByRole('columnheader');
      const optedOutButton = cells[5].ownerDocument.createElement('button');
      optedOutButton.setAttribute('focusgroup', 'none');
      cells[5].appendChild(optedOutButton);
      // Like a cell with `focusMode="none"`, the cell itself is not focusable
      cells[5].removeAttribute('tabindex');
      headers[0].setAttribute('focusgroup', 'none');

      cells[2].focus();
      expect(fireEvent.keyDown(cells[2], { key: 'End', ctrlKey: true })).toBe(false);
      expect(document.activeElement).toBe(cells[4]);

      optedOutButton.focus();
      expect(fireEvent.keyDown(optedOutButton, { key: 'Home', ctrlKey: true })).toBe(false);
      expect(document.activeElement).toBe(headers[1]);
    });

    it('moves focus once with the arrow keys and Home and End in a shadow root', () => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const shadowRoot = host.attachShadow({ mode: 'open' });
      const container = document.createElement('div');
      shadowRoot.appendChild(container);
      const { getAllByRole, unmount } = render(
        <DataGrid items={items} columns={columns} aria-label="People">
          <DataGridBody<Item>>
            {({ item, rowId }) => (
              <DataGridRow<Item> key={rowId}>
                {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
              </DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>,
        { container },
      );
      const cells = getAllByRole('gridcell');
      const focusedCell = () => shadowRoot.activeElement;

      cells[1].focus();
      expect(fireEvent.keyDown(cells[1], { key: 'ArrowDown' })).toBe(false);
      expect(focusedCell()).toBe(cells[3]);
      expect(fireEvent.keyDown(cells[3], { key: 'Home' })).toBe(false);
      expect(focusedCell()).toBe(cells[2]);
      expect(fireEvent.keyDown(cells[2], { key: 'End' })).toBe(false);
      expect(focusedCell()).toBe(cells[3]);
      expect(fireEvent.keyDown(cells[3], { key: 'End', ctrlKey: true })).toBe(false);
      expect(focusedCell()).toBe(cells[5]);
      expect(fireEvent.keyDown(cells[5], { key: 'Home', ctrlKey: true })).toBe(false);
      expect(focusedCell()).toBe(cells[0]);

      unmount();
      host.remove();
    });

    it('opts the generated resize handles out of the focusgroup, also when the header row forwards their props', () => {
      const { container } = render(
        <DataGrid items={items} columns={columns} aria-label="People" resizableColumns>
          <DataGridHeader>
            <DataGridRow>
              {({ renderHeaderCell, columnId }, dataGrid) => (
                <DataGridHeaderCell {...dataGrid.columnSizing_unstable.getTableHeaderCellProps(columnId)}>
                  {renderHeaderCell()}
                </DataGridHeaderCell>
              )}
            </DataGridRow>
          </DataGridHeader>
          <DataGridBody<Item>>
            {({ item, rowId }) => (
              <DataGridRow<Item> key={rowId}>
                {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
              </DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>,
      );

      const handles = container.querySelectorAll('[role="columnheader"] [role="separator"]');
      // the last column fits the grid and has no handle
      expect(handles).toHaveLength(columns.length - 1);
      handles.forEach(handle => expect(handle).toHaveAttribute('focusgroup', 'none'));
    });

    it('leaves the horizontal arrow keys to the focusgroup', () => {
      const { getAllByRole } = renderGrid();
      const cells = getAllByRole('gridcell');

      cells[0].focus();
      expect(fireEvent.keyDown(cells[0], { key: 'ArrowRight' })).toBe(true);
      expect(document.activeElement).toBe(cells[0]);
    });

    it('stops the horizontal arrow keys at the edges of a row, so that the focusgroup does not leave it', () => {
      const onKeyDown = jest.fn();
      const onKeyDownCapture = jest.fn();
      const { getAllByRole, getByRole } = renderGrid({ onKeyDown, onKeyDownCapture });
      const cells = getAllByRole('gridcell');
      const defaultPreventedOnGrid: boolean[] = [];
      getByRole('grid').addEventListener('keydown', event => defaultPreventedOnGrid.push(event.defaultPrevented));

      // last cell of the first row and first cell of the second row
      expect(fireEvent.keyDown(cells[1], { key: 'ArrowRight' })).toBe(false);
      expect(fireEvent.keyDown(cells[2], { key: 'ArrowLeft' })).toBe(false);
      expect(defaultPreventedOnGrid).toEqual([true, true]);
      expect(onKeyDown).toHaveBeenCalledTimes(2);
      expect(onKeyDownCapture).toHaveBeenCalledTimes(2);
    });

    it('uses the visual row edges in right-to-left layouts', () => {
      const { getAllByRole } = renderGrid();
      const cells = getAllByRole('gridcell');
      cells[0].style.direction = 'rtl';
      cells[1].style.direction = 'rtl';

      expect(fireEvent.keyDown(cells[0], { key: 'ArrowRight' })).toBe(false);
      expect(fireEvent.keyDown(cells[1], { key: 'ArrowLeft' })).toBe(false);
      expect(fireEvent.keyDown(cells[0], { key: 'ArrowLeft' })).toBe(true);
    });

    it('ignores hidden and focusgroup-excluded items when finding a row edge', () => {
      const { getAllByRole } = renderGrid();
      const cells = getAllByRole('gridcell');

      cells[1].hidden = true;
      expect(fireEvent.keyDown(cells[0], { key: 'ArrowRight' })).toBe(false);
      cells[1].hidden = false;
      cells[1].setAttribute('focusgroup', 'none');
      expect(fireEvent.keyDown(cells[0], { key: 'ArrowRight' })).toBe(false);
    });

    it('leaves horizontal keys to text inputs and does not intercept them in row focus mode', () => {
      const { getAllByRole, unmount } = renderGrid();
      const cells = getAllByRole('gridcell');
      const input = cells[1].ownerDocument.createElement('input');
      cells[1].appendChild(input);

      expect(fireEvent.keyDown(input, { key: 'ArrowRight' })).toBe(true);
      expect(fireEvent.keyDown(cells[1], { key: 'ArrowRight', shiftKey: true })).toBe(true);
      unmount();

      const rowGrid = renderGrid({ focusMode: 'row_unstable' });
      expect(fireEvent.keyDown(rowGrid.getAllByRole('gridcell')[1], { key: 'ArrowRight' })).toBe(true);
    });

    it('leaves the keys of editable cells to them, and calls the consumer key handlers once', () => {
      const onKeyDown = jest.fn();
      const onKeyDownCapture = jest.fn();
      const { getAllByRole } = renderGrid({ onKeyDown, onKeyDownCapture });
      const cells = getAllByRole('gridcell');
      // jsdom does not implement editing hosts
      Object.defineProperty(cells[0], 'isContentEditable', { value: true });

      cells[0].focus();
      expect(fireEvent.keyDown(cells[0], { key: 'End' })).toBe(true);
      expect(fireEvent.keyDown(cells[0], { key: 'ArrowDown' })).toBe(true);
      expect(document.activeElement).toBe(cells[0]);
      expect(onKeyDown).toHaveBeenCalledTimes(2);
      expect(onKeyDownCapture).toHaveBeenCalledTimes(2);
    });

    it('adds no keyboard navigation in the none focus mode, and still calls the consumer key handlers', () => {
      const onKeyDown = jest.fn();
      const onKeyDownCapture = jest.fn();
      const { getAllByRole } = render(
        <DataGrid
          items={items}
          columns={columns}
          aria-label="People"
          focusMode="none"
          onKeyDown={onKeyDown}
          onKeyDownCapture={onKeyDownCapture}
        >
          <DataGridBody<Item>>
            {({ item, rowId }) => (
              <DataGridRow<Item> key={rowId}>
                {({ renderCell }) => (
                  <DataGridCell>
                    <button>{renderCell(item)}</button>
                  </DataGridCell>
                )}
              </DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>,
      );
      const [first, , , , , last] = getAllByRole('button');

      first.focus();
      expect(fireEvent.keyDown(first, { key: 'End', ctrlKey: true })).toBe(true);
      expect(fireEvent.keyDown(first, { key: 'ArrowDown' })).toBe(true);
      expect(fireEvent.keyDown(last, { key: 'ArrowRight' })).toBe(true);
      expect(document.activeElement).toBe(first);
      expect(onKeyDown).toHaveBeenCalledTimes(3);
      expect(onKeyDownCapture).toHaveBeenCalledTimes(3);
    });
  });

  it('forwards refs to the generic body and rows', () => {
    const bodyRef = React.createRef<HTMLDivElement>();
    const rowRef = React.createRef<HTMLDivElement>();
    render(
      <DataGrid items={items.slice(0, 1)} columns={columns} aria-label="People">
        <DataGridBody<Item> ref={bodyRef}>
          {({ item, rowId }) => (
            <DataGridRow<Item> key={rowId} ref={rowRef}>
              {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>,
    );

    expect(bodyRef.current).toHaveAttribute('role', 'rowgroup');
    expect(rowRef.current).toHaveAttribute('role', 'row');
  });

  // Also a type test: the hook used to accept only the props of a body of unknown items
  it('accepts the typed props of a custom body in the body hook', () => {
    const CustomBody = React.forwardRef<HTMLElement, DataGridBodyProps<Item>>((props, ref) =>
      renderDataGridBody(useDataGridBody(props, ref)),
    );
    const typedBodyProps: DataGridBodyProps<Item> = {
      children: ({ item, rowId }) => (
        <DataGridRow<Item> key={rowId}>
          {({ columnId }) => <DataGridCell>{columnId === 'name' ? item.name.toUpperCase() : item.age}</DataGridCell>}
        </DataGridRow>
      ),
    };

    const { getAllByRole } = render(
      <DataGrid items={items.slice(0, 1)} columns={columns} aria-label="People">
        <CustomBody {...typedBodyProps} />
      </DataGrid>,
    );

    expect(getAllByRole('gridcell').map(cell => cell.textContent)).toEqual(['CHARLIE', '30']);
  });

  // Also a type test: the cell render function and the state of the row used to type the context with the focus modes
  // of the styled grid, which the headless grid does not accept
  it('passes the context of the headless grid to the cell render functions and the state of the rows', () => {
    const toFocusMode = (dataGrid: DataGridContextValue): DataGridProps['focusMode'] => dataGrid.focusMode;
    const focusModes = new Set<DataGridProps['focusMode']>();
    const HeaderRow = React.forwardRef<HTMLElement, DataGridRowProps>((props, ref) => {
      const state: DataGridRowState = useDataGridRow(props, ref);
      focusModes.add(toFocusMode(state.dataGridContextValue));
      return renderDataGridRow(state);
    });
    const renderCellOf =
      (item: Item): CellRenderFunction<Item> =>
      ({ renderCell }, dataGrid) => {
        focusModes.add(toFocusMode(dataGrid));
        return <DataGridCell>{renderCell(item)}</DataGridCell>;
      };

    render(
      <DataGrid items={items.slice(0, 1)} columns={columns} aria-label="People" focusMode="row_unstable">
        <DataGridHeader>
          <HeaderRow>
            {({ renderHeaderCell }, dataGrid) => {
              focusModes.add(toFocusMode(dataGrid));
              return <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>;
            }}
          </HeaderRow>
        </DataGridHeader>
        <DataGridBody<Item>>
          {({ item, rowId }) => <DataGridRow<Item> key={rowId}>{renderCellOf(item)}</DataGridRow>}
        </DataGridBody>
      </DataGrid>,
    );

    expect([...focusModes]).toEqual(['row_unstable']);
  });

  describe('sorting', () => {
    it('sorts rows when a sortable header cell is clicked and exposes the sort state', () => {
      const { container, getByRole } = renderGrid({ sortable: true });
      const nameHeader = getByRole('columnheader', { name: 'Name' });
      const ageHeader = getByRole('columnheader', { name: 'Age' });

      expect(getByRole('grid')).toHaveAttribute('data-sortable');
      expect(nameHeader).toHaveAttribute('data-sortable');
      expect(nameHeader).not.toHaveAttribute('data-sort-direction');
      // a column without a compare function is not sortable
      expect(ageHeader).not.toHaveAttribute('data-sortable');
      expect(bodyRowNames(container)).toEqual(['Charlie', 'Alice', 'Bob']);

      fireEvent.click(nameHeader);
      expect(nameHeader).toHaveAttribute('data-sort-direction', 'ascending');
      expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
      expect(bodyRowNames(container)).toEqual(['Alice', 'Bob', 'Charlie']);

      fireEvent.click(nameHeader);
      expect(nameHeader).toHaveAttribute('data-sort-direction', 'descending');
      expect(bodyRowNames(container)).toEqual(['Charlie', 'Bob', 'Alice']);
    });

    it('does not sort when the grid is not sortable', () => {
      const { container, getByRole } = renderGrid();
      const nameHeader = getByRole('columnheader', { name: 'Name' });

      fireEvent.click(nameHeader);

      expect(nameHeader).not.toHaveAttribute('data-sortable');
      expect(nameHeader).not.toHaveAttribute('data-sort-direction');
      expect(bodyRowNames(container)).toEqual(['Charlie', 'Alice', 'Bob']);
    });

    it('makes the sort button, not the header cell, the focus target', () => {
      const { getByRole } = renderGrid({ sortable: true });

      expect(getByRole('columnheader', { name: 'Name' })).not.toHaveAttribute('tabindex');
      expect(getByRole('button', { name: 'Name' }).tabIndex).toBe(0);
    });
  });

  describe('selection', () => {
    it('exposes the selection mode and selects rows on click', () => {
      const onSelectionChange = jest.fn();
      const { getByRole, getAllByRole } = renderGrid({ selectionMode: 'multiselect', onSelectionChange });
      const rows = getAllByRole('row');

      expect(getByRole('grid')).toHaveAttribute('data-selection-mode', 'multiselect');
      expect(rows[1]).not.toHaveAttribute('data-selected');
      expect(rows[1]).toHaveAttribute('aria-selected', 'false');

      fireEvent.click(rows[1]);
      expect(rows[1]).toHaveAttribute('data-selected');
      expect(rows[1]).toHaveAttribute('aria-selected', 'true');
      expect(onSelectionChange).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ selectedItems: new Set([0]) }),
      );

      fireEvent.click(rows[1]);
      expect(rows[1]).not.toHaveAttribute('data-selected');
    });

    it('never marks the header row as selected', () => {
      const { getAllByRole } = renderGrid({ selectionMode: 'multiselect' });
      const [headerRow] = getAllByRole('row');

      fireEvent.click(headerRow);

      expect(headerRow).toHaveAttribute('data-header-row');
      expect(headerRow).not.toHaveAttribute('data-selected');
    });

    it('toggles a selectable row with the Space key', () => {
      const { getAllByRole } = renderGrid({ selectionMode: 'multiselect', focusMode: 'row_unstable' });
      const row = getAllByRole('row')[1];

      fireEvent.keyDown(row, { key: ' ' });
      expect(row).toHaveAttribute('data-selected');
    });

    it('keeps a single selected row in single-select mode, with radio indicators', () => {
      const { getByRole, getAllByRole } = renderGrid({ selectionMode: 'single' });
      const rows = getAllByRole('row');

      expect(getByRole('grid')).toHaveAttribute('data-selection-mode', 'single');
      expect(getAllByRole('radio')).toHaveLength(3);

      fireEvent.click(rows[1]);
      fireEvent.click(rows[2]);

      expect(rows[1]).not.toHaveAttribute('data-selected');
      expect(rows[2]).toHaveAttribute('data-selected');
      expect(rows[2].querySelector('[data-selection-type="radio"]')).toHaveAttribute('data-checked');
    });

    it('toggles all rows from the header selection cell, going through the mixed state', () => {
      const { getAllByRole, getByRole } = renderGrid({ selectionMode: 'multiselect' });
      const header = () => getByRole('checkbox', { name: 'Select all' }) as HTMLInputElement;
      const headerCell = () => header().closest('[role="gridcell"]') as HTMLElement;

      expect(headerCell()).not.toHaveAttribute('data-checked');

      fireEvent.click(getAllByRole('row')[1]);
      expect(header().indeterminate).toBe(true);
      expect(headerCell()).toHaveAttribute('data-checked', 'mixed');

      fireEvent.click(header());
      expect(headerCell()).toHaveAttribute('data-checked', '');
      expect(
        getAllByRole('row')
          .slice(1)
          .every(row => row.hasAttribute('data-selected')),
      ).toBe(true);

      fireEvent.click(header());
      expect(headerCell()).not.toHaveAttribute('data-checked');
      expect(getAllByRole('row').some(row => row.hasAttribute('data-selected'))).toBe(false);
    });

    it('keeps the empty header selection cell inert in single-select mode', () => {
      const onClick = jest.fn();
      const onSelectionChange = jest.fn();
      const { getAllByRole } = render(
        <DataGrid
          items={items}
          columns={columns}
          aria-label="People"
          selectionMode="single"
          onSelectionChange={onSelectionChange}
        >
          <DataGridHeader>
            <DataGridRow selectionCell={{ onClick }}>
              {({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}
            </DataGridRow>
          </DataGridHeader>
        </DataGrid>,
      );
      const headerSelectionCell = getAllByRole('gridcell')[0];

      expect(headerSelectionCell).toHaveAttribute('data-selection-type', 'radio');
      expect(() => fireEvent.click(headerSelectionCell)).not.toThrow();
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(onSelectionChange).not.toHaveBeenCalled();
    });

    describe('the checkbox indicator of the header', () => {
      const renderHeader = (
        selectionMode: 'single' | 'multiselect',
        selectionCell: DataGridRowProps['selectionCell'],
      ) =>
        render(
          <DataGrid items={items} columns={columns} aria-label="People" selectionMode={selectionMode}>
            <DataGridHeader>
              <DataGridRow selectionCell={selectionCell}>
                {({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}
              </DataGridRow>
            </DataGridHeader>
          </DataGrid>,
        );
      const expectEmptyRadioHeaderCell = (result: ReturnType<typeof renderHeader>) => {
        const headerSelectionCell = result.getAllByRole('gridcell')[0];
        expect(headerSelectionCell).toHaveAttribute('data-selection-type', 'radio');
        expect(headerSelectionCell).toBeEmptyDOMElement();
        expect(result.queryByRole('checkbox')).toBeNull();
        expect(result.queryByRole('radio')).toBeNull();
      };

      it('is rendered in multiselect mode', () => {
        expect(
          renderHeader('multiselect', { checkboxIndicator: { 'aria-label': 'Select all rows' } }).getByRole(
            'checkbox',
            {
              name: 'Select all rows',
            },
          ),
        ).toBeInTheDocument();
      });

      it('is not rendered in single-select mode even when supplied explicitly', () => {
        expectEmptyRadioHeaderCell(renderHeader('single', { checkboxIndicator: { 'aria-label': 'Select all rows' } }));
      });
    });

    it('renders no selection cells and no aria-selected without a selection mode', () => {
      const { getByRole, getAllByRole, queryAllByRole } = renderGrid();

      expect(getByRole('grid')).not.toHaveAttribute('data-selection-mode');
      expect(queryAllByRole('checkbox')).toHaveLength(0);
      expect(getAllByRole('row')[1]).not.toHaveAttribute('aria-selected');
    });

    it('does not let consumer props override the reserved attributes', () => {
      const { getByRole } = render(
        <DataGrid items={items} columns={columns} aria-label="People" data-focus-mode="nope" data-selection-mode="nope">
          <DataGridBody<Item>>{() => null}</DataGridBody>
        </DataGrid>,
      );

      expect(getByRole('grid')).toHaveAttribute('data-focus-mode', 'cell');
      expect(getByRole('grid')).not.toHaveAttribute('data-selection-mode');
    });
  });
});
