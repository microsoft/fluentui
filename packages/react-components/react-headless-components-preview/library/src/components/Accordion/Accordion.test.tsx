import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { Accordion } from './Accordion';
import { AccordionHeader } from './AccordionHeader/AccordionHeader';
import { AccordionItem } from './AccordionItem/AccordionItem';
import { AccordionPanel } from './AccordionPanel/AccordionPanel';

describe('Accordion', () => {
  isConformant({
    Component: Accordion,
    displayName: 'Accordion',
  });

  const items = [
    {
      id: 'item-1',
      header: 'Item #1 header',
      panel: 'Item #1 Panel',
    },
    {
      id: 'item-2',
      header: 'Item #2 header',
      panel: 'Item #2 Panel',
    },
  ];

  it('renders a default state', () => {
    const { getAllByRole, getByText } = render(
      <Accordion className="accordion" defaultOpenItems={items[0].id}>
        {items.map(item => (
          <AccordionItem className="accordion-item" key={item.id} value={item.id}>
            <AccordionHeader className="accordion-header">{item.header}</AccordionHeader>
            <AccordionPanel className="accordion-panel">{item.panel}</AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>,
    );

    const buttons = getAllByRole('button');
    expect(buttons).toHaveLength(2);

    // First item is open
    expect(buttons[0]).toHaveAttribute('aria-expanded', 'true');
    expect(getByText('Item #1 header')).toBeInTheDocument();
    expect(getByText('Item #1 Panel')).toBeInTheDocument();

    // Second item is closed
    expect(buttons[1]).toHaveAttribute('aria-expanded', 'false');
    expect(getByText('Item #2 header')).toBeInTheDocument();
    expect(getByText('Item #2 Panel')).toBeInTheDocument();
  });

  it('marks closed panels as inert without React attribute warnings', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { getByText, getAllByRole } = render(
      <Accordion defaultOpenItems="item-1">
        {items.map(item => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionHeader>{item.header}</AccordionHeader>
            <AccordionPanel>
              <button>{item.panel}</button>
            </AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>,
    );

    const panel1 = getByText('Item #1 Panel').parentElement as HTMLElement;
    const panel2 = getByText('Item #2 Panel').parentElement as HTMLElement;

    expect(panel1).not.toHaveAttribute('inert');
    expect(panel2).toHaveAttribute('inert');

    fireEvent.click(getAllByRole('button', { name: 'Item #2 header' })[0]);

    expect(panel1).toHaveAttribute('inert');
    expect(panel2).not.toHaveAttribute('inert');

    const warnings = errorSpy.mock.calls.filter(call => String(call[0]).includes('non-boolean attribute'));
    errorSpy.mockRestore();
    expect(warnings).toHaveLength(0);
  });
});
