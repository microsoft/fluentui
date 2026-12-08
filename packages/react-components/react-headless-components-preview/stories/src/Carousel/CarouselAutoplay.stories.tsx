import * as React from 'react';
import {
  Carousel,
  CarouselAutoplayButton,
  CarouselCard,
  CarouselNav,
  CarouselNavButton,
  CarouselNext,
  CarouselPrevious,
  CarouselPage,
  CarouselViewport,
} from '@fluentui/react-headless-components-preview/carousel';
import styles from './carousel.module.css';
import { ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons';

const workshops = [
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

export const Autoplay = (): React.ReactNode => (
  <div className={styles.example}>
    <Carousel aria-label="Featured workshops" className={styles.carousel} circular>
      <CarouselAutoplayButton className={`${styles.button} ${styles.playback}`} />
      <CarouselPrevious>
        <ChevronLeftRegular />
      </CarouselPrevious>
      <CarouselViewport className={styles.viewport}>
        {workshops.map((workshop, index) => (
          <CarouselPage key={workshop.title}>
            <CarouselCard className={styles.card} aria-label={`Page ${index + 1} of ${workshops.length}`}>
              <p className={styles.eyebrow}>{workshop.track}</p>
              <h3 className={styles.title}>{workshop.title}</h3>
              <p className={styles.description}>{workshop.description}</p>
              <p className={styles.meta}>{workshop.when}</p>
            </CarouselCard>
          </CarouselPage>
        ))}
      </CarouselViewport>
      <CarouselNext>
        <ChevronRightRegular />
      </CarouselNext>
      <CarouselNav className={styles.nav}>
        {index => (
          <CarouselNavButton index={index} className={styles.navButton} indicator={{ className: styles.indicator }} />
        )}
      </CarouselNav>
    </Carousel>
  </div>
);
