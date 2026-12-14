import * as React from 'react';
import { render, fireEvent, createEvent } from '@testing-library/react';
import { useARIAButtonProps } from '@fluentui/react-aria';
import type { ARIAButtonProps } from '@fluentui/react-aria';
import { TabsterMoveFocusEvent } from '@fluentui/react-tabster';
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
          data-tabster="{\\"restorer\\":{\\"type\\":1}}"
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
          data-tabster="{\\"restorer\\":{\\"type\\":1}}"
        >
          Trigger
        </button>,
      ]
    `);
  });

  describe('Escape inside a focusable group', () => {
    // As in Button, useARIAButtonProps drops onKeyDown from a disabledFocusable button and keeps it on an anchor.
    const TestButton = React.forwardRef<HTMLButtonElement, React.PropsWithChildren<ARIAButtonProps<'button'>>>(
      (props, ref) => <button {...useARIAButtonProps('button', props)} ref={ref} />,
    );
    const TestAnchor = React.forwardRef<HTMLAnchorElement, React.PropsWithChildren<ARIAButtonProps<'a'> & { as: 'a' }>>(
      ({ as, ...props }, ref) => <a {...useARIAButtonProps(as, props)} ref={ref} />,
    );

    const pressEscape = (trigger: HTMLElement) => {
      const escape = createEvent.keyDown(trigger, { key: 'Escape' });
      fireEvent(trigger, escape);
      return escape as KeyboardEvent;
    };

    // Dispatches the event that tabster dispatches before it moves the focus out of a groupper for `relatedEvent`.
    const dispatchTabsterMoveFocus = (relatedEvent: KeyboardEvent) => {
      const moveFocus = new TabsterMoveFocusEvent({
        by: 'groupper',
        owner: document.body,
        next: document.body,
        relatedEvent,
      });
      document.body.dispatchEvent(moveFocus);
      return moveFocus;
    };

    it('should cancel the focus move of tabster for an Escape that closed the popover', () => {
      const setOpen = jest.fn();
      mockPopoverContext({ open: true, setOpen });
      const { getByRole } = render(
        <PopoverTrigger disableButtonEnhancement>
          <button>Popover trigger</button>
        </PopoverTrigger>,
      );

      const escape = pressEscape(getByRole('button'));

      expect(setOpen).toHaveBeenCalledWith(expect.anything(), false);
      expect(dispatchTabsterMoveFocus(escape).defaultPrevented).toBe(true);
    });

    it('should cancel the focus move of tabster on a trigger from a render function', () => {
      const setOpen = jest.fn();
      mockPopoverContext({ open: true, setOpen });
      const { getByRole } = render(
        <PopoverTrigger>
          {({ ref, ...props }: PopoverTriggerChildProps<'button'>) => (
            <TestButton {...props} ref={ref as React.Ref<HTMLButtonElement>}>
              Popover trigger
            </TestButton>
          )}
        </PopoverTrigger>,
      );

      const escape = pressEscape(getByRole('button'));

      expect(setOpen).toHaveBeenCalledWith(expect.anything(), false);
      expect(dispatchTabsterMoveFocus(escape).defaultPrevented).toBe(true);
    });

    it('should cancel the focus move of tabster on a disabledFocusable trigger rendered as an anchor, which keeps the Escape handler', () => {
      const setOpen = jest.fn();
      mockPopoverContext({ open: true, setOpen });
      const { getByRole } = render(
        <PopoverTrigger>
          <TestAnchor as="a" disabledFocusable>
            Popover trigger
          </TestAnchor>
        </PopoverTrigger>,
      );

      const escape = pressEscape(getByRole('button'));

      expect(setOpen).toHaveBeenCalledWith(expect.anything(), false);
      expect(dispatchTabsterMoveFocus(escape).defaultPrevented).toBe(true);
    });

    it('should leave the focus move to tabster while the popover is closed', () => {
      const setOpen = jest.fn();
      mockPopoverContext({ open: false, setOpen });
      const { getByRole } = render(
        <PopoverTrigger disableButtonEnhancement>
          <button>Popover trigger</button>
        </PopoverTrigger>,
      );

      const escape = pressEscape(getByRole('button'));

      expect(setOpen).not.toHaveBeenCalled();
      expect(dispatchTabsterMoveFocus(escape).defaultPrevented).toBe(false);
    });

    it('should leave the focus move to tabster on a trigger with openOnContext, which has no Escape handler', () => {
      const setOpen = jest.fn();
      mockPopoverContext({ open: true, openOnContext: true, setOpen });
      const { getByRole } = render(
        <PopoverTrigger disableButtonEnhancement>
          <button>Popover trigger</button>
        </PopoverTrigger>,
      );

      const escape = pressEscape(getByRole('button'));

      expect(setOpen).not.toHaveBeenCalled();
      expect(dispatchTabsterMoveFocus(escape).defaultPrevented).toBe(false);
    });

    it('should leave the focus move to tabster on a disabledFocusable trigger, which drops the Escape handler', () => {
      const setOpen = jest.fn();
      mockPopoverContext({ open: true, setOpen });
      const { getByRole } = render(
        <PopoverTrigger>
          <TestButton disabledFocusable>Popover trigger</TestButton>
        </PopoverTrigger>,
      );

      const escape = pressEscape(getByRole('button'));

      expect(setOpen).not.toHaveBeenCalled();
      expect(dispatchTabsterMoveFocus(escape).defaultPrevented).toBe(false);
    });

    it('should leave the focus move to tabster when the child of the trigger has handled the Escape', () => {
      const setOpen = jest.fn();
      mockPopoverContext({ open: true, setOpen });
      const { getByRole } = render(
        <PopoverTrigger disableButtonEnhancement>
          <button onKeyDown={e => e.preventDefault()}>Popover trigger</button>
        </PopoverTrigger>,
      );

      const escape = pressEscape(getByRole('button'));

      expect(setOpen).not.toHaveBeenCalled();
      expect(dispatchTabsterMoveFocus(escape).defaultPrevented).toBe(false);
    });

    it('should leave the focus moves of tabster for other key presses alone', () => {
      mockPopoverContext({ open: true });
      const { getByRole } = render(
        <PopoverTrigger disableButtonEnhancement>
          <button>Popover trigger</button>
        </PopoverTrigger>,
      );
      const trigger = getByRole('button');

      pressEscape(trigger);
      const tab = createEvent.keyDown(trigger, { key: 'Tab' }) as KeyboardEvent;
      fireEvent(trigger, tab);

      expect(dispatchTabsterMoveFocus(tab).defaultPrevented).toBe(false);
    });
  });
});
