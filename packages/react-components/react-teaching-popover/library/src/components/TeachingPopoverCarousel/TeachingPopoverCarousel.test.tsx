import * as React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AnnounceProvider } from '@fluentui/react-shared-contexts';
import { PopoverProvider } from '@fluentui/react-popover';
import type { PopoverContextValue } from '@fluentui/react-popover';
import { isConformant } from '../../testing/isConformant';
import { TeachingPopoverCarousel } from './TeachingPopoverCarousel';
import type { TeachingPopoverCarouselProps } from './TeachingPopoverCarousel.types';
import { TeachingPopoverCarouselCard } from '../TeachingPopoverCarouselCard/TeachingPopoverCarouselCard';
import { TeachingPopoverCarouselFooter } from '../TeachingPopoverCarouselFooter/TeachingPopoverCarouselFooter';
import { TeachingPopoverTitle } from '../TeachingPopoverTitle/TeachingPopoverTitle';

const Example = (props: TeachingPopoverCarouselProps) => (
  <TeachingPopoverCarousel defaultValue={props.value === undefined ? 'one' : undefined} {...props}>
    <TeachingPopoverCarouselCard value="one">
      <TeachingPopoverTitle>Step one</TeachingPopoverTitle>
    </TeachingPopoverCarouselCard>
    <TeachingPopoverCarouselCard value="two">
      <TeachingPopoverTitle>Step two</TeachingPopoverTitle>
    </TeachingPopoverCarouselCard>
    <TeachingPopoverCarouselCard value="three">
      <TeachingPopoverTitle>Step three</TeachingPopoverTitle>
    </TeachingPopoverCarouselCard>
    <TeachingPopoverCarouselFooter next="Next" previous="Previous" initialStepText="Close" finalStepText="Finish" />
  </TeachingPopoverCarousel>
);

describe('TeachingPopoverCarousel', () => {
  isConformant({
    Component: TeachingPopoverCarousel,
    displayName: 'TeachingPopoverCarousel',
    requiredProps: {
      defaultValue: '',
    },
    disabledTests: ['component-has-static-classnames-object'],
  });

  const announce = jest.fn();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <AnnounceProvider value={{ announce }}>{children}</AnnounceProvider>
  );
  const renderExample = (props: TeachingPopoverCarouselProps = {}) => render(<Example {...props} />, { wrapper });

  beforeEach(() => announce.mockClear());

  it('renders a default state', () => {
    const result = render(
      <TeachingPopoverCarousel defaultValue="">Default TeachingPopoverCarousel</TeachingPopoverCarousel>,
    );
    expect(result.container).toMatchSnapshot();
  });

  it.each([
    ['one', 'Next'],
    ['three', 'Previous'],
  ])('calls the formatter after navigating from %s without moving focus', async (defaultValue, buttonName) => {
    const announcement = jest.fn(value => {
      expect(screen.getByRole('heading', { name: 'Step two' })).toBeDefined();
      expect(screen.queryByRole('heading', { name: `Step ${defaultValue}` })).toBeNull();
      return `Custom ${value}`;
    });
    renderExample({ defaultValue, announcement });
    const button = screen.getByRole('button', { name: buttonName });
    button.focus();
    fireEvent.click(button);
    await waitFor(() => expect(announce).toHaveBeenCalledWith('Custom two', { polite: true }));
    expect(announcement).toHaveBeenCalledTimes(1);
    expect(announcement).toHaveBeenCalledWith('two');
    expect(button.ownerDocument.activeElement).toBe(button);
  });

  it('supports repeated keyboard navigation with callback-only announcements', async () => {
    renderExample({ announcement: value => `Custom ${value}` });
    const next = screen.getByRole('button', { name: 'Next' });
    next.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(announce).toHaveBeenCalledTimes(1));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(announce).toHaveBeenCalledTimes(2));
    expect(next.ownerDocument.activeElement).toBe(next);
    const previous = screen.getByRole('button', { name: 'Previous' });
    previous.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(announce).toHaveBeenCalledTimes(3));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(announce).toHaveBeenCalledTimes(4));
    expect(previous.ownerDocument.activeElement).toBe(previous);
    expect(announce.mock.calls).toEqual([
      ['Custom two', { polite: true }],
      ['Custom three', { polite: true }],
      ['Custom two', { polite: true }],
      ['Custom one', { polite: true }],
    ]);
  });

  it('stays silent when no callback is supplied', async () => {
    const view = renderExample({ value: 'one' });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await act(() => Promise.resolve());
    expect(announce).not.toHaveBeenCalled();
    view.rerender(<Example value="two" />);
    await act(() => Promise.resolve());
    expect(screen.getByRole('heading', { name: 'Step two' })).toBeDefined();
    view.rerender(<Example value="three" />);
    await act(() => Promise.resolve());
    expect(announce).not.toHaveBeenCalled();
  });

  it('preserves an empty custom announcement as intentional silence', async () => {
    const announcement = jest.fn(() => '');
    renderExample({ announcement });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(announcement).toHaveBeenCalledWith('two'));
    expect(announcement).toHaveBeenCalledTimes(1);
    expect(announce).not.toHaveBeenCalled();
  });

  it('announces controlled acceptance, not rejected requests or unchanged values', async () => {
    const announcement = jest.fn(value => `Custom ${value}`);
    const onValueChange = jest.fn();
    const view = renderExample({ value: 'one', announcement, onValueChange });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await act(() => Promise.resolve());
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(announcement).not.toHaveBeenCalled();
    view.rerender(<Example value="two" announcement={announcement} />);
    await waitFor(() => expect(announce).toHaveBeenCalledWith('Custom two', { polite: true }));
    view.rerender(<Example value="two" announcement={announcement} className="rerender" />);
    await act(() => Promise.resolve());
    expect(announcement).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('announces synchronously accepted controlled navigation once', async () => {
    const ControlledExample = () => {
      const [value, setValue] = React.useState('one');
      return (
        <Example
          value={value}
          announcement={newValue => `Custom ${newValue}`}
          onValueChange={(_, data) => setValue(data.value!)}
        />
      );
    };
    render(<ControlledExample />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(announce).toHaveBeenCalledWith('Custom two', { polite: true }));
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])('stays silent on initial mount and StrictMode replay (strict=%s)', async strict => {
    const example = <Example announcement={value => `Custom ${value}`} />;
    render(strict ? <React.StrictMode>{example}</React.StrictMode> : example, { wrapper });
    await act(() => Promise.resolve());
    expect(announce).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(announce).toHaveBeenCalledTimes(1));
  });

  it('waits for empty destination cards to become active', async () => {
    const announcement = jest.fn(value => `Custom ${value}`);
    const example = (value: string) => (
      <TeachingPopoverCarousel value={value} announcement={announcement}>
        <TeachingPopoverCarouselCard value="one" />
        <TeachingPopoverCarouselCard value="two" />
      </TeachingPopoverCarousel>
    );
    const view = render(example('one'), { wrapper });
    view.rerender(example('two'));
    await waitFor(() => expect(announce).toHaveBeenCalledWith('Custom two', { polite: true }));
    expect(announcement).toHaveBeenCalledTimes(1);
  });

  it('discards pending announcements when the callback is removed and later restored', async () => {
    const announcement = jest.fn(value => `Custom ${value}`);
    const example = (
      value: string,
      callback?: TeachingPopoverCarouselProps['announcement'],
      showDestination = false,
    ) => (
      <TeachingPopoverCarousel value={value} announcement={callback}>
        <TeachingPopoverCarouselCard value="one" />
        {showDestination && <TeachingPopoverCarouselCard value="two" />}
      </TeachingPopoverCarousel>
    );
    const view = render(example('one', announcement), { wrapper });
    view.rerender(example('two', announcement));
    await act(() => Promise.resolve());
    expect(announcement).not.toHaveBeenCalled();

    view.rerender(example('two'));
    view.rerender(example('two', announcement, true));
    await act(() => Promise.resolve());
    expect(announcement).not.toHaveBeenCalled();
    expect(announce).not.toHaveBeenCalled();

    view.rerender(example('one', announcement, true));
    await waitFor(() => expect(announce).toHaveBeenCalledWith('Custom one', { polite: true }));
    expect(announcement).toHaveBeenCalledTimes(1);
  });
});

describe('TeachingPopoverCarousel finish', () => {
  const makePopoverContext = (overrides: Partial<PopoverContextValue> = {}): PopoverContextValue => ({
    open: true,
    setOpen: jest.fn(),
    toggleOpen: jest.fn(),
    triggerRef: { current: null },
    contentRef: { current: null },
    arrowRef: { current: null },
    openOnContext: false,
    openOnHover: false,
    size: 'medium',
    inline: false,
    ...overrides,
  });

  it('closes the popover with setOpen(false) instead of toggling it on finish', () => {
    const popoverContext = makePopoverContext();
    const onFinish = jest.fn();
    render(
      <PopoverProvider value={popoverContext}>
        <Example defaultValue="three" onFinish={onFinish} />
      </PopoverProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));

    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(popoverContext.setOpen).toHaveBeenCalledTimes(1);
    expect(popoverContext.setOpen).toHaveBeenCalledWith(expect.anything(), false);
    expect(popoverContext.toggleOpen).not.toHaveBeenCalled();
  });

  it('does not finish when the trailing previous button has no altText', () => {
    const popoverContext = makePopoverContext();
    const onFinish = jest.fn();
    render(
      <PopoverProvider value={popoverContext}>
        <TeachingPopoverCarousel defaultValue="one" onFinish={onFinish}>
          <TeachingPopoverCarouselCard value="one">
            <TeachingPopoverTitle>Step one</TeachingPopoverTitle>
          </TeachingPopoverCarouselCard>
          <TeachingPopoverCarouselCard value="two">
            <TeachingPopoverTitle>Step two</TeachingPopoverTitle>
          </TeachingPopoverCarouselCard>
          <TeachingPopoverCarouselFooter next="Next" previous="Previous" initialStepText="" finalStepText="Finish" />
        </TeachingPopoverCarousel>
      </PopoverProvider>,
    );

    const previous = document.querySelector('.fui-TeachingPopoverCarouselFooter__previous') as HTMLButtonElement;
    expect(previous).not.toBeNull();
    fireEvent.click(previous);

    expect(onFinish).not.toHaveBeenCalled();
    expect(popoverContext.setOpen).not.toHaveBeenCalled();
    expect(popoverContext.toggleOpen).not.toHaveBeenCalled();
  });
});

describe('TeachingPopoverCarousel DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(
      <TeachingPopoverCarousel
        announcement={value => value}
        defaultValue="one"
        onFinish={jest.fn()}
        onValueChange={jest.fn()}
      >
        <TeachingPopoverCarouselCard value="one">Step one</TeachingPopoverCarouselCard>
      </TeachingPopoverCarousel>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual(['class']);
  });

  it('forwards native HTML props to inactive cards', () => {
    const { container } = render(
      <TeachingPopoverCarousel value="one">
        <TeachingPopoverCarouselCard value="one">Step one</TeachingPopoverCarouselCard>
        <TeachingPopoverCarouselCard value="two" dangerouslySetInnerHTML={{ __html: '<span>Injected</span>' }} />
      </TeachingPopoverCarousel>,
    );

    const inactiveCard = container.querySelector('[hidden]');
    expect(inactiveCard?.innerHTML).toBe('<span>Injected</span>');
  });
});
