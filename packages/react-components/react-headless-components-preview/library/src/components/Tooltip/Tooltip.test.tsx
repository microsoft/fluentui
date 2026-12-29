import * as React from 'react';
import { createPortal } from 'react-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FluentProvider } from '@fluentui/react-provider';
import { resetIdsForTests, useEventCallback } from '@fluentui/react-utilities';
import type { FluentTriggerComponent, JSXElement } from '@fluentui/react-utilities';
import { isConformant } from '../../testing/isConformant';
import type { IsConformantOptions } from '@fluentui/react-conformance';
import { Tooltip } from './Tooltip';
import { useTooltip } from './useTooltip';
import { renderTooltip } from './renderTooltip';
import type { TooltipProps, TooltipState } from './Tooltip.types';
import { Dialog, DialogSurface, DialogTrigger } from '../Dialog';
import { Popover, PopoverSurface, PopoverTrigger } from '../Popover';
import { Menu, MenuItem, MenuList, MenuPopover, MenuTrigger } from '../Menu';

// Mimics an outer trigger (e.g. MenuTrigger) cloning the Tooltip element with its own props.
const OuterTrigger = ({ children, ...props }: { children: JSXElement } & Record<string, unknown>) =>
  React.cloneElement(children, props);

const isTooltipOpen = () => screen.queryByRole('tooltip')?.hasAttribute('data-open') ?? false;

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
    it('forwards its ref to the trigger element', () => {
      const ref = React.createRef<HTMLElement>();
      const childRef = React.createRef<HTMLButtonElement>();
      render(
        <Tooltip ref={ref} content="Tip" relationship="label">
          <button ref={childRef}>Trigger</button>
        </Tooltip>,
      );

      expect(ref.current).toBe(screen.getByRole('button'));
      expect(childRef.current).toBe(screen.getByRole('button'));
      expect((Tooltip as FluentTriggerComponent).isFluentTriggerComponent).toBe(true);
    });

    it('forwards outer trigger props, running child, forwarded and own handlers in order', () => {
      jest.useFakeTimers();
      const consoleError = jest.spyOn(console, 'error');
      const calls: string[] = [];
      render(
        <OuterTrigger
          data-open=""
          aria-haspopup="menu"
          onPointerEnter={() => calls.push('forwarded')}
          onClick={(e: React.MouseEvent) => calls.push(`forwarded:${e.isDefaultPrevented()}`)}
        >
          <Tooltip content="Tip" relationship="description" showDelay={0} escapeScope={() => true}>
            <button
              onPointerEnter={() => calls.push('child')}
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
      const button = screen.getByRole('button');

      userEvent.hover(button);
      act(() => jest.runAllTimers());
      expect(calls).toEqual(['child', 'forwarded']);
      expect(isTooltipOpen()).toBe(true);

      calls.length = 0;
      // The pointer is already on the button, so don't re-enter it
      userEvent.click(button, undefined, { skipHover: true });
      act(() => jest.runAllTimers());

      expect(calls).toEqual(['child', 'forwarded:true']);
      // Releasing the pointer on the trigger hides the tooltip
      expect(isTooltipOpen()).toBe(false);
      expect(button).toHaveAttribute('data-open');
      expect(button).toHaveAttribute('aria-haspopup', 'menu');
      // `escapeScope` isn't an unknown prop of the DOM element
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
      jest.useRealTimers();
    });

    it('merges forwarded aria ID lists without erasing the tooltip reference', () => {
      const { rerender } = render(
        <OuterTrigger aria-describedby={undefined}>
          <Tooltip content={{ children: 'Tip', id: 'tip' }} relationship="description">
            <button>Trigger</button>
          </Tooltip>
        </OuterTrigger>,
      );
      expect(screen.getByRole('button')).toHaveAttribute('aria-describedby', 'tip');

      rerender(
        <OuterTrigger aria-describedby="help">
          <Tooltip content={{ children: 'Tip', id: 'tip' }} relationship="description">
            <button>Trigger</button>
          </Tooltip>
        </OuterTrigger>,
      );
      expect(screen.getByRole('button')).toHaveAttribute('aria-describedby', 'tip help');

      rerender(
        <OuterTrigger aria-labelledby="outer">
          <Tooltip content={{ children: <span>Tip</span>, id: 'tip' }} relationship="label">
            <button>Trigger</button>
          </Tooltip>
        </OuterTrigger>,
      );
      expect(screen.getByRole('button')).toHaveAttribute('aria-labelledby', 'tip outer');

      rerender(
        <OuterTrigger aria-labelledby=" outer  child ">
          <Tooltip content={<span>Tip</span>} relationship="label">
            <button aria-labelledby="child">Trigger</button>
          </Tooltip>
        </OuterTrigger>,
      );
      expect(screen.getByRole('button')).toHaveAttribute('aria-labelledby', 'child outer');

      rerender(
        <OuterTrigger aria-labelledby={'outer\u00A0id'}>
          <Tooltip content={<span>Tip</span>} relationship="label">
            <button aria-labelledby="child">Trigger</button>
          </Tooltip>
        </OuterTrigger>,
      );
      expect(screen.getByRole('button')).toHaveAttribute('aria-labelledby', 'child outer\u00A0id');
    });

    it("keeps the child's handler when an outer trigger forwards an undefined one", () => {
      const onClick = jest.fn();
      render(
        <OuterTrigger onClick={undefined}>
          <Tooltip content="Tip" relationship="description">
            <button onClick={onClick}>Trigger</button>
          </Tooltip>
        </OuterTrigger>,
      );

      userEvent.click(screen.getByRole('button'));

      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("keeps the child's and the tooltip's aria-label when an outer trigger forwards an undefined one", () => {
      const { rerender } = render(
        <OuterTrigger aria-label={undefined}>
          <Tooltip relationship="label" content="Edit">
            <button />
          </Tooltip>
        </OuterTrigger>,
      );
      expect(screen.getByRole('button', { name: 'Edit' })).toHaveAttribute('aria-label', 'Edit');

      rerender(
        <OuterTrigger aria-label={undefined}>
          <Tooltip relationship="label" content="Edit">
            <button aria-label="Child label" />
          </Tooltip>
        </OuterTrigger>,
      );
      expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'Child label');
    });

    it('lets a ref callback focus the trigger as it attaches', () => {
      jest.useFakeTimers();
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

      expect(() =>
        render(
          <Tooltip ref={node => node?.focus()} content="Tip" relationship="description" showDelay={0}>
            <button>Trigger</button>
          </Tooltip>,
        ),
      ).not.toThrow();
      act(() => jest.runAllTimers());

      expect(screen.getByRole('button')).toHaveFocus();
      expect(isTooltipOpen()).toBe(true);
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
      jest.useRealTimers();
    });

    it.each([
      [
        'DialogTrigger',
        (trigger: JSXElement) => (
          <Dialog>
            <DialogTrigger>{trigger}</DialogTrigger>
            <DialogSurface>Popup</DialogSurface>
          </Dialog>
        ),
      ],
      [
        'PopoverTrigger',
        (trigger: JSXElement) => (
          <Popover>
            <PopoverTrigger>{trigger}</PopoverTrigger>
            <PopoverSurface>Popup</PopoverSurface>
          </Popover>
        ),
      ],
      [
        'MenuTrigger',
        (trigger: JSXElement) => (
          <Menu>
            <MenuTrigger>{trigger}</MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem>Popup</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        ),
      ],
    ])('composes inside %s', (_, wrap) => {
      jest.useFakeTimers();
      const ref = React.createRef<HTMLElement>();
      const onClick = jest.fn();
      render(
        wrap(
          <Tooltip ref={ref} content="Tip" relationship="description" showDelay={0}>
            <button onClick={onClick}>Trigger</button>
          </Tooltip>,
        ),
      );
      const button = screen.getByRole('button', { name: 'Trigger' });

      userEvent.hover(button);
      act(() => jest.runAllTimers());
      expect(isTooltipOpen()).toBe(true);

      userEvent.click(button);
      act(() => jest.runAllTimers());

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(ref.current).toBe(button);
      expect(screen.getByText('Popup')).toBeInTheDocument();
      expect(isTooltipOpen()).toBe(false);
      jest.useRealTimers();
    });
  });

  it('wires the arrow element to positioning', () => {
    let arrowRef: TooltipState['arrowRef'];
    const ArrowTooltip = (props: TooltipProps) => {
      const state = useTooltip(props);
      arrowRef = state.arrowRef;
      return renderTooltip(state);
    };
    render(
      <ArrowTooltip content="Tip" relationship="label" visible withArrow>
        <button>Trigger</button>
      </ArrowTooltip>,
    );

    expect((arrowRef as React.RefObject<HTMLElement>).current).toBe(
      screen.getByRole('tooltip').querySelector('[data-arrow]'),
    );
  });

  it.each([false, true])(
    'calls onVisibleChange once per change outside state updaters in StrictMode (controlled: %s)',
    controlled => {
      jest.useFakeTimers();
      const consoleError = jest.spyOn(console, 'error');
      const onVisibleChange = jest.fn();
      const Example = () => {
        const [visible, setVisible] = React.useState(false);
        return (
          <Tooltip
            content="Tip"
            relationship="description"
            showDelay={0}
            hideDelay={0}
            visible={controlled ? visible : undefined}
            onVisibleChange={(ev, data) => {
              onVisibleChange(data.visible);
              setVisible(data.visible);
            }}
          >
            <button>Trigger</button>
          </Tooltip>
        );
      };
      render(
        <React.StrictMode>
          <Example />
        </React.StrictMode>,
      );

      userEvent.hover(screen.getByRole('button'));
      act(() => jest.runAllTimers());
      expect(isTooltipOpen()).toBe(true);
      userEvent.unhover(screen.getByRole('button'));
      act(() => jest.runAllTimers());

      expect(isTooltipOpen()).toBe(false);
      expect(onVisibleChange.mock.calls).toEqual([[true], [false]]);
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
      jest.useRealTimers();
    },
  );

  describe('when the trigger expands a popup', () => {
    const Example = ({ expanded, ...props }: Partial<TooltipProps> & { expanded: Record<string, string> }) => (
      <Tooltip content="Tip" relationship="description" showDelay={100} {...props}>
        <button {...expanded}>Trigger</button>
      </Tooltip>
    );
    const menuExpanded = { 'aria-haspopup': 'menu', 'aria-expanded': 'true' };

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('hides the tooltip and blocks showing it until the popup collapses', () => {
      const onVisibleChange = jest.fn();
      const { rerender } = render(<Example expanded={{}} onVisibleChange={onVisibleChange} />);
      userEvent.hover(screen.getByRole('button'));
      act(() => jest.runAllTimers());
      expect(isTooltipOpen()).toBe(true);

      rerender(<Example expanded={menuExpanded} onVisibleChange={onVisibleChange} />);
      expect(onVisibleChange).toHaveBeenLastCalledWith(undefined, { visible: false });
      userEvent.unhover(screen.getByRole('button'));
      userEvent.hover(screen.getByRole('button'));
      act(() => jest.runAllTimers());
      expect(isTooltipOpen()).toBe(false);

      // A show pending when the popup opens is dropped too
      rerender(<Example expanded={{}} onVisibleChange={onVisibleChange} />);
      userEvent.unhover(screen.getByRole('button'));
      userEvent.hover(screen.getByRole('button'));
      rerender(<Example expanded={{ role: 'combobox', 'aria-expanded': 'true' }} onVisibleChange={onVisibleChange} />);
      rerender(<Example expanded={{}} onVisibleChange={onVisibleChange} />);
      act(() => jest.runAllTimers());
      expect(isTooltipOpen()).toBe(false);
    });

    it('asks a controlled parent to hide only once, even if it keeps the tooltip visible', () => {
      const onVisibleChange = jest.fn();
      const { rerender } = render(<Example visible expanded={{}} onVisibleChange={onVisibleChange} />);
      rerender(<Example visible expanded={menuExpanded} onVisibleChange={onVisibleChange} />);
      rerender(<Example visible expanded={menuExpanded} onVisibleChange={onVisibleChange} />);
      // The pointer enters and is released on the trigger, then leaves it
      userEvent.click(screen.getByRole('button'));
      act(() => jest.runAllTimers());
      userEvent.unhover(screen.getByRole('button'));
      act(() => jest.runAllTimers());

      expect(onVisibleChange).toHaveBeenCalledTimes(1);
      expect(onVisibleChange).toHaveBeenCalledWith(undefined, { visible: false });
      expect(isTooltipOpen()).toBe(false);
    });

    it("notifies a parent's useEventCallback handler when mounted expanded", () => {
      const consoleError = jest.spyOn(console, 'error');
      const parentCallback = jest.fn();
      const Parent = () => {
        const onVisibleChange = useEventCallback(parentCallback);
        return <Example visible expanded={menuExpanded} onVisibleChange={onVisibleChange} />;
      };

      expect(() => render(<Parent />)).not.toThrow();

      expect(parentCallback).toHaveBeenCalledTimes(1);
      expect(parentCallback).toHaveBeenCalledWith(undefined, { visible: false });
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it('unmounts a string label tooltip', () => {
      render(<Example relationship="label" visible expanded={menuExpanded} />);

      expect(screen.queryByRole('tooltip')).toBeNull();
      expect(screen.getByRole('button', { name: 'Tip' })).toBeInTheDocument();
    });

    it('keeps a hidden label tooltip referenced, so the trigger keeps its name', () => {
      render(
        <Popover open>
          <PopoverTrigger>
            <Tooltip relationship="label" content={<span>Options</span>} visible>
              <button />
            </Tooltip>
          </PopoverTrigger>
          <PopoverSurface>Popup</PopoverSurface>
        </Popover>,
      );
      const button = screen.getByRole('button', { name: 'Options' });

      expect(button).toHaveAttribute('aria-expanded', 'true');
      expect(isTooltipOpen()).toBe(false);
    });

    it('still shows for an expanded disclosure', () => {
      render(<Example expanded={{ 'aria-expanded': 'true' }} />);
      userEvent.hover(screen.getByRole('button'));
      act(() => jest.runAllTimers());

      expect(isTooltipOpen()).toBe(true);
    });
  });
});
