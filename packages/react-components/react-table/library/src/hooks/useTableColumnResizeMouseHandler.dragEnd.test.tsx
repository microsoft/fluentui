import * as React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { useTableColumnResizeMouseHandler } from './useTableColumnResizeMouseHandler';
import type { ColumnResizeState } from './types';

const ResizingExample = ({ resizeState }: { resizeState: ColumnResizeState }) => {
  const { getOnMouseDown, dragging } = useTableColumnResizeMouseHandler(resizeState);
  return (
    <div
      data-testid="handle"
      data-dragging={dragging}
      onMouseDown={getOnMouseDown('name')}
      onTouchStart={getOnMouseDown('name')}
    />
  );
};

const renderExample = () => {
  const resizeState: ColumnResizeState = {
    getColumnWidth: jest.fn(() => 200),
    setColumnWidth: jest.fn(),
    getColumnById: () => undefined,
    getColumns: () => [],
  };
  const result = render(<ResizingExample resizeState={resizeState} />);
  return { ...result, resizeState, handle: result.getByTestId('handle') };
};

const touchMove = (clientX: number) => {
  fireEvent.touchMove(document, { touches: [{ clientX }] });
  act(() => {
    jest.advanceTimersToNextFrame();
  });
};

describe('useTableColumnResizeMouseHandler', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('ends a touch drag when the touch is canceled', () => {
    const { handle, resizeState } = renderExample();

    fireEvent.touchStart(handle, { touches: [{ clientX: 100 }] });
    touchMove(125);
    fireEvent.touchCancel(document);

    expect(handle.getAttribute('data-dragging')).toBe('false');
    touchMove(150);
    expect(resizeState.setColumnWidth).toHaveBeenCalledTimes(1);
  });

  it('does not resize after it is unmounted during a touch drag', () => {
    const { handle, resizeState, unmount } = renderExample();

    fireEvent.touchStart(handle, { touches: [{ clientX: 100 }] });
    unmount();
    touchMove(150);

    expect(resizeState.setColumnWidth).not.toHaveBeenCalled();
  });

  it('does not resize after it is unmounted during a mouse drag', () => {
    const { handle, resizeState, unmount } = renderExample();

    fireEvent.mouseDown(handle, { clientX: 100 });
    unmount();
    fireEvent.mouseMove(document, { clientX: 150 });
    act(() => {
      jest.advanceTimersToNextFrame();
    });

    expect(resizeState.setColumnWidth).not.toHaveBeenCalled();
  });

  it('keeps resizing when it renders during a drag', () => {
    const { handle, resizeState, rerender } = renderExample();

    fireEvent.touchStart(handle, { touches: [{ clientX: 100 }] });
    touchMove(125);
    // A new object on each render, as useTableColumnSizing_unstable makes
    rerender(<ResizingExample resizeState={{ ...resizeState }} />);
    touchMove(150);

    expect(resizeState.setColumnWidth).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['the touch ends', () => fireEvent.touchEnd(document)],
    ['the touch is canceled', () => fireEvent.touchCancel(document)],
    ['it unmounts', (unmount: () => void) => unmount()],
  ])('leaves no touch listener on the document when %s', (_, end) => {
    const add = jest.spyOn(document, 'addEventListener');
    const remove = jest.spyOn(document, 'removeEventListener');
    const { handle, unmount } = renderExample();
    const isTouch = ([type]: unknown[]) => String(type).startsWith('touch');

    fireEvent.touchStart(handle, { touches: [{ clientX: 100 }] });
    const added = add.mock.calls.filter(isTouch);
    end(unmount);

    expect(added.length).toBeGreaterThan(0);
    added.forEach(([type, listener]) => expect(remove).toHaveBeenCalledWith(type, listener));
  });
});
