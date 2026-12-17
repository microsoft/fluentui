import * as React from 'react';
import { format } from 'd3-format';
import { readVegaField } from './field';
import type { GeometryChartRow, GeometryChartSpec, GeometryChartTooltip } from './GeometryChart.types';

const own = (value: unknown, key: string): unknown => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }
  const property = Object.getOwnPropertyDescriptor(value, key);
  return property && 'value' in property && typeof property.value !== 'function' ? property.value : undefined;
};
const text = (value: unknown): string | undefined => {
  if (value instanceof Date) {
    return new Date(Date.prototype.getTime.call(value)).toISOString();
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return undefined;
};

/** Native default tooltip projection; callers can override it with a typed callback. */
export function getGeometryTooltip(spec: GeometryChartSpec, row: GeometryChartRow): GeometryChartTooltip {
  const encoding = spec.encoding;
  const mark = typeof spec.mark === 'string' ? undefined : spec.mark;
  const markType = typeof spec.mark === 'string' ? spec.mark : mark?.type;
  const config = spec.config;
  const definition = encoding?.tooltip;
  const policy = [
    own(mark, 'tooltip'),
    own(own(config, markType ?? ''), 'tooltip'),
    own(own(config, 'mark'), 'tooltip'),
  ].find(value => value !== undefined);
  const project = (channels: readonly string[]) =>
    channels.flatMap(channel => {
      const field = own(encoding, channel);
      if (!field || typeof field !== 'object') {
        return [];
      }
      const name = own(field, 'field');
      if (typeof name !== 'string') {
        return [];
      }
      const value = readVegaField(row, name);
      const title = own(field, 'title');
      return value === undefined
        ? []
        : [
            {
              title: typeof title === 'string' ? title : name,
              value,
              format: own(field, 'type') === 'quantitative' ? '' : undefined,
            },
          ];
    });
  const fieldsFor = (fields: { title: string; value: unknown; format?: string }[]) =>
    fields.flatMap(item => {
      let value: string | undefined;
      try {
        value =
          typeof item.value === 'number' && item.format !== undefined
            ? format(item.format)(item.value)
            : text(item.value);
      } catch {
        value = text(item.value);
      }
      return value === undefined ? [] : [{ title: item.title, value }];
    });
  const label = (fields: GeometryChartTooltip['fields']) =>
    fields.map(item => (item.title ? `${item.title}: ${item.value}` : item.value)).join('; ');
  if (
    definition === null ||
    definition === false ||
    (definition === undefined && (policy === null || policy === false))
  ) {
    const fields = fieldsFor(project(['x', 'y']));
    return { fields: [], ariaLabel: label(fields), disabled: true };
  }
  const items = Array.isArray(definition)
    ? definition
    : definition && typeof definition === 'object'
    ? [definition]
    : [];
  const projected =
    items.length || (definition !== undefined && definition !== true)
      ? items.flatMap(item => {
          if (!item || typeof item !== 'object' || own(item, 'tooltip') === false) {
            return [];
          }
          const field = own(item, 'field');
          if (typeof field !== 'string') {
            return [];
          }
          const value = readVegaField(row, field);
          const title = own(item, 'title');
          return value === undefined
            ? []
            : [
                {
                  title: typeof title === 'string' ? title : field,
                  value,
                  format:
                    typeof own(item, 'format') === 'string'
                      ? (own(item, 'format') as string)
                      : own(item, 'type') === 'quantitative'
                      ? ''
                      : undefined,
                },
              ];
        })
      : project(['x', 'x2', 'y', 'y2', 'color', 'xOffset', 'yOffset']);
  const fields = fieldsFor(projected);
  return { fields, ariaLabel: label(fields), disabled: false };
}

export function renderGeometryTooltip(tooltip: GeometryChartTooltip): React.ReactElement | null {
  return tooltip.fields.length ? (
    <dl>
      {tooltip.fields.map((field, index) => (
        <React.Fragment key={index}>
          <dt>{field.title}</dt>
          <dd>{field.value}</dd>
        </React.Fragment>
      ))}
    </dl>
  ) : null;
}
