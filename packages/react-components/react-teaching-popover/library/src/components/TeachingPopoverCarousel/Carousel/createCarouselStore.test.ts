import { createCarouselStore } from './createCarouselStore';
import type { CarouselStore } from './Carousel.types';

describe('createCarouselStore', () => {
  describe('addValue', () => {
    it('adds a value', () => {
      const store = createCarouselStore();
      store.addValue('foo');

      expect(store.getSnapshot()).toEqual(['foo']);
    });
  });

  describe('insertValue', () => {
    it('inserts a value', () => {
      const store = createCarouselStore();

      store.addValue('foo');
      store.addValue('bar');
      store.insertValue('baz', 'foo');

      expect(store.getSnapshot()).toEqual(['foo', 'baz', 'bar']);
    });
  });

  describe('removeValue', () => {
    it('removes a value', () => {
      const store = createCarouselStore();

      store.addValue('foo');
      store.addValue('bar');
      store.addValue('baz');
      store.removeValue('bar');

      expect(store.getSnapshot()).toEqual(['foo', 'baz']);
    });
  });

  describe('clear', () => {
    it('clears all values', () => {
      const store = createCarouselStore();

      store.addValue('foo');
      store.addValue('bar');
      store.clear();

      expect(store.getSnapshot()).toEqual([]);
    });

    it('does not notify when already empty', () => {
      const store = createCarouselStore();
      const listener = jest.fn();

      store.subscribe(listener);
      store.clear();

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('setValues', () => {
    it('replaces all values with a single notification', () => {
      const store = createCarouselStore();
      const snapshots: string[][] = [];

      store.addValue('foo');
      store.subscribe(() => snapshots.push(store.getSnapshot()));
      store.setValues(['bar', 'baz']);

      expect(snapshots).toEqual([['bar', 'baz']]);
    });

    it('keeps the snapshot and does not notify when values are unchanged', () => {
      const store = createCarouselStore();
      const listener = jest.fn();

      store.setValues(['foo', 'bar']);
      const snapshot = store.getSnapshot();
      store.subscribe(listener);
      store.setValues(['foo', 'bar']);

      expect(store.getSnapshot()).toBe(snapshot);
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('subscribe', () => {
    it('subscribes to changes', () => {
      const store = createCarouselStore();
      const listener = jest.fn();

      store.subscribe(listener);
      store.addValue('foo');

      expect(listener).toHaveBeenCalled();
    });

    it('unsubscribes from changes', () => {
      const store = createCarouselStore();
      const listener = jest.fn();

      const unsubscribe = store.subscribe(listener);
      unsubscribe();
      store.addValue('foo');

      expect(listener).not.toHaveBeenCalled();
    });
  });

  it('keeps the public CarouselStore type satisfied by an object with only its original methods', () => {
    // Type-checked: adding a required member to the public type would break this existing implementation shape.
    const store: CarouselStore = {
      clear: () => undefined,
      addValue: () => undefined,
      insertValue: () => undefined,
      removeValue: () => undefined,
      subscribe: () => () => undefined,
      getSnapshot: () => [],
    };
    const publicStore: CarouselStore = createCarouselStore();

    expect(Object.keys(store).sort()).toEqual(
      ['addValue', 'clear', 'getSnapshot', 'insertValue', 'removeValue', 'subscribe'].sort(),
    );
    expect(typeof publicStore.getSnapshot).toBe('function');
  });
});
