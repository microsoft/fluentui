import * as React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { createPortal } from 'react-dom';
import userEvent from '@testing-library/user-event';
import { slot } from '@fluentui/react-utilities';
import type { FluentTriggerComponent } from '@fluentui/react-utilities';
import type { MenuPopoverState } from '@fluentui/react-menu';
import { Menu } from './Menu';
import { MenuTrigger } from './MenuTrigger/MenuTrigger';
import { MenuPopover } from './MenuPopover/MenuPopover';
import { renderMenuPopover } from './MenuPopover/renderMenuPopover';
import { MenuList } from './MenuList/MenuList';
import { MenuItem } from './MenuItem/MenuItem';
import { MenuItemCheckbox } from './MenuItemCheckbox/MenuItemCheckbox';
import { MenuItemRadio } from './MenuItemRadio/MenuItemRadio';
import { MenuItemLink } from './MenuItemLink/MenuItemLink';
import { MenuItemSwitch } from './MenuItemSwitch/MenuItemSwitch';
import { MenuDivider } from './MenuDivider/MenuDivider';
import { MenuGroup } from './MenuGroup/MenuGroup';
import { MenuGroupHeader } from './MenuGroupHeader/MenuGroupHeader';
import { MenuSplitGroup } from './MenuSplitGroup/MenuSplitGroup';
import { useMenuContext } from './menuContext';
import type { MenuContextValue } from './menuContext';

describe('Menu', () => {
  describe('close focus restoration', () => {
    const Example = ({ open }: { open: boolean }) => (
      <>
        <button data-testid="outside">Outside</button>
        <Menu open={open}>
          <MenuTrigger>
            <button data-testid="trigger">Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem data-testid="item">Action</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      </>
    );

    for (const mode of ['document', 'open', 'closed'] as const) {
      const setup = (open: boolean) => {
        const { container } = render(<div />);
        const host = container.firstElementChild!;
        const root = mode === 'document' ? host : host.attachShadow({ mode });
        const activeRoot = mode === 'document' ? host.ownerDocument : (root as ShadowRoot);
        const view = render(createPortal(<Example open={open} />, root));
        const trigger = root.querySelector<HTMLElement>('[data-testid="trigger"]')!;
        const item = root.querySelector<HTMLElement>('[data-testid="item"]')!;
        const outside = root.querySelector<HTMLElement>('[data-testid="outside"]')!;
        return {
          activeRoot,
          trigger,
          item,
          outside,
          document: host.ownerDocument,
          close: () => view.rerender(createPortal(<Example open={false} />, root)),
        };
      };

      it(`restores focus on controlled close in a ${mode} root`, async () => {
        const { activeRoot, trigger, item, close } = setup(true);
        item.focus();
        expect(activeRoot.activeElement).toBe(item);
        close();
        await waitFor(() => expect(activeRoot.activeElement).toBe(trigger));
      });

      it(`preserves focus outside the menu in a ${mode} root`, async () => {
        const { activeRoot, outside, close } = setup(true);
        outside.focus();
        close();
        await waitFor(() => expect(activeRoot.activeElement).toBe(outside));
      });

      it(`does not focus the trigger on initial closed mount in a ${mode} root`, () => {
        const { activeRoot, trigger } = setup(false);
        expect(activeRoot.activeElement).not.toBe(trigger);
      });

      if (mode !== 'document') {
        it(`preserves focus in the document outside a ${mode} shadow root`, async () => {
          const { document: ownerDocument, close } = setup(true);
          const { getByRole } = render(<button>Document outside</button>);
          const outside = getByRole('button', { name: 'Document outside' });
          outside.focus();
          close();
          await waitFor(() => expect(ownerDocument.activeElement).toBe(outside));
        });
      }
    }
  });

  it('renders trigger and surface children when open', () => {
    const { getByText } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
            <MenuItem>Item 2</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    expect(getByText('Trigger')).toBeInTheDocument();
    expect(getByText('Item 1')).toBeInTheDocument();
    expect(getByText('Item 2')).toBeInTheDocument();
  });

  it('opens on trigger click (uncontrolled)', () => {
    const { getByText } = render(
      <Menu>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    const trigger = getByText('Trigger');
    expect(trigger).not.toHaveAttribute('aria-expanded');

    userEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes on trigger click when open', () => {
    const { getByText } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    const trigger = getByText('Trigger');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    userEvent.click(trigger);

    expect(trigger).not.toHaveAttribute('aria-expanded');
  });

  it('fires onOpenChange callback', () => {
    const onOpenChange = jest.fn();

    const { getByText } = render(
      <Menu onOpenChange={onOpenChange}>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    userEvent.click(getByText('Trigger'));

    expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
  });

  it('supports controlled open state', () => {
    const { getByText, rerender } = render(
      <Menu open={false}>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    expect(getByText('Trigger')).not.toHaveAttribute('aria-expanded');

    rerender(
      <Menu open={true}>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    expect(getByText('Trigger')).toHaveAttribute('aria-expanded', 'true');
  });

  it('sets aria-haspopup="menu" and aria-expanded on trigger', () => {
    const { getByText } = render(
      <Menu>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    const trigger = getByText('Trigger');
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).not.toHaveAttribute('aria-expanded');
    expect(trigger).not.toHaveAttribute('data-open');

    userEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('data-open', '');

    userEvent.click(trigger);

    expect(trigger).not.toHaveAttribute('aria-expanded');
    expect(trigger).not.toHaveAttribute('data-open');
  });

  it('detects a nested Menu inside a MenuList as a submenu', async () => {
    const { getByText, queryByText } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            {/* No `openOnHover`: hover opening only happens if this Menu detects it is a submenu. */}
            <Menu hoverDelay={0}>
              <MenuTrigger>
                <MenuItem>Submenu trigger</MenuItem>
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  <MenuItem>Nested item</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    const submenuTrigger = getByText('Submenu trigger').closest('[aria-haspopup="menu"]')!;
    // Root triggers omit aria-expanded when closed, submenu triggers report false
    expect(submenuTrigger).toHaveAttribute('aria-expanded', 'false');
    expect(submenuTrigger).toHaveAttribute('data-has-submenu');
    expect(queryByText('Nested item')).toBeNull();

    fireEvent.mouseMove(submenuTrigger);

    await waitFor(() => expect(queryByText('Nested item')).not.toBeNull());
    expect(submenuTrigger).toHaveAttribute('aria-expanded', 'true');
  });

  describe('MenuTrigger', () => {
    it.each<[string, () => React.ReactElement | null]>([
      ['a portal', () => createPortal(<span>Portal trigger</span>, document.body)],
      ['a string', () => 'String trigger' as unknown as React.ReactElement],
      [
        'a Fragment',
        () => (
          <>
            <button>Fragment trigger</button>
          </>
        ),
      ],
    ])('does not throw when a render function returns %s while open', (_, renderTrigger) => {
      expect(() =>
        render(
          <Menu open>
            <MenuTrigger>{renderTrigger}</MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem>Item 1</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>,
        ),
      ).not.toThrow();
    });

    it('clears a consumer data-open while closed and sets it while open', () => {
      const { getByText } = render(
        <Menu>
          <MenuTrigger>
            <button data-open="">Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item 1</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const trigger = getByText('Trigger');
      expect(trigger).not.toHaveAttribute('data-open');

      userEvent.click(trigger);
      expect(trigger).toHaveAttribute('data-open', '');

      userEvent.click(trigger);
      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('sets data-open on the element inside a stacked Fluent trigger', () => {
      const StackedTrigger = ({ children }: { children: React.ReactElement }) => children;
      (StackedTrigger as FluentTriggerComponent).isFluentTriggerComponent = true;

      const { getByText } = render(
        <Menu>
          <MenuTrigger>
            <StackedTrigger>
              <button data-open="">Trigger</button>
            </StackedTrigger>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item 1</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const trigger = getByText('Trigger');
      expect(trigger).not.toHaveAttribute('data-open');
      expect(trigger).not.toHaveAttribute('aria-expanded');

      userEvent.click(trigger);
      expect(trigger).toHaveAttribute('data-open', '');
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      userEvent.click(trigger);
      expect(trigger).not.toHaveAttribute('data-open');
      expect(trigger).not.toHaveAttribute('aria-expanded');
    });

    it('passes data-open to a render function so it lands on the element spreading the trigger props', () => {
      const { getByRole, getByTestId } = render(
        <Menu>
          <MenuTrigger>
            {triggerProps => (
              <span data-testid="wrapper">
                <button {...triggerProps}>Open</button>
              </span>
            )}
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item 1</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const trigger = getByRole('button', { name: 'Open' });
      const wrapper = getByTestId('wrapper');
      expect(trigger).not.toHaveAttribute('data-open');
      expect(trigger).not.toHaveAttribute('aria-expanded');

      userEvent.click(trigger);
      expect(trigger).toHaveAttribute('data-open', '');
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(wrapper).not.toHaveAttribute('data-open');
      expect(wrapper).not.toHaveAttribute('aria-expanded');

      userEvent.click(trigger);
      expect(trigger).not.toHaveAttribute('data-open');
      expect(trigger).not.toHaveAttribute('aria-expanded');
      expect(wrapper).not.toHaveAttribute('data-open');
    });

    it('sets data-open on the element spreading the trigger props inside a Fragment', () => {
      const { getByRole } = render(
        <Menu>
          <MenuTrigger>
            {triggerProps => (
              <>
                <button {...triggerProps}>Open</button>
              </>
            )}
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item 1</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const trigger = getByRole('button', { name: 'Open' });
      expect(trigger).not.toHaveAttribute('data-open');

      userEvent.click(trigger);
      expect(trigger).toHaveAttribute('data-open', '');

      userEvent.click(trigger);
      expect(trigger).not.toHaveAttribute('data-open');
    });
  });

  describe('renderMenuPopover', () => {
    it('renders only the root and ignores safeZone', () => {
      const state = {
        components: { root: 'div' },
        root: slot.always({ 'data-testid': 'root' } as React.HTMLAttributes<HTMLDivElement>, { elementType: 'div' }),
        safeZone: <span data-testid="safe-zone" />,
      } as unknown as MenuPopoverState;

      const { getByTestId, queryByTestId } = render(renderMenuPopover(state));

      expect(getByTestId('root')).toBeInTheDocument();
      expect(queryByTestId('safe-zone')).not.toBeInTheDocument();
    });
  });

  it('sets role="menu" on MenuList and links aria-labelledby to trigger id', () => {
    const { getByText, getByRole } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    const list = getByRole('menu');
    const trigger = getByText('Trigger');

    expect(list).toHaveAttribute('aria-labelledby', trigger.getAttribute('id') ?? '');
  });

  it('sets role="menuitem" on MenuItem', () => {
    const { getAllByRole } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
            <MenuItem>Item 2</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    expect(getAllByRole('menuitem')).toHaveLength(2);
  });

  it('exposes MenuItem interaction state through data attributes', () => {
    const { getByText, getByTestId } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem disabled data-testid="disabled-item">
              Disabled item
            </MenuItem>
            <Menu>
              <MenuTrigger>
                <MenuItem hasSubmenu data-testid="submenu-item">
                  Submenu item
                </MenuItem>
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  <MenuItem>Nested item</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    expect(getByTestId('disabled-item')).toHaveAttribute('data-disabled');
    expect(getByTestId('submenu-item')).toHaveAttribute('data-has-submenu');
    userEvent.click(getByText('Submenu item'));
    expect(getByTestId('submenu-item')).toHaveAttribute('data-submenu-open');
  });

  it('renders MenuDivider with role="presentation" and aria-hidden', () => {
    const { container } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
            <MenuDivider data-testid="divider" />
            <MenuItem>Item 2</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    const divider = container.querySelector('[data-testid="divider"]')!;
    expect(divider).toHaveAttribute('role', 'presentation');
    expect(divider).toHaveAttribute('aria-hidden', 'true');
  });

  it('closes the menu when a MenuItem is clicked', () => {
    const { getByText } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    const trigger = getByText('Trigger');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    userEvent.click(getByText('Item 1'));
    expect(trigger).not.toHaveAttribute('aria-expanded');
  });

  it('keeps the menu open when persistOnItemClick is set', () => {
    const { getByText } = render(
      <Menu defaultOpen persistOnItemClick>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    userEvent.click(getByText('Item 1'));
    expect(getByText('Item 1')).toBeInTheDocument();
  });

  it('renders MenuPopover without a Portal (inline)', () => {
    const { container, getByRole } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    // The popover surface should be a descendant of the test container, not in document.body via a Portal.
    expect(container.contains(getByRole('menu'))).toBe(true);
  });

  it('promotes the MenuPopover with popover="auto" by default', () => {
    const { getByRole } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    expect(getByRole('menu').parentElement).toHaveAttribute('popover', 'auto');
  });

  it('lets a consumer override the popover attribute', () => {
    const { getByRole } = render(
      <Menu defaultOpen>
        <MenuTrigger>
          <button>Trigger</button>
        </MenuTrigger>
        <MenuPopover popover="manual">
          <MenuList>
            <MenuItem>Item 1</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>,
    );

    expect(getByRole('menu').parentElement).toHaveAttribute('popover', 'manual');
  });

  // Arrow navigation is handled by Tabster (useArrowNavigationGroup).
  // Tabster's behavior is comprehensively tested in @fluentui/react-tabster.
  // E2E and integration tests should verify arrow navigation works correctly in the browser.

  describe('openOnContext', () => {
    const renderContextMenu = (triggerProps: React.ButtonHTMLAttributes<HTMLButtonElement> = {}) => {
      const onOpenChange = jest.fn();
      const view = render(
        <Menu openOnContext onOpenChange={onOpenChange}>
          <MenuTrigger>
            <button {...triggerProps}>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item 1</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      return { ...view, onOpenChange, trigger: view.getByText('Trigger') };
    };

    it('defers opening while the right button is still down until pointerup', () => {
      const { trigger, onOpenChange } = renderContextMenu();

      const notCanceled = fireEvent.contextMenu(trigger, { button: 2, buttons: 2, clientX: 10, clientY: 20 });

      expect(notCanceled).toBe(false);
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(trigger).not.toHaveAttribute('data-open');

      fireEvent.pointerUp(document);

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'contextmenu' }),
        expect.objectContaining({ open: true, type: 'menuTriggerContextMenu' }),
      );
      expect(trigger).toHaveAttribute('data-open', '');
    });

    it.each([
      ['a keyboard context menu', { button: 0, buttons: 0 }],
      ['a right click released before contextmenu', { button: 2, buttons: 0 }],
    ])('opens immediately for %s and ignores a later pointerup', (_, init) => {
      const { trigger, onOpenChange } = renderContextMenu();

      fireEvent.contextMenu(trigger, init);

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'contextmenu' }),
        expect.objectContaining({ open: true, type: 'menuTriggerContextMenu' }),
      );
      expect(trigger).toHaveAttribute('data-open', '');

      fireEvent.pointerUp(document);

      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['an immediate', { button: 2, buttons: 0 }],
      ['a deferred', { button: 2, buttons: 2 }],
    ])('reports the React synthetic event to onOpenChange for %s open', (_, init) => {
      const { trigger, onOpenChange } = renderContextMenu();
      const contextMenuEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, ...init });

      fireEvent(trigger, contextMenuEvent);
      fireEvent.pointerUp(document);

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      const [event, data] = onOpenChange.mock.calls[0];
      expect(event.nativeEvent).toBe(contextMenuEvent);
      expect(data.event).toBe(event);
      expect(typeof data.event.isDefaultPrevented).toBe('function');
    });

    /** jsdom has no `PointerEvent`, so `pointerId` is defined on a `MouseEvent`. */
    const createPointerEvent = (type: string, pointerId: number, init: MouseEventInit = {}) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
      Object.defineProperty(event, 'pointerId', { value: pointerId });
      return event;
    };

    it('only completes a pending open on pointerup from the pointer that requested it', () => {
      const { trigger, onOpenChange } = renderContextMenu();

      fireEvent(trigger, createPointerEvent('contextmenu', 1, { button: 2, buttons: 2 }));
      fireEvent(document, createPointerEvent('pointercancel', 2));
      fireEvent(document, createPointerEvent('pointerup', 2));

      expect(onOpenChange).not.toHaveBeenCalled();
      expect(trigger).not.toHaveAttribute('data-open');

      fireEvent(document, createPointerEvent('pointerup', 1));

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(trigger).toHaveAttribute('data-open', '');
    });

    it('ignores touch pointers for a pending open requested by a MouseEvent without a pointerId', () => {
      const { trigger, onOpenChange } = renderContextMenu();
      const createTypedPointerEvent = (type: string, pointerId: number, pointerType: string) => {
        const event = createPointerEvent(type, pointerId);
        Object.defineProperty(event, 'pointerType', { value: pointerType });
        return event;
      };

      fireEvent(trigger, new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, buttons: 2 }));
      fireEvent(document, createTypedPointerEvent('pointercancel', 2, 'touch'));
      fireEvent(document, createTypedPointerEvent('pointerup', 2, 'touch'));

      expect(onOpenChange).not.toHaveBeenCalled();
      expect(trigger).not.toHaveAttribute('data-open');

      fireEvent(document, createTypedPointerEvent('pointerup', 1, 'mouse'));

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(trigger).toHaveAttribute('data-open', '');
    });

    it('opens on a pen pointerup for a pending open requested by a MouseEvent without a pointerId', () => {
      const { trigger, onOpenChange } = renderContextMenu();
      const penPointerUp = createPointerEvent('pointerup', 3);
      Object.defineProperty(penPointerUp, 'pointerType', { value: 'pen' });
      const mousePointerUp = createPointerEvent('pointerup', 1);
      Object.defineProperty(mousePointerUp, 'pointerType', { value: 'mouse' });

      fireEvent(trigger, new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, buttons: 2 }));
      expect(onOpenChange).not.toHaveBeenCalled();

      fireEvent(document, penPointerUp);

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(trigger).toHaveAttribute('data-open', '');

      fireEvent(document, mousePointerUp);

      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it('cancels a pending open on pointercancel from the pointer that requested it', () => {
      const { trigger, onOpenChange } = renderContextMenu();

      fireEvent(trigger, createPointerEvent('contextmenu', 1, { button: 2, buttons: 2 }));
      fireEvent(document, createPointerEvent('pointercancel', 1));
      fireEvent(document, createPointerEvent('pointerup', 1));

      expect(onOpenChange).not.toHaveBeenCalled();
      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('cancels a pending open on pointercancel', () => {
      const { trigger, onOpenChange } = renderContextMenu();

      fireEvent.contextMenu(trigger, { button: 2, buttons: 2 });
      fireEvent.pointerCancel(document);
      fireEvent.pointerUp(document);

      expect(onOpenChange).not.toHaveBeenCalled();
      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('cancels a pending right click open when another context menu is requested', () => {
      const { trigger, onOpenChange } = renderContextMenu();

      fireEvent.contextMenu(trigger, { button: 2, buttons: 2 });
      fireEvent.contextMenu(trigger, { button: 2, buttons: 2 });
      fireEvent.pointerUp(document);
      fireEvent.pointerUp(document);

      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it('removes a pending right click listener on unmount', () => {
      const { trigger, onOpenChange, unmount } = renderContextMenu();

      fireEvent.contextMenu(trigger, { button: 2, buttons: 2 });
      unmount();
      fireEvent.pointerUp(document);

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it.each([
      ['an undispatched', () => new MouseEvent('contextmenu', { button: 2, buttons: 2 })],
      [
        'a saved',
        () => {
          const savedEvent = new MouseEvent('contextmenu', { bubbles: true, button: 2, buttons: 2 });
          document.body.dispatchEvent(savedEvent);
          return savedEvent;
        },
      ],
    ])('opens immediately for %s right-button MouseEvent passed directly to setOpen', (_, createEvent) => {
      const onOpenChange = jest.fn();
      let setOpen: MenuContextValue['setOpen'] | undefined;
      const CaptureSetOpen = () => {
        setOpen = useMenuContext(ctx => ctx.setOpen);
        return null;
      };
      const { getByText } = render(
        <Menu openOnContext onOpenChange={onOpenChange}>
          <MenuTrigger>
            <button>
              Trigger
              <CaptureSetOpen />
            </button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item 1</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const nativeEvent = createEvent();
      expect(nativeEvent.eventPhase).toBe(0);
      expect(() =>
        act(() => {
          setOpen!(nativeEvent, {
            open: true,
            type: 'menuTriggerContextMenu',
            event: nativeEvent as unknown as React.MouseEvent<HTMLElement>,
          });
        }),
      ).not.toThrow();
      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(nativeEvent, expect.objectContaining({ event: nativeEvent }));
      expect(getByText('Trigger')).toHaveAttribute('data-open', '');
    });

    it.each([
      ['disabled', { disabled: true }],
      ['aria-disabled', { 'aria-disabled': true }],
    ] as const)('does not open when the trigger is %s', (_, triggerProps) => {
      const { trigger, onOpenChange } = renderContextMenu(triggerProps);

      fireEvent.contextMenu(trigger, { button: 0 });
      fireEvent.contextMenu(trigger, { button: 2 });
      fireEvent.pointerUp(document);

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('does not open when the event target inside the trigger is aria-disabled', () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(
        <Menu openOnContext onOpenChange={onOpenChange}>
          <MenuTrigger>
            <div>
              <span aria-disabled="true">Disabled target</span>
            </div>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item 1</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      fireEvent.contextMenu(getByText('Disabled target'), { button: 0 });

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('does not open when the consumer prevents the contextmenu event', () => {
      const { trigger, onOpenChange } = renderContextMenu({ onContextMenu: e => e.preventDefault() });

      fireEvent.contextMenu(trigger, { button: 0 });
      fireEvent.contextMenu(trigger, { button: 2 });
      fireEvent.pointerUp(document);

      expect(onOpenChange).not.toHaveBeenCalled();
    });
  });

  describe('MenuItemCheckbox', () => {
    it('renders role="menuitemcheckbox"', () => {
      const { getByRole } = render(
        <Menu defaultOpen>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItemCheckbox name="filters" value="bold">
                Bold
              </MenuItemCheckbox>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      expect(getByRole('menuitemcheckbox')).toBeInTheDocument();
      expect(getByRole('menuitemcheckbox')).not.toHaveAttribute('data-checked');
    });

    it('toggles aria-checked on click via controlled checkedValues', () => {
      const onCheckedValueChange = jest.fn();
      const { getByRole, rerender } = render(
        <Menu defaultOpen persistOnItemClick>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList checkedValues={{}} onCheckedValueChange={onCheckedValueChange}>
              <MenuItemCheckbox name="filters" value="bold">
                Bold
              </MenuItemCheckbox>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const item = getByRole('menuitemcheckbox');
      expect(item).toHaveAttribute('aria-checked', 'false');

      userEvent.click(item);
      expect(onCheckedValueChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ name: 'filters', checkedItems: ['bold'] }),
      );

      rerender(
        <Menu defaultOpen persistOnItemClick>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList checkedValues={{ filters: ['bold'] }} onCheckedValueChange={onCheckedValueChange}>
              <MenuItemCheckbox name="filters" value="bold">
                Bold
              </MenuItemCheckbox>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      expect(getByRole('menuitemcheckbox')).toHaveAttribute('aria-checked', 'true');
      expect(getByRole('menuitemcheckbox')).toHaveAttribute('data-checked');
    });
  });

  describe('MenuItemRadio', () => {
    it('renders role="menuitemradio"', () => {
      const { getAllByRole } = render(
        <Menu defaultOpen defaultCheckedValues={{ sortBy: ['name'] }}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItemRadio name="sortBy" value="name">
                Name
              </MenuItemRadio>
              <MenuItemRadio name="sortBy" value="size">
                Size
              </MenuItemRadio>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      expect(getAllByRole('menuitemradio')).toHaveLength(2);
    });

    it('enforces single-select per group', () => {
      const { getAllByRole } = render(
        <Menu defaultOpen persistOnItemClick defaultCheckedValues={{ sortBy: ['name'] }}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItemRadio name="sortBy" value="name">
                Name
              </MenuItemRadio>
              <MenuItemRadio name="sortBy" value="size">
                Size
              </MenuItemRadio>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const [name, size] = getAllByRole('menuitemradio');
      expect(name).toHaveAttribute('aria-checked', 'true');
      expect(name).toHaveAttribute('data-checked');
      expect(size).toHaveAttribute('aria-checked', 'false');

      userEvent.click(size);

      const [nameAfter, sizeAfter] = getAllByRole('menuitemradio');
      expect(nameAfter).toHaveAttribute('aria-checked', 'false');
      expect(sizeAfter).toHaveAttribute('aria-checked', 'true');
    });
  });

  describe('MenuItemLink', () => {
    it('renders an <a> element with role="menuitem" and href', () => {
      const { getByRole } = render(
        <Menu defaultOpen>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItemLink href="https://example.com" disabled>
                Docs
              </MenuItemLink>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const link = getByRole('menuitem');
      expect(link.tagName).toBe('A');
      expect(link).toHaveAttribute('href', 'https://example.com');
      expect(link).toHaveAttribute('data-disabled');
    });
  });

  describe('MenuItemSwitch', () => {
    it('renders an item with switchIndicator slot', () => {
      const { getByText, container } = render(
        <Menu defaultOpen defaultCheckedValues={{ view: ['grid'] }}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItemSwitch name="view" value="grid" switchIndicator={<span data-testid="switch" />}>
                Grid view
              </MenuItemSwitch>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      expect(getByText('Grid view')).toBeInTheDocument();
      expect(container.querySelector('[data-testid="switch"]')).toBeInTheDocument();
      expect(getByText('Grid view').closest('[role="menuitemcheckbox"]')).toHaveAttribute('data-checked');
    });
  });

  describe('MenuGroup + MenuGroupHeader', () => {
    it('renders header inside group with a generated id', () => {
      const { getByText } = render(
        <Menu defaultOpen>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuGroup>
                <MenuGroupHeader>Document</MenuGroupHeader>
                <MenuItem>Page</MenuItem>
              </MenuGroup>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      const header = getByText('Document');
      expect(header).toBeInTheDocument();
      expect(header.getAttribute('id')).toBeTruthy();
    });
  });

  describe('MenuSplitGroup', () => {
    // Regression test for https://github.com/microsoft/fluentui/issues/36651 — MenuSplitGroup
    // rendered without a contexts argument, so `useIsInMenuSplitGroup` could never return true and
    // descendants kept the icon gutter that a split-group trigger is supposed to drop.
    it('provides split group context so the trigger half drops the icon gutter', () => {
      const { getByTestId } = render(
        <Menu defaultOpen>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList hasIcons>
              <MenuItem hasSubmenu data-testid="outside-item">
                Outside
              </MenuItem>
              <MenuSplitGroup data-testid="split-group">
                <MenuItem hasSubmenu data-testid="split-trigger">
                  Split main
                </MenuItem>
                <MenuItem data-testid="split-chevron">Chevron</MenuItem>
              </MenuSplitGroup>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      expect(getByTestId('split-group')).toHaveAttribute('role', 'group');

      // Outside the split group: default icon gutter + submenu indicator + content = 3 spans.
      expect(getByTestId('outside-item').querySelectorAll('span')).toHaveLength(3);
      // Inside the split group the trigger half suppresses the icon gutter: indicator + content.
      expect(getByTestId('split-trigger').querySelectorAll('span')).toHaveLength(2);
    });
  });

  describe('closeOnScroll', () => {
    const renderMenu = (props: Partial<React.ComponentProps<typeof Menu>>) =>
      render(
        <Menu defaultOpen {...props}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item 1</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

    it('closes on wheel outside the menu', () => {
      const onOpenChange = jest.fn();
      renderMenu({ closeOnScroll: true, onOpenChange });

      fireEvent.wheel(document.body);

      expect(onOpenChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ open: false, type: 'scrollOutside' }),
      );
    });

    it('does not close on wheel without closeOnScroll', () => {
      const onOpenChange = jest.fn();
      renderMenu({ onOpenChange });

      fireEvent.wheel(document.body);

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('does not close on wheel inside the popover', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderMenu({ closeOnScroll: true, onOpenChange });

      fireEvent.wheel(getByText('Item 1'));

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('does not close on wheel inside a popover that replaced the original', () => {
      const onOpenChange = jest.fn();
      const renderWithKey = (popoverKey: string) => (
        <Menu defaultOpen closeOnScroll onOpenChange={onOpenChange}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover key={popoverKey}>
            <MenuList>
              <MenuItem>Item {popoverKey}</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      );
      const { getByText, rerender } = render(renderWithKey('a'));

      rerender(renderWithKey('b'));
      fireEvent.wheel(getByText('Item b'));

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    describe('in a closed shadow root', () => {
      let host: HTMLElement;
      let sibling: HTMLElement;
      let container: HTMLElement;

      beforeEach(() => {
        host = document.createElement('div');
        document.body.appendChild(host);
        const shadowRoot = host.attachShadow({ mode: 'closed' });
        sibling = document.createElement('div');
        container = document.createElement('div');
        shadowRoot.append(sibling, container);
      });

      afterEach(() => {
        host.remove();
      });

      const renderShadowMenu = (onOpenChange: jest.Mock) =>
        render(
          <Menu defaultOpen closeOnScroll onOpenChange={onOpenChange}>
            <MenuTrigger>
              <button>Trigger</button>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem>Item 1</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>,
          { container },
        );

      it('does not close on wheel inside the popover', () => {
        const onOpenChange = jest.fn();
        const { getByText } = renderShadowMenu(onOpenChange);

        fireEvent.wheel(getByText('Item 1'));

        expect(onOpenChange).not.toHaveBeenCalled();
      });

      it('closes on wheel elsewhere in the same shadow root', () => {
        const onOpenChange = jest.fn();
        renderShadowMenu(onOpenChange);

        fireEvent.wheel(sibling);

        expect(onOpenChange).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ open: false, type: 'scrollOutside' }),
        );
      });

      it('closes on wheel outside the shadow root', () => {
        const onOpenChange = jest.fn();
        renderShadowMenu(onOpenChange);

        fireEvent.wheel(document.body);

        expect(onOpenChange).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ open: false, type: 'scrollOutside' }),
        );
      });
    });
  });
});
