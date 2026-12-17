import type { GeometryChartSpec } from './GeometryChart.types';

/** Prepare flat native layers from already-materialized data; never execute transforms here. */
export function getVegaLayerUnits(spec: GeometryChartSpec): GeometryChartSpec[] {
  return (
    spec.layer?.map(layer => ({
      ...layer,
      data: layer.data ?? spec.data,
      encoding: { ...spec.encoding, ...layer.encoding },
      config: { ...spec.config, ...layer.config },
    })) ?? [spec]
  );
}
