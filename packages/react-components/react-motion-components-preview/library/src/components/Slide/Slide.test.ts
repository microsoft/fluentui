import * as React from 'react';
import { render } from '@testing-library/react';
import { expectPresenceMotionFunction, expectPresenceMotionArray, mockAnimation } from '../../testing/testUtils';
import { Slide } from './Slide';

describe('Slide', () => {
  let originalAnimate: typeof HTMLElement.prototype.animate;
  let animateSpy: jest.Spied<typeof HTMLElement.prototype.animate>;
  const children = React.createElement('div', {}, 'Test');

  beforeAll(() => {
    originalAnimate = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = () => mockAnimation();
  });

  beforeEach(() => {
    animateSpy = jest.spyOn(HTMLElement.prototype, 'animate');
  });

  afterEach(() => {
    animateSpy.mockRestore();
  });

  afterAll(() => {
    HTMLElement.prototype.animate = originalAnimate;
  });

  it('stores its motion definition as a static function', () => {
    expectPresenceMotionFunction(Slide);
  });

  it('generates a motion definition from the static function', () => {
    expectPresenceMotionArray(Slide);
  });

  it('supports temporal from/in/to poses including symmetric fallback and partial toX/toY reset', () => {
    const base = { inX: '4px', inY: '6px', animateOpacity: false, children };
    const { rerender } = render(React.createElement(Slide, { ...base, fromX: '-20px', visible: false }));

    rerender(React.createElement(Slide, { ...base, fromX: '-20px', visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ translate: '-20px 0px' }, { translate: '4px 6px' }],
      expect.any(Object),
    );

    // Symmetric exit mirrors (fromX, fromY) when neither toX nor toY is provided
    rerender(React.createElement(Slide, { ...base, fromX: '-20px', visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ translate: '4px 6px' }, { translate: '-20px 0px' }],
      expect.any(Object),
    );

    // Specifying only toY resets omitted exit axis toX to '0px'
    rerender(React.createElement(Slide, { ...base, fromX: '-20px', toY: '12px', visible: true }));
    rerender(React.createElement(Slide, { ...base, fromX: '-20px', toY: '12px', visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ translate: '4px 6px' }, { translate: '0px 12px' }],
      expect.any(Object),
    );
  });

  it('preserves legacy outX/outY pair semantics and precedence with temporal params', () => {
    const base = { animateOpacity: false, children };
    const { rerender } = render(React.createElement(Slide, { ...base, outX: '-20px', visible: false }));

    rerender(React.createElement(Slide, { ...base, outX: '-20px', visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ translate: '-20px 0px' }, { translate: '0px 0px' }],
      expect.any(Object),
    );

    rerender(React.createElement(Slide, { ...base, outX: '-20px', visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ translate: '0px 0px' }, { translate: '-20px 0px' }],
      expect.any(Object),
    );

    // Mixing outX with fromY: enter merges per axis, exit uses legacy out pair ('-20px', '0px')
    rerender(React.createElement(Slide, { ...base, outX: '-20px', fromY: '12px', visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ translate: '-20px 12px' }, { translate: '0px 0px' }],
      expect.any(Object),
    );

    rerender(React.createElement(Slide, { ...base, outX: '-20px', fromY: '12px', visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ translate: '0px 0px' }, { translate: '-20px 0px' }],
      expect.any(Object),
    );

    // Explicit toY overrides legacy outX on exit as a pose pair ('0px', '12px')
    rerender(React.createElement(Slide, { ...base, outX: '-20px', toY: '12px', visible: true }));
    rerender(React.createElement(Slide, { ...base, outX: '-20px', toY: '12px', visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ translate: '0px 0px' }, { translate: '0px 12px' }],
      expect.any(Object),
    );
  });
});
