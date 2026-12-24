import * as React from 'react';
import { render } from '@testing-library/react';
import { expectPresenceMotionFunction, expectPresenceMotionArray, mockAnimation } from '../../testing/testUtils';
import { Rotate } from './Rotate';

describe('Rotate', () => {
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
    expectPresenceMotionFunction(Rotate);
  });

  it('generates a motion definition from the static function', () => {
    expectPresenceMotionArray(Rotate);
  });

  it('supports temporal fromAngle/inAngle/toAngle including symmetric fallback and zero exit', () => {
    const params = { axis: 'y' as const, fromAngle: -45, inAngle: 15, animateOpacity: false, children };
    const { rerender } = render(React.createElement(Rotate, { ...params, visible: false }));

    rerender(React.createElement(Rotate, { ...params, visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ rotate: 'y -45deg' }, { rotate: 'y 15deg' }], expect.any(Object));

    rerender(React.createElement(Rotate, { ...params, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ rotate: 'y 15deg' }, { rotate: 'y -45deg' }], expect.any(Object));

    rerender(React.createElement(Rotate, { ...params, toAngle: 0, visible: true }));
    rerender(React.createElement(Rotate, { ...params, toAngle: 0, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ rotate: 'y 15deg' }, { rotate: 'y 0deg' }], expect.any(Object));
  });

  it('preserves legacy outAngle behavior and precedence with temporal params', () => {
    const base = { inAngle: 10, animateOpacity: false, children };
    const { rerender } = render(React.createElement(Rotate, { ...base, outAngle: 90, visible: false }));

    rerender(React.createElement(Rotate, { ...base, outAngle: 90, visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ rotate: 'z 90deg' }, { rotate: 'z 10deg' }], expect.any(Object));

    rerender(React.createElement(Rotate, { ...base, outAngle: 90, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ rotate: 'z 10deg' }, { rotate: 'z 90deg' }], expect.any(Object));

    rerender(React.createElement(Rotate, { ...base, fromAngle: -30, outAngle: 90, visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ rotate: 'z -30deg' }, { rotate: 'z 10deg' }], expect.any(Object));

    rerender(React.createElement(Rotate, { ...base, fromAngle: -30, outAngle: 90, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ rotate: 'z 10deg' }, { rotate: 'z 90deg' }], expect.any(Object));

    rerender(React.createElement(Rotate, { ...base, fromAngle: -30, outAngle: 90, toAngle: 0, visible: true }));
    rerender(React.createElement(Rotate, { ...base, fromAngle: -30, outAngle: 90, toAngle: 0, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ rotate: 'z 10deg' }, { rotate: 'z 0deg' }], expect.any(Object));
  });
});
