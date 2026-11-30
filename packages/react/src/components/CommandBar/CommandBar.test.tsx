import * as React from 'react';
import { act, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommandBar } from './CommandBar';
import { isConformant } from '../../common/isConformant';
import { resetIds } from '../../Utilities';
import type { IButton, IButtonProps } from '../../Button';
import type { IContextualMenuItem, IContextualMenuRenderItem } from '../../ContextualMenu';
import type { ITooltipHost } from '../../Tooltip';
import type { ICommandBar, ICommandBarItemProps, ICommandBarProps } from './CommandBar.types';
import type { IResizeGroup, IResizeGroupProps } from '../../ResizeGroup';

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

  it('keeps focus() working after forceLayoutUpdate()', () => {
    jest.useFakeTimers();
    // jsdom has no layout, so focus() takes every element for hidden unless it has an offsetParent.
    const offsetParent = jest
      .spyOn(HTMLElement.prototype, 'offsetParent', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.parentElement;
      });
    // A measurement pass ends in a render that schedules the next pass, and focus() moves the focus in the
    // next frame, so run the timers until none are left.
    const runAllTimers = () => {
      for (let pass = 0; pass < 20 && jest.getTimerCount() > 0; pass++) {
        act(() => {
          jest.runAllTimers();
        });
      }
    };

    // A 500px bar with 100px buttons, so that forceLayoutUpdate() fits the items again in a hidden copy.
    const getBoundingClientRect = jest
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        const width = this.matches('[style*="visibility: hidden"]')
          ? this.querySelectorAll('button').length * 100
          : 500;
        return { width, height: 0, top: 0, right: width, bottom: 0, left: 0, x: 0, y: 0 } as DOMRect;
      });

    try {
      const commandBar = React.createRef<ICommandBar>();
      const { getAllByRole } = render(
        <CommandBar
          componentRef={commandBar}
          items={[
            { key: '1', text: 'First' },
            { key: '2', text: 'Second' },
          ]}
        />,
      );
      runAllTimers();

      act(() => {
        commandBar.current!.focus();
      });
      runAllTimers();
      expect(document.activeElement).toBe(getAllByRole('menuitem')[0]);
      act(() => {
        (document.activeElement as HTMLElement).blur();
      });
      expect(document.activeElement).toBe(document.body);

      // forceLayoutUpdate() renders a hidden copy of the items to measure them, and removes it again.
      act(() => {
        commandBar.current!.forceLayoutUpdate();
      });
      runAllTimers();

      act(() => {
        commandBar.current!.focus();
      });
      runAllTimers();
      expect(document.activeElement).toBe(getAllByRole('menuitem')[0]);
    } finally {
      offsetParent.mockRestore();
      getBoundingClientRect.mockRestore();
    }
  });

  describe('forceLayoutUpdate(), remeasure() and the items in the overflow menu', () => {
    // jsdom has no layout, so the tests set the width of one button and of the bar.
    let buttonWidth: number;
    let barWidth: number;
    const commandBar = React.createRef<ICommandBar>();
    let items: ICommandBarItemProps[];
    let onDataGrown: jest.Mock;
    const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect;

    const runAllTimers = () => {
      for (let pass = 0; pass < 20 && jest.getTimerCount() > 0; pass++) {
        act(() => {
          jest.runAllTimers();
        });
      }
      expect(jest.getTimerCount()).toBe(0);
    };
    const forceLayoutUpdate = () => {
      act(() => {
        commandBar.current!.forceLayoutUpdate();
      });
      runAllTimers();
    };
    // What a buttonAs component gets: the props of the button, with the flag of the item among them.
    type IRenderedButtonProps = IButtonProps & Pick<ICommandBarItemProps, 'renderedInOverflow'>;
    const renderBar = (barItems: ICommandBarItemProps[], props: Partial<ICommandBarProps> = {}) => {
      items = barItems;
      onDataGrown = jest.fn();
      const bar = () => <CommandBar componentRef={commandBar} items={items} onDataGrown={onDataGrown} {...props} />;
      const { rerender } = render(bar());
      runAllTimers();
      // Renders the bar again with the same items, as it is when a parent renders again.
      return {
        renderAgain: () => {
          rerender(bar());
          runAllTimers();
        },
      };
    };
    // The text of the item buttons that the bar shows, without the overflow button.
    const getButtonsInBar = () =>
      Array.from(
        document.querySelectorAll('[data-automation-id="visibleContent"] button:not(.ms-CommandBar-overflowButton)'),
      ).map(button => button.textContent);
    const renderDefaultButtons = () => {
      renderBar([
        { key: '1', text: 'First' },
        { key: '2', text: 'Second' },
        { key: '3', text: 'Third' },
      ]);
      // Three buttons do not fit in 250px, and neither do two buttons and the overflow button.
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, true, true]);
    };

    beforeEach(() => {
      jest.useFakeTimers();
      buttonWidth = 100;
      barWidth = 250;
      Element.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
        let width = 0;
        if (this.style.position === 'fixed' && this.style.visibility === 'hidden') {
          // The div that the ResizeGroup renders the items into to measure them. A button can say how wide it
          // is, and every other button has the same width.
          this.querySelectorAll('button').forEach(button => {
            width += Number(button.getAttribute('data-width') ?? buttonWidth);
          });
        } else if (this.firstElementChild?.lastElementChild?.getAttribute('data-automation-id') === 'visibleContent') {
          // The root of the ResizeGroup.
          width = barWidth;
        }
        return { width, height: 0, top: 0, right: width, bottom: 0, left: 0, x: 0, y: 0 } as DOMRect;
      };
    });

    afterEach(() => {
      Element.prototype.getBoundingClientRect = originalGetBoundingClientRect;
    });

    it('updates the items when the bar has more room', () => {
      renderDefaultButtons();
      barWidth = 400;
      forceLayoutUpdate();

      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, false, false]);
      expect(onDataGrown.mock.calls.map(([item]) => item.key)).toEqual(['2', '3']);
    });

    it('updates the items when the items have become smaller', () => {
      renderDefaultButtons();
      buttonWidth = 50;
      forceLayoutUpdate();

      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, false, false]);
      expect(onDataGrown.mock.calls.map(([item]) => item.key)).toEqual(['2', '3']);
    });

    it('keeps the items where they are when a render function reads renderedInOverflow', () => {
      // Each item says how wide it is: 100px in the bar, and half of that in the overflow menu. The overflow
      // button is 20px wide.
      buttonWidth = 20;
      const onRender = (item: ICommandBarItemProps) => (
        <button data-width={item.renderedInOverflow ? 50 : 100}>{item.text}</button>
      );
      renderBar(['First', 'Second', 'Third'].map(text => ({ key: text, text, onRender })));
      // Three items do not fit in 250px. Two items and the overflow button do.
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true]);

      // The new fit tries the third item in the bar, where it measures 100px, and puts it back in the menu.
      forceLayoutUpdate();

      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true]);
      expect(onDataGrown.mock.calls.map(([item]) => item.key)).toEqual(['Third']);
      expect(getButtonsInBar()).toEqual(['First', 'Second']);
    });

    it('keeps the items where they are when a render function reads which items the bar has moved', () => {
      // The same items, but each one looks up in a set whether it is in the overflow menu. The application
      // keeps that set up to date in onDataReduced and onDataGrown.
      buttonWidth = 20;
      const inMenu = new Set<string>();
      const onRender = (item: ICommandBarItemProps) => (
        <button data-width={inMenu.has(item.key) ? 50 : 100}>{item.text}</button>
      );
      const onDataReduced = (item: ICommandBarItemProps) => {
        inMenu.add(item.key);
      };
      const onDataGrownToBar = jest.fn((item: ICommandBarItemProps) => {
        inMenu.delete(item.key);
      });
      renderBar(
        ['First', 'Second', 'Third'].map(text => ({ key: text, text, onRender })),
        { onDataReduced, onDataGrown: onDataGrownToBar },
      );
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true]);

      // The new fit measures every step itself and ends where it started, on each call.
      forceLayoutUpdate();
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true]);
      expect(onDataGrownToBar.mock.calls.map(([item]) => item.key)).toEqual(['Third']);
      expect(getButtonsInBar()).toEqual(['First', 'Second']);

      forceLayoutUpdate();
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true]);
      expect(onDataGrownToBar.mock.calls.map(([item]) => item.key)).toEqual(['Third', 'Third']);
      expect(getButtonsInBar()).toEqual(['First', 'Second']);
    });

    it('keeps the items where they are when the application renders the bar again from its callbacks', () => {
      // The items of the test before, but the application keeps the set of items in the overflow menu in its
      // state. Each change renders the bar again, and the bar gives its ResizeGroup a new data object with the
      // same cacheKey.
      buttonWidth = 20;
      let inMenu = new Set<string>();
      const onRender = (item: ICommandBarItemProps) => (
        <button data-width={inMenu.has(item.key) ? 50 : 100}>{item.text}</button>
      );
      const barItems: ICommandBarItemProps[] = ['First', 'Second', 'Third'].map(text => ({
        key: text,
        text,
        onRender,
      }));
      const onDataGrownToBar = jest.fn();
      const App = () => {
        const [menuKeys, setMenuKeys] = React.useState(() => new Set<string>());
        inMenu = menuKeys;
        const handleDataReduced = (item: ICommandBarItemProps) =>
          setMenuKeys(keys => (keys.has(item.key) ? keys : new Set(keys).add(item.key)));
        const handleDataGrown = (item: ICommandBarItemProps) => {
          onDataGrownToBar(item);
          setMenuKeys(keys => {
            if (!keys.has(item.key)) {
              return keys;
            }
            const next = new Set(keys);
            next.delete(item.key);
            return next;
          });
        };
        return (
          <CommandBar
            componentRef={commandBar}
            items={barItems}
            onDataReduced={handleDataReduced}
            onDataGrown={handleDataGrown}
          />
        );
      };
      render(<App />);
      runAllTimers();
      expect(barItems.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true]);

      // The new fit tries the third item in the bar and puts it back, on each call.
      forceLayoutUpdate();
      expect(barItems.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true]);
      expect(getButtonsInBar()).toEqual(['First', 'Second']);
      expect(onDataGrownToBar.mock.calls.map(([item]) => item.key)).toEqual(['Third']);

      forceLayoutUpdate();
      expect(barItems.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true]);
      expect(getButtonsInBar()).toEqual(['First', 'Second']);
      expect(onDataGrownToBar.mock.calls.map(([item]) => item.key)).toEqual(['Third', 'Third']);
    });

    it('settles when a timer that onDataReduced sets calls remeasure()', () => {
      const onDataReduced = jest.fn(() => {
        setTimeout(() => commandBar.current?.remeasure(), 0);
      });
      // Each run of the timers checks that none are left, so remeasure() does not run the callbacks again.
      renderBar(
        [
          { key: '1', text: 'First' },
          { key: '2', text: 'Second' },
          { key: '3', text: 'Third' },
        ],
        { onDataReduced },
      );

      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, true, true]);
      expect(getButtonsInBar()).toEqual(['First']);
      expect(onDataReduced).toHaveBeenCalledTimes(3);

      // remeasure() still reads the size of the bar, and the two items come back.
      barWidth = 400;
      act(() => {
        commandBar.current!.remeasure();
      });
      runAllTimers();
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);
      expect(onDataReduced).toHaveBeenCalledTimes(3);
    });

    it('calls remeasure() of a ResizeGroup from resizeGroupAs that has no forceLayoutUpdate()', () => {
      const remeasureOfGroup = jest.fn();
      const ResizeGroupWithoutForceLayoutUpdate = (props: IResizeGroupProps) => {
        // A ResizeGroup that was written before forceLayoutUpdate existed.
        const handle: Partial<IResizeGroup> = { remeasure: remeasureOfGroup };
        React.useImperativeHandle(props.componentRef, () => handle as IResizeGroup);
        return <div />;
      };
      render(
        <CommandBar
          componentRef={commandBar}
          items={[{ key: '1', text: 'First' }]}
          resizeGroupAs={ResizeGroupWithoutForceLayoutUpdate}
        />,
      );

      commandBar.current!.forceLayoutUpdate();
      expect(remeasureOfGroup).toHaveBeenCalledTimes(1);
    });

    it('settles when the application calls forceLayoutUpdate() in onDataReduced', () => {
      const onDataReduced = jest.fn(() => commandBar.current?.forceLayoutUpdate());
      // Each run of the timers checks that none are left, so the bar does not fit its items again without end.
      renderBar(
        [
          { key: '1', text: 'First' },
          { key: '2', text: 'Second' },
          { key: '3', text: 'Third' },
        ],
        { onDataReduced },
      );
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, true, true]);

      onDataReduced.mockClear();
      forceLayoutUpdate();
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, true, true]);
      // The new fit grows the items to the full data, and moves the second and third items back into the menu.
      expect(onDataReduced).toHaveBeenCalledTimes(2);
    });

    it('settles when two bars call forceLayoutUpdate() of each other in onDataReduced', () => {
      const first = React.createRef<ICommandBar>();
      const second = React.createRef<ICommandBar>();
      const barItems = (bar: string) => ['A', 'B', 'C'].map(text => ({ key: bar + text, text }));
      render(
        <>
          <CommandBar
            componentRef={first}
            items={barItems('first')}
            onDataReduced={() => second.current?.forceLayoutUpdate()}
          />
          <CommandBar
            componentRef={second}
            items={barItems('second')}
            onDataReduced={() => first.current?.forceLayoutUpdate()}
          />
        </>,
      );
      runAllTimers();

      act(() => {
        first.current!.forceLayoutUpdate();
      });
      // This also checks that no timer is left, so the two bars do not keep each other fitting their items again.
      runAllTimers();
      expect(getButtonsInBar()).toEqual(['A', 'A']);
    });

    // Three items in a 250px bar: two items and the overflow button fit, and the third item is in the overflow menu.
    // The application then adds a fourth item and the bar gets wider. The pass from the full data that this starts
    // measures all four items in the bar, while the flag of the third item still says that it is in the menu.
    const threeItems = ['First', 'Second', 'Third'];
    const addFourthItem = (renderAgain: () => void, item: Partial<ICommandBarItemProps> = {}) => {
      items = [...items, { key: 'Fourth', text: 'Fourth', ...item }];
      barWidth = 380;
      renderAgain();
    };

    it('keeps the overflow menu when an item that reads its flag is measured in the bar', () => {
      // Each item is 100px wide in the bar and 50px wide in the overflow menu, and the overflow button is 20px.
      buttonWidth = 20;
      const onRender = (item: ICommandBarItemProps) => (
        <button data-width={item.renderedInOverflow ? 50 : 100}>{item.text}</button>
      );
      const { renderAgain } = renderBar(threeItems.map(text => ({ key: text, text, onRender })));
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true]);

      addFourthItem(renderAgain, { onRender });

      // Drawn with their flags, the four items would take 350px and all of them would be shown.
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);
    });

    it('renders an item in the bar with the flag off and gives its click handler the item itself', () => {
      buttonWidth = 20;
      const onClick = jest.fn();
      const rendered: IRenderedButtonProps[] = [];
      const buttonAs = (props: IRenderedButtonProps) => {
        rendered.push(props);
        return <button data-width={100}>{props.text}</button>;
      };
      const { renderAgain } = renderBar(
        threeItems.map(text => ({ key: text, text, onClick })),
        { buttonAs },
      );
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true]);

      rendered.length = 0;
      addFourthItem(renderAgain, { onClick });

      // The pass from the full data renders the third item in the bar to measure it, and the bar then shows it,
      // while the flag on the item still says that it is in the overflow menu.
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);
      const thirdButtons = rendered.filter(props => props.text === 'Third');
      expect(thirdButtons.length).toBeGreaterThan(0);
      thirdButtons.forEach(props => expect(props.renderedInOverflow).toBe(false));
      expect(items[2].renderedInOverflow).toBe(true);

      thirdButtons[0].onClick!({} as React.MouseEvent<HTMLButtonElement>);
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(onClick.mock.calls[0][1]).toBe(items[2]);
    });

    it('keeps the componentRef of an item set after forceLayoutUpdate()', () => {
      const firstRef = React.createRef<IContextualMenuRenderItem>();
      const farRef = React.createRef<IContextualMenuRenderItem>();
      barWidth = 400;
      renderBar(
        [
          { key: '1', text: 'First', componentRef: firstRef },
          { key: '2', text: 'Second' },
        ],
        { farItems: [{ key: 'far', text: 'Far', componentRef: farRef }] },
      );
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Far']);
      expect(firstRef.current).not.toBeNull();
      expect(farRef.current).not.toBeNull();

      // The new fit renders a hidden copy of the items to measure them, and removes it again.
      forceLayoutUpdate();

      expect(firstRef.current).not.toBeNull();
      expect(farRef.current).not.toBeNull();
    });

    it('keeps the elementRef of an item and the refs of the overflow button set after forceLayoutUpdate()', () => {
      const itemElementRef = React.createRef<HTMLElement>();
      const overflowButtonRef = React.createRef<IButton>();
      const overflowElementRef = React.createRef<HTMLElement>();
      renderBar([{ key: '1', text: 'First', elementRef: itemElementRef }], {
        overflowItems: [{ key: 'more', text: 'More' }],
        overflowButtonProps: { componentRef: overflowButtonRef, elementRef: overflowElementRef },
      });
      const getVisibleButtons = () =>
        Array.from(document.querySelectorAll('[data-automation-id="visibleContent"] button'));
      expect(getVisibleButtons()).toHaveLength(2);
      expect(itemElementRef.current).toBe(getVisibleButtons()[0]);
      expect(overflowButtonRef.current).not.toBeNull();
      expect(overflowElementRef.current).toBe(getVisibleButtons()[1]);

      // The new fit renders a hidden copy of the bar, with an overflow button of its own, and removes it again.
      forceLayoutUpdate();

      expect(itemElementRef.current).toBe(getVisibleButtons()[0]);
      expect(overflowButtonRef.current).not.toBeNull();
      expect(overflowElementRef.current).toBe(getVisibleButtons()[1]);
    });

    it('keeps the componentRef of the tooltip host of an icon-only item set after forceLayoutUpdate()', () => {
      const tooltipHostRef = React.createRef<ITooltipHost>();
      renderBar([
        { key: '1', text: 'First', iconOnly: true, tooltipHostProps: { componentRef: tooltipHostRef } },
        { key: '2', text: 'Second' },
      ]);
      expect(document.querySelectorAll('[data-automation-id="visibleContent"] button')).toHaveLength(2);
      expect(tooltipHostRef.current).not.toBeNull();

      // The new fit renders a hidden copy of the bar, with a tooltip host of its own, and removes it again.
      forceLayoutUpdate();

      expect(tooltipHostRef.current).not.toBeNull();
    });

    it('gives onRender the item itself in the hidden copy too when the item has no ref', () => {
      const onRender = jest.fn((item: ICommandBarItemProps) => <button>{item.text}</button>);
      const first: ICommandBarItemProps = { key: '1', text: 'First', onRender };
      renderBar([first, { key: '2', text: 'Second' }]);
      onRender.mockClear();

      // The new fit renders the item in the bar and in a hidden copy of the bar. An onRender function that
      // compares the item with one that the application holds gets the same object in both.
      forceLayoutUpdate();

      expect(onRender.mock.calls.length).toBeGreaterThan(1);
      expect(onRender.mock.calls.filter(([item]) => item !== first)).toHaveLength(0);
    });

    it('keeps the overflow menu when the bar renders after forceLayoutUpdate() and an item reads its own state', () => {
      // Each item looks up in a set whether it is in the overflow menu, and the application keeps that set up to
      // date in onDataReduced and onDataGrown: 100px in the bar, and 50px in the menu. The overflow button is 20px.
      buttonWidth = 20;
      barWidth = 310;
      const inMenu = new Set<string>();
      const onRender = (item: ICommandBarItemProps) => (
        <button data-width={inMenu.has(item.key) ? 50 : 100}>{item.text}</button>
      );
      const { renderAgain } = renderBar(
        ['First', 'Second', 'Third', 'Fourth'].map(text => ({ key: text, text, onRender })),
        {
          onDataReduced: item => {
            inMenu.add(item.key);
          },
          onDataGrown: item => {
            inMenu.delete(item.key);
          },
        },
      );
      // Two items and the overflow button fit in 310px, and three items do not.
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true, true]);

      // The new fit grows the items to the full data, so the pass from the full data that the next render of the
      // bar starts finds every step in the cache. Measured then, the four items would take 300px and fit.
      forceLayoutUpdate();
      renderAgain();

      expect(getButtonsInBar()).toEqual(['First', 'Second']);
      expect(items.map(item => item.renderedInOverflow)).toEqual([undefined, undefined, true, true]);
    });

    // An application that keeps the items in the overflow menu in its state, so that each change renders the bar
    // again. Each item is 100px wide in the bar and 50px wide in the menu, and the overflow button is 20px. Two items
    // and the overflow button fit in 310px, and three items do not.
    const renderBarWithMenuInState = () => {
      buttonWidth = 20;
      barWidth = 310;
      let inMenu = new Set<string>();
      const onRender = (item: ICommandBarItemProps) => (
        <button data-width={inMenu.has(item.key) ? 50 : 100}>{item.text}</button>
      );
      const barItems: ICommandBarItemProps[] = ['First', 'Second', 'Third', 'Fourth'].map(text => ({
        key: text,
        text,
        onRender,
      }));
      let renderAppAgain = (): void => undefined;
      const App = () => {
        const [menuKeys, setMenuKeys] = React.useState(() => new Set<string>());
        const [, setRenders] = React.useState(0);
        renderAppAgain = () => setRenders(count => count + 1);
        inMenu = menuKeys;
        const handleDataReduced = (item: ICommandBarItemProps) =>
          setMenuKeys(keys => (keys.has(item.key) ? keys : new Set(keys).add(item.key)));
        const handleDataGrown = (item: ICommandBarItemProps) =>
          setMenuKeys(keys => {
            if (!keys.has(item.key)) {
              return keys;
            }
            const next = new Set(keys);
            next.delete(item.key);
            return next;
          });
        return (
          <CommandBar
            componentRef={commandBar}
            items={barItems}
            onDataReduced={handleDataReduced}
            onDataGrown={handleDataGrown}
          />
        );
      };
      render(<App />);
      runAllTimers();
      expect(getButtonsInBar()).toEqual(['First', 'Second']);
      return { renderAppAgain: () => renderAppAgain() };
    };
    const resizeWindow = (width: number) => {
      barWidth = width;
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      runAllTimers();
    };

    it('keeps the overflow menu when the bar renders again from its callbacks during forceLayoutUpdate()', () => {
      renderBarWithMenuInState();

      // The new fit brings the third and the fourth item back to measure them, and each one renders the bar again.
      forceLayoutUpdate();
      expect(getButtonsInBar()).toEqual(['First', 'Second']);

      // Measured while the fourth item was still drawn for the menu, the four items would take 350px.
      resizeWindow(360);
      expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);
    });

    it.each([['the call first'], ['the render first']])(
      'keeps the overflow menu when the bar renders again together with forceLayoutUpdate() (%s)',
      order => {
        const app = renderBarWithMenuInState();

        act(() => {
          if (order === 'the call first') {
            commandBar.current!.forceLayoutUpdate();
          }
          app.renderAppAgain();
        });
        if (order === 'the render first') {
          act(() => {
            commandBar.current!.forceLayoutUpdate();
          });
        }
        runAllTimers();

        // Measured with the third and the fourth item drawn for the menu, the four items would take 300px and fit.
        expect(getButtonsInBar()).toEqual(['First', 'Second']);
        resizeWindow(360);
        expect(getButtonsInBar()).toEqual(['First', 'Second', 'Third']);
      },
    );
  });
});
