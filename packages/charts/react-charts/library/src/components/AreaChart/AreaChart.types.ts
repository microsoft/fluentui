import type { RenderFunction } from '../../utilities/index';
import type {
  ChartProps,
  RefArrayData,
  Basestate,
  LineChartDataPoint,
  LineChartPoints,
  CustomizedCalloutData,
  Margins,
} from '../../types/index';
import type {
  CartesianChartStyles,
  CartesianChartStyleProps,
  CartesianChartProps,
  ChildProps,
} from '../CommonComponents/CartesianChart.types';
import type { GeometryChartSpec } from '../GeometryChart';

export type { ChildProps, RefArrayData, Basestate, LineChartDataPoint, LineChartPoints, Margins };

/**
 * Area Chart properties.
 * {@docCategory AreaChart}
 */
export interface AreaChartProps extends CartesianChartProps {
  /**
   * Native centered-area geometry for `AreaChart` consumers.
   * Use this to keep AreaChart as the public surface while opting into geometry semantics;
   * use `GeometryChart` directly when a generic geometry entry point is preferred.
   * Takes precedence over legacy data when provided.
   */
  geometry?: GeometryChartSpec;
  /** Data to render in the chart; optional when native geometry is supplied. */
  data?: ChartProps;

  /**
   * Call to provide customized styling that will layer on top of the variant rules.
   */
  styles?: CartesianChartStyles;

  /**
   * Define a custom callout renderer for a data point
   */
  onRenderCalloutPerDataPoint?: RenderFunction<CustomizedCalloutData>;

  /**
   * Define a custom callout renderer for a stack; default is to render per data point
   */
  onRenderCalloutPerStack?: RenderFunction<CustomizedCalloutData>;

  /**
   * The prop used to define the culture to localized the numbers
   */
  culture?: string;

  /**
   * @default false
   * The prop used to enable the perf optimization
   */
  enablePerfOptimization?: boolean;

  /*
   * Optimize area chart rendering for large data set.
   */
  optimizeLargeData?: boolean;

  /**
   * @default false
   * The prop used to enable gradient fill color for the chart.
   */
  enableGradient?: boolean;

  /**
   * @default tonexty
   * The prop used to define the Y axis mode (tonexty or tozeroy)
   */
  mode?: 'tozeroy' | 'tonexty';
}

/**
 * Area Chart styles
 * {@docCategory AreaChart}
 */
export interface AreaChartStyles extends CartesianChartStyles {}

/**
 * Area Chart style properties
 * {@docCategory AreaChart}
 */
export interface AreaChartStyleProps extends CartesianChartStyleProps {}
