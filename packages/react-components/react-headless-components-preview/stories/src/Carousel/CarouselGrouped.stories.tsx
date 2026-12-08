import * as React from 'react';
import { ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons';
import {
  Carousel,
  CarouselCard,
  CarouselNav,
  CarouselNavButton,
  CarouselNext,
  CarouselPage,
  CarouselPrevious,
  CarouselViewport,
} from '@fluentui/react-headless-components-preview/carousel';
import styles from './carousel.module.css';

const CAROUSEL_PAGES = [{ slides: ['Woodland', 'Wetland'] }, { slides: ['Meadow', 'Estuary'] }, { slides: ['Coast'] }];

export const Grouped = (): React.ReactNode => (
  <div className={styles.example}>
    <Carousel aria-label="Field notes" className={styles.carousel} dir="rtl">
      <CarouselPrevious>
        <ChevronLeftRegular />
      </CarouselPrevious>
      <CarouselViewport className={`${styles.viewport} ${styles.grouped}`}>
        {CAROUSEL_PAGES.map((page, index) => (
          <CarouselPage key={index}>
            {page.slides.map(habitat => (
              <CarouselCard key={habitat} className={styles.card} aria-label={habitat}>
                <p className={styles.eyebrow}>Survey</p>
                <details>
                  <summary>{habitat}</summary>
                  Observations from the {habitat.toLowerCase()} survey.
                </details>
              </CarouselCard>
            ))}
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
