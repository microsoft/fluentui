import * as React from 'react';
import { renderToString } from 'react-dom/server';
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

  const twoPanels = (
    <Accordion defaultOpenItems="item-1">
      {items.map(item => (
        <AccordionItem key={item.id} value={item.id}>
          <AccordionHeader>{item.header}</AccordionHeader>
          <AccordionPanel>{item.panel}</AccordionPanel>
        </AccordionItem>
      ))}
    </Accordion>
  );

  it('marks closed panels as inert without React attribute warnings', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { getByText, getByRole } = render(twoPanels);

    const panel1 = getByText('Item #1 Panel');
    const panel2 = getByText('Item #2 Panel');

    expect(panel1).not.toHaveAttribute('inert');
    expect(panel2).toHaveAttribute('inert');

    fireEvent.click(getByRole('button', { name: 'Item #2 header' }));

    expect(panel1).toHaveAttribute('inert');
    expect(panel2).not.toHaveAttribute('inert');

    const warnings = errorSpy.mock.calls.filter(call => call.join(' ').includes('inert'));
    errorSpy.mockRestore();
    expect(warnings).toHaveLength(0);
  });

  it('keeps inert in server-rendered markup of a closed panel', () => {
    const html = renderToString(twoPanels);

    expect(html).toContain('<div tabindex="-1" inert="">Item #2 Panel</div>');
    expect(html).toContain('<div data-open="">Item #1 Panel</div>');
  });

  it('keeps a consumer-passed inert on an open panel', () => {
    const { getByText } = render(
      <Accordion defaultOpenItems="item-1">
        <AccordionItem value="item-1">
          <AccordionHeader>Item #1 header</AccordionHeader>
          <AccordionPanel inert>Item #1 Panel</AccordionPanel>
        </AccordionItem>
      </Accordion>,
    );

    expect(getByText('Item #1 Panel')).toHaveAttribute('inert');
  });
});
