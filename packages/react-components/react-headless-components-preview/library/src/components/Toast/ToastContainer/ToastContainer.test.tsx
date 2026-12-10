import * as React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { resetIdsForTests } from '@fluentui/react-utilities';
import { isConformant } from '../../../testing/isConformant';
import type { ToastContainerProps } from './ToastContainer.types';
import { ToastContainer } from './ToastContainer';
import { ToastTitle } from '../ToastTitle';
import { ToastBody } from '../ToastBody';
import { useToastContainerContext } from '@fluentui/react-toast';

const defaultToastContainerProps: ToastContainerProps = {
  announce: () => null,
  close: () => null,
  data: {},
  pauseOnHover: false,
  pauseOnWindowBlur: false,
  politeness: 'polite',
  remove: () => null,
  timeout: -1,
  intent: undefined,
  updateId: 0,
  visible: true,
  imperativeRef: { current: null },
  tryRestoreFocus: () => null,
  order: 0,
  content: '',
  onStatusChange: () => null,
  position: 'bottom-end',
  toastId: 'toast-id',
  priority: 0,
  toasterId: 'toaster-id',
};

describe('ToastContainer', () => {
  beforeEach(() => {
    jest.useRealTimers();
    resetIdsForTests();
  });

  isConformant({
    Component: ToastContainer,
    displayName: 'ToastContainer',
    requiredProps: defaultToastContainerProps,
    axeRenderOptions: {
      // ToastContainer is a list of toasts, so we need to wrap it in a list for accessibility.
      wrapper: ({ children }) => <div role="list">{children}</div>,
    },
    disabledTests: [
      // Callback argument signature includes toast metadata from ToastData.
      'consistent-callback-args',
      // Headless ToastContainer has no static classnames object.
      'component-has-static-classnames-object',
      'make-styles-overrides-win',
      // ToastContainer is exported from `toast.ts` rather than top-level `toast-container.ts`.
      'has-top-level-file-extra',
      'export-map-entry-exists',
    ],
  });

  it('renders listitem semantics without referencing a missing title or body', () => {
    const { getByRole } = render(
      <ToastContainer {...defaultToastContainerProps}>Default ToastContainer</ToastContainer>,
    );

    const toast = getByRole('listitem');

    expect(toast).toHaveTextContent('Default ToastContainer');
    expect(toast).not.toHaveAttribute('aria-labelledby');
    expect(toast).not.toHaveAttribute('aria-describedby');
  });

  it('references the title and body by their generated ids when they render', () => {
    const { getByRole, getByText } = render(
      <ToastContainer {...defaultToastContainerProps}>
        <ToastTitle>Title</ToastTitle>
        <ToastBody>Body</ToastBody>
      </ToastContainer>,
    );

    const toast = getByRole('listitem');

    expect(toast.getAttribute('aria-labelledby')).toBe(getByText('Title').id);
    expect(toast.getAttribute('aria-describedby')).toBe(getByText('Body').id);
  });

  it('merges a consumer root ref and still references the title and body', () => {
    const consumerRef = React.createRef<HTMLDivElement>();
    const { getByRole, getByText } = render(
      <ToastContainer {...defaultToastContainerProps} data={{ root: { ref: consumerRef } }}>
        <ToastTitle>Title</ToastTitle>
        <ToastBody>Body</ToastBody>
      </ToastContainer>,
    );

    const toast = getByRole('listitem');

    expect(consumerRef.current).toBe(toast);
    expect(toast.getAttribute('aria-labelledby')).toBe(getByText('Title').id);
    expect(toast.getAttribute('aria-describedby')).toBe(getByText('Body').id);
  });

  it('dismisses on Delete unless the consumer prevents it or the target is editable', () => {
    const close = jest.fn();
    const onKeyDown = jest.fn((e: React.KeyboardEvent) => {
      if (e.currentTarget !== e.target) {
        return;
      }
      if ((e.target as HTMLElement).dataset.prevent) {
        e.preventDefault();
      }
    });
    const { getByRole } = render(
      <ToastContainer {...defaultToastContainerProps} close={close} data={{ root: { onKeyDown } }}>
        <input aria-label="reply" />
        <div contentEditable suppressContentEditableWarning>
          <span>editable</span>
        </div>
      </ToastContainer>,
    );
    const toast = getByRole('listitem');

    fireEvent.keyDown(getByRole('textbox'), { key: 'Delete' });
    fireEvent.keyDown(toast.querySelector('span')!, { key: 'Delete' });
    expect(close).not.toHaveBeenCalled();

    toast.dataset.prevent = 'true';
    fireEvent.keyDown(toast, { key: 'Delete' });
    expect(onKeyDown).toHaveBeenCalledTimes(3);
    expect(close).not.toHaveBeenCalled();

    delete toast.dataset.prevent;
    fireEvent.keyDown(toast, { key: 'Delete' });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss on Delete from an input in a shadow root inside the toast', () => {
    const close = jest.fn();
    const { getByRole } = render(
      <ToastContainer {...defaultToastContainerProps} close={close}>
        <span data-testid="host" />
      </ToastContainer>,
    );
    const toast = getByRole('listitem');
    const host = toast.querySelector('[data-testid="host"]')!;
    const input = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('input'));

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, composed: true }));
    expect(close).not.toHaveBeenCalled();

    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, composed: true }));
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss on Delete from an input in a closed shadow root inside the toast', () => {
    const close = jest.fn();
    const { getByRole } = render(
      <ToastContainer {...defaultToastContainerProps} close={close}>
        {React.createElement('reply-field', { 'data-testid': 'host' })}
      </ToastContainer>,
    );
    const host = getByRole('listitem').querySelector('[data-testid="host"]')!;
    const input = host.attachShadow({ mode: 'closed' }).appendChild(document.createElement('input'));
    const event = new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true, composed: true });

    input.dispatchEvent(event);

    expect(close).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('does not dismiss on Delete from an input in a closed shadow root of a focusable div inside the toast', () => {
    const close = jest.fn();
    const { getByRole } = render(
      <ToastContainer {...defaultToastContainerProps} close={close}>
        <div data-testid="host" tabIndex={0} />
      </ToastContainer>,
    );
    const host = getByRole('listitem').querySelector('[data-testid="host"]')!;
    const input = host.attachShadow({ mode: 'closed' }).appendChild(document.createElement('input'));
    const event = new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true, composed: true });

    input.dispatchEvent(event);

    expect(close).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('dismisses on Delete from a button inside the toast', () => {
    const close = jest.fn();
    const { getByRole } = render(
      <ToastContainer {...defaultToastContainerProps} close={close}>
        <button>Undo</button>
      </ToastContainer>,
    );

    fireEvent.keyDown(getByRole('button'), { key: 'Delete' });

    expect(close).toHaveBeenCalledTimes(1);
  });

  // The parts are detected in the DOM, which a mutation observer reports in a microtask.
  const flushMutations = () => act(async () => undefined);

  it.each([
    ['ToastTitle and ToastBody', () => <ToastTitle>Title</ToastTitle>, () => <ToastBody>Body</ToastBody>],
    [
      'custom parts that render the context ids',
      () => <h2 id={useToastContainerContext().titleId}>Title</h2>,
      () => <p id={useToastContainerContext().bodyId}>Body</p>,
    ],
  ])('references %s that a descendant mounts and unmounts without the toast rendering', async (_, Title, Body) => {
    let setParts: (parts: { title: boolean; body: boolean }) => void = () => undefined;
    const Parts = () => {
      const [parts, setState] = React.useState({ title: false, body: false });
      setParts = setState;
      return (
        <>
          {parts.title && <Title />}
          {parts.body && <Body />}
        </>
      );
    };
    const content = <Parts />;
    const { getByRole, getByText } = render(<ToastContainer {...defaultToastContainerProps}>{content}</ToastContainer>);
    const toast = getByRole('listitem');
    expect(toast).not.toHaveAttribute('aria-labelledby');
    expect(toast).not.toHaveAttribute('aria-describedby');

    act(() => setParts({ title: true, body: false }));
    await flushMutations();
    expect(toast.getAttribute('aria-labelledby')).toBe(getByText('Title').id);
    expect(toast).not.toHaveAttribute('aria-describedby');

    act(() => setParts({ title: false, body: true }));
    await flushMutations();
    expect(toast).not.toHaveAttribute('aria-labelledby');
    expect(toast.getAttribute('aria-describedby')).toBe(getByText('Body').id);

    act(() => setParts({ title: true, body: true }));
    await flushMutations();
    expect(toast.getAttribute('aria-labelledby')).toBe(getByText('Title').id);
    expect(toast.getAttribute('aria-describedby')).toBe(getByText('Body').id);

    act(() => setParts({ title: false, body: false }));
    await flushMutations();
    expect(toast).not.toHaveAttribute('aria-labelledby');
    expect(toast).not.toHaveAttribute('aria-describedby');
  });

  it('preserves root mouse and keyboard handlers alongside the internal ones', () => {
    const onMouseEnter = jest.fn();
    const onMouseLeave = jest.fn();
    const onKeyDown = jest.fn();
    const props = { ...defaultToastContainerProps, onMouseEnter, onMouseLeave, onKeyDown };
    const { getByRole } = render(<ToastContainer {...props}>ToastContainer</ToastContainer>);
    const toast = getByRole('listitem');

    fireEvent.mouseEnter(toast);
    fireEvent.mouseLeave(toast);
    fireEvent.keyDown(toast, { key: 'a' });

    expect(onMouseEnter).toHaveBeenCalledTimes(1);
    expect(onMouseLeave).toHaveBeenCalledTimes(1);
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });

  it('announces on mount with default politeness', () => {
    const announce = jest.fn();

    render(
      <ToastContainer {...defaultToastContainerProps} announce={announce}>
        ToastContainer
      </ToastContainer>,
    );

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('ToastContainer', { politeness: 'polite' });
  });

  it('respects user root props from data.root', () => {
    const className = 'custom-toast-root';
    const toastPropsWithUnexpectedRoot = {
      ...defaultToastContainerProps,
      root: { id: 'unexpected-root-prop' },
    };
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const { getByRole, container } = render(
        <ToastContainer {...toastPropsWithUnexpectedRoot} data={{ root: { className } }}>
          ToastContainer
        </ToastContainer>,
      );

      const toast = getByRole('listitem');
      expect(container.querySelector(`.${className}`)).not.toBeNull();
      expect(toast).not.toHaveAttribute('root');
      expect(toast).not.toHaveAttribute('toastId');
      expect(toast).not.toHaveAttribute('toasterId');
      expect(toast).not.toHaveAttribute('position');
      expect(toast).not.toHaveAttribute('priority');
      expect(toast).not.toHaveAttribute('order');
      expect(error).not.toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  });
});
