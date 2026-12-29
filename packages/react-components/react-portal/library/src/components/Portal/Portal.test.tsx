import { act, fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FluentProvider } from '@fluentui/react-provider';
import { PortalMountNodeProvider } from '@fluentui/react-shared-contexts';
import { getParent } from '@fluentui/react-utilities';
import * as React from 'react';

import { Portal } from './Portal';

// React 17 has no transitions
const { startTransition } = React as { startTransition?: (callback: () => void) => void };
const describeWithTransitions = startTransition ? describe : describe.skip;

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

  describe('with a mount node that arrives after the first render', () => {
    const Example = ({ host, children }: { host: HTMLElement; children: React.ReactNode }) => {
      const [mountNode, setMountNode] = React.useState<HTMLElement | undefined>(undefined);
      React.useEffect(() => setMountNode(host), [host]);

      return (
        <PortalMountNodeProvider value={mountNode}>
          <Portal>{children}</Portal>
        </PortalMountNodeProvider>
      );
    };

    let host: HTMLElement;

    beforeEach(() => {
      host = document.createElement('div');
      document.body.appendChild(host);
    });

    afterEach(() => {
      host.remove();
    });

    it('moves there and leaves nothing behind', () => {
      const { container, getByText, unmount } = render(<Example host={host}>Test</Example>);

      expect(getByText('Test').parentElement).toBe(host);
      expect(Array.from(document.body.children)).toEqual([host, container]);

      unmount();
      expect(host.childNodes).toHaveLength(0);
      expect(Array.from(document.body.children)).toEqual([host, container]);
    });

    it('keeps the events and the order of a Portal inside of a Portal', () => {
      const onClick = jest.fn();
      const { getByText } = render(
        <Example host={host}>
          <span>Outer</span>
          <Portal>
            <button onClick={onClick}>Inner</button>
          </Portal>
        </Example>,
      );

      expect(Array.from(host.children)).toEqual([getByText('Outer').parentElement, getByText('Inner').parentElement]);
      fireEvent.click(getByText('Inner'));
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('marks an element that gets the focus with the keyboard', () => {
      const { getByRole } = render(
        <Example host={host}>
          <button>Test</button>
        </Example>,
      );

      userEvent.tab();
      expect(document.activeElement).toBe(getByRole('button'));
      expect(getByRole('button').hasAttribute('data-fui-focus-visible')).toBe(true);
    });
  });

  describeWithTransitions('with a mount node that changes in a transition that suspends', () => {
    let first: HTMLElement;
    let second: HTMLElement;
    let resume: () => void;

    beforeEach(() => {
      first = document.body.appendChild(document.createElement('div'));
      second = document.body.appendChild(document.createElement('div'));
    });

    afterEach(() => {
      first.remove();
      second.remove();
    });

    const setup = () => {
      let isReady = false;
      const promise = new Promise<void>(resolve => {
        resume = () => {
          isReady = true;
          resolve();
        };
      });
      const Suspends = () => {
        if (!isReady) {
          throw promise;
        }
        return null;
      };
      const onClick = jest.fn();
      const Example = () => {
        const [mountNode, setMountNode] = React.useState(first);
        const [count, setCount] = React.useState(0);
        return (
          <React.Suspense fallback="Loading">
            <button onClick={() => startTransition?.(() => setMountNode(second))}>Move</button>
            <button onClick={() => setCount(count + 1)}>Render</button>
            <PortalMountNodeProvider value={mountNode}>
              <Portal>
                <button onClick={onClick}>Content {count}</button>
              </Portal>
            </PortalMountNodeProvider>
            {mountNode === second && <Suspends />}
          </React.Suspense>
        );
      };

      const result = render(<Example />);
      fireEvent.click(result.getByText('Move'));
      expect(result.getByText('Content 0').parentElement?.parentElement).toBe(first);
      return { ...result, onClick };
    };

    it('leaves nothing behind when it unmounts before the content moved', () => {
      setup().unmount();

      expect(first.childNodes).toHaveLength(0);
      expect(second.childNodes).toHaveLength(0);
    });

    it('moves the content together with its events', async () => {
      const { getByText, onClick } = setup();

      fireEvent.click(getByText('Render'));
      await act(async () => resume());

      expect(getByText('Content 1').parentElement?.parentElement).toBe(second);
      expect(second.childNodes).toHaveLength(1);
      expect(first.childNodes).toHaveLength(0);
      fireEvent.click(getByText('Content 1'));
      expect(onClick).toHaveBeenCalledTimes(1);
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
});
