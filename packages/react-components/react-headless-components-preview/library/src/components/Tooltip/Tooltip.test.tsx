import * as React from 'react';
import { createPortal } from 'react-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { FluentProvider } from '@fluentui/react-provider';
import { resetIdsForTests } from '@fluentui/react-utilities';
import { isConformant } from '../../testing/isConformant';
import type { IsConformantOptions } from '@fluentui/react-conformance';
import { Tooltip } from './Tooltip';
import { useTooltip } from './useTooltip';
import { renderTooltip } from './renderTooltip';
import type { TooltipProps } from './Tooltip.types';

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
});
