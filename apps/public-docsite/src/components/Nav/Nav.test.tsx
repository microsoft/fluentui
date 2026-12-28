import * as React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { registerIcons } from '@fluentui/react';
import { getItem, setItem } from '@fluentui/utilities/lib/sessionStorage';
import { Nav } from './Nav';

describe('docsite Nav', () => {
  const pages = [
    { title: 'Button', url: '#/controls/ios/button' },
    { title: 'Avatar', url: '#/controls/ios/avatar' },
  ];

  beforeAll(() => {
    registerIcons({ icons: { Search: 'search', GroupedList: 'categories', Ascending: 'ascending', Clear: 'clear' } });
  });

  it('keeps every mobile navigation link in the normal tab order', () => {
    render(
      <Nav pages={pages} isSmallScreen searchablePageTitle="Controls" navigationLabel="Controls section navigation" />,
    );

    expect(screen.getByRole('navigation').getAttribute('aria-label')).toBe('Controls section navigation');
    for (const link of screen.getAllByRole('link')) {
      expect(link.tabIndex).toBe(0);
    }
  });

  it('preserves the existing desktop FocusZone', () => {
    const { container } = render(<Nav pages={pages} navigationLabel="Controls section navigation" />);

    expect(container.querySelector('[data-focuszone-id]')).not.toBeNull();
  });

  it('uses the searchable page title when no navigation label is provided', () => {
    render(<Nav pages={pages} searchablePageTitle="Controls" />);

    expect(screen.getByRole('navigation', { name: 'Controls' })).toBeTruthy();
  });

  it('defaults the navigation label to Pages', () => {
    render(<Nav pages={pages} />);

    expect(screen.getByRole('navigation', { name: 'Pages' })).toBeTruthy();
  });

  describe('search announcements', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const search = (value: string) => {
      const input = screen.getByRole('searchbox');
      act(() => input.focus());
      fireEvent.change(input, { target: { value } });
      act(() => jest.runOnlyPendingTimers());
      expect(input.ownerDocument.activeElement).toBe(input);
      return input;
    };

    it('announces plural, singular, same-count and no-results searches in a persistent polite region', () => {
      render(<Nav pages={pages} searchablePageTitle="Controls" />);
      const status = screen.getByRole('status');
      expect(status.textContent).toBe('');
      expect(status.getAttribute('aria-live')).toBe('polite');

      search('t');
      expect(status.textContent).toBe('2 results for "t".');
      expect(screen.getAllByRole('link')).toHaveLength(2);

      search('button');
      expect(status.textContent).toBe('1 result for "button".');
      expect(screen.getByRole('link', { name: 'Button' })).toBeTruthy();

      search('avatar');
      expect(status.textContent).toBe('1 result for "avatar".');
      expect(screen.getByRole('link', { name: 'Avatar' })).toBeTruthy();

      search('Test');
      expect(status.textContent).toBe('No results for "Test".');
      expect(screen.queryByRole('link')).toBeNull();
      expect(screen.getByRole('status')).toBe(status);
    });

    it.each(['button', 'Escape', 'deletion'])('announces restored results when cleared with %s', method => {
      render(<Nav pages={pages} searchablePageTitle="Controls" />);
      const input = search('button') as HTMLInputElement;

      if (method === 'button') {
        fireEvent.click(screen.getByRole('button', { name: 'Clear text' }));
      } else if (method === 'Escape') {
        fireEvent.keyDown(input, { which: 27, keyCode: 27, key: 'Escape' });
      } else {
        fireEvent.change(input, { target: { value: '' } });
      }
      act(() => jest.runOnlyPendingTimers());

      expect(input.value).toBe('');
      expect(input.ownerDocument.activeElement).toBe(input);
      expect(screen.getByRole('status').textContent).toBe('Search cleared. 2 results available.');
      expect(screen.getAllByRole('link')).toHaveLength(2);
    });

    it('counts nested matching links but not hidden pages or category headings', () => {
      const previousSortState = getItem('navSortState');
      setItem('navSortState', 'alphabetized');
      render(
        <Nav
          pages={[
            {
              title: 'Inputs',
              isCategory: true,
              pages: [
                ...pages,
                { title: 'Nested', isCategory: true, pages: [{ title: 'Button child', url: '#/child' }] },
              ],
            },
            { title: 'Button hidden', url: '#/hidden', isHiddenFromMainNav: true },
            { title: 'Button parent', url: '#/parent' },
          ]}
          searchablePageTitle="Controls"
        />,
      );
      setItem('navSortState', previousSortState || 'categories');

      search('button');
      expect(screen.getByRole('status').textContent).toBe('3 results for "button".');
      expect(screen.getAllByRole('link')).toHaveLength(3);
    });

    it('debounces announcements and cancels pending results when pages change', () => {
      const { rerender, unmount } = render(<Nav pages={pages} searchablePageTitle="Controls" />);
      const input = screen.getByRole('searchbox');
      fireEvent.change(input, { target: { value: 'b' } });
      fireEvent.change(input, { target: { value: 'button' } });
      act(() => jest.advanceTimersByTime(299));
      expect(screen.getByRole('status').textContent).toBe('');
      act(() => jest.advanceTimersByTime(1));
      expect(screen.getByRole('status').textContent).toBe('1 result for "button".');

      fireEvent.change(input, { target: { value: 'Test' } });
      rerender(<Nav pages={[...pages]} searchablePageTitle="Controls" />);
      act(() => jest.runOnlyPendingTimers());
      expect(screen.getByRole('status').textContent).toBe('');
      expect(screen.getAllByRole('link')).toHaveLength(2);

      fireEvent.change(input, { target: { value: 'button' } });
      unmount();
      act(() => jest.runOnlyPendingTimers());
    });
  });
});
