import { renderHook } from '@testing-library/react-hooks';
import { fireEvent } from '@testing-library/react';
import { useOnClickOutside } from './useOnClickOutside';
import { elementContains, setVirtualParent } from '../virtualParent/index';

describe('useOnClickOutside', () => {
  beforeEach(() => {
    jest.useRealTimers();
  });

  const supportedEvents = ['click', 'touchstart', 'contextmenu', 'fuiframefocus', 'mousedown'];

  it.each(supportedEvents)('should add %s listener', event => {
    // Arrange
    const element = { addEventListener: jest.fn(), removeEventListener: jest.fn() } as unknown as Document;

    // Act
    renderHook(() => useOnClickOutside({ element, callback: jest.fn(), refs: [] }));

    // Assert
    expect(element.addEventListener).toHaveBeenCalledTimes(supportedEvents.length);
    expect(element.addEventListener).toHaveBeenCalledWith(event, expect.anything(), true);
  });

  it.each(supportedEvents)('should cleanup %s listener', event => {
    // Arrange
    const element = { addEventListener: jest.fn(), removeEventListener: jest.fn() } as unknown as Document;

    // Act
    const { unmount } = renderHook(() => useOnClickOutside({ element, callback: jest.fn(), refs: [] }));
    unmount();

    // Assert
    expect(element.removeEventListener).toHaveBeenCalledTimes(supportedEvents.length);
    expect(element.removeEventListener).toHaveBeenCalledWith(event, expect.anything(), true);
  });

  it('should not add or remove event listeners when disabled', () => {
    // Arrange
    const element = { addEventListener: jest.fn(), removeEventListener: jest.fn() } as unknown as Document;

    // Act
    renderHook(() => useOnClickOutside({ disabled: true, element, callback: jest.fn(), refs: [] }));

    // Assert
    expect(element.addEventListener).toHaveBeenCalledTimes(0);
    expect(element.removeEventListener).toHaveBeenCalledTimes(0);
  });

  describe('a press inside that is released outside', () => {
    const createShadowRoot = (parent: HTMLElement) =>
      parent.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });

    afterEach(() => {
      document.body.innerHTML = '';
    });

    // the browser then sends the click to an element outside
    const pressAndReleaseOutside = (pressed: Element) => {
      fireEvent.mouseDown(pressed);
      fireEvent.click(document.body);
    };

    it('should not invoke callback when the refs are in a shadow root', () => {
      const root = createShadowRoot(document.body);
      const inside = root.appendChild(document.createElement('div'));
      const outside = root.appendChild(document.createElement('div'));
      const callback = jest.fn();
      renderHook(() => useOnClickOutside({ element: document, callback, refs: [{ current: inside }] }));

      pressAndReleaseOutside(inside.appendChild(document.createElement('p')));
      expect(callback).not.toHaveBeenCalled();

      pressAndReleaseOutside(outside);
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('should not invoke callback when the press is in a shadow root inside a ref', () => {
      const inside = document.body.appendChild(document.createElement('div'));
      const pressed = createShadowRoot(inside).appendChild(document.createElement('span'));
      const callback = jest.fn();
      renderHook(() => useOnClickOutside({ element: document, callback, refs: [{ current: inside }] }));

      pressAndReleaseOutside(pressed);

      expect(callback).not.toHaveBeenCalled();
    });

    it('should not invoke callback when the press is in a virtual child of a ref', () => {
      const inside = document.body.appendChild(document.createElement('div'));
      const child = document.body.appendChild(document.createElement('div'));
      setVirtualParent(child, inside);
      const callback = jest.fn();
      renderHook(() =>
        useOnClickOutside({ element: document, callback, contains: elementContains, refs: [{ current: inside }] }),
      );

      pressAndReleaseOutside(child);

      expect(callback).not.toHaveBeenCalled();
    });

    it('should not take a node with a virtual parent outside as part of the ref that holds it', () => {
      const inside = document.body.appendChild(document.createElement('div'));
      const mounted = inside.appendChild(document.createElement('div'));
      setVirtualParent(mounted, document.body);
      const callback = jest.fn();
      renderHook(() =>
        useOnClickOutside({ element: document, callback, contains: elementContains, refs: [{ current: inside }] }),
      );

      fireEvent.mouseDown(mounted);
      fireEvent.click(mounted);

      expect(callback).toHaveBeenCalledTimes(1);
    });
  });

  it('should not invoke callback for a touch in a shadow root inside a ref', () => {
    const inside = document.body.appendChild(document.createElement('div'));
    const root = inside.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    const touched = root.appendChild(document.createElement('span'));
    const callback = jest.fn();
    renderHook(() => useOnClickOutside({ element: document, callback, refs: [{ current: inside }] }));

    fireEvent.touchStart(touched);

    expect(callback).not.toHaveBeenCalled();
    inside.remove();
  });

  it('should invoke callback when active element is an iframe', () => {
    // Arrange
    jest.useFakeTimers();
    const iframe = document.createElement('iframe');
    const callback = jest.fn();
    document.body.appendChild(iframe);
    renderHook(() => useOnClickOutside({ element: document, callback, refs: [] }));

    // Act
    iframe.focus();
    jest.runOnlyPendingTimers();

    // Assert
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('should not invoke callback when active element is an iframe and focus events for iframes are disabled', () => {
    // Arrange
    jest.useFakeTimers();
    const iframe = document.createElement('iframe');
    const callback = jest.fn();
    document.body.appendChild(iframe);
    renderHook(() => useOnClickOutside({ element: document, disabledFocusOnIframe: true, callback, refs: [] }));

    // Act
    iframe.focus();
    jest.runOnlyPendingTimers();

    // Assert
    expect(callback).not.toHaveBeenCalled();
  });

  it('should invoke callback when active element is a webview', () => {
    // Arrange
    jest.useFakeTimers();
    const iframe = document.createElement('webview');
    const callback = jest.fn();
    document.body.appendChild(iframe);
    renderHook(() => useOnClickOutside({ element: document, callback, refs: [] }));

    // Act
    iframe.focus();
    jest.runOnlyPendingTimers();

    // Assert
    expect(callback).toHaveBeenCalledTimes(1);
  });

  describe('an iframe in a shadow root', () => {
    const createShadowRoot = (parent: HTMLElement) =>
      parent.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      document.body.innerHTML = '';
    });

    const focusFrameIn = (parent: Node, inside: HTMLElement) => {
      const iframe = parent.appendChild(document.createElement('iframe'));
      const callback = jest.fn();
      renderHook(() => useOnClickOutside({ element: document, callback, refs: [{ current: inside }] }));

      iframe.focus();
      jest.runOnlyPendingTimers();

      return callback;
    };

    it('should invoke callback when the focused iframe is outside the refs', () => {
      const root = createShadowRoot(document.body);
      const inside = root.appendChild(document.createElement('div'));

      expect(focusFrameIn(root, inside)).toHaveBeenCalledTimes(1);
    });

    it('should not invoke callback when the focused iframe is inside a ref', () => {
      const inside = createShadowRoot(document.body).appendChild(document.createElement('div'));

      expect(focusFrameIn(inside, inside)).not.toHaveBeenCalled();
    });

    it('should not invoke callback when the focused iframe is in a shadow root inside a ref', () => {
      const inside = document.body.appendChild(document.createElement('div'));

      expect(focusFrameIn(createShadowRoot(inside), inside)).not.toHaveBeenCalled();
    });
  });
});
