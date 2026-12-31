import * as React from 'react';
import type { AtomMotion, JSXElement } from '@fluentui/react-components';
import {
  Body1,
  createMotionComponent,
  makeStyles,
  motionTokens,
  Spinner,
  spinnerClassNames,
  Subtitle2,
  Switch,
  Text,
  tokens,
} from '@fluentui/react-components';

// Distinct semantic token colors for each animated layer in the breakdown
const colors = {
  rotation: tokens.colorNeutralForeground2,
  tail: tokens.colorBrandForeground1,
  leadArc: tokens.colorPaletteRedForeground1,
  trailArc: tokens.colorPaletteGreenForeground1,
};

const STATIC_REDUCED_MOTION = {
  keyframes: [{ rotate: '0deg' }, { rotate: '0deg' }],
  duration: 1,
  iterations: 1,
};

type BreakdownLayer = 'rotation' | 'tail' | 'leadArc' | 'trailArc';

function createLayerBreakdownMotion(layers: BreakdownLayer[]) {
  const layerSet = new Set(layers);

  return createMotionComponent<{ duration?: number }>(({ element, duration = 1500 }) => {
    const easing = motionTokens.curveEasyEase;
    const atoms: AtomMotion[] = [];

    if (layerSet.has('rotation')) {
      atoms.push({
        keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
        duration,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
        reducedMotion: {
          duration: Math.round(duration * 1.2),
        },
      });
    }

    const tail = element.querySelector(`.${spinnerClassNames.spinnerTail}`);
    if (tail) {
      if (layerSet.has('tail')) {
        atoms.push({
          target: tail,
          keyframes: [{ rotate: '-135deg', easing }, { rotate: '0deg', easing }, { rotate: '225deg' }],
          duration,
          easing: motionTokens.curveLinear,
          iterations: Infinity,
          reducedMotion: STATIC_REDUCED_MOTION,
        });
      }

      if (layerSet.has('leadArc')) {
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
      }

      if (layerSet.has('trailArc')) {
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
    }

    return atoms;
  });
}

const LeadArcOnlyMotion = createLayerBreakdownMotion(['leadArc']);
const TrailArcOnlyMotion = createLayerBreakdownMotion(['trailArc']);
const TailOnlyMotion = createLayerBreakdownMotion(['tail']);
const RotationOnlyMotion = createLayerBreakdownMotion(['rotation']);
const DualArcsMotion = createLayerBreakdownMotion(['leadArc', 'trailArc']);
const DualArcsAndTailMotion = createLayerBreakdownMotion(['leadArc', 'trailArc', 'tail']);

const useStyles = makeStyles({
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXXL,
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacingHorizontalL,
  },
  spinnerCell: {
    flexShrink: 0,
    width: '48px',
    display: 'flex',
    justifyContent: 'center',
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalXS}`,
    overflow: 'visible',
  },
  text: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS,
  },
  label: {
    fontFamily: tokens.fontFamilyMonospace,
  },
  dashedRing: {
    backgroundColor: tokens.colorTransparentBackground,
    backgroundImage:
      'repeating-conic-gradient(color-mix(in srgb, currentcolor 40%, transparent) 0deg 30deg, transparent 30deg 36deg)',
  },
  dualColorArcs: {
    '& > [data-fui-spinner-arc="lead"]': { color: colors.leadArc },
    '& > [data-fui-spinner-arc="trail"]': { color: colors.trailArc },
  },
  dualColorArcsSeparated: {
    '& > [data-fui-spinner-arc="lead"]': { color: colors.leadArc },
    '& > [data-fui-spinner-arc="trail"]': { color: colors.trailArc, transform: 'rotate(120deg)' },
  },
  leadArcOnly: {
    '& > [data-fui-spinner-arc="lead"]': { color: colors.leadArc },
    '& > [data-fui-spinner-arc="trail"]': { display: 'none' },
  },
  trailArcOnly: {
    '& > [data-fui-spinner-arc="lead"]': { display: 'none' },
    '& > [data-fui-spinner-arc="trail"]': { color: colors.trailArc, transform: 'rotate(120deg)' },
  },
  maskZoneOverlay: {
    position: 'relative',
    overflow: 'visible',
    '::after': {
      content: '""',
      position: 'absolute',
      inset: `calc(-1 * ${tokens.spacingVerticalXS})`,
      borderRadius: tokens.borderRadiusCircular,
      backgroundImage: `conic-gradient(${tokens.colorPaletteRedForeground1} 105deg, ${tokens.colorTransparentBackground} 105deg)`,
      opacity: 0.2,
      maskImage:
        'radial-gradient(closest-side, transparent calc(100% - 10px), black calc(100% - 10px) calc(100% - 2px), transparent calc(100% - 2px) 100%)',
    },
  },
});

/**
 * A "slots breakdown" of the Spinner, progressively building up from static structure to full animation.
 */
export const SlotsBreakdown = (): JSXElement => {
  const styles = useStyles();
  const [halfSpeed, setHalfSpeed] = React.useState(true);
  const duration = halfSpeed ? 3000 : 1500;

  return (
    <div className={styles.container}>
      {/* --- Static structure --- */}
      <div className={styles.section}>
        <Subtitle2>Static structure</Subtitle2>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner size="extra-large" spinner={{}} spinnerTail={{ style: { opacity: 0 } }} spinnerMotion={null} />
          </div>
          <div className={styles.text}>
            <Text size={300} weight="semibold">
              spinner slot — ring track
            </Text>
            <Body1>
              The <code>spinner</code> slot is a span with a radial-gradient mask that punches out a ring shape. Its
              foreground color (<code>currentcolor</code>) is inherited by the arc segments inside.
            </Body1>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              size="extra-large"
              spinnerTail={{ style: { maskImage: 'none' }, className: styles.leadArcOnly }}
              spinnerMotion={null}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} weight="semibold">
              spinnerTail slot — <span style={{ color: colors.leadArc }}>lead arc</span> (unmasked)
            </Text>
            <Body1>
              The <code>spinnerTail</code> slot is positioned inside <code>spinner</code>. It contains two 135° arc
              segments drawn with conic-gradient. This is the first arc, shown unmasked at its rest position (0°). Two
              arcs are needed because no single arc width can achieve both the 30° minimum and 255° maximum visible
              range.
            </Body1>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              size="extra-large"
              spinnerTail={{
                style: { maskImage: 'none' },
                className: styles.trailArcOnly,
              }}
              spinnerMotion={null}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} weight="semibold">
              spinnerTail slot — <span style={{ color: colors.trailArc }}>trail arc</span> (unmasked)
            </Text>
            <Body1>
              The second arc, identical in shape (135°) and also at rest (0°). At rest both arcs overlap completely —
              their animations rotate them to different positions to create the expanding/contracting tail effect.
            </Body1>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              size="extra-large"
              className={styles.maskZoneOverlay}
              spinnerTail={{
                className: styles.dualColorArcsSeparated,
                style: {
                  maskImage: 'conic-gradient(transparent 105deg, white 105deg)',
                },
              }}
              spinnerMotion={null}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} weight="semibold">
              spinnerTail slot — mask applied
            </Text>
            <Body1>
              The mask hides the first 105° (= 135° arc − 30° desired minimum). Here the masked zone is shown
              semi-transparently so you can see what's hidden. The{' '}
              <span style={{ color: colors.leadArc }}>lead arc</span> at 0° has only its 105–135° sliver peeking
              through. The <span style={{ color: colors.trailArc }}>trail arc</span>, shown here rotated to 120°, is
              fully visible.
            </Body1>
          </div>
        </div>
      </div>

      {/* --- Speed toggle for animated sections --- */}
      <div className={styles.section}>
        <Subtitle2>Animations</Subtitle2>
        <Body1>
          All four animations are coordinated by a single <code>spinnerMotion</code> slot using{' '}
          <code>AtomMotion.target</code> and CSS <code>rotate</code> transforms, running on the compositor thread.
        </Body1>
        <Switch
          checked={halfSpeed}
          onChange={(_, data) => setHalfSpeed(data.checked)}
          label={halfSpeed ? '0.5× speed' : '1× speed'}
        />
      </div>

      {/* --- Individual motion layers --- */}
      <div className={styles.section}>
        <Subtitle2>Individual motion layers</Subtitle2>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              key={`lead-${halfSpeed}`}
              size="extra-large"
              spinner={{ style: { color: colors.leadArc } }}
              spinnerMotion={{
                children: (_, props) => <LeadArcOnlyMotion {...props} duration={duration} />,
              }}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} className={styles.label} style={{ color: colors.leadArc }}>
              lead arc atom
            </Text>
            <Body1>
              Targets <code>[data-fui-spinner-arc=&quot;lead&quot;]</code> inside <code>spinnerTail</code>. Rotates the
              135° segment from 0° → 105° → 0°. As it rotates, more of the segment extends past the tail mask edge,
              growing the visible arc.
            </Body1>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              key={`trail-${halfSpeed}`}
              size="extra-large"
              spinner={{ style: { color: colors.trailArc } }}
              spinnerMotion={{
                children: (_, props) => <TrailArcOnlyMotion {...props} duration={duration} />,
              }}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} className={styles.label} style={{ color: colors.trailArc }}>
              trail arc atom
            </Text>
            <Body1>
              Targets <code>[data-fui-spinner-arc=&quot;trail&quot;]</code> inside <code>spinnerTail</code>. Rotates
              from 0° → 225° → 0°. Together with the lead arc, the two arcs pulse the visible tail between 30° and 255°.
            </Body1>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              key={`tail-${halfSpeed}`}
              size="extra-large"
              spinner={{ style: { color: colors.tail } }}
              spinnerMotion={{
                children: (_, props) => <TailOnlyMotion {...props} duration={duration} />,
              }}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} className={styles.label} style={{ color: colors.tail }}>
              tail sweep atom
            </Text>
            <Body1>
              Targets <code>spinnerTail</code>. Sweeps the tail container (and its 105° mask) from -135° to 225°,
              repositioning where the arc segments are visible through the mask window.
            </Body1>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              key={`rotation-${halfSpeed}`}
              size="extra-large"
              spinner={{ className: styles.dashedRing, style: { color: colors.rotation } }}
              spinnerTail={{ style: { opacity: 0 } }}
              spinnerMotion={{
                children: (_, props) => <RotationOnlyMotion {...props} duration={duration} />,
              }}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} className={styles.label} style={{ color: colors.rotation }}>
              outer rotation atom
            </Text>
            <Body1>
              Targets <code>spinner</code>. Continuous 360° rotation of the entire spinner element — ring, tail mask,
              and arcs all spin together as one unit. The dashed ring makes the rotation visible in isolation.
            </Body1>
          </div>
        </div>
      </div>

      {/* --- Progressive composition --- */}
      <div className={styles.section}>
        <Subtitle2>Progressive composition</Subtitle2>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              key={`comp1-${halfSpeed}`}
              size="extra-large"
              spinner={{ style: { color: colors.leadArc } }}
              spinnerMotion={{
                children: (_, props) => <LeadArcOnlyMotion {...props} duration={duration} />,
              }}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} weight="semibold">
              lead arc only
            </Text>
            <Body1>
              The leading arc segment pulses in and out of the mask. On its own it produces a small flickering arc.
            </Body1>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              key={`comp2-${halfSpeed}`}
              size="extra-large"
              spinnerTail={{ className: styles.dualColorArcs }}
              spinnerMotion={{
                children: (_, props) => <DualArcsMotion {...props} duration={duration} />,
              }}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} weight="semibold">
              + trail arc
            </Text>
            <Body1>
              Adding the trailing arc extends the pulse range from 30°–135° to 30°–255°. The arc now breathes wide.
            </Body1>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              key={`comp3-${halfSpeed}`}
              size="extra-large"
              spinnerTail={{ className: styles.dualColorArcs }}
              spinnerMotion={{
                children: (_, props) => <DualArcsAndTailMotion {...props} duration={duration} />,
              }}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} weight="semibold">
              + tail sweep
            </Text>
            <Body1>
              The tail sweep rotates the mask window, giving the pulsing arc a sense of direction and travel.
            </Body1>
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.spinnerCell}>
            <Spinner
              size="extra-large"
              spinner={{ className: styles.dashedRing, style: { color: colors.rotation } }}
              spinnerTail={{ className: styles.dualColorArcs }}
              spinnerMotion={{ duration }}
            />
          </div>
          <div className={styles.text}>
            <Text size={300} weight="semibold">
              + outer rotation (default spinnerMotion)
            </Text>
            <Body1>
              Finally, the outer rotation spins the entire assembly for continuous circular motion — the complete
              Spinner, tuned here via direct params (<code>spinnerMotion=&#123;&#123; duration &#125;&#125;</code>).
            </Body1>
          </div>
        </div>
      </div>
    </div>
  );
};

SlotsBreakdown.parameters = {
  docs: {
    description: {
      story:
        'A progressive "exploded view" of the Spinner\'s internal architecture. ' +
        'The spinner achieves its expanding/contracting tail effect using only CSS rotation transforms driven by a single `spinnerMotion` slot, ' +
        'which runs on the compositor thread and stays jank-free even under heavy main-thread load. ' +
        'Two arc segments rotating behind a conic-gradient mask create the illusion of an arc that grows and shrinks — ' +
        'no animated gradients or clip-paths needed.',
    },
  },
};
