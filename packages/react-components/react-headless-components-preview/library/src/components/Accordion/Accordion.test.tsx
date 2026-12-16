import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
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

  describe('unmountOnClose', () => {
    const itWithRefCleanup = Number.parseInt(React.version, 10) >= 19 ? it : it.skip;

    itWithRefCleanup.each([false, true])(
      'runs callback ref cleanups on replacement and unmount with unmountOnClose=%s',
      unmountOnClose => {
        const firstCleanup = jest.fn();
        const secondCleanup = jest.fn();
        const firstRef = jest.fn(() => firstCleanup);
        const secondRef = jest.fn(() => secondCleanup);
        const panel = (panelRef: React.Ref<HTMLDivElement>) => (
          <Accordion defaultOpenItems="item-1">
            <AccordionItem value="item-1">
              <AccordionHeader>Item #1 header</AccordionHeader>
              <AccordionPanel ref={panelRef} unmountOnClose={unmountOnClose}>
                Item #1 Panel
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
        );
        const { getByText, rerender, unmount } = render(panel(firstRef));
        expect(firstRef).toHaveBeenCalledWith(getByText('Item #1 Panel'));

        rerender(panel(secondRef));
        expect(firstCleanup).toHaveBeenCalledTimes(1);
        expect(firstRef).toHaveBeenCalledTimes(1);
        expect(secondRef).toHaveBeenCalledWith(getByText('Item #1 Panel'));

        unmount();
        expect(secondCleanup).toHaveBeenCalledTimes(1);
        expect(secondRef).toHaveBeenCalledTimes(1);
      },
    );

    const unmountingPanels = (
      <Accordion defaultOpenItems="item-1">
        {items.map(item => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionHeader>{item.header}</AccordionHeader>
            <AccordionPanel unmountOnClose>{item.panel}</AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
    );

    it('keeps closed panels mounted and inert by default', () => {
      const { getByText } = render(twoPanels);

      expect(getByText('Item #2 Panel')).toHaveAttribute('inert');
    });

    it('does not render initially closed panels when enabled', () => {
      const { getByText, queryByText } = render(unmountingPanels);

      expect(getByText('Item #1 Panel')).toBeInTheDocument();
      expect(queryByText('Item #2 Panel')).toBeNull();
    });

    it('mounts opened panels and unmounts closed panels', async () => {
      const { getByRole, getByText, queryByText } = render(unmountingPanels);

      fireEvent.click(getByRole('button', { name: 'Item #2 header' }));

      expect(getByText('Item #2 Panel')).toBeInTheDocument();
      await waitFor(() => expect(queryByText('Item #1 Panel')).toBeNull());
    });

    it('does not forward unmountOnClose to the DOM or warn about it', async () => {
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      try {
        const { container, getByRole, queryByText } = render(unmountingPanels);

        fireEvent.click(getByRole('button', { name: 'Item #2 header' }));
        await waitFor(() => expect(queryByText('Item #1 Panel')).toBeNull());

        expect(container.querySelector('[unmountonclose]')).toBeNull();
        expect(errorSpy.mock.calls.filter(call => call.join(' ').includes('unmountOnClose'))).toHaveLength(0);
      } finally {
        errorSpy.mockRestore();
      }
    });

    it('omits closed panels from server-rendered markup', () => {
      const html = renderToString(unmountingPanels);

      expect(html).toContain('Item #1 Panel');
      expect(html).not.toContain('Item #2 Panel');
    });

    it('resets content state after closing and reopening', async () => {
      const Counter = () => {
        const [count, setCount] = React.useState(0);
        return <button onClick={() => setCount(count + 1)}>Count: {count}</button>;
      };
      const { getByRole, queryByRole } = render(
        <Accordion collapsible>
          <AccordionItem value="item-2">
            <AccordionHeader>Item #2 header</AccordionHeader>
            <AccordionPanel unmountOnClose>
              <Counter />
            </AccordionPanel>
          </AccordionItem>
        </Accordion>,
      );
      const header = getByRole('button', { name: 'Item #2 header' });

      fireEvent.click(header);
      fireEvent.click(getByRole('button', { name: 'Count: 0' }));
      expect(getByRole('button', { name: 'Count: 1' })).toBeInTheDocument();
      fireEvent.click(header);
      await waitFor(() => expect(queryByRole('button', { name: 'Count: 1', hidden: true })).toBeNull());
      fireEvent.click(header);

      expect(getByRole('button', { name: 'Count: 0' })).toBeInTheDocument();
    });

    it('keeps a closing panel mounted and inert until its exit animation finishes', async () => {
      const { getByText, getByRole, queryByText } = render(unmountingPanels);
      const panel = getByText('Item #1 Panel');
      let finishAnimation!: () => void;
      const finished = new Promise<void>(resolve => {
        finishAnimation = resolve;
      });
      panel.getAnimations = jest.fn().mockReturnValue([
        {
          effect: { target: panel, getComputedTiming: () => ({ endTime: 100 }) },
          playState: 'running',
          finished,
        },
      ]);

      fireEvent.click(getByRole('button', { name: 'Item #2 header' }));
      await waitFor(() => expect(panel.getAnimations).toHaveBeenCalled());

      expect(panel).toBeInTheDocument();
      expect(panel).toHaveAttribute('inert');
      expect(panel).not.toHaveAttribute('data-open');
      await act(async () => finishAnimation());

      expect(queryByText('Item #1 Panel')).toBeNull();
    });
  });
});
