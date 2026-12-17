'use client';

import * as React from 'react';
import type { ForwardRefComponent } from '@fluentui/react-utilities';
import { VegaLiteRangedChart } from './RangedChart';
import { VegaLiteCenteredArea } from './CenteredAreaChart';
import type { GeometryChartProps, GeometryChartSpec } from './GeometryChart.types';

/** Native Fluent geometry chart for ranged bars/rects/ticks and centered filled areas. */
export const GeometryChart: ForwardRefComponent<GeometryChartProps> = React.forwardRef((props, ref) => {
  const spec = props.spec;
  const mark = (unit: GeometryChartSpec) => (typeof unit.mark === 'string' ? unit.mark : unit.mark?.type);
  const centered = !!spec.layer?.some(layer => mark(layer) === 'area') || mark(spec) === 'area';
  return centered ? <VegaLiteCenteredArea {...props} ref={ref} /> : <VegaLiteRangedChart {...props} ref={ref} />;
});
GeometryChart.displayName = 'GeometryChart';
