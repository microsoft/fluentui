import * as React from 'react';
import { useMergedRefs } from './useMergedRefs';
import { renderHook } from '@testing-library/react-hooks';
import { render } from '@testing-library/react';

describe('useMergedRefs', () => {
  it('always returns the same ref (refs should be immutable)', () => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    const refFunc = () => {};
    const { result, rerender } = renderHook(() => useMergedRefs(refFunc));
    const firstRefValue = result.current;

    rerender();
    expect(firstRefValue).toBe(result.current);
  });

  it('always mutates the ref when 1 or more merged refs mutate', () => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    const { result, rerender } = renderHook(() => useMergedRefs<boolean>(() => {}));
    const firstRefValue = result.current;

    rerender();

    expect(result.current).not.toBe(firstRefValue);
  });

  it('updates all provided refs', () => {
    const refObject: React.RefObject<boolean | null> = React.createRef<boolean>();
    let refValue: boolean | null = null;

    const { result } = renderHook(() =>
      useMergedRefs<boolean>(refObject, val => {
        refValue = val;
      }),
    );
    result.current(true);

    expect(refObject.current).toBe(true);
    expect(refValue).toBe(true);
  });

  it('updates the current property', () => {
    const { result } = renderHook(() => useMergedRefs(React.useRef<string>(''), React.useRef<string>('')));
    result.current('123');

    expect(result.current.current).toEqual('123');
  });

  it('reuses the same ref callback if refs remain stable', () => {
    const refObject: React.RefObject<boolean | null> = React.createRef<boolean>();
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    const refValueFunc = (val: boolean | null) => {};
    const { result, rerender } = renderHook(() => useMergedRefs<boolean>(refObject, refValueFunc));
    const firstRefCallback = result.current;

    rerender();

    expect(result.current).toEqual(firstRefCallback);
  });

  it('handles changing ref callbacks', () => {
    const refObject: React.RefObject<boolean | null> = React.createRef<boolean>();
    let firstRefValue: boolean | null = null;
    let refValueFunc = (val: boolean | null) => {
      firstRefValue = val;
    };
    const { result, rerender } = renderHook(() => useMergedRefs<boolean>(refObject, refValueFunc));
    result.current(true);

    let secondRefValue: boolean | null = null;
    refValueFunc = (val: boolean | null) => {
      secondRefValue = val;
    };
    rerender();
    result.current(true);

    expect(firstRefValue).toBe(true);
    expect(secondRefValue).toBe(true);
  });

  it('runs callback cleanups on null without returning a cleanup to older React versions', () => {
    const cleanup = jest.fn();
    const callbackRef = jest.fn(() => cleanup);
    const objectRef = React.createRef<boolean>();
    const legacyRef = jest.fn();
    const secondCleanup = jest.fn();
    const secondCallbackRef = jest.fn(() => secondCleanup);
    const { result } = renderHook(() =>
      useMergedRefs(callbackRef, objectRef, legacyRef, null, undefined, secondCallbackRef),
    );

    expect(result.current(true)).toBeUndefined();
    expect(result.current.current).toBe(true);
    expect(objectRef.current).toBe(true);

    result.current(null);

    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(callbackRef).toHaveBeenCalledTimes(1);
    expect(secondCleanup).toHaveBeenCalledTimes(1);
    expect(secondCallbackRef).toHaveBeenCalledTimes(1);
    expect(legacyRef.mock.calls).toEqual([[true], [null]]);
    expect(objectRef.current).toBeNull();
    expect(result.current.current).toBeNull();

    result.current(false);
    result.current(null);

    expect(cleanup).toHaveBeenCalledTimes(2);
    expect(callbackRef.mock.calls).toEqual([[true], [false]]);
    expect(secondCleanup).toHaveBeenCalledTimes(2);
    expect(secondCallbackRef.mock.calls).toEqual([[true], [false]]);
  });

  describe.each([false, true])('with StrictMode=%s', strictMode => {
    it('cleans up mixed refs on unmount', () => {
      const cleanup = jest.fn();
      const callbackRef = jest.fn(() => cleanup);
      const legacyRef = jest.fn();
      const objectRef = React.createRef<HTMLDivElement>();
      const TestComponent = () => <div ref={useMergedRefs(callbackRef, legacyRef, objectRef)} />;
      const { unmount } = render(<TestComponent />, { wrapper: strictMode ? React.StrictMode : undefined });
      const node = objectRef.current;
      const attachments = strictMode && parseInt(React.version, 10) >= 19 ? 2 : 1;

      expect(node).toBeInstanceOf(HTMLElement);
      expect(callbackRef.mock.calls).toEqual(Array.from({ length: attachments }, () => [node]));
      expect(cleanup).toHaveBeenCalledTimes(attachments - 1);
      expect(legacyRef.mock.calls).toEqual(attachments === 2 ? [[node], [null], [node]] : [[node]]);

      unmount();

      expect(callbackRef).toHaveBeenCalledTimes(attachments);
      expect(cleanup).toHaveBeenCalledTimes(attachments);
      expect(legacyRef).toHaveBeenLastCalledWith(null);
      expect(objectRef.current).toBeNull();
    });

    it('cleans up the previous callback when a ref is replaced', () => {
      const firstCleanup = jest.fn();
      const secondCleanup = jest.fn();
      const firstRef = jest.fn(() => firstCleanup);
      const secondRef = jest.fn(() => secondCleanup);
      const objectRef = React.createRef<HTMLDivElement>();
      const legacyRef = jest.fn();
      const TestComponent = ({ callbackRef }: { callbackRef: React.Ref<HTMLDivElement> }) => (
        <div ref={useMergedRefs(callbackRef, legacyRef, objectRef)} />
      );
      const { rerender, unmount } = render(<TestComponent callbackRef={firstRef} />, {
        wrapper: strictMode ? React.StrictMode : undefined,
      });
      const node = objectRef.current;
      firstRef.mockClear();
      firstCleanup.mockClear();
      legacyRef.mockClear();

      rerender(<TestComponent callbackRef={secondRef} />);

      expect(firstCleanup).toHaveBeenCalledTimes(1);
      expect(firstRef).not.toHaveBeenCalled();
      expect(secondRef).toHaveBeenCalledTimes(1);
      expect(secondRef).toHaveBeenCalledWith(node);
      expect(secondCleanup).not.toHaveBeenCalled();
      expect(legacyRef.mock.calls).toEqual([[null], [node]]);
      expect(objectRef.current).toBe(node);

      unmount();

      expect(secondCleanup).toHaveBeenCalledTimes(1);
      expect(secondRef).toHaveBeenCalledTimes(1);
      expect(legacyRef).toHaveBeenLastCalledWith(null);
      expect(objectRef.current).toBeNull();
    });
  });

  describe('type tests', () => {
    it('should be assignable to distributive types', () => {
      const {
        result: { current: mergedRef },
      } = renderHook(() => useMergedRefs<1 | 2>());

      const refO: React.RefObject<1 | null> | React.RefObject<2 | null> = mergedRef;
      const refF: React.RefCallback<1> | React.RefCallback<2> = mergedRef;
      refF;
      refO;
    });
    `  `;
    it('should accept null as a value', () => {
      const {
        result: { current: mergedRef },
      } = renderHook(() => useMergedRefs<1 | 2>());
      mergedRef(null);
    });
  });
});
