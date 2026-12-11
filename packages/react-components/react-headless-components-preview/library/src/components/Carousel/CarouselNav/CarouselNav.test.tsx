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
    {children}
  </Carousel>
);

describe('CarouselNav', () => {
  isConformant({
    Component: CarouselNav,
    displayName: 'CarouselNav',
    renderOptions: { wrapper: Wrapper },
    getTargetElement: result => result.getByTestId('part'),
    requiredProps: {
      'data-testid': 'part',
      children: index => <CarouselNavButton index={index} />,
    } as React.ComponentProps<typeof CarouselNav>,
    disabledTests: ['has-top-level-file-extra'],
  });
});
