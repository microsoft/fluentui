import { Provider_unstable } from '@fluentui/react-shared-contexts';
import { renderHook } from '@testing-library/react-hooks';
import * as React from 'react';

import { useIsReducedMotion } from './useIsReducedMotion';

function createMatchMediaMock(matches: boolean): Window['matchMedia'] {
  return () =>
    ({
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      matches,
    } as unknown as ReturnType<Window['matchMedia']>);
}

function createDocumentMock(matchMedia: Window['matchMedia'] | undefined): Document {
  return {
    defaultView: {
      matchMedia,
    } as Document['defaultView'],
  } as Document;
}

describe('useIsReducedMotion', () => {
  it('should return "false" if matchMedia is not supported', () => {
    const targetDocument = createDocumentMock(undefined);
    const { result } = renderHook(() => useIsReducedMotion(), {
      wrapper: ({ children }: { children?: React.ReactNode }) => (
        <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>{children}</Provider_unstable>
      ),
    });

    expect(result.current()).toBe(false);
  });

  it('should return a value if matchMedia is supported', () => {
    const matchMediaMock = createMatchMediaMock(true);
    const targetDocument = createDocumentMock(matchMediaMock);

    const { result } = renderHook(() => useIsReducedMotion(), {
      wrapper: ({ children }: { children?: React.ReactNode }) => (
        <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>{children}</Provider_unstable>
      ),
    });

    expect(result.current()).toBe(true);
  });

  it('should invoke onChange and update the value when the media query changes', () => {
    let listener: ((event: MediaQueryListEvent) => void) | undefined;
    const matchMediaMock: Window['matchMedia'] = () =>
      ({
        addEventListener: jest.fn((_type: string, cb: (event: MediaQueryListEvent) => void) => {
          listener = cb;
        }),
        removeEventListener: jest.fn(),
        matches: false,
      } as unknown as ReturnType<Window['matchMedia']>);
    const targetDocument = createDocumentMock(matchMediaMock);
    const onChange = jest.fn();

    const { result } = renderHook(() => useIsReducedMotion(onChange), {
      wrapper: ({ children }: { children?: React.ReactNode }) => (
        <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>{children}</Provider_unstable>
      ),
    });

    expect(result.current()).toBe(false);

    listener?.({ matches: true } as MediaQueryListEvent);
    expect(result.current()).toBe(true);
    expect(onChange).toHaveBeenCalledWith(true);

    listener?.({ matches: false } as MediaQueryListEvent);
    expect(result.current()).toBe(false);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('does not invoke onChange on initial mount when reduced motion is already active or on duplicate same-value events', () => {
    let listener: ((event: MediaQueryListEvent) => void) | undefined;
    const removeEventListener = jest.fn();
    const matchMediaMock: Window['matchMedia'] = () =>
      ({
        addEventListener: jest.fn((_type: string, cb: (event: MediaQueryListEvent) => void) => {
          listener = cb;
        }),
        removeEventListener,
        matches: true,
      } as unknown as ReturnType<Window['matchMedia']>);
    const targetDocument = createDocumentMock(matchMediaMock);
    const onChange = jest.fn();

    const { result, unmount } = renderHook(() => useIsReducedMotion(onChange), {
      wrapper: ({ children }: { children?: React.ReactNode }) => (
        <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>{children}</Provider_unstable>
      ),
    });

    expect(result.current()).toBe(true);
    expect(onChange).not.toHaveBeenCalled();

    // Duplicate same-value event does not fire onChange
    listener?.({ matches: true } as MediaQueryListEvent);
    expect(onChange).not.toHaveBeenCalled();

    unmount();
    expect(removeEventListener).toHaveBeenCalledWith('change', listener);
  });

  it('updates value and notifies the latest callback when targetDocument changes, including windows without matchMedia', () => {
    let currentDoc = createDocumentMock(createMatchMediaMock(true));
    const firstOnChange = jest.fn();
    const secondOnChange = jest.fn();
    let currentCallback = firstOnChange;

    const { result, rerender } = renderHook(() => useIsReducedMotion(currentCallback), {
      wrapper: ({ children }: { children?: React.ReactNode }) => (
        <Provider_unstable value={{ targetDocument: currentDoc, dir: 'ltr' }}>{children}</Provider_unstable>
      ),
    });

    expect(result.current()).toBe(true);
    expect(firstOnChange).not.toHaveBeenCalled();

    // Switch to a window without matchMedia and update callback -> resets to false and calls latest callback
    currentDoc = createDocumentMock(undefined);
    currentCallback = secondOnChange;
    rerender();

    expect(result.current()).toBe(false);
    expect(firstOnChange).not.toHaveBeenCalled();
    expect(secondOnChange).toHaveBeenCalledWith(false);

    // Switch to a document with reduced motion active -> updates to true and calls latest callback
    currentDoc = createDocumentMock(createMatchMediaMock(true));
    rerender();

    expect(result.current()).toBe(true);
    expect(secondOnChange).toHaveBeenCalledWith(true);
  });
});
