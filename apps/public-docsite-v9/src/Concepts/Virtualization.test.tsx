import * as React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';
import { VirtualizedList } from '../../../../packages/react-components/react-list/stories/src/List/VirtualizedList.stories';
import { VirtualizedListWithActionableItems } from '../../../../packages/react-components/react-list/stories/src/List/VirtualizedListWithActionableItems.stories';
import { Virtualization as VirtualizedTable } from '../../../../packages/react-components/react-table/stories/src/Table/Virtualization.stories';
import { Virtualization as VirtualizedTree } from '../../../../packages/react-components/react-tree/stories/src/Tree/Virtualization.stories';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <FluentProvider theme={webLightTheme}>{children}</FluentProvider>
);

describe('react-window v2 examples', () => {
  it('renders a bounded list with valid div-based markup and full-list positions', () => {
    const { getByRole, getAllByRole } = render(<VirtualizedList />, { wrapper });
    const list = getByRole('list', { name: 'Countries' });
    const rows = getAllByRole('listitem');

    expect(list.tagName).toBe('DIV');
    expect(list).toHaveAttribute('tabindex', '0');
    expect(rows[0]).toHaveTextContent('Afghanistan');
    expect(rows[0]).toHaveAttribute('aria-posinset', '1');
    expect(rows.every(row => row.tagName === 'DIV' && row.parentElement === list)).toBe(true);
    expect(rows.length).toBeLessThan(Number(rows[0].getAttribute('aria-setsize')));
  });

  it('keeps actionable rows wired to their country', () => {
    const alert = jest.spyOn(globalThis, 'alert').mockImplementation(() => undefined);
    try {
      const { getAllByRole } = render(<VirtualizedListWithActionableItems />, { wrapper });
      userEvent.click(getAllByRole('listitem')[0]);
      expect(alert).toHaveBeenCalledWith('Afghanistan');
    } finally {
      alert.mockRestore();
    }
  });

  it('preserves the table structure without introducing a nested list role', () => {
    const { getByRole, getAllByRole, queryByRole } = render(<VirtualizedTable />, { wrapper });

    expect(getByRole('table', { name: 'Table with selection' })).toBeInTheDocument();
    expect(queryByRole('list')).toBeNull();
    expect(getAllByRole('row').length).toBeGreaterThan(1);
  });

  it('focuses an offscreen tree item after its row is rendered', async () => {
    const originalScrollTo = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo');
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value(this: HTMLElement, options: ScrollToOptions) {
        this.scrollTop = options.top ?? 0;
        fireEvent.scroll(this);
      },
    });

    try {
      const { getByRole } = render(<VirtualizedTree />, { wrapper });
      const first = getByRole('treeitem', { name: 'Level 1, item 1' });
      first.focus();
      userEvent.keyboard('{ArrowRight}');
      expect(first).toHaveAttribute('aria-expanded', 'true');

      userEvent.keyboard('{End}');
      await waitFor(() => expect(getByRole('treeitem', { name: 'Level 1, item 2' })).toHaveFocus());
    } finally {
      if (originalScrollTo) {
        Object.defineProperty(HTMLElement.prototype, 'scrollTo', originalScrollTo);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
      }
    }
  });
});
