import * as React from 'react';
import type { JSXElement } from '@fluentui/react-utilities';
import type { TableColumnDefinition } from '@fluentui/react-table';
import {
  DataGrid,
  DataGridHeader,
  DataGridRow,
  createTableColumn,
  DataGridCell,
  DataGridBody,
  DataGridHeaderCell,
  tableResizeHandleClassNames,
} from '@fluentui/react-table';
import { mount as mountBase } from '@fluentui/scripts-cypress';
import { FluentProvider } from '@fluentui/react-provider';
import { teamsLightTheme } from '@fluentui/react-theme';

interface Item {
  first: string;
  second: string;
  third: string;
}

const testColumns: TableColumnDefinition<Item>[] = [
  createTableColumn({ columnId: 'first', renderHeaderCell: () => 'header-1', renderCell: item => item.first }),
  createTableColumn({ columnId: 'second', renderHeaderCell: () => 'header-2', renderCell: item => item.second }),
  createTableColumn({ columnId: 'third', renderHeaderCell: () => 'header-3', renderCell: item => item.third }),
];

const testItems: Item[] = [
  { first: '1-1', second: '1-2', third: '1-3' },
  { first: '2-1', second: '2-2', third: '2-3' },
  { first: '3-1', second: '3-2', third: '3-3' },
  { first: '4-1', second: '4-2', third: '4-3' },
  { first: '5-1', second: '5-2', third: '5-3' },
  { first: '6-1', second: '6-2', third: '6-3' },
  { first: '7-1', second: '7-2', third: '7-3' },
];

const mount = (element: JSXElement) => {
  mountBase(<FluentProvider theme={teamsLightTheme}>{element}</FluentProvider>);
};

describe('DataGrid', () => {
  const Example = () => (
    <DataGrid items={testItems} columns={testColumns}>
      <DataGridHeader>
        <DataGridRow<Item>>{({ renderHeaderCell }) => <DataGridCell>{renderHeaderCell()}</DataGridCell>}</DataGridRow>
      </DataGridHeader>
      <DataGridBody<Item>>
        {({ item }) => (
          <DataGridRow<Item>>{({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}</DataGridRow>
        )}
      </DataGridBody>
    </DataGrid>
  );

  it('should move focus with arrow keys', () => {
    mount(<Example />);

    cy.contains('header-1').click();
    cy.focused().should('have.text', 'header-1').realPress('ArrowRight');
    cy.focused().should('have.text', 'header-2').realPress('ArrowLeft');
    cy.focused().should('have.text', 'header-1').realPress('ArrowDown');
    cy.focused().should('have.text', '1-1').realPress('ArrowRight');
    cy.focused().should('have.text', '1-2').realPress('ArrowLeft');
    cy.focused().should('have.text', '1-1').realPress('ArrowUp');
    cy.focused().should('have.text', 'header-1');
  });

  it('should move focus to last cell with End', () => {
    mount(<Example />);

    cy.contains('1-1').click().realPress('End');
    cy.focused().should('have.text', '1-3');
  });

  it('should move focus to first cell with Home', () => {
    mount(<Example />);

    cy.contains('1-3').click().realPress('Home');
    cy.focused().should('have.text', '1-1');
  });

  it('should move focus to last cell with End', () => {
    mount(<Example />);

    cy.contains('1-1').click().realPress('End');
    cy.focused().should('have.text', '1-3');
  });

  it('should move focus to first cell with Home', () => {
    mount(<Example />);

    cy.contains('1-3').click().realPress('Home');
    cy.focused().should('have.text', '1-1');
  });

  it('should move to first cell in first row with CTRL+Home', () => {
    mount(<Example />);

    cy.contains('4-1').click().realPress(['Control', 'Home']);
    cy.focused().should('have.text', 'header-1');
  });

  it('should move to last cell in last row with CTRL+Home', () => {
    mount(<Example />);

    cy.contains('4-1').click().realPress(['Control', 'End']);
    cy.focused().should('have.text', '7-3');
  });

  it('should use focusable group for cells', () => {
    const NestedFocusableExample = () => (
      <DataGrid items={testItems} columns={testColumns}>
        <DataGridHeader>
          <DataGridRow<Item>>{({ renderHeaderCell }) => <DataGridCell>{renderHeaderCell()}</DataGridCell>}</DataGridRow>
        </DataGridHeader>
        <DataGridBody<Item>>
          {({ item }) => (
            <DataGridRow<Item>>
              {({ renderCell }) => (
                <DataGridCell focusMode="group">
                  <button>{renderCell(item)}-1</button>
                  <button>{renderCell(item)}-2</button>
                </DataGridCell>
              )}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>
    );
    mount(<NestedFocusableExample />);

    cy.contains('header-1').click().realPress('ArrowDown');
    cy.focused().contains('1-1-11-1-2').focus().realPress('Enter');
    cy.focused().should('have.text', '1-1-1').realPress('Tab');
    cy.focused().should('have.text', '1-1-2').realPress('Tab');
    cy.focused().should('have.text', '1-1-1').realPress('ArrowDown');
    cy.focused().should('have.text', '1-1-1').realPress('ArrowUp');
    cy.focused().should('have.text', '1-1-1').realPress('ArrowLeft');
    cy.focused().should('have.text', '1-1-1').realPress('ArrowRight');
    cy.focused().should('have.text', '1-1-1').realPress('Escape');
    cy.focused().should('have.text', '1-1-11-1-2').realPress('ArrowRight');
    cy.focused().should('have.text', '1-2-11-2-2');
  });

  it('should navigate in composite mode', () => {
    const CompositeExample = () => (
      <>
        <button>Before</button>
        <DataGrid items={testItems} focusMode="composite" columns={testColumns}>
          <DataGridHeader>
            <DataGridRow<Item>>
              {({ renderHeaderCell }) => <DataGridCell>{renderHeaderCell()}</DataGridCell>}
            </DataGridRow>
          </DataGridHeader>
          <DataGridBody<Item>>
            {({ item }) => (
              <DataGridRow<Item>>{({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}</DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>
        <button>After</button>
      </>
    );
    mount(<CompositeExample />);

    cy.contains('header-1').click().realPress('ArrowRight');
    cy.focused().should('have.text', 'header-2').realPress('ArrowDown');
    cy.focused().should('have.attr', 'role', 'row').realPress('ArrowRight');
    cy.focused().should('have.text', '1-1').should('have.attr', 'role', 'gridcell').realPress('ArrowRight');
    cy.focused().should('have.text', '1-2').should('have.attr', 'role', 'gridcell').realPress('ArrowDown');
    cy.focused().should('have.attr', 'role', 'row').realPress('ArrowRight');
    cy.focused().should('have.text', '2-1').should('have.attr', 'role', 'gridcell').realPress('ArrowLeft');
    cy.focused().should('have.attr', 'role', 'row').should('have.text', '2-12-22-3').realPress('ArrowRight');
    cy.focused().should('have.text', '2-1').should('have.attr', 'role', 'gridcell').realPress('Tab');
    cy.focused().should('have.text', 'After').realPress(['Shift', 'Tab']);
    cy.focused().should('have.attr', 'role', 'row').should('have.text', '2-12-22-3').realPress('PageUp');
    cy.focused().should('have.text', 'header-1').should('have.attr', 'role', 'gridcell').realPress('ArrowRight');
    cy.focused().should('have.text', 'header-2').realPress('ArrowRight');
    cy.focused().should('have.text', 'header-3').should('have.attr', 'role', 'gridcell').realPress(['Shift', 'Tab']);
    cy.focused().should('have.text', 'Before');
  });

  it("should set tabIndex -1 for cell focusMode 'none'", () => {
    const columns = [
      ...testColumns,
      createTableColumn({
        columnId: 'action',
        renderHeaderCell: () => 'action',
        renderCell: () => <button>action</button>,
      }),
    ];
    const CompositeExample = () => (
      <>
        <button>Before</button>
        <DataGrid items={testItems} columns={columns}>
          <DataGridHeader>
            <DataGridRow<Item>>
              {({ renderHeaderCell }) => <DataGridCell>{renderHeaderCell()}</DataGridCell>}
            </DataGridRow>
          </DataGridHeader>
          <DataGridBody<Item>>
            {({ item }) => (
              <DataGridRow<Item>>
                {({ renderCell, columnId }) => (
                  <DataGridCell focusMode={columnId === 'action' ? 'none' : 'cell'}>{renderCell(item)}</DataGridCell>
                )}
              </DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>
        <button>After</button>
      </>
    );
    mount(<CompositeExample />);

    cy.contains('header-1').click().realPress('ArrowRight');
    cy.realPress('ArrowRight');
    cy.realPress('ArrowRight');
    cy.realPress('ArrowRight');
    cy.realPress('ArrowDown');
    cy.focused().should('have.text', 'action').should('have.prop', 'tagName', 'BUTTON');
    cy.realPress('ArrowDown');
    cy.focused().should('have.text', 'action').should('have.prop', 'tagName', 'BUTTON');
    cy.realPress('ArrowLeft');
    cy.focused().should('have.text', '2-3');
    cy.realPress('ArrowRight');
    cy.focused().should('have.text', 'action').should('have.prop', 'tagName', 'BUTTON');
  });

  describe('Column resizing', () => {
    beforeEach(() => {
      cy.viewport(900, 600);
    });

    const validateHeaderWidth = (columnId: string, width: number) => {
      cy.get('div')
        .contains(columnId)
        .should(el => expect(el.width()).eq(width));
    };

    it('renders ideal column widths', () => {
      const columnSizingOptions = {
        first: {
          idealWidth: 150,
          minWidth: 70,
        },
        second: {
          idealWidth: 160,
          minWidth: 80,
        },
        third: {
          idealWidth: 170,
          minWidth: 90,
        },
      };
      const ResizableDataGrid = () => (
        <DataGrid items={testItems} columns={testColumns} resizableColumns columnSizingOptions={columnSizingOptions}>
          <DataGridHeader>
            <DataGridRow<Item>>
              {({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}
            </DataGridRow>
          </DataGridHeader>
          <DataGridBody<Item>>
            {({ item }) => (
              <DataGridRow<Item>>
                {({ renderCell, columnId }) => (
                  <DataGridCell focusMode={columnId === 'action' ? 'none' : 'cell'}>{renderCell(item)}</DataGridCell>
                )}
              </DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>
      );

      mount(<ResizableDataGrid />);

      // Ideal widths
      validateHeaderWidth('header-1', 150);
      validateHeaderWidth('header-2', 160);
      validateHeaderWidth('header-3', 526); // this is ideal + rest of the space

      // Minimum widths
      cy.viewport(200, 600);
      validateHeaderWidth('header-1', 70);
      validateHeaderWidth('header-2', 80);
      validateHeaderWidth('header-3', 90);

      // growing
      cy.viewport(400, 600);

      validateHeaderWidth('header-1', 150);
      validateHeaderWidth('header-2', 96);
      validateHeaderWidth('header-3', 90);

      // Ideal widths again
      cy.viewport(900, 600);
      validateHeaderWidth('header-1', 150);
      validateHeaderWidth('header-2', 160);
      validateHeaderWidth('header-3', 526);
    });
  });

  describe('Resize handle of the last column', () => {
    const columnSizingOptions = {
      first: { defaultWidth: 200, minWidth: 100 },
      second: { defaultWidth: 200, minWidth: 100 },
      third: { defaultWidth: 200, minWidth: 100 },
    };

    // The container is narrower than the three columns, so it scrolls horizontally
    const ScrollingDataGrid = () => (
      <div data-testid="container" style={{ width: 400, overflowX: 'auto' }}>
        <DataGrid
          items={testItems}
          columns={testColumns}
          resizableColumns
          columnSizingOptions={columnSizingOptions}
          resizableColumnsOptions={{ autoFitColumns: false }}
        >
          <DataGridHeader>
            <DataGridRow<Item>>
              {({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}
            </DataGridRow>
          </DataGridHeader>
          <DataGridBody<Item>>
            {({ item }) => (
              <DataGridRow<Item>>{({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}</DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>
      </div>
    );

    const handleSelector = `.${tableResizeHandleClassNames.root}`;

    it('ends the scroll range of the container at the last column', () => {
      mount(<ScrollingDataGrid />);

      cy.get(handleSelector).should('have.length', 3);
      cy.get('[data-testid="container"]').should($container => {
        const container = $container[0];
        const grid = $container.find('[role="grid"]')[0];

        // Positive control: the grid is wider than the container, so the container scrolls
        expect(grid.offsetWidth).to.be.greaterThan(container.clientWidth);
        expect(container.clientWidth).to.eq(400);
        expect(container.scrollWidth).to.be.greaterThan(container.clientWidth);

        expect(container.scrollWidth).to.eq(grid.offsetWidth);
      });
    });

    it('keeps the handle of the last column inside its column and the other handles on the column edges', () => {
      mount(<ScrollingDataGrid />);

      cy.get(handleSelector).should('have.length', 3);
      cy.get('[data-testid="container"]').should($container => {
        const headerCells = $container.find('[role="columnheader"]').toArray();
        const handles = $container.find(handleSelector).toArray();
        expect(headerCells).to.have.length(3);
        expect(handles).to.have.length(3);

        // Positive control: the handle of a column that has a neighbor straddles the column edge, and its line
        // is on that edge
        const firstCellRight = headerCells[0].getBoundingClientRect().right;
        const firstHandle = handles[0].getBoundingClientRect();
        expect(firstHandle.width).to.eq(16);
        expect(firstHandle.right).to.eq(firstCellRight + 8);
        expect(getComputedStyle(handles[0], '::after').left).to.eq('8px');

        // The handle of the last column is inside its column and its line is on the right edge of the column
        const lastCellRight = headerCells[2].getBoundingClientRect().right;
        const lastHandle = handles[2].getBoundingClientRect();
        expect(lastHandle.right).to.be.at.most(lastCellRight);
        expect(lastHandle.width).to.eq(8);
        expect(getComputedStyle(handles[2], '::after').left).to.eq('7px');
      });
    });

    it('ends the scroll range of the container at the last column in a right-to-left layout', () => {
      mount(
        <FluentProvider dir="rtl">
          <ScrollingDataGrid />
        </FluentProvider>,
      );

      cy.get(handleSelector).should('have.length', 3);
      cy.get('[data-testid="container"]').should($container => {
        const container = $container[0];
        const grid = $container.find('[role="grid"]')[0];
        const lastCellLeft = $container.find('[role="columnheader"]')[2].getBoundingClientRect().left;
        const lastHandleLeft = $container.find(handleSelector)[2].getBoundingClientRect().left;

        // Positive control: the grid is wider than the container, so the container scrolls
        expect(container.scrollWidth).to.be.greaterThan(container.clientWidth);

        expect(container.scrollWidth).to.eq(grid.offsetWidth);
        expect(lastHandleLeft).to.be.at.least(lastCellLeft);
      });
    });
  });
});
