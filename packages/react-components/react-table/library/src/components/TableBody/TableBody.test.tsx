import * as React from 'react';
import { render } from '@testing-library/react';
import { TableBody } from './TableBody';
import { isConformant } from '../../testing/isConformant';
import type { TableBodyProps } from './TableBody.types';
import { tableContextDefaultValue, TableContextProvider } from '../../contexts/tableContext';
import { TableCell } from '../TableCell/TableCell';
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
