import * as React from 'react';
import { render, act, fireEvent } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { MessageBar } from './MessageBar';
import { renderMessageBar_unstable } from './renderMessageBar';
import { useMessageBar_unstable } from './useMessageBar';
import { AnnounceProvider } from '@fluentui/react-shared-contexts';
import { MessageBarBody } from '../MessageBarBody/MessageBarBody';
import { MessageBarTitle } from '../MessageBarTitle/MessageBarTitle';
import { MessageBarActions } from '../MessageBarActions/MessageBarActions';
import { resetIdsForTests } from '@fluentui/react-utilities';
import type { MessageBarProps } from './MessageBar.types';
import { messageBarClassNames } from './useMessageBarStyles.styles';

describe('MessageBar', () => {
  beforeAll(() => {
    // https://github.com/jsdom/jsdom/issues/3368
    global.ResizeObserver = class ResizeObserver {
      public observe() {
        // do nothing
      }
      public unobserve() {
        // do nothing
      }
      public disconnect() {
        // do nothing
      }
    };
  });

  beforeEach(() => {
    resetIdsForTests();
  });

  isConformant<MessageBarProps>({
    Component: MessageBar,
    displayName: 'MessageBar',
    testOptions: {
      'make-styles-overrides-win': {
        // Without a MessageBarTitle, MessageBar renders a second time on mount to remove aria-labelledby
        callCount: 2,
      },
      'has-static-classnames': [
        {
          props: {
            icon: 'Icon',
            layout: 'multiline',
          },
        },
      ],
      // TODO: https://github.com/microsoft/fluentui/issues/19618
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
  });

  it('renders a default state', () => {
    const result = render(<MessageBar>Default MessageBar</MessageBar>);
    expect(result.container).toMatchSnapshot();
  });

  it.each([
    ['assertive', 'error'] as const,
    ['assertive', 'warning'] as const,
    ['assertive', 'success'] as const,
    ['polite', 'info'] as const,
  ])('should announce %s with %s intent', (politeness, intent) => {
    const announce = jest.fn();
    render(
      <AnnounceProvider value={{ announce }}>
        <MessageBar intent={intent}>
          <MessageBarBody>
            <MessageBarTitle>Title</MessageBarTitle>Body
          </MessageBarBody>
        </MessageBar>
      </AnnounceProvider>,
    );

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Title Body', {
      alert: politeness === 'assertive',
      polite: politeness === 'polite',
    });
  });

  it.each([['assertive', 'info'] as const, ['polite', 'error'] as const])(
    'should announce with explicit %s politeness over %s intent',
    (politeness, intent) => {
      const announce = jest.fn();
      render(
        <AnnounceProvider value={{ announce }}>
          <MessageBar intent={intent} politeness={politeness}>
            <MessageBarBody>
              <MessageBarTitle>Title</MessageBarTitle>Body
            </MessageBarBody>
          </MessageBar>
        </AnnounceProvider>,
      );

      expect(announce).toHaveBeenCalledWith('Title Body', {
        alert: politeness === 'assertive',
        polite: politeness === 'polite',
      });
    },
  );

  it('should announce actions', () => {
    const announce = jest.fn();
    render(
      <AnnounceProvider value={{ announce }}>
        <MessageBar>
          <MessageBarBody>
            <MessageBarTitle>Title</MessageBarTitle>Body
          </MessageBarBody>
          <MessageBarActions containerAction={<button>Container action</button>}>
            <button>Action 1</button>
            <button>Action 2</button>
          </MessageBarActions>
        </MessageBar>
      </AnnounceProvider>,
    );

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Title Body,Action 1,Action 2', expect.anything());
  });

  it('should announce text between the actions', () => {
    const announce = jest.fn();
    render(
      <AnnounceProvider value={{ announce }}>
        <MessageBar>
          <MessageBarBody>Body</MessageBarBody>
          <MessageBarActions>
            <button>Action 1</button>
            or
            <button>Action 2</button>
          </MessageBarActions>
        </MessageBar>
      </AnnounceProvider>,
    );

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Body,Action 1,or,Action 2', expect.anything());
  });

  it.each([
    [
      'a title and a body',
      () => (
        <MessageBarBody>
          <MessageBarTitle>Title</MessageBarTitle>Body
        </MessageBarBody>
      ),
      'Title Body',
    ],
    [
      'a title with its own id',
      () => (
        <MessageBarBody>
          <MessageBarTitle id="own-id">Title</MessageBarTitle>Body
        </MessageBarBody>
      ),
      'Title Body',
    ],
    [
      'a title that is followed by a space',
      () => (
        <MessageBarBody>
          <MessageBarTitle>Title</MessageBarTitle> Body
        </MessageBarBody>
      ),
      'Title Body',
    ],
    [
      'a title that is followed by an element',
      () => (
        <MessageBarBody>
          <MessageBarTitle>Title</MessageBarTitle>
          <a href="#">Link</a>
        </MessageBarBody>
      ),
      'Title Link',
    ],
    [
      'a title inside another element',
      () => (
        <MessageBarBody>
          <div>
            <MessageBarTitle>Title</MessageBarTitle>
          </div>
          Body
        </MessageBarBody>
      ),
      'Title Body',
    ],
    [
      'an empty title',
      () => (
        <MessageBarBody>
          <MessageBarTitle />
          Body
        </MessageBarBody>
      ),
      'Body',
    ],
    [
      'only a title',
      () => (
        <MessageBarBody>
          <MessageBarTitle>Title</MessageBarTitle>
        </MessageBarBody>
      ),
      'Title',
    ],
    ['only a body', () => <MessageBarBody>Body</MessageBarBody>, 'Body'],
  ])('should announce %s', (_, renderBody, message) => {
    const announce = jest.fn();
    render(
      <AnnounceProvider value={{ announce }}>
        <MessageBar>{renderBody()}</MessageBar>
      </AnnounceProvider>,
    );

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(message, expect.anything());
  });

  describe('should not flicker during reflow', () => {
    let originalResizeObserver: typeof ResizeObserver;
    let resizeCallback: ResizeObserverCallback | undefined;
    let observedElement: HTMLElement | undefined;

    beforeAll(() => {
      originalResizeObserver = global.ResizeObserver;
      global.ResizeObserver = class MockResizeObserver {
        constructor(cb: ResizeObserverCallback) {
          resizeCallback = cb;
        }
        public observe(el: Element) {
          observedElement = el as HTMLElement;
          Object.defineProperty(observedElement, 'scrollWidth', {
            configurable: true,
            get() {
              return 640;
            },
          });
        }
        public unobserve() {
          /* noop */
        }
        public disconnect() {
          /* noop */
        }
      } as unknown as typeof ResizeObserver;
    });

    afterAll(() => {
      global.ResizeObserver = originalResizeObserver;
    });

    beforeEach(() => {
      jest.useFakeTimers();
      resizeCallback = undefined;
      observedElement = undefined;
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    const renderMessageBar = () =>
      render(
        <MessageBar>
          <MessageBarBody>
            <MessageBarTitle>Title</MessageBarTitle>
            This message bar body is long enough that it needs to reflow to multiple lines.
          </MessageBarBody>
        </MessageBar>,
      );

    const isReflowing = (container: HTMLElement) =>
      container.querySelector(`.${messageBarClassNames.bottomReflowSpacer}`) !== null;

    // Simulate the container being resized (e.g. dragging the window / page) to a given width.
    const notifyResize = (inlineSize: number) =>
      act(() => {
        resizeCallback?.(
          [
            {
              target: observedElement,
              borderBoxSize: [{ inlineSize, blockSize: 0 }],
            } as unknown as ResizeObserverEntry,
          ],
          {} as ResizeObserver,
        );
      });

    const resizeTo = (inlineSize: number) => {
      notifyResize(inlineSize);
      act(() => {
        jest.runOnlyPendingTimers();
      });
    };

    it('defers layout changes until after resize observer delivery', () => {
      const { container } = renderMessageBar();

      notifyResize(observedElement!.scrollWidth - 100);
      expect(isReflowing(container)).toBe(false);

      act(() => {
        jest.runOnlyPendingTimers();
      });
      expect(isReflowing(container)).toBe(true);
    });

    it('cancels a queued layout update when the message bar unmounts', () => {
      const { unmount } = renderMessageBar();

      notifyResize(observedElement!.scrollWidth - 100);
      expect(jest.getTimerCount()).toBeGreaterThan(0);
      unmount();

      expect(jest.getTimerCount()).toBe(0);
    });

    it('reflows to multiline when the container is narrower than the content', () => {
      const { container } = renderMessageBar();
      const singleLineWidth = observedElement!.scrollWidth;

      // Wider than the content - stays single line.
      resizeTo(singleLineWidth + 100);
      expect(isReflowing(container)).toBe(false);

      // Narrower than the content - reflows to multiline.
      resizeTo(singleLineWidth - 100);
      expect(isReflowing(container)).toBe(true);
    });

    it('does not flicker while the container width changes during a drag resize', () => {
      const { container } = renderMessageBar();
      const singleLineWidth = observedElement!.scrollWidth;

      // Narrow enough to reflow.
      resizeTo(singleLineWidth - 100);
      expect(isReflowing(container)).toBe(true);

      // Simulate a drag where the width changes but always stays below the width of the single line layout.
      const observed: boolean[] = [];
      for (const width of [singleLineWidth - 120, singleLineWidth - 40, singleLineWidth - 80, singleLineWidth - 10]) {
        resizeTo(width);
        observed.push(isReflowing(container));
      }

      // It must stay multiline the entire time - no toggling back to single line.
      expect(observed).toEqual([true, true, true, true]);
    });

    it('returns to single line only once there is room for the content again', () => {
      const { container } = renderMessageBar();
      const singleLineWidth = observedElement!.scrollWidth;

      resizeTo(singleLineWidth - 100);
      expect(isReflowing(container)).toBe(true);

      // Growing but still not enough room - stays reflowed.
      resizeTo(singleLineWidth - 1);
      expect(isReflowing(container)).toBe(true);

      // Enough room for the single line layout again - returns to single line.
      resizeTo(singleLineWidth);
      expect(isReflowing(container)).toBe(false);
    });
  });

  describe('aria-labelledby', () => {
    const getGroup = (container: HTMLElement) => container.querySelector('[role="group"]') as HTMLElement;

    it('should point at its MessageBarTitle', () => {
      const { container, getByText } = render(
        <MessageBar>
          <MessageBarBody>
            <MessageBarTitle>Title</MessageBarTitle>Body
          </MessageBarBody>
        </MessageBar>,
      );

      expect(getGroup(container).getAttribute('aria-labelledby')).toBe(getByText('Title').id);
    });

    it('should point at a MessageBarTitle with its own id', () => {
      const { container } = render(
        <MessageBar>
          <MessageBarBody>
            <MessageBarTitle id="own-id">Title</MessageBarTitle>Body
          </MessageBarBody>
        </MessageBar>,
      );

      expect(getGroup(container).getAttribute('aria-labelledby')).toBe('own-id');
    });

    it('should follow the MessageBarTitle in a custom MessageBar that does not pass registerTitle', () => {
      const CustomMessageBar = React.forwardRef<HTMLDivElement, MessageBarProps>((props, ref) => {
        const state = useMessageBar_unstable(props, ref);
        const { layout, actionsRef, bodyRef, titleId } = state;

        return renderMessageBar_unstable(state, { messageBar: { layout, actionsRef, bodyRef, titleId } });
      });
      const getMessageBar = (title?: React.ReactNode) => (
        <CustomMessageBar>
          <MessageBarBody>{title}Body</MessageBarBody>
        </CustomMessageBar>
      );
      const { container, getByText, rerender } = render(getMessageBar(<MessageBarTitle>Title</MessageBarTitle>));

      expect(getByText('Title').id).not.toBe('');
      expect(getGroup(container).getAttribute('aria-labelledby')).toBe(getByText('Title').id);

      rerender(getMessageBar());
      expect(getGroup(container).hasAttribute('aria-labelledby')).toBe(false);

      rerender(getMessageBar(<MessageBarTitle>Title</MessageBarTitle>));
      expect(getGroup(container).getAttribute('aria-labelledby')).toBe(getByText('Title').id);
    });

    it('should not be set without a MessageBarTitle', () => {
      const { container } = render(
        <MessageBar>
          <MessageBarBody>Body</MessageBarBody>
        </MessageBar>,
      );

      expect(getGroup(container).hasAttribute('aria-labelledby')).toBe(false);
    });

    it('should follow a MessageBarTitle that is rendered later or removed', () => {
      const Body = () => {
        const [showTitle, setShowTitle] = React.useState(false);

        return (
          <MessageBarBody>
            {showTitle && <MessageBarTitle>Title</MessageBarTitle>}Body
            <button onClick={() => setShowTitle(show => !show)}>Toggle title</button>
          </MessageBarBody>
        );
      };
      const { container, getByRole, getByText } = render(
        <MessageBar>
          <Body />
        </MessageBar>,
      );
      const group = getGroup(container);

      expect(group.hasAttribute('aria-labelledby')).toBe(false);

      fireEvent.click(getByRole('button'));
      expect(group.getAttribute('aria-labelledby')).toBe(getByText('Title').id);

      fireEvent.click(getByRole('button'));
      expect(group.hasAttribute('aria-labelledby')).toBe(false);
    });
  });
});

describe('MessageBar DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(
      <MessageBar intent="warning" layout="multiline" politeness="polite" shape="square" icon={<span />}>
        Message
      </MessageBar>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual(['class', 'role']);
  });
});
