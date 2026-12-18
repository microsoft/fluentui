import * as React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AnnounceProvider } from '@fluentui/react-shared-contexts';
import { TeachingPopoverCarousel, TeachingPopoverCarouselCard, TeachingPopoverCarouselFooter } from '../index';
import type { TeachingPopoverCarouselProps } from './TeachingPopoverCarousel.types';

const pages = ['one', 'two', 'three'];
const announcement = (value: string) => `Step ${pages.indexOf(value) + 1} of 3: ${value}`;

const Example = (props: Partial<TeachingPopoverCarouselProps>) => (
  <TeachingPopoverCarousel
    defaultValue={props.value === undefined ? 'one' : undefined}
    announcement={announcement}
    {...props}
  >
    {pages.map(value => (
      <TeachingPopoverCarouselCard key={value} value={value}>
        <h2>Step {value}</h2>
      </TeachingPopoverCarouselCard>
    ))}
    <TeachingPopoverCarouselFooter
      previous={{ navType: 'prev', children: 'Previous', altText: 'Previous' }}
      next={{ navType: 'next', children: 'Next', altText: 'Next' }}
    />
  </TeachingPopoverCarousel>
);

describe('TeachingPopoverCarousel announcements', () => {
  it('announces accepted steps in both directions without a provider and preserves navigation focus', async () => {
    const format = jest.fn(value => {
      expect(screen.getByRole('heading', { name: `Step ${value}` })).toBeVisible();
      return announcement(value);
    });
    const { getByRole } = render(<Example announcement={format} liveRegion={{ className: 'visually-hidden' }} />);
    const region = getByRole('status');
    expect(region).toBeEmptyDOMElement();
    expect(region).toHaveClass('visually-hidden');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveAttribute('aria-atomic', 'true');

    for (const [button, value] of [
      ['Next', 'two'],
      ['Next', 'three'],
      ['Previous', 'two'],
      ['Previous', 'one'],
    ]) {
      userEvent.click(getByRole('button', { name: button }));
      await waitFor(() => expect(region.textContent).toBe(announcement(value)));
      expect(getByRole('button', { name: button })).toHaveFocus();
      expect(getByRole('status')).toBe(region);
      expect(region.parentElement?.lastElementChild).toBe(region);
    }
    expect(format.mock.calls).toEqual([['two'], ['three'], ['two'], ['one']]);
  });

  it('does not deliver duplicate announcements through an ancestor provider', async () => {
    const announce = jest.fn();
    const { getByRole } = render(
      <AnnounceProvider value={{ announce }}>
        <Example />
      </AnnounceProvider>,
    );
    userEvent.click(getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(getByRole('status').textContent).toBe(announcement('two')));
    expect(announce).not.toHaveBeenCalled();
  });

  it('clears the previous message when the formatter returns an empty string', async () => {
    const format = jest.fn(value => (value === 'two' ? announcement(value) : ''));
    const { getByRole } = render(<Example announcement={format} />);
    userEvent.click(getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(getByRole('status').textContent).toBe(announcement('two')));
    userEvent.click(getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(format).toHaveBeenLastCalledWith('three'));
    expect(getByRole('status')).toBeEmptyDOMElement();
  });

  it('clears a removed announcement and does not replay it when re-enabled', async () => {
    const { getByRole, rerender } = render(<Example />);
    userEvent.click(getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(getByRole('status').textContent).toBe(announcement('two')));
    rerender(<Example announcement={undefined} />);
    expect(getByRole('status')).toBeEmptyDOMElement();
    rerender(<Example />);
    expect(getByRole('status')).toBeEmptyDOMElement();
    userEvent.click(getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(getByRole('status').textContent).toBe(announcement('three')));
  });

  it('replaces identical messages for different steps without remounting the region', async () => {
    const format = jest.fn(() => 'Step changed');
    const { getByRole } = render(<Example announcement={format} />);
    const region = getByRole('status');
    userEvent.click(getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(region.textContent).toBe('Step changed'));
    const firstMessage = region.firstChild;
    userEvent.click(getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(format).toHaveBeenLastCalledWith('three'));
    expect(region.textContent).toBe('Step changed');
    expect(region.firstChild).not.toBe(firstMessage);
    expect(getByRole('status')).toBe(region);
  });

  it('does not announce rejected controlled changes or unchanged values', async () => {
    const format = jest.fn(announcement);
    const onValueChange = jest.fn();
    const { getByRole, rerender } = render(<Example value="one" announcement={format} onValueChange={onValueChange} />);
    userEvent.click(getByRole('button', { name: 'Next' }));
    expect(onValueChange).toHaveBeenCalled();
    expect(format).not.toHaveBeenCalled();
    expect(getByRole('status')).toBeEmptyDOMElement();

    rerender(<Example value="two" announcement={format} onValueChange={onValueChange} />);
    await waitFor(() => expect(getByRole('status').textContent).toBe(announcement('two')));
    rerender(<Example value="two" announcement={format} onValueChange={onValueChange} />);
    expect(format).toHaveBeenCalledTimes(1);
  });
});
