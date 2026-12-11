import * as React from 'react';
import { render, fireEvent } from '@testing-library/react';
import { useARIAButtonProps } from '@fluentui/react-aria';
import type { ARIAButtonProps } from '@fluentui/react-aria';
import { PopoverTrigger } from './PopoverTrigger';
import type { PopoverTriggerChildProps } from './PopoverTrigger.types';
import { mockPopoverContext } from '../../testing/mockUsePopoverContext';
import { isConformant } from '../../testing/isConformant';

jest.mock('../../popoverContext');

describe('PopoverTrigger', () => {
  isConformant({
    Component: PopoverTrigger,
    displayName: 'PopoverTrigger',
    requiredProps: { children: <span /> },
    disabledTests: [
      // PopoverTrigger does not render DOM elements
      'component-handles-ref',
      'component-has-root-ref',
      'component-handles-classname',
      'component-has-static-classnames-object',
      // PopoverTrigger does not have own styles
      'make-styles-overrides-win',
    ],
  });

  beforeEach(() => {
    mockPopoverContext();
  });

  /**
   * Note: see more visual regression tests for PopoverTrigger in /apps/vr-tests.
   */
  it('renders a default state', () => {
    const { container } = render(
      <PopoverTrigger disableButtonEnhancement>
        <button>Popover trigger</button>
      </PopoverTrigger>,
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it.each([
    ['onClick', fireEvent.click],
    ['onContextMenu', fireEvent.contextMenu],
    ['onKeyDown', fireEvent.keyDown],
    ['onMouseEnter', fireEvent.mouseEnter],
    ['onMouseLeave', fireEvent.mouseLeave],
  ])('should keep the original %s handler', (handler, triggerEvent) => {
    // Arrange
    const spy = jest.fn();
    const { getByRole } = render(
      <PopoverTrigger disableButtonEnhancement>
        <button {...{ [handler]: spy }}>Trigger</button>
      </PopoverTrigger>,
    );

    // Act
    triggerEvent(getByRole('button'));

    // Assert
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('should set aria-expanded on trigger element', () => {
    // Arrange
    const { getByRole } = render(
      <PopoverTrigger disableButtonEnhancement>
        <button>Trigger</button>
      </PopoverTrigger>,
    );

    // Assert
    expect(getByRole('button').getAttribute('aria-expanded')).toEqual('false');
  });

  it('should set aria-expanded to context value on trigger element', () => {
    mockPopoverContext({ open: true });

    // Arrange
    const { getByRole } = render(
      <PopoverTrigger disableButtonEnhancement>
        <button>Trigger</button>
      </PopoverTrigger>,
    );

    // Assert
    expect(getByRole('button').getAttribute('aria-expanded')).toEqual('true');
  });

  it('should allow user to override aria-expanded on trigger element', () => {
    // Arrange
    const { getByRole } = render(
      <PopoverTrigger disableButtonEnhancement>
        <button aria-expanded={undefined}>Trigger</button>
      </PopoverTrigger>,
    );

    // Assert
    expect(getByRole('button').getAttribute('aria-expanded')).toBeNull();
  });

  it('should retain original child callback ref', () => {
    // Arrange
    const ref = jest.fn();
    render(
      <PopoverTrigger disableButtonEnhancement>
        <button ref={ref}>Trigger</button>
      </PopoverTrigger>,
    );

    // Assert
    expect(ref).toHaveBeenCalledTimes(1);
    expect(ref.mock.calls[0]).toMatchInlineSnapshot(`
      Array [
        <button
          aria-expanded="false"
          data-tabster="{\\"restorer\\":{\\"type\\":1},\\"focusable\\":{\\"ignoreKeydown\\":{\\"Escape\\":false}}}"
        >
          Trigger
        </button>,
      ]
    `);
  });

  it('should retain original child ref', () => {
    // Arrange
    const cb = jest.fn();
    const TestComponent = () => {
      const ref = React.useRef(null);
      React.useEffect(() => {
        cb(ref.current);
      }, []);
      return (
        <PopoverTrigger disableButtonEnhancement>
          <button ref={ref}>Trigger</button>
        </PopoverTrigger>
      );
    };
    render(<TestComponent />);

    // Assert
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0]).toMatchInlineSnapshot(`
      Array [
        <button
          aria-expanded="false"
          data-tabster="{\\"restorer\\":{\\"type\\":1},\\"focusable\\":{\\"ignoreKeydown\\":{\\"Escape\\":false}}}"
        >
          Trigger
        </button>,
      ]
    `);
  });

  it('should tell tabster to ignore Escape on the trigger while the popover is open', () => {
    mockPopoverContext({ open: true });
    const { getByRole } = render(
      <PopoverTrigger disableButtonEnhancement>
        <button>Popover trigger</button>
      </PopoverTrigger>,
    );

    expect(JSON.parse(getByRole('button').getAttribute('data-tabster') ?? '{}')).toEqual({
      restorer: { type: 1 },
      focusable: { ignoreKeydown: { Escape: true } },
    });
  });

  it('should leave Escape to tabster while the popover is closed', () => {
    mockPopoverContext({ open: false });
    const { getByRole } = render(
      <PopoverTrigger disableButtonEnhancement>
        <button>Popover trigger</button>
      </PopoverTrigger>,
    );

    expect(JSON.parse(getByRole('button').getAttribute('data-tabster') ?? '{}')).toEqual({
      restorer: { type: 1 },
      focusable: { ignoreKeydown: { Escape: false } },
    });
  });

  it('should leave Escape to tabster on a trigger with openOnContext, which has no Escape handler', () => {
    mockPopoverContext({ open: true, openOnContext: true });
    const { getByRole } = render(
      <PopoverTrigger disableButtonEnhancement>
        <button>Popover trigger</button>
      </PopoverTrigger>,
    );

    expect(JSON.parse(getByRole('button').getAttribute('data-tabster') ?? '{}')).toEqual({
      restorer: { type: 1 },
      focusable: { ignoreKeydown: { Escape: false } },
    });
  });

  it('should leave Escape to tabster on a trigger that becomes disabledFocusable, which drops the Escape handler', () => {
    // As in Button, useARIAButtonProps drops onKeyDown from a disabledFocusable button.
    const TestButton = React.forwardRef<HTMLButtonElement, React.PropsWithChildren<ARIAButtonProps<'button'>>>(
      (props, ref) => <button {...useARIAButtonProps('button', props)} ref={ref} />,
    );
    mockPopoverContext({ open: true });
    const { getByRole, rerender } = render(
      <PopoverTrigger>
        <TestButton>Popover trigger</TestButton>
      </PopoverTrigger>,
    );
    expect(JSON.parse(getByRole('button').getAttribute('data-tabster') ?? '{}')).toEqual({
      restorer: { type: 1 },
      focusable: { ignoreKeydown: { Escape: true } },
    });

    rerender(
      <PopoverTrigger>
        <TestButton disabledFocusable>Popover trigger</TestButton>
      </PopoverTrigger>,
    );

    expect(JSON.parse(getByRole('button').getAttribute('data-tabster') ?? '{}')).toEqual({
      restorer: { type: 1 },
      focusable: { ignoreKeydown: { Escape: false } },
    });
  });

  it('should tell tabster to ignore Escape on a disabledFocusable trigger rendered as an anchor, which keeps the Escape handler', () => {
    // As in Button with as="a", useARIAButtonProps keeps onKeyDown on a disabledFocusable anchor.
    const TestButton = React.forwardRef<HTMLAnchorElement, React.PropsWithChildren<ARIAButtonProps<'a'> & { as: 'a' }>>(
      ({ as, ...props }, ref) => <a {...useARIAButtonProps(as, props)} ref={ref} />,
    );
    const setOpen = jest.fn();
    mockPopoverContext({ open: true, setOpen });
    const { getByRole } = render(
      <PopoverTrigger>
        <TestButton as="a" disabledFocusable>
          Popover trigger
        </TestButton>
      </PopoverTrigger>,
    );

    expect(JSON.parse(getByRole('button').getAttribute('data-tabster') ?? '{}')).toEqual({
      restorer: { type: 1 },
      focusable: { ignoreKeydown: { Escape: true } },
    });

    fireEvent.keyDown(getByRole('button'), { key: 'Escape' });

    expect(setOpen).toHaveBeenCalledWith(expect.anything(), false);
  });

  it('should leave Escape to tabster on a trigger from a render function, whose button can drop the Escape handler', () => {
    // As in Button, useARIAButtonProps drops onKeyDown from a disabledFocusable button. The hook cannot see that
    // through the render function.
    const TestButton = React.forwardRef<HTMLButtonElement, React.PropsWithChildren<ARIAButtonProps<'button'>>>(
      (props, ref) => <button {...useARIAButtonProps('button', props)} ref={ref} />,
    );
    const setOpen = jest.fn();
    mockPopoverContext({ open: true, setOpen });
    const { getByRole } = render(
      <PopoverTrigger>
        {({ ref, ...props }: PopoverTriggerChildProps<'button'>) => (
          <TestButton {...props} ref={ref as React.Ref<HTMLButtonElement>} disabledFocusable>
            Popover trigger
          </TestButton>
        )}
      </PopoverTrigger>,
    );

    expect(JSON.parse(getByRole('button').getAttribute('data-tabster') ?? '{}')).toEqual({
      restorer: { type: 1 },
      focusable: { ignoreKeydown: { Escape: false } },
    });

    fireEvent.keyDown(getByRole('button'), { key: 'Escape' });

    expect(setOpen).not.toHaveBeenCalled();
  });
});
