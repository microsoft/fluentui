import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import {
  Carousel,
  CarouselCard,
  CarouselNav,
  CarouselNavButton,
  CarouselNext,
  CarouselPage,
  CarouselPrevious,
  CarouselViewport,
} from '..';

const Wrapper = ({ children }: { children?: React.ReactNode }) => (
  <Carousel aria-label="Notes" circular>
    <CarouselPrevious />
    <CarouselViewport>
      <CarouselPage>{children}</CarouselPage>
      <CarouselPage>Second</CarouselPage>
    </CarouselViewport>
    <CarouselNext />
    <CarouselNav>{index => <CarouselNavButton index={index} />}</CarouselNav>
  </Carousel>
);

describe('CarouselCard', () => {
  isConformant({
    Component: CarouselCard,
    displayName: 'CarouselCard',
    renderOptions: { wrapper: Wrapper },
    getTargetElement: result => result.getByTestId('part'),
    requiredProps: { 'data-testid': 'part', 'aria-label': 'Card' } as React.ComponentProps<typeof CarouselCard>,
    disabledTests: ['has-top-level-file-extra'],
  });
});
