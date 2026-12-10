import * as React from 'react';
import { act, render } from '@testing-library/react';
import { useCarousel_unstable } from './Carousel';
import { CAROUSEL_ACTIVE_ITEM, CAROUSEL_ITEM } from './constants';

describe('useCarousel_unstable', () => {
  it('initializes the item store when the root is attached after the first render', () => {
    const onFinish = jest.fn();
    let carousel: ReturnType<typeof useCarousel_unstable>['carousel'] | undefined;

    const Example = ({ attached }: { attached: boolean }) => {
      const result = useCarousel_unstable({ defaultValue: 'second', onFinish });
      carousel = result.carousel;

      if (!attached) {
        return null;
      }

      return (
        <div ref={result.carouselRef}>
          {['first', 'second'].map(value => (
            <div
              key={value}
              {...{ [CAROUSEL_ITEM]: value, [CAROUSEL_ACTIVE_ITEM]: String(result.carousel.value === value) }}
            />
          ))}
        </div>
      );
    };

    const { rerender } = render(<Example attached={false} />);
    expect(carousel?.store.getSnapshot()).toEqual([]);

    rerender(<Example attached />);
    expect(carousel?.store.getSnapshot()).toEqual(['first', 'second']);

    act(() => {
      carousel?.selectPageByDirection({} as React.MouseEvent<HTMLButtonElement>, 'next');
    });
    expect(onFinish).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ value: 'second' }));

    act(() => {
      carousel?.selectPageByDirection({} as React.MouseEvent<HTMLButtonElement>, 'prev');
    });
    expect(carousel?.value).toBe('first');
  });

  it('stops navigating a detached root, and navigates only the slides of a newly attached one', () => {
    const onFinish = jest.fn();
    const onValueChange = jest.fn();
    let carousel: ReturnType<typeof useCarousel_unstable>['carousel'] | undefined;

    const Example = ({ cards }: { cards: string[] | null }) => {
      const result = useCarousel_unstable({ defaultValue: 'a', onFinish, onValueChange });
      carousel = result.carousel;

      if (!cards) {
        return null;
      }

      return (
        <div ref={result.carouselRef}>
          {cards.map(value => (
            <div
              key={value}
              {...{ [CAROUSEL_ITEM]: value, [CAROUSEL_ACTIVE_ITEM]: String(result.carousel.value === value) }}
            />
          ))}
        </div>
      );
    };

    const { rerender } = render(<Example cards={['a', 'b']} />);
    act(() => {
      carousel?.selectPageByDirection({} as React.MouseEvent<HTMLButtonElement>, 'next');
    });
    expect(carousel?.value).toBe('b');

    rerender(<Example cards={null} />);
    act(() => {
      carousel?.selectPageByDirection({} as React.MouseEvent<HTMLButtonElement>, 'prev');
      carousel?.selectPageByDirection({} as React.MouseEvent<HTMLButtonElement>, 'next');
    });
    expect(carousel?.value).toBe('b');
    expect(onFinish).not.toHaveBeenCalled();

    onValueChange.mockClear();
    act(() => {
      carousel?.selectPageByValue({} as React.MouseEvent<HTMLButtonElement>, 'a');
    });
    expect(carousel?.value).toBe('b');
    expect(onValueChange).not.toHaveBeenCalled();

    rerender(<Example cards={['x', 'b', 'y']} />);
    act(() => {
      carousel?.selectPageByDirection({} as React.MouseEvent<HTMLButtonElement>, 'next');
    });
    expect(carousel?.value).toBe('y');

    act(() => {
      carousel?.selectPageByDirection({} as React.MouseEvent<HTMLButtonElement>, 'next');
    });
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ value: 'y' }));

    act(() => {
      carousel?.selectPageByDirection({} as React.MouseEvent<HTMLButtonElement>, 'prev');
    });
    act(() => {
      carousel?.selectPageByDirection({} as React.MouseEvent<HTMLButtonElement>, 'prev');
    });
    expect(carousel?.value).toBe('x');
  });
});
