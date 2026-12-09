import * as React from 'react';
import { act, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommandBar } from './CommandBar';
import { MeasuredContext } from '../../ResizeGroup';
import type { IButton } from '../../Button';
import type { IContextualMenuRenderItem } from '../../ContextualMenu';
import type { ITooltipHost } from '../../Tooltip';
import type { ICommandBar, ICommandBarItemProps, ICommandBarProps } from './CommandBar.types';
import { isConformant } from '../../common/isConformant';
import { resetIds } from '../../Utilities';
import type { IContextualMenuItem } from '../../ContextualMenu';
import type { ICommandBar, ICommandBarItemProps } from './CommandBar.types';

describe('CommandBar', () => {
  beforeEach(() => {
    resetIds();
  });

  afterEach(() => {
    if ((setTimeout as any).mock) {
      jest.useRealTimers();
    }
  });

  it('renders commands correctly', () => {
    const { container } = render(
      <CommandBar
        items={[
          { key: '1', text: 'asdf' },
          { key: '2', text: 'asdf' },
        ]}
        className={'TestClassName'}
      />,
    );
    expect(container).toMatchSnapshot();
  });

  it('renders empty farItems correctly', () => {
    const { container } = render(
      <CommandBar
        items={[
          { key: '1', text: 'asdf' },
          { key: '2', text: 'asdf' },
        ]}
        farItems={[]}
      />,
    );
    expect(container).toMatchSnapshot();
  });

  isConformant({
    Component: CommandBar,
    displayName: 'CommandBar',
    // Problem: Ref is not supported
    // Solution: Convert to FunctionComponent and support using forwardRef
    disabledTests: ['component-has-root-ref', 'component-handles-ref'],
  });

  it('opens a menu with IContextualMenuItem.subMenuProps.items property', () => {
    jest.useFakeTimers();

    const { getByRole } = render(
      <CommandBar
        items={[
          {
            text: 'TestText 1',
            key: 'TestKey1',
            className: 'MenuItem',
            subMenuProps: {
              items: [
                {
                  text: 'SubmenuText 1',
                  key: 'SubmenuKey1',
                  className: 'SubMenuClass',
                },
              ],
            },
          },
        ]}
      />,
    );
    //Initial rendering of component is "hidden" while measurements are made
    // therefore we need to wait a bit before getting roles.
    act(() => {
      jest.runAllTimers();
    });

    const menuItem = getByRole('menuitem');
    userEvent.click(menuItem);
    expect(getByRole('menu')).toBeTruthy();
  });

  it('passes event and item to button onClick callbacks', () => {
    jest.useFakeTimers();

    let testValue: IContextualMenuItem | undefined;

    const itemData: IContextualMenuItem = {
      text: 'TestText 1',
      key: 'TestKey1',
      className: 'MenuItem',
      data: {
        foo: 'bar',
      },
      onClick: (ev, item) => {
        testValue = item;
      },
    };

    const { getByRole } = render(<CommandBar items={[itemData]} />);

    //Initial rendering of component is "hidden" while measurements are made
    // therefore we need to wait a bit before getting roles.
    act(() => {
      jest.runAllTimers();
    });

    const menuItem = getByRole('menuitem');
    userEvent.click(menuItem);
    expect(testValue).toEqual(itemData);
  });

  describe('focus() and refs after the bar has measured its items in a hidden copy', () => {
    // jsdom has no layout. The mock below makes every button 100px wide, and each test sets the width of the bar.
    const buttonWidth = 100;
    let barWidth: number;
    const commandBar = React.createRef<ICommandBar>();
    const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect;
    let offsetParent: jest.SpyInstance;

    // A measurement pass ends in a render that schedules the next pass, and focus() moves the focus in the next
    // frame, so run the timers until none are left.
    const runAllTimers = () => {
      for (let pass = 0; pass < 20 && jest.getTimerCount() > 0; pass++) {
        act(() => {
          jest.runAllTimers();
        });
      }
      expect(jest.getTimerCount()).toBe(0);
    };
    const renderBar = (items: ICommandBarItemProps[], props: Partial<ICommandBarProps> = {}) => {
      render(<CommandBar componentRef={commandBar} items={items} {...props} />);
      runAllTimers();
    };
    const getButtonsInBar = () =>
      Array.from(document.querySelectorAll<HTMLElement>('[data-automation-id="visibleContent"] button'));
    const getOverflowButton = () =>
      document.querySelector<HTMLElement>('[data-automation-id="visibleContent"] .ms-CommandBar-overflowButton');
    // The text of the item buttons that the bar shows, without the overflow button.
    const getItemsInBar = () =>
      getButtonsInBar()
        .filter(button => button !== getOverflowButton())
        .map(button => button.textContent);
    // Makes the bar 100px narrower, as a smaller window does. The bar moves items into the overflow menu and
    // measures the items that are left in a hidden copy, next to the items on screen. Then it removes the copy.
    const narrowBar = () => {
      barWidth -= 100;
      act(() => {
        commandBar.current!.remeasure();
      });
      runAllTimers();
    };

    beforeEach(() => {
      jest.useFakeTimers();
      barWidth = 350;
      Element.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
        let width = 0;
        if (this.style.position === 'fixed' && this.style.visibility === 'hidden') {
          // The hidden div in which the ResizeGroup of the bar measures the items.
          width = this.querySelectorAll('button').length * buttonWidth;
        } else if (this.firstElementChild?.lastElementChild?.getAttribute('data-automation-id') === 'visibleContent') {
          // The root of the ResizeGroup, which gives the available space.
          width = barWidth;
        }
        return { width, height: 0, top: 0, right: width, bottom: 0, left: 0, x: 0, y: 0 } as DOMRect;
      };
      // jsdom has no layout, so focus() treats every element as hidden unless it has an offsetParent.
      offsetParent = jest
        .spyOn(HTMLElement.prototype, 'offsetParent', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return this.parentElement;
        });
    });

    afterEach(() => {
      Element.prototype.getBoundingClientRect = originalGetBoundingClientRect;
      offsetParent.mockRestore();
    });

    it('keeps focus() working', () => {
      renderBar([
        { key: '1', text: 'First' },
        { key: '2', text: 'Second' },
        { key: '3', text: 'Third' },
      ]);
      expect(getItemsInBar()).toEqual(['First', 'Second', 'Third']);

      act(() => {
        commandBar.current!.focus();
      });
      runAllTimers();
      expect(document.activeElement).toBe(getButtonsInBar()[0]);
      act(() => {
        (document.activeElement as HTMLElement).blur();
      });
      expect(document.activeElement).toBe(document.body);

      narrowBar();
      expect(getItemsInBar()).toEqual(['First']);

      act(() => {
        commandBar.current!.focus();
      });
      runAllTimers();
      expect(document.activeElement).toBe(getButtonsInBar()[0]);
    });

    it('keeps the componentRef of an item and of a far item', () => {
      const firstRef = React.createRef<IContextualMenuRenderItem>();
      const farRef = React.createRef<IContextualMenuRenderItem>();
      barWidth = 450;
      renderBar(
        [
          { key: '1', text: 'First', componentRef: firstRef },
          { key: '2', text: 'Second' },
          { key: '3', text: 'Third' },
        ],
        { farItems: [{ key: 'far', text: 'Far', componentRef: farRef }] },
      );
      expect(getItemsInBar()).toEqual(['First', 'Second', 'Third', 'Far']);
      expect(firstRef.current).not.toBeNull();
      expect(farRef.current).not.toBeNull();

      narrowBar();
      expect(getItemsInBar()).toEqual(['First', 'Far']);

      expect(firstRef.current).not.toBeNull();
      expect(farRef.current).not.toBeNull();
    });

    it('calls a callback componentRef of an item only for the button on screen', () => {
      const refCalls: (IContextualMenuRenderItem | null)[] = [];
      const componentRef = (ref: IContextualMenuRenderItem | null) => {
        refCalls.push(ref);
      };
      renderBar([
        { key: '1', text: 'First', componentRef },
        { key: '2', text: 'Second' },
        { key: '3', text: 'Third' },
      ]);
      expect(refCalls).toHaveLength(1);
      expect(refCalls[0]).not.toBeNull();

      narrowBar();
      expect(getItemsInBar()).toEqual(['First']);

      // A hidden copy that takes the ref calls it with its own button and then with null.
      expect(refCalls).toHaveLength(1);
    });

    it('keeps the elementRef of an item and the refs of the overflow button', () => {
      const itemElementRef = React.createRef<HTMLElement>();
      const overflowButtonRef = React.createRef<IButton>();
      const overflowElementRef = React.createRef<HTMLElement>();
      renderBar(
        [
          { key: '1', text: 'First', elementRef: itemElementRef },
          { key: '2', text: 'Second' },
        ],
        {
          overflowItems: [{ key: 'more', text: 'More' }],
          overflowButtonProps: { componentRef: overflowButtonRef, elementRef: overflowElementRef },
        },
      );
      expect(getItemsInBar()).toEqual(['First', 'Second']);
      expect(getOverflowButton()).not.toBeNull();
      expect(itemElementRef.current).toBe(getButtonsInBar()[0]);
      expect(overflowButtonRef.current).not.toBeNull();
      expect(overflowElementRef.current).toBe(getOverflowButton());

      narrowBar();
      expect(getItemsInBar()).toEqual(['First']);

      expect(itemElementRef.current).toBe(getButtonsInBar()[0]);
      expect(overflowButtonRef.current).not.toBeNull();
      expect(overflowElementRef.current).toBe(getOverflowButton());
    });

    it('keeps the componentRef of the tooltip host of an icon-only item', () => {
      const tooltipHostRef = React.createRef<ITooltipHost>();
      renderBar([
        { key: '1', text: 'First', iconOnly: true, tooltipHostProps: { componentRef: tooltipHostRef } },
        { key: '2', text: 'Second' },
        { key: '3', text: 'Third' },
      ]);
      expect(getButtonsInBar()).toHaveLength(3);
      expect(tooltipHostRef.current).not.toBeNull();

      narrowBar();
      // The icon-only item and the overflow button.
      expect(getButtonsInBar()).toHaveLength(2);

      expect(tooltipHostRef.current).not.toBeNull();
    });

    it('gives a custom renderer the item itself in the hidden copy too, with the members of its class', () => {
      const renders: { item: ICommandBarItemProps; isMeasured: boolean }[] = [];
      class LabeledItem implements ICommandBarItemProps {
        [propertyName: string]: any;
        public componentRef = React.createRef<IContextualMenuRenderItem>();

        constructor(public key: string, public text: string) {}

        public label(): string {
          return `${this.text} label`;
        }

        public onRender = (item: ICommandBarItemProps) => (
          <MeasuredContext.Consumer>
            {({ isMeasured }) => {
              renders.push({ item, isMeasured });
              return <button>{(item as LabeledItem).label()}</button>;
            }}
          </MeasuredContext.Consumer>
        );
      }
      const first = new LabeledItem('1', 'First');
      renderBar([first, { key: '2', text: 'Second' }, { key: '3', text: 'Third' }]);
      expect(getItemsInBar()).toEqual(['First label', 'Second', 'Third']);

      narrowBar();
      expect(getItemsInBar()).toEqual(['First label']);

      // The item was rendered in the hidden copy too, and every render got the object that the application made.
      expect(renders.some(({ isMeasured }) => isMeasured)).toBe(true);
      expect(renders.every(({ item }) => item === first)).toBe(true);
    });

    it('lets a custom renderer keep its ref out of the hidden copy with MeasuredContext', () => {
      const buttonRef = React.createRef<HTMLButtonElement>();
      const onRender = (item: ICommandBarItemProps) => (
        <MeasuredContext.Consumer>
          {({ isMeasured }) => <button ref={isMeasured ? undefined : buttonRef}>{item.text}</button>}
        </MeasuredContext.Consumer>
      );
      renderBar([
        { key: '1', text: 'First', onRender },
        { key: '2', text: 'Second' },
        { key: '3', text: 'Third' },
      ]);
      expect(buttonRef.current).toBe(getButtonsInBar()[0]);

      narrowBar();
      expect(getItemsInBar()).toEqual(['First']);

      expect(buttonRef.current).toBe(getButtonsInBar()[0]);
    });
  });

  it('keeps menu open after update if item is still present', () => {
    jest.useFakeTimers();

    const items = [
      {
        text: 'TestText 1',
        key: 'TestKey1',
        subMenuProps: {
          items: [
            {
              text: 'SubmenuText 1',
              key: 'SubmenuKey1',
              className: 'SubMenuClass',
            },
          ],
        },
      },
    ];
    const { getByRole, rerender } = render(<CommandBar items={items} />);

    //Initial rendering of component is "hidden" while measurements are made
    // therefore we need to wait a bit before getting roles.
    act(() => {
      jest.runAllTimers();
    });

    const menuItem = getByRole('menuitem');
    userEvent.click(menuItem);

    // Make sure the menu is open before the re-render
    expect(getByRole('menu')).toBeTruthy();

    // Update the props, and re-render
    items.push({
      text: 'Test Key 2',
      key: 'TestKey2',
      subMenuProps: { items: [{ text: 'SubmenuText 2', key: 'SubmenuKey2', className: 'SubmenuClass' }] },
    });
    rerender(<CommandBar items={items} />);

    act(() => {
      jest.runAllTimers();
    });

    // Make sure the menu is still open after the re-render
    expect(getByRole('menu')).toBeTruthy();
  });

  it('closes menu after update if item is no longer present', () => {
    jest.useFakeTimers();

    const items = [
      {
        text: 'TestText 1',
        key: 'TestKey1',
        subMenuProps: {
          items: [
            {
              text: 'SubmenuText 1',
              key: 'SubmenuKey1',
              className: 'SubMenuClass',
            },
          ],
        },
      },
    ];

    const { getByRole, queryByRole, rerender } = render(<CommandBar items={items} />);

    //Initial rendering of component is "hidden" while measurements are made
    // therefore we need to wait a bit before getting roles.
    act(() => {
      jest.runAllTimers();
    });

    const menuItem = getByRole('menuitem');
    userEvent.click(menuItem);

    // Make sure the menu is open before the re-render
    expect(getByRole('menu')).toBeTruthy();

    // Update the props, and re-render
    rerender(<CommandBar items={[]} />);

    act(() => {
      jest.runAllTimers();
    });

    // Make sure the menu is still open after the re-render
    expect(queryByRole('menu')).toBeNull();
  });

  it('passes overflowButton menuProps to the menu, and prepend menuProps.items to top of overflow', () => {
    jest.useFakeTimers();

    const items = [
      {
        name: 'Text1',
        key: 'Key1',
      },
    ];

    const overFlowItems = [
      {
        name: 'Text2',
        key: 'Key2',
      },
    ];

    const { getByRole, getAllByRole } = render(
      <CommandBar
        overflowButtonProps={{
          menuProps: {
            items: [{ name: 'Text3', key: 'Key3' }],
            className: 'customMenuClass',
          },
        }}
        overflowItems={overFlowItems}
        items={items}
      />,
    );

    //Initial rendering of component is "hidden" while measurements are made
    // therefore we need to wait a bit before getting roles.
    act(() => {
      jest.runAllTimers();
    });

    const overflowMenuButton = getAllByRole('menuitem')[1];
    userEvent.click(overflowMenuButton);

    const overfowItems = within(getByRole('menu')).getAllByRole('menuitem');

    expect(overfowItems).toHaveLength(2);
    expect(overfowItems[0].textContent).toEqual('Text3');
    expect(overfowItems[1].textContent).toEqual('Text2');
    expect(getByRole('menu').querySelectorAll('.customMenuClass')!.length).toEqual(1);
  });

  it('updates menu after update if item is still present', () => {
    jest.useFakeTimers();

    const items = (subMenuItemClassName: string) => [
      {
        name: 'TestText 1',
        key: 'TestKey1',
        subMenuProps: {
          items: [
            {
              name: 'SubmenuText 1',
              key: 'SubmenuKey1',
              className: subMenuItemClassName,
            },
          ],
        },
      },
    ];

    const { getByRole, rerender } = render(<CommandBar items={items('SubMenuClass')} />);

    //Initial rendering of component is "hidden" while measurements are made
    // therefore we need to wait a bit before getting roles.
    act(() => {
      jest.runAllTimers();
    });

    const menuItem = getByRole('menuitem');

    userEvent.click(menuItem);

    // Make sure the menu is open before the re-render
    expect(getByRole('menu')).toBeTruthy();

    // Update the props, and re-render
    rerender(<CommandBar items={items('SubMenuClassUpdate')} />);

    act(() => {
      jest.runAllTimers();
    });

    // Make sure the menu is still open after the re-render
    expect(getByRole('menu').querySelector('.SubMenuClassUpdate')).toBeTruthy();
  });

  describe('cacheKey and the measurements of the items', () => {
    // jsdom has no layout, so each test sets the width of one button and of the bar.
    let buttonWidth: number;
    let barWidth: number;
    // Inside display: none nothing has a size.
    let isBarHidden: boolean;
    const commandBar = React.createRef<ICommandBar>();
    const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect;

    // A measurement pass ends in a render that schedules the next pass, so run the timers until none are left.
    const runAllTimers = () => {
      for (let pass = 0; pass < 20 && jest.getTimerCount() > 0; pass++) {
        act(() => {
          jest.runAllTimers();
        });
      }
      expect(jest.getTimerCount()).toBe(0);
    };
    const getButtonsInBar = () =>
      Array.from(
        document.querySelectorAll('[data-automation-id="visibleContent"] button:not(.ms-CommandBar-overflowButton)'),
      ).map(button => button.textContent);
    // The same three items, with the cacheKey values of the given version when there is one.
    const makeItems = (version?: number): ICommandBarItemProps[] =>
      ['First', 'Second', 'Third'].map((text, index) => ({
        key: String(index + 1),
        text,
        ...(version !== undefined && { cacheKey: `${index + 1}-v${version}` }),
      }));
    const renderBar = (items: ICommandBarItemProps[]) => {
      const { rerender } = render(<CommandBar componentRef={commandBar} items={items} />);
      runAllTimers();
      return (nextItems: ICommandBarItemProps[]) => {
        rerender(<CommandBar componentRef={commandBar} items={nextItems} />);
        runAllTimers();
      };
    };
    const remeasure = () => {
      act(() => {
        commandBar.current!.remeasure();
      });
      runAllTimers();
    };

    beforeEach(() => {
      jest.useFakeTimers();
      buttonWidth = 100;
      barWidth = 350;
      isBarHidden = false;
      Element.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
        let width = 0;
        if (isBarHidden) {
          width = 0;
        } else if (this.style.position === 'fixed' && this.style.visibility === 'hidden') {
          // The div that the ResizeGroup of the bar renders the items into to measure them.
          width = this.querySelectorAll('button').length * buttonWidth;
        } else if (this.firstElementChild?.lastElementChild?.getAttribute('data-automation-id') === 'visibleContent') {
          // The root of the ResizeGroup, which gives the available space.
          width = barWidth;
        }
        return { width, height: 0, top: 0, right: width, bottom: 0, left: 0, x: 0, y: 0 } as DOMRect;
      };
    });

    afterEach(() => {
      Element.prototype.getBoundingClientRect = originalGetBoundingClientRect;
    });

    it('measures items that have become wider again when they get new cacheKey values', () => {
      const rerenderBar = renderBar(makeItems());
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);

      // Something other than the items makes every button wider, for example a style sheet.
      buttonWidth = 150;

      // remeasure() and a render with the same items keep the cached measurements.
      remeasure();
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);
      rerenderBar(makeItems());
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);

      const items = makeItems(2);
      rerenderBar(items);
      expect(getButtonsInBar()).toEqual(['First']);
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, true, true]);
    });

    it('measures items that have become narrower again when they get new cacheKey values', () => {
      barWidth = 250;
      const rerenderBar = renderBar(makeItems());
      expect(getButtonsInBar()).toEqual(['First']);

      buttonWidth = 50;

      remeasure();
      expect(getButtonsInBar()).toEqual(['First']);

      rerenderBar(makeItems(2));
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);
    });

    it('measures the items of a bar that was mounted without a size again when they get new cacheKey values', () => {
      barWidth = 250;
      isBarHidden = true;
      const rerenderBar = renderBar(makeItems());
      // Every measurement was 0, so all items seem to fit.
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);

      isBarHidden = false;

      remeasure();
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);

      rerenderBar(makeItems(2));
      expect(getButtonsInBar()).toEqual(['First']);
    });

    it('keeps the measurements of cacheKey values that the items got while the bar had no size', () => {
      barWidth = 250;
      const rerenderBar = renderBar(makeItems());
      expect(getButtonsInBar()).toEqual(['First']);

      // The bar gets display: none, where every measurement is 0, so all items seem to fit.
      isBarHidden = true;
      rerenderBar(makeItems(2));
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);

      isBarHidden = false;
      remeasure();
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);

      rerenderBar(makeItems(3));
      expect(getButtonsInBar()).toEqual(['First']);
    });

    it('keeps the measurements of cacheKey values that the items have had before', () => {
      const rerenderBar = renderBar(makeItems(1));
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);

      buttonWidth = 150;
      rerenderBar(makeItems(2));
      expect(getButtonsInBar()).toEqual(['First']);

      // The values of the first render are still in the cache, with the widths of that time.
      rerenderBar(makeItems(1));
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);
    });
  });
});
