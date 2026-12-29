import {
  transformVegaLiteToLineChartProps,
  transformVegaLiteToVerticalBarChartProps,
  transformVegaLiteToHistogramProps,
  transformVegaLiteToPolarChartProps,
  transformVegaLiteToGroupedVerticalBarChartProps,
  transformVegaLiteToVerticalStackedBarChartProps,
  transformVegaLiteToScatterChartProps,
  transformVegaLiteToHorizontalBarChartProps,
  transformVegaLiteToDonutChartProps,
  transformVegaLiteToHeatMapChartProps,
  getVegaLiteLegendsProps,
  getVegaLiteTitles,
} from './VegaLiteSchemaAdapter';
import type { VegaLiteSpec } from './VegaLiteTypes';
import { color as d3Color } from 'd3-color';
import { getValidVegaColor } from './VegaLiteColorAdapter';
import { DataVizPalette, getColorFromToken } from '../../utilities/colors';
import { specialChartNames } from '../../utilities/test-data/specialChartNames';
import { getChartTitleInlineStyles } from '../../utilities/Common.styles';

const colorMap = new Map<string, string>();

describe('VegaLiteSchemaAdapter', () => {
  beforeEach(() => {
    // Clear colorMap before each test to ensure test isolation
    colorMap.clear();
  });

  describe('transformVegaLiteToGroupedVerticalBarChartProps', () => {
    test('Should preserve special category names without modifying Object.prototype', () => {
      const legend = 'vegaCategoryPrototypeProbe';
      const originalConstructor = Object.prototype.constructor;
      const originalPrototypeProperties = Object.getOwnPropertyNames(Object.prototype);
      const spec: VegaLiteSpec = {
        mark: 'bar',
        data: {
          values: [
            { category: '__proto__', series: legend, value: 10 },
            { category: 'constructor', series: legend, value: 20 },
            { category: 'prototype', series: legend, value: 30 },
          ],
        },
        encoding: {
          x: { field: 'category', type: 'nominal' },
          y: { field: 'value', type: 'quantitative' },
          color: { field: 'series', type: 'nominal' },
          xOffset: { field: 'series' },
        },
      };

      try {
        const result = transformVegaLiteToGroupedVerticalBarChartProps(spec, { current: colorMap }, false);

        expect(result.data).toEqual([
          { name: '__proto__', series: [expect.objectContaining({ data: 10, legend })] },
          { name: 'constructor', series: [expect.objectContaining({ data: 20, legend })] },
          { name: 'prototype', series: [expect.objectContaining({ data: 30, legend })] },
        ]);
        expect(Object.prototype.constructor).toBe(originalConstructor);
        expect(Object.getOwnPropertyNames(Object.prototype)).toEqual(originalPrototypeProperties);
        expect(Object.prototype).not.toHaveProperty(legend);
      } finally {
        Reflect.deleteProperty(Object.prototype, legend);
        Reflect.deleteProperty(Object, legend);
      }
    });

    test('Should preserve special series names without modifying Object.prototype', () => {
      const originalConstructor = Object.prototype.constructor;
      const originalPrototypeProperties = Object.getOwnPropertyNames(Object.prototype);
      const spec: VegaLiteSpec = {
        mark: 'bar',
        data: {
          values: specialChartNames.map((series, index) => ({ category: 'A', series, value: index + 1 })),
        },
        encoding: {
          x: { field: 'category', type: 'nominal' },
          y: { field: 'value', type: 'quantitative' },
          color: { field: 'series', type: 'nominal' },
          xOffset: { field: 'series' },
        },
      };

      const result = transformVegaLiteToGroupedVerticalBarChartProps(spec, { current: colorMap }, false);

      expect(result.data).toEqual([
        {
          name: 'A',
          series: specialChartNames.map((legend, index) => expect.objectContaining({ legend, data: index + 1 })),
        },
      ]);
      expect(Object.prototype.constructor).toBe(originalConstructor);
      expect(Object.getOwnPropertyNames(Object.prototype)).toEqual(originalPrototypeProperties);
    });
  });

  describe('transform property handling', () => {
    function transformData(values: Array<Record<string, unknown>>, transform: VegaLiteSpec['transform']) {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: { values },
        transform,
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      return transformVegaLiteToLineChartProps(spec, { current: colorMap }, false).data.lineChartData![0].data;
    }

    it.each(['constructor', 'toString', '__proto__'])('does not fold the inherited %s property', field => {
      const points = transformData(
        [{ x: 1, y: 10 }],
        [{ fold: ['y', field] }, { calculate: 'isValid(datum.value) ? 1 : 0', as: 'y' }],
      );

      expect(points).toHaveLength(1);
      expect(points[0]).toMatchObject({ x: 1, y: 1 });
    });

    it.each(['constructor', 'toString', '__proto__'])('preserves the own %s data field when folding', field => {
      const points = transformData([{ x: 1, [field]: 42 }], [{ fold: [field] }, { calculate: 'datum.value', as: 'y' }]);

      expect(points).toHaveLength(1);
      expect(points[0]).toMatchObject({ x: 1, y: 42 });
    });

    it('preserves an own __proto__ field while copying other fields during fold', () => {
      const points = transformData(
        [{ x: 1, y: 10, ['__proto__']: { value: 42 } }],
        [{ fold: ['y'] }, { calculate: 'isValid(datum.__proto__) ? datum.__proto__.value : 0', as: 'y' }],
      );

      expect(points[0]).toMatchObject({ x: 1, y: 42 });
    });

    it('preserves an own __proto__ grouping field during aggregation', () => {
      const points = transformData(
        [{ x: 1, value: { amount: 42 } }],
        [
          { calculate: 'datum.value', as: '__proto__' },
          { aggregate: [{ op: 'count', as: 'count' }], groupby: ['x', '__proto__'] },
          { calculate: 'isValid(datum.__proto__) ? datum.__proto__.amount : 0', as: 'y' },
        ],
      );

      expect(points[0]).toMatchObject({ x: 1, y: 42 });
    });

    it('preserves an aggregate output named __proto__ as an own data field', () => {
      const points = transformData(
        [{ x: 1 }, { x: 1 }],
        [
          { aggregate: [{ op: 'count', as: '__proto__' }], groupby: ['x'] },
          { calculate: 'isValid(datum.__proto__) ? datum.__proto__ : 0', as: 'y' },
        ],
      );

      expect(points[0]).toMatchObject({ x: 1, y: 2 });
    });

    it.each(['count', '__proto__'])('preserves aggregate row coercion with the %s output field', field => {
      const points = transformData(
        [{ x: 1 }, { x: 1 }],
        [
          { aggregate: [{ op: 'count', as: field }], groupby: ['x'] },
          { calculate: `length(toString(datum)) + datum['${field}']`, as: 'y' },
        ],
      );

      expect(points).toHaveLength(1);
      expect(points[0]).toMatchObject({ x: 1, y: 17 });
    });

    it.each(['constructor', 'toString', '__proto__'])('does not materialize an inherited %s grouping field', field => {
      const points = transformData(
        [{ x: 1 }, { x: 1, [field]: undefined }],
        [
          { aggregate: [{ op: 'count', as: 'count' }], groupby: ['x', field] },
          { calculate: `isValid(datum['${field}']) ? -1 : datum.count`, as: 'y' },
        ],
      );

      expect(points).toEqual([expect.objectContaining({ x: 1, y: 2 })]);
    });

    it.each(['constructor', 'toString', '__proto__'])('preserves an own %s grouping field', field => {
      const points = transformData(
        [{ x: 1, [field]: 42 }],
        [
          { aggregate: [{ op: 'count', as: 'count' }], groupby: ['x', field] },
          { calculate: `datum['${field}']`, as: 'y' },
        ],
      );

      expect(points[0]).toMatchObject({ x: 1, y: 42 });
    });

    it.each(['window', 'joinaggregate', 'density'])('groups missing fields as undefined in %s', kind => {
      const grouping: VegaLiteSpec['transform'] =
        kind === 'window'
          ? [{ window: [{ op: 'row_number', as: 'y' }], groupby: ['constructor'] }]
          : kind === 'joinaggregate'
          ? [{ joinaggregate: [{ op: 'count', as: 'y' }], groupby: ['constructor'] }]
          : [
              { density: 'value', groupby: ['constructor'] },
              { calculate: 'datum.value', as: 'x' },
              { calculate: 'isValid(datum.constructor) ? -1 : 1', as: 'y' },
            ];
      const points = transformData(
        [
          { x: 1, value: 0 },
          { x: 2, value: 1, constructor: undefined },
        ],
        grouping,
      );

      if (kind === 'density') {
        expect(points).toHaveLength(21);
        expect(points.every(point => point.y === 1)).toBe(true);
      } else {
        expect(points.map(point => point.y)).toEqual(kind === 'window' ? [1, 2] : [2, 2]);
      }
    });

    it.each(['window', 'joinaggregate'])('preserves __proto__ output and ordinary row coercion in %s', kind => {
      const transform: VegaLiteSpec['transform'] =
        kind === 'window'
          ? [{ window: [{ op: 'count', as: '__proto__' }] }]
          : [{ joinaggregate: [{ op: 'count', as: '__proto__' }] }];
      const points = transformData(
        [{ x: 1 }],
        [...transform, { calculate: 'length(toString(datum)) + datum.__proto__', as: 'y' }],
      );

      expect(points[0]).toMatchObject({ x: 1, y: 16 });
    });

    it.each(['window', 'joinaggregate'])('preserves separate groups for own special fields in %s', kind => {
      const transform: VegaLiteSpec['transform'] =
        kind === 'window'
          ? [{ window: [{ op: 'row_number', as: 'y' }], groupby: ['constructor', 'toString', '__proto__'] }]
          : [{ joinaggregate: [{ op: 'count', as: 'y' }], groupby: ['constructor', 'toString', '__proto__'] }];
      const points = transformData(
        [
          { x: 1, constructor: 'A', toString: 'A', ['__proto__']: 'A' },
          { x: 2, constructor: 'B', toString: 'B', ['__proto__']: 'B' },
          { x: 3, constructor: 'A', toString: 'A', ['__proto__']: 'A' },
        ],
        transform,
      );

      expect(points).toHaveLength(3);
      expect(points).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ x: 1, y: kind === 'window' ? 1 : 2 }),
          expect.objectContaining({ x: 2, y: 1 }),
          expect.objectContaining({ x: 3, y: 2 }),
        ]),
      );
    });

    it.each(['aggregate', 'window', 'joinaggregate'])('ignores inherited input values in %s', kind => {
      const row: Record<string, unknown> = Object.assign(Object.create({ amount: 42 }), { x: 1 });
      const transform: VegaLiteSpec['transform'] =
        kind === 'aggregate'
          ? [{ aggregate: [{ op: 'sum', field: 'amount', as: 'y' }], groupby: ['x'] }]
          : kind === 'window'
          ? [{ window: [{ op: 'sum', field: 'amount', as: 'y' }] }]
          : [{ joinaggregate: [{ op: 'sum', field: 'amount', as: 'y' }] }];
      const points = transformData([row], transform);

      expect(points[0]).toMatchObject({ x: 1, y: 0 });
    });

    it('ignores inherited window sort values', () => {
      const row: Record<string, unknown> = Object.assign(Object.create({ order: 42 }), { x: 1 });
      const points = transformData(
        [row, { x: 2, order: 0 }],
        [{ window: [{ op: 'row_number', as: 'y' }], sort: [{ field: 'order' }] }],
      );

      expect(points.map(point => point.y)).toEqual([1, 2]);
    });

    it('preserves an own __proto__ grouping field and row coercion in density', () => {
      const points = transformData(
        [
          { sample: 0, ['__proto__']: 42 },
          { sample: 1, ['__proto__']: 42 },
        ],
        [
          { density: 'sample', groupby: ['__proto__'] },
          { calculate: 'datum.value', as: 'x' },
          { calculate: 'datum.__proto__ + length(toString(datum))', as: 'y' },
        ],
      );

      expect(points).toHaveLength(21);
      expect(points.every(point => point.y === 57)).toBe(true);
    });

    it('preserves an imputed __proto__ field', () => {
      const points = transformData(
        [
          { x: 1, ['__proto__']: 10 },
          { x: 3, ['__proto__']: 30 },
        ],
        [
          { impute: '__proto__', key: 'x', value: 42 },
          { calculate: 'datum.__proto__ + length(toString(datum))', as: 'y' },
        ],
      );

      expect(points.map(point => point.y)).toEqual([25, 57, 45]);
    });

    it('preserves impute overwrite order when the key and field coincide', () => {
      const points = transformData(
        [{ x: 1 }, { x: 3 }],
        [
          { impute: 'x', key: 'x', value: 2 },
          { calculate: 'datum.x', as: 'y' },
        ],
      );

      expect(points.map(point => point.x)).toEqual([1, 2, 3]);
      expect(points.map(point => point.y)).toEqual([1, 2, 3]);
    });

    it('preserves __proto__ lookup fields without copying inherited fields', () => {
      const points = transformData(
        [{ x: 1 }],
        [
          {
            lookup: 'x',
            from: {
              data: { values: [{ key: 1, ['__proto__']: 42 }] },
              key: 'key',
              fields: ['__proto__', 'constructor'],
            },
          },
          { calculate: 'isValid(datum.constructor) ? -1 : datum.__proto__ + length(toString(datum))', as: 'y' },
        ],
      );

      expect(points[0]).toMatchObject({ x: 1, y: 57 });
    });

    it('matches missing lookup keys as undefined rather than inherited values', () => {
      const points = transformData(
        [{ x: 1 }],
        [
          {
            lookup: 'constructor',
            from: { data: { values: [{ constructor: undefined, value: 42 }] }, key: 'constructor', fields: ['value'] },
          },
          { calculate: 'isValid(datum.value) ? datum.value : -1', as: 'y' },
        ],
      );

      expect(points[0]).toMatchObject({ x: 1, y: 42 });
    });

    it('matches missing secondary lookup keys as undefined', () => {
      const points = transformData(
        [{ x: 1, constructor: undefined }],
        [
          {
            lookup: 'constructor',
            from: { data: { values: [{ value: 42 }] }, key: 'constructor', fields: ['value'] },
          },
          { calculate: 'isValid(datum.value) ? datum.value : -1', as: 'y' },
        ],
      );

      expect(points[0]).toMatchObject({ x: 1, y: 42 });
    });

    it.each(['count', 'sum'] as const)('preserves a __proto__ timeUnit aggregate field for %s', aggregate => {
      const spec: VegaLiteSpec = {
        mark: 'bar',
        data: {
          values: [
            { date: '2026-01-01', ['__proto__']: 20 },
            { date: '2026-01-02', ['__proto__']: 22 },
          ],
        },
        encoding: {
          x: { field: 'date', timeUnit: 'month', type: 'temporal' },
          y: { field: '__proto__', aggregate, type: 'quantitative' },
        },
      };
      const result = transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false);

      expect(result.data).toEqual([expect.objectContaining({ x: 'Jan', y: aggregate === 'count' ? 2 : 42 })]);
    });

    it.each(['regression', 'loess', 'quantile'])('ignores inherited values in %s numeric transforms', kind => {
      const row: Record<string, unknown> = Object.assign(Object.create({ y: 100 }), { x: 3 });
      const transform: VegaLiteSpec['transform'] =
        kind === 'quantile'
          ? [
              { quantile: 'y', probs: [1] },
              { calculate: '1', as: 'x' },
              { calculate: 'datum.value', as: 'y' },
            ]
          : [{ [kind]: 'y', on: 'x' }];
      const points = transformData([{ x: 1, y: 10 }, { x: 2, y: 20 }, row], transform);

      expect(points.map(point => point.y)).toEqual(
        kind === 'regression' ? [10, 20] : kind === 'loess' ? [15, 15] : [20],
      );
    });

    it('preserves ordinary fold, calculate and aggregate results', () => {
      const points = transformData(
        [
          { x: 1, first: 2, second: 3 },
          { x: 2, first: 4, second: 5 },
        ],
        [
          { fold: ['first', 'second'] },
          { calculate: 'pow(datum.value, 2)', as: 'squared' },
          { aggregate: [{ op: 'sum', field: 'squared', as: 'y' }], groupby: ['x'] },
        ],
      );

      expect(points).toEqual([expect.objectContaining({ x: 1, y: 13 }), expect.objectContaining({ x: 2, y: 41 })]);
    });
  });

  describe('transformVegaLiteToLineChartProps', () => {
    test('Should transform basic line chart with quantitative axes', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { x: 1, y: 28 },
            { x: 2, y: 55 },
            { x: 3, y: 43 },
            { x: 4, y: 91 },
            { x: 5, y: 81 },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      expect(result).toMatchSnapshot();
      expect(result.data.lineChartData).toHaveLength(1);
      expect(result.data.lineChartData![0].data).toHaveLength(5);
      expect(result.data.lineChartData![0].legend).toBe('default');
    });

    test('Should transform line chart with temporal x-axis', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { date: '2024-01-01', value: 100 },
            { date: '2024-02-01', value: 150 },
            { date: '2024-03-01', value: 120 },
            { date: '2024-04-01', value: 180 },
          ],
        },
        encoding: {
          x: { field: 'date', type: 'temporal', axis: { title: 'Date' } },
          y: { field: 'value', type: 'quantitative', axis: { title: 'Value' } },
        },
        title: 'Time Series Chart',
      };

      const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      expect(result).toMatchSnapshot();
      expect(result.data.lineChartData).toHaveLength(1);
      expect(result.data.lineChartData![0].data[0].x).toBeInstanceOf(Date);
      expect(result.yAxisTitle).toBe('Value');
    });

    test('Should transform multi-series chart with color encoding', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { x: 1, y: 28, category: 'A' },
            { x: 2, y: 55, category: 'A' },
            { x: 3, y: 43, category: 'A' },
            { x: 1, y: 35, category: 'B' },
            { x: 2, y: 60, category: 'B' },
            { x: 3, y: 50, category: 'B' },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
          color: { field: 'category', type: 'nominal' },
        },
      };

      const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      expect(result).toMatchSnapshot();
      expect(result.data.lineChartData).toHaveLength(2);
      expect(result.data.lineChartData![0].legend).toBe('A');
      expect(result.data.lineChartData![1].legend).toBe('B');
      expect(result.data.lineChartData![0].data).toHaveLength(3);
      expect(result.data.lineChartData![1].data).toHaveLength(3);
    });

    test('Should transform layered spec with line and point marks', () => {
      const spec: VegaLiteSpec = {
        data: {
          values: [
            { x: 1, y: 28 },
            { x: 2, y: 55 },
            { x: 3, y: 43 },
          ],
        },
        layer: [
          {
            mark: 'line',
            encoding: {
              x: { field: 'x', type: 'quantitative' },
              y: { field: 'y', type: 'quantitative' },
            },
          },
          {
            mark: 'point',
            encoding: {
              x: { field: 'x', type: 'quantitative' },
              y: { field: 'y', type: 'quantitative' },
            },
          },
        ],
      };

      const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      expect(result).toMatchSnapshot();
      expect(result.data.lineChartData).toHaveLength(1);
      expect(result.data.lineChartData![0].data).toHaveLength(3);
    });

    test('Should extract axis titles and formats', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { x: 1, y: 100 },
            { x: 2, y: 200 },
          ],
        },
        encoding: {
          x: {
            field: 'x',
            type: 'quantitative',
            axis: { title: 'X Axis', format: '.0f' },
          },
          y: {
            field: 'y',
            type: 'quantitative',
            axis: { title: 'Y Axis', format: '.2f', tickCount: 5 },
          },
        },
        title: 'Chart with Formats',
        width: 800,
        height: 400,
      };

      const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      expect(result).toMatchSnapshot();
      expect(result.tickFormat).toBe('.0f');
      expect(result.yAxisTickFormat).toBe('.2f');
      expect(result.yAxisTickCount).toBe(5);
      expect(result.width).toBe(800);
      expect(result.height).toBe(400);
    });

    test('Should handle interpolation mapping', () => {
      const spec: VegaLiteSpec = {
        mark: {
          type: 'line',
          interpolate: 'monotone',
        },
        data: {
          values: [
            { x: 1, y: 28 },
            { x: 2, y: 55 },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      expect(result).toMatchSnapshot();
      // Vega-Lite 'monotone' maps to 'linear' in Fluent Charts (closest approximation)
      expect(result.data.lineChartData![0].lineOptions?.curve).toBe('linear');
    });

    test('Should handle y-axis domain/range', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { x: 1, y: 50 },
            { x: 2, y: 150 },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: {
            field: 'y',
            type: 'quantitative',
            scale: { domain: [0, 200] },
          },
        },
      };

      const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      expect(result).toMatchSnapshot();
      expect(result.yMinValue).toBe(0);
      expect(result.yMaxValue).toBe(200);
    });

    test('Should hide legend when disabled', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { x: 1, y: 28, category: 'A' },
            { x: 2, y: 55, category: 'B' },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
          color: { field: 'category', type: 'nominal', legend: { disable: true } },
        },
      };

      const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      expect(result).toMatchSnapshot();
      expect(result.hideLegend).toBe(true);
    });

    test('Should throw error for empty spec', () => {
      const spec: VegaLiteSpec = {};

      expect(() => transformVegaLiteToLineChartProps(spec, { current: colorMap }, false)).toThrow(
        'No valid unit specs found',
      );
    });
  });

  describe('getVegaLiteLegendsProps', () => {
    test('Should generate legends for multi-series chart', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { x: 1, y: 28, series: 'Alpha' },
            { x: 2, y: 55, series: 'Beta' },
            { x: 3, y: 43, series: 'Gamma' },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
          color: { field: 'series', type: 'nominal' },
        },
      };

      const result = getVegaLiteLegendsProps(spec, { current: colorMap }, false);

      expect(result).toMatchSnapshot();
      expect(result.legends).toHaveLength(3);
      expect(result.legends.map(l => l.title)).toContain('Alpha');
      expect(result.legends.map(l => l.title)).toContain('Beta');
      expect(result.legends.map(l => l.title)).toContain('Gamma');
      expect(result.canSelectMultipleLegends).toBe(true);
    });

    test('Should return empty legends when no color encoding', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { x: 1, y: 28 },
            { x: 2, y: 55 },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      const result = getVegaLiteLegendsProps(spec, { current: colorMap }, false);

      expect(result).toMatchSnapshot();
      expect(result.legends).toHaveLength(0);
    });
  });

  describe('getVegaLiteTitles', () => {
    test('preserves valid title font, anchor, and padding styles without mutating the schema', () => {
      const title = {
        text: 'Title',
        font: '"Segoe UI", sans-serif',
        fontSize: 24,
        fontWeight: 'BOLD',
        color: 'rgba(0, 120, 212, 0.5)',
        anchor: 'middle' as const,
        offset: 0,
        subtitlePadding: 8,
      };
      const originalTitle = { ...title };
      const spec: VegaLiteSpec = { title, mark: 'line', encoding: {} };

      const result = getVegaLiteTitles(spec);

      expect(result.titleStyles).toEqual({
        titleFont: {
          family: title.font,
          size: 24,
          weight: 700,
          color: title.color,
        },
        titleXAnchor: 'center',
        titlePad: { t: 0, b: 8 },
      });
      expect(
        getChartTitleInlineStyles(
          result.titleStyles?.titleFont,
          result.titleStyles?.titleXAnchor,
          undefined,
          result.titleStyles?.titlePad,
        ),
      ).toEqual({
        fontFamily: title.font,
        fontSize: '24px',
        fontWeight: 700,
        fill: title.color,
        textAlign: 'center',
        padding: '0px 0px 8px 0px',
      });
      expect(spec.title).toEqual(originalTitle);
    });

    test.each([
      { field: 'font', value: 'Arial; --css-injection-sentinel:731' },
      { field: 'font', value: 'Arial\\3b serif' },
      { field: 'color', value: 'red; --css-injection-sentinel:731' },
      { field: 'color', value: 'red;} html{color:red' },
      { field: 'fontSize', value: '24; --css-injection-sentinel:731' },
      { field: 'fontSize', value: 0 },
      { field: 'fontSize', value: -1 },
      { field: 'fontSize', value: NaN },
      { field: 'fontSize', value: Infinity },
    ])('omits invalid title font field $field: $value', ({ field, value }) => {
      const title = { text: 'Title', [field]: value };
      const originalTitle = { ...title };
      const spec: VegaLiteSpec = { title, mark: 'line', encoding: {} };

      const result = getVegaLiteTitles(spec);

      expect(result.titleStyles?.titleFont).toBeUndefined();
      expect(getChartTitleInlineStyles(result.titleStyles?.titleFont)).toEqual({});
      expect(spec.title).toEqual(originalTitle);
    });

    test.each([
      { offset: -10, subtitlePadding: 8 },
      { offset: 4, subtitlePadding: -3 },
      { offset: -10, subtitlePadding: -3 },
      { offset: 0, subtitlePadding: 0 },
    ])('preserves signed title offsets $offset and $subtitlePadding', ({ offset, subtitlePadding }) => {
      const spec: VegaLiteSpec = {
        title: { text: 'Title', offset, subtitlePadding },
        mark: 'line',
        encoding: {},
      };

      expect(getVegaLiteTitles(spec).titleStyles?.titlePad).toEqual({ t: offset, b: subtitlePadding });
      expect(spec.title).toEqual({ text: 'Title', offset, subtitlePadding });
    });

    test.each([
      { field: 'offset', value: '8; --css-injection-sentinel:731' },
      { field: 'subtitlePadding', value: '8; --css-injection-sentinel:731' },
      { field: 'offset', value: '-10' },
      { field: 'subtitlePadding', value: '-3' },
      { field: 'offset', value: -Infinity },
      { field: 'subtitlePadding', value: -Infinity },
      { field: 'offset', value: NaN },
      { field: 'subtitlePadding', value: Infinity },
    ])('omits invalid title padding $field: $value', ({ field, value }) => {
      const spec: VegaLiteSpec = {
        title: { text: 'Title', [field]: value },
        mark: 'line',
        encoding: {},
      };

      expect(getVegaLiteTitles(spec).titleStyles?.titlePad).toBeUndefined();
    });

    test.each(['constructor', '__proto__', 'start; --css-injection-sentinel:731'])(
      'omits invalid title anchor %s',
      anchor => {
        const field: string = 'anchor';
        const spec: VegaLiteSpec = {
          title: { text: 'Title', [field]: anchor },
          mark: 'line',
          encoding: {},
        };

        expect(getVegaLiteTitles(spec).titleStyles?.titleXAnchor).toBeUndefined();
      },
    );

    test.each([
      { name: 'vertical bar', transform: transformVegaLiteToVerticalBarChartProps, mark: 'bar' },
      { name: 'stacked bar', transform: transformVegaLiteToVerticalStackedBarChartProps, mark: 'bar' },
      { name: 'grouped bar', transform: transformVegaLiteToGroupedVerticalBarChartProps, mark: 'bar' },
      { name: 'horizontal bar', transform: transformVegaLiteToHorizontalBarChartProps, mark: 'bar' },
      { name: 'scatter', transform: transformVegaLiteToScatterChartProps, mark: 'point' },
      { name: 'donut', transform: transformVegaLiteToDonutChartProps, mark: 'arc' },
      { name: 'heatmap', transform: transformVegaLiteToHeatMapChartProps, mark: 'rect' },
      { name: 'histogram', transform: transformVegaLiteToHistogramProps, mark: 'bar' },
      { name: 'polar', transform: transformVegaLiteToPolarChartProps, mark: 'line' },
    ] as const)('validates title metadata in the $name transformer', ({ name, transform, mark }) => {
      const payload = 'red; --css-injection-sentinel:731';
      const spec: VegaLiteSpec = {
        title: {
          text: 'Title',
          font: payload,
          color: payload,
          fontSize: 24,
          fontWeight: 'bold',
          offset: -10,
          subtitlePadding: -3,
        },
        mark,
        data: {
          values: [
            { x: 1, y: 2, value: 3 },
            { x: 2, y: 3, value: 4 },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative', ...(name === 'histogram' ? { bin: true } : {}) },
          y: { field: 'y', type: 'quantitative' },
          color: { field: 'value', type: 'quantitative' },
          xOffset: { field: 'value' },
          theta: { field: 'x', type: 'quantitative' },
          radius: { field: 'y', type: 'quantitative' },
        },
      };

      const result = transform(spec, { current: colorMap }, false);

      expect(JSON.stringify(result)).not.toContain('css-injection-sentinel');
      expect(result).toHaveProperty('titleFont.size', 24);
      expect(result).toHaveProperty('titleFont.weight', 700);
      expect(result).toHaveProperty('titlePad', { t: -10, b: -3 });
    });

    test.each([
      { fontWeight: 1, expected: 1 },
      { fontWeight: 600, expected: 600 },
      { fontWeight: 1000, expected: 1000 },
      { fontWeight: 'normal', expected: 400 },
      { fontWeight: 'bold', expected: 700 },
      { fontWeight: 'lighter', expected: 300 },
      { fontWeight: 'bolder', expected: 600 },
      { fontWeight: 'BOLD', expected: 700 },
    ])('preserves the existing title weight mapping for $fontWeight', ({ fontWeight, expected }) => {
      const spec: VegaLiteSpec = {
        title: { text: 'Title', fontWeight },
        mark: 'line',
        data: { values: [{ x: 1, y: 2 }] },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      expect(getVegaLiteTitles(spec).titleStyles?.titleFont?.weight).toBe(expected);
      expect(spec.title).toEqual({ text: 'Title', fontWeight });
    });

    test.each([
      0,
      -1,
      1001,
      NaN,
      Infinity,
      'unknown',
      'constructor',
      '__proto__',
      'bold; --css-injection-sentinel:731',
    ])('omits invalid title font weight %s', fontWeight => {
      const spec: VegaLiteSpec = {
        title: { text: 'Title', fontWeight },
        mark: 'line',
        data: { values: [{ x: 1, y: 2 }] },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      expect(getVegaLiteTitles(spec).titleStyles?.titleFont?.weight).toBeUndefined();
    });

    test('Should extract chart and axis titles', () => {
      const spec: VegaLiteSpec = {
        title: 'Sales Over Time',
        mark: 'line',
        data: { values: [] },
        encoding: {
          x: { field: 'month', type: 'temporal', axis: { title: 'Month' } },
          y: { field: 'sales', type: 'quantitative', axis: { title: 'Sales ($)' } },
        },
      };

      const result = getVegaLiteTitles(spec);

      expect(result).toMatchSnapshot();
      expect(result.chartTitle).toBe('Sales Over Time');
      expect(result.xAxisTitle).toBe('Month');
      expect(result.yAxisTitle).toBe('Sales ($)');
    });

    test('Should handle object-form title', () => {
      const spec: VegaLiteSpec = {
        title: { text: 'Main Title', subtitle: 'Subtitle' },
        mark: 'line',
        data: { values: [] },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      const result = getVegaLiteTitles(spec);

      expect(result).toMatchSnapshot();
      expect(result.chartTitle).toBe('Main Title');
    });

    test('Should return empty titles for minimal spec', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: { values: [] },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      const result = getVegaLiteTitles(spec);

      expect(result).toMatchSnapshot();
      expect(result.chartTitle).toBeUndefined();
      expect(result.xAxisTitle).toBeUndefined();
      expect(result.yAxisTitle).toBeUndefined();
    });
  });

  describe('Data Validation', () => {
    describe('Empty Data Validation', () => {
      test('Should throw error for empty data array in LineChart', () => {
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: { values: [] },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
          },
        };

        expect(() => transformVegaLiteToLineChartProps(spec, { current: colorMap }, false)).toThrow(
          'Empty data array for LineChart',
        );
      });

      test('Should throw error for empty data array in VerticalBarChart', () => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: { values: [] },
          encoding: {
            x: { field: 'category', type: 'nominal' },
            y: { field: 'value', type: 'quantitative' },
          },
        };

        expect(() => transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false)).toThrow(
          'Empty data array for VerticalBarChart',
        );
      });

      test('Should throw error for data with no valid values in specified field', () => {
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: {
            values: [{ x: null, y: 10 }, { x: undefined, y: 20 }, { y: 30 }],
          },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
          },
        };

        expect(() => transformVegaLiteToLineChartProps(spec, { current: colorMap }, false)).toThrow(
          "No valid values found for field 'x' in LineChart",
        );
      });
    });

    describe('Null/Undefined Value Handling', () => {
      test('Should gracefully skip null and undefined values in data', () => {
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: {
            values: [
              { x: 1, y: 28 },
              { x: 2, y: null },
              { x: null, y: 43 },
              { x: 3, y: undefined },
              { x: 4, y: 91 },
            ],
          },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
          },
        };

        const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

        // Should only include the two valid data points
        expect(result.data.lineChartData![0].data).toHaveLength(2);
        expect(result.data.lineChartData![0].data[0].x).toBe(1);
        expect(result.data.lineChartData![0].data[0].y).toBe(28);
        expect(result.data.lineChartData![0].data[1].x).toBe(4);
        expect(result.data.lineChartData![0].data[1].y).toBe(91);
      });

      test('Should skip NaN and Infinity values', () => {
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: {
            values: [
              { x: 1, y: 28 },
              { x: 2, y: NaN },
              { x: 3, y: Infinity },
              { x: 4, y: -Infinity },
              { x: 5, y: 81 },
            ],
          },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
          },
        };

        const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

        // Should only include valid numeric values
        expect(result.data.lineChartData![0].data).toHaveLength(2);
        expect(result.data.lineChartData![0].data[0].y).toBe(28);
        expect(result.data.lineChartData![0].data[1].y).toBe(81);
      });
    });

    describe('Nested Array Detection', () => {
      test('Should throw error for nested arrays in x field', () => {
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: {
            values: [
              { x: [1, 2, 3], y: 28 },
              { x: [4, 5], y: 55 },
            ],
          },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
          },
        };

        expect(() => transformVegaLiteToLineChartProps(spec, { current: colorMap }, false)).toThrow(
          "Nested arrays not supported for field 'x'",
        );
      });

      test('Should throw error for nested arrays in y field', () => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [
              { category: 'A', value: [10, 20] },
              { category: 'B', value: [30, 40] },
            ],
          },
          encoding: {
            x: { field: 'category', type: 'nominal' },
            y: { field: 'value', type: 'quantitative' },
          },
        };

        expect(() => transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false)).toThrow(
          "Nested arrays not supported for field 'value'",
        );
      });
    });

    describe('Encoding Type Validation', () => {
      test('Should auto-correct quantitative encoding with string values to nominal', () => {
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: {
            values: [
              { x: 'one', y: 28 },
              { x: 'two', y: 55 },
            ],
          },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
          },
        };

        // Should auto-correct quantitative to nominal when data contains strings
        // This matches Plotly behavior - render as categorical chart
        const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

        // Should successfully transform (not throw error)
        expect(result).toBeDefined();
        expect(result.data).toBeDefined();

        // Type should be auto-corrected to nominal
        expect(spec.encoding!.x?.type).toBe('nominal');
      });

      test('Should throw error for temporal encoding with invalid date strings', () => {
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: {
            values: [
              { date: 'not-a-date', value: 100 },
              { date: 'invalid', value: 150 },
            ],
          },
          encoding: {
            x: { field: 'date', type: 'temporal' },
            y: { field: 'value', type: 'quantitative' },
          },
        };

        expect(() => transformVegaLiteToLineChartProps(spec, { current: colorMap }, false)).toThrow(
          "Field 'date' marked as temporal but contains invalid date values",
        );
      });

      test('Should accept valid temporal values', () => {
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: {
            values: [
              { date: '2024-01-01', value: 100 },
              { date: '2024-02-01', value: 150 },
            ],
          },
          encoding: {
            x: { field: 'date', type: 'temporal' },
            y: { field: 'value', type: 'quantitative' },
          },
        };

        const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);
        expect(result.data.lineChartData).toHaveLength(1);
        expect(result.data.lineChartData![0].data).toHaveLength(2);
      });

      test('Should accept nominal encoding with any values', () => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [
              { category: 'A', value: 10 },
              { category: 123, value: 20 },
              { category: true, value: 30 },
            ],
          },
          encoding: {
            x: { field: 'category', type: 'nominal' },
            y: { field: 'value', type: 'quantitative' },
          },
        };

        const result = transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false);
        expect(result.data).toHaveLength(3);
      });
    });

    describe('Encoding Compatibility Validation', () => {
      test('Should render bar chart with quantitative axes by treating x as categories', () => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [
              { x: 1, y: 28 },
              { x: 2, y: 55 },
            ],
          },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
          },
        };

        // Bar charts with quantitative axes render by converting x to categorical strings
        const result = transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false);
        expect(result.data).toHaveLength(2);
        expect(result.data![0].x).toBe('1');
        expect(result.data![0].y).toBe(28);
        expect(result.data![1].x).toBe('2');
        expect(result.data![1].y).toBe(55);
      });

      test('Should accept bar chart with nominal x-axis', () => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [
              { category: 'A', value: 10 },
              { category: 'B', value: 20 },
            ],
          },
          encoding: {
            x: { field: 'category', type: 'nominal' },
            y: { field: 'value', type: 'quantitative' },
          },
        };

        const result = transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false);
        expect(result.data).toHaveLength(2);
      });

      test('Should accept bar chart with ordinal x-axis', () => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [
              { category: 'low', value: 10 },
              { category: 'medium', value: 20 },
              { category: 'high', value: 30 },
            ],
          },
          encoding: {
            x: { field: 'category', type: 'ordinal' },
            y: { field: 'value', type: 'quantitative' },
          },
        };

        const result = transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false);
        expect(result.data).toHaveLength(3);
      });
    });

    describe('Histogram-Specific Validation', () => {
      test('Should throw error for histogram without numeric values', () => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [{ value: 'text1' }, { value: 'text2' }],
          },
          encoding: {
            x: { field: 'value', bin: true },
            y: { aggregate: 'count' },
          },
        };

        expect(() => transformVegaLiteToHistogramProps(spec, { current: colorMap }, false)).toThrow(
          'No numeric values found for histogram binning',
        );
      });

      test('Should accept histogram with valid numeric values', () => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [{ value: 10 }, { value: 20 }, { value: 30 }, { value: 25 }, { value: 15 }],
          },
          encoding: {
            x: { field: 'value', bin: true },
            y: { aggregate: 'count' },
          },
        };

        const result = transformVegaLiteToHistogramProps(spec, { current: colorMap }, false);
        expect(result.data).toBeDefined();
        expect(result.data!.length).toBeGreaterThan(0);
      });

      test('Should filter out invalid values before binning', () => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [
              { value: 10 },
              { value: null },
              { value: 20 },
              { value: undefined },
              { value: NaN },
              { value: 30 },
            ],
          },
          encoding: {
            x: { field: 'value', bin: true },
            y: { aggregate: 'count' },
          },
        };

        const result = transformVegaLiteToHistogramProps(spec, { current: colorMap }, false);
        // Should only bin the 3 valid numeric values
        expect(result.data).toBeDefined();
        expect(result.data!.length).toBeGreaterThan(0);
      });
    });

    // Skipped: These tests expect console.warn calls that are intentionally not emitted
    // to avoid polluting console output. The unsupported features are documented in comments.
    describe.skip('Unsupported Features Warnings', () => {
      let consoleWarnSpy: jest.SpyInstance;

      beforeEach(() => {
        consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {
          // Mock implementation
        });
      });

      afterEach(() => {
        consoleWarnSpy.mockRestore();
      });

      test('Should warn about transform pipeline', () => {
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: {
            values: [
              { x: 1, y: 28 },
              { x: 2, y: 55 },
            ],
          },
          transform: [{ filter: 'datum.y > 30' }],
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
          },
        };

        transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

        expect(consoleWarnSpy).toHaveBeenCalledWith(expect.stringContaining('Transform pipeline is not yet supported'));
      });

      test('Should warn about selections', () => {
        const spec: any = {
          mark: 'line',
          data: {
            values: [
              { x: 1, y: 28 },
              { x: 2, y: 55 },
            ],
          },
          selection: {
            brush: { type: 'interval' },
          },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
          },
        };

        transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

        expect(consoleWarnSpy).toHaveBeenCalledWith(
          expect.stringContaining('Interactive selections are not yet supported'),
        );
      });

      test('Should warn about repeat and facet', () => {
        const spec: any = {
          mark: 'line',
          data: {
            values: [
              { x: 1, y: 28 },
              { x: 2, y: 55 },
            ],
          },
          repeat: ['column1', 'column2'],
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
          },
        };

        transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

        expect(consoleWarnSpy).toHaveBeenCalledWith(
          expect.stringContaining('Repeat and facet specifications are not yet supported'),
        );
      });
    });

    describe('Color Scheme Support', () => {
      test('Should use category10 color scheme for multi-series line chart', () => {
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: {
            values: [
              { x: 1, y: 28, category: 'A' },
              { x: 2, y: 55, category: 'A' },
              { x: 1, y: 35, category: 'B' },
              { x: 2, y: 60, category: 'B' },
            ],
          },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
            color: {
              field: 'category',
              type: 'nominal',
              scale: { scheme: 'category10' },
            },
          },
        };

        const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

        expect(result.data.lineChartData).toHaveLength(2);
        // Colors should be from category10 -> Fluent mapping
        expect(result.data.lineChartData![0].color).toBeTruthy();
        expect(result.data.lineChartData![1].color).toBeTruthy();
      });

      test('Should use custom color range when provided', () => {
        const customColors = ['#ff0000', '#00ff00', '#0000ff'];
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [
              { category: 'A', value: 28 },
              { category: 'B', value: 55 },
              { category: 'C', value: 43 },
            ],
          },
          encoding: {
            x: { field: 'category', type: 'nominal' },
            y: { field: 'value', type: 'quantitative' },
            color: {
              field: 'category',
              type: 'nominal',
              scale: { range: customColors },
            },
          },
        };

        const result = transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false);

        expect(result.data).toHaveLength(3);
        // Should use custom colors from range
        expect(result.data![0].color).toBe(customColors[0]);
        expect(result.data![1].color).toBe(customColors[1]);
        expect(result.data![2].color).toBe(customColors[2]);
      });

      test('Should prioritize custom range over scheme', () => {
        const customColors = ['#ff0000', '#00ff00'];
        const spec: VegaLiteSpec = {
          mark: 'line',
          data: {
            values: [
              { x: 1, y: 28, category: 'A' },
              { x: 2, y: 55, category: 'A' },
              { x: 1, y: 35, category: 'B' },
              { x: 2, y: 60, category: 'B' },
            ],
          },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
            color: {
              field: 'category',
              type: 'nominal',
              scale: {
                scheme: 'category10',
                range: customColors, // Range should take priority
              },
            },
          },
        };

        const result = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

        expect(result.data.lineChartData).toHaveLength(2);
        // Should use custom range, not category10
        expect(result.data.lineChartData![0].color).toBe(customColors[0]);
        expect(result.data.lineChartData![1].color).toBe(customColors[1]);
      });
    });
  });

  describe('ColorMap - Persistent Colors', () => {
    test('Should maintain consistent colors across re-renders using colorMap', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { date: '2023-01-01', value: 10, series: 'A' },
            { date: '2023-01-02', value: 20, series: 'A' },
            { date: '2023-01-01', value: 15, series: 'B' },
            { date: '2023-01-02', value: 25, series: 'B' },
          ],
        },
        encoding: {
          x: { field: 'date', type: 'temporal' },
          y: { field: 'value', type: 'quantitative' },
          color: { field: 'series', type: 'nominal' },
        },
      };

      // First render - colorMap is empty
      const testColorMap = new Map<string, string>();
      const props1 = transformVegaLiteToLineChartProps(spec, { current: testColorMap }, false);

      // Verify colors are assigned
      expect(props1.data?.lineChartData).toHaveLength(2);
      const seriesAColor1 = props1.data?.lineChartData?.find(s => s.legend === 'A')?.color;
      const seriesBColor1 = props1.data?.lineChartData?.find(s => s.legend === 'B')?.color;
      expect(seriesAColor1).toBeDefined();
      expect(seriesBColor1).toBeDefined();

      // Verify colorMap is populated
      expect(testColorMap.size).toBe(2);
      expect(testColorMap.get('A')).toBe(seriesAColor1);
      expect(testColorMap.get('B')).toBe(seriesBColor1);

      // Second render with same colorMap - colors should be identical
      const props2 = transformVegaLiteToLineChartProps(spec, { current: testColorMap }, false);
      const seriesAColor2 = props2.data?.lineChartData?.find(s => s.legend === 'A')?.color;
      const seriesBColor2 = props2.data?.lineChartData?.find(s => s.legend === 'B')?.color;

      expect(seriesAColor2).toBe(seriesAColor1);
      expect(seriesBColor2).toBe(seriesBColor1);
    });

    test('Should assign colors in order when series are added', () => {
      const testColorMap = new Map<string, string>();

      // First spec with series A
      const spec1: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { x: 1, y: 10, series: 'A' },
            { x: 2, y: 20, series: 'A' },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
          color: { field: 'series', type: 'nominal' },
        },
      };

      const props1 = transformVegaLiteToLineChartProps(spec1, { current: testColorMap }, false);
      const colorA = props1.data?.lineChartData?.find(s => s.legend === 'A')?.color;

      // Second spec adds series B - should get next color
      const spec2: VegaLiteSpec = {
        ...spec1,
        data: {
          values: [...spec1.data!.values!, { x: 1, y: 15, series: 'B' }, { x: 2, y: 25, series: 'B' }],
        },
      };

      const props2 = transformVegaLiteToLineChartProps(spec2, { current: testColorMap }, false);
      const colorA2 = props2.data?.lineChartData?.find(s => s.legend === 'A')?.color;
      const colorB = props2.data?.lineChartData?.find(s => s.legend === 'B')?.color;

      // Series A should keep same color
      expect(colorA2).toBe(colorA);
      // Series B should have different color
      expect(colorB).not.toBe(colorA);
      // colorMap should have both
      expect(testColorMap.size).toBe(2);
    });
  });

  describe('StrokeDash Support', () => {
    test('Should apply strokeDash pattern to line chart', () => {
      const spec: VegaLiteSpec = {
        mark: {
          type: 'line',
          strokeDash: [5, 5], // Dashed line
          strokeWidth: 3,
        },
        data: {
          values: [
            { x: 1, y: 10 },
            { x: 2, y: 20 },
            { x: 3, y: 15 },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      expect(props.data?.lineChartData).toHaveLength(1);
      const series = props.data?.lineChartData?.[0];
      expect(series?.lineOptions).toBeDefined();
      expect(series?.lineOptions?.strokeDasharray).toBe('5 5');
      expect(series?.lineOptions?.strokeWidth).toBe(3);
    });

    test('Should apply dotted line pattern', () => {
      const spec: VegaLiteSpec = {
        mark: {
          type: 'line',
          strokeDash: [2, 2], // Dotted line
        },
        data: {
          values: [
            { x: 1, y: 10 },
            { x: 2, y: 20 },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      const series = props.data?.lineChartData?.[0];
      expect(series?.lineOptions?.strokeDasharray).toBe('2 2');
    });

    test('Should apply custom dash pattern', () => {
      const spec: VegaLiteSpec = {
        mark: {
          type: 'line',
          strokeDash: [10, 5, 2, 5], // Custom pattern
        },
        data: {
          values: [
            { x: 1, y: 10 },
            { x: 2, y: 20 },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      const series = props.data?.lineChartData?.[0];
      expect(series?.lineOptions?.strokeDasharray).toBe('10 5 2 5');
    });

    test('Should work without strokeDash (solid line)', () => {
      const spec: VegaLiteSpec = {
        mark: {
          type: 'line',
          strokeWidth: 2,
        },
        data: {
          values: [
            { x: 1, y: 10 },
            { x: 2, y: 20 },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      const series = props.data?.lineChartData?.[0];
      // Should have strokeWidth but no strokeDasharray
      expect(series?.lineOptions?.strokeWidth).toBe(2);
      expect(series?.lineOptions?.strokeDasharray).toBeUndefined();
    });
  });

  describe('Ordinal X-Axis - Category Support', () => {
    test('Should map ordinal x-axis values to sequential indices', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { quarter: 'Q1 2024', sales: 100 },
            { quarter: 'Q2 2024', sales: 150 },
            { quarter: 'Q3 2024', sales: 180 },
            { quarter: 'Q4 2024', sales: 200 },
          ],
        },
        encoding: {
          x: { field: 'quarter', type: 'ordinal' },
          y: { field: 'sales', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      // Should have 4 data points with sequential x-values (0, 1, 2, 3)
      const series = props.data?.lineChartData?.[0];
      expect(series?.data).toHaveLength(4);
      expect(series?.data?.[0].x).toBe(0);
      expect(series?.data?.[1].x).toBe(1);
      expect(series?.data?.[2].x).toBe(2);
      expect(series?.data?.[3].x).toBe(3);

      // Y values should be preserved
      expect(series?.data?.[0].y).toBe(100);
      expect(series?.data?.[1].y).toBe(150);
      expect(series?.data?.[2].y).toBe(180);
      expect(series?.data?.[3].y).toBe(200);

      // tickValues should contain the ordinal labels
      expect(props.tickValues).toEqual(['Q1 2024', 'Q2 2024', 'Q3 2024', 'Q4 2024']);
    });

    test('Should handle multi-series ordinal data consistently', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { quarter: 'Q1 2024', department: 'Sales', performance: 85 },
            { quarter: 'Q1 2024', department: 'Marketing', performance: 70 },
            { quarter: 'Q2 2024', department: 'Sales', performance: 90 },
            { quarter: 'Q2 2024', department: 'Marketing', performance: 75 },
            { quarter: 'Q3 2024', department: 'Sales', performance: 95 },
            { quarter: 'Q3 2024', department: 'Marketing', performance: 80 },
          ],
        },
        encoding: {
          x: { field: 'quarter', type: 'ordinal' },
          y: { field: 'performance', type: 'quantitative' },
          color: { field: 'department', type: 'nominal' },
        },
      };

      const props = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      // Should have 2 series
      expect(props.data?.lineChartData).toHaveLength(2);

      // Both series should have same x-values (0, 1, 2)
      const salesSeries = props.data?.lineChartData?.find(s => s.legend === 'Sales');
      const marketingSeries = props.data?.lineChartData?.find(s => s.legend === 'Marketing');

      expect(salesSeries?.data).toHaveLength(3);
      expect(marketingSeries?.data).toHaveLength(3);

      expect(salesSeries?.data?.[0].x).toBe(0);
      expect(salesSeries?.data?.[1].x).toBe(1);
      expect(salesSeries?.data?.[2].x).toBe(2);

      expect(marketingSeries?.data?.[0].x).toBe(0);
      expect(marketingSeries?.data?.[1].x).toBe(1);
      expect(marketingSeries?.data?.[2].x).toBe(2);

      // tickValues should contain ordinal labels
      expect(props.tickValues).toEqual(['Q1 2024', 'Q2 2024', 'Q3 2024']);
    });

    test('Should work with nominal x-axis type (synonym for ordinal)', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { category: 'Low', value: 10 },
            { category: 'Medium', value: 20 },
            { category: 'High', value: 30 },
          ],
        },
        encoding: {
          x: { field: 'category', type: 'nominal' },
          y: { field: 'value', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      const series = props.data?.lineChartData?.[0];
      expect(series?.data).toHaveLength(3);
      expect(series?.data?.[0].x).toBe(0);
      expect(series?.data?.[1].x).toBe(1);
      expect(series?.data?.[2].x).toBe(2);
      expect(props.tickValues).toEqual(['Low', 'Medium', 'High']);
    });

    test('Should handle quantitative x-axis without ordinal mapping', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { x: 1, y: 10 },
            { x: 2, y: 20 },
            { x: 3, y: 30 },
          ],
        },
        encoding: {
          x: { field: 'x', type: 'quantitative' },
          y: { field: 'y', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToLineChartProps(spec, { current: colorMap }, false);

      const series = props.data?.lineChartData?.[0];
      // Should use original numeric x values
      expect(series?.data?.[0].x).toBe(1);
      expect(series?.data?.[1].x).toBe(2);
      expect(series?.data?.[2].x).toBe(3);
      // Should not have ordinal tickValues
      expect(props.tickValues).toBeUndefined();
    });
  });

  describe('Polar Charts - Theta and Radius Encoding', () => {
    test('Should handle arc marks with theta and radius as polar area charts', () => {
      const spec: VegaLiteSpec = {
        mark: { type: 'arc', innerRadius: 0 },
        data: {
          values: [
            { category: 'A', value: 28, radius: 10 },
            { category: 'B', value: 55, radius: 15 },
            { category: 'C', value: 43, radius: 12 },
          ],
        },
        encoding: {
          theta: { field: 'value', type: 'quantitative' },
          radius: { field: 'radius', type: 'quantitative' },
          color: { field: 'category', type: 'nominal' },
        },
      };

      const props = transformVegaLiteToPolarChartProps(spec, { current: colorMap }, false);

      // Should create polar chart data
      expect(props.data).toHaveLength(3);

      // Each series should be area polar (arc marks become area polar)
      expect(props.data?.[0].type).toBe('areapolar');
      expect(props.data?.[1].type).toBe('areapolar');
      expect(props.data?.[2].type).toBe('areapolar');

      // Check data structure
      expect(props.data?.[0].legend).toBe('A');
      expect(props.data?.[0].data).toHaveLength(1);
      expect(props.data?.[0].data?.[0].theta).toBe(28);
      expect(props.data?.[0].data?.[0].r).toBe(10);
    });

    test('Should handle line marks with theta and radius', () => {
      const spec: VegaLiteSpec = {
        mark: 'line',
        data: {
          values: [
            { angle: 0, distance: 5 },
            { angle: 90, distance: 10 },
            { angle: 180, distance: 7 },
            { angle: 270, distance: 12 },
          ],
        },
        encoding: {
          theta: { field: 'angle', type: 'quantitative' },
          radius: { field: 'distance', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToPolarChartProps(spec, { current: colorMap }, false);

      // Should create single line polar series
      expect(props.data).toHaveLength(1);
      expect(props.data?.[0].type).toBe('linepolar');
      expect(props.data?.[0].data).toHaveLength(4);

      // Check data points
      expect(props.data?.[0].data?.[0]).toEqual({ theta: 0, r: 5 });
      expect(props.data?.[0].data?.[1]).toEqual({ theta: 90, r: 10 });
    });

    test('Should handle point marks with theta and radius as scatter polar', () => {
      const spec: VegaLiteSpec = {
        mark: 'point',
        data: {
          values: [
            { angle: 45, distance: 8, series: 'S1' },
            { angle: 135, distance: 12, series: 'S1' },
            { angle: 225, distance: 6, series: 'S2' },
          ],
        },
        encoding: {
          theta: { field: 'angle', type: 'quantitative' },
          radius: { field: 'distance', type: 'quantitative' },
          color: { field: 'series', type: 'nominal' },
        },
      };

      const props = transformVegaLiteToPolarChartProps(spec, { current: colorMap }, false);

      // Should create two scatter polar series
      expect(props.data).toHaveLength(2);
      expect(props.data?.[0].type).toBe('scatterpolar');
      expect(props.data?.[1].type).toBe('scatterpolar');

      const s1Series = props.data?.find(s => s.legend === 'S1');
      const s2Series = props.data?.find(s => s.legend === 'S2');

      expect(s1Series?.data).toHaveLength(2);
      expect(s2Series?.data).toHaveLength(1);
    });

    test('Should handle categorical theta encoding in polar charts', () => {
      const spec: VegaLiteSpec = {
        mark: 'area',
        data: {
          values: [
            { direction: 'North', strength: 8 },
            { direction: 'East', strength: 12 },
            { direction: 'South', strength: 6 },
            { direction: 'West', strength: 10 },
          ],
        },
        encoding: {
          theta: { field: 'direction', type: 'nominal' },
          radius: { field: 'strength', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToPolarChartProps(spec, { current: colorMap }, false);

      // Should create area polar chart
      expect(props.data).toHaveLength(1);
      expect(props.data?.[0].type).toBe('areapolar');

      // Categorical theta values should be preserved as strings
      expect(props.data?.[0].data?.[0].theta).toBe('North');
      expect(props.data?.[0].data?.[1].theta).toBe('East');

      // Should have category order for angular axis
      expect(props.angularAxis?.categoryOrder).toEqual(['North', 'East', 'South', 'West']);
    });
  });

  describe('Aggregate Bar Charts', () => {
    test('Should handle count aggregation for vertical bars', () => {
      const spec: VegaLiteSpec = {
        mark: 'bar',
        data: {
          values: [
            { category: 'A' },
            { category: 'A' },
            { category: 'B' },
            { category: 'A' },
            { category: 'C' },
            { category: 'B' },
          ],
        },
        encoding: {
          x: { field: 'category', type: 'nominal' },
          y: { aggregate: 'count', type: 'quantitative', title: 'Count' },
        },
      };

      const props = transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false);

      // Should aggregate counts per category
      expect(props.data).toHaveLength(3);

      // Find data points by category
      const pointA = props.data!.find(d => d.x === 'A');
      const pointB = props.data!.find(d => d.x === 'B');
      const pointC = props.data!.find(d => d.x === 'C');

      expect(pointA?.y).toBe(3); // 'A' appears 3 times
      expect(pointB?.y).toBe(2); // 'B' appears 2 times
      expect(pointC?.y).toBe(1); // 'C' appears 1 time

      // Check title
      expect(props.yAxisTitle).toBe('Count');
    });

    test('Should handle sum aggregation for vertical bars', () => {
      const spec: VegaLiteSpec = {
        mark: 'bar',
        data: {
          values: [
            { category: 'A', value: 10 },
            { category: 'A', value: 20 },
            { category: 'B', value: 15 },
            { category: 'A', value: 5 },
            { category: 'C', value: 30 },
            { category: 'B', value: 25 },
          ],
        },
        encoding: {
          x: { field: 'category', type: 'nominal' },
          y: { field: 'value', aggregate: 'sum', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false);

      // Should aggregate sums per category
      expect(props.data).toHaveLength(3);

      const pointA = props.data!.find(d => d.x === 'A');
      const pointB = props.data!.find(d => d.x === 'B');
      const pointC = props.data!.find(d => d.x === 'C');

      expect(pointA?.y).toBe(35); // 10 + 20 + 5
      expect(pointB?.y).toBe(40); // 15 + 25
      expect(pointC?.y).toBe(30); // 30
    });

    test('Should handle mean aggregation for vertical bars', () => {
      const spec: VegaLiteSpec = {
        mark: 'bar',
        data: {
          values: [
            { category: 'A', value: 10 },
            { category: 'A', value: 20 },
            { category: 'B', value: 15 },
            { category: 'A', value: 30 },
            { category: 'B', value: 25 },
          ],
        },
        encoding: {
          x: { field: 'category', type: 'nominal' },
          y: { field: 'value', aggregate: 'mean', type: 'quantitative' },
        },
      };

      const props = transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false);

      expect(props.data).toHaveLength(2);

      const pointA = props.data!.find(d => d.x === 'A');
      const pointB = props.data!.find(d => d.x === 'B');

      expect(pointA?.y).toBe(20); // (10 + 20 + 30) / 3
      expect(pointB?.y).toBe(20); // (15 + 25) / 2
    });
  });

  describe('Prototype pollution hardening', () => {
    const pollutionKeys = ['__proto__', 'constructor', 'prototype'];

    afterEach(() => {
      // Ensure no test leaked a polluting property onto Object.prototype.
      for (const key of ['polluted', 'injected', 'NODE_OPTIONS']) {
        delete (Object.prototype as Record<string, unknown>)[key];
      }
    });

    test.each(pollutionKeys)(
      'transformVegaLiteToGroupedVerticalBarChartProps does not pollute Object.prototype via x value "%s"',
      magicKey => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [
              { category: magicKey, value: 1, series: 'polluted' },
              { category: 'A', value: 2, series: 'polluted' },
            ],
          },
          encoding: {
            x: { field: 'category', type: 'nominal' },
            y: { field: 'value', type: 'quantitative' },
            color: { field: 'series', type: 'nominal' },
            xOffset: { field: 'series' },
          },
        };

        const result = transformVegaLiteToGroupedVerticalBarChartProps(spec, { current: colorMap }, false);

        expect(({} as Record<string, unknown>).polluted).toBeUndefined();
        expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted')).toBe(false);
        // The malicious category is still processed as ordinary data.
        expect(result.data!.some(d => d.name === magicKey)).toBe(true);
      },
    );

    test.each(pollutionKeys)(
      'transformVegaLiteToGroupedVerticalBarChartProps does not pollute Object.prototype via series value "%s"',
      magicKey => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [{ category: 'A', value: 1, series: magicKey }],
          },
          encoding: {
            x: { field: 'category', type: 'nominal' },
            y: { field: 'value', type: 'quantitative' },
            color: { field: 'series', type: 'nominal' },
            xOffset: { field: 'series' },
          },
        };

        expect(() => transformVegaLiteToGroupedVerticalBarChartProps(spec, { current: colorMap }, false)).not.toThrow();
        expect(Object.prototype.hasOwnProperty.call(Object.prototype, '1')).toBe(false);
      },
    );

    test.each(pollutionKeys)(
      'transformVegaLiteToVerticalStackedBarChartProps does not pollute or crash via x value "%s"',
      magicKey => {
        const spec: VegaLiteSpec = {
          mark: 'bar',
          data: {
            values: [
              { category: magicKey, value: 1, series: 'polluted' },
              { category: 'A', value: 2, series: 'polluted' },
            ],
          },
          encoding: {
            x: { field: 'category', type: 'nominal' },
            y: { field: 'value', type: 'quantitative' },
            color: { field: 'series', type: 'nominal' },
          },
        };

        expect(() => transformVegaLiteToVerticalStackedBarChartProps(spec, { current: colorMap }, false)).not.toThrow();
        expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted')).toBe(false);
      },
    );

    test.each(pollutionKeys)(
      'transformVegaLiteToScatterChartProps does not pollute or crash via series value "%s"',
      magicKey => {
        const spec: VegaLiteSpec = {
          mark: 'point',
          data: {
            values: [
              { x: 1, y: 2, series: magicKey },
              { x: 3, y: 4, series: magicKey },
            ],
          },
          encoding: {
            x: { field: 'x', type: 'quantitative' },
            y: { field: 'y', type: 'quantitative' },
            color: { field: 'series', type: 'nominal' },
          },
        };

        expect(() => transformVegaLiteToScatterChartProps(spec, { current: colorMap }, false)).not.toThrow();
        expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted')).toBe(false);
      },
    );

    test('environment-shaped series name is not written onto Object.prototype', () => {
      const envKey = 'NODE_OPTIONS';
      const spec: VegaLiteSpec = {
        mark: 'bar',
        data: {
          values: [{ category: '__proto__', value: 1, series: envKey }],
        },
        encoding: {
          x: { field: 'category', type: 'nominal' },
          y: { field: 'value', type: 'quantitative' },
          color: { field: 'series', type: 'nominal' },
          xOffset: { field: 'series' },
        },
      };

      transformVegaLiteToGroupedVerticalBarChartProps(spec, { current: colorMap }, false);

      expect(({} as Record<string, unknown>)[envKey]).toBeUndefined();
      expect(Object.prototype.hasOwnProperty.call(Object.prototype, envKey)).toBe(false);
    });

    test('transform pipeline cannot launder the Function constructor through prototype fields', () => {
      const marker = '__msrcFluentUiVegaBypass';
      const spec: VegaLiteSpec = {
        mark: 'bar',
        data: { values: [{ category: 'A', value: 1 }] },
        transform: [
          { calculate: 'abs', as: '__proto__' },
          { aggregate: [{ op: 'count', as: '_s1' }], groupby: ['__proto__', 'category', 'value'] },
          { aggregate: [{ op: 'count', as: '_s2' }], groupby: ['constructor', 'category', 'value'] },
          { calculate: `datum.constructor("globalThis.${marker} = 'owned'; return 1337")()`, as: 'computed' },
        ],
        encoding: {
          x: { field: 'category', type: 'nominal' },
          y: { field: 'value', type: 'quantitative' },
        },
      };

      delete (globalThis as unknown as Record<string, unknown>)[marker];
      try {
        transformVegaLiteToVerticalBarChartProps(spec, { current: colorMap }, false);
        expect((globalThis as unknown as Record<string, unknown>)[marker]).toBeUndefined();
      } finally {
        delete (globalThis as unknown as Record<string, unknown>)[marker];
      }
    });
  });

  describe('color validation', () => {
    const invalid = 'not-a-color';
    const valid = 'rgba(1, 2, 3, 0.5)';
    const values = [
      { x: 1, c: 'a', y: 3 },
      { x: 2, c: 'b', y: 5 },
    ];
    const x = { field: 'x', type: 'quantitative' };
    const y = { field: 'y', type: 'quantitative' };
    const c = { field: 'c', type: 'nominal' };
    const rule = (color: string) => ({ mark: { type: 'rule', color }, encoding: { y: { datum: 4 } } });
    const line = { mark: 'line', encoding: { x, y } };
    const withRange = (mark: string, encoding: object) => (color: string) => ({
      mark,
      encoding: { ...encoding, color: { ...c, scale: { range: [color, color] } } },
    });

    test.each([
      ['line range', transformVegaLiteToLineChartProps, withRange('line', { x, y })],
      ['line mark', transformVegaLiteToLineChartProps, (color: string) => ({ ...line, mark: { type: 'line', color } })],
      ['line rule', transformVegaLiteToLineChartProps, (color: string) => ({ layer: [line, rule(color)] })],
      [
        'line text annotation',
        transformVegaLiteToLineChartProps,
        (color: string) => ({
          layer: [
            line,
            { mark: { type: 'text', color }, encoding: { x: { datum: 1 }, y: { datum: 3 }, text: { value: 'note' } } },
          ],
        }),
      ],
      [
        'line region',
        transformVegaLiteToLineChartProps,
        (color: string) => ({
          layer: [line, { mark: { type: 'rect', color }, encoding: { x: { datum: 1 }, x2: { datum: 2 } } }],
        }),
      ],
      ['bar range', transformVegaLiteToVerticalBarChartProps, withRange('bar', { x: c, y })],
      [
        'bar value',
        transformVegaLiteToVerticalBarChartProps,
        (value: string) => ({ mark: 'bar', encoding: { x: c, y, color: { value } } }),
      ],
      ['stacked bar range', transformVegaLiteToVerticalStackedBarChartProps, withRange('bar', { x: c, y })],
      [
        'stacked bar line and rule',
        transformVegaLiteToVerticalStackedBarChartProps,
        (color: string) => ({
          layer: [
            { mark: 'bar', encoding: { x: c, y, color: c } },
            { mark: { type: 'line', color }, encoding: { x: c, y } },
            rule(color),
          ],
        }),
      ],
      [
        'grouped bar range',
        transformVegaLiteToGroupedVerticalBarChartProps,
        withRange('bar', { x: c, y, xOffset: { field: 'c' } }),
      ],
      [
        'horizontal bar mark',
        transformVegaLiteToHorizontalBarChartProps,
        (color: string) => ({ mark: { type: 'bar', color }, encoding: { x: y, y: c } }),
      ],
      ['scatter range', transformVegaLiteToScatterChartProps, withRange('point', { x, y })],
      ['donut range', transformVegaLiteToDonutChartProps, withRange('arc', { theta: y })],
      ['heatmap nominal range', transformVegaLiteToHeatMapChartProps, withRange('rect', { x: c, y: c })],
      [
        'heatmap quantitative range',
        transformVegaLiteToHeatMapChartProps,
        (color: string) => ({
          mark: 'rect',
          encoding: { x: c, y: c, color: { ...y, scale: { range: [color, color] } } },
        }),
      ],
      ['polar range', transformVegaLiteToPolarChartProps, withRange('arc', { theta: c, radius: y })],
    ])('%s falls back for invalid colors and preserves valid colors', (_name, transform, createSpec) => {
      const run = (color: string) =>
        JSON.stringify(
          transform({ data: { values }, ...createSpec(color) } as unknown as VegaLiteSpec, { current: new Map() }),
        );

      expect(run(valid)).toContain(valid);
      expect(run(invalid)).not.toContain(invalid);
    });

    test.each([
      ['rgb(1 2 3)', 'rgb(1, 2, 3)'],
      ['rgb(1 2 3 / 50%)', 'rgba(1, 2, 3, 0.5)'],
      ['rgba(100% 0% 0% / .5)', 'rgba(255, 0, 0, 0.5)'],
      ['rgb(300 300 300)', 'rgb(255, 255, 255)'],
      ['rgba(127.5, 0, 127.5, 0.5)', 'rgba(128, 0, 128, 0.5)'],
      ['hsl(180 100% 50%)', 'rgb(0, 255, 255)'],
      ['hsl(180deg 100% 50% / 50%)', 'rgba(0, 255, 255, 0.5)'],
      ['hsl(0.5turn 100% 50%)', 'rgb(0, 255, 255)'],
      ['hsl(200grad 100% 50%)', 'rgb(0, 255, 255)'],
      ['hsl(0rad 100% 50%)', 'rgb(255, 0, 0)'],
      ['hsl(120, 50%, 50%)', 'hsl(120, 50%, 50%)'],
      ['rgba(255, 0, 0, 50%)', 'rgba(255, 0, 0, 0.5)'],
      ['hsl(0.5turn, 100%, 50%)', 'rgb(0, 255, 255)'],
      ['hsla(180deg, 100%, 50%, 50%)', 'rgba(0, 255, 255, 0.5)'],
      ['hsl(0.5turn, 100% 50%)', undefined],
      ['hsl(0.5turn, 100%, 50% / 50%)', undefined],
      ['rgb(10.5%, 2, 3)', undefined],
      ['rgb(1 2 3 / 50%); color:red', undefined],
      ['rgb(1 2 3 / 1e999)', undefined],
      ['rgb(1 2, 3)', undefined],
      ['rgb(1 2 3, 0.5)', undefined],
      ['rgb(1.5, 2, 3 / 0.5)', undefined],
      ['rgb(1 2 var(--x))', undefined],
      ['hsl(120 50 50)', undefined],
    ])('reads %s as %s', (color, expected) => expect(getValidVegaColor(color)).toBe(expected));

    test.each([
      ['nominal', c],
      ['quantitative', y],
    ])('%s heatmap ignores an object color scheme', (_name, color) => {
      const spec = {
        data: { values },
        mark: 'rect',
        encoding: { x: c, y: c, color: { ...color, scale: { scheme: { name: 'blues' }, range: ['red', 'blue'] } } },
      };
      const props = transformVegaLiteToHeatMapChartProps(spec as unknown as VegaLiteSpec, { current: new Map() });

      expect(props.rangeValuesForColorScale).toEqual(['red', 'blue']);
    });

    test('replaces only the invalid entries of a color range', () => {
      const createSpec = (range?: string[]) =>
        ({
          data: { values },
          mark: 'rect',
          encoding: { x: c, y: c, color: { ...c, scale: { range } } },
        } as unknown as VegaLiteSpec);
      const getRange = (range?: string[]) =>
        transformVegaLiteToHeatMapChartProps(createSpec(range), { current: new Map() }).rangeValuesForColorScale;

      expect(getRange([invalid, valid])).toEqual([getRange()[0], valid]);
    });

    test.each([
      ['line range', transformVegaLiteToLineChartProps, withRange('line', { x, y })],
      ['line mark', transformVegaLiteToLineChartProps, (color: string) => ({ ...line, mark: { type: 'line', color } })],
      [
        'line region',
        transformVegaLiteToLineChartProps,
        (color: string) => ({
          layer: [line, { mark: { type: 'rect', color }, encoding: { x: { datum: 1 }, x2: { datum: 2 } } }],
        }),
      ],
      ['scatter range', transformVegaLiteToScatterChartProps, withRange('point', { x, y })],
      ['donut range', transformVegaLiteToDonutChartProps, withRange('arc', { theta: y })],
    ])('%s resolves Fluent palette tokens for the active theme', (_name, transform, createSpec) => {
      [false, true].forEach(isDarkTheme => {
        const result = JSON.stringify(
          transform(
            { data: { values }, ...createSpec(DataVizPalette.color6) } as unknown as VegaLiteSpec,
            { current: new Map() },
            isDarkTheme,
          ),
        );

        expect(result).toContain(getColorFromToken(DataVizPalette.color6, isDarkTheme));
        expect(result).not.toContain(DataVizPalette.color6);
      });
    });

    test.each([{ type: 'rule', color: invalid }, { type: 'rule' }, 'rule'])(
      'keeps the default annotation stroke for rule mark %j',
      mark => {
        const spec = { data: { values }, layer: [line, { mark, encoding: { y: { datum: 4 } } }] };
        const { annotations } = transformVegaLiteToLineChartProps(spec as unknown as VegaLiteSpec, {
          current: new Map(),
        });

        expect(annotations![0].style).toMatchObject({ textColor: '#000', borderColor: '#000' });
      },
    );

    test('scatter uses the mark color for invalid range entries', () => {
      const spec = {
        data: { values },
        mark: { type: 'point', color: 'red' },
        encoding: { x, y, color: { ...c, scale: { range: [invalid, 'blue'] } } },
      };
      const { data } = transformVegaLiteToScatterChartProps(spec as unknown as VegaLiteSpec, { current: new Map() });

      expect(data.scatterChartData!.map(series => series.color)).toEqual(['red', 'blue']);
    });

    test.each([undefined, 'blues'])('quantitative heatmap uses the %s gradient for invalid range entries', scheme => {
      const getScale = (range?: string[]) => {
        const { domainValuesForColorScale: domain, rangeValuesForColorScale: colors } =
          transformVegaLiteToHeatMapChartProps(
            {
              data: { values },
              mark: 'rect',
              encoding: { x: c, y: c, color: { ...y, scale: { scheme, range } } },
            } as unknown as VegaLiteSpec,
            { current: new Map() },
          );
        return { domain, colors };
      };
      const gradient = getScale();
      const middle = d3Color(gradient.colors[2])!.formatRgb();

      expect(gradient.domain).toEqual([3, 3.5, 4, 4.5, 5]);
      expect(getScale([valid, invalid, valid])).toEqual({ domain: [3, 4, 5], colors: [valid, middle, valid] });
      expect(getScale([valid])).toEqual({ domain: [3, 5], colors: [valid, valid] });
      expect(getScale([invalid])).toEqual(gradient);
    });
  });
});
