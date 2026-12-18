import * as React from 'react';
import { render } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import { Toolbar } from './Toolbar';
import { isConformant } from '../../testing/isConformant';
import { useToolbarBase_unstable } from './useToolbar';

describe('Toolbar', () => {
  isConformant({
    Component: Toolbar,
    displayName: 'Toolbar',
    testOptions: {
      'consistent-callback-args': {
        legacyCallbacks: ['onCheckedValueChange'],
      },
    },
  });

  // TODO add more tests here, and create visual regression tests in /apps/vr-tests

  it('renders a default state', () => {
    const result = render(<Toolbar>Default Toolbar</Toolbar>);
    expect(result.container).toMatchSnapshot();
  });
});

describe('Toolbar DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(<Toolbar checkedValues={{}} onCheckedValueChange={jest.fn()} size="large" vertical />);

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual([
      'aria-orientation',
      'class',
      'data-tabster',
      'role',
    ]);
  });

  it('applies its arrow navigation attribute when no data-tabster prop is given', () => {
    const { container } = render(<Toolbar />);
    const attribute = (container.firstElementChild as HTMLElement).getAttribute('data-tabster') ?? '';

    expect(JSON.parse(attribute)).toHaveProperty('mover');
  });

  it('applies a data-tabster prop instead of its own arrow navigation attribute', () => {
    const dataTabster = JSON.stringify({ focusable: { ignoreKeydown: { Tab: true } } });
    const { container } = render(<Toolbar data-tabster={dataTabster} />);

    expect((container.firstElementChild as HTMLElement).getAttribute('data-tabster')).toBe(dataTabster);
  });
});

describe('useToolbarBase_unstable base hook', () => {
  it.each([
    ['controlled', { checkedValues: {} }],
    ['uncontrolled', { defaultCheckedValues: {} }],
  ] as const)('does not forward component props to the root slot (%s)', (_, checkedProps) => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { result } = renderHook(() =>
      useToolbarBase_unstable({ ...checkedProps, onCheckedValueChange: jest.fn(), vertical: true }, React.createRef()),
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect(result.current.root).not.toHaveProperty('checkedValues');
    expect(result.current.root).not.toHaveProperty('defaultCheckedValues');
    expect(result.current.root).not.toHaveProperty('onCheckedValueChange');
    expect(result.current.root).not.toHaveProperty('vertical');
  });
});
