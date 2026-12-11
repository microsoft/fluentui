import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import {
  Carousel,
  CarouselAutoplayButton,
  CarouselNav,
  CarouselNavButton,
  CarouselNext,
  CarouselPage,
  CarouselPrevious,
  CarouselViewport,
} from '..';

const Wrapper = ({ children }: { children?: React.ReactNode }) => (
  <Carousel aria-label="Notes" circular>
    {children}
    <CarouselPrevious />
    <CarouselViewport>
      <CarouselPage>First</CarouselPage>
      <CarouselPage>Second</CarouselPage>
    </CarouselViewport>
    <CarouselNext />
    <CarouselNav>{index => <CarouselNavButton index={index} />}</CarouselNav>
  </Carousel>
);

describe('CarouselAutoplayButton', () => {
  isConformant({
    Component: CarouselAutoplayButton,
    displayName: 'CarouselAutoplayButton',
    renderOptions: { wrapper: Wrapper },
    getTargetElement: result => result.getByTestId('part'),
    requiredProps: { 'data-testid': 'part' } as React.ComponentProps<typeof CarouselAutoplayButton>,
    disabledTests: ['has-top-level-file-extra'],
  });
});
