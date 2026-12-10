import * as React from 'react';
import { fireEvent, render, within } from '@testing-library/react';
import { TableBody } from './TableBody';
import { isConformant } from '../../testing/isConformant';
import type { TableBodyProps } from './TableBody.types';
import { tableContextDefaultValue, TableContextProvider } from '../../contexts/tableContext';
import { TableCell } from '../TableCell/TableCell';
import { TableRow } from '../TableRow/TableRow';
import { TableSelectionCell } from '../TableSelectionCell/TableSelectionCell';
import type { TableSelectionCellProps } from '../TableSelectionCell/TableSelectionCell.types';
import { Table } from '../Table/Table';
import { DataGrid } from '../DataGrid/DataGrid';
import { DataGridBody } from '../DataGridBody/DataGridBody';
import { DataGridRow } from '../DataGridRow/DataGridRow';
import { DataGridCell } from '../DataGridCell/DataGridCell';
import { createTableColumn } from '../../hooks';

const table = document.createElement('table');

const expectEditorToSurvive = (before: React.ReactNode, after: React.ReactNode) => {
  const { getByRole, rerender } = render(<TableBody>{before}</TableBody>, { container: table });
  const input = getByRole('textbox');
  fireEvent.change(input, { target: { value: 'unsaved draft' } });
  input.focus();

  for (const children of [after, before]) {
    rerender(<TableBody>{children}</TableBody>);
    expect(getByRole('textbox')).toBe(input);
    expect(input).toHaveProperty('value', 'unsaved draft');
    expect(input.ownerDocument.activeElement).toBe(input);
  }
};

describe('TableBody', () => {
  beforeEach(() => {
    document.body.appendChild(table);
  });
  isConformant({
    Component: TableBody as React.FC<TableBodyProps>,
    displayName: 'TableBody',
    renderOptions: {
      container: table,
    },
  });

  it('renders a default state', () => {
    const result = render(
      <TableBody>
        <tr>
          <td>cell</td>
        </tr>
      </TableBody>,
      { container: table },
    );
    expect(result.container).toMatchSnapshot();
  });

  it('renders as div if `noNativeElements` is set', () => {
    const { container } = render(
      <TableContextProvider value={{ ...tableContextDefaultValue, noNativeElements: true }}>
        <TableBody>
          <div>
            <div>Cell</div>
          </div>
        </TableBody>
      </TableContextProvider>,
    );
    expect(container.firstElementChild?.tagName).toEqual('DIV');
    expect(container.firstElementChild?.getAttribute('role')).toEqual('rowgroup');
  });

  it('provides radio positions for direct rows and fragments', () => {
    const { getAllByRole } = render(
      <TableBody>
        <TableRow>
          <TableSelectionCell type="radio" />
        </TableRow>
        <>
          <TableRow>
            <TableSelectionCell type="radio" />
          </TableRow>
          <TableRow>
            <TableCell>Not selectable</TableCell>
          </TableRow>
        </>
        <TableRow>
          <TableSelectionCell type="radio" />
        </TableRow>
      </TableBody>,
      { container: table },
    );

    const radios = getAllByRole('radio') as HTMLInputElement[];

    expect(radios.map(radio => radio.getAttribute('aria-posinset'))).toEqual(['1', '2', '3']);
    expect(radios.map(radio => radio.getAttribute('aria-setsize'))).toEqual(['3', '3', '3']);
    expect(new Set(radios.map(radio => radio.name)).size).toBe(3);
  });

  it('preserves explicit radio positions', () => {
    const { getByRole } = render(
      <TableBody>
        <TableRow>
          <TableSelectionCell type="radio" radioIndicator={{ 'aria-posinset': 8, 'aria-setsize': 10 }} />
        </TableRow>
      </TableBody>,
      { container: table },
    );

    const radio = getByRole('radio');
    expect(radio.getAttribute('aria-posinset')).toBe('8');
    expect(radio.getAttribute('aria-setsize')).toBe('10');
  });

  it('counts an invisible cell only when its explicit indicator still renders a radio', () => {
    const body = (radioIndicator?: TableSelectionCellProps['radioIndicator']) => (
      <TableBody>
        <TableRow>
          <TableSelectionCell type="radio" invisible radioIndicator={radioIndicator} />
        </TableRow>
        <TableRow>
          <TableSelectionCell type="radio" />
        </TableRow>
      </TableBody>
    );
    const { getByRole, getAllByRole, rerender } = render(body(), { container: table });
    expect(getByRole('radio').getAttribute('aria-setsize')).toBe('1');

    rerender(body({ 'aria-label': 'Select first row' }));
    const [first, second] = getAllByRole('radio');
    expect(first.getAttribute('aria-posinset')).toBe('1');
    expect(second.getAttribute('aria-posinset')).toBe('2');
    expect(second.getAttribute('aria-setsize')).toBe('2');
  });

  it('uses the effective input visibility when numbering the remaining radios', () => {
    const body = (radioIndicator: TableSelectionCellProps['radioIndicator']) => (
      <TableBody>
        <TableRow>
          <TableSelectionCell type="radio" radioIndicator={radioIndicator} />
        </TableRow>
        <TableRow>
          <TableSelectionCell type="radio" />
        </TableRow>
      </TableBody>
    );
    const { getByRole, getAllByRole, rerender } = render(body({ input: { hidden: true } }), { container: table });
    expect(getByRole('radio').getAttribute('aria-posinset')).toBe('1');
    expect(getByRole('radio').getAttribute('aria-setsize')).toBe('1');

    rerender(body({ 'aria-hidden': 'true' }));
    expect(getByRole('radio').getAttribute('aria-setsize')).toBe('1');

    rerender(body({ hidden: true, 'aria-hidden': true, input: { hidden: undefined, 'aria-hidden': false } }));
    const second = getAllByRole('radio')[1];
    expect(second.getAttribute('aria-posinset')).toBe('2');
    expect(second.getAttribute('aria-setsize')).toBe('2');

    rerender(body({ input: { hidden: true, style: { display: 'block' } } }));
    expect(second.hasAttribute('aria-setsize')).toBe(false);
  });

  it('preserves nested input overrides without disabling automatic positions on other rows', () => {
    const { getAllByRole } = render(
      <TableBody>
        <TableRow>
          <TableSelectionCell
            type="radio"
            radioIndicator={{
              'aria-posinset': 7,
              'aria-setsize': 9,
              input: { name: 'custom-radio', 'aria-label': 'Custom', 'aria-posinset': 8, 'aria-setsize': 10 },
            }}
          />
        </TableRow>
        <TableRow>
          <TableSelectionCell type="radio" />
        </TableRow>
      </TableBody>,
      { container: table },
    );

    const radios = getAllByRole('radio');
    expect(radios.map(radio => radio.getAttribute('aria-posinset'))).toEqual(['8', '2']);
    expect(radios.map(radio => radio.getAttribute('aria-setsize'))).toEqual(['10', '2']);
    expect(radios[0].getAttribute('name')).toBe('custom-radio');
    expect(radios[0].getAttribute('aria-label')).toBe('Custom');
  });

  it.each([false, true])('preserves row state across inference fallback (radio: %s)', withRadio => {
    const SummaryRow = () => (
      <TableRow>
        <TableCell>Summary</TableCell>
      </TableRow>
    );
    const editor = (
      <TableRow key="editor">
        {withRadio && <TableSelectionCell type="radio" />}
        <TableCell>
          <input defaultValue="initial" />
        </TableCell>
      </TableRow>
    );

    expectEditorToSurvive([editor, false], [editor, <SummaryRow key="summary" />]);
  });

  it('preserves a fixed unkeyed row when an earlier conditional row appears', () => {
    const content = (showExtra: boolean) => (
      <>
        {showExtra && (
          <TableRow>
            <TableCell>Extra</TableCell>
          </TableRow>
        )}
        <TableRow>
          <TableCell>
            <input defaultValue="initial" />
          </TableCell>
        </TableRow>
      </>
    );

    expectEditorToSurvive(content(false), content(true));
  });

  it.each(['direct row', 'row array', 'keyed fragment'])(
    'preserves a %s when adding a transparent fragment',
    composition => {
      const row = (
        <TableRow key="editor">
          <TableCell>
            <input defaultValue="initial" />
          </TableCell>
        </TableRow>
      );
      const before =
        composition === 'row array' ? (
          [row]
        ) : composition === 'keyed fragment' ? (
          <React.Fragment key="group">{row}</React.Fragment>
        ) : (
          row
        );

      expectEditorToSurvive(before, <>{before}</>);
    },
  );

  it('preserves radio identity while filtering and reordering keyed fragments', () => {
    const content = (ids: string[]) => (
      <TableBody>
        {ids.map(id => (
          <React.Fragment key={id}>
            <TableRow>
              <TableSelectionCell type="radio" radioIndicator={{ 'aria-label': id }} />
            </TableRow>
          </React.Fragment>
        ))}
      </TableBody>
    );
    const { getByRole, getAllByRole, rerender } = render(content(['a', 'b', 'c']), { container: table });
    const b = getByRole('radio', { name: 'b' });
    const c = getByRole('radio', { name: 'c' });
    const names = [c, b].map(radio => radio.getAttribute('name'));

    rerender(content(['c', 'b']));

    expect(getByRole('radio', { name: 'b' })).toBe(b);
    expect(getByRole('radio', { name: 'c' })).toBe(c);
    const radios = getAllByRole('radio');
    expect(radios.map(radio => radio.getAttribute('name'))).toEqual(names);
    expect(radios.map(radio => radio.getAttribute('aria-posinset'))).toEqual(['1', '2']);
    expect(radios.map(radio => radio.getAttribute('aria-setsize'))).toEqual(['2', '2']);
  });

  it('preserves the keyed editor when nested fragments become nested arrays', () => {
    const editor = (
      <TableRow key="editor">
        <TableCell>
          <input defaultValue="initial" />
        </TableCell>
      </TableRow>
    );

    expectEditorToSurvive(
      <>
        <>{editor}</>
      </>,
      [[editor]],
    );
  });

  it.each([
    {
      name: 'row',
      row: (
        <TableRow>
          {() => (
            <tr>
              <TableSelectionCell type="radio" />
            </tr>
          )}
        </TableRow>
      ),
      radios: 2,
    },
    {
      name: 'ordinary cell',
      row: (
        <TableRow>
          <TableCell>{() => <TableSelectionCell type="radio" />}</TableCell>
        </TableRow>
      ),
      radios: 2,
    },
    {
      name: 'radio selection cell',
      row: (
        <TableRow>
          <TableSelectionCell type="radio">{() => null}</TableSelectionCell>
        </TableRow>
      ),
      radios: 1,
    },
    {
      name: 'checkbox selection cell',
      row: (
        <TableRow>
          <TableSelectionCell>
            {() => (
              <td>
                <input type="radio" />
              </td>
            )}
          </TableSelectionCell>
        </TableRow>
      ),
      radios: 2,
    },
  ])('does not infer positions through a $name render callback', ({ row, radios: count }) => {
    const { getAllByRole } = render(
      <TableBody>
        {row}
        <TableRow>
          <TableSelectionCell type="radio" />
        </TableRow>
      </TableBody>,
      { container: table },
    );

    const radios = getAllByRole('radio');
    expect(radios).toHaveLength(count);
    expect(radios.every(radio => !radio.hasAttribute('aria-posinset') && !radio.hasAttribute('aria-setsize'))).toBe(
      true,
    );
  });

  const customIndicators: TableSelectionCellProps['radioIndicator'][] = [
    { root: { children: () => null } },
    { input: { type: 'checkbox' } },
    { input: { role: 'checkbox' } },
    { type: 'checkbox' },
    { role: 'checkbox' },
  ];

  it.each(customIndicators)('does not infer positions for a replaced radio indicator (%j)', radioIndicator => {
    const { getAllByRole, queryAllByRole } = render(
      <TableBody>
        <TableRow>
          <TableSelectionCell type="radio" radioIndicator={radioIndicator} />
        </TableRow>
        <TableRow>
          <TableSelectionCell type="radio" />
        </TableRow>
      </TableBody>,
      { container: table },
    );

    const radios = getAllByRole('radio');
    expect(radios).toHaveLength(1);
    for (const control of [...radios, ...queryAllByRole('checkbox')]) {
      expect(control.hasAttribute('aria-posinset')).toBe(false);
      expect(control.hasAttribute('aria-setsize')).toBe(false);
    }
  });

  it.each(['Table', 'native table', 'DataGrid'])('isolates the radio set of a nested %s', kind => {
    const items = ['a', 'b', 'c'];
    const rows = items.map(id => (
      <TableRow key={id}>
        <TableSelectionCell type="radio" />
      </TableRow>
    ));
    const columns = [createTableColumn<string>({ columnId: 'name', renderCell: item => item })];
    const nested =
      kind === 'DataGrid' ? (
        <DataGrid items={items} columns={columns} selectionMode="single" data-testid="nested">
          <DataGridBody<string>>
            {({ item, rowId }) => (
              <DataGridRow key={rowId}>
                {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
              </DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>
      ) : kind === 'Table' ? (
        <Table data-testid="nested">
          <TableBody>{rows}</TableBody>
        </Table>
      ) : (
        <table data-testid="nested">
          <tbody>{rows}</tbody>
        </table>
      );
    const { getByTestId, getByRole } = render(
      <TableBody>
        <TableRow>
          <TableSelectionCell type="radio" radioIndicator={{ 'aria-label': 'Outer first' }} />
          <TableCell>{nested}</TableCell>
        </TableRow>
        <TableRow>
          <TableSelectionCell type="radio" radioIndicator={{ 'aria-label': 'Outer second' }} />
        </TableRow>
      </TableBody>,
      { container: table },
    );

    const inner = within(getByTestId('nested')).getAllByRole('radio');
    expect(inner.map(radio => radio.getAttribute('aria-posinset'))).toEqual(
      kind === 'Table' ? ['1', '2', '3'] : [null, null, null],
    );
    expect(inner.map(radio => radio.getAttribute('aria-setsize'))).toEqual(
      kind === 'Table' ? ['3', '3', '3'] : [null, null, null],
    );
    expect(getByRole('radio', { name: 'Outer first' }).getAttribute('aria-posinset')).toBe('1');
    expect(getByRole('radio', { name: 'Outer second' }).getAttribute('aria-posinset')).toBe('2');
    expect(getByRole('radio', { name: 'Outer first' }).getAttribute('aria-setsize')).toBe('2');
  });

  it('does not infer radio positions for custom row components or multiple radios in a row', () => {
    const CustomRow = ({ children }: { children: React.ReactNode }) => <TableRow>{children}</TableRow>;
    const { getAllByRole, rerender } = render(
      <TableBody>
        <CustomRow>
          <TableSelectionCell type="radio" />
        </CustomRow>
        <TableRow>
          <TableSelectionCell type="radio" />
        </TableRow>
      </TableBody>,
      { container: table },
    );

    expect(getAllByRole('radio').every(radio => !radio.hasAttribute('aria-posinset'))).toBe(true);

    rerender(
      <TableBody>
        <TableRow>
          <TableSelectionCell type="radio" />
          <TableSelectionCell type="radio" />
        </TableRow>
        <TableRow>
          <TableSelectionCell type="radio" />
        </TableRow>
      </TableBody>,
    );

    expect(getAllByRole('radio').every(radio => !radio.hasAttribute('aria-posinset'))).toBe(true);
  });
});
