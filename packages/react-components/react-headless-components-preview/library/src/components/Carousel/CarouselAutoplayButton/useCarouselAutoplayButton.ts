'use client';

import * as React from 'react';
import { mergeCallbacks, slot, useIsomorphicLayoutEffect, useMergedRefs } from '@fluentui/react-utilities';
import { toDataAttributeValue } from '../../../utils/toDataAttributeValue';
import { getActiveElement } from '../../../hooks/top-layer/utils';
import { Button } from '../../Button';
import { useCarouselContext, useCarouselPartRegistration } from '../carouselContext';
import { useCarouselControlRef } from '../carouselControls';
import { focusSelectedPage, isControlDisabled, isControlHidden } from '../carouselUtils';
import type {
  CarouselAutoplayButtonProps,
  CarouselAutoplayButtonSlots,
  CarouselAutoplayButtonState,
} from './CarouselAutoplayButton.types';

/**
 * Create the state required to render CarouselAutoplayButton.
 *
 * Rendering it enables autoplay for a paged collection, initially stopped. Render it first so it is the first
 * focus stop.
 */
export const useCarouselAutoplayButton = (
  props: CarouselAutoplayButtonProps,
  ref: React.Ref<HTMLButtonElement>,
): CarouselAutoplayButtonState => {
  const context = useCarouselContext();
  const available = context.paged && !isControlHidden(props);
  const register = useCarouselPartRegistration('autoplay', available, !isControlDisabled(props));
  useIsomorphicLayoutEffect(() => register(true), [register]);
  const [focused, setFocused] = React.useState(false);
  // When paging ends, the focused control stays for one commit so focus can move to the selected page.
  const retiring = focused && !available;
  const node = React.useRef<HTMLButtonElement | null>(null);
  useIsomorphicLayoutEffect(() => {
    if (retiring) {
      const target = node.current;
      const active = target && getActiveElement(target);
      if (target && (active === target || !active || active === target.ownerDocument.body)) {
        focusSelectedPage(context.getPage, context.activeIndex);
      }
      setFocused(false);
    }
  }, [retiring, context.activeIndex, context.getPage]);
  const mergedRef = useMergedRefs(ref, node, useCarouselControlRef<HTMLButtonElement>(context.viewportRef, 'autoplay'));
  const {
    playLabel = 'Play',
    pauseLabel = 'Pause',
    reducedMotionLabel = 'Autoplay unavailable (reduced motion)',
    ...rest
  } = props;
  const { reducedMotion } = context;
  const root = slot.always({ ...rest, ref: mergedRef } as NonNullable<CarouselAutoplayButtonSlots['root']>, {
    elementType: Button,
  });
  return {
    components: { root: Button },
    root: {
      ...root,
      'aria-controls': context.viewportId,
      'aria-label': undefined,
      'aria-labelledby': undefined,
      'aria-pressed': undefined,
      'data-carousel-action': 'autoplay' as const,
      'data-reduced-motion': toDataAttributeValue(reducedMotion),
      // Under reduced motion the action stays visible and focusable, but unavailable, and says why.
      ...(reducedMotion && { disabledFocusable: true }),
      children: reducedMotion ? reducedMotionLabel : context.playing ? pauseLabel : playLabel,
      onClick: mergeCallbacks(root.onClick, context.toggleAutoplay),
      onFocus: mergeCallbacks(root.onFocus, () => setFocused(true)),
      onBlur: mergeCallbacks(root.onBlur, () => setFocused(false)),
    },
    rendered: available || retiring,
  };
};
