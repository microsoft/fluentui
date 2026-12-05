import { motionTokens } from '@fluentui/react-motion';
import type { PresenceMotion } from '@fluentui/react-motion';
import { MessageBarMotion } from './MessageBarGroup.motions';
import type { MessageBarGroupProps } from './MessageBarGroup.types';

function getPresenceMotionDefinition(
  component: unknown,
): (params: { animate?: MessageBarGroupProps['animate']; element: HTMLElement }) => PresenceMotion {
  const obj = component as Record<PropertyKey, unknown>;
  const symbol = Object.getOwnPropertySymbols(obj).find(s => s.toString() === 'Symbol(PRESENCE_MOTION_DEFINITION)');
  if (!symbol) {
    throw new Error('PRESENCE_MOTION_DEFINITION symbol not found');
  }
  return obj[symbol] as (params: { animate?: MessageBarGroupProps['animate']; element: HTMLElement }) => PresenceMotion;
}

describe('MessageBarMotion', () => {
  const motionFn = getPresenceMotionDefinition(MessageBarMotion);

  const expectedExit = {
    keyframes: [{ opacity: 1 }, { opacity: 0 }],
    duration: motionTokens.durationGentle,
    easing: motionTokens.curveLinear,
    delay: 0,
    fill: 'both',
  };

  it('produces exact fade+slide enter and single fade exit when animate="both"', () => {
    const motion = motionFn({ animate: 'both', element: document.createElement('div') });

    expect(motion).toStrictEqual({
      enter: [
        {
          keyframes: [{ opacity: 0 }, { opacity: 1 }],
          duration: motionTokens.durationGentle,
          easing: motionTokens.curveLinear,
          delay: 0,
          fill: 'both',
        },
        {
          keyframes: [{ translate: '0px -100%' }, { translate: '0px 0px' }],
          duration: motionTokens.durationGentle,
          easing: motionTokens.curveLinear,
          delay: 0,
        },
      ],
      exit: expectedExit,
    });
  });

  it.each<[MessageBarGroupProps['animate']]>([['exit-only'], [undefined]])(
    'produces empty enter and single fade exit when animate=%s',
    animate => {
      const motion = motionFn({
        ...(animate !== undefined ? { animate } : {}),
        element: document.createElement('div'),
      });

      expect(motion).toStrictEqual({
        enter: [],
        exit: expectedExit,
      });
    },
  );
});
