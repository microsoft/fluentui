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
import type { DataGridCellProps } from './DataGridCell/DataGridCell.types';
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

// A transparent pixel
const IMAGE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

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

const GridWithCustomLastCell = (props: {
  lastCell: (item: Item) => React.ReactNode;
  lastCellDir?: 'ltr' | 'rtl';
  lastCellFocusMode?: DataGridCellProps['focusMode'];
  lastCellOptOut?: boolean;
}) => (
  <DataGrid items={items} columns={columns} aria-label="People">
    <DataGridBody<Item>>
      {({ item, rowId }) => (
        <DataGridRow<Item> key={rowId}>
          {({ renderCell, columnId }) =>
            columnId === 'age' ? (
              <DataGridCell
                dir={props.lastCellDir}
                focusMode={props.lastCellFocusMode}
                {...(props.lastCellOptOut ? { focusgroup: 'none' } : {})}
              >
                {props.lastCell(item)}
              </DataGridCell>
            ) : (
              <DataGridCell>{renderCell(item)}</DataGridCell>
            )
          }
        </DataGridRow>
      )}
    </DataGridBody>
  </DataGrid>
);

const rowStyleItems: Item[] = [
  { name: 'Alice', age: 25 },
  { name: 'Carol', age: 45 },
  { name: 'Bob', age: 35 },
  { name: 'Dave', age: 55 },
];

// Bob's row has no box but visible cells, and the rows of Carol and Dave are hidden
const rowStyles: Record<string, React.CSSProperties> = {
  Bob: { display: 'contents' },
  Carol: { display: 'none' },
  Dave: { display: 'none' },
};

const GridWithRowStyles = () => (
  <DataGrid items={rowStyleItems} columns={columns} aria-label="People">
    <DataGridBody<Item>>
      {({ item, rowId }) => (
        <DataGridRow<Item> key={rowId} style={rowStyles[item.name]}>
          {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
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

// A host with an open shadow root that delegates focus. Like a custom element, its shadow root is filled before it is
// attached, so that the focusgroup polyfill sets up the content.
const DelegatingHost = (props: { html: string }) => {
  const ref = React.useCallback(
    (element: HTMLSpanElement | null) => {
      if (element && !element.firstChild) {
        const host = element.ownerDocument.createElement('div');
        host.tabIndex = 0;
        host.attachShadow({ mode: 'open', delegatesFocus: true }).innerHTML = props.html;
        element.appendChild(host);
      }
    },
    [props.html],
  );

  return <span ref={ref} />;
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

  it('moves to the visible cells of rows without a box and skips hidden rows', () => {
    mount(<GridWithRowStyles />);

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowDown');
    cy.contains('[role="gridcell"]', '35').should('be.focused').realPress('ArrowUp');
    cy.contains('[role="gridcell"]', '25').should('be.focused');

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    cy.contains('[role="gridcell"]', '35').should('be.focused').realPress(['Control', 'Home']);
    cy.contains('[role="gridcell"]', 'Alice').should('be.focused');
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

  // The values of `contenteditable` are case-insensitive, and editing hosts are in the tab order without a `tabindex`
  for (const contentEditable of [
    'plaintext-only',
    'PLAINTEXT-ONLY',
  ] as React.HTMLAttributes<HTMLElement>['contentEditable'][]) {
    it(`moves to contenteditable="${contentEditable}" elements with Ctrl+End in a shadow root`, () => {
      mountInShadowRoot(
        <GridWithCustomLastCell
          lastCell={item => (
            <>
              {item.age}
              <span contentEditable={contentEditable} suppressContentEditableWarning>
                Note {item.name}
              </span>
              <span contentEditable={false} suppressContentEditableWarning>
                Locked {item.name}
              </span>
            </>
          )}
        />,
      );
      const shadow = () => cy.get('[data-testid="shadow-host"]').shadow();
      // focusing a span that is not editable fails, so a spy proves that it is not a destination at all
      shadow()
        .contains('span', 'Locked Bob')
        .then(locked => cy.spy(locked[0], 'focus').as('focusLocked'));

      shadow().contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
      shadow().contains('[contenteditable]', 'Note Bob').should('have.focus');
      cy.get('@focusLocked').should('not.have.been.called');
    });
  }

  it('moves to non-editable elements with a tabindex from the author with Ctrl+End in a shadow root', () => {
    mountInShadowRoot(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <span contentEditable="plaintext-only" suppressContentEditableWarning>
              Note {item.name}
            </span>
            <span contentEditable={false} suppressContentEditableWarning tabIndex={0}>
              Locked {item.name}
            </span>
          </>
        )}
      />,
    );
    const shadow = () => cy.get('[data-testid="shadow-host"]').shadow();

    shadow().contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    shadow().contains('[contenteditable]', 'Locked Bob').should('have.focus');
  });

  for (const media of ['audio', 'video'] as const) {
    it(`moves to ${media} elements with controls with Ctrl+End`, () => {
      const Media = media;
      mount(
        <GridWithCustomLastCell
          lastCell={item => (
            <>
              {item.age}
              <Media controls aria-label={`Recording of ${item.name}`} />
            </>
          )}
        />,
      );
      // the focusgroup polyfill gives the media elements a `tabindex` of its own
      if (!supportsFocusGroup()) {
        cy.get(`${media}[aria-label="Recording of Bob"][data-fg-ati="none"]`).should('exist');
      }

      cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
      cy.get(`${media}[aria-label="Recording of Bob"]`).should('have.focus');
    });

    it(`leaves the arrow keys to ${media} elements with controls`, () => {
      const Media = media;
      mount(
        <GridWithCustomLastCell
          lastCell={item => (
            <>
              {item.age}
              <Media controls aria-label={`Recording of ${item.name}`} />
            </>
          )}
        />,
      );

      // The players use the arrow keys to seek and to change the volume, so the grid neither prevents them nor moves
      const prevented: boolean[] = [];
      const record = (event: KeyboardEvent) => prevented.push(event.defaultPrevented);
      cy.document().then(doc => doc.addEventListener('keydown', record));
      for (const key of ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'] as const) {
        // Cypress does not focus media elements without a `tabindex`, which the browser focuses
        cy.get(`${media}[aria-label="Recording of Alice"]`).then(element => element[0].focus());
        cy.realPress(key);
        cy.get(`${media}[aria-label="Recording of Alice"]`).should('have.focus');
      }
      cy.document().then(doc => {
        doc.removeEventListener('keydown', record);
        expect(prevented).to.deep.equal([false, false, false, false]);
      });
    });
  }

  describe('leaves the arrow keys to native radio groups in the cells', () => {
    const SizeRadios = (props: { name: string }) => (
      <>
        <input type="radio" name={`size-${props.name}`} aria-label={`Small ${props.name}`} />
        <input type="radio" name={`size-${props.name}`} aria-label={`Large ${props.name}`} defaultChecked />
      </>
    );
    const assertRadioGroupKeepsArrowKeys = (root: () => Cypress.Chainable<JQuery<HTMLElement>>) => {
      const radio = (label: string) => root().find(`input[aria-label="${label}"]`);

      // The last radio of the row wraps to the first radio of its group, rather than staying at the edge of the row
      radio('Large Alice').focus().realPress('ArrowRight');
      radio('Small Alice').should('have.focus').and('be.checked');
      radio('Large Alice').should('not.be.checked');

      // The vertical arrow keys also move within the group, rather than to the adjacent row
      radio('Small Alice').realPress('ArrowDown');
      radio('Large Alice').should('have.focus').and('be.checked');
      radio('Large Alice').realPress('ArrowUp');
      radio('Small Alice').should('have.focus').and('be.checked');
      radio('Large Bob').should('be.checked');
    };

    // The polyfill does not set up the focusgroup in shadow roots, which the browser does with native support
    it('without the polyfill', () => {
      mountInShadowRoot(<GridWithCustomLastCell lastCell={item => <SizeRadios name={item.name} />} />);
      assertRadioGroupKeepsArrowKeys(() => cy.get('[data-testid="shadow-host"]').shadow());
    });

    it('with native focusgroup support', function () {
      if (!supportsFocusGroup()) {
        this.skip();
      }
      mount(<GridWithCustomLastCell lastCell={item => <SizeRadios name={item.name} />} />);
      assertRadioGroupKeepsArrowKeys(() => cy.get<HTMLElement>('body'));
    });

    // With the polyfill, which handles the keys before React, the documented `focusgroup="none"` wrapper is needed
    it('wrapped in an element with focusgroup="none"', () => {
      mount(
        <GridWithCustomLastCell
          lastCell={item => (
            <span {...{ focusgroup: 'none' }}>
              <SizeRadios name={item.name} />
            </span>
          )}
        />,
      );
      assertRadioGroupKeepsArrowKeys(() => cy.get<HTMLElement>('body'));
    });
  });

  describe('keeps the grid navigation on the radio selection indicators', () => {
    const SingleSelectGrid = (props: { radioName?: string }) => (
      <DataGrid items={items} columns={columns} aria-label="People" selectionMode="single">
        <DataGridBody<Item>>
          {({ item, rowId }) => (
            <DataGridRow<Item>
              key={rowId}
              selectionCell={{
                radioIndicator: {
                  ...(props.radioName && { name: props.radioName }),
                  'aria-label': `Select ${item.name}`,
                },
              }}
            >
              {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>
    );
    const assertIndicatorsKeepGridNavigation = (root: () => Cypress.Chainable<JQuery<HTMLElement>>) => {
      const indicator = (name: string) => root().find(`input[aria-label="Select ${name}"]`);

      indicator('Alice').focus().realPress('ArrowLeft');
      indicator('Alice').should('have.focus');
      indicator('Bob').should('not.be.checked');

      indicator('Alice').realPress('ArrowDown');
      indicator('Bob').should('have.focus').and('not.be.checked');
      indicator('Bob').realPress('ArrowUp');
      indicator('Alice').should('have.focus');
      root().find('[role="row"][aria-selected="true"]').should('not.exist');
    };

    for (const [description, mountGrid, root] of [
      ['with the focusgroup of the grid', mount, () => cy.get<HTMLElement>('body')],
      ['without the polyfill', mountInShadowRoot, () => cy.get('[data-testid="shadow-host"]').shadow()],
    ] as const) {
      it(description, () => {
        mountGrid(<SingleSelectGrid />);
        assertIndicatorsKeepGridNavigation(root);
      });

      // Each indicator is a group of its own by default, but the edges of the row and the vertical arrow keys stay with
      // the grid when the author gives the indicators the same name
      it(`${description}, when they share a name`, () => {
        mountGrid(<SingleSelectGrid radioName="selection" />);
        assertIndicatorsKeepGridNavigation(root);
      });
    }
  });

  it('moves to frames with Ctrl+End', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <iframe title={`Preview of ${item.name}`} srcDoc="<p>Preview</p>" />
          </>
        )}
      />,
    );
    // the focusgroup polyfill gives the frames a `tabindex` of its own
    if (!supportsFocusGroup()) {
      cy.get('iframe[title="Preview of Bob"][data-fg-ati="none"]').should('exist');
    }

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    cy.get('iframe[title="Preview of Bob"]').then(frame =>
      cy.document().its('activeElement').should('equal', frame[0]),
    );
  });

  it('moves to the areas of rendered image maps with ArrowRight and Ctrl+End', function () {
    // The focusgroup polyfill gives areas a negative `tabindex`, with which some browsers, such as Chromium 130, do not
    // focus them
    cy.document()
      .then(
        doc =>
          new Cypress.Promise<boolean>(resolve => {
            const image = doc.createElement('img');
            image.width = 40;
            image.height = 20;
            image.useMap = '#map-probe';
            image.alt = 'Map of probe';
            const map = doc.createElement('map');
            map.name = 'map-probe';
            const area = doc.createElement('area');
            area.shape = 'rect';
            area.coords = '0,0,40,20';
            area.href = '#';
            area.alt = 'Area of probe';
            if (!supportsFocusGroup()) {
              area.tabIndex = -1;
            }
            map.append(area);
            image.onload = () => {
              area.focus();
              const canFocusArea = doc.activeElement === area;
              image.remove();
              map.remove();
              resolve(canFocusArea);
            };
            image.src = IMAGE;
            doc.body.append(image, map);
          }),
      )
      .then(canFocusArea => {
        // Skipped outside of the callback of the image, so that Cypress does not wait for it
        if (!canFocusArea) {
          this.skip();
        }
      });

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <img src={IMAGE} width={40} height={20} useMap={`#map-${item.name}`} alt={`Map of ${item.name}`} />
            <map name={`map-${item.name}`}>
              <area shape="rect" coords="0,0,40,20" href="#" alt={`Area of ${item.name}`} />
            </map>
          </>
        )}
      />,
    );

    // the areas of a map are focusable once its image is loaded
    cy.get('img[alt="Map of Bob"]').should(image => expect((image[0] as HTMLImageElement).naturalWidth).to.equal(1));
    // areas have no box of their own
    cy.contains('[role="gridcell"]', '35').focus().realPress('ArrowRight');
    cy.get('area[alt="Area of Bob"]').then(area => cy.document().its('activeElement').should('equal', area[0]));
    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    cy.get('area[alt="Area of Bob"]').then(area => cy.document().its('activeElement').should('equal', area[0]));

    // the areas of an image that is not rendered are skipped
    cy.get('img[alt="Map of Bob"]').invoke('css', 'display', 'none');
    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    cy.contains('[role="gridcell"]', '35').should('be.focused');
  });

  it('moves to scroll containers whose text overflows with Ctrl+End', function () {
    // Browsers such as Chrome before version 132 do not make scroll containers without a `tabindex` focusable
    const probe = document.createElement('div');
    probe.style.cssText = 'width: 40px; height: 20px; overflow: auto';
    probe.textContent = 'Text that is too long to fit in the scroll container';
    document.body.append(probe);
    probe.focus();
    const canFocusScroller = document.activeElement === probe;
    probe.remove();
    if (!canFocusScroller) {
      this.skip();
    }

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div data-testid={`notes-${item.name}`} style={{ width: 40, height: 20, overflow: 'auto' }}>
              Notes about {item.name} that are too long to fit in the cell
              <input type="hidden" name={`notes-${item.name}`} />
              <a>Unavailable</a>
            </div>
            <div data-testid={`summary-${item.name}`} style={{ overflow: 'auto' }}>
              Short
            </div>
          </>
        )}
      />,
    );
    // a scroll container whose content fits is not focusable, so a spy proves that it is not a destination at all
    cy.get('[data-testid="summary-Bob"]').then(summary => cy.spy(summary[0], 'focus').as('focusSummary'));

    // the hidden input and the link without an `href` are not focusable, so they do not make the scroll container
    // unfocusable
    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    cy.get('[data-testid="notes-Bob"]').should('be.focused');
    cy.get('@focusSummary').should('not.have.been.called');
  });

  it('moves to scroll containers whose text overflows with ArrowRight', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div data-testid={`notes-${item.name}`} style={{ width: 40, height: 20, overflow: 'auto' }}>
              {/* out of the sequential focus order, so the scroll container is still focusable */}
              <span tabIndex={-1}>Note</span> about {item.name} that is too long to fit in the cell
            </div>
          </>
        )}
      />,
    );

    if (supportsFocusGroup()) {
      // the browser makes the scroll container an item of the focusgroup
      cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
      cy.get('[data-testid="notes-Alice"]').should('be.focused');
    } else {
      // the polyfill does not make the scroll container an item, so the focus stays in the row
      cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
      cy.contains('[role="gridcell"]', '25').should('be.focused');
    }
  });

  it('moves to the focusable descendants of nested scroll containers with Ctrl+End, checking each once', () => {
    const depth = 12;
    const renderScroller = (level: number): React.ReactNode =>
      level === depth ? (
        <button>Open notes</button>
      ) : (
        <div data-scroller style={{ width: 40, height: 20, overflow: 'auto' }}>
          Notes that are too long to fit in the cell
          {renderScroller(level + 1)}
        </div>
      );
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            {renderScroller(0)}
          </>
        )}
      />,
    );
    // each scroll container is focusable only without focusable descendants, which it does not check again for the
    // scroll containers nested in it
    cy.window().then(win => cy.spy(win, 'getComputedStyle').as('getComputedStyle'));

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    cy.get('button').last().should('be.focused');
    cy.get('@getComputedStyle').should(spy => {
      const scrollerCalls = (spy as unknown as sinon.SinonSpy)
        .getCalls()
        .filter(call => (call.args[0] as Element).hasAttribute?.('data-scroller'));
      expect(scrollerCalls.length).to.be.within(1, depth);
    });
  });

  it('stops at the edge of the row before scroll containers with focusable descendants in shadow roots with ArrowRight', () => {
    const attachShadowButton = (host: HTMLElement | null) => {
      if (host && !host.shadowRoot) {
        host.attachShadow({ mode: 'open' }).innerHTML = '<button>Share</button>';
      }
    };

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div data-testid={`notes-${item.name}`} style={{ width: 40, height: 20, overflow: 'auto' }}>
              Notes about {item.name} that are too long to fit in the cell
              <div ref={attachShadowButton} {...{ focusgroup: 'none' }} />
            </div>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '25').should('be.focused');
  });

  it('stops at the edge of the row before scroll containers with SVG links in shadow roots with ArrowRight', () => {
    const attachShadowLink = (host: HTMLElement | null) => {
      if (host && !host.shadowRoot) {
        host.attachShadow({ mode: 'open' }).innerHTML =
          '<svg width="20" height="10"><a href="#share"><rect width="20" height="10" /></a></svg>';
      }
    };

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div style={{ width: 40, height: 20, overflow: 'auto' }}>
              Notes about {item.name} that are too long to fit in the cell
              <div ref={attachShadowLink} {...{ focusgroup: 'none' }} />
            </div>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '25').should('be.focused');
  });

  it('moves through elements assigned to slots in the order of the slots with ArrowRight', () => {
    const attachReversedSlots = (host: HTMLElement | null) => {
      if (host && !host.shadowRoot) {
        host.attachShadow({ mode: 'open' }).innerHTML = '<slot name="second"></slot><slot name="first"></slot>';
      }
    };

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div ref={attachReversedSlots}>
              <button slot="first">First {item.name}</button>
              <button slot="second">Second {item.name}</button>
            </div>
          </>
        )}
      />,
    );

    // the slots render the first button last
    cy.contains('button', 'Second Alice').focus().realPress('ArrowRight');
    cy.contains('button', 'First Alice').should('be.focused');

    cy.contains('button', 'First Alice').focus().realPress('ArrowRight');
    cy.contains('button', 'First Alice').should('be.focused');

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    cy.contains('button', 'First Bob').should('be.focused');
  });

  // Assigns the children of the host to slots that render them in reverse order
  const reverseChildrenWithSlots = (host: HTMLElement | null) => {
    if (host && !host.shadowRoot) {
      const children = Array.from(host.children);
      children.forEach((child, index) => child.setAttribute('slot', `slot-${index}`));
      host.attachShadow({ mode: 'open' }).innerHTML = children
        .map((_, index) => `<slot name="slot-${index}"></slot>`)
        .reverse()
        .join('');
    }
  };

  it('moves through rows assigned to slots in the order of the slots', () => {
    // the rows declare Alice before Bob, but the slots render Bob first

    mount(
      <DataGrid items={items} columns={columns} aria-label="People">
        <DataGridBody<Item> ref={reverseChildrenWithSlots}>
          {({ item, rowId }) => (
            <DataGridRow<Item> key={rowId}>
              {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>,
    );

    cy.contains('[role="gridcell"]', 'Bob').focus().realPress('ArrowDown');
    cy.contains('[role="gridcell"]', 'Alice').should('be.focused');

    cy.contains('[role="gridcell"]', 'Bob').focus().realPress(['Control', 'End']);
    cy.contains('[role="gridcell"]', '25').should('be.focused');
  });

  it('moves through cells assigned to slots in the order of the slots', () => {
    // the cells declare the name before the age, but the slots render the age first

    mount(
      <DataGrid items={items} columns={columns} aria-label="People">
        <DataGridBody<Item>>
          {({ item, rowId }) => (
            <DataGridRow<Item> key={rowId} ref={reverseChildrenWithSlots}>
              {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('End');
    cy.contains('[role="gridcell"]', 'Alice').should('be.focused');
    cy.realPress('Home');
    cy.contains('[role="gridcell"]', '25').should('be.focused');

    cy.contains('[role="gridcell"]', '25').focus().realPress(['Control', 'End']);
    cy.contains('[role="gridcell"]', 'Bob').should('be.focused');
  });

  it('moves to SVG links with Ctrl+End', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <svg width="40" height="20">
              <a href="#details" aria-label={`Details of ${item.name}`}>
                <rect width="40" height="20" />
              </a>
            </svg>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    cy.get('a[aria-label="Details of Bob"]').should('be.focused');

    // the keys of the grid also move from SVG links
    cy.realPress('ArrowUp');
    cy.contains('[role="gridcell"]', '25').should('be.focused');

    cy.get('a[aria-label="Details of Bob"]').focus().realPress(['Control', 'Home']);
    cy.contains('[role="gridcell"]', 'Alice').should('be.focused');
  });

  it('moves between cells in open shadow roots with ArrowRight', () => {
    // The shadow root is filled before the host is added, so the focusgroup polyfill sees its cells when it is added
    const appendShadowRow = (rowgroup: HTMLElement | null) => {
      if (rowgroup && !rowgroup.firstChild) {
        const host = rowgroup.ownerDocument.createElement('div');
        host.setAttribute('data-testid', 'shadow-row');
        host.attachShadow({ mode: 'open' }).innerHTML =
          '<div role="row"><div role="gridcell" tabindex="0">First</div><div role="gridcell" tabindex="0">Second</div></div>';
        rowgroup.appendChild(host);
      }
    };
    const getFocusedInShadowRoot = () =>
      cy.get('[data-testid="shadow-row"]').then(host => host[0].shadowRoot?.activeElement?.textContent ?? null);

    // only the shadow root has items, so the grid has no items in its light DOM
    mountBase(
      <Provider>
        <DataGrid items={items} columns={columns} aria-label="People">
          <div role="rowgroup" ref={appendShadowRow} />
        </DataGrid>
      </Provider>,
    );
    if (!supportsFocusGroup()) {
      cy.get('[data-testid="shadow-row"]').should(host => {
        expect(host[0].shadowRoot?.querySelectorAll('[data-fg-item]').length).to.equal(2);
      });
    }

    cy.get('[data-testid="shadow-row"]').then(host =>
      host[0].shadowRoot!.querySelector<HTMLElement>('[role="gridcell"]')!.focus(),
    );
    cy.realPress('ArrowRight');
    getFocusedInShadowRoot().should('equal', 'Second');
    cy.realPress('ArrowRight');
    getFocusedInShadowRoot().should('equal', 'Second');
  });

  it('moves to the fallback content of slots in open shadow roots with ArrowRight', () => {
    const attachSlotWithFallback = (host: HTMLElement | null) => {
      if (host && !host.shadowRoot) {
        host.attachShadow({ mode: 'open' }).innerHTML = '<slot><button>Fallback</button></slot>';
      }
    };
    const getFocusedInShadowRoot = (name: string) =>
      cy.get(`[data-testid="fallback-${name}"]`).then(host => host[0].shadowRoot?.activeElement?.textContent ?? null);

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div data-testid={`fallback-${item.name}`} ref={attachSlotWithFallback} />
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    getFocusedInShadowRoot('Alice').should('equal', 'Fallback');
    cy.realPress('ArrowRight');
    getFocusedInShadowRoot('Alice').should('equal', 'Fallback');

    // the button is a row-local control, so Home moves to the first cell of its row
    cy.realPress('Home');
    cy.contains('[role="gridcell"]', 'Alice').should('be.focused');

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    getFocusedInShadowRoot('Bob').should('equal', 'Fallback');
  });

  it('leaves Ctrl+End to editors in open shadow roots', () => {
    const attachEditor = (host: HTMLElement | null) => {
      if (host && !host.shadowRoot) {
        host.attachShadow({ mode: 'open' }).innerHTML = '<textarea>Notes</textarea>';
      }
    };
    const prevented: boolean[] = [];

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div data-testid={`editor-${item.name}`} ref={attachEditor} />
          </>
        )}
      />,
    );

    cy.window().then(win => win.addEventListener('keydown', event => prevented.push(event.defaultPrevented)));
    cy.get('[data-testid="editor-Alice"]').then(host => host[0].shadowRoot!.querySelector('textarea')!.focus());
    cy.realPress(['Control', 'End']);
    cy.get('[data-testid="editor-Alice"]')
      .then(host => host[0].shadowRoot?.activeElement?.tagName ?? null)
      .should('equal', 'TEXTAREA');
    cy.wrap(prevented).should('deep.equal', [false, false]);
  });

  it('stops at the edge of the row from links with content with ArrowRight', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}{' '}
            <a href={`#details-${item.name}`}>
              <span>Details</span>
            </a>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    cy.get('a[href="#details-Alice"]').should('be.focused').realPress('ArrowRight');
    cy.get('a[href="#details-Alice"]').should('be.focused');
  });

  it('stops at the edge of the row before elements slotted into focusgroups that opt out with ArrowRight', () => {
    const attachOptOutSlot = (host: HTMLElement | null) => {
      if (host && !host.shadowRoot) {
        host.attachShadow({ mode: 'open' }).innerHTML = '<div focusgroup="none"><slot></slot></div>';
      }
    };

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div ref={attachOptOutSlot}>
              <button>Share {item.name}</button>
            </div>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '25').should('be.focused');
  });

  it('stops at the edge of the row before elements slotted into inert subtrees with ArrowRight', () => {
    const attachInertSlot = (host: HTMLElement | null) => {
      if (host && !host.shadowRoot) {
        host.attachShadow({ mode: 'open' }).innerHTML = '<div inert><slot></slot></div>';
      }
    };

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div ref={attachInertSlot}>
              <button>Share {item.name}</button>
            </div>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '25').should('be.focused');
  });

  it('moves to scroll containers with text assigned to a slot instead of its fallback content with ArrowRight', () => {
    const attachSlotWithFallback = (host: HTMLElement | null) => {
      if (host && !host.shadowRoot) {
        host.attachShadow({ mode: 'open' }).innerHTML = '<slot><button>Fallback</button></slot>';
      }
    };

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div data-testid={`notes-${item.name}`} style={{ width: 40, height: 20, overflow: 'auto' }}>
              <div ref={attachSlotWithFallback}>Notes about {item.name} that are too long to fit in the cell</div>
            </div>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    if (supportsFocusGroup()) {
      // the text replaces the fallback button, so the browser makes the scroll container an item of the focusgroup
      cy.get('[data-testid="notes-Alice"]').should('be.focused');
    } else {
      // the polyfill does not make the scroll container an item, so the focus stays in the row
      cy.contains('[role="gridcell"]', '25').should('be.focused');
    }
  });

  it('moves to the focusable fallback content of scroll containers instead of them with ArrowRight', () => {
    const attachSlotWithFallback = (host: HTMLElement | null) => {
      if (host && !host.shadowRoot) {
        host.attachShadow({ mode: 'open' }).innerHTML = '<slot><button>Fallback</button></slot>';
      }
    };

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div data-testid={`notes-${item.name}`} style={{ width: 40, height: 20, overflow: 'auto' }}>
              Notes about {item.name} that are too long to fit in the cell
              <div data-testid={`fallback-${item.name}`} ref={attachSlotWithFallback} />
            </div>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    cy.get('[data-testid="fallback-Alice"]')
      .then(host => host[0].shadowRoot?.activeElement?.textContent ?? null)
      .should('equal', 'Fallback');
  });

  it('stops at the edge of the row before links without an href with ArrowRight', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age} <a>Unavailable</a>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    cy.contains('[role="gridcell"]', '25').should('be.focused');
  });

  it('stops at the edge of the row before links without an href but with a tabindex with ArrowRight', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age} <a tabIndex={0}>Unavailable</a>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', '25').focus().realPress('ArrowRight');
    if (supportsFocusGroup()) {
      // the browser makes the link an item of the focusgroup
      cy.contains('[role="row"]', 'Alice').find('a').should('be.focused');
    } else {
      // the polyfill excludes the link from the focusgroup
      cy.contains('[role="gridcell"]', '25').should('be.focused');
    }
  });

  it('moves to the editing host rather than its editable descendants with Ctrl+End', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            {item.age}
            <div contentEditable="plaintext-only" suppressContentEditableWarning data-testid={`editor-${item.name}`}>
              Note <span>{item.name}</span>
            </div>
          </>
        )}
      />,
    );
    // the focusgroup polyfill also makes the editable descendants of the editing host items with a `tabindex`
    if (!supportsFocusGroup()) {
      cy.get('[data-testid="editor-Bob"] span[tabindex][data-fg-item]').should('exist');
    }

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    cy.get('[data-testid="editor-Bob"]').should('have.focus');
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

  it('leaves the vertical arrow keys to the buttons of nested focusgroups and of elements that opt out of the focusgroup', () => {
    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            <Toolbar vertical aria-label={`Actions for ${item.name}`}>
              <ToolbarButton>Edit {item.name}</ToolbarButton>
              <ToolbarButton>Delete {item.name}</ToolbarButton>
            </Toolbar>
            {/* Without wrapping, the focusgroup does not handle the keys at its edges */}
            <div role="toolbar" aria-label={`Sharing for ${item.name}`} {...{ focusgroup: 'toolbar block' }}>
              <button>Copy {item.name}</button>
              <button>Share {item.name}</button>
            </div>
            <div {...{ focusgroup: 'none' }}>
              <button>Archive {item.name}</button>
            </div>
            <button>Open {item.name}</button>
          </>
        )}
      />,
    );

    cy.contains('button', 'Edit Alice').focus().realPress('ArrowDown');
    cy.contains('button', 'Delete Alice').should('be.focused');
    cy.realPress('ArrowDown');
    cy.contains('button', 'Edit Alice').should('be.focused');
    cy.realPress('ArrowUp');
    cy.contains('button', 'Delete Alice').should('be.focused');

    cy.contains('button', 'Share Alice').focus().realPress('ArrowDown');
    cy.contains('button', 'Share Alice').should('be.focused');
    cy.contains('button', 'Copy Bob').focus().realPress('ArrowUp');
    cy.contains('button', 'Copy Bob').should('be.focused');

    cy.contains('button', 'Archive Alice').focus().realPress('ArrowDown');
    cy.contains('button', 'Archive Alice').should('be.focused');
    cy.contains('button', 'Archive Bob').focus().realPress('ArrowUp');
    cy.contains('button', 'Archive Bob').should('be.focused');

    // The buttons that the focusgroup of the grid owns still move to the adjacent row
    cy.contains('button', 'Open Alice').focus().realPress('ArrowDown');
    cy.focused().should('have.attr', 'role', 'gridcell').and('contain.text', 'Open Bob');
  });

  it('moves past the buttons of nested focusgroups and of elements that opt out with the vertical arrow keys and End', () => {
    mount(
      <GridWithCustomLastCell
        lastCellFocusMode="none"
        lastCell={item => (
          <>
            <button {...{ focusgroup: 'none' }}>Share {item.name}</button>
            <div {...{ focusgroup: 'none' }}>
              <button>Archive {item.name}</button>
            </div>
            <Toolbar aria-label={`Actions for ${item.name}`}>
              <ToolbarButton>Edit {item.name}</ToolbarButton>
            </Toolbar>
            <button>Open {item.name}</button>
          </>
        )}
      />,
    );

    // Like the horizontal arrow keys, the keys move to the buttons that the focusgroup of the grid owns, from which the
    // vertical arrow keys move on
    cy.contains('button', 'Open Alice').focus().realPress('ArrowDown');
    cy.contains('button', 'Open Bob').should('be.focused').realPress('ArrowUp');
    cy.contains('button', 'Open Alice').should('be.focused');

    cy.contains('[role="gridcell"]', 'Bob').focus().realPress('End');
    cy.contains('button', 'Open Bob').should('be.focused');
  });

  it('moves to the focusable owners of nested focusgroups with the vertical arrow keys', () => {
    mount(
      <GridWithCustomLastCell
        lastCellFocusMode="none"
        lastCell={item => (
          <div role="listbox" tabIndex={0} aria-label={`Tags for ${item.name}`} {...{ focusgroup: 'listbox' }}>
            <div role="option" aria-selected="false" tabIndex={-1}>
              Tag {item.name}
            </div>
          </div>
        )}
      />,
    );

    cy.get('[aria-label="Tags for Alice"]').focus().realPress('ArrowDown');
    cy.get('[aria-label="Tags for Bob"]').should('be.focused').realPress('ArrowUp');
    cy.get('[aria-label="Tags for Alice"]').should('be.focused');
  });

  it('leaves Home, End and the vertical arrow keys to cells that opt out of the focusgroup, and keeps Home and End in the row', () => {
    mount(<GridWithCustomLastCell lastCell={item => String(item.age)} lastCellOptOut />);

    for (const key of ['Home', 'End', 'ArrowDown'] as const) {
      cy.contains('[role="gridcell"]', '25').focus().realPress(key);
      cy.contains('[role="gridcell"]', '25').should('be.focused');
    }

    // End moves to the last cell that the grid owns, but not past the current cell
    cy.contains('[role="gridcell"]', 'Alice').focus().realPress('End');
    cy.contains('[role="gridcell"]', 'Alice').should('be.focused');

    // Ctrl+End explicitly moves across the grid, also from the cells that opt out, but only to the cells it owns
    cy.contains('[role="gridcell"]', '25').focus().realPress(['Control', 'End']);
    cy.contains('[role="gridcell"]', 'Bob').should('be.focused');
  });

  it('moves past shadow hosts that delegate focus to elements that the focusgroup of the grid does not own', () => {
    mount(
      <GridWithCustomLastCell
        lastCellFocusMode="none"
        lastCell={item => (
          <>
            <DelegatingHost
              html={
                item.name === 'Alice'
                  ? '<button>Copy Alice</button>'
                  : '<button focusgroup="none">Share Bob</button><div focusgroup="toolbar"><button>Edit Bob</button></div>'
              }
            />
            <button>Open {item.name}</button>
          </>
        )}
      />,
    );

    cy.contains('button', 'Open Alice').focus().realPress('ArrowDown');
    cy.contains('button', 'Open Bob').should('be.focused').realPress('ArrowUp');
    // The elements of shadow roots that the grid owns are focused
    cy.document().should(doc =>
      expect(doc.activeElement?.shadowRoot?.activeElement?.textContent).to.equal('Copy Alice'),
    );
    cy.realPress('ArrowDown');
    cy.contains('button', 'Open Bob').should('be.focused');

    cy.contains('[role="gridcell"]', 'Bob').focus().realPress('End');
    cy.contains('button', 'Open Bob').should('be.focused');
  });

  it('moves only to the elements that the focusgroup of the grid owns with Ctrl+Home and Ctrl+End in the cell focus mode', () => {
    mount(
      <GridWithCustomLastCell
        lastCellFocusMode="none"
        lastCell={item => (
          <>
            <button>Open {item.name}</button>
            <div {...{ focusgroup: 'none' }}>
              <button>Archive {item.name}</button>
            </div>
            <Toolbar aria-label={`Actions for ${item.name}`}>
              <ToolbarButton>Edit {item.name}</ToolbarButton>
            </Toolbar>
          </>
        )}
      />,
    );

    cy.contains('[role="gridcell"]', 'Alice').focus().realPress(['Control', 'End']);
    cy.contains('button', 'Open Bob').should('be.focused').realPress('ArrowUp');
    cy.contains('button', 'Open Alice').should('be.focused');

    // Ctrl+End explicitly moves across the grid, also from the elements that the grid does not own
    cy.contains('button', 'Archive Alice').focus().realPress(['Control', 'End']);
    cy.contains('button', 'Open Bob').should('be.focused');
  });

  // The polyfill takes every element with the attribute as a focusgroup, and only opts out a lowercase `none`
  it('parses the focusgroup attribute like the browser for the vertical arrow keys with native focusgroup support', function () {
    if (!supportsFocusGroup()) {
      this.skip();
    }

    // The values that the types of the attribute do not allow
    const setFocusgroup = (value: string) => (element: HTMLElement | null) =>
      element?.setAttribute('focusgroup', value);

    mount(
      <GridWithCustomLastCell
        lastCell={item => (
          <>
            <button ref={setFocusgroup('NONE')}>Share {item.name}</button>
            {/* Without a behavior, the attribute makes no focusgroup */}
            <div ref={setFocusgroup('')}>
              <button>Open {item.name}</button>
            </div>
            {/* Chromium skips an unsupported feed behavior for the next behavior, but not an unsupported grid */}
            <div ref={setFocusgroup('grid toolbar')}>
              <button>Copy {item.name}</button>
            </div>
            <div ref={setFocusgroup('feed toolbar')}>
              <button>Archive {item.name}</button>
            </div>
          </>
        )}
      />,
    );

    cy.contains('button', 'Share Alice').focus().realPress('ArrowDown');
    cy.contains('button', 'Share Alice').should('be.focused');

    cy.contains('button', 'Open Alice').focus().realPress('ArrowDown');
    cy.focused().should('have.attr', 'role', 'gridcell').and('contain.text', 'Open Bob');

    cy.contains('button', 'Archive Alice').focus().realPress('ArrowDown');
    cy.contains('button', 'Archive Alice').should('be.focused');

    // Chromium only supports the grid behavior with a later version of the feature, which its token list reports
    cy.window().then(win => {
      const element = win.document.createElement('div');
      const tokenList = 'focusGroup' in element ? element.focusGroup : undefined;
      const supportsGrid = tokenList instanceof win.DOMTokenList && tokenList.supports('grid');

      cy.contains('button', 'Copy Alice').focus().realPress('ArrowDown');
      if (supportsGrid) {
        cy.contains('button', 'Copy Alice').should('be.focused');
      } else {
        cy.focused().should('have.attr', 'role', 'gridcell').and('contain.text', 'Copy Bob');
      }
    });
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
