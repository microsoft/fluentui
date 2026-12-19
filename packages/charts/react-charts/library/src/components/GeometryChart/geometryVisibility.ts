import type { GeometryChartSpec } from './GeometryChart.types';

export type GeometryVisibilityOptions = {
  hideLegend?: boolean;
  hideTooltip?: boolean;
};

/** Applies caller visibility controls without mutating authored geometry specs. */
export function withGeometryVisibility(spec: GeometryChartSpec, options: GeometryVisibilityOptions): GeometryChartSpec {
  const { hideLegend, hideTooltip } = options;
  let next = spec;
  const color = spec.encoding?.color;

  if (hideLegend && color && color.legend !== null) {
    next = {
      ...next,
      encoding: {
        ...next.encoding,
        color: {
          ...color,
          legend: null,
        },
      },
    };
  }

  if (hideTooltip) {
    if (next.encoding?.tooltip !== false) {
      next = {
        ...next,
        encoding: {
          ...next.encoding,
          tooltip: false,
        },
      };
    }
    if (typeof next.mark === 'object' && next.mark?.tooltip !== false) {
      next = {
        ...next,
        mark: {
          ...next.mark,
          tooltip: false,
        },
      };
    }
  }

  if (!spec.layer?.length) {
    return next;
  }

  const layer = spec.layer.map(item => withGeometryVisibility(item, options));
  if (layer.every((item, index) => item === spec.layer![index])) {
    return next;
  }

  return {
    ...next,
    layer,
  };
}
