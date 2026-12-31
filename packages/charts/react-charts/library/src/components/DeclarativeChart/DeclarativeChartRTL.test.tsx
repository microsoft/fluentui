import { render } from '@testing-library/react';
import { DeclarativeChart } from './index';
import * as React from 'react';
import { resetIdsForTests, SSRProvider } from '@fluentui/react-utilities';
import { renderToString } from 'react-dom/server';
import type { PlotlySchema } from '@fluentui/chart-utilities';

// FIXME
describe.skip('DeclarativeChart', () => {
  const mockGetComputedTextLength = jest.fn().mockReturnValue(100);
  // Replace the original method with the mock implementation
  Object.defineProperty(
    Object.getPrototypeOf(document.createElementNS('http://www.w3.org/2000/svg', 'tspan')),
    'getComputedTextLength',
    {
      value: mockGetComputedTextLength,
    },
  );

  const originalRAF = window.requestAnimationFrame;
  const originalGetBoundingClientRect = window.HTMLElement.prototype.getBoundingClientRect;

  beforeEach(() => {
    resetIdsForTests();

    jest.useFakeTimers();
    Object.defineProperty(window, 'requestAnimationFrame', {
      writable: true,
      value: (callback: FrameRequestCallback) => callback(0),
    });
    window.HTMLElement.prototype.getBoundingClientRect = jest.fn().mockReturnValue({
      bottom: 350,
      height: 350,
      left: 0,
      right: 600,
      top: 0,
      width: 600,
      x: 0,
      y: 0,
    } as DOMRect);
  });

  afterEach(() => {
    jest.useRealTimers();
    window.requestAnimationFrame = originalRAF;
    window.HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect;
  });

  test('Should render areachart in DeclarativeChart', () => {
    // Arrange
    const plotlySchema = require('./tests/schema/fluent_area_test.json');
    const { container } = render(<DeclarativeChart key={'areachart'} chartSchema={{ plotlySchema }} />);
    expect(container).toMatchSnapshot();
  });

  test('Should render donutchart in DeclarativeChart', () => {
    // Arrange
    const plotlySchema = require('./tests/schema/fluent_donut_test.json');
    const { container } = render(<DeclarativeChart key={'donutchart'} chartSchema={{ plotlySchema }} />);
    expect(container).toMatchSnapshot();
  });

  test('Should render gaugechart in DeclarativeChart', () => {
    // Arrange
    const plotlySchema = require('./tests/schema/fluent_gauge_test.json');
    const { container } = render(<DeclarativeChart key={'gaugechart'} chartSchema={{ plotlySchema }} />);
    expect(container).toMatchSnapshot();
  });

  test('Should render heatmapchart in DeclarativeChart', () => {
    // Arrange
    const plotlySchema = require('./tests/schema/fluent_heatmap_test.json');
    const { container } = render(<DeclarativeChart key={'heatmapchart'} chartSchema={{ plotlySchema }} />);
    expect(container).toMatchSnapshot();
  });

  test('Should render linechart in DeclarativeChart', () => {
    // Arrange
    const plotlySchema = require('./tests/schema/fluent_line_test.json');
    const { container } = render(<DeclarativeChart key={'linechart'} chartSchema={{ plotlySchema }} />);
    expect(container).toMatchSnapshot();
  });

  test('Should render piechart in DeclarativeChart', () => {
    // Arrange
    const plotlySchema = require('./tests/schema/fluent_pie_test.json');
    const { container } = render(<DeclarativeChart key={'piechart'} chartSchema={{ plotlySchema }} />);
    expect(container).toMatchSnapshot();
  });

  test('Should render sankeychart in DeclarativeChart', () => {
    // Arrange
    const plotlySchema = require('./tests/schema/fluent_sankey_test.json');
    const { container } = render(<DeclarativeChart key={'sankeychart'} chartSchema={{ plotlySchema }} />);
    expect(container).toMatchSnapshot();
  });

  test.skip('Should render verticalbarchart in DeclarativeChart', () => {
    // Arrange
    const plotlySchema = require('./tests/schema/fluent_verticalbar_test.json');
    const { container } = render(<DeclarativeChart key={'verticalbarchart'} chartSchema={{ plotlySchema }} />);
    expect(container).toMatchSnapshot();
  });

  test.skip('Should render histogram chart in DeclarativeChart', () => {
    // Arrange
    const plotlySchema = require('./tests/schema/fluent_verticalbar_histogram_test.json');
    const { container } = render(<DeclarativeChart key={'histogram'} chartSchema={{ plotlySchema }} />);
    expect(container).toMatchSnapshot();
  });

  test.skip('Should render horizontalbar chart in DeclarativeChart', () => {
    // Arrange
    const plotlySchema = require('./tests/schema/fluent_horizontalbar_test.json');
    const { container } = render(<DeclarativeChart key={'histogram'} chartSchema={{ plotlySchema }} />);
    expect(container).toMatchSnapshot();
  });
});

describe('DeclarativeChart SSR colors', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    const consoleError = console.error;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation((message, ...args) => {
      if (typeof message === 'string' && message.startsWith('Warning: useLayoutEffect does nothing on the server,')) {
        return;
      }
      consoleError(message, ...args);
    });
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  test.each(['marker', 'piecolorway', 'shape'] as const)('rejects CSS injected through %s colors', source => {
    const payload = 'red; --css-injection-sentinel:731';
    const plotlySchema: PlotlySchema = {
      data:
        source === 'shape'
          ? [{ type: 'scatter', mode: 'lines', name: 'A', x: [0, 1], y: [1, 2] }]
          : [
              {
                type: 'pie',
                labels: ['A'],
                values: [1],
                marker: { colors: source === 'marker' ? [payload] : undefined },
              },
            ],
      layout: {
        piecolorway: source === 'piecolorway' ? [payload] : undefined,
        shapes: source === 'shape' ? [{ type: 'rect', x0: 0, x1: 1, fillcolor: payload }] : undefined,
      },
    };

    const html = renderToString(<DeclarativeChart chartSchema={{ plotlySchema }} />);

    expect(html).toContain('A');
    expect(html).toContain(source === 'shape' ? '<rect fill="' : '--rect-backgroundColor:');
    expect(html).not.toContain('css-injection-sentinel');
  });

  test('rejects CSS injected through Gantt toself fill colors', () => {
    const plotlySchema: PlotlySchema = {
      data: [
        {
          type: 'scatter',
          mode: 'none',
          fill: 'toself',
          name: 'A',
          x: [0, 2, 2, 0, null],
          y: [0, 0, 2, 2, null],
          fillcolor: 'red; --css-injection-sentinel:731',
        },
      ],
      layout: {},
    };

    const html = renderToString(<DeclarativeChart chartSchema={{ plotlySchema }} />);

    expect(html).toContain('<rect');
    expect(html).not.toContain('css-injection-sentinel');
  });

  test.each(['header', 'cells'] as const)('rejects CSS injected through table %s font colors', source => {
    const payload = 'red; --css-injection-sentinel:731; position:fixed';
    const plotlySchema: PlotlySchema = {
      data: [
        {
          type: 'table',
          header: { values: ['Header'], font: { color: source === 'header' ? payload : 'rebeccapurple' } },
          cells: {
            values: [['Cell']],
            font: { color: source === 'cells' ? payload : 'rebeccapurple' },
            format: '',
            prefix: '',
            suffix: '',
          },
        },
      ],
      layout: {},
    };

    const html = renderToString(<DeclarativeChart chartSchema={{ plotlySchema }} />);

    expect(html).toContain('<th');
    expect(html).toContain('<td');
    expect(html).toContain('Header');
    expect(html).toContain('Cell');
    expect(html).toContain('color:rebeccapurple');
    expect(html).not.toContain('css-injection-sentinel');
    expect(html).not.toContain('position:fixed');
  });

  test.each(['title', 'paper', 'plot', 'font', 'annotation'] as const)(
    'rejects CSS injected through %s colors',
    source => {
      const payload = 'red; --css-injection-sentinel:731';
      const plotlySchema: PlotlySchema = {
        data: source === 'title' ? [{ type: 'pie', labels: ['A'], values: [1] }] : [],
        layout: {
          title: { text: 'Title', font: { color: source === 'title' ? payload : 'rebeccapurple' } },
          // eslint-disable-next-line @typescript-eslint/naming-convention -- Plotly schema field
          paper_bgcolor: source === 'paper' ? payload : undefined,
          // eslint-disable-next-line @typescript-eslint/naming-convention -- Plotly schema field
          plot_bgcolor: source === 'plot' ? payload : undefined,
          font: { color: source === 'font' ? payload : undefined },
          annotations: [
            {
              text: 'Annotation',
              x: 0.5,
              y: 0.5,
              xref: 'paper',
              yref: 'paper',
              showarrow: false,
              bgcolor: source === 'annotation' ? payload : undefined,
              bordercolor: source === 'annotation' ? payload : undefined,
              font: { color: source === 'annotation' ? payload : undefined },
            },
          ],
        },
      };

      const html = renderToString(
        <SSRProvider>
          <DeclarativeChart chartSchema={{ plotlySchema }} />
        </SSRProvider>,
      );

      expect(html).toContain('Title');
      if (source !== 'title') {
        expect(html).toContain('data-chart-annotation-only');
        expect(html).toContain('Annotation');
      }
      expect(html).not.toContain('css-injection-sentinel');
    },
  );

  describe.each(['pie', 'scatter'] as const)('signed title offsets in %s charts', type => {
    test.each([
      { pad: { t: -10 }, dx: 0, dy: -10 },
      { pad: { b: -10 }, dx: 0, dy: 10 },
      { pad: { l: -10 }, dx: -10, dy: 0 },
      { pad: { r: -10 }, dx: 10, dy: 0 },
    ])('preserves the rendered offset for $pad', ({ pad, dx, dy }) => {
      const getTitlePosition = (titlePad: typeof pad) => {
        const plotlySchema: PlotlySchema = {
          data:
            type === 'pie'
              ? [{ type: 'pie', labels: ['A'], values: [1] }]
              : [{ type: 'scatter', mode: 'lines', x: [0, 1], y: [1, 2] }],
          layout: { title: { text: 'Signed padding title', pad: titlePad }, width: 600, height: 350 },
        };
        const html = renderToString(
          <SSRProvider>
            <DeclarativeChart chartSchema={{ plotlySchema }} />
          </SSRProvider>,
        );
        const parsed = new DOMParser().parseFromString(html, 'text/html');
        const title = Array.from(parsed.querySelectorAll('text')).find(
          element => element.textContent === 'Signed padding title',
        );
        if (!title) {
          throw new Error('Chart title was not rendered');
        }
        expect(title.getAttribute('x')).not.toBeNull();
        expect(title.getAttribute('y')).not.toBeNull();
        return { x: Number(title.getAttribute('x')), y: Number(title.getAttribute('y')) };
      };

      const baseline = getTitlePosition({ t: 0 });
      expect(getTitlePosition(pad)).toEqual({ x: baseline.x + dx, y: baseline.y + dy });
    });
  });

  describe.each([false, true])('title styles with multiple plots: %s', multiPlot => {
    test.each(['normal', 'bold', 'bolder', 'lighter'] as const)('preserves title font weight %s during SSR', weight => {
      const plotlySchema: PlotlySchema = {
        data: [
          { type: 'pie', labels: ['A'], values: [1], domain: { x: [0, multiPlot ? 0.4 : 1], y: [0, 1] } },
          ...(multiPlot
            ? [{ type: 'pie' as const, labels: ['B'], values: [2], domain: { x: [0.6, 1], y: [0, 1] } }]
            : []),
        ],
        layout: { title: { text: 'Title', font: { weight } } },
      };
      const html = renderToString(
        <SSRProvider>
          <DeclarativeChart chartSchema={{ plotlySchema }} />
        </SSRProvider>,
      );
      expect(html).toContain('Title');
      expect(html).toContain(`font-weight:${weight}`);
      if (multiPlot) {
        expect(html).toMatch(new RegExp(`<div[^>]*font-weight:${weight}[^>]*>Title</div>`));
      }
    });

    test.each(['family', 'size', 'weight', 'shadow', 'color'])('rejects injected title font %s', field => {
      const plotlySchema: PlotlySchema = JSON.parse(
        JSON.stringify({
          data: [
            { type: 'pie', labels: ['A'], values: [1], domain: { x: [0, multiPlot ? 0.4 : 1], y: [0, 1] } },
            ...(multiPlot ? [{ type: 'pie', labels: ['B'], values: [2], domain: { x: [0.6, 1], y: [0, 1] } }] : []),
          ],
          layout: {
            title: { text: 'Title', font: { [field]: 'red; --css-injection-sentinel:731' } },
          },
        }),
      );
      const html = renderToString(
        <SSRProvider>
          <DeclarativeChart chartSchema={{ plotlySchema }} />
        </SSRProvider>,
      );
      expect(html).toContain('Title');
      if (multiPlot) {
        expect(html).toMatch(/<div[^>]*>Title<\/div>/);
      }
      expect(html).not.toContain('css-injection-sentinel');
    });
  });

  test.each(['family', 'width', 'height', 'margin', 'padding', 'size', 'weight'])(
    'rejects injected annotation chart %s',
    field => {
      const payload = '12; --css-injection-sentinel:731';
      const plotlySchema: PlotlySchema = JSON.parse(
        JSON.stringify({
          data: [],
          layout: {
            title: 'Title',
            width: field === 'width' ? payload : 400,
            height: field === 'height' ? payload : 300,
            font: { family: field === 'family' ? payload : 'Arial' },
            margin: field === 'margin' ? { t: payload, r: payload, b: payload, l: payload } : undefined,
            annotations: [
              {
                text: 'Annotation',
                x: 0.5,
                y: 0.5,
                xref: 'paper',
                yref: 'paper',
                showarrow: false,
                borderpad: field === 'padding' ? payload : 4,
                font: { size: field === 'size' ? payload : 14, weight: field === 'weight' ? payload : 600 },
              },
            ],
          },
        }),
      );
      const html = renderToString(
        <SSRProvider>
          <DeclarativeChart chartSchema={{ plotlySchema }} />
        </SSRProvider>,
      );
      expect(html).toContain('data-chart-annotation-only');
      expect(html).toContain('Annotation');
      expect(html).not.toContain('css-injection-sentinel');
    },
  );

  test('rejects injected table alignment, layout font size, and dimensions', () => {
    const payload = '12; --css-injection-sentinel:731';
    const plotlySchema: PlotlySchema = JSON.parse(
      JSON.stringify({
        data: [
          {
            type: 'table',
            header: { values: ['Header'], align: payload },
            cells: { values: [['Cell']], align: payload },
          },
        ],
        layout: { width: payload, height: payload, font: { size: payload } },
      }),
    );
    const html = renderToString(
      <SSRProvider>
        <DeclarativeChart chartSchema={{ plotlySchema }} />
      </SSRProvider>,
    );
    expect(html).toContain('<th');
    expect(html).toContain('<td');
    expect(html).not.toContain('css-injection-sentinel');
  });

  test('preserves valid title font styles during SSR', () => {
    const plotlySchema: PlotlySchema = {
      data: [{ type: 'pie', labels: ['A'], values: [1] }],
      layout: {
        title: {
          text: 'Title',
          font: { family: 'Arial, sans-serif', size: 20, weight: 600, color: '#abc', shadow: '0 0 2px red' },
        },
      },
    };
    const html = renderToString(
      <SSRProvider>
        <DeclarativeChart chartSchema={{ plotlySchema }} />
      </SSRProvider>,
    );
    expect(html).toContain('font-family:Arial, sans-serif');
    expect(html).toContain('font-weight:600');
    expect(html).toContain('filter:drop-shadow(0 0 2px red)');
  });

  test('preserves valid marker colors in serialized legend styles', () => {
    const plotlySchema: PlotlySchema = {
      data: [{ type: 'pie', labels: ['A'], values: [1], marker: { colors: ['rebeccapurple'] } }],
      layout: {},
    };

    const html = renderToString(<DeclarativeChart chartSchema={{ plotlySchema }} />);

    expect(html).toContain('--rect-backgroundColor:rebeccapurple');
  });
});

describe('DeclarativeChart and the schema of the caller', () => {
  const figure = () => ({
    data: [{ type: 'bar', x: ['<18', '18-65', '>65'], y: [3, 9, 4] }],
    layout: { title: 'Age > 0' },
  });
  const freeze = <V,>(value: V): V => {
    if (typeof value === 'object' && value !== null) {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  };

  it('is not changed', () => {
    const plotlySchema = figure();
    render(<DeclarativeChart chartSchema={{ plotlySchema }} />);

    expect(plotlySchema).toEqual(figure());
  });

  it('can be frozen', () => {
    const chartSchema = freeze({ plotlySchema: figure() });

    expect(() => render(<DeclarativeChart chartSchema={chartSchema} />)).not.toThrow();
  });
});
