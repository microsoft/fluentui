'use client';

import * as React from 'react';
import type { ForwardRefComponent } from '@fluentui/react-utilities';
import { VegaLiteRangedChart } from './RangedChart';
import { VegaLiteCenteredArea } from './CenteredAreaChart';
import type { GeometryChartProps, GeometryChartSpec } from './GeometryChart.types';
import { withGeometryVisibility } from './geometryVisibility';

/** Native Fluent geometry chart for ranged bars/rects/ticks and centered filled areas.
 *
 * Use this generic surface when the caller already owns a geometry spec. Use
 * `AreaChart.geometry`, `VerticalBarChart.geometry` or
 * `HorizontalBarChartWithAxis.geometry` when a chart family API should remain
 * the primary owner.
 */
export const GeometryChart: ForwardRefComponent<GeometryChartProps> = React.forwardRef((props, ref) => {
  const { spec, hideLegend, hideTooltip, ...rest } = props;
  const visibleSpec = withGeometryVisibility(spec, { hideLegend, hideTooltip });
  const mark = (unit: GeometryChartSpec) => (typeof unit.mark === 'string' ? unit.mark : unit.mark?.type);
  const centered = !!visibleSpec.layer?.some(layer => mark(layer) === 'area') || mark(visibleSpec) === 'area';
  return centered ? (
    <VegaLiteCenteredArea {...rest} spec={visibleSpec} ref={ref} />
  ) : (
    <VegaLiteRangedChart {...rest} spec={visibleSpec} ref={ref} />
  );
});
GeometryChart.displayName = 'GeometryChart';
