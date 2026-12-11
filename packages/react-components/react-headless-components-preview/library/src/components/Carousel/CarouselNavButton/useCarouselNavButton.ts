'use client';

import * as React from 'react';
import { mergeCallbacks, slot, useIsomorphicLayoutEffect, useMergedRefs } from '@fluentui/react-utilities';
import { toDataAttributeValue } from '../../../utils/toDataAttributeValue';
import { useCarouselContext, useCarouselNavContext, useCarouselNavItemIndex } from '../carouselContext';
import { isControlDisabled, isControlHidden } from '../carouselUtils';
import type { CarouselNavButtonProps, CarouselNavButtonState } from './CarouselNavButton.types';

/** Create the state required to render CarouselNavButton. Must be rendered inside `CarouselNav`. */
export const useCarouselNavButton = (
  props: CarouselNavButtonProps,
  ref: React.Ref<HTMLButtonElement>,
): CarouselNavButtonState => {
  const { index: indexProp, indicator, ...rest } = props;
  // `CarouselNav` renders each item with its index, so the prop is needed only to target another page.
  const itemIndex = useCarouselNavItemIndex();
  const index = indexProp ?? itemIndex ?? 0;
  const { idPrefix, activeIndex, pageCount, nav, getPageLabel, select, onNavKeyDown } = useCarouselContext();
  const registerTab = useCarouselNavContext()?.registerTab;
  const available = !isControlHidden(props) && !isControlDisabled(props);
  const autoFocusOnMount = React.useRef(props.autoFocus);
  // Register once the node is committed: the nav resolves `autoFocus` against it, before its own layout effect.
  const node = React.useRef<HTMLButtonElement | null>(null);
  const [committedNode, setCommittedNode] = React.useState<HTMLButtonElement | null>(null);
  const nodeRef = useMergedRefs(node, setCommittedNode);
  useIsomorphicLayoutEffect(() => {
    const target = node.current;
    return target && available ? registerTab?.(index, autoFocusOnMount.current ? target : undefined) : undefined;
  }, [registerTab, available, index, committedNode]);
  const mergedRef = useMergedRefs(ref, nodeRef);
  const selected = activeIndex === index;
  return {
    components: { root: 'button', indicator: 'span' },
    root: slot.always(
      {
        type: 'button',
        'aria-label': getPageLabel(index + 1, pageCount),
        ...rest,
        ref: mergedRef,
        id: `${idPrefix}-tab-${index + 1}`,
        role: 'tab',
        'aria-controls': `${idPrefix}-page-${index + 1}`,
        'aria-selected': selected,
        'data-selected': toDataAttributeValue(selected),
        tabIndex: selected ? 0 : -1,
        onClick: mergeCallbacks(rest.onClick, (event: React.MouseEvent<HTMLButtonElement>) => {
          if (!event.defaultPrevented && nav && available) {
            select(index, event);
          }
        }),
        onKeyDown: mergeCallbacks(rest.onKeyDown, (event: React.KeyboardEvent<HTMLButtonElement>) => {
          if (!event.defaultPrevented && nav && available) {
            onNavKeyDown(event, index);
          }
        }),
      },
      { elementType: 'button' },
    ),

    indicator: slot.always(indicator, {
      elementType: 'span',
      defaultProps: { 'aria-hidden': true, 'data-carousel-indicator': '' } as React.HTMLAttributes<HTMLSpanElement>,
    }),
  };
};
