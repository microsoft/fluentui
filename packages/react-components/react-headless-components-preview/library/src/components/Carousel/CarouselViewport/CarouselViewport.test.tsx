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
    {children}
    <CarouselNext />
    <CarouselNav>{index => <CarouselNavButton index={index} />}</CarouselNav>
  </Carousel>
);

describe('CarouselViewport', () => {
  isConformant({
    Component: CarouselViewport,
    displayName: 'CarouselViewport',
    renderOptions: { wrapper: Wrapper },
    getTargetElement: result => result.getByTestId('part'),
    requiredProps: {
      'data-testid': 'part',
      children: [<CarouselPage key="1">First</CarouselPage>, <CarouselPage key="2">Second</CarouselPage>],
    } as React.ComponentProps<typeof CarouselViewport>,
    disabledTests: ['has-top-level-file-extra'],
  });
});
