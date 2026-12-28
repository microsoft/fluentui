import * as React from 'react';
import { render } from '@testing-library/react';
import { expectPresenceMotionFunction, expectPresenceMotionArray, mockAnimation } from '../../testing/testUtils';
import { Blur } from './Blur';

describe('Blur', () => {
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
    expectPresenceMotionFunction(Blur);
  });

  it('generates a motion definition from the static function', () => {
    expectPresenceMotionArray(Blur);
  });

  it('supports temporal fromRadius/inRadius/toRadius including symmetric fallback and zero exit', () => {
    const params = { fromRadius: '1rem', inRadius: '2px', animateOpacity: false, children };
    const { rerender } = render(React.createElement(Blur, { ...params, visible: false }));

    rerender(React.createElement(Blur, { ...params, visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ filter: 'blur(1rem)' }, { filter: 'blur(2px)' }],
      expect.any(Object),
    );

    rerender(React.createElement(Blur, { ...params, visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ filter: 'blur(2px)' }, { filter: 'blur(1rem)' }],
      expect.any(Object),
    );

    rerender(React.createElement(Blur, { ...params, toRadius: '0px', visible: true }));
    rerender(React.createElement(Blur, { ...params, toRadius: '0px', visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ filter: 'blur(2px)' }, { filter: 'blur(0px)' }], expect.any(Object));
  });

  it('preserves legacy outRadius behavior and precedence with temporal params', () => {
    const base = { inRadius: '1px', animateOpacity: false, children };
    const { rerender } = render(React.createElement(Blur, { ...base, outRadius: '8px', visible: false }));

    rerender(React.createElement(Blur, { ...base, outRadius: '8px', visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ filter: 'blur(8px)' }, { filter: 'blur(1px)' }], expect.any(Object));

    rerender(React.createElement(Blur, { ...base, outRadius: '8px', visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ filter: 'blur(1px)' }, { filter: 'blur(8px)' }], expect.any(Object));

    rerender(React.createElement(Blur, { ...base, fromRadius: '16px', outRadius: '8px', visible: true }));
    expect(animateSpy).toHaveBeenLastCalledWith(
      [{ filter: 'blur(16px)' }, { filter: 'blur(1px)' }],
      expect.any(Object),
    );

    rerender(React.createElement(Blur, { ...base, fromRadius: '16px', outRadius: '8px', visible: false }));
    expect(animateSpy).toHaveBeenLastCalledWith([{ filter: 'blur(1px)' }, { filter: 'blur(8px)' }], expect.any(Object));

    rerender(
      React.createElement(Blur, { ...base, fromRadius: '16px', outRadius: '8px', toRadius: '0px', visible: true }),
    );
    rerender(
      React.createElement(Blur, { ...base, fromRadius: '16px', outRadius: '8px', toRadius: '0px', visible: false }),
    );
    expect(animateSpy).toHaveBeenLastCalledWith([{ filter: 'blur(1px)' }, { filter: 'blur(0px)' }], expect.any(Object));
  });
});
