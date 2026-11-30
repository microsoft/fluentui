'use client';

// eslint-disable-next-line import/no-extraneous-dependencies -- Shared story helper uses development dependencies.
import * as React from 'react';
// eslint-disable-next-line import/no-extraneous-dependencies -- Shared story helper uses development dependencies.
import { ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons';
// eslint-disable-next-line import/no-extraneous-dependencies -- Shared story helper uses development dependencies.
import {
  Carousel,
  CarouselNext,
  CarouselNav,
  CarouselNavButton,
  CarouselAutoplayButton,
  CarouselPrevious,
  CarouselCard,
  CarouselViewport,
} from '@fluentui/react-headless-components-preview/carousel';
import type { CarouselProps } from '@fluentui/react-headless-components-preview/carousel';
// eslint-disable-next-line import/no-extraneous-dependencies -- Shared story helper uses development dependencies.
import { Tooltip } from '@fluentui/react-headless-components-preview/tooltip';
import type { SlotRenderFunction } from '@fluentui/react-utilities';
import styles from './carousel.module.css';

export type Workshop = { track: string; title: string; description: string; when: string };

export const workshops: Workshop[] = [
  {
    track: 'Accessibility',
    title: 'Designing for keyboard navigation',
    description: 'Plan focus order, visible focus and shortcuts before the first pixel ships.',
    when: 'Mon · 10:00',
  },
  {
    track: 'Foundations',
    title: 'Choosing semantic HTML',
    description: 'Pick native elements first and learn when ARIA genuinely adds meaning.',
    when: 'Tue · 14:00',
  },
  {
    track: 'Layout',
    title: 'Testing responsive layouts',
    description: 'Check reflow, zoom and container queries across real breakpoints.',
    when: 'Wed · 11:30',
  },
  {
    track: 'Motion',
    title: 'Respecting reduced motion',
    description: 'Keep transitions meaningful and give every animation a calm fallback.',
    when: 'Thu · 09:30',
  },
  {
    track: 'Content',
    title: 'Writing clear labels',
    description: 'Name controls by what they do so screen reader users never have to guess.',
    when: 'Fri · 13:00',
  },
];

/** Slide body shared by the stories. */
export const WorkshopSlide = ({ track, title, description, when }: Workshop): React.ReactElement => (
  <>
    <p className={styles.eyebrow}>{track}</p>
    <h3 className={styles.title}>{title}</h3>
    <p className={styles.description}>{description}</p>
    <p className={styles.meta}>{when}</p>
  </>
);

/** Keeps the tooltip closed, and drops a pending show, while the arrow is unavailable. */
const ArrowTooltip = ({
  label,
  unavailable,
  children,
}: {
  label: string | undefined;
  unavailable: boolean;
  children: React.ReactElement;
}): React.ReactElement => {
  const [visible, setVisible] = React.useState(false);
  // Forget an open tooltip as soon as the arrow becomes unavailable, so it doesn't reappear afterwards.
  const [wasUnavailable, setWasUnavailable] = React.useState(unavailable);
  if (wasUnavailable !== unavailable) {
    setWasUnavailable(unavailable);
    if (unavailable) {
      setVisible(false);
    }
  }
  const onVisibleChange = React.useCallback(
    (_: unknown, data: { visible: boolean }) => setVisible(data.visible && !unavailable),
    [unavailable],
  );
  return (
    <Tooltip
      relationship="inaccessible"
      content={{ children: label, className: styles.tooltip }}
      visible={visible && !unavailable}
      onVisibleChange={onVisibleChange}
    >
      {children}
    </Tooltip>
  );
};

/**
 * Props for the plain-button arrow slot. Arrows have no built-in tooltip, so the slot render function composes one
 * and draws the chevron in an `aria-hidden` span, leaving the button's `aria-label` ("Previous"/"Next" by default)
 * as its name; the tooltip only shows that name and stays `inaccessible`. `aria-disabled` marks an unavailable arrow.
 * A factory rather than exported objects: Storybook's docgen tags exported values.
 */
export const arrowButton = (
  direction: 'previous' | 'next',
): { className: string; children: SlotRenderFunction<React.ComponentPropsWithRef<'button'>> } => ({
  className: styles.button,
  children: (Component, props) => (
    <ArrowTooltip
      label={props['aria-label']}
      unavailable={props['aria-disabled'] === true || props['aria-disabled'] === 'true'}
    >
      <Component {...props}>
        <span aria-hidden="true">{direction === 'previous' ? <ChevronLeftRegular /> : <ChevronRightRegular />}</span>
      </Component>
    </ArrowTooltip>
  ),
});

/** Shared story composition: autoplay button first, arrows around the viewport, nav below. */
export const CarouselExample = ({
  slides,
  autoplay = false,
  ...props
}: CarouselProps & { slides: React.ReactNode[]; autoplay?: boolean }): React.ReactElement => (
  <Carousel className={styles.carousel} {...props}>
    {autoplay && <CarouselAutoplayButton className={`${styles.button} ${styles.playback}`} />}
    <CarouselPrevious button={arrowButton('previous')} />
    <CarouselViewport className={styles.viewport}>
      {slides.map((slide, i) => (
        <CarouselCard key={i} className={styles.card}>
          {slide}
        </CarouselCard>
      ))}
    </CarouselViewport>
    <CarouselNext button={arrowButton('next')} />
    <CarouselNav className={styles.nav}>
      <CarouselNavButton className={styles.navButton} indicator={{ className: styles.indicator }} />
    </CarouselNav>
  </Carousel>
);
