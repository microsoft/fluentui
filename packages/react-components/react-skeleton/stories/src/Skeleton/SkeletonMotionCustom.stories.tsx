import * as React from 'react';
import type { JSXElement, MotionImperativeRef } from '@fluentui/react-components';
import {
  Button,
  createMotionComponent,
  Field,
  makeStyles,
  motionTokens,
  Skeleton,
  SkeletonItem,
  tokens,
} from '@fluentui/react-components';

const CustomBreathMotion = createMotionComponent({
  keyframes: [{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }],
  duration: 1800,
  easing: motionTokens.curveEasyEaseMax,
  iterations: Infinity,
  reducedMotion: {
    keyframes: [{ opacity: 1 }, { opacity: 1 }],
    duration: 1,
    iterations: 1,
    fill: 'none',
  },
});

const useStyles = makeStyles({
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    maxWidth: '400px',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
  },
  skeletonGrow: {
    flexGrow: 1,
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
      <Field validationMessage="Direct params (wave, duration: 1500ms, linear)" validationState="none">
        <Skeleton aria-label="Loading with custom wave timing">
          <SkeletonItem skeletonMotion={{ duration: 1500, easing: motionTokens.curveLinear }} />
        </Skeleton>
      </Field>

      <Field validationMessage="Direct params (pulse, duration: 2000ms, curveEasyEaseMax)" validationState="none">
        <Skeleton animation="pulse" aria-label="Loading with custom pulse timing">
          <SkeletonItem skeletonMotion={{ duration: 2000, easing: motionTokens.curveEasyEaseMax }} />
        </Skeleton>
      </Field>

      <Field validationMessage="Custom motion component (slot children render function)" validationState="none">
        <Skeleton animation="pulse" aria-label="Loading with custom motion component">
          <SkeletonItem
            skeletonMotion={{
              children: (_, motionProps) => <CustomBreathMotion {...motionProps} />,
            }}
          />
        </Skeleton>
      </Field>

      <Field
        validationMessage={paused ? 'Paused via imperativeRef' : 'Playing via imperativeRef'}
        validationState="none"
      >
        <div className={styles.row}>
          <Skeleton className={styles.skeletonGrow} aria-label="Loading with imperative motion control">
            <SkeletonItem skeletonMotion={{ imperativeRef: motionRef }} />
          </Skeleton>
          <Button size="small" onClick={togglePlayState}>
            {paused ? 'Resume' : 'Pause'}
          </Button>
        </div>
      </Field>

      <Field validationMessage="Motion disabled (skeletonMotion={null})" validationState="none">
        <Skeleton aria-label="Loading without motion">
          <SkeletonItem skeletonMotion={null} />
        </Skeleton>
      </Field>
    </div>
  );
};

MotionCustom.parameters = {
  docs: {
    description: {
      story:
        'The skeleton item animation can be customized through its `skeletonMotion` slot using the [Motion APIs](?path=/docs/motion-apis-createmotioncomponent--docs). ' +
        'Pass direct params (`duration`, `easing`) for quick timing tweaks, supply an `imperativeRef` to pause/resume or adjust playback rate, replace the motion component via the slot `children` render function, or pass `null` to disable motion.',
    },
  },
};
