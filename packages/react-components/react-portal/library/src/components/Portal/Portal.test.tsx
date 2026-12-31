import { render } from '@testing-library/react';
import { FluentProvider } from '@fluentui/react-provider';
import { getParent } from '@fluentui/react-utilities';
import * as React from 'react';

import { Portal } from './Portal';

describe('Portal', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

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
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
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
    expect(warn).not.toHaveBeenCalled();
  });

  it('should not set virtual parent if mount node contains the shadow root around virtual parent', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const mountNode = document.body.appendChild(document.createElement('div'));
    const shadowRoot = mountNode.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    const container = shadowRoot.appendChild(document.createElement('div'));

    render(<Portal mountNode={mountNode}>Foo</Portal>, { container });

    expect(getParent(mountNode)).toBe(document.body);
    expect(warn).not.toHaveBeenCalled();
    mountNode.remove();
  });

  it.each([
    ['later than', false],
    ['together with', true],
  ])('should warn and not make a loop when a nested portal opens %s the portal in its mount node', (_, together) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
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
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('A "mountNode" contains the component that uses it'));
  });
});
