import { motionTokens } from '@fluentui/react-motion';
import type { PresenceMotion } from '@fluentui/react-motion';
import { POSITIONING_SLIDE_DIRECTION_VAR_X, POSITIONING_SLIDE_DIRECTION_VAR_Y } from '@fluentui/react-positioning';
import { PopoverSurfaceMotion } from './PopoverSurfaceMotion';

function getPresenceMotionDefinition(
  component: unknown,
): (params: { distance?: number; element: HTMLElement }) => PresenceMotion {
  const obj = component as Record<PropertyKey, unknown>;
  const symbol = Object.getOwnPropertySymbols(obj).find(s => s.toString() === 'Symbol(PRESENCE_MOTION_DEFINITION)');
  if (!symbol) {
    throw new Error('PRESENCE_MOTION_DEFINITION symbol not found');
  }
  return obj[symbol] as (params: { distance?: number; element: HTMLElement }) => PresenceMotion;
}

describe('PopoverSurfaceMotion', () => {
  const motionFn = getPresenceMotionDefinition(PopoverSurfaceMotion);

  it.each<[number | undefined, number]>([
    [undefined, 10],
    [0, 0],
    [19, 19],
  ])('produces exact enter fade+slide keyframes and empty exit for distance=%s', (distance, expectedDistance) => {
    const motion = motionFn({
      ...(distance !== undefined ? { distance } : {}),
      element: document.createElement('div'),
    });

    expect(motion).toStrictEqual({
      enter: [
        {
          keyframes: [{ opacity: 0 }, { opacity: 1 }],
          duration: motionTokens.durationSlower,
          easing: motionTokens.curveDecelerateMid,
          delay: 0,
          fill: 'both',
        },
        {
          keyframes: [
            {
              translate: `calc(var(${POSITIONING_SLIDE_DIRECTION_VAR_X}, 0px) * ${expectedDistance}) calc(var(${POSITIONING_SLIDE_DIRECTION_VAR_Y}, 0px) * ${expectedDistance})`,
            },
            { translate: '0px 0px' },
          ],
          duration: motionTokens.durationSlower,
          easing: motionTokens.curveDecelerateMid,
          delay: 0,
          composite: 'accumulate',
        },
      ],
      exit: [],
    });
  });
});
