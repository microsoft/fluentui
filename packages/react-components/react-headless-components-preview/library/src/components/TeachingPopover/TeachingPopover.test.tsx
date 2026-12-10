import * as React from 'react';
import { createPortal } from 'react-dom';
import { fireEvent, render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createPositionManager } from '@fluentui/react-positioning';
import { isConformant } from '../../testing/isConformant';
import { TeachingPopover } from './TeachingPopover';
import { TeachingPopoverHeader } from './TeachingPopoverHeader';
import { TeachingPopoverTrigger } from './TeachingPopoverTrigger';
import { TeachingPopoverSurface } from './TeachingPopoverSurface';
import { TeachingPopoverTitle } from './TeachingPopoverTitle';
import { TeachingPopoverCarousel } from './TeachingPopoverCarousel';
import { TeachingPopoverCarouselCard } from './TeachingPopoverCarouselCard';
import { TeachingPopoverCarouselFooter } from './TeachingPopoverCarouselFooter';

jest.mock('@fluentui/react-positioning', () => {
  const actual = jest.requireActual('@fluentui/react-positioning');
  return {
    ...actual,
    createPositionManager: jest.fn((options: Parameters<typeof actual.createPositionManager>[0]) =>
      actual.createPositionManager(options),
    ),
  };
});

const createPositionManagerMock = createPositionManager as jest.MockedFunction<typeof createPositionManager>;

describe('TeachingPopover', () => {
  isConformant({
    Component: TeachingPopover,
    displayName: 'TeachingPopover',
    requiredProps: {
      defaultOpen: true,
      children: [
        <TeachingPopoverTrigger key="trigger">
          <button>Trigger</button>
        </TeachingPopoverTrigger>,
        <TeachingPopoverSurface key="surface">Surface</TeachingPopoverSurface>,
      ],
    },
    disabledTests: [
      'component-handles-ref',
      'component-has-root-ref',
      'component-handles-classname',
      'component-has-static-classnames-object',
      'make-styles-overrides-win',
      'consistent-callback-args',
    ],
  });

  it('renders trigger and surface children', () => {
    const { getByText } = render(
      <TeachingPopover defaultOpen>
        <TeachingPopoverTrigger>
          <button>Trigger</button>
        </TeachingPopoverTrigger>
        <TeachingPopoverSurface>Surface content</TeachingPopoverSurface>
      </TeachingPopover>,
    );

    expect(getByText('Trigger')).toBeInTheDocument();
    expect(getByText('Surface content')).toBeInTheDocument();
  });

  it('does not render default header or title icons', () => {
    const { container, getByTestId } = render(
      <TeachingPopover defaultOpen>
        <TeachingPopoverTrigger>
          <button>Trigger</button>
        </TeachingPopoverTrigger>
        <TeachingPopoverSurface>
          <TeachingPopoverHeader data-testid="header">Tips</TeachingPopoverHeader>
          <TeachingPopoverTitle data-testid="title">Title</TeachingPopoverTitle>
        </TeachingPopoverSurface>
      </TeachingPopover>,
    );
    const header = getByTestId('header');
    const title = getByTestId('title');

    expect(container.querySelector('svg')).toBeNull();
    expect(header.querySelector('[aria-hidden="true"]')).toBeEmptyDOMElement();
    expect(header.querySelector('button[aria-label="dismiss"]')).toBeEmptyDOMElement();
    expect(title.querySelector('button')).toBeNull();
  });

  it('renders explicitly provided header and title slots', () => {
    const { getByTestId } = render(
      <TeachingPopover defaultOpen>
        <TeachingPopoverTrigger>
          <button>Trigger</button>
        </TeachingPopoverTrigger>
        <TeachingPopoverSurface>
          <TeachingPopoverHeader
            icon={{ children: <span data-testid="header-icon">Tip</span> }}
            dismissButton={{ children: <span data-testid="header-dismiss">Close header</span> }}
          >
            Tips
          </TeachingPopoverHeader>
          <TeachingPopoverTitle dismissButton={{ children: <span data-testid="title-dismiss">Close title</span> }}>
            Title
          </TeachingPopoverTitle>
        </TeachingPopoverSurface>
      </TeachingPopover>,
    );

    expect(getByTestId('header-icon')).toHaveTextContent('Tip');
    expect(getByTestId('header-dismiss')).toHaveTextContent('Close header');
    expect(getByTestId('title-dismiss')).toHaveTextContent('Close title');
  });

  it('renders an arrow by default (withArrow=true)', () => {
    const { getByRole } = render(
      <TeachingPopover defaultOpen>
        <TeachingPopoverTrigger>
          <button>Trigger</button>
        </TeachingPopoverTrigger>
        <TeachingPopoverSurface>Surface</TeachingPopoverSurface>
      </TeachingPopover>,
    );

    expect(getByRole('group', { hidden: true }).querySelector('[data-arrow]')).toBeInTheDocument();
  });

  it('passes the rendered default arrow to the positioning engine', () => {
    createPositionManagerMock.mockClear();
    const { getByRole } = render(
      <TeachingPopover defaultOpen>
        <TeachingPopoverTrigger>
          <button>Trigger</button>
        </TeachingPopoverTrigger>
        <TeachingPopoverSurface>Surface</TeachingPopoverSurface>
      </TeachingPopover>,
    );

    const arrow = getByRole('group', { hidden: true }).querySelector('[data-arrow]');
    const { calls } = createPositionManagerMock.mock;
    expect(arrow).not.toBeNull();
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[calls.length - 1][0].arrow).toBe(arrow);
  });

  it('allows opting out of the arrow with withArrow={false}', () => {
    const { getByRole } = render(
      <TeachingPopover defaultOpen withArrow={false}>
        <TeachingPopoverTrigger>
          <button>Trigger</button>
        </TeachingPopoverTrigger>
        <TeachingPopoverSurface>Surface</TeachingPopoverSurface>
      </TeachingPopover>,
    );

    expect(getByRole('group', { hidden: true }).querySelector('[data-arrow]')).toBeNull();
  });

  it('does not enable inertTrapFocus by default (surface is role="group", not "dialog")', () => {
    const { getByRole, queryByRole } = render(
      <TeachingPopover defaultOpen>
        <TeachingPopoverTrigger>
          <button>Trigger</button>
        </TeachingPopoverTrigger>
        <TeachingPopoverSurface>Surface</TeachingPopoverSurface>
      </TeachingPopover>,
    );

    expect(getByRole('group', { hidden: true })).toBeInTheDocument();
    expect(queryByRole('dialog', { hidden: true })).not.toBeInTheDocument();
  });

  it('forwards inertTrapFocus to the surface when explicitly set', () => {
    const { getByRole } = render(
      <TeachingPopover defaultOpen inertTrapFocus>
        <TeachingPopoverTrigger>
          <button>Trigger</button>
        </TeachingPopoverTrigger>
        <TeachingPopoverSurface>Surface</TeachingPopoverSurface>
      </TeachingPopover>,
    );

    expect(getByRole('dialog', { hidden: true })).toBeInTheDocument();
  });

  it('opens on trigger click and fires onOpenChange', () => {
    const onOpenChange = jest.fn();
    const { getByText, queryByText } = render(
      <TeachingPopover onOpenChange={onOpenChange}>
        <TeachingPopoverTrigger>
          <button>Trigger</button>
        </TeachingPopoverTrigger>
        <TeachingPopoverSurface>Surface</TeachingPopoverSurface>
      </TeachingPopover>,
    );

    expect(queryByText('Surface')).not.toBeInTheDocument();

    userEvent.click(getByText('Trigger'));

    expect(getByText('Surface')).toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
  });

  describe('header dismiss button', () => {
    const renderWithHeader = (
      dismissButton?: React.ComponentProps<typeof TeachingPopoverHeader>['dismissButton'],
      onOpenChange = jest.fn(),
    ) => {
      const result = render(
        <TeachingPopover defaultOpen onOpenChange={onOpenChange}>
          <TeachingPopoverTrigger>
            <button>Trigger</button>
          </TeachingPopoverTrigger>
          <TeachingPopoverSurface>
            <TeachingPopoverHeader dismissButton={dismissButton}>Tips</TeachingPopoverHeader>
          </TeachingPopoverSurface>
        </TeachingPopover>,
      );
      const dismiss = result.getByRole('button', { name: 'dismiss', hidden: true });
      return { ...result, dismiss, onOpenChange };
    };

    it('is a type="button" that closes the popover and restores focus to the trigger', () => {
      const { dismiss, getByText, onOpenChange } = renderWithHeader();

      expect(dismiss).toHaveAttribute('type', 'button');
      fireEvent.click(dismiss);

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
      expect(getByText('Trigger')).toHaveFocus();
    });

    it('runs a consumer onClick and still dismisses', () => {
      const onClick = jest.fn();
      const { dismiss, onOpenChange } = renderWithHeader({ onClick });

      fireEvent.click(dismiss);

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
    });

    it('lets a consumer onClick prevent dismissal and focus restoration', () => {
      const { dismiss, getByText, onOpenChange } = renderWithHeader({
        onClick: (e: React.MouseEvent) => e.preventDefault(),
      });
      dismiss.focus();

      fireEvent.click(dismiss);

      expect(onOpenChange).not.toHaveBeenCalled();
      expect(getByText('Trigger')).not.toHaveFocus();
      expect(dismiss).toHaveFocus();
    });
  });

  describe('carousel', () => {
    type FooterButtonProps = {
      children: string;
      altText: string;
      onClick?: (e: React.MouseEvent<HTMLButtonElement & HTMLAnchorElement>) => void;
    };

    const renderCarousel = ({
      defaultValue,
      onFinish = jest.fn(),
      next = { children: 'Next', altText: 'Finish' },
      previous = { children: 'Back', altText: 'Close' },
    }: {
      defaultValue: string;
      onFinish?: jest.Mock;
      next?: FooterButtonProps;
      previous?: FooterButtonProps;
    }) => {
      const onOpenChange = jest.fn();
      const result = render(
        <TeachingPopover defaultOpen onOpenChange={onOpenChange}>
          <TeachingPopoverTrigger>
            <button>Trigger</button>
          </TeachingPopoverTrigger>
          <TeachingPopoverSurface>
            <TeachingPopoverCarousel defaultValue={defaultValue} onFinish={onFinish}>
              <TeachingPopoverCarouselCard value="one">Step one</TeachingPopoverCarouselCard>
              <TeachingPopoverCarouselCard value="two">Step two</TeachingPopoverCarouselCard>
              <TeachingPopoverCarouselFooter
                next={{ navType: 'next', ...next }}
                previous={{ navType: 'prev', ...previous }}
              />
            </TeachingPopoverCarousel>
          </TeachingPopoverSurface>
        </TeachingPopover>,
      );
      return { ...result, onOpenChange, onFinish };
    };

    it('renders footer buttons as type="button"', () => {
      const { getByRole } = renderCarousel({ defaultValue: 'two' });

      expect(getByRole('button', { name: 'Finish', hidden: true })).toHaveAttribute('type', 'button');
      expect(getByRole('button', { name: 'Back', hidden: true })).toHaveAttribute('type', 'button');
    });

    it('closes the popover exactly once on finish', () => {
      const { getByRole, onOpenChange, onFinish } = renderCarousel({ defaultValue: 'two' });

      fireEvent.click(getByRole('button', { name: 'Finish', hidden: true }));

      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
    });

    it('lets a footer button onClick block navigation with preventDefault()', () => {
      const { getByRole, getByText, onFinish, onOpenChange } = renderCarousel({
        defaultValue: 'one',
        next: { children: 'Next', altText: 'Finish', onClick: e => e.preventDefault() },
      });

      fireEvent.click(getByRole('button', { name: 'Next', hidden: true }));

      expect(getByText('Step one')).toBeInTheDocument();
      expect(onFinish).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('does not finish or close from an empty trailing previous button without altText', () => {
      const { container, onFinish, onOpenChange } = renderCarousel({
        defaultValue: 'one',
        previous: { children: 'Back', altText: '' },
      });
      const previous = container.ownerDocument.querySelector('button[type="button"]:empty') as HTMLButtonElement;
      expect(previous).not.toBeNull();

      expect(previous).toBeEmptyDOMElement();
      fireEvent.click(previous);

      expect(onFinish).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('stays closed when a controlled onFinish closes the popover itself', () => {
      const onOpenChange = jest.fn();
      const Example = () => {
        const [open, setOpen] = React.useState(true);
        return (
          <TeachingPopover
            open={open}
            onOpenChange={(_e, data) => {
              onOpenChange(data.open);
              setOpen(data.open);
            }}
          >
            <TeachingPopoverTrigger>
              <button>Trigger</button>
            </TeachingPopoverTrigger>
            <TeachingPopoverSurface>
              <TeachingPopoverCarousel defaultValue="two" onFinish={() => setOpen(false)}>
                <TeachingPopoverCarouselCard value="one">Step one</TeachingPopoverCarouselCard>
                <TeachingPopoverCarouselCard value="two">Step two</TeachingPopoverCarouselCard>
                <TeachingPopoverCarouselFooter
                  next={{ navType: 'next', children: 'Next', altText: 'Finish' }}
                  previous={{ navType: 'prev', children: 'Back', altText: 'Close' }}
                />
              </TeachingPopoverCarousel>
            </TeachingPopoverSurface>
          </TeachingPopover>
        );
      };
      const { getByRole } = render(<Example />);

      fireEvent.click(getByRole('button', { name: 'Finish', hidden: true }));

      expect(getByRole('button', { name: 'Trigger' })).toHaveAttribute('aria-expanded', 'false');
      expect(onOpenChange).not.toHaveBeenCalledWith(true);
    });
  });

  describe('close focus restoration', () => {
    const Example = ({
      open,
      withTrigger = true,
      autoFocus = true,
      disabledInside = false,
    }: {
      open: boolean;
      withTrigger?: boolean;
      autoFocus?: boolean;
      disabledInside?: boolean;
    }) => {
      const surface = (
        <TeachingPopoverSurface as="div">
          <button autoFocus={autoFocus} disabled={disabledInside}>
            Inside
          </button>
        </TeachingPopoverSurface>
      );
      return (
        <>
          <button>Outside</button>
          <TeachingPopover open={open}>
            {withTrigger
              ? [
                  <TeachingPopoverTrigger key="trigger">
                    <button>Trigger</button>
                  </TeachingPopoverTrigger>,
                  React.cloneElement(surface, { key: 'surface' }),
                ]
              : surface}
          </TeachingPopover>
        </>
      );
    };

    it('restores focus owned by an initially open surface', async () => {
      const { getByText, rerender } = render(<Example open />);
      expect(getByText('Inside')).toHaveFocus();
      rerender(<Example open={false} />);
      await waitFor(() => expect(getByText('Trigger')).toHaveFocus());
    });

    it('does not steal focus when initially closed', () => {
      const { getByText } = render(<Example open={false} />);
      expect(getByText('Trigger')).not.toHaveFocus();
    });

    it('does not restore focus that never belonged to the surface', () => {
      const { getByText, rerender } = render(<Example open autoFocus={false} disabledInside />);
      expect(getByText('Inside')).not.toHaveFocus();
      rerender(<Example open={false} autoFocus={false} disabledInside />);
      expect(getByText('Trigger')).not.toHaveFocus();
    });

    it('tracks surface focus even when its focus event stops bubbling', async () => {
      const { getByText, rerender } = render(<Example open autoFocus={false} />);
      getByText('Outside').focus();
      getByText('Inside').addEventListener('focusin', event => event.stopPropagation());
      getByText('Inside').focus();
      rerender(<Example open={false} autoFocus={false} />);
      await waitFor(() => expect(getByText('Trigger')).toHaveFocus());
    });

    it('preserves outside focus even when the surface focus event stops bubbling', async () => {
      const { getByText, queryByText, rerender } = render(<Example open />);
      getByText('Inside').addEventListener('focusin', event => event.stopPropagation());
      getByText('Outside').focus();
      getByText('Inside').focus();
      getByText('Outside').focus();
      const surface = getByText('Inside').parentElement!;
      const hidePopover = surface.hidePopover;
      // Preserve explicit outside focus after the polyfill restores its saved target.
      Object.defineProperty(surface, 'hidePopover', {
        configurable: true,
        value: () => {
          hidePopover.call(surface);
          getByText('Outside').focus();
        },
      });
      try {
        rerender(<Example open={false} />);
        expect(getByText('Outside')).toHaveFocus();
        await waitFor(() => expect(queryByText('Inside')).not.toBeInTheDocument());
        expect(getByText('Outside')).toHaveFocus();
      } finally {
        Reflect.deleteProperty(surface, 'hidePopover');
      }
    });

    it('supports closing without a trigger', () => {
      const { getByText, rerender } = render(<Example open withTrigger={false} />);
      expect(getByText('Inside')).toHaveFocus();
      rerender(<Example open={false} withTrigger={false} />);
      expect(getByText('Outside')).not.toHaveFocus();
    });

    (['open', 'closed'] as const).forEach(mode => {
      it(`restores focus owned by an initially open surface in a ${mode} shadow root`, async () => {
        const { container } = render(<div />);
        const host = container.firstElementChild!;
        const shadowRoot = host.attachShadow({ mode });
        const { rerender } = render(createPortal(<Example open />, shadowRoot));

        expect(shadowRoot.activeElement).toHaveTextContent('Inside');
        expect(host.ownerDocument.activeElement).toBe(host);
        rerender(createPortal(<Example open={false} />, shadowRoot));
        await waitFor(() => expect(shadowRoot.activeElement).toHaveTextContent('Trigger'));
      });
    });
  });
});
