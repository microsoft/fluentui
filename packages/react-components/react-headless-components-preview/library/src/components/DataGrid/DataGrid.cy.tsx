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
import { Dropdown, Option } from '../Dropdown';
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

const ShadowRootHost = (props: { children: React.ReactNode }) => {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [shadowRoot, setShadowRoot] = React.useState<ShadowRoot | null>(null);

  React.useEffect(() => {
    const host = hostRef.current!;
    setShadowRoot(host.shadowRoot ?? host.attachShadow({ mode: 'open' }));
  }, []);

  return (
    <>
      <div ref={hostRef} data-testid="shadow-host" />
      {shadowRoot && createPortal(props.children, shadowRoot)}
    </>
  );
};

// The navigation that does not rely on the focusgroup is tested in shadow roots, where the polyfill does not set up
// the focusgroup because its observer only watches the document, not shadow trees
const mountInShadowRoot = (element: JSXElement) => {
  mountBase(
    <Provider>
      <ShadowRootHost>{element}</ShadowRootHost>
    </Provider>,
  );
};

const resizableColumns = [
  createTableColumn<Item>({ columnId: 'name', renderHeaderCell: () => 'Name', renderCell: item => item.name }),
  createTableColumn<Item>({ columnId: 'age', renderHeaderCell: () => 'Age', renderCell: item => String(item.age) }),
];

type ResizeHandleSource = 'implicit' | 'forwarded' | 'wrapped';

const ResizableGrid = (props: { handle: ResizeHandleSource }) => (
  <DataGrid
    items={items}
    columns={resizableColumns}
    aria-label="People"
    resizableColumns
    columnSizingOptions={{ name: { idealWidth: 100, minWidth: 50 }, age: { idealWidth: 100, minWidth: 50 } }}
  >
    <DataGridHeader>
      <DataGridRow>
        {({ renderHeaderCell, columnId }, dataGrid) => {
          const sizingProps = dataGrid.columnSizing_unstable.getTableHeaderCellProps(columnId);
          const headerCellProps =
            props.handle === 'forwarded'
              ? sizingProps
              : props.handle === 'wrapped'
              ? {
                  aside: (
                    <span data-testid={`aside-${columnId}`}>
                      {React.isValidElement(sizingProps.aside) && sizingProps.aside}
                      <button>Pin {columnId}</button>
                    </span>
                  ),
                }
              : {};

          return (
            <DataGridHeaderCell {...headerCellProps}>
              {renderHeaderCell()}
              {columnId === 'name' && (
                <button onClick={dataGrid.columnSizing_unstable.enableKeyboardMode(columnId)}>Resize Name</button>
              )}
            </DataGridHeaderCell>
          );
        }}
      </DataGridRow>
    </DataGridHeader>
    <DataGridBody<Item>>
      {({ item, rowId }) => (
        <DataGridRow<Item> key={rowId}>
          {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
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
    mountInShadowRoot(<SortableSelectableGrid />);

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

  it('moves to the cells of the adjacent rows and to the edges of the row and the grid in a shadow root', () => {
    mountInShadowRoot(<SortableSelectableGrid />);
    const shadow = () => cy.get('[data-testid="shadow-host"]').shadow();

    shadow().contains('[role="gridcell"]', 'Alice').focus().realPress('ArrowDown');
    shadow().contains('[role="gridcell"]', 'Bob').should('have.focus');

    shadow().contains('[role="gridcell"]', 'Alice').focus().realPress('End');
    shadow().contains('[role="gridcell"]', '25').should('have.focus');
    shadow().contains('[role="gridcell"]', '25').realPress('Home');
    shadow().find('input[aria-label="Select Alice"]').should('have.focus');

    shadow().contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    shadow().contains('[role="gridcell"]', '35').should('have.focus');
    shadow().contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'Home']);
    shadow().find('input[aria-label="Select all"]').should('have.focus');
  });

  it('keeps Home and End on action buttons in the cells within the row', () => {
    mount(<GridWithCustomLastCell lastCell={item => <button>Edit {item.name}</button>} />);

    cy.contains('button', 'Edit Bob').focus().realPress('Home');
    cy.contains('[role="gridcell"]', 'Bob').should('be.focused');

    cy.contains('button', 'Edit Alice').focus().realPress('End');
    cy.focused().should('have.attr', 'role', 'gridcell').and('contain.text', 'Edit Alice');
    cy.contains('button', 'Edit Alice').focus().realPress('Home');
    cy.contains('[role="gridcell"]', 'Alice').should('be.focused');
  });

  it('keeps Home and End on action inputs in the cells within the row and leaves them to text inputs', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            <input aria-label={`Note for ${item.name}`} defaultValue="note" />
            <input type="submit" value={`Save ${item.name}`} />
            <input type="reset" value={`Reset ${item.name}`} />
          </>
        )}
      />,
    );

    cy.get('input[value="Save Bob"]').focus().realPress('Home');
    cy.contains('[role="gridcell"]', 'Bob').should('be.focused');

    cy.get('input[value="Reset Alice"]').focus().realPress('Home');
    cy.contains('[role="gridcell"]', 'Alice').should('be.focused');
    cy.get('input[value="Save Alice"]').focus().realPress('End');
    cy.focused().should('have.attr', 'role', 'gridcell').find('input[value="Save Alice"]').should('exist');

    cy.get('input[aria-label="Note for Bob"]').focus().realPress('Home');
    cy.get('input[aria-label="Note for Bob"]').should('be.focused');
  });

  describe('leaves Home and End to native buttons whose role is another widget', () => {
    const Tabs = (props: { name: string }) => {
      const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
        const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'));
        if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault();
          tabs[event.key === 'Home' ? 0 : tabs.length - 1].focus();
        }
      };
      return (
        <div role="tablist" aria-label={`Views for ${props.name}`} onKeyDown={onKeyDown}>
          <button role="tab">Details {props.name}</button>
          <button role="tab">History {props.name}</button>
        </div>
      );
    };
    const Widgets = (props: { name: string; optOut?: boolean }) => {
      const widgets = (
        <>
          <Dropdown
            id={`dropdown-${props.name}`}
            aria-label={`Animal for ${props.name}`}
            placeholder="Select an animal"
          >
            <Option>Cat</Option>
            <Option>Dog</Option>
            <Option>Hamster</Option>
          </Dropdown>
          <Tabs name={props.name} />
        </>
      );
      return props.optOut ? <div {...{ focusgroup: 'none' }}>{widgets}</div> : widgets;
    };
    const assertWidgetsKeepHomeAndEnd = () => {
      cy.get('#dropdown-Bob').should('have.attr', 'role', 'combobox').focus().realPress('ArrowDown');
      cy.realPress('End');
      cy.get('#dropdown-Bob').should('be.focused');
      cy.realPress('Enter');
      cy.get('#dropdown-Bob').should('contain.text', 'Hamster');

      cy.contains('button', 'History Alice').focus().realPress('Home');
      cy.contains('button', 'Details Alice').should('be.focused');
      cy.realPress('End');
      cy.contains('button', 'History Alice').should('be.focused');
    };

    // The polyfill handles the keys of every item of the grid before the handlers that React delegates to its root,
    // so only native focusgroup support leaves them to widgets that do not opt out of the focusgroup
    it('with native focusgroup support', function () {
      if (!supportsFocusGroup()) {
        this.skip();
      }
      mount(<GridWithCustomLastCell lastCell={item => <Widgets name={item.name} />} />);
      assertWidgetsKeepHomeAndEnd();
    });

    it('that opt out of the focusgroup', () => {
      mount(<GridWithCustomLastCell lastCell={item => <Widgets name={item.name} optOut />} />);
      assertWidgetsKeepHomeAndEnd();
    });
  });

  it('leaves Home and End to the buttons of nested focusgroups and to buttons that opt out of the focusgroup', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            <Toolbar aria-label={`Actions for ${item.name}`}>
              <ToolbarButton>Edit {item.name}</ToolbarButton>
              <ToolbarButton>Delete {item.name}</ToolbarButton>
            </Toolbar>
            <button {...{ focusgroup: 'none' }}>Share {item.name}</button>
          </>
        )}
      />,
    );

    cy.contains('button', 'Delete Bob').focus().realPress('Home');
    cy.contains('button', 'Edit Bob').should('be.focused');

    cy.contains('button', 'Share Bob').focus().realPress('Home');
    cy.contains('button', 'Share Bob').should('be.focused');
  });

  const resizeHandleSources: Record<ResizeHandleSource, string> = {
    implicit: 'rendered by the header cell',
    forwarded: 'forwarded from getTableHeaderCellProps',
    wrapped: 'wrapped in a custom aside',
  };

  for (const [source, description] of Object.entries(resizeHandleSources) as [ResizeHandleSource, string][]) {
    describe(`column resize handle ${description}`, () => {
      const nameHeader = () => cy.contains('[role="columnheader"]', 'Name');
      const handle = () => nameHeader().find('[role="separator"]');
      const width = (element: JQuery<HTMLElement>) => element[0].getBoundingClientRect().width;

      it('keeps the horizontal arrow keys in the keyboard mode and reports the current width', () => {
        mount(<ResizableGrid handle={source} />);

        nameHeader().then(header => {
          const initialWidth = width(header);
          // `enableKeyboardMode` returns the handler that enters the keyboard mode
          cy.contains('button', 'Resize Name').realClick();
          handle().should('be.focused').and('have.attr', 'aria-hidden', 'false');

          cy.realPress('ArrowRight');
          handle().should('be.focused');
          cy.realPress('ArrowRight');
          handle()
            .should('be.focused')
            .and('have.attr', 'aria-valuetext', `${initialWidth + 40} pixels`);
          nameHeader().should(element => expect(width(element)).to.equal(initialWidth + 40));

          cy.realPress('ArrowLeft');
          handle()
            .should('be.focused')
            .and('have.attr', 'aria-valuetext', `${initialWidth + 20} pixels`);
          nameHeader().should(element => expect(width(element)).to.equal(initialWidth + 20));
        });
      });

      for (const key of ['Escape', 'Enter'] as const) {
        it(`ends the keyboard mode with ${key} and moves the focus back to the header`, () => {
          mount(<ResizableGrid handle={source} />);

          nameHeader().then(header => {
            const initialWidth = width(header);
            cy.contains('button', 'Resize Name').realClick();
            handle().should('be.focused');
            cy.realPress('ArrowRight');
            nameHeader().should(element => expect(width(element)).to.equal(initialWidth + 20));

            cy.realPress(key);
            cy.contains('button', 'Resize Name').should('be.focused');
            handle().should('have.attr', 'aria-hidden', 'true').and('not.have.attr', 'tabindex');

            // The keyboard mode has ended, so the arrow keys no longer resize the column
            cy.realPress('ArrowRight');
            nameHeader().should(element => expect(width(element)).to.equal(initialWidth + 20));
          });
        });
      }

      if (source === 'wrapped') {
        it('opts only the resize handle out of the focusgroup, not the other content of the aside', () => {
          mount(<ResizableGrid handle={source} />);

          handle().should('have.attr', 'focusgroup', 'none');
          cy.get('[data-testid="aside-name"]').should('not.have.attr', 'focusgroup');
          // The other content of the aside stays in the focusgroup, which moves the focus away from it
          cy.contains('button', 'Pin name').focus().realPress('ArrowLeft');
          cy.contains('button', 'Pin name').should('not.be.focused');
          cy.focused().should('not.have.attr', 'role', 'separator');
        });
      }
    });
  }

  it('resolves the direction of the arrow keys from the focused cell, like the focusgroup', () => {
    mount(<GridWithCustomLastCell lastCell={item => String(item.age)} lastCellDir="rtl" />);

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowLeft');
    cy.contains('[role="gridcell"]', '25').should('be.focused').realPress('ArrowRight');
    cy.contains('[role="gridcell"]', 'Alice').should('be.focused');
  });
});
