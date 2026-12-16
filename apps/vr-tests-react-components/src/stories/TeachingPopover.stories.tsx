import * as React from 'react';
import type { Meta } from '@storybook/react-webpack5';
import { makeStyles, shorthands } from '@griffel/react';
import { Steps } from 'storywright';
import type { StoryParameters } from 'storywright';
import {
  TeachingPopover,
  TeachingPopoverBody,
  TeachingPopoverHeader,
  TeachingPopoverSurface,
  TeachingPopoverTitle,
  TeachingPopoverTrigger,
} from '@fluentui/react-teaching-popover';
import type { TeachingPopoverProps } from '@fluentui/react-teaching-popover';
import { tokens } from '@fluentui/react-theme';

import { DARK_MODE, HIGH_CONTRAST, getStoryVariant, TestWrapperDecoratorTallFixedWidth } from '../utilities';

export default {
  title: 'TeachingPopover Converged',
  decorators: [TestWrapperDecoratorTallFixedWidth],
  parameters: {
    storyWright: {
      steps: new Steps()
        .click('#teaching-trigger')
        .snapshot('dismiss rest', { cropTo: '.fui-TeachingPopoverSurface' })
        .hover('.fui-TeachingPopoverSurface button')
        .snapshot('dismiss hover', { cropTo: '.fui-TeachingPopoverSurface' })
        .hover('#teaching-trigger')
        .keys('#teaching-trigger', 'Tab')
        .snapshot('dismiss keyboard focus', { cropTo: '.fui-TeachingPopoverSurface' })
        .end(),
    },
  } satisfies StoryParameters,
} satisfies Meta<typeof TeachingPopover>;

const renderDismiss = (kind: 'Header' | 'Title') => (
  <TeachingPopover open inline trapFocus={false}>
    <TeachingPopoverTrigger disableButtonEnhancement>
      <button id="teaching-trigger">Trigger</button>
    </TeachingPopoverTrigger>
    <TeachingPopoverSurface>
      {kind === 'Header' && <TeachingPopoverHeader>Tips</TeachingPopoverHeader>}
      <TeachingPopoverBody>
        <TeachingPopoverTitle dismissButton={kind === 'Title' ? {} : undefined}>Title</TeachingPopoverTitle>
        This is a teaching popover
      </TeachingPopoverBody>
    </TeachingPopoverSurface>
  </TeachingPopover>
);

export const HeaderDismiss = () => renderDismiss('Header');
export const HeaderDismissDarkMode = getStoryVariant(HeaderDismiss, DARK_MODE);
export const HeaderDismissHighContrast = getStoryVariant(HeaderDismiss, HIGH_CONTRAST);

export const TitleDismiss = () => renderDismiss('Title');
export const TitleDismissDarkMode = getStoryVariant(TitleDismiss, DARK_MODE);
export const TitleDismissHighContrast = getStoryVariant(TitleDismiss, HIGH_CONTRAST);

const useStyles = makeStyles({
  wideContent: {
    boxSizing: 'border-box',
    width: '400px',
    ...shorthands.border('1px', 'dashed', tokens.colorPaletteRedBorder2),
  },
  wideSurface: {
    width: '400px',
  },
  smallViewport: {
    width: '280px',
    height: '300px',
    ...shorthands.border('2px', 'dashed', tokens.colorPaletteRedBorder2),
  },
});

const longText =
  'This text is longer than one line of the surface. It wraps inside the surface, and the surface keeps its width, ' +
  'however long the text is.';

const WidthExample = ({
  children = longText,
  className,
  positioning,
}: {
  children?: React.ReactNode;
  className?: string;
  positioning?: TeachingPopoverProps['positioning'];
}) => (
  <TeachingPopover open inline trapFocus={false} positioning={positioning}>
    <TeachingPopoverTrigger disableButtonEnhancement>
      <button id="teaching-trigger">Trigger</button>
    </TeachingPopoverTrigger>
    <TeachingPopoverSurface className={className}>
      <TeachingPopoverBody>
        <TeachingPopoverTitle>Title</TeachingPopoverTitle>
        {children}
      </TeachingPopoverBody>
    </TeachingPopoverSurface>
  </TeachingPopover>
);

const cropToSurface = {
  storyWright: { steps: new Steps().snapshot('default', { cropTo: '.fui-TeachingPopoverSurface' }).end() },
} satisfies StoryParameters;

export const LongText = () => <WidthExample />;
LongText.parameters = cropToSurface;

export const WideContent = () => {
  const styles = useStyles();

  return (
    <WidthExample>
      <div className={styles.wideContent}>Content 400px wide that cannot get narrower</div>
    </WidthExample>
  );
};
WideContent.parameters = cropToSurface;

export const WidthInClass = () => {
  const styles = useStyles();

  return <WidthExample className={styles.wideSurface} />;
};
WidthInClass.parameters = cropToSurface;

// The dashed box stands in for a window narrower than the surface.
export const AutoSizeSmallViewport = () => {
  const styles = useStyles();
  const [overflowBoundary, setOverflowBoundary] = React.useState<HTMLElement | null>(null);

  return (
    <div id="small-viewport" className={styles.smallViewport} ref={setOverflowBoundary}>
      <WidthExample positioning={{ overflowBoundary, autoSize: true }} />
    </div>
  );
};
AutoSizeSmallViewport.parameters = {
  storyWright: { steps: new Steps().snapshot('default', { cropTo: '#small-viewport' }).end() },
} satisfies StoryParameters;
