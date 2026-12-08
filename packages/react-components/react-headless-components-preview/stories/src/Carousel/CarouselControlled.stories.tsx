import * as React from 'react';
import { ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons';
import {
  Carousel,
  CarouselCard,
  CarouselNav,
  CarouselNavButton,
  CarouselNext,
  CarouselPrevious,
  CarouselPage,
  CarouselViewport,
} from '@fluentui/react-headless-components-preview/carousel';
import styles from './carousel.module.css';

const notes = ['Agenda', 'Decisions', 'Follow-ups'];

export const Controlled = (): React.ReactNode => {
  const [index, setIndex] = React.useState(0);
  return (
    <div className={styles.example}>
      <button className={styles.control} onClick={() => setIndex(0)}>
        Return to the first group
      </button>
      <Carousel
        aria-label="Meeting notes"
        className={styles.carousel}
        activeIndex={index}
        onActiveIndexChange={(_, data) => setIndex(data.index)}
      >
        <CarouselPrevious>
          <ChevronLeftRegular />
        </CarouselPrevious>
        <CarouselViewport className={styles.viewport}>
          {notes.map((note, i) => (
            <CarouselPage key={note}>
              <CarouselCard className={styles.card} aria-label={`${i + 1} of ${notes.length}`}>
                <label className={styles.label}>
                  {note}
                  <input className={styles.input} placeholder={`Add ${note.toLowerCase()}…`} />
                </label>
              </CarouselCard>
            </CarouselPage>
          ))}
        </CarouselViewport>
        <CarouselNext>
          <ChevronRightRegular />
        </CarouselNext>
        <CarouselNav className={styles.nav}>
          {navIndex => (
            <CarouselNavButton
              index={navIndex}
              className={styles.navButton}
              indicator={{ className: styles.indicator }}
            />
          )}
        </CarouselNav>
      </Carousel>
    </div>
  );
};
