import * as React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FluentProvider } from '@fluentui/react-provider';
import type { ColumnResizeState } from './types';
import { useKeyboardResizing } from './useKeyboardResizing';
import { useTableColumnResizeMouseHandler } from './useTableColumnResizeMouseHandler';

describe('column resizing', () => {
  const setColumnWidth = jest.fn();
  const columnResizeState = { getColumnWidth: () => 100, setColumnWidth } as unknown as ColumnResizeState;

  const Example = () => {
    const { getOnMouseDown } = useTableColumnResizeMouseHandler(columnResizeState);
    const { getKeyboardResizingProps, toggleInteractiveMode } = useKeyboardResizing(columnResizeState);

    return (
      <>
        <button onClick={() => toggleInteractiveMode('name')}>Resize</button>
        <div {...getKeyboardResizingProps('name', 100)} data-testid="handle" onMouseDown={getOnMouseDown('name')} />
      </>
    );
  };

  beforeEach(() => {
    jest.useFakeTimers();
    setColumnWidth.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    ['ltr', 130, 120, 80, 105],
    ['rtl', 70, 80, 120, 95],
  ] as const)(
    'follows the pointer and the arrow keys in %s',
    (dir, dragged, afterRight, afterLeft, afterShiftRight) => {
      const { getByRole, getByTestId } = render(
        <FluentProvider dir={dir}>
          <Example />
        </FluentProvider>,
      );
      const handle = getByTestId('handle');

      fireEvent.mouseDown(handle, { clientX: 200 });
      fireEvent.mouseMove(document, { clientX: 230 });
      act(() => {
        jest.runAllTimers();
      });
      fireEvent.mouseUp(document);
      expect(setColumnWidth).toHaveBeenLastCalledWith(expect.anything(), { columnId: 'name', width: dragged });

      userEvent.click(getByRole('button'));
      userEvent.keyboard('{arrowright}');
      expect(setColumnWidth).toHaveBeenLastCalledWith(expect.anything(), { columnId: 'name', width: afterRight });
      userEvent.keyboard('{arrowleft}');
      expect(setColumnWidth).toHaveBeenLastCalledWith(expect.anything(), { columnId: 'name', width: afterLeft });
      userEvent.keyboard('{shift}{arrowright}{/shift}');
      expect(setColumnWidth).toHaveBeenLastCalledWith(expect.anything(), { columnId: 'name', width: afterShiftRight });
    },
  );
});
