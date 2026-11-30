import * as React from 'react';
import {
  classNamesFunction,
  css,
  nullRender,
  getNativeProps,
  divProperties,
  composeComponentAs,
  initializeComponentRef,
} from '../../Utilities';
import { OverflowSet } from '../../OverflowSet';
import { MeasuredContext, ResizeGroup } from '../../ResizeGroup';
import { FocusZone, FocusZoneDirection } from '../../FocusZone';
import { CommandBarButton } from '../../Button';
import { TooltipHost } from '../../Tooltip';
import { getCommandButtonStyles } from './CommandBar.styles';
import type { IComponentAs } from '../../Utilities';
import type {
  ICommandBar,
  ICommandBarItemProps,
  ICommandBarProps,
  ICommandBarStyleProps,
  ICommandBarStyles,
} from './CommandBar.types';
import type { IOverflowSet } from '../../OverflowSet';
import type { IResizeGroup } from '../../ResizeGroup';
import type { IButtonProps } from '../../Button';

import type { JSXElement } from '@fluentui/utilities';

const getClassNames = classNamesFunction<ICommandBarStyleProps, ICommandBarStyles>();

export interface ICommandBarData {
  /**
   * Items being rendered in the primary region
   */
  primaryItems: ICommandBarItemProps[];
  /**
   * Items being rendered in the overflow
   */
  overflowItems: ICommandBarItemProps[];
  /**
   * Items being rendered on the far side
   */
  farItems: ICommandBarItemProps[] | undefined;
  /**
   * Length of original overflowItems to ensure that they are not moved into primary region on resize
   */
  minimumOverflowItems: number;
  /**
   * Unique string used to cache the width of the command bar
   */
  cacheKey: string;
}

export class CommandBarBase extends React.Component<ICommandBarProps, {}> implements ICommandBar {
  public static defaultProps: ICommandBarProps = {
    items: [],
    overflowItems: [],
  };

  private _overflowSet = React.createRef<IOverflowSet>();
  private _resizeGroup = React.createRef<IResizeGroup>();
  private _classNames: { [key in keyof ICommandBarStyles]: string };

  constructor(props: ICommandBarProps) {
    super(props);

    initializeComponentRef(this);
  }

  public render(): JSXElement {
    const {
      items,
      overflowItems,
      farItems,
      styles,
      theme,
      dataDidRender,
      onReduceData = this._onReduceData,
      onGrowData = this._onGrowData,
      resizeGroupAs: ResizeGroupAs = ResizeGroup,
    } = this.props;

    const commandBarData: ICommandBarData = {
      primaryItems: [...items],
      overflowItems: [...overflowItems!],
      minimumOverflowItems: [...overflowItems!].length, // for tracking
      farItems,
      cacheKey: this._computeCacheKey({
        primaryItems: [...items],
        overflow: overflowItems && overflowItems.length > 0,
        farItems,
      }),
    };

    this._classNames = getClassNames(styles!, { theme: theme! });

    // ResizeGroup will render these attributes to the root <div>.
    // TODO We may need to elevate classNames from <FocusZone> into <ResizeGroup> ?
    const nativeProps = getNativeProps<React.HTMLAttributes<HTMLDivElement>>(this.props, divProperties);

    return (
      <ResizeGroupAs
        {...nativeProps}
        componentRef={this._resizeGroup}
        data={commandBarData}
        onReduceData={onReduceData}
        onGrowData={onGrowData}
        onRenderData={this._onRenderData}
        dataDidRender={dataDidRender}
      />
    );
  }

  public focus(): void {
    const { current: overflowSet } = this._overflowSet;

    overflowSet && overflowSet.focus();
  }

  public remeasure(): void {
    this._resizeGroup.current && this._resizeGroup.current.remeasure();
  }

  public forceLayoutUpdate(): void {
    const { current: resizeGroup } = this._resizeGroup;
    // A ResizeGroup from resizeGroupAs that was written before forceLayoutUpdate existed only has remeasure.
    if (resizeGroup?.forceLayoutUpdate) {
      resizeGroup.forceLayoutUpdate();
    } else {
      resizeGroup?.remeasure();
    }
  }

  private _onRenderData = (data: ICommandBarData): JSXElement => {
    const { ariaLabel, primaryGroupAriaLabel, farItemsGroupAriaLabel } = this.props;
    const hasSecondSet = data.farItems && data.farItems.length > 0;

    return (
      <MeasuredContext.Consumer>
        {({ isMeasured }) => (
          <FocusZone
            className={css(this._classNames.root)}
            direction={FocusZoneDirection.horizontal}
            role={'menubar'}
            aria-label={ariaLabel}
          >
            {/*Primary Items*/}
            <OverflowSet
              role={hasSecondSet ? 'group' : 'none'}
              aria-label={hasSecondSet ? primaryGroupAriaLabel : undefined}
              // ResizeGroup also renders the data in a hidden copy to measure it. That copy must not take a ref,
              // because it would clear the ref when it is removed: focus() would stop working, and so would the
              // componentRef of an item.
              componentRef={isMeasured ? undefined : this._overflowSet}
              className={css(this._classNames.primarySet)}
              items={data.primaryItems}
              overflowItems={data.overflowItems.length ? data.overflowItems : undefined}
              onRenderItem={isMeasured ? this._onRenderMeasuredItem : this._onRenderItem}
              onRenderOverflowButton={isMeasured ? this._onRenderMeasuredOverflowButton : this._onRenderOverflowButton}
            />

            {/*Secondary Items*/}
            {hasSecondSet && (
              <OverflowSet
                role="group"
                aria-label={farItemsGroupAriaLabel}
                className={css(this._classNames.secondarySet)}
                items={data.farItems}
                onRenderItem={isMeasured ? this._onRenderMeasuredItem : this._onRenderItem}
                onRenderOverflowButton={nullRender}
              />
            )}
          </FocusZone>
        )}
      </MeasuredContext.Consumer>
    );
  };

  private _onRenderMeasuredItem = (item: ICommandBarItemProps): JSXElement | React.ReactNode =>
    this._onRenderItem(item, true);

  private _onRenderItem = (item: ICommandBarItemProps, isMeasured?: boolean): JSXElement | React.ReactNode => {
    // This renders the items of the bar, so none of them is in the overflow menu. The flag of an item can still
    // say that it is: the bar sets it when it moves the item into the menu, and only the step that moves the
    // item back clears it. A pass that starts from the full data renders every item here to measure it, without
    // moving any of them. Render such an item with the flag off.
    let renderedItem: ICommandBarItemProps = item.renderedInOverflow ? { ...item, renderedInOverflow: false } : item;
    if (isMeasured) {
      const { componentRef, elementRef, tooltipHostProps } = renderedItem;
      if (componentRef || elementRef || tooltipHostProps?.componentRef) {
        // The hidden copy that ResizeGroup measures is removed afterwards, which would clear a ref that it took
        // while the button or the tooltip host in the bar is still there. So the copy gets the item without those
        // refs. An item that has none of them is passed on as it is.
        renderedItem = {
          ...renderedItem,
          componentRef: undefined,
          elementRef: undefined,
          tooltipHostProps: tooltipHostProps && { ...tooltipHostProps, componentRef: undefined },
        };
      }
    }

    if (item.onRender) {
      // These are the top level items, there is no relevant menu dismissing function to
      // provide for the IContextualMenuItem onRender function. Pass in a no op function instead.
      return item.onRender(renderedItem, () => undefined);
    }

    // eslint-disable-next-line @typescript-eslint/no-deprecated
    const itemText = item.text || item.name;
    const commandButtonProps: ICommandBarItemProps = {
      allowDisabledFocus: true,
      role: 'menuitem',
      ...renderedItem,
      styles: getCommandButtonStyles(item.buttonStyles),
      className: css('ms-CommandBarItem-link', item.className),
      text: !item.iconOnly ? itemText : undefined,
      menuProps: item.subMenuProps,
      onClick: this._onButtonClick(item),
    };

    if (item.iconOnly && (itemText !== undefined || item.tooltipHostProps)) {
      return (
        <TooltipHost
          role="none"
          content={itemText}
          // eslint-disable-next-line @typescript-eslint/no-deprecated
          setAriaDescribedBy={false}
          {...renderedItem.tooltipHostProps}
        >
          {this._commandButton(item, commandButtonProps)}
        </TooltipHost>
      );
    }

    return this._commandButton(item, commandButtonProps);
  };

  private _commandButton = (item: ICommandBarItemProps, props: ICommandBarItemProps): JSXElement => {
    const ButtonAs = this.props.buttonAs as IComponentAs<ICommandBarItemProps> | undefined;
    const CommandBarButtonAs = item.commandBarButtonAs as IComponentAs<ICommandBarItemProps> | undefined;
    const DefaultButtonAs = CommandBarButton as {} as IComponentAs<ICommandBarItemProps>;

    // The prop types between these three possible implementations overlap enough that a force-cast is safe.
    let Type = DefaultButtonAs;

    if (CommandBarButtonAs) {
      Type = composeComponentAs(CommandBarButtonAs, Type);
    }

    if (ButtonAs) {
      Type = composeComponentAs(ButtonAs, Type);
    }

    // Always pass the default implementation to the override so it may be composed.
    return <Type {...(props as ICommandBarItemProps)} />;
  };

  private _onButtonClick(item: ICommandBarItemProps): (ev: React.MouseEvent<HTMLButtonElement>) => void {
    return ev => {
      // inactive is deprecated. remove check in 7.0
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      if (item.inactive) {
        return;
      }
      if (item.onClick) {
        item.onClick(ev, item);
      }
    };
  }

  private _onRenderOverflowButton = (overflowItems: ICommandBarItemProps[]): JSXElement =>
    this._renderOverflowButton(overflowItems, false);

  private _onRenderMeasuredOverflowButton = (overflowItems: ICommandBarItemProps[]): JSXElement =>
    this._renderOverflowButton(overflowItems, true);

  private _renderOverflowButton = (overflowItems: ICommandBarItemProps[], isMeasured: boolean): JSXElement => {
    const {
      overflowButtonProps = {}, // assure that props is not empty
    } = this.props;

    const combinedOverflowItems: ICommandBarItemProps[] = [
      ...(overflowButtonProps.menuProps ? overflowButtonProps.menuProps.items : []),
      ...overflowItems,
    ];

    const overflowProps: IButtonProps = {
      role: 'menuitem',
      ...overflowButtonProps,
      // The hidden copy that ResizeGroup measures must not take the refs of the overflow button either.
      ...(isMeasured && { componentRef: undefined, elementRef: undefined }),
      styles: { menuIcon: { fontSize: '17px' }, ...overflowButtonProps.styles },
      className: css('ms-CommandBar-overflowButton', overflowButtonProps.className),
      menuProps: { ...overflowButtonProps.menuProps, items: combinedOverflowItems },
      menuIconProps: { iconName: 'More', ...overflowButtonProps.menuIconProps },
    };

    const OverflowButtonType = this.props.overflowButtonAs
      ? composeComponentAs(this.props.overflowButtonAs, CommandBarButton)
      : CommandBarButton;

    return <OverflowButtonType {...(overflowProps as IButtonProps)} />;
  };

  private _computeCacheKey(data: {
    primaryItems?: ICommandBarItemProps[];
    overflow?: boolean;
    farItems?: ICommandBarItemProps[];
  }): string {
    const { primaryItems, overflow, farItems } = data;
    const returnKey = (acc: string, current: ICommandBarItemProps): string => {
      const { cacheKey = current.key } = current;
      return acc + cacheKey;
    };

    const primaryKey = primaryItems && primaryItems.reduce(returnKey, '');
    const overflowKey = overflow ? 'overflow' : '';
    const farKey = farItems && farItems.reduce(returnKey, '');

    return [primaryKey, overflowKey, farKey].join('');
  }

  private _onReduceData = (data: ICommandBarData): ICommandBarData | undefined => {
    const { shiftOnReduce, onDataReduced } = this.props;
    let { primaryItems, overflowItems, cacheKey } = data;
    const { farItems } = data;

    // Use first item if shiftOnReduce, otherwise use last item
    const movedItem = primaryItems[shiftOnReduce ? 0 : primaryItems.length - 1];

    if (movedItem !== undefined) {
      movedItem.renderedInOverflow = true;

      overflowItems = [movedItem, ...overflowItems];
      primaryItems = shiftOnReduce ? primaryItems.slice(1) : primaryItems.slice(0, -1);

      const newData = { ...data, primaryItems, overflowItems };
      cacheKey = this._computeCacheKey({ primaryItems, overflow: overflowItems.length > 0, farItems });

      if (onDataReduced) {
        onDataReduced(movedItem);
      }

      newData.cacheKey = cacheKey;
      return newData;
    }

    return undefined;
  };

  private _onGrowData = (data: ICommandBarData): ICommandBarData | undefined => {
    const { shiftOnReduce, onDataGrown } = this.props;
    const { minimumOverflowItems } = data;
    let { primaryItems, overflowItems, cacheKey } = data;
    const { farItems } = data;
    const movedItem = overflowItems[0];

    // Make sure that moved item exists and is not one of the original overflow items
    if (movedItem !== undefined && overflowItems.length > minimumOverflowItems) {
      movedItem.renderedInOverflow = false;

      overflowItems = overflowItems.slice(1);
      // if shiftOnReduce, movedItem goes first, otherwise, last.
      primaryItems = shiftOnReduce ? [movedItem, ...primaryItems] : [...primaryItems, movedItem];

      const newData = { ...data, primaryItems, overflowItems };
      cacheKey = this._computeCacheKey({ primaryItems, overflow: overflowItems.length > 0, farItems });

      if (onDataGrown) {
        onDataGrown(movedItem);
      }

      newData.cacheKey = cacheKey;
      return newData;
    }

    return undefined;
  };
}
