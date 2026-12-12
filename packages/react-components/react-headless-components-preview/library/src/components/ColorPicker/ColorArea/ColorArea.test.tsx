import * as React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from '../../Provider';
import { isConformant } from '../../../testing/isConformant';
import { ColorArea } from './ColorArea';

describe('ColorArea', () => {
  isConformant({
    Component: ColorArea,
    displayName: 'ColorArea',
    requiredProps: {
      inputX: { 'aria-label': 'Saturation' },
      inputY: { 'aria-label': 'Value' },
    },
    disabledTests: ['has-top-level-file-extra'],
  });

  it('renders two native range inputs with the current color', () => {
    render(
      <ColorArea
        color={{ h: 20, s: 0.4, v: 0.8 }}
        inputX={{ 'aria-label': 'Saturation' }}
        inputY={{ 'aria-label': 'Value' }}
      />,
    );

    expect(screen.getByRole('slider', { name: 'Saturation' })).toHaveValue('40');
    expect(screen.getByRole('slider', { name: 'Value' })).toHaveValue('80');
    expect(screen.getByRole('slider', { name: 'Value' })).toHaveAttribute('aria-orientation', 'vertical');
  });

  it('ignores non-primary pointer buttons', () => {
    const onChange = jest.fn();
    const { container } = render(
      <ColorArea
        color={{ h: 20, s: 0.4, v: 0.8 }}
        onChange={onChange}
        inputX={{ 'aria-label': 'Saturation' }}
        inputY={{ 'aria-label': 'Value' }}
      />,
    );
    // jsdom lacks PointerEvent, so a MouseEvent keeps the `button` value.
    const event = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 2 });
    act(() => {
      container.firstElementChild!.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('mirrors horizontal arrow keys in RTL and keeps focus on the active axis input', () => {
    const onChange = jest.fn();
    render(
      <Provider dir="rtl">
        <ColorArea
          defaultColor={{ h: 20, s: 0.4, v: 0.8 }}
          onChange={onChange}
          inputX={{ 'aria-label': 'Saturation' }}
          inputY={{ 'aria-label': 'Value' }}
        />
      </Provider>,
    );
    const inputX = screen.getByRole('slider', { name: 'Saturation' });
    const inputY = screen.getByRole('slider', { name: 'Value' });

    inputX.focus();
    fireEvent.keyDown(inputX, { key: 'ArrowLeft' });
    expect(inputX).toHaveValue('41');

    fireEvent.keyDown(inputX, { key: 'ArrowDown' });
    expect(inputY).toHaveFocus();
    expect(inputY).toHaveValue('79');
    expect(inputY).toHaveAttribute('tabindex', '0');
    expect(inputX).toHaveAttribute('tabindex', '-1');

    fireEvent.keyDown(inputY, { key: 'ArrowRight' });
    expect(inputX).toHaveFocus();
    expect(inputX).toHaveValue('40');
  });
});
