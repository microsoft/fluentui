'use client';

import * as React from 'react';

/**
 * A Ref function which can be treated like a ref object in that it has an attached
 * current property, which will be updated as the ref is evaluated.
 */
export type RefObjectFunction<T> = React.RefObject<T | null> & ((value: T | null) => void);

/**
 * React hook to merge multiple React refs (either MutableRefObjects or ref callbacks) into a single ref callback that
 * updates all provided refs. Callback-ref cleanups run on detach instead of calling those refs with null.
 * @param refs - Refs to collectively update with one ref value.
 * @returns A function with an attached "current" prop, so that it can be treated like a RefObject.
 */
// LegacyRef is actually not supported, but in React v18 types this is leaking directly from forwardRef component declaration
export function useMergedRefs<T>(...refs: (React.Ref<T> | undefined)[]): RefObjectFunction<T> {
  const mergedCallback = React.useMemo(() => {
    let cleanups: (void | (() => void))[] = [];

    // Keep returning void so React 17/18 can detach refs without warning about a cleanup return value.
    // React 19 also calls this callback with null when it returns void.
    const callback = (value: T | null) => {
      const previousCleanups = cleanups;
      cleanups = [];
      // eslint-disable-next-line react-hooks/immutability
      mergedCallback.current = value;

      refs.forEach((ref, index) => {
        if (typeof ref === 'string' && process.env.NODE_ENV !== 'production') {
          // eslint-disable-next-line no-console
          console.error(/** #__DE-INDENT__ */ `
            @fluentui/react-utilities [useMergedRefs]:
            This hook does not support the usage of string refs. Please use React.useRef instead.

            For more info on 'React.useRef', see https://react.dev/reference/react/useRef.
            For more info on string refs, see https://react.dev/blog/2024/04/25/react-19-upgrade-guide#removed-string-refs.
          `);
        }
        if (typeof ref === 'function') {
          const cleanup = previousCleanups[index];
          if (value === null && typeof cleanup === 'function') {
            cleanup();
          } else {
            const nextCleanup = ref(value);
            if (value !== null) {
              cleanups[index] = nextCleanup;
            }
          }
        } else if (ref) {
          ref.current = value;
        }
      });
    };

    return callback;
    // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo -- already exhaustive
  }, [...refs]) as RefObjectFunction<T>;

  return mergedCallback;
}
