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
        Return to the first page
      </button>
      <Carousel
        aria-label="Meeting notes"
        className={styles.carousel}
        activeIndex={index}
        onActiveIndexChange={(_, data) => setIndex(data.index)}
      >
        <CarouselPrevious button={{ className: styles.button, children: <ChevronLeftRegular /> }} />
        <CarouselViewport className={styles.viewport}>
          {notes.map(note => (
            <CarouselPage key={note}>
              <CarouselCard className={styles.card} aria-label={note}>
                <label className={styles.label}>
                  {note}
                  <input className={styles.input} placeholder={`Add ${note.toLowerCase()}…`} />
                </label>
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
};
