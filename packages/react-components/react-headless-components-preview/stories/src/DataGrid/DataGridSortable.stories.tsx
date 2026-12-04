import * as React from 'react';
import { StoryGrid } from './utils';

export const Sortable = (): React.ReactNode => (
  <StoryGrid sortable defaultSortState={{ sortColumn: 'file', sortDirection: 'ascending' }} />
);

Sortable.parameters = {
  docs: {
    description: {
      story:
        'Sortable columns render their header content inside a button. The sorted header cell exposes `data-sort-direction` and `aria-sort`. Every column has a `compare` function, so every column is sortable; a column without one is not.',
    },
  },
};
