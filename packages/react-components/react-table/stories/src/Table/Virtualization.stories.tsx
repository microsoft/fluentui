import * as React from 'react';
import type { RowComponentProps } from 'react-window';
import { List as VirtualList } from 'react-window';

import type { JSXElement, PresenceBadgeStatus, TableRowData as RowStateBase } from '@fluentui/react-components';
import {
  FolderRegular,
  EditRegular,
  OpenRegular,
  DocumentRegular,
  PeopleRegular,
  DocumentPdfRegular,
  VideoRegular,
} from '@fluentui/react-icons';
import {
  Avatar,
  useApplyScrollbarWidth,
  TableBody,
  TableCell,
  TableRow,
  Table,
  TableHeader,
  TableHeaderCell,
  TableCellLayout,
  TableSelectionCell,
  createTableColumn,
  useTableFeatures,
  useTableSelection,
} from '@fluentui/react-components';

type Item = {
  file: {
    label: string;
    icon: JSXElement;
  };
  author: {
    label: string;
    status: PresenceBadgeStatus;
  };
  lastUpdated: {
    label: string;
    timestamp: number;
  };
  lastUpdate: {
    label: string;
    icon: JSXElement;
  };
};

interface TableRowData extends RowStateBase<Item> {
  onClick: (e: React.MouseEvent) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  selected: boolean;
  appearance: 'brand' | 'none';
}

type ReactWindowRenderFnProps = RowComponentProps<{ rows: TableRowData[] }>;

const baseItems: Item[] = [
  {
    file: { label: 'Meeting notes', icon: <DocumentRegular /> },
    author: { label: 'Max Mustermann', status: 'available' },
    lastUpdated: { label: '7h ago', timestamp: 1 },
    lastUpdate: {
      label: 'You edited this',
      icon: <EditRegular />,
    },
  },
  {
    file: { label: 'Thursday presentation', icon: <FolderRegular /> },
    author: { label: 'Erika Mustermann', status: 'busy' },
    lastUpdated: { label: 'Yesterday at 1:45 PM', timestamp: 2 },
    lastUpdate: {
      label: 'You recently opened this',
      icon: <OpenRegular />,
    },
  },
  {
    file: { label: 'Training recording', icon: <VideoRegular /> },
    author: { label: 'John Doe', status: 'away' },
    lastUpdated: { label: 'Yesterday at 1:45 PM', timestamp: 2 },
    lastUpdate: {
      label: 'You recently opened this',
      icon: <OpenRegular />,
    },
  },
  {
    file: { label: 'Purchase order', icon: <DocumentPdfRegular /> },
    author: { label: 'Jane Doe', status: 'offline' },
    lastUpdated: { label: 'Tue at 9:30 AM', timestamp: 3 },
    lastUpdate: {
      label: 'You shared this in a Teams chat',
      icon: <PeopleRegular />,
    },
  },
];

const items = new Array(1500).fill(0).map((_, i) => baseItems[i % baseItems.length]);

const columns = [
  createTableColumn<Item>({
    columnId: 'file',
  }),
  createTableColumn<Item>({
    columnId: 'author',
  }),
  createTableColumn<Item>({
    columnId: 'lastUpdated',
  }),
  createTableColumn<Item>({
    columnId: 'lastUpdate',
  }),
];

const RenderRow = ({ index, style, rows }: ReactWindowRenderFnProps) => {
  const { item, selected, appearance, onClick, onKeyDown } = rows[index];
  return (
    <TableRow
      aria-rowindex={index + 2}
      style={style}
      key={item.file.label}
      onKeyDown={onKeyDown}
      onClick={onClick}
      appearance={appearance}
    >
      <TableSelectionCell checked={selected} checkboxIndicator={{ 'aria-label': 'Select row' }} />
      <TableCell>
        <TableCellLayout media={item.file.icon}>
          <strong>[{index}] </strong>
          {item.file.label}
        </TableCellLayout>
      </TableCell>
      <TableCell>
        <TableCellLayout
          media={
            <Avatar
              aria-label={item.author.label}
              name={item.author.label}
              badge={{ status: item.author.status as PresenceBadgeStatus }}
            />
          }
        >
          {item.author.label}
        </TableCellLayout>
      </TableCell>
      <TableCell>{item.lastUpdated.label}</TableCell>
      <TableCell>
        <TableCellLayout media={item.lastUpdate.icon}>{item.lastUpdate.label}</TableCellLayout>
      </TableCell>
    </TableRow>
  );
};

export const Virtualization = (): JSXElement => {
  const appliedScrollbarWidthRef = useApplyScrollbarWidth();

  const {
    getRows,
    selection: { allRowsSelected, someRowsSelected, toggleAllRows, toggleRow, isRowSelected },
  } = useTableFeatures(
    {
      columns,
      items,
    },
    [
      useTableSelection({
        selectionMode: 'multiselect',
        defaultSelectedItems: new Set([0, 1]),
      }),
    ],
  );

  const rows: TableRowData[] = getRows(row => {
    const selected = isRowSelected(row.rowId);
    return {
      ...row,
      onClick: (e: React.MouseEvent) => toggleRow(e, row.rowId),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === ' ') {
          e.preventDefault();
          toggleRow(e, row.rowId);
        }
      },
      selected,
      appearance: selected ? ('brand' as const) : ('none' as const),
    };
  });

  const toggleAllKeydown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === ' ') {
        toggleAllRows(e);
        e.preventDefault();
      }
    },
    [toggleAllRows],
  );

  return (
    <Table noNativeElements aria-label="Table with selection" aria-rowcount={rows.length} style={{ minWidth: '650px' }}>
      <TableHeader>
        <TableRow aria-rowindex={1}>
          <TableSelectionCell
            checked={allRowsSelected ? true : someRowsSelected ? 'mixed' : false}
            onClick={toggleAllRows}
            onKeyDown={toggleAllKeydown}
            checkboxIndicator={{ 'aria-label': 'Select all rows' }}
          />
          <TableHeaderCell>File</TableHeaderCell>
          <TableHeaderCell>Author</TableHeaderCell>
          <TableHeaderCell>Last updated</TableHeaderCell>
          <TableHeaderCell>Last update</TableHeaderCell>
          {/** Scrollbar alignment for the header */}
          <div role="presentation" ref={appliedScrollbarWidthRef} />
        </TableRow>
      </TableHeader>
      <TableBody>
        <VirtualList
          role="presentation"
          rowComponent={RenderRow}
          rowCount={rows.length}
          rowHeight={45}
          rowProps={{ rows }}
          style={{ height: 400, width: '100%' }}
        />
      </TableBody>
    </Table>
  );
};

Virtualization.parameters = {
  docs: {
    description: {
      story: [
        '> Semantic `<table>` elements have are subject to strict layouting by the browser and are not suited',
        'to virtualization in general. Use the `noNativeElements` prop to use a flexbox based layout that will',
        'make virtualization a lot easier.',
        '',
        'The `Table` primitive components are unopinionated with respect to virtualization. They should be compatible',
        'with any virtualization library. Hoisting business logic to a state management',
        'hook like `useTableFeatures`',
        'means that features can persist between the mounting/unmounting that happens during virtualization.',
        'The below example uses the [react-window](https://www.npmjs.com/package/react-window) library.',
        'It targets `react-window@^2.3.0` with React 18 or 19. For older React versions, use',
        '`react-window@1`, `@types/react-window@1`, and the',
        '[v1 `FixedSizeList` API](https://react-window-v1.vercel.app/#/api/FixedSizeList).',
        '',
        'The virtualizer has `role="presentation"` so its default list role does not interrupt the table structure.',
      ].join('\n'),
    },
  },
};
