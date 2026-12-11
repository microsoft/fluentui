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
      {children}
      <CarouselPage>Second</CarouselPage>
    </CarouselViewport>
    <CarouselNext />
    <CarouselNav>{index => <CarouselNavButton index={index} />}</CarouselNav>
  </Carousel>
);

describe('CarouselPage', () => {
  isConformant({
    Component: CarouselPage,
    displayName: 'CarouselPage',
    renderOptions: { wrapper: Wrapper },
    getTargetElement: result => result.getByTestId('part'),
    requiredProps: { 'data-testid': 'part' } as React.ComponentProps<typeof CarouselPage>,
    disabledTests: ['has-top-level-file-extra'],
  });
});
