'use client';
import * as React from 'react';
import type { ForwardRefComponent } from '@fluentui/react-utilities';
import type { GeometryChartProps, GeometryChartSpec } from '../GeometryChart';
import type { VegaLiteSpec, VegaLiteSemanticMode } from './VegaLiteTypes';
import { VegaLiteRangedChart as Native } from '../GeometryChart/RangedChart';
export * from '../GeometryChart/RangedChart';
export type VegaLiteRangedChartProps = Omit<GeometryChartProps, 'spec' | 'renderTooltip' | 'getAriaLabel'> & {
  spec: VegaLiteSpec;
  semanticMode?: VegaLiteSemanticMode;
  renderTooltip?: (row: Record<string, unknown>, unit?: VegaLiteSpec) => React.ReactNode;
  getAriaLabel?: (row: Record<string, unknown>, unit?: VegaLiteSpec) => string;
};
export const VegaLiteRangedChart: ForwardRefComponent<VegaLiteRangedChartProps> = React.forwardRef((props, ref) => {
  const { spec, semanticMode: _semanticMode, renderTooltip, getAriaLabel, ...rest } = props;
  const nativeSpec = spec as unknown as GeometryChartSpec;
  const tooltip = React.useCallback(
    (row: Record<string, unknown>, unit?: GeometryChartSpec) => {
      const source = unit as unknown as VegaLiteSpec | undefined;
      return renderTooltip ? (source ? renderTooltip(row, source) : renderTooltip(row)) : null;
    },
    [renderTooltip],
  );
  const aria = React.useCallback(
    (row: Record<string, unknown>, unit?: GeometryChartSpec) => {
      const source = unit as unknown as VegaLiteSpec | undefined;
      return getAriaLabel ? (source ? getAriaLabel(row, source) : getAriaLabel(row)) : '';
    },
    [getAriaLabel],
  );
  return (
    <Native
      {...rest}
      spec={nativeSpec}
      renderTooltip={renderTooltip ? tooltip : undefined}
      getAriaLabel={getAriaLabel ? aria : undefined}
      ref={ref}
    />
  );
});
VegaLiteRangedChart.displayName = 'VegaLiteRangedChart';
