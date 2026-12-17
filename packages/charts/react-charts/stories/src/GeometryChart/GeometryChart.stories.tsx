import * as React from 'react';
import { AreaChart, GeometryChart, VerticalBarChart } from '@fluentui/react-charts';
import type { GeometryChartSpec } from '@fluentui/react-charts';

const ranged: GeometryChartSpec = {
  title: 'Native ranged bars',
  width: 520,
  height: 300,
  mark: { type: 'bar', cornerRadiusEnd: 6 },
  data: {
    values: [
      { task: 'Design', start: 1, end: 5 },
      { task: 'Build', start: 3, end: 8 },
      { task: 'Ship', start: 7, end: 10 },
    ],
  },
  encoding: {
    x: { field: 'start', type: 'quantitative', title: 'Week' },
    x2: { field: 'end' },
    y: { field: 'task', type: 'nominal' },
  },
};
const centered: GeometryChartSpec = {
  title: 'Native centered area',
  width: 520,
  height: 300,
  mark: { type: 'area', interpolate: 'monotone' },
  data: {
    values: [
      { x: 0, amount: 2, series: 'A' },
      { x: 1, amount: 3, series: 'A' },
      { x: 2, amount: 5, series: 'A' },
      { x: 0, amount: 1, series: 'B' },
      { x: 1, amount: 4, series: 'B' },
      { x: 2, amount: 2, series: 'B' },
    ],
  },
  encoding: {
    x: { field: 'x', type: 'quantitative' },
    y: { field: 'amount', type: 'quantitative', stack: 'center' },
    color: { field: 'series', type: 'nominal' },
  },
};

export const RangedBars = (): React.ReactElement => <GeometryChart spec={ranged} />;
RangedBars.storyName = 'Ranged bars (native API)';
export const CenteredArea = (): React.ReactElement => <AreaChart geometry={centered} />;
CenteredArea.storyName = 'Centered area (AreaChart native API)';
export const VerticalRanges = (): React.ReactElement => <VerticalBarChart geometry={ranged} />;
VerticalRanges.storyName = 'Ranged bars (VerticalBarChart native API)';
