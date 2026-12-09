import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createTableColumn } from '../../hooks/createColumn';
import { Table } from '../Table/Table';
import { TableHeader } from '../TableHeader/TableHeader';
import { TableHeaderCell } from '../TableHeaderCell/TableHeaderCell';
import { TableRow } from '../TableRow/TableRow';
import { TableSelectionCell } from '../TableSelectionCell/TableSelectionCell';
import { TableSingleSelectionBody } from './TableSingleSelectionBody';
import type { TableSingleSelectionBodyProps } from './TableSingleSelectionBody.types';

type Item = { id: string; label: string };

const items: Item[] = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Bravo' },
  { id: 'c', label: 'Charlie' },
];

const columns = [
  createTableColumn<Item>({
    columnId: 'label',
    renderCell: item => item.label,
  }),
];

const defaultProps: Omit<
  TableSingleSelectionBodyProps<Item>,
  'children' | 'defaultSelectedItems' | 'selectedItems' | 'onSelectionChange'
> = {
  items,
  columns,
  getRowId: item => item.id,
  getSelectionLabel: item => `Select ${item.label}`,
};

const renderBody = (
  bodyProps: Omit<
    TableSingleSelectionBodyProps<Item>,
    'children' | 'defaultSelectedItems' | 'selectedItems' | 'onSelectionChange'
  > &
    Partial<Pick<TableSingleSelectionBodyProps<Item>, 'defaultSelectedItems' | 'selectedItems' | 'onSelectionChange'>>,
) =>
  render(
    <Table aria-label="Files">
      <TableHeader>
        <TableRow>
          <TableSelectionCell type="radio" invisible />
          <TableHeaderCell>File</TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableSingleSelectionBody {...bodyProps} />
    </Table>,
  );

describe('TableSingleSelectionBody', () => {
  it('renders one labeled radio per item with its position in the complete set', () => {
    const { getAllByRole } = renderBody(defaultProps);
    const radios = getAllByRole('radio');

    expect(radios).toHaveLength(3);
    expect(radios.map(radio => radio.getAttribute('aria-label'))).toEqual([
      'Select Alpha',
      'Select Bravo',
      'Select Charlie',
    ]);
    expect(radios.map(radio => radio.getAttribute('aria-posinset'))).toEqual(['1', '2', '3']);
    expect(radios.map(radio => radio.getAttribute('aria-setsize'))).toEqual(['3', '3', '3']);
    expect(new Set(radios.map(radio => radio.getAttribute('name'))).size).toBe(3);
  });

  it('keeps the selection control when a column renderer returns null', () => {
    const nullColumn = createTableColumn<Item>({ columnId: 'empty', renderCell: () => null });
    const { getAllByRole } = renderBody({ ...defaultProps, columns: [nullColumn] });

    expect(getAllByRole('row')).toHaveLength(4);
    expect(getAllByRole('radio')).toHaveLength(3);
  });

  it('renders no rows when the complete item set is empty', () => {
    const { getAllByRole, queryByRole } = renderBody({ ...defaultProps, items: [] });

    expect(getAllByRole('row')).toHaveLength(1);
    expect(queryByRole('radio')).toBeNull();
  });

  it('updates positions when items are reordered or filtered while preserving selection by id', () => {
    const { getByRole, rerender } = renderBody({
      ...defaultProps,
      defaultSelectedItems: new Set(['b']),
    });

    rerender(
      <Table aria-label="Files">
        <TableHeader>
          <TableRow>
            <TableSelectionCell type="radio" invisible />
            <TableHeaderCell>File</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableSingleSelectionBody
          {...defaultProps}
          items={[items[2], items[1]]}
          defaultSelectedItems={new Set(['b'])}
        />
      </Table>,
    );

    const bravo = getByRole('radio', { name: 'Select Bravo' });
    expect(bravo.getAttribute('aria-posinset')).toBe('2');
    expect(bravo.getAttribute('aria-setsize')).toBe('2');
    expect((bravo as HTMLInputElement).checked).toBe(true);

    rerender(
      <Table aria-label="Files">
        <TableHeader>
          <TableRow>
            <TableSelectionCell type="radio" invisible />
            <TableHeaderCell>File</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableSingleSelectionBody {...defaultProps} items={[items[1]]} defaultSelectedItems={new Set(['b'])} />
      </Table>,
    );

    const filteredBravo = getByRole('radio', { name: 'Select Bravo' });
    expect(filteredBravo.getAttribute('aria-posinset')).toBe('1');
    expect(filteredBravo.getAttribute('aria-setsize')).toBe('1');
    expect((filteredBravo as HTMLInputElement).checked).toBe(true);
  });

  it('updates uncontrolled selection when a row radio is activated', async () => {
    const { getByRole } = renderBody({
      ...defaultProps,
      defaultSelectedItems: new Set(['a']),
    });

    await userEvent.click(getByRole('radio', { name: 'Select Bravo' }));

    expect((getByRole('radio', { name: 'Select Alpha' }) as HTMLInputElement).checked).toBe(false);
    expect((getByRole('radio', { name: 'Select Bravo' }) as HTMLInputElement).checked).toBe(true);
  });

  it('supports Space selection on a focused radio', async () => {
    const { getByRole } = renderBody(defaultProps);
    const bravo = getByRole('radio', { name: 'Select Bravo' }) as HTMLInputElement;
    bravo.focus();

    await userEvent.keyboard(' ');

    expect(bravo.checked).toBe(true);
  });

  it('notifies controlled consumers without changing selection until props update', () => {
    const onSelectionChange = jest.fn();
    const { getByRole, rerender } = renderBody({
      ...defaultProps,
      selectedItems: new Set(['a']),
      onSelectionChange,
    });

    fireEvent.click(getByRole('radio', { name: 'Select Bravo' }));

    expect(onSelectionChange).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ type: 'click', selectedItems: new Set(['b']) }),
    );
    expect((getByRole('radio', { name: 'Select Alpha' }) as HTMLInputElement).checked).toBe(true);
    expect((getByRole('radio', { name: 'Select Bravo' }) as HTMLInputElement).checked).toBe(false);

    rerender(
      <Table aria-label="Files">
        <TableHeader>
          <TableRow>
            <TableSelectionCell type="radio" invisible />
            <TableHeaderCell>File</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableSingleSelectionBody
          {...defaultProps}
          selectedItems={new Set(['b'])}
          onSelectionChange={onSelectionChange}
        />
      </Table>,
    );

    expect((getByRole('radio', { name: 'Select Bravo' }) as HTMLInputElement).checked).toBe(true);
  });
});
