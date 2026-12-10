import * as React from 'react';
import { createPortal } from 'react-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { FluentProvider } from '@fluentui/react-provider';
import { resetIdsForTests } from '@fluentui/react-utilities';
import { isConformant } from '../../testing/isConformant';
import type { IsConformantOptions } from '@fluentui/react-conformance';
import { Tooltip } from './Tooltip';
import { useTooltip } from './useTooltip';
import { renderTooltip } from './renderTooltip';
import type { TooltipProps, TooltipState } from './Tooltip.types';
import { Menu } from '../Menu/Menu';
import { MenuTrigger } from '../Menu/MenuTrigger/MenuTrigger';
import { MenuPopover } from '../Menu/MenuPopover/MenuPopover';
import { MenuList } from '../Menu/MenuList/MenuList';
import { MenuItem } from '../Menu/MenuItem/MenuItem';
import { Popover, PopoverSurface, PopoverTrigger } from '../Popover';
import { Dialog, DialogSurface, DialogTrigger } from '../Dialog';
import { Nav, NavCategory, NavCategoryItem, NavSubItem, NavSubItemGroup } from '../Nav';

export const getTooltipElement: IsConformantOptions['getTargetElement'] = () => {
  return screen.queryByRole('tooltip') as HTMLElement;
};

describe('Tooltip', () => {
  isConformant({
    Component: Tooltip,
    displayName: 'Tooltip',
    requiredProps: {
      content: 'Example tooltip',
      relationship: 'label',
      children: <button aria-label="trigger" />,
      visible: true,
    },
    getTargetElement: getTooltipElement,
    disabledTests: [
      // Tooltip is a wrapper with no root DOM element — ref/className tests don't apply
      'component-handles-ref',
      'component-has-root-ref',
      'component-handles-classname',
    ],
    testOptions: {
      'consistent-callback-args': {
        legacyCallbacks: ['onVisibleChange'],
      },
    },
  });

  afterEach(() => {
    resetIdsForTests();
  });

  it.each(['sibling root', 'nested root', 'foreign portal'])(
    'leaves unrelated Escape untouched when escapeScope excludes a %s',
    placement => {
      const application = React.createRef<HTMLDivElement>();
      const foreignRegion = React.createRef<HTMLDivElement>();
      const onVisibleChange = jest.fn();
      const onOtherKeyDown = jest.fn((event: React.KeyboardEvent) => {
        const prevented = event.defaultPrevented;
        event.preventDefault();
        return prevented;
      });
      render(
        <FluentProvider theme={{}}>
          <div ref={application}>
            <Tooltip
              content="Application A tooltip"
              relationship="description"
              visible
              escapeScope={event =>
                event.composedPath().includes(application.current!) &&
                !event.composedPath().includes(foreignRegion.current!)
              }
              onVisibleChange={onVisibleChange}
            >
              <button>A trigger</button>
            </Tooltip>
            <div ref={foreignRegion} />
          </div>
        </FluentProvider>,
      );
      const otherApplication = (
        <FluentProvider theme={{}}>
          <button onKeyDown={onOtherKeyDown}>B control</button>
        </FluentProvider>
      );
      const { unmount } =
        placement === 'nested root'
          ? render(otherApplication, { container: foreignRegion.current! })
          : render(
              placement === 'foreign portal'
                ? createPortal(otherApplication, foreignRegion.current!)
                : otherApplication,
            );
      screen.getByText('B control').focus();

      fireEvent.keyDown(screen.getByText('B control'), { key: 'Escape' });

      expect(onOtherKeyDown).toHaveReturnedWith(false);
      expect(onVisibleChange).not.toHaveBeenCalled();
      expect(screen.getByRole('tooltip')).toHaveAttribute('data-open');
      unmount();
    },
  );

  it('handles Escape from an owned portal before its enclosing layer', () => {
    const application = React.createRef<HTMLDivElement>();
    const portalRegion = React.createRef<HTMLDivElement>();
    const onVisibleChange = jest.fn();
    const onOuterKeyDown = jest.fn((event: React.KeyboardEvent) => event.defaultPrevented);
    render(
      <div ref={application} onKeyDown={onOuterKeyDown}>
        <Tooltip
          content="Application tooltip"
          relationship="description"
          visible
          escapeScope={event =>
            [application.current, portalRegion.current].some(
              region => !!region && event.composedPath().includes(region),
            )
          }
          onVisibleChange={onVisibleChange}
        >
          <button>Trigger</button>
        </Tooltip>
        {createPortal(
          <div ref={portalRegion}>
            <button>Owned portal control</button>
          </div>,
          document.body,
        )}
      </div>,
    );

    expect(fireEvent.keyDown(screen.getByText('Owned portal control'), { key: 'Escape' })).toBe(false);
    expect(onVisibleChange).toHaveBeenCalledWith(undefined, { visible: false });
    expect(onOuterKeyDown).toHaveReturnedWith(true);
  });

  it('does not forward escapeScope to the trigger child', () => {
    const triggerProps = jest.fn();
    const Trigger = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>((props, ref) => {
      triggerProps(props);
      return <button ref={ref} {...props} />;
    });
    render(
      <Tooltip content="Tooltip" relationship="description" escapeScope={() => true}>
        <Trigger>Trigger</Trigger>
      </Tooltip>,
    );

    expect(triggerProps).toHaveBeenCalled();
    expect(triggerProps).not.toHaveBeenCalledWith(expect.objectContaining({ escapeScope: expect.anything() }));
    expect(screen.getByText('Trigger')).not.toHaveAttribute('escapeScope');
  });

  it('renders trigger and tooltip content with correct positioning attributes', async () => {
    render(
      <Tooltip
        content="Default Tooltip"
        relationship="label"
        visible
        positioning={{ position: 'above', align: 'center' }}
      >
        <button>Trigger</button>
      </Tooltip>,
    );

    expect(screen.getByLabelText('Default Tooltip')).toBeInTheDocument();
    expect(screen.getByRole('tooltip')).toHaveAttribute('popover', 'hint');
    expect(screen.getByRole('tooltip')).toHaveAttribute('data-open');
  });

  it('renders only aria-label for a simple label tooltip', () => {
    const tooltipText = 'The tooltip text';
    render(
      <Tooltip content={tooltipText} relationship="label">
        <button data-testid="the-target">Trigger</button>
      </Tooltip>,
    );

    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(screen.getByRole('button')).toHaveAttribute('aria-label', tooltipText);
  });

  it('renders the content of a nontrivial label tooltip', () => {
    render(
      <Tooltip
        relationship="label"
        content={{
          children: (
            <span>
              This is a <strong>formatted</strong> tooltip
            </span>
          ),
          id: 'the-tooltip-id',
        }}
      >
        <button>Trigger</button>
      </Tooltip>,
    );

    const tooltip = screen.getByRole('tooltip');
    const target = screen.getByRole('button');
    expect(tooltip.id).toBe('the-tooltip-id');
    expect(target).toHaveAttribute('aria-labelledby', 'the-tooltip-id');
  });

  it('renders a description tooltip content always', () => {
    render(
      <Tooltip content="Description tooltip" relationship="description">
        <button>Trigger</button>
      </Tooltip>,
    );

    const tooltip = screen.getByRole('tooltip');
    const target = screen.getByRole('button');
    expect(target).toHaveAttribute('aria-describedby', tooltip.id);
  });

  it('renders arrow element when withArrow is true', () => {
    render(
      <Tooltip content="Arrow tooltip" relationship="label" visible withArrow>
        <button>Trigger</button>
      </Tooltip>,
    );

    expect(screen.getByRole('tooltip').querySelector('[data-arrow]')).not.toBeNull();
  });

  // Regression test for https://github.com/microsoft/fluentui/issues/36650 — renderTooltip dropped
  // state.arrowClassName, so a styled layer setting it between useTooltip and renderTooltip never
  // reached the arrow element.
  it('applies state.arrowClassName to the arrow element', () => {
    const StyledTooltip = (props: TooltipProps) => {
      const state = useTooltip(props);
      state.arrowClassName = 'custom-arrow-class';
      return renderTooltip(state);
    };

    render(
      <StyledTooltip content="Styled arrow tooltip" relationship="label" visible withArrow>
        <button>Trigger</button>
      </StyledTooltip>,
    );

    const arrow = screen.getByRole('tooltip').querySelector('[data-arrow]');
    expect(arrow).toHaveClass('custom-arrow-class');
  });

  it('does not render arrow element when withArrow is false', () => {
    render(
      <Tooltip content="No arrow tooltip" relationship="label" visible>
        <button>Trigger</button>
      </Tooltip>,
    );

    expect(screen.getByRole('tooltip').querySelector('[data-arrow]')).toBeNull();
  });

  it("doesn't set any aria attributes for relationship='inaccessible'", () => {
    render(
      <Tooltip content="Inaccessible tooltip" relationship="inaccessible">
        <button>Trigger</button>
      </Tooltip>,
    );

    const target = screen.getByRole('button');
    expect(target).not.toHaveAttribute('aria-label');
    expect(target).not.toHaveAttribute('aria-labelledby');
    expect(target).not.toHaveAttribute('aria-description');
    expect(target).not.toHaveAttribute('aria-describedby');
  });

  it("doesn't override trigger's aria-label", () => {
    render(
      <Tooltip content="Label tooltip" relationship="label">
        <button aria-label="test-label" />
      </Tooltip>,
    );

    const target = screen.getByRole('button');
    expect(target).toHaveAttribute('aria-label', 'test-label');
    expect(target).not.toHaveAttribute('aria-labelledby');
  });

  it("doesn't override trigger's aria-labelledby", () => {
    render(
      <Tooltip content="Label tooltip" relationship="label">
        <button aria-labelledby="test-labelledby">Trigger</button>
      </Tooltip>,
    );

    const target = screen.getByRole('button');
    expect(target).toHaveAttribute('aria-labelledby', 'test-labelledby');
  });

  it("doesn't override trigger's aria-describedby", () => {
    render(
      <Tooltip content="Description tooltip" relationship="description">
        <button aria-describedby="test-describedby">Trigger</button>
      </Tooltip>,
    );

    const target = screen.getByRole('button');
    expect(target).not.toHaveAttribute('aria-description');
    expect(target).toHaveAttribute('aria-describedby', 'test-describedby');
  });

  it.each([
    ['hint', 'supported'],
    ['manual', 'unsupported'],
  ])('takes Escape before an enclosing layer when popover reads back as %s (hint %s)', popover => {
    const onVisibleChange = jest.fn();
    const onOuterKeyDown = jest.fn((event: React.KeyboardEvent) => event.isDefaultPrevented());
    render(
      <div onKeyDown={onOuterKeyDown}>
        <Tooltip content="Description tooltip" relationship="description" visible onVisibleChange={onVisibleChange}>
          <button>Trigger</button>
        </Tooltip>
      </div>,
    );
    Object.defineProperty(screen.getByRole('tooltip'), 'popover', { value: popover });

    const notCancelled = fireEvent.keyDown(screen.getByRole('button'), { key: 'Escape' });

    expect(onVisibleChange).toHaveBeenCalledWith(undefined, { visible: false });
    expect(notCancelled).toBe(false);
    // Prevented, not stopped: the page still sees it, and enclosing layers skip it.
    expect(onOuterKeyDown).toHaveReturnedWith(true);
  });

  describe('trigger composition', () => {
    it('forwards its ref to the trigger child', () => {
      const ref = React.createRef<HTMLElement>();
      const childRef = React.createRef<HTMLButtonElement>();
      render(
        <Tooltip content="Tooltip" relationship="label" ref={ref}>
          <button ref={childRef}>Trigger</button>
        </Tooltip>,
      );

      expect(ref.current).toBe(screen.getByRole('button'));
      expect(childRef.current).toBe(screen.getByRole('button'));
    });

    it('applies props forwarded by an outer trigger to the trigger child without dropping any handler', () => {
      jest.useFakeTimers();
      try {
        const forwardedOnClick = jest.fn();
        const childOnClick = jest.fn();
        const forwardedOnPointerEnter = jest.fn();
        const childOnPointerEnter = jest.fn();
        const onVisibleChange = jest.fn();
        // Simulates an outer trigger (e.g. MenuTrigger) cloning the Tooltip element with its own props.
        const OuterTrigger = ({ children }: { children: React.ReactElement }) =>
          React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
            'data-open': '',
            'aria-controls': 'popup-id',
            onClick: forwardedOnClick,
            onPointerEnter: forwardedOnPointerEnter,
          });

        render(
          <OuterTrigger>
            <Tooltip content="Tooltip" relationship="description" showDelay={0} onVisibleChange={onVisibleChange}>
              <button data-open="child" onClick={childOnClick} onPointerEnter={childOnPointerEnter}>
                Trigger
              </button>
            </Tooltip>
          </OuterTrigger>,
        );

        const trigger = screen.getByRole('button');
        expect(trigger).toHaveAttribute('data-open', '');
        expect(trigger).toHaveAttribute('aria-controls', 'popup-id');

        fireEvent.click(trigger);
        expect(forwardedOnClick).toHaveBeenCalledTimes(1);
        expect(childOnClick).toHaveBeenCalledTimes(1);

        fireEvent.pointerEnter(trigger);
        act(() => {
          jest.runAllTimers();
        });
        expect(forwardedOnPointerEnter).toHaveBeenCalledTimes(1);
        expect(childOnPointerEnter).toHaveBeenCalledTimes(1);
        expect(onVisibleChange).toHaveBeenCalledWith(expect.anything(), { visible: true });
      } finally {
        jest.useRealTimers();
      }
    });

    it('receives the data-open state from an enclosing MenuTrigger', () => {
      render(
        <Menu openOnContext>
          <MenuTrigger>
            <Tooltip content="Tooltip" relationship="description">
              <button>Trigger</button>
            </Tooltip>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const trigger = screen.getByRole('button', { name: 'Trigger' });
      expect(trigger).not.toHaveAttribute('data-open');

      fireEvent.contextMenu(trigger, { button: 0 });

      expect(trigger).toHaveAttribute('data-open');
    });

    it("runs the child's handler before the forwarded one, so the child can prevent the outer trigger", () => {
      const calls: string[] = [];
      const OuterTrigger = ({ children }: { children: React.ReactElement }) =>
        React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
          onClick: (e: React.MouseEvent) => calls.push(e.isDefaultPrevented() ? 'outer:prevented' : 'outer'),
        });

      render(
        <OuterTrigger>
          <Tooltip content="Tooltip" relationship="description">
            <button
              onClick={e => {
                calls.push('child');
                e.preventDefault();
              }}
            >
              Trigger
            </button>
          </Tooltip>
        </OuterTrigger>,
      );

      fireEvent.click(screen.getByRole('button'));

      expect(calls).toEqual(['child', 'outer:prevented']);
    });

    it.each([
      [false, 'true'],
      [true, 'false'],
    ])('lets the child veto an enclosing PopoverTrigger (preventDefault: %s)', (prevent, expanded) => {
      jest.useFakeTimers();
      try {
        render(
          <Popover>
            <PopoverTrigger disableButtonEnhancement>
              <Tooltip content="Tooltip" relationship="description" showDelay={0}>
                <button onClick={prevent ? e => e.preventDefault() : undefined}>Trigger</button>
              </Tooltip>
            </PopoverTrigger>
            <PopoverSurface>Surface</PopoverSurface>
          </Popover>,
        );

        const trigger = screen.getByRole('button', { name: 'Trigger' });
        fireEvent.pointerEnter(trigger);
        act(() => {
          jest.runAllTimers();
        });
        expect(screen.getByRole('tooltip')).toHaveAttribute('data-open');

        fireEvent.pointerUp(trigger);
        fireEvent.click(trigger);
        act(() => {
          jest.runAllTimers();
        });

        expect(trigger).toHaveAttribute('aria-expanded', expanded);
        // While the popover is open the tooltip isn't rendered at all.
        expect(screen.queryByRole('tooltip', { hidden: true })?.hasAttribute('data-open') ?? false).toBe(false);
      } finally {
        jest.useRealTimers();
      }
    });

    it.each([false, true])('lets the child veto an enclosing context MenuTrigger (preventDefault: %s)', prevent => {
      render(
        <Menu openOnContext>
          <MenuTrigger>
            <Tooltip content="Tooltip" relationship="description">
              <button onContextMenu={prevent ? e => e.preventDefault() : undefined}>Trigger</button>
            </Tooltip>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const trigger = screen.getByRole('button', { name: 'Trigger' });
      fireEvent.contextMenu(trigger, { button: 0 });

      if (prevent) {
        expect(trigger).not.toHaveAttribute('data-open');
      } else {
        expect(trigger).toHaveAttribute('data-open');
      }
    });

    it('opens an enclosing Dialog from its DialogTrigger and hides the tooltip', () => {
      jest.useFakeTimers();
      try {
        const onOpenChange = jest.fn();
        render(
          <Dialog onOpenChange={onOpenChange}>
            <DialogTrigger>
              <Tooltip content="Tooltip" relationship="description" showDelay={0}>
                <button>Trigger</button>
              </Tooltip>
            </DialogTrigger>
            <DialogSurface>Dialog</DialogSurface>
          </Dialog>,
        );

        const trigger = screen.getByRole('button', { name: 'Trigger' });
        fireEvent.pointerEnter(trigger);
        act(() => {
          jest.runAllTimers();
        });
        expect(screen.getByRole('tooltip')).toHaveAttribute('data-open');

        fireEvent.pointerUp(trigger);
        fireEvent.click(trigger);
        act(() => {
          jest.runAllTimers();
        });

        expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
        expect(screen.getByRole('tooltip', { hidden: true })).not.toHaveAttribute('data-open');
      } finally {
        jest.useRealTimers();
      }
    });

    it("merges forwarded aria-describedby / aria-labelledby with the child's own IDs", () => {
      const OuterTrigger = ({ children }: { children: React.ReactElement }) =>
        React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
          'aria-describedby': 'hint-1 err-1',
          'aria-labelledby': 'label-2',
        });

      render(
        <OuterTrigger>
          <Tooltip content="Tooltip" relationship="inaccessible">
            <button aria-describedby="err-1" aria-labelledby="label-1">
              Trigger
            </button>
          </Tooltip>
        </OuterTrigger>,
      );

      const trigger = screen.getByRole('button');
      expect(trigger).toHaveAttribute('aria-describedby', 'err-1 hint-1');
      expect(trigger).toHaveAttribute('aria-labelledby', 'label-1 label-2');
    });

    it.each([
      ['description', 'Tooltip', 'aria-describedby'],
      ['label', <b key="content">Tooltip</b>, 'aria-labelledby'],
    ] as const)(
      "keeps the tooltip's %s reference when an outer trigger forwards an undefined ID list",
      (relationship, content, attribute) => {
        const OuterTrigger = ({ children }: { children: React.ReactElement }) =>
          React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
            'aria-describedby': undefined,
            'aria-labelledby': undefined,
          });

        render(
          <OuterTrigger>
            <Tooltip content={content} relationship={relationship} visible>
              <button>Trigger</button>
            </Tooltip>
          </OuterTrigger>,
        );

        const tooltipId = screen.getByRole('tooltip').id;
        expect(tooltipId).toBeTruthy();
        expect(screen.getByRole('button')).toHaveAttribute(attribute, tooltipId);
      },
    );

    it('runs the cleanup returned by a callback ref once on unmount', () => {
      const cleanup = jest.fn();
      const ref = jest.fn((_node: HTMLElement | null) => cleanup);
      const { unmount } = render(
        <Tooltip content="Tooltip" relationship="label" ref={ref}>
          <button>Trigger</button>
        </Tooltip>,
      );

      expect(ref).toHaveBeenCalledWith(screen.getByRole('button'));
      unmount();

      expect(cleanup).toHaveBeenCalledTimes(1);
      expect(ref).not.toHaveBeenCalledWith(null);
    });

    it('detaches a callback ref without a cleanup by calling it with null', () => {
      const ref = jest.fn();
      const { unmount } = render(
        <Tooltip content="Tooltip" relationship="label" ref={ref}>
          <button>Trigger</button>
        </Tooltip>,
      );

      unmount();

      expect(ref).toHaveBeenLastCalledWith(null);
    });
  });

  it('wires the positioning arrow ref to state.arrowRef', () => {
    let captured: TooltipState | undefined;
    const CapturingTooltip = (props: TooltipProps) => {
      const state = useTooltip(props);
      captured = state;
      return renderTooltip(state);
    };

    render(
      <CapturingTooltip content="Arrow tooltip" relationship="label" visible withArrow>
        <button>Trigger</button>
      </CapturingTooltip>,
    );

    const arrow = screen.getByRole('tooltip', { hidden: true }).querySelector('[data-arrow]');
    expect(arrow).not.toBeNull();
    expect((captured?.arrowRef as React.RefObject<HTMLDivElement | null> | undefined)?.current).toBe(arrow);
  });

  describe('focus returning to the trigger', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    const renderWithPopup = () => {
      const onVisibleChange = jest.fn();
      render(
        <>
          <Tooltip content="Tooltip" relationship="description" onVisibleChange={onVisibleChange}>
            <button>Trigger</button>
          </Tooltip>
          <div popover="manual">
            <button>In popup</button>
          </div>
          <button>Elsewhere</button>
        </>,
      );
      return onVisibleChange;
    };

    const focusTrigger = (relatedTarget: Element | null) => {
      fireEvent.focus(screen.getByRole('button', { name: 'Trigger' }), { relatedTarget });
      act(() => {
        jest.runAllTimers();
      });
    };

    it.each([
      ['when restored from inside it', () => screen.getByRole('button', { name: 'In popup', hidden: true })],
      ['when restored after it is removed', () => null],
    ])('does not show the tooltip after focus left for a popup, %s', (_, getRelatedTarget) => {
      const onVisibleChange = renderWithPopup();
      const inPopup = screen.getByRole('button', { name: 'In popup', hidden: true });

      fireEvent.blur(screen.getByRole('button', { name: 'Trigger' }), { relatedTarget: inPopup });
      focusTrigger(getRelatedTarget());

      expect(onVisibleChange).not.toHaveBeenCalledWith(expect.anything(), { visible: true });

      // Only the restoration is skipped.
      fireEvent.blur(screen.getByRole('button', { name: 'Trigger' }), { relatedTarget: null });
      focusTrigger(null);
      expect(onVisibleChange).toHaveBeenLastCalledWith(expect.anything(), { visible: true });
    });

    it('does not keep suppressing the tooltip once focus moved on from the popup', () => {
      const onVisibleChange = renderWithPopup();
      const trigger = screen.getByRole('button', { name: 'Trigger' });
      const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });

      fireEvent.blur(trigger, { relatedTarget: screen.getByRole('button', { name: 'In popup', hidden: true }) });
      fireEvent.focus(elsewhere);
      focusTrigger(null);

      expect(onVisibleChange).toHaveBeenLastCalledWith(expect.anything(), { visible: true });
    });

    it('keeps suppressing the tooltip while focus moves within a shadow root inside the popup', () => {
      const onVisibleChange = renderWithPopup();
      const trigger = screen.getByRole('button', { name: 'Trigger' });
      const inPopup = screen.getByRole('button', { name: 'In popup', hidden: true });
      const host = document.createElement('div');
      inPopup.parentElement!.appendChild(host);
      const shadowButton = document.createElement('button');
      host.attachShadow({ mode: 'open' }).appendChild(shadowButton);

      fireEvent.blur(trigger, { relatedTarget: inPopup });
      fireEvent.focusIn(shadowButton, { composed: true });
      // Focus leaving the shadow root is retargeted to its host.
      focusTrigger(host);

      expect(onVisibleChange).not.toHaveBeenCalledWith(expect.anything(), { visible: true });
    });

    it('shows the tooltip when tabbing back to the trigger within the same dialog', () => {
      const onVisibleChange = jest.fn();
      render(
        <dialog open>
          <Tooltip content="Tooltip 1" relationship="description" onVisibleChange={onVisibleChange}>
            <button>Button 1</button>
          </Tooltip>
          <Tooltip content="Tooltip 2" relationship="description">
            <button>Button 2</button>
          </Tooltip>
        </dialog>,
      );
      const button1 = screen.getByRole('button', { name: 'Button 1' });
      const button2 = screen.getByRole('button', { name: 'Button 2' });

      fireEvent.blur(button1, { relatedTarget: button2 });
      fireEvent.focus(button2, { relatedTarget: button1 });
      fireEvent.blur(button2, { relatedTarget: button1 });
      fireEvent.focus(button1, { relatedTarget: button2 });
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).toHaveBeenLastCalledWith(expect.anything(), { visible: true });
    });

    it('shows the tooltip when focus returns from an element outside any popup', () => {
      const onVisibleChange = renderWithPopup();
      const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });

      fireEvent.blur(screen.getByRole('button', { name: 'Trigger' }), { relatedTarget: elsewhere });
      focusTrigger(elsewhere);

      expect(onVisibleChange).toHaveBeenLastCalledWith(expect.anything(), { visible: true });
    });
  });

  describe('onVisibleChange', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('is called once per change in StrictMode (uncontrolled)', () => {
      const onVisibleChange = jest.fn();
      render(
        <React.StrictMode>
          <Tooltip content="Tooltip" relationship="description" onVisibleChange={onVisibleChange}>
            <button>Trigger</button>
          </Tooltip>
        </React.StrictMode>,
      );

      fireEvent.pointerEnter(screen.getByRole('button'));
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).toHaveBeenCalledTimes(1);
      expect(onVisibleChange).toHaveBeenLastCalledWith(expect.anything(), { visible: true });

      fireEvent.pointerLeave(screen.getByRole('button'));
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).toHaveBeenCalledTimes(2);
      expect(onVisibleChange).toHaveBeenLastCalledWith(expect.anything(), { visible: false });
    });

    it('is not called when the visibility does not change', () => {
      const onVisibleChange = jest.fn();
      render(
        <Tooltip content="Tooltip" relationship="description" onVisibleChange={onVisibleChange}>
          <button>Trigger</button>
        </Tooltip>,
      );

      fireEvent.pointerUp(screen.getByRole('button'));

      expect(onVisibleChange).not.toHaveBeenCalled();
    });

    it('reports each requested change once in controlled mode, even if the parent rejects it', () => {
      const onVisibleChange = jest.fn();
      render(
        <Tooltip content="Tooltip" relationship="description" visible={false} onVisibleChange={onVisibleChange}>
          <button>Trigger</button>
        </Tooltip>,
      );

      fireEvent.pointerEnter(screen.getByRole('button'));
      act(() => {
        jest.runAllTimers();
      });
      expect(onVisibleChange).toHaveBeenCalledTimes(1);
      expect(onVisibleChange).toHaveBeenLastCalledWith(expect.anything(), { visible: true });

      // The parent kept `visible={false}`, so a new request is still reported.
      fireEvent.pointerLeave(screen.getByRole('button'));
      fireEvent.pointerEnter(screen.getByRole('button'));
      act(() => {
        jest.runAllTimers();
      });
      expect(onVisibleChange).toHaveBeenCalledTimes(2);
    });
  });

  describe('when the trigger controls an expanded popup', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    const Example = ({ expanded, onVisibleChange }: { expanded: boolean; onVisibleChange: jest.Mock }) => (
      <Tooltip content="Tooltip" relationship="label" onVisibleChange={onVisibleChange}>
        <button aria-haspopup="menu" aria-expanded={expanded}>
          Trigger
        </button>
      </Tooltip>
    );

    it('does not show the tooltip when hovering the trigger of an open non-modal Popover', () => {
      const onVisibleChange = jest.fn();
      render(
        <Popover>
          <PopoverTrigger disableButtonEnhancement>
            <Tooltip content="Tooltip" relationship="description" showDelay={0} onVisibleChange={onVisibleChange}>
              <button>Trigger</button>
            </Tooltip>
          </PopoverTrigger>
          <PopoverSurface>Surface</PopoverSurface>
        </Popover>,
      );
      const trigger = screen.getByRole('button', { name: 'Trigger' });

      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      fireEvent.pointerLeave(trigger);
      fireEvent.pointerEnter(trigger);
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).not.toHaveBeenCalledWith(expect.anything(), { visible: true });
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it.each(['focus'] as const)(
      'does not show the tooltip on %s of a PopoverTrigger nested inside it while its Popover is open',
      eventType => {
        const onVisibleChange = jest.fn();
        render(
          <Popover>
            <Tooltip content="Tooltip" relationship="description" showDelay={0} onVisibleChange={onVisibleChange}>
              <PopoverTrigger disableButtonEnhancement>
                <button>Trigger</button>
              </PopoverTrigger>
            </Tooltip>
            <PopoverSurface>Surface</PopoverSurface>
          </Popover>,
        );
        const trigger = screen.getByRole('button', { name: 'Trigger' });

        fireEvent.click(trigger);
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
        expect(trigger).toHaveAttribute('data-open');

        fireEvent[eventType](trigger);
        act(() => {
          jest.runAllTimers();
        });

        expect(onVisibleChange).not.toHaveBeenCalledWith(expect.anything(), { visible: true });
        expect(screen.getByRole('tooltip', { hidden: true })).not.toHaveAttribute('data-open');
      },
    );

    // Sets `aria-expanded`, `data-open` and `aria-controls` on its own element, which the Tooltip's props don't see.
    const InlineDisclosure = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(
      (props, ref) => (
        <>
          <button {...props} ref={ref} aria-expanded aria-controls="inline-region" data-open="">
            Category
          </button>
          <div id="inline-region">Inline content</div>
        </>
      ),
    );

    it.each([
      [
        'an expanded NavCategoryItem',
        <Nav key="nav" defaultOpenCategories={['cat1']}>
          <NavCategory value="cat1">
            <Tooltip content="Tooltip" relationship="description" showDelay={0}>
              <NavCategoryItem>Category</NavCategoryItem>
            </Tooltip>
            <NavSubItemGroup>
              <NavSubItem value="sub1">Sub Item</NavSubItem>
            </NavSubItemGroup>
          </NavCategory>
        </Nav>,
      ],
      [
        'an expanded inline disclosure controlling a non-popover element',
        <Tooltip key="tooltip" content="Tooltip" relationship="description" showDelay={0}>
          <InlineDisclosure />
        </Tooltip>,
      ],
    ])('still shows the tooltip on hover and focus of %s', (_, element) => {
      render(element);
      const trigger = screen.getByRole('button', { name: 'Category' });
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(trigger).toHaveAttribute('data-open');

      fireEvent.pointerEnter(trigger);
      act(() => {
        jest.runAllTimers();
      });
      expect(screen.getByRole('tooltip')).toHaveAttribute('data-open');

      fireEvent.pointerLeave(trigger);
      act(() => {
        jest.runAllTimers();
      });
      expect(screen.getByRole('tooltip', { hidden: true })).not.toHaveAttribute('data-open');

      fireEvent.focus(trigger);
      act(() => {
        jest.runAllTimers();
      });
      expect(screen.getByRole('tooltip')).toHaveAttribute('data-open');
    });

    it('does not show the tooltip when hovering a PopoverTrigger nested inside it while its Popover is open', () => {
      const onVisibleChange = jest.fn();
      render(
        <Popover>
          <Tooltip content="Tooltip" relationship="description" showDelay={0} onVisibleChange={onVisibleChange}>
            <PopoverTrigger disableButtonEnhancement>
              <button>Trigger</button>
            </PopoverTrigger>
          </Tooltip>
          <PopoverSurface>Surface</PopoverSurface>
        </Popover>,
      );
      const trigger = screen.getByRole('button', { name: 'Trigger' });

      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      fireEvent.pointerLeave(trigger);
      fireEvent.pointerEnter(trigger);
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).not.toHaveBeenCalledWith(expect.anything(), { visible: true });
      // A description tooltip stays rendered while hidden.
      expect(screen.getByRole('tooltip', { hidden: true })).not.toHaveAttribute('data-open');
    });

    it('does not show the tooltip on an expanded combobox, which has an implicit listbox popup', () => {
      // Sets its ARIA state on its own element, which the Tooltip's props don't see.
      const Combobox = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>((props, ref) => (
        <>
          <input {...props} ref={ref} role="combobox" aria-expanded="true" aria-controls="combobox-listbox" />
          <div id="combobox-listbox" role="listbox" />
        </>
      ));
      const onVisibleChange = jest.fn();
      render(
        <Tooltip content="Tooltip" relationship="description" showDelay={0} onVisibleChange={onVisibleChange}>
          <Combobox />
        </Tooltip>,
      );
      const trigger = screen.getByRole('combobox');

      fireEvent.pointerEnter(trigger);
      fireEvent.focus(trigger);
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).not.toHaveBeenCalledWith(expect.anything(), { visible: true });
      expect(screen.getByRole('tooltip', { hidden: true })).not.toHaveAttribute('data-open');
    });

    it('does not show the tooltip on an expanded trigger whose popoverTargetElement is a [popover] element', () => {
      // Sets its ARIA state and `data-open` on its own element, which the Tooltip's props don't see.
      const PopoverTargetButton = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(
        (props, ref) => {
          const buttonRef = React.useRef<HTMLButtonElement>(null);
          React.useImperativeHandle(ref, () => buttonRef.current!);
          const targetRef = React.useCallback((target: HTMLDivElement | null) => {
            if (target && buttonRef.current) {
              Object.defineProperty(buttonRef.current, 'popoverTargetElement', { configurable: true, value: target });
            }
          }, []);
          return (
            <>
              <button {...props} ref={buttonRef} aria-expanded="true" data-open="">
                Trigger
              </button>
              <div ref={targetRef} popover="manual" />
            </>
          );
        },
      );
      const onVisibleChange = jest.fn();
      render(
        <Tooltip content="Tooltip" relationship="description" showDelay={0} onVisibleChange={onVisibleChange}>
          <PopoverTargetButton />
        </Tooltip>,
      );
      const trigger = screen.getByRole('button', { name: 'Trigger' });

      fireEvent.pointerEnter(trigger);
      fireEvent.focus(trigger);
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).not.toHaveBeenCalledWith(expect.anything(), { visible: true });
      expect(screen.getByRole('tooltip', { hidden: true })).not.toHaveAttribute('data-open');
    });

    it('hides a visible tooltip when a focused combobox expands', () => {
      const ComboboxExample = ({ expanded }: { expanded: boolean }) => (
        <Tooltip content="Tooltip" relationship="label" showDelay={0}>
          <input role="combobox" aria-expanded={expanded} />
        </Tooltip>
      );
      const { rerender } = render(<ComboboxExample expanded={false} />);

      fireEvent.focus(screen.getByRole('combobox'));
      act(() => {
        jest.runAllTimers();
      });
      expect(screen.getByRole('tooltip')).toHaveAttribute('data-open');

      rerender(<ComboboxExample expanded />);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('does not show the tooltip on an expanded trigger whose popoverTargetElement is a [popover] without data-open', () => {
      render(
        <>
          <Tooltip content="Tooltip" relationship="label" showDelay={0}>
            <button aria-expanded="true">Trigger</button>
          </Tooltip>
          <div data-testid="popover-target" popover="manual" />
        </>,
      );
      const trigger = screen.getByRole('button');
      Object.defineProperty(trigger, 'popoverTargetElement', { value: screen.getByTestId('popover-target') });

      fireEvent.pointerEnter(trigger);
      act(() => {
        jest.runAllTimers();
      });

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('does not show the tooltip on a nested PopoverTrigger whose open surface ID contains a non-breaking space', () => {
      const onVisibleChange = jest.fn();
      render(
        <Popover>
          <Tooltip content="Tooltip" relationship="description" showDelay={0} onVisibleChange={onVisibleChange}>
            <PopoverTrigger disableButtonEnhancement>
              <button>Trigger</button>
            </PopoverTrigger>
          </Tooltip>
          <PopoverSurface id={'account\u00a0actions'}>Surface</PopoverSurface>
        </Popover>,
      );
      const trigger = screen.getByRole('button', { name: 'Trigger' });

      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute('aria-controls', 'account\u00a0actions');

      fireEvent.pointerLeave(trigger);
      fireEvent.pointerEnter(trigger);
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).not.toHaveBeenCalledWith(expect.anything(), { visible: true });
      expect(screen.getByRole('tooltip', { hidden: true })).not.toHaveAttribute('data-open');
    });

    it.each<[string, React.ButtonHTMLAttributes<HTMLButtonElement> & { 'data-open'?: string }]>([
      ['aria-haspopup', { 'aria-haspopup': 'menu' }],
      ['data-open', { 'data-open': '' }],
    ])(
      'does not show the tooltip when the pointer entered while expanded (%s) and the popup closes',
      (_, popupProps) => {
        const onVisibleChange = jest.fn();
        const PopupExample = ({ expanded }: { expanded: boolean }) => (
          <Tooltip content="Tooltip" relationship="label" showDelay={250} onVisibleChange={onVisibleChange}>
            <button aria-expanded={expanded} {...popupProps}>
              Trigger
            </button>
          </Tooltip>
        );
        const { rerender } = render(<PopupExample expanded />);

        fireEvent.pointerEnter(screen.getByRole('button'));
        act(() => {
          jest.advanceTimersByTime(100);
        });
        rerender(<PopupExample expanded={false} />);
        act(() => {
          jest.runAllTimers();
        });

        expect(onVisibleChange).not.toHaveBeenCalled();
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      },
    );

    it('still shows the tooltip for a plain expanded disclosure button', () => {
      const onVisibleChange = jest.fn();
      render(
        <Tooltip content="Tooltip" relationship="label" onVisibleChange={onVisibleChange}>
          <button aria-expanded>Trigger</button>
        </Tooltip>,
      );

      fireEvent.pointerEnter(screen.getByRole('button'));
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).toHaveBeenLastCalledWith(expect.anything(), { visible: true });
    });

    it('hides a visible tooltip so it does not reappear once the popup closes', () => {
      const onVisibleChange = jest.fn();
      const { rerender } = render(<Example expanded={false} onVisibleChange={onVisibleChange} />);

      fireEvent.pointerEnter(screen.getByRole('button'));
      act(() => {
        jest.runAllTimers();
      });
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      rerender(<Example expanded onVisibleChange={onVisibleChange} />);
      expect(onVisibleChange).toHaveBeenLastCalledWith(undefined, { visible: false });

      rerender(<Example expanded={false} onVisibleChange={onVisibleChange} />);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('cancels a pending show', () => {
      const onVisibleChange = jest.fn();
      const { rerender } = render(<Example expanded={false} onVisibleChange={onVisibleChange} />);

      fireEvent.pointerEnter(screen.getByRole('button'));
      rerender(<Example expanded onVisibleChange={onVisibleChange} />);
      act(() => {
        jest.runAllTimers();
      });
      rerender(<Example expanded={false} onVisibleChange={onVisibleChange} />);

      expect(onVisibleChange).not.toHaveBeenCalled();
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('asks a controlled parent to hide only once, even if it keeps `visible` and re-renders', () => {
      const onVisibleChange = jest.fn();
      const ControlledExample = () => {
        const [, setRenders] = React.useState(0);
        return (
          <Tooltip
            content="Tooltip"
            relationship="label"
            visible
            onVisibleChange={(ev, data) => {
              onVisibleChange(ev, data);
              setRenders(count => count + 1);
            }}
          >
            <button aria-haspopup="menu" aria-expanded>
              Trigger
            </button>
          </Tooltip>
        );
      };

      render(<ControlledExample />);
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).toHaveBeenCalledTimes(1);
      expect(onVisibleChange).toHaveBeenCalledWith(undefined, { visible: false });
    });
  });
});
