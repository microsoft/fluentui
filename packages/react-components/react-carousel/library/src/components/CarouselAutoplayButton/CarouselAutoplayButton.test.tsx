import { render } from '@testing-library/react';
import * as React from 'react';

import { isConformant } from '../../testing/isConformant';
import { CarouselAutoplayButton } from './CarouselAutoplayButton';
import { Carousel } from '../Carousel/Carousel';

const mockPlay = jest.fn();
let mockScrollSnaps: number[] = [];
jest.mock('embla-carousel', () => ({
  __esModule: true,
  default: () => ({
    on: jest.fn(),
    off: jest.fn(),
    destroy: jest.fn(),
    slideNodes: jest.fn(),
    slidesInView: jest.fn(),
    scrollTo: jest.fn(),
    reInit: jest.fn(),
    selectedScrollSnap: () => 0,
    scrollSnapList: () => mockScrollSnaps,
    plugins: () => ({ autoplay: { play: mockPlay, stop: jest.fn(), reset: jest.fn() } }),
  }),
}));
import type { CarouselAutoplayButtonProps } from './CarouselAutoplayButton.types';

describe('CarouselAutoplayButton', () => {
  isConformant({
    Component: CarouselAutoplayButton as React.FunctionComponent<CarouselAutoplayButtonProps>,
    displayName: 'CarouselAutoplayButton',
    testOptions: {
      'has-static-classnames': [
        {
          props: {
            icon: 'Test Icon',
          },
        },
      ],
    },
  });

  it.each([
    [0, false],
    [1, false],
    [2, true],
  ])('with %s scroll position(s), play() is called: %s', (count, starts) => {
    mockPlay.mockClear();
    mockScrollSnaps = Array.from({ length: count }, (_, index) => index);

    render(
      <Carousel>
        <CarouselAutoplayButton defaultChecked />
      </Carousel>,
    );

    expect(mockPlay.mock.calls.length > 0).toBe(starts);
  });

  it('renders a default state', () => {
    const result = render(<CarouselAutoplayButton />);

    expect(result.container).toMatchSnapshot();
  });

  it("applies 'aria-pressed' when is checked", () => {
    const { getByText } = render(<CarouselAutoplayButton checked>Hello world</CarouselAutoplayButton>);

    expect(getByText('Hello world')).toHaveAttribute('aria-pressed', 'true');
  });

  it('calls "onCheckedChange" when clicked', () => {
    const onCheckedChange = jest.fn();
    const { getByText } = render(
      <CarouselAutoplayButton checked onCheckedChange={onCheckedChange}>
        Hello world
      </CarouselAutoplayButton>,
    );

    getByText('Hello world').click();

    expect(onCheckedChange).toHaveBeenCalledTimes(1);
    expect(onCheckedChange).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'click' }),
      expect.objectContaining({ checked: false }),
    );
  });
});
