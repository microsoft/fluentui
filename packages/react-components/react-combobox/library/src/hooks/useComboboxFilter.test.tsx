import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { useComboboxFilter } from './useComboboxFilter';

describe('useComboboxFilter', () => {
  it('does not forward application-only option fields to the DOM with the default renderer', () => {
    const options = [
      { children: 'Alice', value: 'alice', employeeId: 'E-1', 'data-testid': 'option-alice' },
      { children: 'Bob', value: 'bob', employeeId: 'E-2', disabled: true, 'data-testid': 'option-bob' },
    ];

    const Example = () => <>{useComboboxFilter('', options, {})}</>;
    const { getByTestId } = render(<Example />);

    const alice = getByTestId('option-alice');
    expect(alice.getAttribute('role')).toBe('option');
    expect(alice.textContent).toContain('Alice');
    expect(alice.hasAttribute('employeeid')).toBe(false);
    expect(alice.getAttribute('aria-disabled')).toBeNull();

    const bob = getByTestId('option-bob');
    expect(bob.hasAttribute('employeeid')).toBe(false);
    expect(bob.getAttribute('aria-disabled')).toBe('true');
  });

  it('forwards capture event handlers but not app callbacks from option records with the default renderer', () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const onPointerDownCapture = jest.fn();
    const onArchive = jest.fn();
    const options = [
      {
        children: 'Alice',
        value: 'alice',
        onPointerDownCapture,
        onArchive,
        titleCapture: 'Not an event',
        'data-testid': 'option-alice',
      },
    ];

    const Example = () => <>{useComboboxFilter('', options, {})}</>;
    const { getByTestId } = render(<Example />);

    fireEvent.pointerDown(getByTestId('option-alice'));

    expect(onPointerDownCapture).toHaveBeenCalledTimes(1);
    expect(getByTestId('option-alice').hasAttribute('titlecapture')).toBe(false);
    // React warns about unknown event handler properties such as `onArchive` reaching the DOM
    expect(consoleErrorSpy).not.toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });
});
