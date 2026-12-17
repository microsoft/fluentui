'use client';
import * as React from 'react';
import type { ForwardRefComponent } from '@fluentui/react-utilities';
import type { GeometryChartProps, GeometryChartSpec } from '../GeometryChart';
import type { VegaLiteSpec, VegaLiteSemanticMode } from './VegaLiteTypes';
import { buildVegaTooltip, renderVegaTooltip } from './VegaLiteTooltip';
import { VegaLiteCenteredArea as Native } from '../GeometryChart/CenteredAreaChart';
export * from '../GeometryChart/CenteredAreaChart';
export type VegaLiteCenteredAreaProps = Omit<GeometryChartProps, 'spec' | 'renderTooltip' | 'getAriaLabel'> & {
  spec: VegaLiteSpec;
  semanticMode?: VegaLiteSemanticMode;
  renderTooltip?: (row: Record<string, unknown>, unit?: VegaLiteSpec) => React.ReactNode;
  getAriaLabel?: (row: Record<string, unknown>, unit?: VegaLiteSpec) => string;
};
export const VegaLiteCenteredArea: ForwardRefComponent<VegaLiteCenteredAreaProps> = React.forwardRef((props, ref) => {
  const { spec, semanticMode = 'strict', renderTooltip, getAriaLabel, ...rest } = props;
  const nativeSpec = spec as unknown as GeometryChartSpec;
  const tooltip = React.useCallback(
    (row: Record<string, unknown>, unit?: GeometryChartSpec) => {
      const source = unit as unknown as VegaLiteSpec | undefined;
      return renderTooltip
        ? source
          ? renderTooltip(row, source)
          : renderTooltip(row)
        : renderVegaTooltip(source ?? spec, row, { mode: semanticMode });
    },
    [spec, semanticMode, renderTooltip],
  );
  const aria = React.useCallback(
    (row: Record<string, unknown>, unit?: GeometryChartSpec) => {
      const source = unit as unknown as VegaLiteSpec | undefined;
      return getAriaLabel
        ? source
          ? getAriaLabel(row, source)
          : getAriaLabel(row)
        : buildVegaTooltip(source ?? spec, row, { mode: semanticMode }).ariaLabel;
    },
    [spec, semanticMode, getAriaLabel],
  );
  return <Native {...rest} spec={nativeSpec} renderTooltip={tooltip} getAriaLabel={aria} ref={ref} />;
});
VegaLiteCenteredArea.displayName = 'VegaLiteCenteredArea';
