import { type CarouselStore } from './Carousel.types';

/**
 * Internal store shape: `setValues` is not part of the public `CarouselStore` type, so existing implementations of
 * that type stay assignable.
 */
export type InternalCarouselStore = CarouselStore & {
  /**
   * Replaces all values with a single notification, or does nothing when they are unchanged.
   */
  setValues: (values: string[]) => void;
};

export const createCarouselStore = (): InternalCarouselStore => {
  let values: string[] = [];
  let listeners: Array<() => void> = [];

  const carouselStore: InternalCarouselStore = {
    clear() {
      if (values.length === 0) {
        return;
      }

      values = [];
      emitChange();
    },
    setValues(nextValues: string[]) {
      if (nextValues.length === values.length && nextValues.every((value, i) => value === values[i])) {
        return;
      }

      values = [...nextValues];
      emitChange();
    },
    addValue(value: string) {
      values = [...values, value];

      emitChange();
    },
    insertValue(value: string, prev: string | null) {
      if (!prev) {
        values = [value, ...values];
      } else {
        const pos = values.indexOf(prev);
        values.splice(pos + 1, 0, value);
        // Required to be defined as a 'new' array for useSyncExternalStore
        values = [...values];
      }
      emitChange();
    },
    removeValue(value: string) {
      const pos = values.indexOf(value);
      values.splice(pos, 1);
      // Required to be defined as a 'new' array for useSyncExternalStore
      values = [...values];
      emitChange();
    },
    subscribe(listener: () => void) {
      listeners = [...listeners, listener];

      return () => {
        listeners = listeners.filter(l => l !== listener);
      };
    },
    getSnapshot() {
      return values;
    },
  };

  function emitChange() {
    for (const listener of listeners) {
      listener();
    }
  }

  return carouselStore;
};
