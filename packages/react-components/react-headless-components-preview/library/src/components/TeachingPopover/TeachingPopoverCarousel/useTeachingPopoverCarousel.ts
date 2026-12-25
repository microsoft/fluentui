'use client';

import * as React from 'react';
import {
  useTeachingPopoverCarouselBase_unstable,
  useTeachingPopoverCarouselContextValues_unstable,
} from '@fluentui/react-teaching-popover';
import { slot } from '@fluentui/react-utilities';
import type {
  TeachingPopoverCarouselContextValues,
  TeachingPopoverCarouselProps,
  TeachingPopoverCarouselState,
} from './TeachingPopoverCarousel.types';

export const useTeachingPopoverCarousel = (
  props: TeachingPopoverCarouselProps,
  ref: React.Ref<HTMLDivElement>,
): TeachingPopoverCarouselState => {
  const { announcement, liveRegion, ...rest } = props;
  const [message, setMessage] = React.useState<{ value: string; text: string }>();

  if (!announcement && message) {
    setMessage(undefined);
  }

  const recordAnnouncement = React.useCallback(
    (value: string) => {
      setMessage({ value, text: announcement!(value) });
      return '';
    },
    [announcement],
  );
  const baseState = useTeachingPopoverCarouselBase_unstable(
    { ...rest, announcement: announcement ? recordAnnouncement : undefined },
    ref,
  );

  const state: TeachingPopoverCarouselState = {
    ...baseState,
    components: { root: 'div', liveRegion: 'span' },
    liveRegion: slot.always(liveRegion, {
      elementType: 'span',
      defaultProps: { role: 'status', 'aria-live': 'polite', 'aria-atomic': true },
    }),
  };
  state.liveRegion.children =
    announcement && message?.value === state.value && message.text
      ? React.createElement('span', { key: message.value }, message.text)
      : null;

  return state;
};

export const useTeachingPopoverCarouselContextValues = useTeachingPopoverCarouselContextValues_unstable as (
  state: TeachingPopoverCarouselState,
) => TeachingPopoverCarouselContextValues;
