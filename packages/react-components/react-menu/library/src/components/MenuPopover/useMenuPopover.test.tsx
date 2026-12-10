import * as React from 'react';
import { renderHook } from '@testing-library/react-hooks';
import { fireEvent, render } from '@testing-library/react';
import * as ReactSharedContexts from '@fluentui/react-shared-contexts';
import { useMenuPopover_unstable, useMenuPopoverBase_unstable } from './useMenuPopover';
import { MENU_ENTER_EVENT } from '../../utils/useOnMenuEnter';
import { MenuProvider } from '../../contexts/menuContext';
import { MenuListProvider } from '../../contexts/menuListContext';
import type { MenuContextValue } from '../../contexts/menuContext';
import type { MenuListContextValue } from '../../contexts/menuListContext';
import type { MenuPopoverProps } from './MenuPopover.types';

type MutableRef<T> = { current: T | null };

// `React.Activity` is only available in React 19.2+
const Activity = (
  React as { Activity?: React.ComponentType<{ mode: 'visible' | 'hidden'; children?: React.ReactNode }> }
).Activity;

function makeRef<T>(value: T | null = null): MutableRef<T> {
  return { current: value };
}

jest.mock('@fluentui/react-shared-contexts', () => ({
  ...jest.requireActual('@fluentui/react-shared-contexts'),
  // eslint-disable-next-line @typescript-eslint/naming-convention
  useFluent_unstable: jest.fn(() => ({ dir: 'ltr', targetDocument: document })),
}));

jest.mock('@fluentui/react-tabster', () => ({
  ...jest.requireActual('@fluentui/react-tabster'),
  useRestoreFocusSource: jest.fn(() => ({ 'data-tabster': '{"restorer":{"type":1}}' })),
}));

const mockedUseFluent = ReactSharedContexts.useFluent_unstable as jest.Mock;

const defaultMenuListContextValue: MenuListContextValue = {
  checkedValues: {},
  setFocusByFirstCharacter: () => null,
  toggleCheckbox: () => null,
  selectRadio: () => null,
  hasIcons: false,
  hasCheckmarks: false,
};

function makeMenuContextValue(overrides: Partial<MenuContextValue> = {}): MenuContextValue {
  return {
    open: false,
    setOpen: jest.fn(),
    checkedValues: {},
    onCheckedValueChange: () => null,
    isSubmenu: false,
    triggerRef: makeRef<HTMLElement>() as MenuContextValue['triggerRef'],
    menuPopoverRef: makeRef<HTMLElement>() as MenuContextValue['menuPopoverRef'],
    mountNode: null,
    triggerId: 'trigger-id',
    openOnContext: false,
    openOnHover: false,
    hasIcons: false,
    hasCheckmarks: false,
    inline: false,
    persistOnItemClick: false,
    ...overrides,
  };
}

function makeWrapper(
  options: {
    menu?: Partial<MenuContextValue>;
    menuList?: Partial<MenuListContextValue>;
    /** When true, also render MenuListProvider so `useIsSubmenu` returns true via parent context. */
    insideMenuList?: boolean;
  } = {},
) {
  const menuValue = makeMenuContextValue(options.menu);
  const menuListValue: MenuListContextValue = { ...defaultMenuListContextValue, ...options.menuList };

  const Wrapper: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
    <MenuProvider value={menuValue}>
      {options.insideMenuList ? <MenuListProvider value={menuListValue}>{children}</MenuListProvider> : children}
    </MenuProvider>
  );

  return { wrapper: Wrapper, menuValue, menuListValue };
}

beforeEach(() => {
  mockedUseFluent.mockReturnValue({ dir: 'ltr', targetDocument: document });
});

describe('useMenuPopover_unstable', () => {
  describe('components and slots', () => {
    it('returns components shape with a div root', () => {
      const { wrapper } = makeWrapper();

      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });

      // eslint-disable-next-line @typescript-eslint/no-deprecated
      expect(result.current.components).toEqual({ root: 'div' });
    });

    it('always returns a root slot with role="presentation"', () => {
      const { wrapper } = makeWrapper();

      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });

      expect(result.current.root).toBeDefined();
      expect(result.current.root.role).toBe('presentation');
    });
  });

  describe('context-derived state', () => {
    it('defaults inline to false and mountNode to null when MenuContext provides no values', () => {
      const { wrapper } = makeWrapper();

      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });

      expect(result.current.inline).toBe(false);
      expect(result.current.mountNode).toBeNull();
      expect(result.current.safeZone).toBeUndefined();
    });

    it('forwards inline, mountNode, and safeZone from MenuContext', () => {
      const mountNode = document.createElement('div');
      const safeZone = <div key="safe-zone" />;
      const { wrapper } = makeWrapper({ menu: { inline: true, mountNode, safeZone } });

      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });

      expect(result.current.inline).toBe(true);
      expect(result.current.mountNode).toBe(mountNode);
      expect(result.current.safeZone).toBe(safeZone);
    });
  });

  describe('root slot wiring', () => {
    it('passes className and arbitrary props through to root', () => {
      const { wrapper } = makeWrapper();

      const { result } = renderHook(
        () =>
          useMenuPopover_unstable({ className: 'custom-class', 'data-testid': 'popover' } as MenuPopoverProps, null),
        { wrapper },
      );

      expect(result.current.root.className).toBe('custom-class');
      expect((result.current.root as Record<string, unknown>)['data-testid']).toBe('popover');
    });

    it('spreads restoreFocusSource and ignoreKeydown attributes onto root', () => {
      const { wrapper } = makeWrapper();

      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });

      // tabster is told to ignore Escape so the menu (which closes itself on Escape)
      // doesn't also escape a parent groupper/modalizer
      expect((result.current.root as Record<string, unknown>)['data-tabster']).toBe(
        '{"restorer":{"type":1},"focusable":{"ignoreKeydown":{"Escape":true}}}',
      );
    });
  });

  describe('onMouseEnter', () => {
    it('calls the original onMouseEnter prop', () => {
      const onMouseEnter = jest.fn();
      const { wrapper } = makeWrapper();

      const { result } = renderHook(() => useMenuPopover_unstable({ onMouseEnter }, null), { wrapper });
      result.current.root.onMouseEnter?.({} as React.MouseEvent<HTMLDivElement>);

      expect(onMouseEnter).toHaveBeenCalledTimes(1);
    });

    it('opens the menu when openOnHover is true in context', () => {
      const setOpen = jest.fn();
      const { wrapper } = makeWrapper({ menu: { openOnHover: true, setOpen } });

      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onMouseEnter?.({} as React.MouseEvent<HTMLDivElement>);

      expect(setOpen).toHaveBeenCalledTimes(1);
      expect(setOpen).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ open: true, type: 'menuPopoverMouseEnter' }),
      );
    });

    it('opens the menu when rendered as a submenu, even if openOnHover is false', () => {
      const setOpen = jest.fn();
      const { wrapper } = makeWrapper({ menu: { isSubmenu: true, openOnHover: false, setOpen } });

      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onMouseEnter?.({} as React.MouseEvent<HTMLDivElement>);

      expect(setOpen).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ open: true, type: 'menuPopoverMouseEnter' }),
      );
    });

    it('does not open the menu when openOnHover is false and not a submenu', () => {
      const setOpen = jest.fn();
      const { wrapper } = makeWrapper({ menu: { openOnHover: false, setOpen } });

      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onMouseEnter?.({} as React.MouseEvent<HTMLDivElement>);

      expect(setOpen).not.toHaveBeenCalled();
    });
  });

  describe('onKeyDown', () => {
    function buildKeyEvent(
      overrides: Partial<React.KeyboardEvent<HTMLDivElement>> = {},
    ): React.KeyboardEvent<HTMLDivElement> {
      const target = document.createElement('div');
      return {
        key: 'Escape',
        target,
        preventDefault: jest.fn(),
        isDefaultPrevented: () => false,
        ...overrides,
      } as unknown as React.KeyboardEvent<HTMLDivElement>;
    }

    it('calls the original onKeyDown prop', () => {
      const onKeyDown = jest.fn();
      const { wrapper } = makeWrapper();

      const { result } = renderHook(() => useMenuPopover_unstable({ onKeyDown }, null), { wrapper });
      result.current.root.onKeyDown?.(buildKeyEvent({ key: 'a' }));

      expect(onKeyDown).toHaveBeenCalledTimes(1);
    });

    it('closes the menu on Escape when open and target is inside the popover', () => {
      const setOpen = jest.fn();
      const popoverNode = document.createElement('div');
      const target = document.createElement('span');
      popoverNode.appendChild(target);
      const popoverRef = makeRef<HTMLElement>(popoverNode) as MenuContextValue['menuPopoverRef'];
      const { wrapper } = makeWrapper({ menu: { open: true, setOpen, menuPopoverRef: popoverRef } });

      const event = buildKeyEvent({ key: 'Escape', target });
      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onKeyDown?.(event);

      expect(setOpen).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ open: false, keyboard: true, type: 'menuPopoverKeyDown' }),
      );
      expect(event.preventDefault).toHaveBeenCalledTimes(1);
    });

    it('does nothing on Escape when the menu is closed', () => {
      const setOpen = jest.fn();
      const { wrapper } = makeWrapper({ menu: { open: false, setOpen } });

      const event = buildKeyEvent({ key: 'Escape' });
      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onKeyDown?.(event);

      expect(setOpen).not.toHaveBeenCalled();
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('does nothing on Escape when defaultPrevented is true', () => {
      const setOpen = jest.fn();
      const popoverNode = document.createElement('div');
      const target = document.createElement('span');
      popoverNode.appendChild(target);
      const popoverRef = makeRef<HTMLElement>(popoverNode) as MenuContextValue['menuPopoverRef'];
      const { wrapper } = makeWrapper({ menu: { open: true, setOpen, menuPopoverRef: popoverRef } });

      const event = buildKeyEvent({ key: 'Escape', target, isDefaultPrevented: () => true });
      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onKeyDown?.(event);

      expect(setOpen).not.toHaveBeenCalled();
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('closes a submenu on ArrowLeft in ltr', () => {
      const setOpen = jest.fn();
      const popoverNode = document.createElement('div');
      const target = document.createElement('span');
      popoverNode.appendChild(target);
      const popoverRef = makeRef<HTMLElement>(popoverNode) as MenuContextValue['menuPopoverRef'];
      const { wrapper } = makeWrapper({ menu: { open: true, isSubmenu: true, setOpen, menuPopoverRef: popoverRef } });

      const event = buildKeyEvent({ key: 'ArrowLeft', target });
      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onKeyDown?.(event);

      expect(setOpen).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ open: false, keyboard: true, type: 'menuPopoverKeyDown' }),
      );
    });

    it('does not close on ArrowLeft when MenuListContext sets shouldCloseOnArrowLeft=false', () => {
      const setOpen = jest.fn();
      const popoverNode = document.createElement('div');
      const target = document.createElement('span');
      popoverNode.appendChild(target);
      const popoverRef = makeRef<HTMLElement>(popoverNode) as MenuContextValue['menuPopoverRef'];
      const { wrapper } = makeWrapper({
        menu: { open: true, isSubmenu: true, setOpen, menuPopoverRef: popoverRef },
        menuList: { shouldCloseOnArrowLeft: false },
        insideMenuList: true,
      });

      const event = buildKeyEvent({ key: 'ArrowLeft', target });
      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onKeyDown?.(event);

      expect(setOpen).not.toHaveBeenCalled();
    });

    it('closes a submenu on ArrowRight in rtl', () => {
      mockedUseFluent.mockReturnValue({ dir: 'rtl', targetDocument: document });
      const setOpen = jest.fn();
      const popoverNode = document.createElement('div');
      const target = document.createElement('span');
      popoverNode.appendChild(target);
      const popoverRef = makeRef<HTMLElement>(popoverNode) as MenuContextValue['menuPopoverRef'];
      const { wrapper } = makeWrapper({ menu: { open: true, isSubmenu: true, setOpen, menuPopoverRef: popoverRef } });

      const event = buildKeyEvent({ key: 'ArrowRight', target });
      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onKeyDown?.(event);

      expect(setOpen).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ open: false, keyboard: true, type: 'menuPopoverKeyDown' }),
      );
    });

    it('closes the menu and focuses the trigger on Tab when not a submenu', () => {
      const setOpen = jest.fn();
      const triggerEl = document.createElement('button');
      const focusSpy = jest.spyOn(triggerEl, 'focus');
      const triggerRef = makeRef<HTMLElement>(triggerEl) as MenuContextValue['triggerRef'];
      const { wrapper } = makeWrapper({ menu: { setOpen, triggerRef, isSubmenu: false } });

      const event = buildKeyEvent({ key: 'Tab' });
      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onKeyDown?.(event);

      expect(setOpen).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ open: false, keyboard: true, type: 'menuPopoverKeyDown' }),
      );
      expect(focusSpy).toHaveBeenCalledTimes(1);
    });

    it('closes the menu but does not focus the trigger on Tab when a submenu', () => {
      const setOpen = jest.fn();
      const triggerEl = document.createElement('button');
      const focusSpy = jest.spyOn(triggerEl, 'focus');
      const triggerRef = makeRef<HTMLElement>(triggerEl) as MenuContextValue['triggerRef'];
      const { wrapper } = makeWrapper({ menu: { setOpen, triggerRef, isSubmenu: true } });

      const event = buildKeyEvent({ key: 'Tab' });
      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      result.current.root.onKeyDown?.(event);

      expect(setOpen).toHaveBeenCalledTimes(1);
      expect(focusSpy).not.toHaveBeenCalled();
    });
  });

  describe('safe zone and menu enter event', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    const renderPopover = (useHook: typeof useMenuPopover_unstable) => {
      const safeZone = <div key="safe-zone" />;
      const { wrapper } = makeWrapper({ menu: { safeZone } });
      const { result } = renderHook(() => useHook({}, null), { wrapper });
      const node = document.createElement('div');
      (result.current.root.ref as React.RefCallback<HTMLDivElement>)(node);

      const onMenuEnter = jest.fn();
      node.addEventListener(MENU_ENTER_EVENT, onMenuEnter);

      return { result, node, safeZone, onMenuEnter };
    };

    it('forwards safeZone and dispatches a throttled menu enter event on mouse over', () => {
      jest.useFakeTimers();
      const { result, node, safeZone, onMenuEnter } = renderPopover(useMenuPopover_unstable);

      expect(result.current.safeZone).toBe(safeZone);

      const mouseOver = new MouseEvent('mouseover');
      node.dispatchEvent(mouseOver);
      node.dispatchEvent(new MouseEvent('mouseover'));

      expect(onMenuEnter).toHaveBeenCalledTimes(1);
      expect(onMenuEnter.mock.calls[0][0].detail.nativeEvent).toBe(mouseOver);

      jest.advanceTimersByTime(250);
      node.dispatchEvent(new MouseEvent('mouseover'));

      expect(onMenuEnter).toHaveBeenCalledTimes(2);
    });

    it('is not handled by useMenuPopoverBase_unstable', () => {
      const { result, node, onMenuEnter } = renderPopover(useMenuPopoverBase_unstable);

      node.dispatchEvent(new MouseEvent('mouseover'));

      expect(result.current.safeZone).toBeUndefined();
      expect(onMenuEnter).not.toHaveBeenCalled();
    });

    it('moves the mouseover listener when the root node is detached and replaced', () => {
      jest.useFakeTimers();
      const { wrapper } = makeWrapper();
      const { result } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      const rootRef = result.current.root.ref as React.RefCallback<HTMLDivElement>;

      const oldNode = document.createElement('div');
      const newNode = document.createElement('div');
      const onOldMenuEnter = jest.fn();
      const onNewMenuEnter = jest.fn();
      oldNode.addEventListener(MENU_ENTER_EVENT, onOldMenuEnter);
      newNode.addEventListener(MENU_ENTER_EVENT, onNewMenuEnter);
      const addListenerSpy = jest.spyOn(newNode, 'addEventListener');

      rootRef(oldNode);
      rootRef(null);
      rootRef(newNode);
      rootRef(newNode);

      expect(addListenerSpy.mock.calls.filter(([type]) => type === 'mouseover')).toHaveLength(1);

      oldNode.dispatchEvent(new MouseEvent('mouseover'));

      expect(onOldMenuEnter).not.toHaveBeenCalled();
      expect(onNewMenuEnter).not.toHaveBeenCalled();

      newNode.dispatchEvent(new MouseEvent('mouseover'));

      expect(onNewMenuEnter).toHaveBeenCalledTimes(1);
      expect(onOldMenuEnter).not.toHaveBeenCalled();
    });

    (Activity ? it : it.skip)(
      'keeps dispatching the menu enter event when effects are torn down and restored during the throttle window',
      () => {
        if (!Activity) {
          return;
        }

        jest.useFakeTimers();
        const { wrapper: Wrapper } = makeWrapper();
        const PopoverRoot = () => {
          const state = useMenuPopover_unstable({}, null);
          return <div data-testid="popover" {...state.root} />;
        };
        const Example = ({ mode }: { mode: 'visible' | 'hidden' }) => (
          <React.StrictMode>
            <Wrapper>
              <Activity mode={mode}>
                <PopoverRoot />
              </Activity>
            </Wrapper>
          </React.StrictMode>
        );

        const { getByTestId, rerender } = render(<Example mode="visible" />);
        const node = getByTestId('popover');
        const onMenuEnter = jest.fn();
        node.addEventListener(MENU_ENTER_EVENT, onMenuEnter);

        fireEvent.mouseOver(node);
        expect(onMenuEnter).toHaveBeenCalledTimes(1);

        rerender(<Example mode="hidden" />);
        rerender(<Example mode="visible" />);

        fireEvent.mouseOver(node);
        expect(onMenuEnter).toHaveBeenCalledTimes(2);
      },
    );

    it('removes the mouseover listener on unmount', () => {
      const { wrapper } = makeWrapper();
      const { result, unmount } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });
      const node = document.createElement('div');
      const removeListenerSpy = jest.spyOn(node, 'removeEventListener');
      (result.current.root.ref as React.RefCallback<HTMLDivElement>)(node);

      unmount();

      expect(removeListenerSpy).toHaveBeenCalledWith('mouseover', expect.any(Function));
    });
  });

  describe('cleanup', () => {
    it('does not throw when unmounted', () => {
      const { wrapper } = makeWrapper();

      const { unmount } = renderHook(() => useMenuPopover_unstable({}, null), { wrapper });

      expect(() => unmount()).not.toThrow();
    });
  });
});
