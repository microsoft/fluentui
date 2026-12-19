import type * as React from 'react';

/** Data row for native geometry charts. Field paths support dot/bracket access. */
export type GeometryChartRow = Record<string, unknown>;
export type GeometryChartMark = 'bar' | 'rect' | 'tick' | 'area';
export type GeometryChartMarkName = GeometryChartMark | (string & {});
export type GeometryChartInterpolation =
  | 'linear'
  | 'step'
  | 'step-before'
  | 'step-after'
  | 'basis'
  | 'cardinal'
  | 'monotone'
  | 'natural';
export type GeometryChartSort =
  | 'ascending'
  | 'descending'
  | null
  | string[]
  | { field?: string; op?: string | Record<string, unknown>; order?: 'ascending' | 'descending' };
export type GeometryChartAxis = {
  title?: string | null;
  format?: string;
  values?: (string | number)[];
  tickCount?: number;
};
export type GeometryChartScale = {
  type?: string;
  domain?: (number | string)[];
  range?: (number | string)[];
  scheme?: string;
  zero?: boolean;
  reverse?: boolean;
  paddingInner?: number;
  paddingOuter?: number;
  clamp?: boolean;
};
export type GeometryChartPosition = {
  field?: string;
  type?: string;
  axis?: GeometryChartAxis | null;
  value?: number | string | Date;
  datum?: number | string | Date;
  scale?: GeometryChartScale | null;
  sort?: GeometryChartSort;
  bin?: boolean | object;
  stack?: null | 'zero' | 'center' | 'normalize';
  aggregate?: string | Record<string, unknown>;
  title?: string;
  timeUnit?: string;
  impute?: null;
};
export type GeometryChartColor = {
  field?: string;
  type?: string;
  value?: string;
  legend?: { title?: string | null; disable?: boolean } | null;
  scale?: GeometryChartScale | null;
  condition?: { test: string; value: string };
};
export type GeometryChartTooltipField = { field: string; title?: string; format?: string; tooltip?: boolean };
export type GeometryChartEncoding = {
  x?: GeometryChartPosition;
  y?: GeometryChartPosition;
  x2?: GeometryChartPosition;
  y2?: GeometryChartPosition;
  xOffset?: GeometryChartPosition;
  yOffset?: GeometryChartPosition;
  color?: GeometryChartColor;
  order?: GeometryChartPosition | GeometryChartPosition[];
  detail?: GeometryChartPosition | GeometryChartPosition[];
  tooltip?: boolean | null | GeometryChartTooltipField | GeometryChartTooltipField[];
};
export type GeometryChartMarkDefinition = {
  type: GeometryChartMarkName;
  orient?: 'horizontal' | 'vertical';
  cornerRadiusEnd?: number;
  width?: number;
  height?: number;
  size?: number;
  thickness?: number;
  color?: string;
  opacity?: number;
  fillOpacity?: number;
  interpolate?: GeometryChartInterpolation | (string & {});
  tooltip?: boolean | null;
};
export type GeometryChartData = { values?: GeometryChartRow[] };
/** Native geometry specification. Vega translations can be structurally mapped to this contract without owning rendering. */
export type GeometryChartSpec = {
  mark?: GeometryChartMarkName | GeometryChartMarkDefinition;
  data?: GeometryChartData;
  encoding?: GeometryChartEncoding;
  layer?: GeometryChartSpec[];
  title?: string | { text: string; subtitle?: string };
  description?: string;
  width?: number | 'container';
  height?: number | 'container';
  config?: Record<string, unknown>;
  resolve?: {
    scale?: Record<string, string | undefined>;
    axis?: Record<string, string | undefined>;
    legend?: Record<string, string>;
  };
  concat?: unknown;
  hconcat?: unknown;
  vconcat?: unknown;
  facet?: unknown;
  repeat?: unknown;
  spec?: unknown;
};
export type GeometryChartTooltip = { fields: { title: string; value: string }[]; ariaLabel: string; disabled: boolean };
/** Native geometry chart props. Rows are never mutated; focus and hover callbacks preserve their original identities. */
export type GeometryChartProps = Omit<React.ComponentPropsWithoutRef<'div'>, 'children'> & {
  spec: GeometryChartSpec;
  width?: number;
  height?: number;
  hideTitle?: boolean;
  hideLegend?: boolean;
  hideTooltip?: boolean;
  selectedLegends?: string[];
  // eslint-disable-next-line @nx/workspace-consistent-callback-type -- Native legend selection passes keys, not a DOM event.
  onLegendChange?: (keys: string[]) => void;
  renderTooltip?: (row: GeometryChartRow, unit?: GeometryChartSpec) => React.ReactNode;
  getAriaLabel?: (row: GeometryChartRow, unit?: GeometryChartSpec) => string;
};
