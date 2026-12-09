import * as React from 'react';

import type { JSXElement, PresenceBadgeStatus, TableColumnDefinition, TableRowId } from '@fluentui/react-components';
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
  TableRow,
  Table,
  TableHeader,
  TableHeaderCell,
  TableSelectionCell,
  TableSingleSelectionBody,
  TableCellLayout,
  createTableColumn,
} from '@fluentui/react-components';

type FileCell = {
  label: string;
  icon: JSXElement;
};

type LastUpdatedCell = {
  label: string;
  timestamp: number;
};

type LastUpdateCell = {
  label: string;
  icon: JSXElement;
};

type AuthorCell = {
  label: string;
  status: PresenceBadgeStatus;
};

type Item = {
  file: FileCell;
  author: AuthorCell;
  lastUpdated: LastUpdatedCell;
  lastUpdate: LastUpdateCell;
};

const items: Item[] = [
  {
    file: { label: 'Meeting notes', icon: <DocumentRegular /> },
    author: { label: 'Max Mustermann', status: 'available' },
    lastUpdated: { label: '7h ago', timestamp: 3 },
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
    lastUpdated: { label: 'Tue at 9:30 AM', timestamp: 1 },
    lastUpdate: {
      label: 'You shared this in a Teams chat',
      icon: <PeopleRegular />,
    },
  },
];

const columns: TableColumnDefinition<Item>[] = [
  createTableColumn<Item>({
    columnId: 'file',
    renderCell: item => <TableCellLayout media={item.file.icon}>{item.file.label}</TableCellLayout>,
  }),
  createTableColumn<Item>({
    columnId: 'author',
    renderCell: item => (
      <TableCellLayout
        media={
          <Avatar aria-label={item.author.label} name={item.author.label} badge={{ status: item.author.status }} />
        }
      >
        {item.author.label}
      </TableCellLayout>
    ),
  }),
  createTableColumn<Item>({
    columnId: 'lastUpdated',
    renderCell: item => item.lastUpdated.label,
  }),
  createTableColumn<Item>({
    columnId: 'lastUpdate',
    renderCell: item => <TableCellLayout media={item.lastUpdate.icon}>{item.lastUpdate.label}</TableCellLayout>,
  }),
];

export const SingleSelectControlled = (): JSXElement => {
  const [selectedRows, setSelectedRows] = React.useState(() => new Set<TableRowId>([items[1].file.label]));

  return (
    <Table aria-label="Table with controlled single selection" style={{ minWidth: '550px' }}>
      <TableHeader>
        <TableRow>
          <TableSelectionCell type="radio" invisible />
          <TableHeaderCell>File</TableHeaderCell>
          <TableHeaderCell>Author</TableHeaderCell>
          <TableHeaderCell>Last updated</TableHeaderCell>
          <TableHeaderCell>Last update</TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableSingleSelectionBody
        items={items}
        columns={columns}
        getRowId={item => item.file.label}
        getSelectionLabel={item => `Select ${item.file.label}`}
        selectedItems={selectedRows}
        onSelectionChange={(_event, data) => setSelectedRows(data.selectedItems)}
      />
    </Table>
  );
};

SingleSelectControlled.parameters = {
  docs: {
    description: {
      story: [
        '`TableSingleSelectionBody` supports controlled selection with `selectedItems` and `onSelectionChange`.',
        'It owns the rows and selection cells and supplies radio position and set-size metadata.',
      ].join('\n'),
    },
  },
};
