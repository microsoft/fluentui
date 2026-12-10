import * as React from 'react';
import { act, render } from '@testing-library/react';
import { useSyncExternalStore } from 'use-sync-external-store/shim';
import { useMergedRefs } from '@fluentui/react-utilities';
import { AnnounceProvider } from '@fluentui/react-shared-contexts';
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

  it('resyncs the item store when a mounted item changes its value in place', async () => {
    let carousel: ReturnType<typeof useCarousel_unstable>['carousel'] | undefined;
    let setItemValue: ((value: string) => void) | undefined;

    const Item = ({ initialValue }: { initialValue: string }) => {
      const [value, setValue] = React.useState(initialValue);
      setItemValue = setValue;
      return <div {...{ [CAROUSEL_ITEM]: value }} />;
    };

    const Example = () => {
      const result = useCarousel_unstable({ defaultValue: 'a' });
      carousel = result.carousel;

      return (
        <div ref={result.carouselRef}>
          <div {...{ [CAROUSEL_ITEM]: 'a', [CAROUSEL_ACTIVE_ITEM]: 'true' }} />
          <Item initialValue="b" />
        </div>
      );
    };

    render(<Example />);
    expect(carousel?.store.getSnapshot()).toEqual(['a', 'b']);

    await act(async () => {
      setItemValue?.('c');
    });
    expect(carousel?.store.getSnapshot()).toEqual(['a', 'c']);
  });

  it('publishes a single snapshot per observed mutation, never an intermediate empty one', async () => {
    let carousel: ReturnType<typeof useCarousel_unstable>['carousel'] | undefined;
    let setCards: React.Dispatch<React.SetStateAction<string[]>> | undefined;

    const Cards = () => {
      const [cards, setState] = React.useState(['a', 'b']);
      setCards = setState;
      // Index keys keep a renamed card mounted, so its value changes in place.
      return (
        <>
          {cards.map((value, i) => (
            <div key={i} {...{ [CAROUSEL_ITEM]: value, [CAROUSEL_ACTIVE_ITEM]: String(value === 'a') }} />
          ))}
        </>
      );
    };

    const Example = () => {
      const result = useCarousel_unstable({ defaultValue: 'a' });
      carousel = result.carousel;

      return (
        <div ref={result.carouselRef}>
          <Cards />
        </div>
      );
    };

    render(<Example />);
    const snapshots: string[][] = [];
    carousel?.store.subscribe(() => snapshots.push(carousel!.store.getSnapshot()));

    await act(async () => {
      setCards?.(cards => [...cards, 'c']);
    });
    expect(snapshots).toEqual([['a', 'b', 'c']]);

    await act(async () => {
      setCards?.(cards => cards.map(value => (value === 'b' ? 'x' : value)));
    });
    expect(snapshots).toEqual([
      ['a', 'b', 'c'],
      ['a', 'x', 'c'],
    ]);
  });

  it('settles when the owner of an inline callback ref subscribes to the item store', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let renders = 0;
    let values: string[] = [];

    const Example = ({ attached, label }: { attached: boolean; label: string }) => {
      renders++;
      const result = useCarousel_unstable({ defaultValue: 'a' });
      const { store } = result.carousel;
      values = useSyncExternalStore(store.subscribe, store.getSnapshot);
      // An inline callback ref changes the merged ref on every render, so React detaches and re-attaches the root.
      const ref = useMergedRefs(result.carouselRef, () => undefined);

      if (!attached) {
        return null;
      }

      return (
        <div ref={ref} aria-label={label}>
          {['a', 'b'].map(value => (
            <div
              key={value}
              {...{ [CAROUSEL_ITEM]: value, [CAROUSEL_ACTIVE_ITEM]: String(result.carousel.value === value) }}
            />
          ))}
        </div>
      );
    };

    const { rerender } = render(<Example attached label="first" />);
    await act(async () => undefined);
    expect(values).toEqual(['a', 'b']);
    expect(renders).toBeLessThanOrEqual(3);

    const snapshot = values;
    const rendersBefore = renders;
    rerender(<Example attached label="second" />);
    await act(async () => undefined);
    expect(renders - rendersBefore).toBe(1);
    expect(values).toBe(snapshot);

    rerender(<Example attached={false} label="second" />);
    await act(async () => undefined);
    expect(values).toEqual([]);

    rerender(<Example attached label="third" />);
    await act(async () => undefined);
    expect(values).toEqual(['a', 'b']);

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('clears the item store when a child detaches the root from its own state', async () => {
    let values: string[] = [];
    let setShown: React.Dispatch<React.SetStateAction<boolean>> | undefined;

    const Root = ({ carouselRef }: { carouselRef: React.Ref<HTMLDivElement> }) => {
      const [shown, setState] = React.useState(true);
      setShown = setState;

      return shown ? (
        <div ref={carouselRef}>
          <div {...{ [CAROUSEL_ITEM]: 'a', [CAROUSEL_ACTIVE_ITEM]: 'true' }} />
          <div {...{ [CAROUSEL_ITEM]: 'b' }} />
        </div>
      ) : null;
    };

    const Example = () => {
      const result = useCarousel_unstable({ defaultValue: 'a' });
      const { store } = result.carousel;
      values = useSyncExternalStore(store.subscribe, store.getSnapshot);
      const ref = useMergedRefs(result.carouselRef, () => undefined);

      return <Root carouselRef={ref} />;
    };

    render(<Example />);
    expect(values).toEqual(['a', 'b']);

    await act(async () => {
      setShown?.(false);
    });
    expect(values).toEqual([]);

    await act(async () => {
      setShown?.(true);
    });
    expect(values).toEqual(['a', 'b']);
  });

  it.each([
    ['without StrictMode', React.Fragment],
    ['under StrictMode', React.StrictMode],
  ])('clears the retained item store and notifies subscribers when the carousel unmounts %s', async (_, Wrapper) => {
    let store: ReturnType<typeof useCarousel_unstable>['carousel']['store'] | undefined;

    const Example = () => {
      const result = useCarousel_unstable({ defaultValue: 'a' });
      store = result.carousel.store;
      // An inline callback ref detaches and re-attaches the root in a single commit.
      const ref = useMergedRefs(result.carouselRef, () => undefined);

      return (
        <div ref={ref}>
          <div {...{ [CAROUSEL_ITEM]: 'a', [CAROUSEL_ACTIVE_ITEM]: 'true' }} />
          <div {...{ [CAROUSEL_ITEM]: 'b' }} />
        </div>
      );
    };

    const { unmount } = render(
      <Wrapper>
        <Example />
      </Wrapper>,
    );
    await act(async () => undefined);
    expect(store?.getSnapshot()).toEqual(['a', 'b']);

    const listener = jest.fn();
    store?.subscribe(listener);

    unmount();
    await act(async () => undefined);

    expect(store?.getSnapshot()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('announces a pending page once a child mounts the populated root from its own state', async () => {
    const announce = jest.fn();
    let ownerRenders = 0;
    let setShown: React.Dispatch<React.SetStateAction<boolean>> | undefined;

    const Root = ({ carouselRef, value }: { carouselRef: React.Ref<HTMLDivElement>; value: string | null }) => {
      const [shown, setState] = React.useState(false);
      setShown = setState;

      return shown ? (
        <div ref={carouselRef}>
          {['one', 'two'].map(item => (
            <div key={item} {...{ [CAROUSEL_ITEM]: item, [CAROUSEL_ACTIVE_ITEM]: String(value === item) }} />
          ))}
        </div>
      ) : null;
    };

    const Example = ({ value }: { value: string }) => {
      ownerRenders++;
      const result = useCarousel_unstable({ value, announcement: page => `Custom ${page}` });

      return <Root carouselRef={result.carouselRef} value={result.carousel.value} />;
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AnnounceProvider value={{ announce }}>{children}</AnnounceProvider>
    );
    const { rerender } = render(<Example value="one" />, { wrapper });
    rerender(<Example value="two" />);
    await act(async () => undefined);
    expect(announce).not.toHaveBeenCalled();

    const ownerRendersBefore = ownerRenders;
    await act(async () => {
      setShown?.(true);
    });
    expect(ownerRenders).toBe(ownerRendersBefore);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Custom two', { polite: true });
  });
});
