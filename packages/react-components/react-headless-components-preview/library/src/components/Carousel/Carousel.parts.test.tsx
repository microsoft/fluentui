import * as React from 'react';
import { fireEvent, render, screen, act } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import {
  Carousel,
  CarouselAutoplayButton,
  CarouselCard,
  CarouselNav,
  CarouselNavButton,
  CarouselNext,
  CarouselPrevious,
  CarouselViewport,
} from './index';

const parts = {
  CarouselAutoplayButton,
  CarouselCard,
  CarouselNav,
  CarouselNavButton,
  CarouselNext,
  CarouselPrevious,
  CarouselViewport,
};

Object.entries(parts).forEach(([name, Component]) => {
  describe(name, () => {
    const Wrapper = ({ children }: { children?: React.ReactNode }) => (
      <Carousel aria-label="Notes" circular>
        {name === 'CarouselAutoplayButton' && children}
        {name === 'CarouselPrevious' ? children : <CarouselPrevious />}
        {name === 'CarouselViewport' ? (
          children
        ) : (
          <CarouselViewport>{name === 'CarouselCard' ? children : 'First'}Second</CarouselViewport>
        )}
        {name === 'CarouselNext' ? children : <CarouselNext />}
        {name === 'CarouselNav' ? (
          children
        ) : (
          <CarouselNav>
            {index => (name === 'CarouselNavButton' && index === 0 ? children : <CarouselNavButton />)}
          </CarouselNav>
        )}
      </Carousel>
    );
    isConformant<{ 'data-testid'?: string; children?: React.ReactNode }>({
      Component,
      displayName: name,
      componentPath: require.resolve(`./${name}/${name}`),
      renderOptions: { wrapper: Wrapper },
      getTargetElement: result => result.getByTestId('part'),
      requiredProps: { 'data-testid': 'part', ...(name === 'CarouselViewport' && { children: ['First', 'Second'] }) },
      disabledTests: ['has-top-level-file-extra'],
    });
  });
});

describe('render fan-out', () => {
  it('does not re-render cards on a page change', () => {
    // A card calls getSlideLabel once per render, so the calls count the card renders.
    const cardRenders: number[] = [0, 0, 0, 0, 0];
    const getSlideLabel = (position: number, total: number) => {
      cardRenders[position - 1]++;
      return `Slide ${position} of ${total}`;
    };
    render(
      <Carousel aria-label="Notes" getSlideLabel={getSlideLabel}>
        <CarouselPrevious />
        <CarouselViewport>
          {[0, 1, 2, 3, 4].map(i => (
            <CarouselCard key={i}>{`Slide ${i}`}</CarouselCard>
          ))}
        </CarouselViewport>
        <CarouselNext />
        <CarouselNav>{() => <CarouselNavButton />}</CarouselNav>
      </Carousel>,
    );
    const before = [...cardRenders];
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    act(() => undefined);
    expect(screen.getAllByRole('tab', { selected: true })[0]).toHaveAttribute('aria-label', 'Page 2 of 5');
    expect(cardRenders).toEqual(before);
  });
});
