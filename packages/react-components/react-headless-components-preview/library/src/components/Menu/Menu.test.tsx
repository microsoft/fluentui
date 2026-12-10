import * as React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { createPortal } from 'react-dom';
import userEvent from '@testing-library/user-event';
import { Menu } from './Menu';
import { MenuTrigger } from './MenuTrigger/MenuTrigger';
import { MenuPopover } from './MenuPopover/MenuPopover';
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
import { Tooltip } from '../Tooltip/Tooltip';
import { isConformant } from '../../testing/isConformant';
import { isPopoverOpen } from '../../hooks/top-layer/utils';

describe('Menu', () => {
  isConformant({
    Component: Menu,
    displayName: 'Menu',
    disabledTests: [
      // Menu does not render DOM elements
      'component-handles-ref',
      'component-has-root-ref',
      'component-handles-classname',
      'component-has-static-classnames-object',
      'consistent-callback-args',
      'make-styles-overrides-win',
    ],
    requiredProps: {
      // Open, so the axe audit covers the popover, list and items, not only the trigger.
      defaultOpen: true,
      children: [
        <MenuTrigger key="trigger">
          <button>Trigger</button>
        </MenuTrigger>,
        <MenuPopover key="popover">
          <MenuList>
            <MenuItem>Item</MenuItem>
          </MenuList>
        </MenuPopover>,
      ],
    },
  });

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

      it('reconciles the listeners when the open popover moves into another closed shadow root', () => {
        const otherHost = document.createElement('div');
        document.body.appendChild(otherHost);
        const otherRoot = otherHost.attachShadow({ mode: 'closed' });
        const otherSibling = document.createElement('div');
        otherRoot.append(otherSibling);
        const onOpenChange = jest.fn();
        const InRoot = ({ root, children }: { root: ShadowRoot | HTMLElement; children: React.ReactNode }) =>
          createPortal(children, root);
        const renderIn = (root: ShadowRoot | HTMLElement, key: string) => (
          <Menu defaultOpen closeOnScroll onOpenChange={onOpenChange}>
            <MenuTrigger>
              <button>Trigger</button>
            </MenuTrigger>
            <InRoot root={root} key={key}>
              <MenuPopover>
                <MenuList>
                  <MenuItem>Item {key}</MenuItem>
                </MenuList>
              </MenuPopover>
            </InRoot>
          </Menu>
        );

        try {
          const { rerender } = render(renderIn(container, 'a'), { container });
          rerender(renderIn(otherRoot, 'b'));
          const item = otherRoot.querySelector('[role="menuitem"]')!;
          expect(item).toHaveTextContent('Item b');

          fireEvent.wheel(item);
          expect(onOpenChange).not.toHaveBeenCalled();

          fireEvent.wheel(otherSibling);
          expect(onOpenChange).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ open: false, type: 'scrollOutside' }),
          );
        } finally {
          otherHost.remove();
        }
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

  describe('initial focus', () => {
    const flush = () =>
      act(
        () =>
          new Promise<void>(resolve => {
            setTimeout(resolve, 20);
          }),
      );

    // These run against the popover polyfill, which moves focus to the first focusable descendant on show, where
    // browsers only focus `autofocus`.
    it('focuses the first enabled item when opened by click', async () => {
      const { getByRole, getByText } = render(
        <Menu>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem disabled>Disabled</MenuItem>
              <MenuItem>Enabled</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );

      fireEvent.click(getByRole('button'));

      await waitFor(() => expect(getByText('Enabled').closest('[role="menuitem"]')).toHaveFocus());
    });

    it('does not move focus into a menu opened by hover', async () => {
      const { getByRole, queryByRole } = render(
        <Menu openOnHover hoverDelay={0}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      const trigger = getByRole('button');
      trigger.focus();

      fireEvent.mouseMove(trigger);
      await waitFor(() => expect(queryByRole('menuitem')).not.toBeNull());
      await flush();

      expect(trigger).toHaveFocus();
    });

    it('does not move focus into a root menu opened by hover on a page without focus', async () => {
      const { getByRole, queryByRole } = render(
        <Menu openOnHover hoverDelay={0}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      (document.activeElement as HTMLElement | null)?.blur();
      expect(document.activeElement).toBe(document.body);

      fireEvent.mouseMove(getByRole('button'));
      await waitFor(() => expect(queryByRole('menuitem')).not.toBeNull());
      await flush();

      expect(getByRole('menu').closest('[popover]')).not.toContainElement(document.activeElement as HTMLElement);
      expect(queryByRole('menuitem')).not.toHaveFocus();
    });

    it('does not leave focus on a focusable SVG in a root menu opened by hover on a page without focus', async () => {
      const { getByRole, getByTestId, queryByRole } = render(
        <Menu openOnHover hoverDelay={0}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <svg tabIndex={0} data-testid="svg" />
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      (document.activeElement as HTMLElement | null)?.blur();

      fireEvent.mouseMove(getByRole('button'));
      await waitFor(() => expect(queryByRole('menuitem')).not.toBeNull());
      await flush();

      expect(document.activeElement).not.toBe(getByTestId('svg'));
      expect(document.activeElement).toBe(document.body);
    });

    it('moves focus into a root menu opened by hover on ArrowDown from the trigger', async () => {
      const { getByRole, getByText, queryAllByRole } = render(
        <Menu openOnHover hoverDelay={0}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem disabled>Disabled</MenuItem>
              <MenuItem>Enabled</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      const trigger = getByRole('button');
      trigger.focus();

      fireEvent.mouseMove(trigger);
      await waitFor(() => expect(queryAllByRole('menuitem')).toHaveLength(2));
      await flush();
      expect(trigger).toHaveFocus();

      fireEvent.keyDown(trigger, { key: 'ArrowDown' });

      expect(getByText('Enabled').closest('[role="menuitem"]')).toHaveFocus();
    });

    it('marks only enabled items of every variant as focusgroup starts', () => {
      const { getByText } = render(
        <Menu defaultOpen>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem disabled>Disabled item</MenuItem>
              <MenuItem>Item</MenuItem>
              <MenuItemCheckbox name="c" value="c">
                Checkbox
              </MenuItemCheckbox>
              <MenuItemCheckbox name="c" value="d" disabled>
                Disabled checkbox
              </MenuItemCheckbox>
              <MenuItemRadio name="r" value="r">
                Radio
              </MenuItemRadio>
              <MenuItemRadio name="r" value="s" disabled>
                Disabled radio
              </MenuItemRadio>
              <MenuItemSwitch name="s" value="s">
                Switch
              </MenuItemSwitch>
              <MenuItemSwitch name="s" value="t" disabled>
                Disabled switch
              </MenuItemSwitch>
              <MenuItemLink href="#link">Link</MenuItemLink>
              <MenuItemLink href="#link" disabled>
                Disabled link
              </MenuItemLink>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      const item = (text: string) => getByText(text).closest('[role^="menuitem"]');

      for (const text of ['Item', 'Checkbox', 'Radio', 'Switch', 'Link']) {
        expect(item(text)).toHaveAttribute('focusgroupstart');
        expect(item(`Disabled ${text.toLowerCase()}`)).not.toHaveAttribute('focusgroupstart');
      }
    });
  });

  const dispatchPointer = (target: Element, type: string, buttons: number, button = 0, pointerId?: number) =>
    act(() => {
      // jsdom has no PointerEvent; a MouseEvent carries the same `button` and `buttons`.
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, composed: true, button, buttons });
      if (pointerId !== undefined) {
        Object.defineProperty(event, 'pointerId', { value: pointerId });
      }
      target.dispatchEvent(event);
    });

  describe('close reason', () => {
    it('reports Escape outside the menu as a keyboard close', async () => {
      const onOpenChange = jest.fn();
      const { queryByRole } = render(
        <Menu defaultOpen onOpenChange={onOpenChange}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      await waitFor(() => expect(queryByRole('menuitem')).toHaveFocus());

      document.body.focus();
      fireEvent.keyDown(document.body, { key: 'Escape' });

      await waitFor(() =>
        expect(onOpenChange).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ open: false, type: 'menuPopoverKeyDown' }),
        ),
      );
    });

    it('reports a browser Escape close with the same React-shaped keyboard event in both arguments', async () => {
      const onOpenChange = jest.fn();
      const { queryByRole } = render(
        <Menu defaultOpen onOpenChange={onOpenChange}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      await waitFor(() => expect(queryByRole('menuitem')).toHaveFocus());

      document.body.focus();
      fireEvent.keyDown(document.body, { key: 'Escape' });

      await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
      const [event, data] = onOpenChange.mock.calls[0];
      expect(data.type).toBe('menuPopoverKeyDown');
      expect(event).toBe(data.event);
      expect(data.event.key).toBe('Escape');
      expect(data.event.nativeEvent).toBeInstanceOf(KeyboardEvent);
      expect(data.event.isDefaultPrevented()).toBe(data.event.nativeEvent.defaultPrevented);
      expect(data.event.isPropagationStopped()).toBe(false);
    });

    it('does not report a prevented Escape for a later unrelated close', async () => {
      const onOpenChange = jest.fn();
      const { getByRole } = render(
        <Menu defaultOpen onOpenChange={onOpenChange}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem
                onKeyDown={e => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                Item
              </MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      const item = getByRole('menuitem');
      await waitFor(() => expect(item).toHaveFocus());
      const popover = getByRole('menu').closest<HTMLElement>('[popover]')!;

      fireEvent.keyDown(item, { key: 'Escape' });
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(isPopoverOpen(popover)).toBe(true);

      act(() => popover.hidePopover());

      await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
      const [event, data] = onOpenChange.mock.calls[0];
      expect(data).toMatchObject({ open: false, type: 'clickOutside' });
      expect(data.event.type).not.toBe('keydown');
      expect(event).toBe(data.event);
    });

    it('does not report an Escape from an earlier event turn for a later unrelated close', async () => {
      const onOpenChange = jest.fn();
      const { getByRole } = render(
        <>
          <input aria-label="Outside" onKeyDown={e => e.stopPropagation()} />
          <Menu defaultOpen onOpenChange={onOpenChange}>
            <MenuTrigger>
              <button>Trigger</button>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem>Item</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        </>,
      );
      const popover = getByRole('menu').closest<HTMLElement>('[popover]')!;
      await waitFor(() => expect(getByRole('menuitem')).toHaveFocus());

      // An Escape the page handled without preventing it: it stopped it before the browser (the polyfill listens on the
      // document), so it didn't close the menu.
      const outside = getByRole('textbox');
      outside.focus();
      const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      act(() => {
        outside.dispatchEvent(escape);
      });
      expect(escape.defaultPrevented).toBe(false);
      await act(
        () =>
          new Promise<void>(resolve => {
            setTimeout(resolve, 0);
          }),
      );
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(isPopoverOpen(popover)).toBe(true);

      act(() => popover.hidePopover());

      await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
      expect(onOpenChange.mock.calls[0][1]).toMatchObject({ open: false, type: 'clickOutside' });
    });

    it('reports a close without user input as a click outside with a blank mouse event', async () => {
      const onOpenChange = jest.fn();
      const { getByRole } = render(
        <Menu defaultOpen onOpenChange={onOpenChange}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      const popover = getByRole('menu').closest<HTMLElement>('[popover]')!;
      await waitFor(() => expect(getByRole('menuitem')).toHaveFocus());

      act(() => popover.hidePopover());

      await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
      const [event, data] = onOpenChange.mock.calls[0];
      expect(data).toMatchObject({ open: false, type: 'clickOutside' });
      expect(event).toBe(data.event);
      expect(data.event).toBeInstanceOf(MouseEvent);
      expect(data.event.getModifierState('Shift')).toBe(false);
      expect(data.event.button).toBe(0);
    });

    it.each(['open', 'closed'] as const)(
      'reports Escape outside a menu in a shadow root (%s) as a keyboard close',
      async mode => {
        const onOpenChange = jest.fn();
        const { container } = render(<div />);
        const root = container.firstElementChild!.attachShadow({ mode });
        render(
          createPortal(
            <Menu defaultOpen onOpenChange={onOpenChange}>
              <MenuTrigger>
                <button>Trigger</button>
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  <MenuItem>Item</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>,
            root,
          ),
        );
        const item = root.querySelector('[role="menuitem"]');
        await waitFor(() => expect(root.activeElement).toBe(item));

        document.body.focus();
        fireEvent.keyDown(document.body, { key: 'Escape' });

        await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
        expect(onOpenChange.mock.calls[0][1]).toMatchObject({ open: false, type: 'menuPopoverKeyDown' });
      },
    );

    it('reports an outside press as a click outside with the pointer event', async () => {
      const onOpenChange = jest.fn();
      const { getByRole } = render(
        <>
          <button>Outside</button>
          <Menu defaultOpen onOpenChange={onOpenChange}>
            <MenuTrigger>
              <button>Trigger</button>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem>Item</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        </>,
      );
      const outside = getByRole('button', { name: 'Outside' });
      const popover = getByRole('menu').closest<HTMLElement>('[popover]')!;

      // The polyfill light dismisses only on trusted events, so the press is recorded and the browser close simulated.
      dispatchPointer(outside, 'pointerdown', 1);
      act(() => popover.hidePopover());

      await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
      const [, data] = onOpenChange.mock.calls[0];
      expect(data).toMatchObject({ open: false, type: 'clickOutside' });
      expect(data.event.type).toBe('pointerdown');
    });

    it.each(['pointercancel', 'pointerup'])(
      'does not report an outside press that ended with %s without closing the menu for a later close',
      async endType => {
        const onOpenChange = jest.fn();
        const { getByRole } = render(
          <>
            <button>Outside</button>
            <Menu defaultOpen onOpenChange={onOpenChange}>
              <MenuTrigger>
                <button>Trigger</button>
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  <MenuItem>Item</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </>,
        );
        const outside = getByRole('button', { name: 'Outside' });
        const popover = getByRole('menu').closest<HTMLElement>('[popover]')!;

        dispatchPointer(outside, 'pointerdown', 1);
        dispatchPointer(outside, endType, 0);
        // A released press is forgotten once the task of its release, where the browser light dismisses, ends
        await act(
          () =>
            new Promise<void>(resolve => {
              setTimeout(resolve, 0);
            }),
        );
        act(() => popover.hidePopover());

        await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
        const [, data] = onOpenChange.mock.calls[0];
        expect(data).toMatchObject({ open: false, type: 'clickOutside' });
        expect(data.event.type).not.toBe('pointerdown');
        expect(data.event.target).not.toBe(outside);
      },
    );

    it('keeps an outside press when another pointer is cancelled', async () => {
      const onOpenChange = jest.fn();
      const { getByRole } = render(
        <>
          <button>Outside</button>
          <Menu defaultOpen onOpenChange={onOpenChange}>
            <MenuTrigger>
              <button>Trigger</button>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem>Item</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        </>,
      );
      const outside = getByRole('button', { name: 'Outside' });
      const popover = getByRole('menu').closest<HTMLElement>('[popover]')!;

      dispatchPointer(outside, 'pointerdown', 1, 0, 1);
      dispatchPointer(outside, 'pointercancel', 0, 0, 2);
      act(() => popover.hidePopover());

      await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
      const [, data] = onOpenChange.mock.calls[0];
      expect(data).toMatchObject({ open: false, type: 'clickOutside' });
      expect(data.event.type).toBe('pointerdown');
    });
  });

  describe('openOnContext', () => {
    const renderContextMenu = (trigger: React.ComponentProps<typeof MenuTrigger>['children']) => {
      const onOpenChange = jest.fn();
      const view = render(
        <Menu openOnContext onOpenChange={onOpenChange}>
          <MenuTrigger>{trigger}</MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>,
      );
      return { ...view, onOpenChange, opens: () => onOpenChange.mock.calls.filter(([, data]) => data.open).length };
    };

    it('opens on release when contextmenu fires on release (Windows)', () => {
      const { getByRole, opens } = renderContextMenu(<button>Trigger</button>);
      const trigger = getByRole('button');

      dispatchPointer(trigger, 'pointerdown', 2, 2);
      dispatchPointer(trigger, 'pointerup', 0, 2);
      fireEvent.contextMenu(trigger, { button: 2 });

      expect(opens()).toBe(1);
    });

    it('waits for the release when contextmenu fires on press (macOS), once per release', () => {
      const { getByRole, opens } = renderContextMenu(<button>Trigger</button>);
      const trigger = getByRole('button');

      dispatchPointer(trigger, 'pointerdown', 2, 2);
      fireEvent.contextMenu(trigger, { button: 2 });
      fireEvent.contextMenu(trigger, { button: 2 });
      expect(opens()).toBe(0);

      dispatchPointer(trigger, 'pointerup', 0, 2);
      expect(opens()).toBe(1);

      dispatchPointer(trigger, 'pointerup', 0, 2);
      expect(opens()).toBe(1);
    });

    it('does not open on an unrelated release after the pending press is cancelled', () => {
      const { getByRole, opens } = renderContextMenu(<button>Trigger</button>);
      const trigger = getByRole('button');

      dispatchPointer(trigger, 'pointerdown', 2, 2);
      fireEvent.contextMenu(trigger, { button: 2 });
      dispatchPointer(trigger, 'pointercancel', 0, 2);

      dispatchPointer(document.body, 'pointerdown', 1, 0);
      dispatchPointer(document.body, 'pointerup', 0, 0);

      expect(opens()).toBe(0);
    });

    it('waits for the release of the pointer that pressed, not of another one', () => {
      const { getByRole, opens } = renderContextMenu(<button>Trigger</button>);
      const trigger = getByRole('button');

      dispatchPointer(trigger, 'pointerdown', 2, 2, 1);
      fireEvent.contextMenu(trigger, { button: 2 });
      dispatchPointer(document.body, 'pointerup', 0, 0, 2);
      expect(opens()).toBe(0);

      dispatchPointer(trigger, 'pointercancel', 0, 0, 2);
      dispatchPointer(trigger, 'pointerup', 0, 2, 1);
      expect(opens()).toBe(1);
    });

    it('does not open on the pending release once openOnContext is turned off', () => {
      const onOpenChange = jest.fn();
      const Example = ({ openOnContext }: { openOnContext: boolean }) => (
        <Menu openOnContext={openOnContext} onOpenChange={onOpenChange}>
          <MenuTrigger>
            <button>Trigger</button>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem>Item</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      );
      const { getByRole, rerender } = render(<Example openOnContext />);
      const trigger = getByRole('button');

      dispatchPointer(trigger, 'pointerdown', 2, 2);
      fireEvent.contextMenu(trigger, { button: 2 });
      rerender(<Example openOnContext={false} />);
      dispatchPointer(trigger, 'pointerup', 0, 2);

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('does not open after unmounting with a pending release', () => {
      const { getByRole, opens, unmount } = renderContextMenu(<button>Trigger</button>);
      const trigger = getByRole('button');

      dispatchPointer(trigger, 'pointerdown', 2, 2);
      fireEvent.contextMenu(trigger, { button: 2 });
      unmount();
      dispatchPointer(document.body, 'pointerup', 0, 2);

      expect(opens()).toBe(0);
    });

    it('ignores a context menu on a disabled trigger', () => {
      const { getByRole, opens } = renderContextMenu(
        <div role="button" aria-disabled="true">
          <span>Trigger</span>
        </div>,
      );

      fireEvent.contextMenu(getByRole('button').firstElementChild!);

      expect(opens()).toBe(0);
    });

    it('calls the onContextMenu of a render function child and opens', () => {
      const onContextMenu = jest.fn();
      const { getByRole, opens } = renderContextMenu(triggerProps => (
        <button
          {...triggerProps}
          onContextMenu={(event: React.MouseEvent<HTMLButtonElement & HTMLAnchorElement & HTMLDivElement>) => {
            onContextMenu();
            triggerProps.onContextMenu?.(event);
          }}
        >
          Trigger
        </button>
      ));

      fireEvent.contextMenu(getByRole('button'));

      expect(onContextMenu).toHaveBeenCalledTimes(1);
      expect(opens()).toBe(1);
    });

    describe('through a nested trigger such as a Tooltip', () => {
      it('waits for the release and calls the trigger onContextMenu once', () => {
        const consumerOnContextMenu = jest.fn();
        const { getByRole, onOpenChange, opens } = renderContextMenu(
          <Tooltip content="Tip" relationship="description">
            <button onContextMenu={consumerOnContextMenu}>Trigger</button>
          </Tooltip>,
        );
        const trigger = getByRole('button');

        dispatchPointer(trigger, 'pointerdown', 2, 2);
        fireEvent.contextMenu(trigger, { button: 2, clientX: 10, clientY: 20 });
        expect(consumerOnContextMenu).toHaveBeenCalledTimes(1);
        expect(opens()).toBe(0);
        expect(trigger.hasAttribute('data-open')).toBe(false);

        dispatchPointer(trigger, 'pointerup', 0, 2);
        expect(opens()).toBe(1);
        expect(onOpenChange.mock.calls[0][1].event).toMatchObject({ type: 'contextmenu', clientX: 10, clientY: 20 });
        expect(trigger.getAttribute('data-open')).toBe('');
        expect(consumerOnContextMenu).toHaveBeenCalledTimes(1);
      });

      it('ignores a context menu on a disabled trigger', () => {
        const { getByRole, opens } = renderContextMenu(
          <Tooltip content="Tip" relationship="description">
            <button disabled>Trigger</button>
          </Tooltip>,
        );
        const trigger = getByRole('button');

        dispatchPointer(trigger, 'pointerdown', 2, 2);
        fireEvent.contextMenu(trigger, { button: 2 });
        dispatchPointer(trigger, 'pointerup', 0, 2);

        expect(opens()).toBe(0);
      });
    });

    it('opens from a context menu event of another realm', () => {
      const iframe = document.createElement('iframe');
      document.body.appendChild(iframe);
      const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      try {
        const { getByRole, opens } = renderContextMenu(<button>Trigger</button>);
        const IframeMouseEvent = (iframe.contentWindow as unknown as typeof globalThis).MouseEvent;

        act(() => {
          getByRole('button').dispatchEvent(
            new IframeMouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 20 }),
          );
        });

        expect(opens()).toBe(1);
        expect(error).not.toHaveBeenCalledWith(expect.stringContaining('contextTarget'));
      } finally {
        error.mockRestore();
        iframe.remove();
      }
    });
  });
});
