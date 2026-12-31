import * as React from 'react';
import type { AtomMotion, JSXElement, MotionImperativeRef } from '@fluentui/react-components';
import {
  Button,
  createMotionComponent,
  makeStyles,
  motionTokens,
  Spinner,
  spinnerClassNames,
  tokens,
} from '@fluentui/react-components';

const STATIC_REDUCED_MOTION = {
  keyframes: [{ rotate: '0deg' }, { rotate: '0deg' }],
  duration: 1,
  iterations: 1,
};

// A custom motion component that replaces the entire Spinner animation under a single handle
// using `AtomMotion.target` for the descendant tail and arc elements.
const DreamySpinnerMotion = createMotionComponent(({ element }) => {
  const duration = 3000;
  const easing = motionTokens.curveEasyEaseMax;

  const atoms: AtomMotion[] = [
    {
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration,
      easing: motionTokens.curveLinear,
      iterations: Infinity,
      reducedMotion: {
        duration: 4500,
      },
    },
  ];

  const tail = element.querySelector(`.${spinnerClassNames.spinnerTail}`);
  if (tail) {
    atoms.push({
      target: tail,
      keyframes: [{ rotate: '-135deg', easing }, { rotate: '0deg', easing }, { rotate: '225deg' }],
      duration,
      easing: motionTokens.curveLinear,
      iterations: Infinity,
      reducedMotion: STATIC_REDUCED_MOTION,
    });

    const leadArc = tail.querySelector('[data-fui-spinner-arc="lead"]');
    if (leadArc) {
      atoms.push({
        target: leadArc,
        keyframes: [{ rotate: '0deg', easing }, { rotate: '105deg', easing }, { rotate: '0deg' }],
        duration,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
        reducedMotion: STATIC_REDUCED_MOTION,
      });
    }

    const trailArc = tail.querySelector('[data-fui-spinner-arc="trail"]');
    if (trailArc) {
      atoms.push({
        target: trailArc,
        keyframes: [{ rotate: '0deg', easing }, { rotate: '225deg', easing }, { rotate: '0deg' }],
        duration,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
        reducedMotion: STATIC_REDUCED_MOTION,
      });
    }
  }

  return atoms;
});

const useStyles = makeStyles({
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: tokens.spacingVerticalL,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
  },
});

export const MotionCustom = (): JSXElement => {
  const styles = useStyles();
  const motionRef = React.useRef<MotionImperativeRef>(null);
  const [paused, setPaused] = React.useState(false);

  const togglePlayState = () => {
    const nextPaused = !paused;
    setPaused(nextPaused);
    motionRef.current?.setPlayState(nextPaused ? 'paused' : 'running');
  };

  return (
    <div className={styles.container}>
      <Spinner
        label="Direct params (duration: 3000ms, curveEasyEaseMax)"
        spinnerMotion={{ duration: 3000, easing: motionTokens.curveEasyEaseMax }}
      />

      <Spinner
        label="Custom motion component (AtomMotion.target)"
        spinnerMotion={{
          children: (_, motionProps) => <DreamySpinnerMotion {...motionProps} />,
        }}
      />

      <div className={styles.row}>
        <Spinner
          label={paused ? 'Paused via imperativeRef' : 'Playing via imperativeRef'}
          spinnerMotion={{ imperativeRef: motionRef }}
        />
        <Button size="small" onClick={togglePlayState}>
          {paused ? 'Resume' : 'Pause'}
        </Button>
      </div>

      <Spinner label="Motion disabled (spinnerMotion={null})" spinnerMotion={null} />
    </div>
  );
};

MotionCustom.parameters = {
  docs: {
    description: {
      story:
        'The spinner animation can be customized through its single `spinnerMotion` slot using the [Motion APIs](?path=/docs/motion-apis-createmotioncomponent--docs). ' +
        'Pass direct params (`duration`, `easing`) for quick tweaks, supply an `imperativeRef` to pause/resume or adjust playback rate across all four coordinated animations at once, replace the motion component via the slot `children` render function using `AtomMotion.target`, or pass `null` to disable motion.',
    },
  },
};
