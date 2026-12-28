import { render } from '@testing-library/react';
import { FluentProvider } from '@fluentui/react-provider';
import { getParent } from '@fluentui/react-utilities';
import * as React from 'react';

import { Portal } from './Portal';

describe('Portal', () => {
  /**
   * Note: see more visual regression tests for Portal in /apps/vr-tests.
   */
  it('renders a default state', () => {
    const children = 'test';
    const { getByText } = render(<Portal>{children}</Portal>);

    expect(getByText(children)).toMatchSnapshot();
  });

  it('applies "dir" attribute based on a context value', () => {
    const theme = {};
    const { getByText } = render(
      <>
        <FluentProvider dir="ltr" theme={theme}>
          <Portal>LTR</Portal>
        </FluentProvider>
        <FluentProvider dir="rtl" theme={theme}>
          <Portal>RTL</Portal>
        </FluentProvider>
      </>,
    );

    expect(getByText('LTR')).toHaveAttribute('dir', 'ltr');
    expect(getByText('RTL')).toHaveAttribute('dir', 'rtl');
  });

  it('applies "zIndex" style', () => {
    const { getByText } = render(<Portal>Test</Portal>);
    const element = getByText('Test');

    expect(element).toHaveStyle({
      zIndex: 1000000,
    });
  });

  it('should not set virtual parent if mount node contains virtual parent', () => {
    const Test = () => {
      const [el, setEl] = React.useState<HTMLDivElement | null>(null);
      return (
        <div id="parent">
          <div id="container" ref={setEl}>
            <Portal mountNode={el}>Foo</Portal>
          </div>
        </div>
      );
    };

    const { container } = render(<Test />);

    const mountNode = container.querySelector<HTMLSpanElement>('#container');
    expect((getParent(mountNode) as HTMLElement).id).toBe('parent');
  });

  it.each([
    ['later than', false],
    ['together with', true],
  ])('should not make a loop of parents when a nested portal opens %s the portal in its mount node', (_, together) => {
    // As for a submenu that is mounted in the dialog around its menu
    const Test = () => {
      const [el, setEl] = React.useState<HTMLDivElement | null>(null);
      return (
        <div ref={setEl}>
          {(el || !together) && (
            <Portal>
              {el && (
                <Portal mountNode={el}>
                  <button>Nested</button>
                </Portal>
              )}
            </Portal>
          )}
        </div>
      );
    };
    const { getByText } = render(<Test />);

    const parents = new Set<Node>();
    let node: Node | null = getByText('Nested');
    while (node && !parents.has(node)) {
      parents.add(node);
      node = getParent(node);
    }
    expect(node).toBeNull();
  });
});
