import * as React from 'react';
import { isConformant } from '../../../testing/isConformant';
import {
  Carousel,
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
      <CarouselPage>First</CarouselPage>
      <CarouselPage>Second</CarouselPage>
    </CarouselViewport>
    <CarouselNext />
    <CarouselNav>{index => (index === 0 ? children : <CarouselNavButton index={index} />)}</CarouselNav>
  </Carousel>
);

describe('CarouselNavButton', () => {
  isConformant({
    Component: CarouselNavButton,
    displayName: 'CarouselNavButton',
    renderOptions: { wrapper: Wrapper },
    getTargetElement: result => result.getByTestId('part'),
    requiredProps: { 'data-testid': 'part', index: 0 } as React.ComponentProps<typeof CarouselNavButton>,
    disabledTests: ['has-top-level-file-extra'],
  });
});
