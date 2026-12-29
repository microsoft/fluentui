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
import type { TooltipProps } from './Tooltip.types';
import { Dialog, DialogSurface } from '../Dialog';
import { Dropdown, Option } from '../Dropdown';
import { Combobox } from '../Combobox';
import { Menu, MenuItem, MenuList, MenuPopover, MenuTrigger } from '../Menu';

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
    // The tooltip listens after every React handler, so enclosing handlers see the Escape first, unhandled.
    expect(onOuterKeyDown).toHaveReturnedWith(false);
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
    expect(screen.getByRole('tooltip')).toHaveAttribute('popover', 'manual');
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

  it('takes an unhandled Escape after enclosing React, document and window handlers, and prevents it without stopping it', () => {
    const onVisibleChange = jest.fn();
    const onOuterKeyDown = jest.fn((event: React.KeyboardEvent) => event.isDefaultPrevented());
    const onDocumentKeyDown = jest.fn((event: KeyboardEvent) => event.defaultPrevented);
    const onLaterWindowKeyDown = jest.fn((event: KeyboardEvent) => event.defaultPrevented);
    render(
      <div onKeyDown={onOuterKeyDown}>
        <Tooltip content="Description tooltip" relationship="description" visible onVisibleChange={onVisibleChange}>
          <button>Trigger</button>
        </Tooltip>
      </div>,
    );
    document.addEventListener('keydown', onDocumentKeyDown);
    window.addEventListener('keydown', onLaterWindowKeyDown);

    const notCancelled = fireEvent.keyDown(screen.getByRole('button'), { key: 'Escape' });
    document.removeEventListener('keydown', onDocumentKeyDown);
    window.removeEventListener('keydown', onLaterWindowKeyDown);

    expect(onVisibleChange).toHaveBeenCalledTimes(1);
    expect(onVisibleChange).toHaveBeenCalledWith(undefined, { visible: false });
    expect(notCancelled).toBe(false);
    expect(onOuterKeyDown).toHaveReturnedWith(false);
    expect(onDocumentKeyDown).toHaveReturnedWith(false);
    // Window listeners added after the tooltip opened still run first.
    expect(onLaterWindowKeyDown).toHaveReturnedWith(false);
  });

  it.each([
    ['prevents', (event: KeyboardEvent) => event.preventDefault()],
    ['stops', (event: KeyboardEvent) => event.stopPropagation()],
  ])('keeps the tooltip when a document listener %s the Escape', (_, handle) => {
    const onVisibleChange = jest.fn();
    const onDocumentKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && handle(event);
    render(
      <Tooltip content="Description tooltip" relationship="description" visible onVisibleChange={onVisibleChange}>
        <button>Trigger</button>
      </Tooltip>,
    );
    document.addEventListener('keydown', onDocumentKeyDown);
    fireEvent.keyDown(screen.getByRole('button'), { key: 'Escape' });
    document.removeEventListener('keydown', onDocumentKeyDown);

    expect(onVisibleChange).not.toHaveBeenCalled();
  });
});

describe('Tooltip Escape ordering', () => {
  afterEach(() => {
    resetIdsForTests();
  });

  const escape = (element: Element) => fireEvent.keyDown(element, { key: 'Escape' });
  const isTooltipOpen = () => screen.queryByRole('tooltip')?.hasAttribute('data-open') ?? false;

  const HoveredTooltip = (props: Partial<TooltipProps>) => (
    <Tooltip content="Hovered tooltip" relationship="description" visible {...props}>
      <button>Hovered trigger</button>
    </Tooltip>
  );

  // Accepts the visibility changes it reports, unlike `HoveredTooltip`.
  const ClosableTooltip = ({ onVisibleChange, ...props }: Partial<TooltipProps>) => {
    const [visible, setVisible] = React.useState(true);
    return (
      <HoveredTooltip
        {...props}
        visible={visible}
        onVisibleChange={(event, data) => {
          onVisibleChange?.(event, data);
          setVisible(data.visible);
        }}
      />
    );
  };

  it('opens on pointer enter and focus, and closes on pointer leave and blur', () => {
    jest.useFakeTimers();
    try {
      const onVisibleChange = jest.fn();
      render(
        <Tooltip content="Tip" relationship="description" onVisibleChange={onVisibleChange}>
          <button>Trigger</button>
        </Tooltip>,
      );
      const trigger = screen.getByRole('button');

      fireEvent.pointerEnter(trigger);
      act(() => jest.advanceTimersByTime(250));
      expect(isTooltipOpen()).toBe(true);
      fireEvent.pointerLeave(trigger);
      act(() => jest.advanceTimersByTime(250));
      expect(isTooltipOpen()).toBe(false);

      fireEvent.focus(trigger);
      act(() => jest.advanceTimersByTime(250));
      expect(isTooltipOpen()).toBe(true);
      fireEvent.blur(trigger);
      act(() => jest.advanceTimersByTime(0));
      expect(isTooltipOpen()).toBe(false);

      expect(onVisibleChange.mock.calls.map(([, data]) => data.visible)).toEqual([true, false, true, false]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('leaves an Escape a focused control handles natively', () => {
    const onVisibleChange = jest.fn();
    render(
      <>
        <HoveredTooltip onVisibleChange={onVisibleChange} />
        <button>Focused control</button>
      </>,
    );
    const control = screen.getByText('Focused control');
    control.addEventListener('keydown', event => event.preventDefault());
    control.focus();

    escape(control);

    expect(onVisibleChange).not.toHaveBeenCalled();
    expect(isTooltipOpen()).toBe(true);
  });

  it('leaves an Escape a focused editor handles in React', () => {
    const onVisibleChange = jest.fn();
    render(
      <>
        <HoveredTooltip onVisibleChange={onVisibleChange} />
        <div role="textbox" contentEditable tabIndex={0} onKeyDown={event => event.preventDefault()}>
          Editor
        </div>
      </>,
    );
    const editor = screen.getByRole('textbox');
    editor.focus();

    escape(editor);

    expect(onVisibleChange).not.toHaveBeenCalled();
    expect(isTooltipOpen()).toBe(true);
  });

  it.each([
    ['Dropdown', Dropdown],
    ['Combobox', Combobox],
  ] as const)('lets an open %s close before the tooltip', (_, Control) => {
    const onOpenChange = jest.fn();
    const onVisibleChange = jest.fn();
    // The tooltip is shown after the listbox, like one hovered while it is open; showing the listbox would hide it.
    render(
      <>
        <Control aria-label="Animal" defaultOpen onOpenChange={onOpenChange}>
          <Option>Cat</Option>
          <Option>Dog</Option>
        </Control>
        <HoveredTooltip onVisibleChange={onVisibleChange} />
      </>,
    );
    const control = screen.getByRole('combobox');
    control.focus();

    escape(control);

    expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
    expect(control).toHaveAttribute('aria-expanded', 'false');
    expect(onVisibleChange).not.toHaveBeenCalled();
    expect(isTooltipOpen()).toBe(true);
  });

  it.each([
    ['Dropdown', Dropdown],
    ['Combobox', Combobox],
  ] as const)('closes an open %s, then its Dialog, on two Escapes', (_, Control) => {
    const onDialogOpenChange = jest.fn();
    render(
      <Dialog defaultOpen onOpenChange={onDialogOpenChange}>
        <DialogSurface>
          <Control aria-label="Animal" defaultOpen>
            <Option>Cat</Option>
          </Control>
        </DialogSurface>
      </Dialog>,
    );
    const control = screen.getByRole('combobox');
    control.focus();

    escape(control);
    expect(control).toHaveAttribute('aria-expanded', 'false');
    expect(onDialogOpenChange).not.toHaveBeenCalled();

    escape(control);
    expect(onDialogOpenChange).toHaveBeenCalledTimes(1);
    expect(onDialogOpenChange).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ type: 'escapeKeyDown', open: false }),
    );
  });

  it('closes only the topmost tooltip on an unhandled Escape, then the Dialog on the next', () => {
    const onDialogOpenChange = jest.fn();
    const onVisibleChange = jest.fn();
    render(
      <Dialog defaultOpen onOpenChange={onDialogOpenChange}>
        <DialogSurface>
          <button>Focused control</button>
        </DialogSurface>
      </Dialog>,
    );
    // Opened after the Dialog, like a tooltip hovered inside it.
    render(<ClosableTooltip onVisibleChange={onVisibleChange} />);
    const control = screen.getByText('Focused control');
    control.focus();

    expect(escape(control)).toBe(false);
    expect(onVisibleChange).toHaveBeenCalledTimes(1);
    expect(onVisibleChange).toHaveBeenCalledWith(undefined, { visible: false });
    expect(isTooltipOpen()).toBe(false);
    expect(onDialogOpenChange).not.toHaveBeenCalled();

    expect(escape(control)).toBe(false);
    expect(onDialogOpenChange).toHaveBeenCalledTimes(1);
    expect(onVisibleChange).toHaveBeenCalledTimes(1);
  });

  it('closes only the newest of two tooltips', () => {
    const onFirst = jest.fn();
    const onSecond = jest.fn();
    render(<HoveredTooltip content="First" onVisibleChange={onFirst} />);
    render(<HoveredTooltip content="Second" onVisibleChange={onSecond} />);
    // One tooltip is shown at a time: the second asks the first to hide, which stays as it is controlled.
    expect(onFirst).toHaveBeenCalledTimes(1);

    escape(document.body);
    expect(onSecond).toHaveBeenCalledTimes(1);
    expect(onFirst).toHaveBeenCalledTimes(1);
  });

  it('closes a tooltip hovered inside a Dialog before the Dialog', () => {
    const onDialogOpenChange = jest.fn();
    const Example = () => {
      const [tooltipVisible, setTooltipVisible] = React.useState(false);
      return (
        <Dialog defaultOpen onOpenChange={onDialogOpenChange}>
          <DialogSurface>
            <Tooltip
              content="Inside"
              relationship="description"
              visible={tooltipVisible}
              onVisibleChange={(_, data) => setTooltipVisible(data.visible)}
            >
              <button onClick={() => setTooltipVisible(true)}>Inside trigger</button>
            </Tooltip>
          </DialogSurface>
        </Dialog>
      );
    };
    render(<Example />);
    const trigger = screen.getByText('Inside trigger');
    trigger.focus();
    fireEvent.click(trigger);
    expect(isTooltipOpen()).toBe(true);

    escape(trigger);
    expect(isTooltipOpen()).toBe(false);
    expect(onDialogOpenChange).not.toHaveBeenCalled();

    escape(trigger);
    expect(onDialogOpenChange).toHaveBeenCalledTimes(1);
  });

  it('keeps the tooltip and Dialog open when an earlier handler vetoes the Escape', () => {
    const onDialogOpenChange = jest.fn();
    const onVisibleChange = jest.fn();
    render(
      <Dialog defaultOpen onOpenChange={onDialogOpenChange}>
        <DialogSurface>
          <button onKeyDown={event => event.preventDefault()}>Vetoing control</button>
        </DialogSurface>
      </Dialog>,
    );
    render(<HoveredTooltip onVisibleChange={onVisibleChange} />);
    const control = screen.getByText('Vetoing control');
    control.focus();

    escape(control);
    escape(control);

    expect(onVisibleChange).not.toHaveBeenCalled();
    expect(onDialogOpenChange).not.toHaveBeenCalled();
    expect(isTooltipOpen()).toBe(true);
  });

  it.each(['separate provider', 'separate root'])(
    'closes only the tooltip whose escapeScope takes the Escape, across a %s',
    placement => {
      const appA = React.createRef<HTMLDivElement>();
      const appB = React.createRef<HTMLDivElement>();
      const onA = jest.fn();
      const onB = jest.fn();
      const onBKeyDown = jest.fn((event: React.KeyboardEvent) => event.isDefaultPrevented());
      const inApp = (app: React.RefObject<HTMLDivElement | null>) => (event: KeyboardEvent) =>
        !!app.current && event.composedPath().includes(app.current);
      const a = (
        <FluentProvider theme={{}}>
          <div ref={appA}>
            <HoveredTooltip content="A" escapeScope={inApp(appA)} onVisibleChange={onA} />
          </div>
        </FluentProvider>
      );
      const b = (
        <FluentProvider theme={{}}>
          <div ref={appB} onKeyDown={onBKeyDown}>
            <button>B control</button>
          </div>
        </FluentProvider>
      );
      if (placement === 'separate root') {
        render(a);
        render(b);
      } else {
        render(
          <>
            {a}
            {b}
          </>,
        );
      }
      render(<HoveredTooltip content="B" escapeScope={inApp(appB)} onVisibleChange={onB} />);
      // Showing B asks A to hide; A stays, as it is controlled.
      onA.mockClear();

      escape(screen.getByText('B control'));

      expect(onBKeyDown).toHaveReturnedWith(false);
      expect(onB).toHaveBeenCalledTimes(1);
      expect(onA).not.toHaveBeenCalled();
    },
  );

  it('takes an Escape from content portaled out of its escapeScope owner, and leaves an unrelated one', () => {
    const application = React.createRef<HTMLDivElement>();
    const portaled = React.createRef<HTMLDivElement>();
    const onVisibleChange = jest.fn();
    render(
      <div ref={application}>
        <HoveredTooltip
          escapeScope={event =>
            [application.current, portaled.current].some(region => !!region && event.composedPath().includes(region))
          }
          onVisibleChange={onVisibleChange}
        />
        {createPortal(
          <div ref={portaled}>
            <button>Portaled control</button>
          </div>,
          document.body,
        )}
      </div>,
    );
    render(<button>Unrelated control</button>);

    escape(screen.getByText('Unrelated control'));
    expect(onVisibleChange).not.toHaveBeenCalled();

    escape(screen.getByText('Portaled control'));
    expect(onVisibleChange).toHaveBeenCalledTimes(1);
  });

  it('closes a Dialog on Escape from content portaled out of it', () => {
    const onOpenChange = jest.fn();
    render(
      <Dialog defaultOpen onOpenChange={onOpenChange}>
        <DialogSurface>{createPortal(<button>Portaled</button>, document.body)}</DialogSurface>
      </Dialog>,
    );

    escape(screen.getByText('Portaled'));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])('reports a controlled close once however many sources request it (StrictMode: %s)', strict => {
    const onVisibleChange = jest.fn();
    const Example = () => {
      const [visible, setVisible] = React.useState(true);
      return (
        <Tooltip
          content="Controlled"
          relationship="description"
          visible={visible}
          onVisibleChange={(event, data) => {
            onVisibleChange(event, data);
            setVisible(data.visible);
          }}
        >
          <button>Trigger</button>
        </Tooltip>
      );
    };
    render(
      strict ? (
        <React.StrictMode>
          <Example />
        </React.StrictMode>
      ) : (
        <Example />
      ),
    );
    const trigger = screen.getByRole('button');
    const tooltip = screen.getByRole('tooltip');

    act(() => {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      // A browser close reported in the same batch.
      tooltip.hidePopover();
      fireEvent.pointerUp(trigger);
    });

    expect(onVisibleChange).toHaveBeenCalledTimes(1);
    expect(onVisibleChange).toHaveBeenCalledWith(undefined, { visible: false });
    expect(isTooltipOpen()).toBe(false);
  });

  it('reports a vetoed controlled close again on the next request', () => {
    const onVisibleChange = jest.fn();
    render(<HoveredTooltip onVisibleChange={onVisibleChange} />);

    escape(document.body);
    expect(onVisibleChange).toHaveBeenCalledTimes(1);
    expect(isTooltipOpen()).toBe(true);

    escape(document.body);
    expect(onVisibleChange).toHaveBeenCalledTimes(2);
  });

  it('lets an open Menu take Escape before an older tooltip', () => {
    const onVisibleChange = jest.fn();
    const onMenuOpenChange = jest.fn();
    render(<HoveredTooltip onVisibleChange={onVisibleChange} />);
    render(
      <Menu defaultOpen onOpenChange={onMenuOpenChange}>
        <MenuTrigger disableButtonEnhancement>
          <button>Menu trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );
    // As with a `hint` popover, showing the Menu asks the tooltip to hide; it stays, as it is controlled.
    expect(onVisibleChange).toHaveBeenCalledTimes(1);
    expect(onVisibleChange).toHaveBeenCalledWith(undefined, { visible: false });
    onVisibleChange.mockClear();
    const item = screen.getByRole('menuitem');
    item.focus();

    escape(item);

    expect(onMenuOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
    expect(onVisibleChange).not.toHaveBeenCalled();
  });

  it.each([
    ['', React.Fragment],
    [' in Strict Mode', React.StrictMode],
  ])('hides the shown tooltip once when an initially visible one mounts%s', (_, Mode) => {
    const onA = jest.fn();
    const onB = jest.fn();
    const onC = jest.fn();
    render(<HoveredTooltip content="A" onVisibleChange={onA} />);
    render(
      <Mode>
        <ClosableTooltip content="B" onVisibleChange={onB} />
      </Mode>,
    );

    expect(onA).toHaveBeenCalledTimes(1);
    expect(onA).toHaveBeenCalledWith(undefined, { visible: false });
    expect(onB).not.toHaveBeenCalled();

    // B is still the shown tooltip: the next one hides it.
    render(<HoveredTooltip content="C" onVisibleChange={onC} />);
    expect(onB).toHaveBeenCalledTimes(1);
    expect(onB).toHaveBeenCalledWith(undefined, { visible: false });
    expect(onA).toHaveBeenCalledTimes(1);
    expect(onC).not.toHaveBeenCalled();
  });

  it('reports a click on the trigger of a controlled tooltip once', () => {
    jest.useFakeTimers();
    try {
      const onVisibleChange = jest.fn();
      render(<HoveredTooltip onVisibleChange={onVisibleChange} />);
      const trigger = screen.getByRole('button');

      fireEvent.pointerDown(trigger);
      fireEvent.pointerUp(trigger);
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).toHaveBeenCalledTimes(1);
      expect(onVisibleChange).toHaveBeenCalledWith(expect.anything(), { visible: false });
    } finally {
      jest.useRealTimers();
    }
  });

  it('reports an outside click on a controlled tooltip once', () => {
    jest.useFakeTimers();
    try {
      const onVisibleChange = jest.fn();
      render(<HoveredTooltip onVisibleChange={onVisibleChange} />);

      fireEvent.pointerDown(document.body);
      fireEvent.pointerUp(document.body);
      act(() => {
        jest.runAllTimers();
      });

      expect(onVisibleChange).toHaveBeenCalledTimes(1);
      expect(onVisibleChange).toHaveBeenCalledWith(undefined, { visible: false });
    } finally {
      jest.useRealTimers();
    }
  });
});
