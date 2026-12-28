import * as React from 'react';
import { render } from '@testing-library/react';
import { TableBody } from './TableBody';
import { isConformant } from '../../testing/isConformant';
import type { TableBodyProps } from './TableBody.types';
import { tableContextDefaultValue, TableContextProvider } from '../../contexts/tableContext';
import { TableRow } from '../TableRow/TableRow';
import { TableSelectionCell } from '../TableSelectionCell/TableSelectionCell';

const table = document.createElement('table');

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

  it('does not infer radio positions and preserves explicitly provided positions', () => {
    const { getAllByRole } = render(
      <TableBody>
        <TableRow>
          <TableSelectionCell type="radio" radioIndicator={{ 'aria-posinset': 8, 'aria-setsize': 10 }} />
        </TableRow>
        <TableRow>
          <TableSelectionCell type="radio" />
        </TableRow>
      </TableBody>,
      { container: table },
    );

    const radios = getAllByRole('radio');
    expect(radios[0].getAttribute('aria-posinset')).toBe('8');
    expect(radios[0].getAttribute('aria-setsize')).toBe('10');
    expect(radios[1].hasAttribute('aria-posinset')).toBe(false);
    expect(radios[1].hasAttribute('aria-setsize')).toBe(false);
  });
});
