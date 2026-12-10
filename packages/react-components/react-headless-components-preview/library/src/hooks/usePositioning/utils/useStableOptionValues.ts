'use client';

import * as React from 'react';

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;

const isShallowEqualValue = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) {
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => Object.is(item, b[index]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every(key => Object.prototype.hasOwnProperty.call(b, key) && Object.is(a[key], b[key]))
    );
  }
  return false;
};

/**
 * Keeps each previous option value when its plain-object entries or array items are shallowly equal.
 * Functions and non-plain objects, including elements, are compared by identity.
 */
export const useStableOptionValues = <T extends readonly unknown[]>(values: T): T => {
  const ref = React.useRef(values);
  /* eslint-disable react-hooks/refs -- stable values are derived during render, like a memo keyed on equality */
  const previous = ref.current;
  const next = values.map((value, index) =>
    isShallowEqualValue(previous[index], value) ? previous[index] : value,
  ) as unknown as T;
  ref.current = next;
  /* eslint-enable react-hooks/refs */
  return next;
};
