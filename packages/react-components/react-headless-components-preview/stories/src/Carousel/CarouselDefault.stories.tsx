import * as React from 'react';
import { ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons';
import {
  Carousel,
  CarouselNext,
  CarouselNav,
  CarouselNavButton,
  CarouselPrevious,
  CarouselCard,
  CarouselPage,
  CarouselViewport,
} from '@fluentui/react-headless-components-preview/carousel';
import styles from './carousel.module.css';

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
];

export const Default = (): React.ReactNode => (
  <div className={styles.example}>
    <Carousel aria-label="Upcoming workshops" className={styles.carousel}>
      <CarouselPrevious button={{ className: styles.button, children: <ChevronLeftRegular /> }} />
      <CarouselViewport className={styles.viewport}>
        {workshops.map(workshop => (
          <CarouselPage key={workshop.title}>
            {/* The carousel adds the position: "1 of 3: Keyboard navigation". */}
            <CarouselCard className={styles.card} aria-label={workshop.title}>
              <p className={styles.eyebrow}>{workshop.track}</p>
              <h3 className={styles.title}>{workshop.title}</h3>
              <p className={styles.description}>{workshop.description}</p>
              <p className={styles.meta}>{workshop.when}</p>
            </CarouselCard>
          </CarouselPage>
        ))}
      </CarouselViewport>
      <CarouselNext button={{ className: styles.button, children: <ChevronRightRegular /> }} />
      <CarouselNav className={styles.nav}>
        {() => <CarouselNavButton className={styles.navButton} indicator={{ className: styles.indicator }} />}
      </CarouselNav>
    </Carousel>
  </div>
);
