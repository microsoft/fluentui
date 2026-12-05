import { motionTokens } from '@fluentui/react-motion';
import type { PresenceMotion } from '@fluentui/react-motion';
import { getPositionTransform, OverlaySurfaceBackdropMotion } from './drawerMotions';
import type { OverlayDrawerSurfaceMotionParams } from './drawerMotions';

function getPresenceMotionDefinition(
  component: unknown,
): (params: OverlayDrawerSurfaceMotionParams & { element: HTMLElement }) => PresenceMotion {
  const obj = component as Record<PropertyKey, unknown>;
  const symbol = Object.getOwnPropertySymbols(obj).find(s => s.toString() === 'Symbol(PRESENCE_MOTION_DEFINITION)');
  if (!symbol) {
    throw new Error('PRESENCE_MOTION_DEFINITION symbol not found');
  }
  return obj[symbol] as (params: OverlayDrawerSurfaceMotionParams & { element: HTMLElement }) => PresenceMotion;
}

describe('getPositionTransform', () => {
  it('should return the correct transform for start position', () => {
    expect(getPositionTransform('start', 'medium', 'rtl')).toBe('translate3d(var(medium), 0, 0)');
    expect(getPositionTransform('start', 'medium', 'ltr')).toBe('translate3d(calc(var(medium) * -1), 0, 0)');
  });

  it('should return the correct transform for end position', () => {
    expect(getPositionTransform('end', 'medium', 'rtl')).toBe('translate3d(calc(var(medium) * -1), 0, 0)');
    expect(getPositionTransform('end', 'medium', 'ltr')).toBe('translate3d(var(medium), 0, 0)');
  });

  it('should return the correct transform for bottom position', () => {
    expect(getPositionTransform('bottom', 'medium', 'rtl')).toBe('translate3d(0, var(medium), 0)');
    expect(getPositionTransform('bottom', 'medium', 'ltr')).toBe('translate3d(0, var(medium), 0)');
  });

  it('should return the default transform for undefined or unknown position', () => {
    expect(getPositionTransform('top' as unknown as undefined, 'medium', 'ltr')).toBe('translate3d(0, 0, 0)');
  });

  it('should handle different sizes correctly', () => {
    expect(getPositionTransform('start', 'small', 'ltr')).toBe('translate3d(calc(var(small) * -1), 0, 0)');
    expect(getPositionTransform('end', 'large', 'rtl')).toBe('translate3d(calc(var(large) * -1), 0, 0)');
    expect(getPositionTransform('bottom', 'full', 'ltr')).toBe('translate3d(0, var(full), 0)');
  });
});

describe('OverlaySurfaceBackdropMotion', () => {
  const motionFn = getPresenceMotionDefinition(OverlaySurfaceBackdropMotion);

  it.each<[OverlayDrawerSurfaceMotionParams['size'], number]>([
    ['small', motionTokens.durationGentle],
    ['medium', motionTokens.durationSlow],
    ['large', motionTokens.durationSlower],
    ['full', motionTokens.durationUltraSlow],
  ])('produces exact fade enter and exit keyframes for size=%s', (size, duration) => {
    const motion = motionFn({ size, element: document.createElement('div') });

    expect(motion).toStrictEqual({
      enter: {
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        duration,
        easing: motionTokens.curveLinear,
        delay: 0,
        fill: 'both',
      },
      exit: {
        keyframes: [{ opacity: 1 }, { opacity: 0 }],
        duration,
        easing: motionTokens.curveLinear,
        delay: 0,
        fill: 'both',
      },
    });
  });
});
