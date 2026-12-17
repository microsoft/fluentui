'use client';

import * as React from 'react';
import type { ForwardRefComponent } from '@fluentui/react-utilities';
import { mergeClasses } from '@griffel/react';
import { ChartPopover } from '../CommonComponents/ChartPopover';
import { Legends } from '../Legends/Legends';
import {
  getVegaLiteChartDescription,
  renderVegaLiteAxes,
  VegaLiteChartTitle,
  VegaLiteTooltipContainer,
  vegaLiteChartPresentation,
} from './GeometryChartPresentation';
import type { GeometryChartSpec as VegaLiteSpec } from './GeometryChart.types';
import type { useVegaLiteChartInteraction } from './useGeometryChartInteraction';
import { useFluent_unstable } from '@fluentui/react-shared-contexts';

type ShellProps = React.ComponentPropsWithoutRef<'div'> &
  Omit<Parameters<typeof renderVegaLiteAxes>[0], 'id'> & {
    spec: VegaLiteSpec;
    hideTitle?: boolean;
    chartTitle: string;
    svgId: string;
    width: number;
    height: number;
    subject: 'marks' | 'points';
    navigationAttributes: ReturnType<typeof useVegaLiteChartInteraction>['navigationAttributes'];
    navigationKind: 'ranged' | 'centered';
    classes: { root: string; svg: string; axis: string; axisLine: string; tooltip: string };
    beforeNavigation?: React.ReactNode;
    beforeAxes?: React.ReactNode;
    /** Interaction-only targets may extend into SVG gutters; filled geometry stays in children. */
    navigationOverlay?: React.ReactNode;
    legendProps?: React.ComponentProps<typeof Legends>;
    tooltip?: { target: SVGElement; content: React.ReactNode };
  };

/** Shared DOM framing only: neither geometry nor tooltip/mark semantics are normalized here. */
export const VegaLiteChartShell: ForwardRefComponent<ShellProps> = React.forwardRef((props, ref) => {
  const {
    spec,
    hideTitle,
    chartTitle,
    svgId: id,
    width,
    height,
    plotWidth,
    plotHeight,
    axes,
    showXAxis,
    showYAxis,
    subject,
    navigationAttributes,
    navigationKind,
    classes,
    beforeNavigation,
    beforeAxes,
    navigationOverlay,
    legendProps,
    tooltip,
    children,
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    ...rootProps
  } = props;
  const svgDescription = Array.from(
    new Set([...(ariaDescribedBy ?? '').split(/\s+/), `${id}-description`].filter(Boolean)),
  ).join(' ');
  const rtl = useFluent_unstable().dir === 'rtl';

  return (
    <div {...rootProps} ref={ref} className={mergeClasses(classes.root, className)} role="presentation">
      <VegaLiteChartTitle spec={spec} hideTitle={hideTitle} />
      {beforeNavigation}
      <div
        {...navigationAttributes}
        {...(navigationKind === 'ranged'
          ? { 'data-ranged-navigation': 'true' }
          : { 'data-centered-navigation': 'true' })}
      >
        <svg
          id={id}
          className={classes.svg}
          width={width}
          height={height}
          viewBox={`${vegaLiteChartPresentation.viewBox.x} ${vegaLiteChartPresentation.viewBox.y} ${width} ${height}`}
          role="group"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy ?? (ariaLabel ? undefined : `${id}-title`)}
          aria-describedby={svgDescription}
        >
          <title id={`${id}-title`}>{chartTitle}</title>
          <desc id={`${id}-description`}>{getVegaLiteChartDescription(spec, subject)}</desc>
          <defs>
            <clipPath id={`${id}-clip`}>
              <rect width={plotWidth} height={plotHeight} />
            </clipPath>
          </defs>
          {beforeAxes}
          {renderVegaLiteAxes({ id, axes, plotWidth, plotHeight, showXAxis, showYAxis, classes, rtl })}
          <g clipPath={`url(#${id}-clip)`} transform={rtl ? `translate(${plotWidth},0) scale(-1,1)` : undefined}>
            {children}
          </g>
          {navigationOverlay && (
            <g transform={rtl ? `translate(${plotWidth},0) scale(-1,1)` : undefined}>{navigationOverlay}</g>
          )}
        </svg>
      </div>
      {legendProps && <Legends {...legendProps} />}
      {tooltip && (
        <ChartPopover
          isPopoverOpen
          // A scrollable chart surface must not clip the callout or its shadow.
          inline={false}
          positioning={{ target: tooltip.target }}
          customCallout={{
            customizedCallout: (
              <VegaLiteTooltipContainer id={`${id}-tooltip`} className={classes.tooltip}>
                {tooltip.content}
              </VegaLiteTooltipContainer>
            ),
          }}
        />
      )}
    </div>
  );
});
VegaLiteChartShell.displayName = 'VegaLiteChartShell';
