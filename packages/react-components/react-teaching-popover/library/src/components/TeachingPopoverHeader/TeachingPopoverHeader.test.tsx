import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { TeachingPopoverHeader } from './TeachingPopoverHeader';
import type { TeachingPopoverHeaderProps } from './TeachingPopoverHeader.types';

describe('TeachingPopoverHeader', () => {
  isConformant<TeachingPopoverHeaderProps>({
    Component: TeachingPopoverHeader,
    displayName: 'TeachingPopoverHeader',
  });

  // TODO add more tests here, and create visual regression tests in /apps/vr-tests

  it('renders a default state', () => {
    const result = render(<TeachingPopoverHeader>Default TeachingPopoverHeader</TeachingPopoverHeader>);
    expect(result.container).toMatchSnapshot();
  });
});

describe('TeachingPopoverHeader DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(
      <TeachingPopoverHeader icon={<span />} dismissButton={<span />}>
        Header
      </TeachingPopoverHeader>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual(['class']);
  });
});

describe('TeachingPopoverHeader dismissButton type', () => {
  it.each([
    [undefined, 'button', 0],
    ['submit', 'submit', 1],
  ] as const)('dismissButton type=%p renders type=%p', (type, expected, submitCalls) => {
    const onSubmit = jest.fn((event: React.FormEvent) => event.preventDefault());
    const { getByRole } = render(
      <form onSubmit={onSubmit}>
        <TeachingPopoverHeader dismissButton={{ type }}>Header</TeachingPopoverHeader>
      </form>,
    );

    const dismissButton = getByRole('button', { name: 'dismiss' });
    expect(dismissButton.getAttribute('type')).toBe(expected);
    fireEvent.click(dismissButton);
    expect(onSubmit).toHaveBeenCalledTimes(submitCalls);
  });
});
