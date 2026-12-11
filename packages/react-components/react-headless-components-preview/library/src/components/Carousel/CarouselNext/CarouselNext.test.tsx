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
    {children}
    <CarouselNav>{index => <CarouselNavButton index={index} />}</CarouselNav>
  </Carousel>
);

describe('CarouselNext', () => {
  isConformant({
    Component: CarouselNext,
    displayName: 'CarouselNext',
    renderOptions: { wrapper: Wrapper },
    getTargetElement: result => result.getByTestId('part'),
    requiredProps: { 'data-testid': 'part' } as React.ComponentProps<typeof CarouselNext>,
    disabledTests: ['has-top-level-file-extra'],
  });
});
