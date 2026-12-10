/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */
import { jsxs } from 'react/jsx-runtime';
import { assertSlots, isResolvedShorthand } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import type { TableBodyState, TableBodySlots } from './TableBody.types';
import * as React from 'react';
import type { TableRowProps } from '../TableRow/TableRow.types';
import type { TableSelectionCellProps } from '../TableSelectionCell/TableSelectionCell.types';
import { TableRadioSetContextProvider } from '../../contexts/tableRadioSetContext';
import { isTableComponent } from '../../utils/tableComponentTypes';

const isFragment = (
  child: React.ReactElement,
): child is React.ReactElement<React.ComponentProps<typeof React.Fragment>> => child.type === React.Fragment;

const isCollection = (child: React.ReactNode): child is Iterable<React.ReactNode> =>
  typeof child === 'object' &&
  child !== null &&
  Symbol.iterator in child &&
  typeof child[Symbol.iterator] === 'function';

type RadioIndicator = NonNullable<TableSelectionCellProps['radioIndicator']>;

const hasCustomSlot = (slot: RadioIndicator | RadioIndicator['root'] | RadioIndicator['input']): boolean =>
  slot !== undefined && (!isResolvedShorthand(slot) || 'as' in slot || typeof slot.children === 'function');

const isAriaHidden = (value: React.AriaAttributes['aria-hidden']): boolean => value === true || value === 'true';

const getSelectionCellRadioCount = (props: TableSelectionCellProps): 0 | 1 | undefined => {
  const { radioIndicator } = props;
  if (props.type !== 'radio' || radioIndicator === null || isAriaHidden(props['aria-hidden'])) {
    return 0;
  }
  // Author styles on the cell can override the native hidden attribute.
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- preserve the legacy visibility prop
  if (props.hidden) {
    return undefined;
  }
  if (radioIndicator === undefined) {
    return props.invisible ? 0 : 1;
  }

  if (hasCustomSlot(radioIndicator) || hasCustomSlot(radioIndicator.root) || hasCustomSlot(radioIndicator.input)) {
    return undefined;
  }
  // Match Radio's native input defaults and slot override order (including explicit undefined).
  const input = { type: 'radio', ...radioIndicator, ...radioIndicator.input };
  if (input.type !== 'radio' || (input.role !== undefined && input.role !== 'radio')) {
    return undefined;
  }
  const root = isResolvedShorthand(radioIndicator.root) ? radioIndicator.root : undefined;
  if (isAriaHidden(root?.['aria-hidden']) || isAriaHidden(input['aria-hidden'])) {
    return 0;
  }
  if (root?.hidden || (input.hidden && (radioIndicator.input?.style || radioIndicator.input?.className))) {
    return undefined;
  }
  return input.hidden ? 0 : 1;
};

const getRowRadioCount = (children: TableRowProps['children']): number | undefined => {
  if (typeof children === 'function') {
    return undefined;
  }

  let radioCount = 0;
  let isSupported = true;

  const visit = (nodes: React.ReactNode): void => {
    React.Children.forEach(nodes, child => {
      if (child === null || typeof child === 'boolean') {
        return;
      }

      if (!React.isValidElement(child)) {
        isSupported = false;
        return;
      }

      if (isFragment(child)) {
        visit(child.props.children);
        return;
      }

      if (isTableComponent(child, 'cell')) {
        if (typeof child.props.children === 'function') {
          isSupported = false;
        }
        return;
      }

      if (isTableComponent(child, 'selectionCell')) {
        if (typeof child.props.children === 'function') {
          isSupported = false;
          return;
        }

        const count = getSelectionCellRadioCount(child.props);
        if (count === undefined) {
          isSupported = false;
          return;
        }

        radioCount += count;
        return;
      }

      isSupported = false;
    });
  };

  visit(children);

  return isSupported && radioCount <= 1 ? radioCount : undefined;
};

const getRowsMetadata = (children: React.ReactNode): Array<number | undefined> | undefined => {
  const rows: number[] = [];
  let isSupported = true;

  const visit = (nodes: React.ReactNode): void => {
    React.Children.forEach(nodes, child => {
      if (child === null || typeof child === 'boolean') {
        return;
      }

      if (!React.isValidElement(child)) {
        isSupported = false;
        return;
      }

      if (isFragment(child)) {
        visit(child.props.children);
        return;
      }

      if (!isTableComponent(child, 'row')) {
        isSupported = false;
        return;
      }

      const radioCount = child.props.hidden ? undefined : getRowRadioCount(child.props.children);
      if (radioCount === undefined) {
        isSupported = false;
        return;
      }

      rows.push(isAriaHidden(child.props['aria-hidden']) ? 0 : radioCount);
    });
  };

  visit(children);

  if (!isSupported) {
    return undefined;
  }

  let position = 0;

  return rows.map(radioCount => (radioCount === 1 ? ++position : undefined));
};

const wrapRowsWithMetadata = (
  children: React.ReactNode,
  positions: Array<number | undefined> | undefined,
): React.ReactNode => {
  let rowIndex = 0;
  const setSize = positions?.filter(position => position !== undefined).length ?? 0;

  const wrap = (child: React.ReactNode): React.ReactNode => {
    const fragment = React.isValidElement(child) && isFragment(child) ? child : undefined;
    const contents = fragment ? fragment.props.children : child;
    if (isCollection(contents)) {
      // Emit static siblings at this level, preserving nested collections and holes without inventing keys.
      return jsxs(
        React.Fragment,
        { ...fragment?.props, children: Array.from(contents, wrap) },
        fragment?.key ?? undefined,
      );
    }
    if (fragment) {
      return React.cloneElement(fragment, {}, wrap(contents));
    }
    if (React.isValidElement(child) && isTableComponent(child, 'row')) {
      const position = positions?.[rowIndex++];
      return (
        <TableRadioSetContextProvider
          key={child.key ?? undefined}
          value={position === undefined ? undefined : { position, setSize }}
        >
          {child}
        </TableRadioSetContextProvider>
      );
    }
    return child;
  };

  return wrap(children);
};

/**
 * Render the final JSX of TableBody
 */
export const renderTableBody_unstable = (state: TableBodyState): JSXElement => {
  assertSlots<TableBodySlots>(state);

  const positions = getRowsMetadata(state.root.children);
  const children = wrapRowsWithMetadata(state.root.children, positions);

  return (
    <TableRadioSetContextProvider value={undefined}>
      <state.root>{children}</state.root>
    </TableRadioSetContextProvider>
  );
};
