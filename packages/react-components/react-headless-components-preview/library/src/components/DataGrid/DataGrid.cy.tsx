import * as React from 'react';
import { createPortal } from 'react-dom';
import { mount as mountBase } from '@fluentui/scripts-cypress';
import { polyfillBodyAndObserve, supportsFocusGroup } from '@microsoft/focusgroup-polyfill';
import { createTableColumn } from '@fluentui/react-table';
import type { JSXElement } from '@fluentui/react-utilities';

import { Provider } from '../Provider';
import { DataGrid } from './DataGrid';
import { DataGridBody } from './DataGridBody/DataGridBody';
import { DataGridCell } from './DataGridCell/DataGridCell';
import { DataGridHeader } from './DataGridHeader/DataGridHeader';
import { DataGridHeaderCell } from './DataGridHeaderCell/DataGridHeaderCell';
import type { DataGridHeaderCellProps } from './DataGridHeaderCell/DataGridHeaderCell.types';
import { DataGridRow } from './DataGridRow/DataGridRow';
import { Toolbar } from '../Toolbar';
import { ToolbarButton } from '../Toolbar/ToolbarButton';

polyfillBodyAndObserve();

const mount = (element: JSXElement) => {
  mountBase(<Provider>{element}</Provider>);
  // The focusgroup polyfill sets up the focusgroups of the grids in an animation frame after they mount.
  // Native focusgroup support makes the polyfill a no-op, so there are no polyfill markers to wait for.
  if (!supportsFocusGroup()) {
    cy.get('[role="grid"]').each(grid => cy.wrap(grid).find('[data-fg-item]').should('exist'));
  }
};

interface Item {
  name: string;
  age: number;
}

const items: Item[] = [
  { name: 'Alice', age: 25 },
  { name: 'Bob', age: 35 },
];

const columns = [
  createTableColumn<Item>({ columnId: 'name', renderCell: item => item.name }),
  createTableColumn<Item>({ columnId: 'age', renderCell: item => String(item.age) }),
];

const Grid = (props: { dir?: 'ltr' | 'rtl' }) => (
  <div dir={props.dir}>
    <DataGrid items={items} columns={columns} aria-label="People">
      <DataGridBody<Item>>
        {({ item, rowId }) => (
          <DataGridRow<Item> key={rowId}>
            {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
          </DataGridRow>
        )}
      </DataGridBody>
    </DataGrid>
  </div>
);

const sortableColumns = [
  createTableColumn<Item>({
    columnId: 'name',
    compare: (a, b) => a.name.localeCompare(b.name),
    renderHeaderCell: () => 'Name',
    renderCell: item => item.name,
  }),
  createTableColumn<Item>({
    columnId: 'age',
    compare: (a, b) => a.age - b.age,
    renderHeaderCell: () => 'Age',
    renderCell: item => String(item.age),
  }),
];

const SortableSelectableGrid = (props: { sortButton?: DataGridHeaderCellProps['button'] }) => (
  <DataGrid items={items} columns={sortableColumns} aria-label="People" sortable selectionMode="multiselect">
    <DataGridHeader>
      <DataGridRow selectionCell={{ checkboxIndicator: { 'aria-label': 'Select all' } }}>
        {({ renderHeaderCell }) => (
          <DataGridHeaderCell button={props.sortButton}>{renderHeaderCell()}</DataGridHeaderCell>
        )}
      </DataGridRow>
    </DataGridHeader>
    <DataGridBody<Item>>
      {({ item, rowId }) => (
        <DataGridRow<Item> key={rowId} selectionCell={{ checkboxIndicator: { 'aria-label': `Select ${item.name}` } }}>
          {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
        </DataGridRow>
      )}
    </DataGridBody>
  </DataGrid>
);

const GridWithCustomLastCell = (props: { lastCell: (item: Item) => React.ReactNode; lastCellDir?: 'ltr' | 'rtl' }) => (
  <DataGrid items={items} columns={columns} aria-label="People">
    <DataGridBody<Item>>
      {({ item, rowId }) => (
        <DataGridRow<Item> key={rowId}>
          {({ renderCell, columnId }) =>
            columnId === 'age' ? (
              <DataGridCell dir={props.lastCellDir}>{props.lastCell(item)}</DataGridCell>
            ) : (
              <DataGridCell>{renderCell(item)}</DataGridCell>
            )
          }
        </DataGridRow>
      )}
    </DataGridBody>
  </DataGrid>
);

describe('DataGrid', () => {
  it('moves within a row with the horizontal arrow keys and stops at the edges of the row', () => {
    mount(<Grid />);

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '25').should('be.focused').realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '25').should('be.focused');

    cy.contains('[role="gridcell"]', 'Bob').focus().realPress('ArrowLeft');
    cy.contains('[role="gridcell"]', 'Bob').should('be.focused').realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '35').should('be.focused');
  });

  it('stops at the edges of the row in right-to-left layouts', () => {
    mount(<Grid dir="rtl" />);

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress('ArrowLeft');
    cy.contains('[role="gridcell"]', '25').should('be.focused').realPress('ArrowLeft');
    cy.contains('[role="gridcell"]', '25').should('be.focused');

    cy.contains('[role="gridcell"]', 'Bob').focus().realPress('ArrowRight');
    cy.contains('[role="gridcell"]', 'Bob').should('be.focused');
  });

  it('keeps the vertical arrow keys in the same column', () => {
    mount(<Grid />);

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowDown');
    cy.contains('[role="gridcell"]', '35').should('be.focused');
  });

  it('keeps Home and End on the sort buttons and selection checkboxes within the row', () => {
    mount(<SortableSelectableGrid />);

    cy.get('[role="columnheader"] [role="button"]').contains('Name').focus().realPress('End');
    cy.get('[role="columnheader"] [role="button"]').contains('Age').should('be.focused').realPress('Home');
    cy.get('input[aria-label="Select all"]').should('be.focused').realPress('End');
    cy.get('[role="columnheader"] [role="button"]').contains('Age').should('be.focused');

    cy.get('input[aria-label="Select Alice"]').focus().realPress('End');
    cy.contains('[role="gridcell"]', '25').should('be.focused').realPress('Home');
    cy.get('input[aria-label="Select Alice"]').should('be.focused');
  });

  it('keeps Home and End on native sort buttons within the row', () => {
    mount(<SortableSelectableGrid sortButton={{ as: 'button' }} />);

    cy.get('[role="columnheader"] button').contains('Name').focus().realPress('End');
    cy.get('[role="columnheader"] button').contains('Age').should('be.focused').realPress('Home');
    cy.get('input[aria-label="Select all"]').should('be.focused');
  });

  it('ignores controls that the author removed from the tab order when it finds the edges of the row', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <button tabIndex={-1}>Edit</button>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '25').should('be.focused').realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '25').should('be.focused');

    // a control removed from the tab order still moves focus when it is focused, and stops at the edge of the row
    cy.contains('button', 'Edit').realClick();
    cy.contains('button', 'Edit').should('be.focused').realPress('ArrowRight');
    cy.contains('button', 'Edit').should('be.focused');
  });

  it('ignores contenteditable elements that the author removed from the tab order when it finds the edges of the row', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <span contentEditable suppressContentEditableWarning tabIndex={-1}>
              Note
            </span>
          </>
        )}
      />,
    );

    // the focusgroup polyfill treats the element as an item while the native focusgroup does not
    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    cy.focused().closest('[role="row"]').should('contain.text', 'Alice');
  });

  it('ignores controls in disabled fieldsets when it finds the edges of the row', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <fieldset disabled>
              <button>Edit</button>
            </fieldset>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '25').should('be.focused');
  });

  // The values of `contenteditable` are case-insensitive
  for (const contentEditable of [
    'true',
    'plaintext-only',
    'PLAINTEXT-ONLY',
  ] as React.HTMLAttributes<HTMLElement>['contentEditable'][]) {
    it(`moves to contenteditable="${contentEditable}" elements in the tab order`, () => {
      mount(
        <GridWithCustomLastCell
          lastCell={item => (
            <>
              {item.age}
              <span contentEditable={contentEditable} suppressContentEditableWarning>
                Note
              </span>
            </>
          )}
        />,
      );

      cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
      cy.contains('[contenteditable]', 'Note').should('be.focused');
    });
  }

  it('ignores the items of nested focusgroups when it finds the edges of the row', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <Toolbar aria-label={`Actions for ${item.name}`}>
              <ToolbarButton>Edit</ToolbarButton>
            </Toolbar>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    cy.focused().closest('[role="row"]').should('contain.text', 'Alice');
  });

  it('leaves Home and End to editable sort buttons', () => {
    mount(<SortableSelectableGrid sortButton={{ contentEditable: true, suppressContentEditableWarning: true }} />);

    cy.get('[role="columnheader"] [role="button"]').contains('Name').focus().realPress('End');
    cy.get('[role="columnheader"] [role="button"]').contains('Name').should('be.focused');
  });

  it('leaves Ctrl+Home, Ctrl+End and the vertical arrow keys to plaintext-only and inherited editing', () => {
    mount(
      <>
        <SortableSelectableGrid sortButton={{ contentEditable: 'plaintext-only' }} />
        <div contentEditable suppressContentEditableWarning>
          <SortableSelectableGrid />
        </div>
      </>,
    );

    for (const index of [0, 1]) {
      for (const keys of [['Control', 'End'], ['Control', 'Home'], ['ArrowDown']] satisfies Parameters<
        Cypress.Chainable['realPress']
      >[0][]) {
        cy.get('[role="grid"]')
          .eq(index)
          .find('[role="columnheader"] [role="button"]')
          .contains('Name')
          .focus()
          .realPress(keys);
        cy.get('[role="grid"]')
          .eq(index)
          .find('[role="columnheader"] [role="button"]')
          .contains('Name')
          .should('be.focused');
      }
    }
  });

  it('leaves Home and End to plaintext-only and inherited editing in cells', () => {
    mount(
      <>
        <Grid />
        <div contentEditable suppressContentEditableWarning>
          <Grid />
        </div>
      </>,
    );
    cy.get('[role="grid"]').eq(0).find('[role="gridcell"]').invoke('attr', 'contenteditable', 'plaintext-only');

    for (const index of [0, 1]) {
      cy.get('[role="grid"]').eq(index).contains('[role="gridcell"]', 'Alice').focus().realPress('End');
      cy.get('[role="grid"]').eq(index).contains('[role="gridcell"]', 'Alice').should('be.focused');
      cy.get('[role="grid"]').eq(index).contains('[role="gridcell"]', '25').focus().realPress('Home');
      cy.get('[role="grid"]').eq(index).contains('[role="gridcell"]', '25').should('be.focused');
    }
  });

  it('keeps Home and End on the sort buttons within the row in a shadow root', () => {
    const ShadowRootGrid = () => {
      const hostRef = React.useRef<HTMLDivElement>(null);
      const [shadowRoot, setShadowRoot] = React.useState<ShadowRoot | null>(null);

      React.useEffect(() => {
        const host = hostRef.current!;
        setShadowRoot(host.shadowRoot ?? host.attachShadow({ mode: 'open' }));
      }, []);

      return (
        <>
          <div ref={hostRef} data-testid="shadow-host" />
          {shadowRoot && createPortal(<SortableSelectableGrid />, shadowRoot)}
        </>
      );
    };
    // Home and End do not rely on the focusgroup, which the polyfill does not set up in the shadow root
    // because its observer only watches the document, not shadow trees
    mountBase(
      <Provider>
        <ShadowRootGrid />
      </Provider>,
    );

    cy.get('[data-testid="shadow-host"]')
      .shadow()
      .find('[role="columnheader"] [role="button"]')
      .contains('Name')
      .focus()
      .realPress('End');
    cy.get('[data-testid="shadow-host"]')
      .shadow()
      .find('[role="columnheader"] [role="button"]')
      .contains('Age')
      .should('have.focus');
  });

  it('resolves the direction of the arrow keys from the focused cell, like the focusgroup', () => {
    mount(<GridWithCustomLastCell lastCell={item => String(item.age)} lastCellDir="rtl" />);

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowLeft');
    cy.contains('[role="gridcell"]', '25').should('be.focused').realPress('ArrowRight');
    cy.contains('[role="gridcell"]', 'Alice').should('be.focused');
  });
});
