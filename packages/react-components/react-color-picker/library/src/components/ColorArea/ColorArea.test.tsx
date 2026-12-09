import * as React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider_unstable as FluentProviderContext } from '@fluentui/react-shared-contexts';
import { isConformant } from '../../testing/isConformant';
import { ColorArea } from './ColorArea';

describe('ColorArea', () => {
  isConformant({
    Component: ColorArea,
    displayName: 'ColorArea',
  });

  it('renders a default state', () => {
    const result = render(<ColorArea color={{ h: 324, s: 1, v: 0.5, a: 1 }} />);
    expect(result.container).toMatchInlineSnapshot(`
      <div>
        <div
          class="fui-ColorArea"
          style="--fui-AreaX--progress: 100%; --fui-AreaY--progress: 50%; --fui-Area__thumb--color: hsla(324, 100%, 25%, 1); --fui-Area--main-color: hsl(324, 100%, 50%);"
        >
          <div
            class="fui-ColorArea__thumb"
          >
            <input
              class="fui-ColorArea__inputX"
              id="sliderX-_r_e_"
              type="range"
              value="100"
            />
            <input
              aria-orientation="vertical"
              class="fui-ColorArea__inputY"
              id="sliderY-_r_f_"
              tabindex="-1"
              type="range"
              value="50"
            />
          </div>
        </div>
      </div>
    `);
  });

  describe('drag lifecycle', () => {
    const onChange = jest.fn();

    beforeEach(() => {
      onChange.mockClear();
      jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 100,
        bottom: 100,
        width: 100,
        height: 100,
        toJSON: () => ({}),
      } as DOMRect);
    });
    afterEach(() => {
      jest.restoreAllMocks();
    });

    const movePointer = (buttons: number) => {
      act(() => {
        document.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, buttons, clientX: 10, clientY: 10 }));
      });
    };

    // jsdom lacks PointerEvent, so dispatch a MouseEvent to keep `button`/`clientX`/`clientY` intact.
    const pressPointer = (element: Element, init: MouseEventInit = {}) => {
      const EventConstructor = element.ownerDocument.defaultView!.MouseEvent;
      const event = new EventConstructor('pointerdown', { bubbles: true, cancelable: true, button: 0, ...init });
      act(() => {
        element.dispatchEvent(event);
      });
      return event;
    };

    const dispatchOnDocument = (type: string) => {
      act(() => {
        document.dispatchEvent(new MouseEvent(type, { bubbles: true }));
      });
    };

    const renderArea = () => {
      const result = render(<ColorArea color={{ h: 324, s: 1, v: 0.5, a: 1 }} onChange={onChange} />);
      return { ...result, root: result.container.querySelector('.fui-ColorArea')! };
    };

    it('drags while a button is held', () => {
      const { root } = renderArea();
      pressPointer(root);
      expect(onChange).toHaveBeenCalledTimes(1);
      movePointer(1);
      expect(onChange).toHaveBeenCalledTimes(2);
    });

    it('stops after pointerup', () => {
      const { root } = renderArea();
      pressPointer(root);
      dispatchOnDocument('pointerup');
      onChange.mockClear();
      movePointer(1);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('stops after pointercancel', () => {
      const { root } = renderArea();
      pressPointer(root);
      dispatchOnDocument('pointercancel');
      onChange.mockClear();
      movePointer(1);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('stops when a move arrives with no buttons pressed', () => {
      const { root } = renderArea();
      pressPointer(root);
      onChange.mockClear();
      movePointer(0);
      expect(onChange).not.toHaveBeenCalled();
      movePointer(1);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('removes document listeners on unmount mid-drag', () => {
      const removeSpy = jest.spyOn(document, 'removeEventListener');
      const { root, unmount } = renderArea();
      pressPointer(root);
      unmount();
      expect(removeSpy).toHaveBeenCalledWith('pointermove', expect.any(Function));
      removeSpy.mockRestore();
    });

    it.each([
      ['middle', 1],
      ['right', 2],
    ])('ignores a %s button press', (_, button) => {
      const { root } = renderArea();
      const pointerDown = pressPointer(root, { button });
      expect(pointerDown.defaultPrevented).toBe(false);
      movePointer(1);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('does not report NaN coordinates when the area has no size', () => {
      jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: 0,
        height: 0,
        toJSON: () => ({}),
      } as DOMRect);
      const { root } = renderArea();
      pressPointer(root);
      movePointer(1);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('mirrors pointer coordinates in RTL', () => {
      const { container } = render(
        <FluentProviderContext value={{ dir: 'rtl', targetDocument: document }}>
          <ColorArea color={{ h: 324, s: 1, v: 0.5, a: 1 }} onChange={onChange} />
        </FluentProviderContext>,
      );
      pressPointer(container.querySelector('.fui-ColorArea')!, { clientX: 30, clientY: 50 });
      expect(onChange.mock.lastCall[1].color).toEqual({ h: 324, s: 0.7, v: 0.5, a: 1 });
    });

    it('listens on the owner document of the area, e.g. inside an iframe', () => {
      const iframe = document.createElement('iframe');
      document.body.appendChild(iframe);
      const iframeDocument = iframe.contentDocument!;
      const iframeWindow = iframeDocument.defaultView!;
      const container = iframeDocument.body.appendChild(iframeDocument.createElement('div'));

      const { unmount } = render(<ColorArea color={{ h: 324, s: 1, v: 0.5, a: 1 }} onChange={onChange} />, {
        container,
      });
      const root = container.querySelector('.fui-ColorArea') as HTMLElement;
      jest.spyOn(root, 'getBoundingClientRect').mockReturnValue({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 100,
        bottom: 100,
        width: 100,
        height: 100,
        toJSON: () => ({}),
      } as DOMRect);

      pressPointer(root);
      onChange.mockClear();
      act(() => {
        iframeDocument.dispatchEvent(
          new iframeWindow.MouseEvent('pointermove', { bubbles: true, buttons: 1, clientX: 10, clientY: 10 }),
        );
      });
      expect(onChange).toHaveBeenCalledTimes(1);

      unmount();
      iframe.remove();
    });
  });

  describe('keyboard', () => {
    const renderArea = (dir: 'ltr' | 'rtl' = 'ltr') => {
      const onChange = jest.fn();
      render(
        <FluentProviderContext value={{ dir, targetDocument: document }}>
          <ColorArea
            defaultColor={{ h: 324, s: 0.5, v: 0.5, a: 1 }}
            onChange={onChange}
            inputX={{ 'aria-label': 'Saturation' }}
            inputY={{ 'aria-label': 'Value' }}
          />
        </FluentProviderContext>,
      );
      return {
        onChange,
        inputX: screen.getByRole('slider', { name: 'Saturation' }),
        inputY: screen.getByRole('slider', { name: 'Value' }),
      };
    };

    it.each([
      ['ltr', 'ArrowRight', 0.51],
      ['ltr', 'ArrowLeft', 0.49],
      ['rtl', 'ArrowRight', 0.49],
      ['rtl', 'ArrowLeft', 0.51],
    ] as const)('in %s, %s sets saturation to %d', (dir, key, saturation) => {
      const { onChange, inputX } = renderArea(dir);
      inputX.focus();
      fireEvent.keyDown(inputX, { key });
      expect(onChange.mock.lastCall[1].color.s).toBeCloseTo(saturation);
      expect((inputX as HTMLInputElement).value).toBe(String(Math.round(saturation * 100)));
    });

    it('moves focus to the input of the active axis', () => {
      const { inputX, inputY } = renderArea();
      inputX.focus();

      fireEvent.keyDown(inputX, { key: 'ArrowUp' });
      expect(document.activeElement).toBe(inputY);
      expect(inputY.getAttribute('tabindex')).toBe('0');
      expect(inputX.getAttribute('tabindex')).toBe('-1');

      fireEvent.keyDown(inputY, { key: 'ArrowRight' });
      expect(document.activeElement).toBe(inputX);
      expect(inputX.getAttribute('tabindex')).toBe('0');
      expect(inputY.getAttribute('tabindex')).toBe('-1');
    });
  });
});
