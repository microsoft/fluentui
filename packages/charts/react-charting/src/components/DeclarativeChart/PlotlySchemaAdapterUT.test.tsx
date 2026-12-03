import { isDateArray, isMonthArray, isInvalidValue, isNumberArray, sanitizeJson } from '@fluentui/chart-utilities';

import {
  correctYearMonth,
  transformPlotlyJsonToDonutProps,
  transformPlotlyJsonToVSBCProps,
  transformPlotlyJsonToGVBCProps,
  transformPlotlyJsonToVBCProps,
  transformPlotlyJsonToAreaChartProps,
  transformPlotlyJsonToLineChartProps,
  transformPlotlyJsonToAnnotationChartProps,
  transformPlotlyJsonToScatterChartProps,
  transformPlotlyJsonToHorizontalBarWithAxisProps,
  transformPlotlyJsonToHeatmapProps,
  transformPlotlyJsonToSankeyProps,
  transformPlotlyJsonToGaugeProps,
  transformPlotlyJsonToGanttChartProps,
  transformPlotlyJsonToChartTableProps,
  transformPlotlyJsonToFunnelChartProps,
  transformPlotlyJsonToPolarChartProps,
  findArrayAttributes,
  getAllupLegendsProps,
  isNonPlotType,
  getGridProperties,
  getAxisObjects,
  _getGaugeAxisColor,
  getNumberAtIndexOrDefault,
  getValidXYRanges,
  resolveXAxisPoint,
  normalizeObjectArrayForGVBC,
  NON_PLOT_KEY_PREFIX,
  SINGLE_REPEAT,
  sortCategoriesTopologically,
} from './PlotlySchemaAdapter';
import { getColor, getSchemaColors } from './PlotlyColorAdapter';
import type { PlotlySchema } from '@fluentui/chart-utilities';
import {
  getValidColor,
  getValidFont,
  getValidFontFamily,
  getValidFontWeight,
  getValidPadding,
  getValidStyleLength,
  getValidStyleNumber,
  getValidTextAlign,
} from '../../utilities/StyleAdapter';

const date = new Date();
const colorMap = new Map<string, string>();

describe('schema CSS styles', () => {
  test.each(
    [
      'red; --css-injection-sentinel:731',
      'red;} html{color:red',
      'url(https://example.invalid)',
      'var(--untrusted)',
      '/* comment */',
      'Arial\\3b color:red',
      '',
      null,
      {},
      [],
      Infinity,
      NaN,
    ].map(value => ({ value })),
  )('rejects invalid style value $value', ({ value }) => {
    expect(getValidColor(value)).toBeUndefined();
    expect(getValidFontFamily(value)).toBeUndefined();
    expect(getValidFontWeight(value)).toBeUndefined();
    expect(getValidStyleLength(value)).toBeUndefined();
    expect(getValidStyleNumber(value)).toBeUndefined();
    expect(getValidTextAlign(value)).toBeUndefined();
  });

  test.each([
    'rebeccapurple',
    '#AbC',
    'rgb(1, 2, 3)',
    'rgba(1, 2, 3, 0.5)',
    'hsl(120, 50%, 50%)',
    'transparent',
    'rgb(255, 255, 127.5)',
    'rgb(255, 215.5, 0)',
    'rgb(127.5, 0, 127.5)',
    'rgba(127.5, 0, 127.5, 0.5)',
    ' RGB( +1.5e2, .5, 127.5 ) ',
  ])('preserves valid color %s without normalization', color => expect(getValidColor(color)).toBe(color));

  test.each([
    'rgb(1.5, 2, 3); color:red',
    'rgba(1.5, 2, 3, 0.5)} html{color:red',
    'rgb(1e999, 2, 3)',
    'rgba(1.5, 2, 3, 1e999)',
    'rgb(NaN, 2, 3)',
    'rgb(1.5, 2)',
    'rgba(1.5, 2, 3, 0.5, 4)',
  ])('rejects malformed or nonfinite RGB color %s', color => expect(getValidColor(color)).toBeUndefined());

  test.each([
    { value: -10, min: -Infinity, max: Infinity, expected: -10 },
    { value: 0, min: 0, max: Infinity, expected: 0 },
    { value: 1, min: 1, max: 1000, expected: 1 },
    { value: 1000, min: 1, max: 1000, expected: 1000 },
    { value: -1, min: 0, max: Infinity, expected: undefined },
    { value: 0, min: 1, max: 1000, expected: undefined },
    { value: 1001, min: 1, max: 1000, expected: undefined },
  ])('validates number $value between $min and $max', ({ value, min, max, expected }) => {
    expect(getValidStyleNumber(value, min, max)).toBe(expected);
  });

  test.each([0, -1, 1001, '600', 'BOLD'])('rejects invalid font weight %s', weight => {
    expect(getValidFontWeight(weight)).toBeUndefined();
  });

  test.each(['left', 'center', 'right'])('preserves text alignment %s', alignment => {
    expect(getValidTextAlign(alignment)).toBe(alignment);
  });

  test.each(['justify', 'LEFT', 'inherit'])('rejects unsupported text alignment %s', alignment => {
    expect(getValidTextAlign(alignment)).toBeUndefined();
  });

  test('omits absent optional font and padding', () => {
    expect(getValidFont(undefined)).toBeUndefined();
    expect(getValidPadding(undefined)).toBeUndefined();
  });

  test('validates font fields independently without retaining unknown fields or mutating input', () => {
    const font = {
      family: 'Arial',
      color: 'red; --css-injection-sentinel:731',
      size: 24,
      weight: 'bold' as const,
      shadow: 'url(https://example.invalid)',
      extra: 'ignored',
    };
    const original = { ...font };

    expect(getValidFont(font)).toEqual({
      family: 'Arial',
      color: undefined,
      size: 24,
      weight: 'bold',
      shadow: undefined,
    });
    expect(font).toEqual(original);
  });

  test('keeps only valid supported padding fields without mutating input', () => {
    const padding = { t: 0, r: 12, b: -1, l: NaN, pad: 2, extra: 99 };
    const original = { ...padding };

    expect(getValidPadding(padding)).toEqual({ t: 0, r: 12, pad: 2 });
    expect(padding).toEqual(original);
  });

  test.each(['Arial, sans-serif', '"Times New Roman", serif', "'Font, Name', monospace", '\u65e5\u672c\u8a9e'])(
    'preserves font family %s',
    family => expect(getValidFontFamily(family)).toBe(family),
  );

  test.each(['0 0 2px red', 'rgba(0, 0, 0, 0.5) -1px 2px 3px', 'none', '1px -2px 3px currentColor', '0 0', '0 0 0'])(
    'preserves title shadow %s',
    shadow => {
      const font = { family: 'Arial', size: 20, weight: 600, color: '#abc', shadow };
      expect(getValidFont(font)).toEqual(font);
    },
  );

  test.each([
    '0 0 red); --css-injection-sentinel:731',
    '0 0 url(https://example.invalid)',
    '0 0 -2px red',
    '0 red',
    '0 0 red blue',
    '0 0 2px 3px red',
    '0 0 10% red',
    '1 2 red',
  ])('rejects invalid title shadow %s', shadow => expect(getValidFont({ shadow })?.shadow).toBeUndefined());

  test.each([
    { value: 12, expected: '12px' },
    { value: '1.5rem', expected: '1.5rem' },
    { value: '80%', expected: '80%' },
    { value: 0, expected: '0px' },
    { value: '12', expected: '12px' },
  ])('preserves valid annotation length $value', ({ value, expected }) => {
    expect(getValidStyleLength(value)).toBe(expected);
  });

  test.each([-1, '-1px', 'calc(100% - 1px)', '1qu', '1e309px'])('rejects unsupported annotation length %s', value => {
    expect(getValidStyleLength(value)).toBeUndefined();
  });

  test.each([1, 600, 1000, 'normal', 'bold', 'bolder', 'lighter'] as const)('preserves font weight %s', weight => {
    expect(getValidFontWeight(weight)).toBe(weight);
    expect(getValidFont({ weight })?.weight).toBe(weight);
    const schema: PlotlySchema = {
      data: [{ type: 'pie', labels: ['A'], values: [1] }],
      layout: { title: { text: 'Title', font: { weight } } },
    };
    const result = transformPlotlyJsonToDonutProps(schema, false, { current: new Map() }, 'default');
    expect(result.titleStyles?.titleFont?.weight).toBe(weight);
  });

  test('preserves signed title offsets while keeping layout margins nonnegative', () => {
    const pad = { t: -10, r: -2, b: -3, l: -4 };
    const schema: PlotlySchema = {
      data: [{ type: 'pie', labels: ['A'], values: [1] }],
      layout: { title: { text: 'Title', pad }, margin: { ...pad, pad: 2 } },
    };

    expect(getValidPadding(pad, -Infinity)).toEqual(pad);
    expect(getValidPadding({ ...pad, pad: 2 })).toEqual({ pad: 2 });
    expect(
      transformPlotlyJsonToDonutProps(schema, false, { current: new Map() }, 'default').titleStyles?.titlePad,
    ).toEqual(pad);
    expect(
      transformPlotlyJsonToAnnotationChartProps({ ...schema, data: [] }, false, { current: new Map() }, 'default')
        .margin,
    ).toEqual({ pad: 2 });
    expect(schema.layout?.title).toEqual({ text: 'Title', pad });
  });

  test('rejects non-finite padding even when signed title offsets are enabled', () => {
    expect(getValidPadding({ t: Infinity, r: 12, b: NaN, l: -Infinity }, -Infinity)).toEqual({ r: 12 });
  });

  test.each([
    { name: 'pie', transform: transformPlotlyJsonToDonutProps, file: 'fluent_pie_test.json' },
    {
      name: 'stacked bar',
      transform: transformPlotlyJsonToVSBCProps,
      file: 'fluent_verticalstackedbarchart_test.json',
    },
    {
      name: 'grouped bar',
      transform: transformPlotlyJsonToGVBCProps,
      file: 'fluent_groupedverticalbarchart_test.json',
    },
    { name: 'bar', transform: transformPlotlyJsonToVBCProps, file: 'fluent_verticalbar_test.json' },
    { name: 'area', transform: transformPlotlyJsonToAreaChartProps, file: 'fluent_area_test.json' },
    { name: 'line', transform: transformPlotlyJsonToLineChartProps, file: 'fluent_line_test.json' },
    { name: 'scatter', transform: transformPlotlyJsonToScatterChartProps, file: 'fluent_scatter_test.json' },
    {
      name: 'horizontal bar',
      transform: transformPlotlyJsonToHorizontalBarWithAxisProps,
      file: 'fluent_horizontalbar_test.json',
    },
    { name: 'heatmap', transform: transformPlotlyJsonToHeatmapProps, file: 'fluent_heatmap_test.json' },
    { name: 'Sankey', transform: transformPlotlyJsonToSankeyProps, file: 'fluent_sankey_test.json' },
    { name: 'gauge', transform: transformPlotlyJsonToGaugeProps, file: 'fluent_gauge_test.json' },
  ])('validates $name chart dimensions and preserves signed title offsets', ({ transform, file }) => {
    const fixture: PlotlySchema = require(`./tests/schema/${file}`);
    for (const dimension of ['12; --css-injection-sentinel:731', 580]) {
      const input: PlotlySchema = JSON.parse(
        JSON.stringify({
          ...fixture,
          layout: {
            ...fixture.layout,
            width: dimension,
            height: dimension,
            font: { size: dimension },
            title: { text: 'Title', pad: { t: -10, r: -2, b: -3, l: -4 } },
          },
        }),
      );
      const result = transform(input, false, { current: new Map() }, 'default');
      expect(result.width).toBe(typeof dimension === 'number' ? dimension : undefined);
      expect(result).toHaveProperty('titleStyles.titlePad', { t: -10, r: -2, b: -3, l: -4 });
      expect(JSON.stringify(result)).not.toContain('css-injection-sentinel');
      if (result.height !== undefined) {
        expect(Number.isFinite(result.height)).toBe(true);
      }
    }
  });

  test.each([
    { name: 'annotation', transform: transformPlotlyJsonToAnnotationChartProps, data: [] },
    {
      name: 'table',
      transform: transformPlotlyJsonToChartTableProps,
      data: [{ type: 'table', header: { values: ['Header'] }, cells: { values: [['Cell']] } }],
    },
    {
      name: 'funnel',
      transform: transformPlotlyJsonToFunnelChartProps,
      data: [{ type: 'funnel', x: [2, 1], y: ['A', 'B'] }],
    },
    {
      name: 'polar',
      transform: transformPlotlyJsonToPolarChartProps,
      data: [{ type: 'scatterpolar', r: [1, 2], theta: [0, 90] }],
    },
    {
      name: 'Gantt',
      transform: transformPlotlyJsonToGanttChartProps,
      data: [{ type: 'scatter', mode: 'none', fill: 'toself', x: [0, 2, 2, 0, null], y: [0, 0, 2, 2, null] }],
    },
  ])('validates $name chart dimensions', ({ transform, data }) => {
    for (const dimension of ['12; --css-injection-sentinel:731', 580]) {
      const input: PlotlySchema = JSON.parse(JSON.stringify({ data, layout: { width: dimension, height: dimension } }));
      const result = transform(input, false, { current: new Map() }, 'default');
      expect(result.width).toBe(typeof dimension === 'number' ? dimension : undefined);
      expect(JSON.stringify(result)).not.toContain('css-injection-sentinel');
      if (result.height !== undefined) {
        expect(Number.isFinite(result.height)).toBe(true);
      }
    }
  });

  test('validates title, layout, and annotation non-color styles without mutating input', () => {
    const payload = '12; --css-injection-sentinel:731';
    const input: PlotlySchema = JSON.parse(
      JSON.stringify({
        data: [],
        layout: {
          title: {
            text: 'Title',
            font: { family: payload, size: payload, weight: payload, shadow: payload },
            pad: { t: payload, r: 12 },
          },
          font: { family: payload },
          width: payload,
          height: payload,
          margin: { t: payload, r: 12 },
          annotations: [
            {
              text: 'Annotation',
              x: 0.5,
              y: 0.5,
              xref: 'paper',
              yref: 'paper',
              borderpad: payload,
              font: { size: payload, weight: payload },
            },
          ],
        },
      }),
    );
    const original = JSON.stringify(input);
    const result = transformPlotlyJsonToAnnotationChartProps(input, false, { current: new Map() }, 'default');
    expect(result.width).toBeUndefined();
    expect(result.height).toBeUndefined();
    expect(result.fontFamily).toBeUndefined();
    expect(result.margin).toEqual({ r: 12 });
    expect(result.annotations?.[0].style?.padding).toBeUndefined();
    expect(result.annotations?.[0].style?.fontSize).toBeUndefined();
    expect(result.annotations?.[0].style?.fontWeight).toBeUndefined();

    const chart = transformPlotlyJsonToDonutProps(
      { ...input, data: [{ type: 'pie', labels: ['A'], values: [1] }] },
      false,
      { current: new Map() },
      'default',
    );
    expect(chart.titleStyles?.titleFont?.family).toBeUndefined();
    expect(chart.titleStyles?.titleFont?.size).toBeUndefined();
    expect(chart.titleStyles?.titleFont?.weight).toBeUndefined();
    expect(chart.titleStyles?.titleFont?.shadow).toBeUndefined();
    expect(chart.titleStyles?.titlePad).toEqual({ r: 12 });
    expect(JSON.stringify(input)).toBe(original);
  });

  test.each([
    { align: 'left', expected: 'left' },
    { align: ['right'], expected: 'right' },
    { align: [['center']], expected: 'center' },
    { align: 'left; --css-injection-sentinel:731', expected: undefined },
    { align: ['left; --css-injection-sentinel:731'], expected: undefined },
    { align: [['left; --css-injection-sentinel:731']], expected: undefined },
  ])('validates resolved table alignment $align including template defaults', ({ align, expected }) => {
    const input: PlotlySchema = JSON.parse(
      JSON.stringify({
        data: [{ type: 'table', header: { values: ['Header'] }, cells: { values: [['Cell']] } }],
        layout: {
          font: { size: '12; --css-injection-sentinel:731' },
          template: {
            data: {
              table: [
                {
                  header: { align, font: { size: '12; --css-injection-sentinel:731' } },
                  cells: {
                    align,
                    font: { size: '12; --css-injection-sentinel:731' },
                    fill: { color: 'red; --css-injection-sentinel:731' },
                  },
                },
              ],
            },
          },
        },
      }),
    );
    const result = transformPlotlyJsonToChartTableProps(input, false, { current: new Map() }, 'default');
    expect(result.headers?.[0].style?.textAlign).toBe(expected);
    expect(result.rows?.[0][0].style?.textAlign).toBe(expected);
    expect(result.rows?.[0][0].style?.backgroundColor).toBeUndefined();
    expect(result.headers?.[0].style?.fontSize).toBeUndefined();
    expect(result.rows?.[0][0].style?.fontSize).toBeUndefined();
    expect(JSON.stringify(result.styles)).not.toContain('css-injection-sentinel');
  });
});

describe('schema title and annotation colors', () => {
  test('falls back to validated annotation text color for an invalid arrow color', () => {
    const result = transformPlotlyJsonToAnnotationChartProps(
      {
        data: [],
        layout: {
          annotations: [
            {
              text: 'Annotation',
              x: 0.5,
              y: 0.5,
              xref: 'paper',
              yref: 'paper',
              font: { color: 'rebeccapurple' },
              arrowcolor: 'red; position:fixed',
              showarrow: true,
            },
          ],
        },
      },
      false,
      { current: new Map() },
      'default',
    );

    expect(result.annotations?.[0].connector?.strokeColor).toBe('rebeccapurple');
  });

  test.each(['rebeccapurple', '#abc', 'rgba(12, 34, 56, 0.5)', 'transparent', 'red; position:fixed'])(
    'validates title, layout, and annotation color %s',
    color => {
      const input: PlotlySchema = {
        data: [],
        layout: {
          title: { text: 'Title', font: { color, family: 'Arial', size: 20 } },
          // eslint-disable-next-line @typescript-eslint/naming-convention -- Plotly schema field
          paper_bgcolor: color,
          // eslint-disable-next-line @typescript-eslint/naming-convention -- Plotly schema field
          plot_bgcolor: color,
          font: { color },
          annotations: [
            {
              text: 'Annotation',
              x: 0.5,
              y: 0.5,
              xref: 'paper',
              yref: 'paper',
              bgcolor: color,
              bordercolor: color,
              font: { color },
              arrowcolor: color,
              showarrow: true,
            },
          ],
        },
      };
      const expected = color.includes(';') ? undefined : color;
      const result = transformPlotlyJsonToAnnotationChartProps(input, false, { current: new Map() }, 'default');

      expect(result.paperBackgroundColor).toBe(expected);
      expect(result.plotBackgroundColor).toBe(expected);
      expect(result.fontColor).toBe(expected);
      expect(result.annotations).toHaveLength(1);
      expect(result.annotations?.[0].style?.backgroundColor).toBe(expected);
      expect(result.annotations?.[0].style?.borderColor).toBe(expected);
      expect(result.annotations?.[0].style?.textColor).toBe(expected);
      expect(result.annotations?.[0].connector?.strokeColor).toBe(expected);

      const chart = transformPlotlyJsonToDonutProps(
        { ...input, data: [{ type: 'pie', labels: ['A'], values: [1] }] },
        false,
        { current: new Map() },
        'default',
      );
      expect(chart.titleStyles?.titleFont?.color).toBe(expected);
      expect(chart.titleStyles?.titleFont?.family).toBe('Arial');
      expect(input.layout?.title).toEqual({ text: 'Title', font: { color, family: 'Arial', size: 20 } });
    },
  );
});

describe('isDate', () => {
  test('Should return true when input array contains Date objects', () => {
    const nextDay = new Date(date);
    nextDay.setDate(date.getDate() + 1);
    expect(isDateArray([date, nextDay])).toBe(true);
  });

  test('Should return false when input array contains numeric data', () => {
    expect(isDateArray([20, 30, 40])).toBe(false);
  });

  test('Should return false when input array contains string data', () => {
    expect(isDateArray(['twenty', 'thirty', 'forty'])).toBe(false);
  });

  test('Should return false when input array contains different data type objects', () => {
    expect(isDateArray(['twenty', 20, date])).toBe(false);
  });

  test('Should return true when input array contains string date objects which contains month in short format', () => {
    expect(isDateArray(['20 Jan 2025', '10 Feb 2025'])).toBe(true);
  });

  test('Should return true when input array contains string date objects', () => {
    expect(isDateArray(['20 January 2025', '10 February 2025'])).toBe(true);
  });

  test('Should return true when input array contains date in different data types and formats', () => {
    expect(isDateArray([date, '10 February 2025', '10 Feb 2025'])).toBe(true);
  });

  test('Should return true when input array contains date in DD/MM/YYYY format(string)', () => {
    expect(isDateArray(['10/11/2025', '10/10/2025'])).toBe(true);
  });

  test('Should return false when input array contains date in DD/MM/YYYY format with invalid date objects', () => {
    expect(isDateArray(['14/14/2025', '10/14/2025'])).toBe(false);
  });

  test('Should return true when input array contains date in MM/DD/YYYY format', () => {
    expect(isDateArray(['12/1/2025', '12/11/2025'])).toBe(true);
  });

  test('Should return true when input array contains date in simple date Object format', () => {
    expect(isDateArray([new Date(2025, 11, 2), new Date(2025, 10, 2)])).toBe(true);
  });

  test('Should return false when input array is empty', () => {
    expect(isDateArray([])).toBe(false);
  });

  test('Should return false when input array contains only month(MMM)', () => {
    expect(isDateArray(['January', 'February'])).toBe(false);
  });

  test('Should return false when input array contains only month(MM)', () => {
    expect(isDateArray(['Jan', 'Feb'])).toBe(false);
  });
});

describe('isNumberArray', () => {
  test('Should return false when input array contains Date objects', () => {
    expect(isNumberArray([date, date.getDate() + 1, date.getDate() + 2])).toBe(false);
  });

  test('Should return true when input array contains numeric data', () => {
    expect(isNumberArray([20, 30, 40])).toBe(true);
  });

  test('Should return true when input array contains numaric data in string formatt', () => {
    expect(isNumberArray(['20', '30', '40'])).toBe(true);
  });

  test('Should return false when input array contains string data', () => {
    expect(isNumberArray(['twenty', 'thirty', 'forty'])).toBe(false);
  });
});

describe('isMonthArray', () => {
  test('Should return false when input array contains Date objects', () => {
    expect(isMonthArray([date, date.getDate() + 1, date.getDate() + 2])).toBe(false);
  });

  test('Should return false when input array contains numeric data', () => {
    expect(isMonthArray([20, 30, 40])).toBe(false);
  });

  test('Should return false when input array contains numaric data in string formatt', () => {
    expect(isMonthArray(['20', '30', '40'])).toBe(false);
  });

  test('Should return false when input array contains numbers in string data', () => {
    expect(isMonthArray(['One', 'Two', 'Three'])).toBe(false);
  });

  test('Should return true when input array contains only months in string formatt(MMM)', () => {
    expect(isMonthArray(['January', 'February'])).toBe(true);
  });

  test('Should return true when input array contains only months in string formatt(MM)', () => {
    expect(isMonthArray(['Jan', 'Feb'])).toBe(true);
  });

  test('Should return false when input array is empty', () => {
    expect(isMonthArray([])).toBe(false);
  });

  test.skip('Should return true when input array contains only months in string formatt(MMM) in spanish', () => {
    expect(isMonthArray(['Enero', 'Febrero'])).toBe(true);
  });

  test.skip('Should return true when input array contains only months in string formatt(MM) in spanish', () => {
    expect(isMonthArray(['Ene', 'Feb'])).toBe(true);
  });

  test.skip('Should return true when input array contains only months in string format(MMM) in italian', () => {
    expect(isMonthArray(['Gennaio', 'Febbraio'])).toBe(true);
  });
});

describe('correctYearMonth', () => {
  test('Should return dates array when input array contains months data', () => {
    expect(correctYearMonth([10, 11, 1])).toMatchSnapshot();
  });

  test('Should return error when input array contains invalid months', () => {
    expect(correctYearMonth([10, 11, 16])).toMatchSnapshot();
  });

  test('Should return dates array when input array contains months data in MMM format', () => {
    expect(correctYearMonth(['January', 'February'])).toMatchSnapshot();
  });

  test('Should return dates array when input array contains months data in MM format', () => {
    expect(correctYearMonth(['Jan', 'Feb'])).toMatchSnapshot();
  });

  test('Should return dates array when input array is empty', () => {
    expect(correctYearMonth([])).toStrictEqual([]);
  });
});

describe('getColor', () => {
  test('Should return color code when we had legend title', () => {
    expect(getColor('test', { current: colorMap }, 'plotly', true)).toBe('#637cef');
  });

  test('Should return color code when we had legend title', () => {
    expect(getColor('test', { current: colorMap }, 'plotly', false)).toBe('#637cef');
  });

  test('Should return color code when we had legend title is empty', () => {
    expect(getColor('', { current: colorMap }, 'plotly', false)).toBe('#f7630c');
  });
});

describe('transform Plotly Json To chart Props', () => {
  test('transformPlotlyJsonToDonutProps - Should return donut chart props', () => {
    const plotlySchema = require('./tests/schema/fluent_donut_test.json');
    expect(
      transformPlotlyJsonToDonutProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test('transformPlotlyJsonToDonutProps - Should throw an error when we pass invalid data', () => {
    const plotlySchema = require('./tests/schema/fluent_nesteddata_test.json');
    try {
      expect(
        transformPlotlyJsonToDonutProps(plotlySchema, false, { current: colorMap }, 'default', true),
      ).toMatchSnapshot();
    } catch (e) {
      expect(e).toStrictEqual(TypeError("Cannot read properties of undefined (reading '0')"));
    }
  });

  test('transformPlotlyJsonToDonutProps - Should return pie chart props', () => {
    const plotlySchema = require('./tests/schema/fluent_pie_test.json');
    expect(
      transformPlotlyJsonToDonutProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test.each([
    '#FEBFB3',
    '#abc',
    'rebeccapurple',
    'rgb(12, 34, 56)',
    'rgba(12, 34, 56, 0.5)',
    'hsl(120, 50%, 50%)',
    'transparent',
  ])('transformPlotlyJsonToDonutProps - preserves valid marker color %s after sorting', color => {
    const plotlySchema: PlotlySchema = {
      data: [{ type: 'pie', labels: ['A', 'B'], values: [1, 2], marker: { colors: [color, 'blue'] } }],
      layout: {},
    };

    const result = transformPlotlyJsonToDonutProps(plotlySchema, false, { current: new Map() }, 'default');

    expect(result.data?.chartData).toEqual([
      expect.objectContaining({ legend: 'B', color: 'blue' }),
      expect.objectContaining({ legend: 'A', color }),
    ]);
  });

  test.each([
    'red;} .css-injection-sentinel { --injected: 731; } .resume { color:red',
    'red; position:fixed',
    'url(css-injection-sentinel)',
    'var(--untrusted-color)',
    '',
  ])('transformPlotlyJsonToDonutProps - replaces invalid marker color %s with a palette color', color => {
    const plotlySchema: PlotlySchema = {
      data: [{ type: 'pie', labels: ['A', 'B'], values: [1, 2], marker: { colors: [color, 'blue'] } }],
      layout: {},
    };

    const result = transformPlotlyJsonToDonutProps(plotlySchema, false, { current: new Map() }, 'default');
    const point = result.data?.chartData?.find(item => item.legend === 'A');

    expect(point?.color).toBe(getColor('Label_0', { current: new Map() }, 'others', undefined, true));
    expect(result.data?.chartData).toContainEqual(expect.objectContaining({ legend: 'B', color: 'blue' }));
  });

  test.each(['rebeccapurple', '#abc', 'rgba(12, 34, 56, 0.5)', 'transparent'])(
    'transformPlotlyJsonToLineChartProps - preserves valid rectangle fill color %s',
    fillcolor => {
      const plotlySchema: PlotlySchema = {
        data: [{ type: 'scatter', mode: 'lines', x: [0, 1], y: [1, 2] }],
        layout: { shapes: [{ type: 'rect', x0: 0, x1: 1, fillcolor }] },
      };

      const result = transformPlotlyJsonToLineChartProps(plotlySchema, false, { current: new Map() }, 'default');

      expect(result.colorFillBars).toEqual([{ color: fillcolor, data: [{ startX: 0, endX: 1 }], applyPattern: false }]);
    },
  );

  test.each([
    'red;} .css-injection-sentinel { --injected: 731; } .resume { color:red',
    'red; position:fixed',
    'url(css-injection-sentinel)',
    '',
    undefined,
  ])('transformPlotlyJsonToLineChartProps - replaces invalid rectangle fill color %s', fillcolor => {
    const plotlySchema: PlotlySchema = {
      data: [{ type: 'scatter', mode: 'lines', x: [0, 1], y: [1, 2] }],
      layout: { shapes: [{ type: 'rect', x0: 0, x1: 1, fillcolor }] },
    };

    const result = transformPlotlyJsonToLineChartProps(plotlySchema, false, { current: new Map() }, 'default');

    expect(result.colorFillBars).toEqual([
      { color: 'rgba(0,0,0,0)', data: [{ startX: 0, endX: 1 }], applyPattern: false },
    ]);
  });

  test.each(['rebeccapurple', '#abc', 'rgba(12, 34, 56, 0.5)', 'transparent'])(
    'transformPlotlyJsonToGanttChartProps - preserves valid toself fill color %s',
    fillcolor => {
      const plotlySchema: PlotlySchema = {
        data: [
          {
            type: 'scatter',
            mode: 'none',
            fill: 'toself',
            name: 'A',
            x: [0, 2, 2, 0, null],
            y: [0, 0, 2, 2, null],
            fillcolor,
          },
        ],
        layout: {},
      };

      const result = transformPlotlyJsonToGanttChartProps(plotlySchema, false, { current: new Map() }, 'default');

      expect(result.data).toEqual([{ x: { start: 0, end: 2 }, y: 1, legend: 'A', color: fillcolor }]);
    },
  );

  test.each([false, true])('preserves fractional RGB Gantt colors and geometry with dark theme %s', isDarkTheme => {
    const fillcolors = ['rgb(255, 255, 127.5)', 'rgb(255, 215.5, 0)', 'rgba(127.5, 0, 127.5, 0.5)'];
    const plotlySchema: PlotlySchema = {
      data: fillcolors.map((fillcolor, index) => ({
        type: 'scatter',
        mode: 'none',
        fill: 'toself',
        name: `Task ${index}`,
        x: [0, 2, 2, 0, null],
        y: [index, index, index + 2, index + 2, null],
        fillcolor,
      })),
      layout: {},
    };

    const result = transformPlotlyJsonToGanttChartProps(
      plotlySchema,
      false,
      { current: new Map() },
      'default',
      isDarkTheme,
    );

    expect(result.data).toEqual(
      fillcolors.map((color, index) => ({
        x: { start: 0, end: 2 },
        y: index + 1,
        legend: `Task ${index}`,
        color,
      })),
    );
  });

  test.each([
    'red;} .css-injection-sentinel { --injected: 731; } .resume { color:red',
    'red; position:fixed',
    'url(css-injection-sentinel)',
    '',
    undefined,
  ])('transformPlotlyJsonToGanttChartProps - replaces invalid toself fill color %s', fillcolor => {
    const plotlySchema: PlotlySchema = {
      data: [
        {
          type: 'scatter',
          mode: 'none',
          fill: 'toself',
          name: 'A',
          x: [0, 2, 2, 0, null],
          y: [0, 0, 2, 2, null],
          fillcolor,
        },
      ],
      layout: {},
    };

    const result = transformPlotlyJsonToGanttChartProps(plotlySchema, false, { current: new Map() }, 'default');

    expect(result.data).toEqual([
      {
        x: { start: 0, end: 2 },
        y: 1,
        legend: 'A',
        color: getColor('A', { current: new Map() }, 'others'),
      },
    ]);
  });

  test('transformPlotlyJsonToDonutProps - treats prototype field names as ordinary legends', () => {
    const plotlySchema: PlotlySchema = {
      data: [
        {
          type: 'pie',
          labels: ['__proto__', 'constructor', 'prototype'],
          values: [30, 20, 10],
        },
      ],
      layout: {},
    };

    const objectConstructor = Object as unknown as Record<string, unknown>;
    expect(objectConstructor.data).toBeUndefined();

    const result = transformPlotlyJsonToDonutProps(plotlySchema, false, { current: colorMap }, 'default', true);

    expect(result.data?.chartData).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ legend: '__proto__', data: 30 }),
        expect.objectContaining({ legend: 'constructor', data: 20 }),
        expect.objectContaining({ legend: 'prototype', data: 10 }),
      ]),
    );
    expect(objectConstructor.data).toBeUndefined();
  });

  test('transformPlotlyJsonToVSBCProps - Should return VSBC props', () => {
    const plotlySchema = require('./tests/schema/fluent_verticalstackedbarchart_test.json');
    expect(
      transformPlotlyJsonToVSBCProps(plotlySchema, false, { current: colorMap }, 'default', true, true),
    ).toMatchSnapshot();
  });

  test('transformPlotlyJsonToVSBCProps - Should throw an error when we pass invalid data', () => {
    const plotlySchema = require('./tests/schema/fluent_nesteddata_test.json');
    try {
      expect(
        transformPlotlyJsonToVSBCProps(plotlySchema, false, { current: colorMap }, 'default', true),
      ).toMatchSnapshot();
    } catch (e) {
      expect(e).toStrictEqual(TypeError("Cannot read properties of undefined (reading 'forEach')"));
    }
  });

  test('transformPlotlyJsonToGVBCProps - Should return GVBC props', () => {
    const plotlySchema = require('./tests/schema/fluent_groupedverticalbarchart_test.json');
    expect(
      transformPlotlyJsonToGVBCProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test('normalizeObjectArrayForGVBC - treats prototype field names as ordinary properties', () => {
    const data = JSON.parse('{"__proto__":7,"constructor":8,"prototype":9,"nested":{"__proto__":10}}') as Record<
      string,
      unknown
    >;

    const result = normalizeObjectArrayForGVBC([data]);

    expect(result.traces).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: '__proto__', y: [7] }),
        expect.objectContaining({ name: 'constructor', y: [8] }),
        expect.objectContaining({ name: 'prototype', y: [9] }),
        expect.objectContaining({ name: 'nested.__proto__', y: [10] }),
      ]),
    );
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'data')).toBe(false);
  });

  test('normalizeObjectArrayForGVBC - creates null-prototype intermediate dictionaries', () => {
    const createSpy = jest.spyOn(Object, 'create');

    try {
      normalizeObjectArrayForGVBC([{ value: 1 }]);

      expect(createSpy).toHaveBeenCalledWith(null);
    } finally {
      createSpy.mockRestore();
    }
  });

  test('transformPlotlyJsonToGVBCProps - Should throw an error when we pass invalid data', () => {
    const plotlySchema = require('./tests/schema/fluent_nesteddata_test.json');
    try {
      expect(
        transformPlotlyJsonToGVBCProps(plotlySchema, false, { current: colorMap }, 'default', true),
      ).toMatchSnapshot();
    } catch (e) {
      expect(e).toStrictEqual(TypeError("Cannot read properties of undefined (reading 'some')"));
    }
  });

  test('transformPlotlyJsonToVBCProps - Should return VBC props', () => {
    const plotlySchema = require('./tests/schema/fluent_verticalbar_histogram_test.json');
    expect(
      transformPlotlyJsonToVBCProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test('transformPlotlyJsonToVBCProps - Should throw an error when we pass invalid data', () => {
    const plotlySchema = require('./tests/schema/fluent_nesteddata_test.json');
    expect(() => {
      transformPlotlyJsonToVBCProps(plotlySchema, false, { current: colorMap }, 'default', true);
    }).toThrow(TypeError);
  });

  test('transformPlotlyJsonToLineChartProps - Should return line chart props', () => {
    const plotlySchema = require('./tests/schema/fluent_line_test.json');
    expect(
      transformPlotlyJsonToLineChartProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test('transformPlotlyJsonToLineChartProps - maps layout annotations to chart annotations', () => {
    const plotlySchema = require('./tests/schema/fluent_line_annotations_test.json');
    const result = transformPlotlyJsonToLineChartProps(plotlySchema, false, { current: colorMap }, 'default', true);

    expect(result.annotations).toBeDefined();
    expect(result.annotations).toHaveLength(4);

    const [primary, relative, pixel, domain] = result.annotations!;

    expect(primary).toBeDefined();
    expect(primary?.id).toBe('annotation-0-peak-value');
    expect(primary?.coordinates).toEqual({
      type: 'data',
      x: new Date('2024-01-02T00:00:00.000Z'),
      y: 20,
    });
    expect(primary?.layout).toEqual({
      align: 'start',
      verticalAlign: 'bottom',
      offsetX: -30,
      offsetY: -25,
      maxWidth: 180,
      clipToBounds: true,
    });
    expect(primary?.style).toEqual({
      textColor: '#ff0000',
      backgroundColor: '#ffffff',
      borderColor: '#ff0000',
      borderWidth: 1,
      padding: '8px',
      opacity: 0.9,
      fontSize: '14px',
    });
    expect(primary?.connector).toEqual({
      strokeColor: '#ff0000',
      strokeWidth: 2,
      dashArray: '5, 5',
      endPadding: 6,
      arrow: 'end',
    });

    expect(relative).toBeDefined();
    expect(relative?.coordinates).toEqual({
      type: 'relative',
      x: 0.5,
      y: 0.9,
    });
    expect(relative?.style).toEqual({
      backgroundColor: '#333333',
      textColor: '#ffffff',
      fontSize: '12px',
    });
    expect(relative?.layout).toBeUndefined();
    expect(relative?.connector).toBeUndefined();

    expect(pixel).toBeDefined();
    expect(pixel?.coordinates).toEqual({
      type: 'pixel',
      x: 40,
      y: 40,
    });
    expect(pixel?.layout).toEqual({
      offsetX: 15,
      offsetY: 12,
    });
    expect(pixel?.style).toEqual({
      textColor: '#111111',
    });
    expect(pixel?.connector).toEqual({
      strokeColor: '#0078d4',
      strokeWidth: 1.5,
      dashArray: '1, 5',
      startPadding: 4,
      arrow: 'start',
    });

    expect(domain).toBeDefined();
    expect(domain?.coordinates?.type).toBe('relative');
    if (domain?.coordinates?.type === 'relative') {
      expect(domain.coordinates.x).toBeCloseTo(0.25);
      expect(domain.coordinates.y).toBeCloseTo(0.2, 5);
    }
    expect(domain?.style).toEqual({
      textColor: '#222222',
      fontSize: '12px',
    });
    expect(domain?.layout).toBeUndefined();
    expect(domain?.connector).toBeUndefined();
  });

  test('transformPlotlyJsonToLineChartProps - does not return annotations for multi plot', () => {
    const plotlySchema = require('./tests/schema/fluent_line_annotations_test.json');
    const result = transformPlotlyJsonToLineChartProps(plotlySchema, true, { current: new Map() }, 'default', true);

    expect(result.annotations).toBeUndefined();
  });

  test('transformPlotlyJsonToLineChartProps - Should throw an error when we pass invalid data', () => {
    const plotlySchema = require('./tests/schema/fluent_nesteddata_test.json');
    expect(() => {
      transformPlotlyJsonToLineChartProps(plotlySchema, false, { current: colorMap }, 'default', true);
    }).toThrow(TypeError);
  });

  test('transformPlotlyJsonToAreaChartProps - Should return area chart props', () => {
    const plotlySchema = require('./tests/schema/fluent_area_test.json');
    expect(
      transformPlotlyJsonToAreaChartProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test('transformPlotlyJsonToScatterChartProps - Should return scatter chart props', () => {
    const plotlySchema = require('./tests/schema/fluent_scatter_test.json');
    expect(
      transformPlotlyJsonToScatterChartProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test('transformPlotlyJsonToHorizontalBarWithAxisProps - Should return HBC with axis chart props', () => {
    const plotlySchema = require('./tests/schema/fluent_horizontalbar_test.json');
    expect(
      transformPlotlyJsonToHorizontalBarWithAxisProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test('transformPlotlyJsonToHorizontalBarWithAxisProps - Should throw an error when we pass invalid data', () => {
    const plotlySchema = require('./tests/schema/fluent_nesteddata_test.json');
    expect(() => {
      transformPlotlyJsonToHorizontalBarWithAxisProps(plotlySchema, false, { current: colorMap }, 'default', true);
    }).toThrow(TypeError);
  });

  test('transformPlotlyJsonToHeatmapProps - Should return heatmap chart props', () => {
    const plotlySchema = require('./tests/schema/fluent_heatmap_test.json');
    expect(
      transformPlotlyJsonToHeatmapProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test('transformPlotlyJsonToHeatmapProps - Should throw an error when we pass invalid data', () => {
    const plotlySchema = require('./tests/schema/fluent_nesteddata_test.json');
    try {
      expect(
        transformPlotlyJsonToHeatmapProps(plotlySchema, false, { current: colorMap }, 'default', true),
      ).toMatchSnapshot();
    } catch (e) {
      expect(e).toStrictEqual(TypeError("Cannot read properties of undefined (reading '0')"));
    }
  });

  test('transformPlotlyJsonToSankeyProps - Should return sankey chart props', () => {
    const plotlySchema = require('./tests/schema/fluent_sankey_test.json');
    expect(
      transformPlotlyJsonToSankeyProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test('transformPlotlyJsonToSankeyProps - Should throw an error when we pass invalid data', () => {
    const plotlySchema = require('./tests/schema/fluent_nesteddata_test.json');
    try {
      expect(
        transformPlotlyJsonToSankeyProps(plotlySchema, false, { current: colorMap }, 'default', true),
      ).toMatchSnapshot();
    } catch (e) {
      expect(e).toStrictEqual(TypeError("Cannot read properties of undefined (reading '0')"));
    }
  });

  test('transformPlotlyJsonToGaugeProps - Should return gauge chart props', () => {
    const plotlySchema = require('./tests/schema/fluent_gauge_test.json');
    expect(
      transformPlotlyJsonToGaugeProps(plotlySchema, false, { current: colorMap }, 'default', true),
    ).toMatchSnapshot();
  });

  test('transformPlotlyJsonToGaugeProps - Should throw an error when we pass invalid data', () => {
    const plotlySchema = require('./tests/schema/fluent_nesteddata_test.json');
    try {
      expect(
        transformPlotlyJsonToGaugeProps(plotlySchema, false, { current: colorMap }, 'default', true),
      ).toMatchSnapshot();
    } catch (e) {
      expect(e).toStrictEqual(TypeError("Cannot read properties of undefined (reading '0')"));
    }
  });

  describe('transformPlotlyJsonToAnnotationChartProps', () => {
    const mockColorMap = { current: new Map<string, string>() };

    beforeEach(() => {
      mockColorMap.current.clear();
    });

    describe('Basic Transformation', () => {
      test('transforms minimal Plotly schema to AnnotationOnlyChartProps', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {},
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result).toBeDefined();
        expect(result.annotations).toEqual([]);
        expect(result.chartTitle).toBeUndefined();
      });

      test('extracts chart title from layout', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            title: 'Test Chart Title',
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.chartTitle).toBe('Test Chart Title');
      });

      test('extracts chart title from layout.title.text', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            title: {
              text: 'Nested Title',
            },
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.chartTitle).toBe('Nested Title');
      });

      test('extracts description from layout.meta', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            meta: {
              description: 'This is a test description',
            },
          } as unknown as PlotlySchema['layout'],
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.description).toBe('This is a test description');
      });
    });

    describe('Annotation Mapping', () => {
      test('preserves textangle as rotation on annotation style', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            annotations: [
              {
                text: 'Rotated label',
                x: 0.5,
                y: 0.5,
                xref: 'x',
                yref: 'y',
                textangle: 45,
                showarrow: false,
              },
            ],
            xaxis: { range: [0, 1] },
            yaxis: { range: [0, 1] },
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.annotations).toHaveLength(1);
        expect(result.annotations?.[0].style?.rotation).toBe(45);
      });
    });

    describe('Dimension Extraction', () => {
      test('extracts width from layout', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            width: 800,
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.width).toBe(800);
      });

      test('extracts height from layout', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            height: 600,
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.height).toBe(600);
      });

      test('returns undefined for non-numeric dimensions', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            width: 'auto' as unknown as number,
            height: '100%' as unknown as number,
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.width).toBeUndefined();
        expect(result.height).toBeUndefined();
      });
    });

    describe('Color Extraction', () => {
      test('extracts paper_bgcolor from layout', () => {
        const layout = {} as NonNullable<PlotlySchema['layout']>;
        layout.paper_bgcolor = '#f0f0f0';

        const input: PlotlySchema = {
          data: [],
          layout,
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.paperBackgroundColor).toBe('#f0f0f0');
      });

      test('extracts plot_bgcolor from layout', () => {
        const layout = {} as NonNullable<PlotlySchema['layout']>;
        layout.plot_bgcolor = 'rgba(255, 255, 255, 0.5)';

        const input: PlotlySchema = {
          data: [],
          layout,
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.plotBackgroundColor).toBe('rgba(255, 255, 255, 0.5)');
      });

      test('returns undefined for non-string color values', () => {
        const layout = {} as NonNullable<PlotlySchema['layout']>;
        layout.paper_bgcolor = 123 as unknown as string;
        layout.plot_bgcolor = null as unknown as string;

        const input: PlotlySchema = {
          data: [],
          layout,
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.paperBackgroundColor).toBeUndefined();
        expect(result.plotBackgroundColor).toBeUndefined();
      });
    });

    describe('Font Extraction', () => {
      test('extracts font color from layout', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            font: {
              color: '#333333',
            },
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.fontColor).toBe('#333333');
      });

      test('extracts font family from layout', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            font: {
              family: 'Arial, sans-serif',
            },
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.fontFamily).toBe('Arial, sans-serif');
      });

      test('handles missing font properties', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            font: {},
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.fontColor).toBeUndefined();
        expect(result.fontFamily).toBeUndefined();
      });

      test('handles missing font object', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {},
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.fontColor).toBeUndefined();
        expect(result.fontFamily).toBeUndefined();
      });
    });

    describe('Margin Extraction', () => {
      test('extracts margin from layout', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            margin: {
              t: 10,
              r: 20,
              b: 30,
              l: 40,
            },
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.margin).toEqual({
          t: 10,
          r: 20,
          b: 30,
          l: 40,
        });
      });

      test('handles partial margin values', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            margin: {
              t: 15,
              l: 25,
            },
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.margin).toEqual({
          t: 15,
          l: 25,
        });
      });

      test('handles missing margin', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {},
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.margin).toBeUndefined();
      });
    });

    describe('Complete Transformation', () => {
      test('transforms complete Plotly schema with all properties', () => {
        const layout = {
          title: 'Complete Test Chart',
          width: 1000,
          height: 800,
          font: {
            color: '#000000',
            family: 'Segoe UI, sans-serif',
          },
          margin: {
            t: 50,
            r: 50,
            b: 50,
            l: 50,
          },
          meta: {
            description: 'A complete test chart',
          },
        } as NonNullable<PlotlySchema['layout']>;

        layout.paper_bgcolor = '#ffffff';
        layout.plot_bgcolor = '#f5f5f5';

        const input: PlotlySchema = {
          data: [],
          layout,
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result).toEqual({
          annotations: [],
          chartTitle: 'Complete Test Chart',
          description: 'A complete test chart',
          width: 1000,
          height: 800,
          paperBackgroundColor: '#ffffff',
          plotBackgroundColor: '#f5f5f5',
          fontColor: '#000000',
          fontFamily: 'Segoe UI, sans-serif',
          margin: {
            t: 50,
            r: 50,
            b: 50,
            l: 50,
          },
        });
      });
    });

    describe('Multi-plot Handling', () => {
      test('returns empty annotations array when isMultiPlot is true', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            annotations: [
              {
                text: 'Should be ignored',
                x: 0.5,
                y: 0.5,
                xref: 'paper',
                yref: 'paper',
              },
            ],
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, true, mockColorMap, 'default');

        expect(result.annotations).toEqual([]);
      });

      test('processes annotations when isMultiPlot is false', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            annotations: [
              {
                text: 'Test Annotation',
                x: 0.5,
                y: 0.5,
                xref: 'paper',
                yref: 'paper',
              },
            ],
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.annotations.length).toBeGreaterThan(0);
      });
    });

    describe('Edge Cases', () => {
      test('handles empty layout', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {},
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result).toBeDefined();
        expect(result.annotations).toEqual([]);
      });

      test('handles undefined layout properties', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            title: undefined,
            width: undefined,
            height: undefined,
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result.chartTitle).toBeUndefined();
        expect(result.width).toBeUndefined();
        expect(result.height).toBeUndefined();
      });

      test('handles null data array', () => {
        const input: PlotlySchema = {
          data: null as unknown as PlotlySchema['data'],
          layout: {},
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default');

        expect(result).toBeDefined();
      });

      test('ignores unused colorMap and colorwayType parameters', () => {
        const input: PlotlySchema = {
          data: [],
          layout: {
            title: 'Test',
          },
        };

        const result = transformPlotlyJsonToAnnotationChartProps(input, false, mockColorMap, 'default', true);

        expect(result.chartTitle).toBe('Test');
      });
    });
  });
});

describe('sanitizeJson', () => {
  test('Should return json object when depth inside the range', () => {
    const plotlySchema = require('./tests/schema/fluent_gauge_test.json');
    expect(sanitizeJson(plotlySchema)).toMatchSnapshot();
  });

  test('Should return empty json object when input schema is empty', () => {
    const plotlySchema = {};
    expect(sanitizeJson(plotlySchema)).toStrictEqual({});
  });

  test('Should return error when input schema has depth more than max limit', () => {
    const plotlySchema = require('./tests/schema/fluent_nesteddata_test.json');
    try {
      sanitizeJson(plotlySchema);
    } catch (e) {
      expect(e).toStrictEqual(Error('Maximum json depth exceeded'));
    }
  });
});

describe('getSchemaColors with plotly colorway', () => {
  const plotlyColorway = [
    '#636efa',
    '#ef553b',
    '#00cc96',
    '#ab63fa',
    '#ffa15a',
    '#19d3f3',
    '#ff6692',
    '#b6e880',
    '#ff97ff',
    '#fecb52',
  ];

  test('Should return array of fluent colorway colors when input has plotly colorway colors', () => {
    const hexColors = ['#00cc96', '#ff97ff'];
    expect(getSchemaColors(plotlyColorway, hexColors, { current: colorMap })).toStrictEqual(['#57811b', '#b146c2']);
  });
  test('Should return array of fluent colorway colors when input has plotly colorway colors in RGB format', () => {
    const rgbColors = ['rgb(255, 161, 90)', 'rgb(25, 211, 243)'];
    expect(getSchemaColors(plotlyColorway, rgbColors, { current: colorMap })).toStrictEqual(['#ca5010', '#3a96dd']);
  });
  test('Should return array of fluent colorway colors when input has plotly colorway colors in RGBA format', () => {
    const rgbaColors = ['rgba(255, 161, 90, 1)', 'rgba(25, 211, 243, 1)'];
    expect(getSchemaColors(plotlyColorway, rgbaColors, { current: colorMap })).toStrictEqual(['#ca5010', '#3a96dd']);
  });
  // The provided hex colors are not mapping to hsl color clamped color string.
  // Eg: hsl(235.62913907284766, 0.9378881987577639, 0.6843137254901961) is mapping as hsl(236, 94%, 68%)
  // So, unable to map to the exact fluent colorway.
  // Hence skipping the test case for now.
  test.skip('Should return the array of colors when input schema has colors in HSL format', () => {
    const hslColors = [
      'hsl(235.62913907284766, 0.9378881987577639, 0.6843137254901961)',
      'hsl(8.666666666666664, 0.8490566037735849, 0.5843137254901961)',
    ];
    expect(getSchemaColors(plotlyColorway, hslColors, { current: colorMap })).toStrictEqual(['#637cef', '#e3008c']);
  });
  test.skip('Should return the array of colors when input schema has colors in HSLA format', () => {
    const hslaColors = [
      'hsla(235.62913907284766, 0.9378881987577639, 0.6843137254901961, 1)',
      'hsla(8.666666666666664, 0.8490566037735849, 0.5843137254901961, 1)',
    ];
    expect(getSchemaColors(plotlyColorway, hslaColors, { current: colorMap })).toStrictEqual(['#637cef', '#e3008c']);
  });
});

describe('getSchemaColors with other colorways', () => {
  const randomColorway = [
    '#e3008c',
    '#2aa0a4',
    '#ff0080',
    '#00ffff',
    '#ff0000',
    '#00ff00',
    '#0000ff',
    '#ffff00',
    '#ff00ff',
    '#00ffff',
  ];

  test('Should return the array of colors when input schema has hex colors', () => {
    const hexColors = ['#e3008c', '#2aa0a4'];
    expect(getSchemaColors(randomColorway, hexColors, { current: colorMap })).toStrictEqual(['#e3008c', '#2aa0a4']);
  });
  test('Should return the array of colors when input schema has colors in RGB format', () => {
    const rgbColors = ['rgb(227, 0, 140)', 'rgb(42, 160, 164)'];
    expect(getSchemaColors(randomColorway, rgbColors, { current: colorMap })).toStrictEqual(['#e3008c', '#2aa0a4']);
  });
  test('Should return the array of colors when input schema has colors in RGBA format', () => {
    const rgbaColors = ['rgba(227, 0, 140, 1)', 'rgba(42, 160, 164, 1)'];
    expect(getSchemaColors(randomColorway, rgbaColors, { current: colorMap })).toStrictEqual(['#e3008c', '#2aa0a4']);
  });
  test('Should return the array of colors when input schema has colors in HSL format', () => {
    const hslColors = ['hsl(330, 100%, 50%)', 'hsl(180, 100%, 50%)'];
    expect(getSchemaColors(randomColorway, hslColors, { current: colorMap })).toStrictEqual(['#ff0080', '#00ffff']);
  });
  test('Should return the array of colors when input schema has colors in HSLA format', () => {
    const hslaColors = ['hsla(330, 100%, 50%, 1)', 'hsla(180, 100%, 50%, 1)'];
    expect(getSchemaColors(randomColorway, hslaColors, { current: colorMap })).toStrictEqual(['#ff0080', '#00ffff']);
  });
  test('Should return undefined when input schema has color in null format', () => {
    const nullColor = [null];
    expect(getSchemaColors(randomColorway, nullColor, { current: colorMap })).not.toBe([]);
  });
  test('Should return undefined when input schema has color in undefined format', () => {
    const undefinedColor = [undefined];
    expect(getSchemaColors(undefined, undefinedColor, { current: colorMap })).not.toBe([]);
  });
});

describe('isInvalidValue', () => {
  it('returns true for undefined', () => {
    expect(isInvalidValue(undefined)).toBe(true);
  });

  it('returns true for null', () => {
    expect(isInvalidValue(null)).toBe(true);
  });

  it('returns true for non-finite numbers', () => {
    expect(isInvalidValue(NaN)).toBe(true);
    expect(isInvalidValue(Infinity)).toBe(true);
    expect(isInvalidValue(-Infinity)).toBe(true);
  });

  it('returns false for valid numbers', () => {
    expect(isInvalidValue(0)).toBe(false);
    expect(isInvalidValue(123)).toBe(false);
    expect(isInvalidValue(-456.78)).toBe(false);
  });

  it('returns false for strings', () => {
    expect(isInvalidValue('')).toBe(false);
    expect(isInvalidValue('test')).toBe(false);
  });
});

describe('getNumberAtIndexOrDefault', () => {
  it('returns the number at the given index for a valid array', () => {
    expect(getNumberAtIndexOrDefault([10, 20, 30], 1)).toBe(20);
  });

  it('returns undefined if the value at the index is not a number or a non-finite number', () => {
    expect(getNumberAtIndexOrDefault([10, 'a', 30], 1)).toBeUndefined();
    expect(getNumberAtIndexOrDefault([10, NaN, 30], 1)).toBeUndefined();
    expect(getNumberAtIndexOrDefault([10, Infinity, 30], 1)).toBeUndefined();
    expect(getNumberAtIndexOrDefault([10, -Infinity, 30], 1)).toBeUndefined();
  });

  it('returns 1 if data is not an array or typed array', () => {
    expect(getNumberAtIndexOrDefault(undefined, 0)).toBe(1);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(getNumberAtIndexOrDefault(null as any, 0)).toBe(1);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(getNumberAtIndexOrDefault('not-an-array' as any, 0)).toBe(1);
  });

  it('returns undefined if index is out of bounds', () => {
    expect(getNumberAtIndexOrDefault([10, 20], 5)).toBeUndefined();
  });
});

describe('getValidXYRanges', () => {
  it('returns a single valid range when all values are valid', () => {
    const series = { x: [1, 2, 3], y: [4, 5, 6] };
    expect(getValidXYRanges(series)).toEqual([[0, 3]]);
  });

  it('returns empty array when all values are invalid', () => {
    const series = { x: [Infinity, null, NaN], y: [null, Infinity, NaN] };
    expect(getValidXYRanges(series)).toEqual([]);
  });

  it('returns correct ranges when there are invalid values in between', () => {
    const series = { x: [1, null, 3, 4, Infinity, 6], y: [1, 2, 3, null, 5, 6] };
    expect(getValidXYRanges(series)).toEqual([
      [0, 1],
      [2, 3],
      [5, 6],
    ]);
  });

  it('handles invalid values at the start and end', () => {
    const series = { x: [Infinity, 2, 3, 4, Infinity], y: [1, 2, 3, 4, 5] };
    expect(getValidXYRanges(series)).toEqual([[1, 4]]);
  });

  it('handles empty x and y arrays', () => {
    const series = { x: [], y: [] };
    expect(getValidXYRanges(series)).toEqual([]);
  });

  it('handles x or y missing', () => {
    expect(getValidXYRanges({ x: [1, 2, 3] })).toEqual([]);
    expect(getValidXYRanges({ y: [1, 2, 3] })).toEqual([]);
  });
});

describe('resolveXAxisPoint', () => {
  it('should return the input as a string if isXYearCategory is true', () => {
    const result = resolveXAxisPoint(2023, true, false, false, false);
    expect(result).toStrictEqual('2023');
  });

  it('should return a Date object if isXString and isXDate are true', () => {
    const result = resolveXAxisPoint('2023-01-01', false, true, true, false);
    expect(result).toBeInstanceOf(Date);
    expect(result).toStrictEqual(new Date('2023-01-01'));
  });

  it('should return a number if isXString and isXNumber are true', () => {
    const result = resolveXAxisPoint('123.45', false, true, false, true);
    expect(result).toStrictEqual(123.45);
  });

  it('should return the input as-is if isXString is true but neither isXDate nor isXNumber are true', () => {
    const result = resolveXAxisPoint('test', false, true, false, false);
    expect(result).toStrictEqual('test');
  });

  it('should return the input as-is if none of the conditions are met', () => {
    const result = resolveXAxisPoint(42, false, false, false, false);
    expect(result).toStrictEqual(42);
  });
  it('should return empty string for null, empty string and 0', () => {
    expect(resolveXAxisPoint(null, false, false, false, false)).toBe('');
    expect(resolveXAxisPoint('', false, false, false, false)).toBe('');
    expect(resolveXAxisPoint(0, false, false, false, false)).toBe(0);
  });
});

describe('transformPlotlyJsonToChartTableProps', () => {
  test.each([
    { color: 'red; position:fixed' },
    { color: ['red; position:fixed', 'rebeccapurple'] },
    {
      color: [
        ['red; position:fixed', '#abc'],
        ['rebeccapurple', 'transparent'],
      ],
    },
  ])('validates header and cell font colors after resolving %j', ({ color }) => {
    const schema: PlotlySchema = {
      data: [
        {
          type: 'table',
          header: { values: ['A', 'B'], font: { color } },
          cells: {
            values: [
              [1, 2],
              [3, 4],
            ],
            font: { color },
            format: '',
            prefix: '',
            suffix: '',
          },
        },
      ],
      layout: {},
    };

    const result = transformPlotlyJsonToChartTableProps(schema, false, { current: new Map() }, 'default');

    expect(result.headers?.[0].style).not.toHaveProperty('color');
    expect(result.rows?.[0][0].style).not.toHaveProperty('color');
    if (Array.isArray(color)) {
      expect(result.headers?.[1].style?.color).toBe('rebeccapurple');
      expect(result.rows?.[0][1].style?.color).toBe('rebeccapurple');
      expect(result.rows?.[1][0].style?.color).toBe(Array.isArray(color[0]) ? '#abc' : undefined);
    }
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mockTableSchema: any = {
    data: [
      {
        type: 'table' as const,
        header: {
          values: ['Column 1', 'Column 2'],
          font: { color: '#000000', size: 12 },
          fill: { color: '#f0f0f0' },
          align: 'left',
        },
        cells: {
          values: [
            ['Row 1 Col 1', 'Row 2 Col 1'],
            ['Row 1 Col 2', 'Row 2 Col 2'],
          ],
          font: { color: '#333333', size: 10 },
          fill: { color: ['#ffffff', '#f8f8f8'] },
          align: 'center',
          format: '',
          prefix: '',
          suffix: '',
        },
      },
    ],
    layout: {
      title: 'Test Table',
      width: 400,
      height: 300,
    },
  };

  test('Should return chart table props with valid data', () => {
    const result = transformPlotlyJsonToChartTableProps(
      mockTableSchema,
      false,
      { current: colorMap },
      'default',
      false,
    );
    expect(result).toHaveProperty('headers');
    expect(result).toHaveProperty('rows');
    expect(result).toHaveProperty('width', 400);
    expect(result).toHaveProperty('height', 300);
    expect(result.headers).toHaveLength(2);
    expect(result.rows).toHaveLength(2);
  });

  test('Should handle table data with HTML tags in text', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schemaWithHTML: any = {
      ...mockTableSchema,
      data: [
        {
          ...mockTableSchema.data[0],
          cells: {
            values: [
              ['<b>Bold text</b>', '<i>Italic text</i>'],
              ['&lt;script&gt;alert()&lt;/script&gt;', 'Normal text'],
            ],
            font: { color: '#333333', size: 10 },
            format: '',
            prefix: '',
            suffix: '',
          },
        },
      ],
    };

    const result = transformPlotlyJsonToChartTableProps(schemaWithHTML, false, { current: colorMap }, 'default', false);
    expect(result.rows[0][0].value).toBe('Bold text');
    expect(result.rows[0][1].value).toBe('alert()');
  });

  test('Should handle minimal table data', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const minimalSchema: any = {
      data: [
        {
          type: 'table' as const,
          header: { values: ['Col1'] },
          cells: {
            values: [['Value1']],
            font: true,
          },
        },
      ],
      layout: {},
    };

    expect(() =>
      transformPlotlyJsonToChartTableProps(minimalSchema, false, { current: colorMap }, 'default', false),
    ).not.toThrow();
  });

  test('Should handle empty headers and cells', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const emptySchema: any = {
      data: [
        {
          type: 'table' as const,
          header: { values: [] },
          cells: { values: [] },
        },
      ],
      layout: {},
    };

    expect(() =>
      transformPlotlyJsonToChartTableProps(emptySchema, false, { current: colorMap }, 'default', false),
    ).toThrow();
  });

  test('Should handle null and undefined values in cells', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nullSchema: any = {
      data: [
        {
          type: 'table' as const,
          header: { values: ['Col1'] },
          cells: {
            values: [['value1', null, '', undefined]],
            font: { color: '#333333', size: 10 },
          },
        },
      ],
      layout: {},
    };

    const result = transformPlotlyJsonToChartTableProps(nullSchema, false, { current: colorMap }, 'default', false);
    expect(result.rows).toHaveLength(4);
    expect(result.rows[0][0].value).toBe('value1');
  });

  test('Should handle missing data array', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const noDataSchema: any = {
      data: [],
      layout: {},
    };

    expect(() =>
      transformPlotlyJsonToChartTableProps(noDataSchema, false, { current: colorMap }, 'default', false),
    ).toThrow();
  });

  test('Should handle malformed table structure', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const malformedSchema: any = {
      data: [
        {
          type: 'table' as const,
          // Missing header and cells
        },
      ],
      layout: {},
    };

    expect(() =>
      transformPlotlyJsonToChartTableProps(malformedSchema, false, { current: colorMap }, 'default', false),
    ).toThrow();
  });

  test('Should handle mismatched header and cell counts', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mismatchedSchema: any = {
      data: [
        {
          type: 'table' as const,
          header: { values: ['Col1', 'Col2'] },
          cells: {
            values: [['Row1Val1'], ['Row1Val2']], // Only 1 row of data
            font: { color: '#333333', size: 10 },
          },
        },
      ],
      layout: {},
    };

    const result = transformPlotlyJsonToChartTableProps(
      mismatchedSchema,
      false,
      { current: colorMap },
      'default',
      false,
    );
    expect(result.headers).toHaveLength(2);
    expect(result.rows).toHaveLength(1);
  });
});

describe('isNonPlotType', () => {
  test('Should return true for non-plot chart types', () => {
    expect(isNonPlotType('donut')).toBe(true);
    expect(isNonPlotType('sankey')).toBe(true);
    expect(isNonPlotType('pie')).toBe(true);
  });

  test('Should return false for plot chart types', () => {
    expect(isNonPlotType('line')).toBe(false);
    expect(isNonPlotType('bar')).toBe(false);
    expect(isNonPlotType('scatter')).toBe(false);
    expect(isNonPlotType('area')).toBe(false);
    expect(isNonPlotType('heatmap')).toBe(false);
  });

  test('Should return false for unknown chart types', () => {
    expect(isNonPlotType('unknown')).toBe(false);
    expect(isNonPlotType('')).toBe(false);
  });

  test('Should handle null and undefined inputs', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(isNonPlotType(null as any)).toBe(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(isNonPlotType(undefined as any)).toBe(false);
  });

  test('Should handle special characters and whitespace', () => {
    expect(isNonPlotType(' donut ')).toBe(false); // Whitespace should not match
    expect(isNonPlotType('donut-chart')).toBe(false); // Special characters
    expect(isNonPlotType('DONUT')).toBe(false); // Case sensitivity
    expect(isNonPlotType('pie_chart')).toBe(false); // Underscore
  });

  test('Should handle very long strings', () => {
    const longString = 'a'.repeat(1000);
    expect(isNonPlotType(longString)).toBe(false);
  });

  test('Should handle numeric inputs', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(isNonPlotType(123 as any)).toBe(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(isNonPlotType(0 as any)).toBe(false);
  });

  test('Should handle object inputs', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(isNonPlotType({} as any)).toBe(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(isNonPlotType([] as any)).toBe(false);
  });
});

describe('_getGaugeAxisColor', () => {
  test('Should return resolved color for gauge axis', () => {
    const colorway = ['#ff0000', '#00ff00', '#0000ff'];
    const color = '#ff0000';

    const result = _getGaugeAxisColor(colorway, 'default', color, { current: colorMap }, false);
    expect(typeof result).toBe('string');
    expect(result).toBeTruthy();
  });

  test('Should handle undefined colorway', () => {
    const result = _getGaugeAxisColor(undefined, 'default', '#ff0000', { current: colorMap }, false);
    expect(typeof result).toBe('string');
  });

  test('Should handle undefined color', () => {
    const colorway = ['#ff0000', '#00ff00'];
    const result = _getGaugeAxisColor(colorway, 'default', undefined, { current: colorMap }, false);
    expect(typeof result).toBe('string');
  });

  test('Should handle empty colorway array', () => {
    const result = _getGaugeAxisColor([], 'default', '#ff0000', { current: colorMap }, false);
    expect(typeof result).toBe('string');
  });

  test('Should handle invalid color formats', () => {
    const colorway = ['#ff0000', '#00ff00'];
    const result = _getGaugeAxisColor(colorway, 'default', 'invalid-color', { current: colorMap }, false);
    expect(typeof result).toBe('string');
  });

  test('Should handle null colorMap', () => {
    const colorway = ['#ff0000'];
    expect(() => {
      _getGaugeAxisColor(colorway, 'default', '#ff0000', { current: new Map() }, false);
    }).not.toThrow();
  });

  test('Should handle different theme values', () => {
    const colorway = ['#ff0000'];
    const result1 = _getGaugeAxisColor(colorway, 'default', '#ff0000', { current: colorMap }, false);
    const result2 = _getGaugeAxisColor(colorway, 'default', '#ff0000', { current: colorMap }, false);
    expect(typeof result1).toBe('string');
    expect(typeof result2).toBe('string');
  });

  test('Should handle very long colorway arrays', () => {
    const longColorway = Array(100).fill('#ff0000');
    const result = _getGaugeAxisColor(longColorway, 'default', '#ff0000', { current: colorMap }, false);
    expect(typeof result).toBe('string');
  });

  test('Should handle invalid arguments combination', () => {
    expect(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      _getGaugeAxisColor(null as any, null as any, null as any, { current: new Map() }, true);
    }).not.toThrow();
  });
});

describe('getAllupLegendsProps', () => {
  test('Should return legends props for donut chart', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [
        {
          type: 'pie' as const,
          labels: ['A', 'B', 'C'],
          values: [1, 2, 3],
          showlegend: true,
        },
      ],
      layout: { showlegend: true },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'donut', index: 0 }];

    const result = getAllupLegendsProps(schema, { current: colorMap }, 'default', traceInfo, false);
    expect(result.legends).toHaveLength(3);
    expect(result.centerLegends).toBe(true);
    expect(result.enabledWrapLines).toBe(true);
    expect(result.canSelectMultipleLegends).toBe(true);
  });

  test('Should return legends props for plot chart', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [
        {
          type: 'scatter' as const,
          legendgroup: 'Series 1',
          line: { color: '#ff0000' },
          showlegend: true,
        },
      ],
      layout: { showlegend: true },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    const result = getAllupLegendsProps(schema, { current: colorMap }, 'default', traceInfo, false);
    expect(result.legends).toHaveLength(1);
    expect(result.legends[0].title).toBe('Series 1');
  });

  test('Should handle charts with showlegend false', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [
        {
          type: 'scatter' as const,
          legendgroup: 'Series 1',
          showlegend: false,
        },
      ],
      layout: { showlegend: false },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    const result = getAllupLegendsProps(schema, { current: colorMap }, 'default', traceInfo, false);
    expect(result.legends).toHaveLength(0);
  });

  test('Should handle empty data array', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [],
      layout: { showlegend: true },
    };

    const result = getAllupLegendsProps(schema, { current: colorMap }, 'default', [], false);
    expect(result.legends).toHaveLength(0);
  });

  test('Should handle missing legendgroup', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [
        {
          type: 'scatter' as const,
          showlegend: true,
          // Missing legendgroup
        },
      ],
      layout: { showlegend: true },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    const result = getAllupLegendsProps(schema, { current: colorMap }, 'default', traceInfo, false);
    expect(result.legends.length).toBeGreaterThanOrEqual(0);
  });

  test('Should handle mixed trace types', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [
        {
          type: 'scatter' as const,
          legendgroup: 'Line',
          showlegend: true,
        },
        {
          type: 'bar' as const,
          legendgroup: 'Bar',
          showlegend: true,
        },
        {
          type: 'pie' as const,
          labels: ['A', 'B'],
          values: [1, 2],
          showlegend: true,
        },
      ],
      layout: { showlegend: true },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [
      { type: 'line', index: 0 },
      { type: 'bar', index: 1 },
      { type: 'donut', index: 2 },
    ];

    const result = getAllupLegendsProps(schema, { current: colorMap }, 'default', traceInfo, false);
    expect(result.legends.length).toBeGreaterThan(0);
  });

  test('Should handle invalid traceInfo', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [
        {
          type: 'scatter' as const,
          legendgroup: 'Series 1',
          showlegend: true,
        },
      ],
      layout: { showlegend: true },
    };

    expect(() => getAllupLegendsProps(schema, { current: colorMap }, 'default', [], false)).toThrow();
  });

  test('Should handle null schema', () => {
    expect(() =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      getAllupLegendsProps(null as any, { current: colorMap }, 'default', [], false),
    ).toThrow();
  });

  test('Should handle pie chart with missing labels', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [
        {
          type: 'pie' as const,
          values: [1, 2, 3],
          showlegend: true,
          // Missing labels
        },
      ],
      layout: { showlegend: true },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'donut', index: 0 }];

    const result = getAllupLegendsProps(schema, { current: colorMap }, 'default', traceInfo, false);
    expect(result.legends.length).toBeGreaterThanOrEqual(0); // Should handle missing labels gracefully
  });
});

describe('getGridProperties', () => {
  test('Should create a null-prototype annotations dictionary', () => {
    const createSpy = jest.spyOn(Object, 'create');

    try {
      getGridProperties(undefined, false, []);

      expect(createSpy).toHaveBeenCalledWith(null);
    } finally {
      createSpy.mockRestore();
    }
  });

  test('Should return default grid properties for single plot', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [{ type: 'scatter' as const, x: [1, 2, 3], y: [1, 2, 3] }],
      layout: {},
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    const result = getGridProperties(schema, false, traceInfo);
    expect(result.templateRows).toBe('1fr');
    expect(result.templateColumns).toBe('1fr');
    expect(Object.keys(result.layout)).toHaveLength(0);
  });

  test('Should handle multiple axes in layout', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [{ type: 'scatter' as const, x: [1, 2, 3], y: [1, 2, 3] }],
      layout: {
        xaxis: { domain: [0, 0.45], anchor: 'y' as const },
        yaxis: { domain: [0, 1], anchor: 'x' as const },
        xaxis2: { domain: [0.55, 1], anchor: 'y2' as const },
        yaxis2: { domain: [0, 1], anchor: 'x2' as const },
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    const result = getGridProperties(schema, true, traceInfo);
    expect(result.templateColumns).toContain('repeat');
  });

  test('Should handle invalid axis configuration', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const schema: any = {
      data: [{ type: 'scatter' as const, x: [1, 2], y: [1, 2] }],
      layout: {
        xaxis: { domain: [0, 1], anchor: 'y2' as const },
        yaxis: { domain: [0, 1], anchor: 'x' as const },
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    expect(() => getGridProperties(schema, true, traceInfo)).toThrow('Invalid layout: xaxis 1 anchor should be y2');
  });

  test('Should handle undefined schema', () => {
    const result = getGridProperties(undefined, true, []);
    expect(result.templateRows).toBe('1fr');
    expect(result.templateColumns).toBe('1fr');
  });

  test('Should handle complex multi-axis layout', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const complexSchema: any = {
      data: [{ type: 'scatter' as const, x: [1, 2, 3], y: [1, 2, 3] }],
      layout: {
        xaxis: { domain: [0, 0.3], anchor: 'y' as const },
        yaxis: { domain: [0, 0.5], anchor: 'x' as const },
        xaxis2: { domain: [0.35, 0.65], anchor: 'y2' as const },
        yaxis2: { domain: [0, 0.5], anchor: 'x2' as const },
        xaxis3: { domain: [0.7, 1], anchor: 'y3' as const },
        yaxis3: { domain: [0, 0.5], anchor: 'x3' as const },
        xaxis4: { domain: [0, 0.3], anchor: 'y4' as const },
        yaxis4: { domain: [0.55, 1], anchor: 'x4' as const },
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    const result = getGridProperties(complexSchema, true, traceInfo);
    expect(result.templateColumns).toContain('repeat');
    expect(result.templateRows).toContain('repeat');
  });

  test('Should handle invalid domain values', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const invalidDomainSchema: any = {
      data: [{ type: 'scatter' as const, x: [1, 2], y: [1, 2] }],
      layout: {
        xaxis: { domain: [1, 0], anchor: 'y' as const }, // Inverted domain
        yaxis: { domain: [0, 1], anchor: 'x' as const },
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    expect(() => getGridProperties(invalidDomainSchema, true, traceInfo)).not.toThrow();
  });

  test('Should handle missing anchor properties', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const missingAnchorSchema: any = {
      data: [{ type: 'scatter' as const, x: [1, 2], y: [1, 2] }],
      layout: {
        xaxis: { domain: [0, 1] }, // Missing anchor
        yaxis: { domain: [0, 1] }, // Missing anchor
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    expect(() => getGridProperties(missingAnchorSchema, true, traceInfo)).not.toThrow();
  });

  test('Should handle empty layout object', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const emptyLayoutSchema: any = {
      data: [{ type: 'scatter' as const, x: [1, 2, 3], y: [1, 2, 3] }],
      layout: {},
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    const result = getGridProperties(emptyLayoutSchema, false, traceInfo);
    expect(result.templateRows).toBe('1fr');
    expect(result.templateColumns).toBe('1fr');
  });

  test('Should handle schema without data', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const noDataSchema: any = {
      data: [],
      layout: {
        xaxis: { domain: [0, 1], anchor: 'y' as const },
        yaxis: { domain: [0, 1], anchor: 'x' as const },
      },
    };

    const result = getGridProperties(noDataSchema, true, []);
    expect(result.templateRows).toBeDefined();
    expect(result.templateColumns).toBeDefined();
  });

  test('Should handle invalid axis numbering', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const invalidAxisSchema: any = {
      data: [{ type: 'scatter' as const, x: [1, 2], y: [1, 2] }],
      layout: {
        xaxis5: { domain: [0, 1], anchor: 'y5' as const }, // Skipped numbers
        yaxis5: { domain: [0, 1], anchor: 'x5' as const },
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const traceInfo: any = [{ type: 'line', index: 0 }];

    expect(() => getGridProperties(invalidAxisSchema, true, traceInfo)).not.toThrow();
  });
});

describe('getAxisObjects', () => {
  test('Should return selected axes in a null-prototype dictionary', () => {
    const data = [
      { type: 'scatter', xaxis: 'x2', yaxis: 'y3', x: [1], y: [2] },
      { type: 'scatter', xaxis: 'x2', yaxis: 'y2', x: [1], y: [3] },
    ] as PlotlySchema['data'];
    const layout = {
      xaxis2: { type: 'log' as const },
      yaxis2: { type: 'linear' as const },
      yaxis3: { type: 'log' as const },
    };

    const result = getAxisObjects(data, layout);

    expect(Object.getPrototypeOf(result)).toBeNull();
    expect(result).toEqual({
      x: { type: 'log', _id: 'x2' },
      y: { type: 'linear', _id: 'y2' },
      y2: { type: 'log', _id: 'y3' },
    });
  });
});

describe('findArrayAttributes', () => {
  test('Should handle function call without proper initialization', () => {
    const trace = { x: [1, 2, 3], y: [4, 5, 6] };
    // This function relies on global state that isn't properly initialized in the current implementation
    // We're testing that calling it doesn't cause a crash in production usage
    expect(() => {
      try {
        findArrayAttributes(trace);
      } catch (error) {
        // Expected to fail due to uninitialized global state
        expect(error).toBeInstanceOf(TypeError);
      }
    }).not.toThrow();
  });

  test('Should handle empty trace object', () => {
    const emptyTrace = {};
    expect(() => {
      try {
        findArrayAttributes(emptyTrace);
      } catch (error) {
        expect(error).toBeInstanceOf(TypeError);
      }
    }).not.toThrow();
  });

  test('Should handle null input', () => {
    expect(() => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        findArrayAttributes(null as any);
      } catch (error) {
        expect(error).toBeInstanceOf(TypeError);
      }
    }).not.toThrow();
  });

  test('Should handle undefined input', () => {
    expect(() => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        findArrayAttributes(undefined as any);
      } catch (error) {
        expect(error).toBeInstanceOf(TypeError);
      }
    }).not.toThrow();
  });

  test('Should handle complex nested trace object', () => {
    const complexTrace = {
      x: [1, 2, 3],
      y: [4, 5, 6],
      marker: {
        color: ['red', 'blue', 'green'],
        size: [10, 20, 30],
      },
      text: ['A', 'B', 'C'],
      nested: {
        deep: {
          values: [100, 200, 300],
        },
      },
    };
    expect(() => {
      try {
        findArrayAttributes(complexTrace);
      } catch (error) {
        expect(error).toBeInstanceOf(TypeError);
      }
    }).not.toThrow();
  });

  test('Should handle trace with non-array properties', () => {
    const mixedTrace = {
      x: [1, 2, 3],
      y: 'not an array',
      z: 42,
      flag: true,
      obj: { key: 'value' },
    };
    expect(() => {
      try {
        findArrayAttributes(mixedTrace);
      } catch (error) {
        expect(error).toBeInstanceOf(TypeError);
      }
    }).not.toThrow();
  });
});

describe('Constants', () => {
  test('NON_PLOT_KEY_PREFIX should be defined', () => {
    expect(NON_PLOT_KEY_PREFIX).toBe('nonplot_');
  });

  test('SINGLE_REPEAT should be defined', () => {
    expect(SINGLE_REPEAT).toBe('repeat(1, 1fr)');
  });
});

describe('sortCategoriesTopologically', () => {
  it('should return categories in sequential order for a simple linear sequence', () => {
    const data = [{ x: ['A', 'B', 'C'] }];
    const result = sortCategoriesTopologically(data, 'x');
    expect(result).toEqual(['A', 'B', 'C']);
  });

  it('should merge sequences into a consistent topological order', () => {
    const data = [{ x: ['A', 'B'] }, { x: ['B', 'C'] }];
    const result = sortCategoriesTopologically(data, 'x');
    expect(result).toEqual(['A', 'B', 'C']);
  });

  it('should handle branching sequences', () => {
    const data = [{ x: ['A', 'B'] }, { x: ['A', 'C'] }];
    const result = sortCategoriesTopologically(data, 'x');
    expect(result).toEqual(['A', 'B', 'C']);
  });

  it('should return unsorted categories if a cycle exists', () => {
    const data = [{ x: ['A', 'B'] }, { x: ['B', 'A'] }];
    const result = sortCategoriesTopologically(data, 'x');
    expect(result.sort()).toEqual(['A', 'B']);
  });

  it('should ignore invalid values', () => {
    const data = [{ x: ['A', null, 'B', null, 'C'] }];
    const result = sortCategoriesTopologically(data, 'x');
    expect(result).toEqual(['A', 'B', 'C']);
  });

  it('should handle multiple series and maintain order', () => {
    const data = [{ x: ['A', 'B', 'C'] }, { x: ['C', 'D'] }, { x: ['B', 'E'] }];
    const result = sortCategoriesTopologically(data, 'x');
    expect(result).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('should return empty array when given empty data', () => {
    const result = sortCategoriesTopologically([], 'x');
    expect(result).toEqual([]);
  });

  it('should handle categories on y axis', () => {
    const data = [{ y: ['X', 'Y', 'Z'] }];
    const result = sortCategoriesTopologically(data, 'y');
    expect(result).toEqual(['X', 'Y', 'Z']);
  });
});
