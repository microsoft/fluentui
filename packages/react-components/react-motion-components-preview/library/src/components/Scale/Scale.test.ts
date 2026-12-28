import * as React from 'react';
import { render } from '@testing-library/react';
import { expectPresenceMotionFunction, expectPresenceMotionArray, mockAnimation } from '../../testing/testUtils';
import { Scale } from './Scale';

describe('Scale', () => {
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
    expectPresenceMotionFunction(Scale);
  });

  it('generates a motion definition from the static function', () => {
    expectPresenceMotionArray(Scale);
  });

  it('supports temporal fromScale/inScale/toScale including symmetric fallback and zero exit', () => {
    const params = { fromScale: 0.75, inScale: 1.05, animateOpacity: false, children };
    const { rerender } = render(React.createElement(Scale, { ...params, visible: false }));

    rerender(React.createElement(Scale, { ...params, visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ scale: 0.75 }, { scale: 1.05 }], expect.any(Object));

    rerender(React.createElement(Scale, { ...params, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ scale: 1.05 }, { scale: 0.75 }], expect.any(Object));

    rerender(React.createElement(Scale, { ...params, toScale: 0, visible: true }));
    rerender(React.createElement(Scale, { ...params, toScale: 0, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ scale: 1.05 }, { scale: 0 }], expect.any(Object));
  });

  it('preserves legacy outScale behavior and precedence with temporal params', () => {
    const base = { inScale: 1, animateOpacity: false, children };
    const { rerender } = render(React.createElement(Scale, { ...base, outScale: 0.85, visible: false }));

    rerender(React.createElement(Scale, { ...base, outScale: 0.85, visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ scale: 0.85 }, { scale: 1 }], expect.any(Object));

    rerender(React.createElement(Scale, { ...base, outScale: 0.85, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ scale: 1 }, { scale: 0.85 }], expect.any(Object));

    rerender(React.createElement(Scale, { ...base, fromScale: 0.5, outScale: 0.85, visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ scale: 0.5 }, { scale: 1 }], expect.any(Object));

    rerender(React.createElement(Scale, { ...base, fromScale: 0.5, outScale: 0.85, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ scale: 1 }, { scale: 0.85 }], expect.any(Object));

    rerender(React.createElement(Scale, { ...base, fromScale: 0.5, outScale: 0.85, toScale: 0, visible: true }));
    rerender(React.createElement(Scale, { ...base, fromScale: 0.5, outScale: 0.85, toScale: 0, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ scale: 1 }, { scale: 0 }], expect.any(Object));
  });
});
