import * as React from 'react';
import { useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { Provider_unstable as FluentProvider } from '@fluentui/react-shared-contexts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { LineChart } from './LineChart';
import type { LineChartGap, LineChartPoints } from '../../types/index';
import type { LineChartInteractionChange, LineChartPlotContext, LineChartProps } from './LineChart.types';

const bounds = { x: 0, y: 0, left: 0, top: 0, right: 600, bottom: 300, width: 600, height: 300, toJSON: () => ({}) };
const margins = { left: 10, right: 10, top: 10, bottom: 10 };
let matrixDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(bounds);
  matrixDescriptor = Object.getOwnPropertyDescriptor(SVGSVGElement.prototype, 'getScreenCTM');
  Object.defineProperty(SVGSVGElement.prototype, 'getScreenCTM', {
    configurable: true,
    value: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }),
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  if (matrixDescriptor) {
    Object.defineProperty(SVGSVGElement.prototype, 'getScreenCTM', matrixDescriptor);
  } else {
    Reflect.deleteProperty(SVGSVGElement.prototype, 'getScreenCTM');
  }
});

function CommittedPlot({
  plot,
  onCommit,
}: {
  plot: LineChartPlotContext;
  onCommit: (plot: LineChartPlotContext) => void;
}) {
  useIsomorphicLayoutEffect(() => onCommit(plot), [plot, onCommit]);
  return null;
}

function continuousProps(): LineChartProps {
  return {
    data: {
      chartTitle: 'Inspection chart',
      lineChartData: [
        {
          legend: 'A',
          color: 'red',
          data: [
            { x: 0, y: 1 },
            { x: 2, y: 3 },
          ],
          gaps: [{ startIndex: 0, endIndex: 1 }],
          lineOptions: { connectGaps: true },
        },
      ],
    },
    width: 600,
    height: 300,
    hideLegend: true,
    hideTooltip: true,
    margins,
    getSeriesKey: series => series.legend,
    getPointKey: point => String(point.x),
    xAxis: { axis: false, domain: [0, 2] },
    yAxis: { axis: false, domain: [0, 4] },
    interactionOptions: { mode: 'nearest-series', xValues: [0, 1, 2], hitRadius: 12 },
  };
}

it('projects four hidden raw-value scales without normalizing unlike metrics', () => {
  const values = [5, 50, 500, 0.5];
  const props: LineChartProps = {
    data: {
      chartTitle: 'Four metrics',
      lineChartData: values.map((value, index) => ({
        legend: `metric-${index}`,
        color: 'red',
        data: [{ x: 0, y: value }],
      })),
    },
    width: 600,
    height: 300,
    margins,
    hideLegend: true,
    hideTooltip: true,
    getSeriesKey: series => series.legend,
    getSeriesYScaleKey: (_, index) => `scale-${index}`,
    xAxis: { axis: false, domain: [-0.5, 0.5] },
    yScales: values.map((value, index) => ({ key: `scale-${index}`, domain: [0, value * 2], axis: false })),
    onRenderMarker: marker =>
      marker ? (
        <circle
          data-testid={`visible-${marker.series.key}`}
          cx={marker.point.position.x}
          cy={marker.point.position.y}
          r={3}
        />
      ) : null,
  };
  render(<LineChart {...props} />);
  for (let index = 0; index < values.length; index++) {
    const marker = screen.getByTestId(`visible-metric-${index}`);
    expect(Number(marker.getAttribute('cx'))).toBeCloseTo(300);
    expect(Number(marker.getAttribute('cy'))).toBeCloseTo(150);
  }
  expect(screen.getAllByRole('option')).toHaveLength(4);
});

it('reports a connected missing-slot curve hit without inventing a point and keeps geometry stable on inspection', () => {
  const changes: LineChartInteractionChange[] = [];
  const frames: LineChartPlotContext[] = [];
  const committed = (plot: LineChartPlotContext) => {
    frames.push(plot);
  };
  const props = continuousProps();
  const { container } = render(
    <LineChart
      {...props}
      onInteractionChange={change => changes.push(change)}
      onRenderPlotLayers={plot => ({ aboveSeries: <CommittedPlot plot={plot} onCommit={committed} /> })}
    />,
  );
  const before = frames[frames.length - 1];
  const svg = container.querySelector('svg')!;
  fireEvent(svg, new MouseEvent('pointermove', { bubbles: true, clientX: 300, clientY: 150 }));
  const change = changes[changes.length - 1];
  expect(change.reason).toBe('pointer');
  expect(change.state.activeX).toBe(1);
  expect(change.state.activePoint).toBeUndefined();
  expect(change.inspection.hit?.seriesKey).toBe('A');
  expect(change.inspection.hit?.segmentKey).toBeDefined();
  expect(change.inspection.hit?.pointKey).toBeUndefined();
  expect(change.inspection.hit?.withinRadius).toBe(true);
  expect(change.inspection.hit?.distance).toBeCloseTo(0);
  const after = frames[frames.length - 1];
  expect(after.geometryVersion).toBe(before.geometryVersion);
  expect(after.series[0].segments).toBe(before.series[0].segments);
  expect(after.frameId).toBeGreaterThan(before.frameId);
});

it('does not notify again when a controlled parent accepts a pointer proposal', () => {
  const onChange = jest.fn();
  const props = continuousProps();
  const { container, rerender } = render(<LineChart {...props} interactionState={{}} onInteractionChange={onChange} />);
  fireEvent(
    container.querySelector('svg')!,
    new MouseEvent('pointermove', { bubbles: true, clientX: 300, clientY: 150 }),
  );
  const proposal = onChange.mock.calls[onChange.mock.calls.length - 1][0] as LineChartInteractionChange;
  onChange.mockClear();
  rerender(<LineChart {...props} interactionState={proposal.state} onInteractionChange={onChange} />);
  expect(onChange).not.toHaveBeenCalled();
});

it('keeps isolated measured points visible after a declared break removes their only edge', () => {
  const props = continuousProps();
  props.data.lineChartData![0].lineOptions = { connectGaps: false };
  const { container } = render(<LineChart {...props} />);
  const visible = container.querySelectorAll('g[role="option"] > g[aria-hidden="true"] circle');
  expect(visible).toHaveLength(2);
  expect(Number(visible[0].getAttribute('cx'))).toBeCloseTo(10);
  expect(Number(visible[1].getAttribute('cx'))).toBeCloseTo(590);
});

it('retains native point activation without also activating the containing series', () => {
  const onPoint = jest.fn();
  const onLine = jest.fn();
  const props = continuousProps();
  props.data.lineChartData![0].onLineClick = onLine;
  props.data.lineChartData![0].data[0].onDataPointClick = onPoint;
  props.data.lineChartData![0].data[0].callOutAccessibilityData = { ariaLabel: 'Measured point A' };
  render(<LineChart {...props} />);
  const point = screen.getByRole('option', { name: 'Measured point A' });
  fireEvent.click(point);
  fireEvent.keyDown(point, { key: 'Enter' });
  expect(onPoint).toHaveBeenCalledTimes(2);
  expect(onLine).not.toHaveBeenCalled();
});

it('updates selected legacy data and then follows a changed controlled selection', () => {
  const data = (updated: boolean): LineChartPoints[] => [
    {
      legend: 'A',
      color: 'red',
      data: [
        { x: 0, y: 10 },
        { x: 1, y: 25 },
      ],
      lineOptions: { curve: 'linear' },
    },
    {
      legend: 'B',
      color: 'green',
      data: [
        { x: 0, y: updated ? 75 : 15 },
        { x: 1, y: updated ? 90 : 20 },
      ],
      lineOptions: { curve: 'linear' },
    },
  ];
  const base: Omit<LineChartProps, 'data'> = {
    width: 600,
    height: 300,
    hideLegend: true,
    hideTooltip: true,
    yMinValue: 0,
    yMaxValue: 100,
    legendProps: { canSelectMultipleLegends: true, selectedLegends: ['B'] },
  };
  const { container, rerender } = render(
    <LineChart {...base} data={{ chartTitle: 'Legacy selection', lineChartData: data(false) }} />,
  );
  const before = container.querySelector('path[stroke="green"]')!.getAttribute('d');
  rerender(<LineChart {...base} data={{ chartTitle: 'Legacy selection', lineChartData: data(true) }} />);
  expect(container.querySelector('path[stroke="green"]')!.getAttribute('d')).not.toBe(before);
  rerender(
    <LineChart
      {...base}
      legendProps={{ canSelectMultipleLegends: true, selectedLegends: ['A'] }}
      data={{ chartTitle: 'Legacy selection', lineChartData: data(true) }}
    />,
  );
  expect(container.querySelector('path[stroke="red"]')).toBeInTheDocument();
  expect(container.querySelector('path[stroke="green"]')).not.toBeInTheDocument();
});

it('honors a frozen legacy gap list without mutating caller-owned intervals', () => {
  const gaps: LineChartGap[] = [{ startIndex: 0, endIndex: 1 }];
  Object.freeze(gaps[0]);
  Object.freeze(gaps);
  const { container } = render(
    <LineChart
      data={{
        chartTitle: 'Frozen gaps',
        lineChartData: [
          {
            legend: 'A',
            color: 'red',
            data: [
              { x: 0, y: 1 },
              { x: 1, y: 2 },
              { x: 2, y: 3 },
            ],
            gaps,
          },
        ],
      }}
      width={600}
      height={300}
      hideLegend
      hideTooltip
    />,
  );
  expect(container.querySelectorAll('line[stroke="red"]')).toHaveLength(1);
  expect(gaps).toEqual([{ startIndex: 0, endIndex: 1 }]);
});

it('clears physical focus when a measured point is removed rather than focusing an exit visual', () => {
  const props = continuousProps();
  const { container, rerender } = render(<LineChart {...props} />);
  const point = container.querySelector<SVGGElement>('[data-line-chart-point-key="0"]')!;
  act(() => point.focus());
  expect(document.activeElement).toBe(point);
  rerender(<LineChart {...props} data={{ chartTitle: 'Inspection chart', lineChartData: [] }} />);
  expect(document.activeElement).toBe(container.querySelector('svg'));
  expect(container.querySelector('g[role="listbox"]')).not.toBeInTheDocument();
});

it('retains a stateful custom marker appearance through exit and quick re-entry', () => {
  jest.useFakeTimers();
  function LoadedMarker({
    point,
    seriesKey,
  }: {
    point: import('./LineChart.types').LineChartResolvedPoint;
    seriesKey: string;
  }) {
    const [radius, setRadius] = React.useState(3);
    React.useEffect(() => {
      const loaded = () => setRadius(7);
      window.addEventListener('marker-ready', loaded);
      return () => window.removeEventListener('marker-ready', loaded);
    }, []);
    return (
      <circle
        data-testid={`stateful-${seriesKey}-${point.key}`}
        cx={point.position.x}
        cy={point.position.y}
        r={radius}
      />
    );
  }
  const props = continuousProps();
  const data = {
    ...props.data,
    lineChartData: [
      ...props.data.lineChartData!,
      {
        legend: 'B',
        color: 'blue',
        data: [
          { x: 0, y: 2 },
          { x: 2, y: 2 },
        ],
      },
    ],
  };
  const motion = {
    enter: { durationMs: 0, easing: 'linear' },
    update: { durationMs: 0, easing: 'linear' },
    exit: { durationMs: 100, easing: 'linear' },
  };
  const renderer: NonNullable<LineChartProps['onRenderMarker']> = visual =>
    visual ? <LoadedMarker point={visual.point} seriesKey={visual.series.key} /> : null;
  const { rerender, unmount } = render(<LineChart {...props} data={data} motion={motion} onRenderMarker={renderer} />);
  try {
    act(() => {
      window.dispatchEvent(new Event('marker-ready'));
    });
    expect(screen.getByTestId('stateful-A-0')).toHaveAttribute('r', '7');
    rerender(
      <LineChart
        {...props}
        data={{ ...data, lineChartData: [data.lineChartData[1]] }}
        motion={motion}
        onRenderMarker={renderer}
      />,
    );
    expect(screen.getByTestId('stateful-A-0')).toHaveAttribute('r', '7');
    rerender(<LineChart {...props} data={data} motion={motion} onRenderMarker={renderer} />);
    expect(screen.getByTestId('stateful-A-0')).toHaveAttribute('r', '7');
  } finally {
    unmount();
    jest.useRealTimers();
  }
});

it('preserves a focused observation when changed topology crosses an intermediate animated domain', () => {
  const props = continuousProps();
  props.xAxis = { axis: false, domain: [0, 4] };
  props.yAxis = { axis: false, domain: [0, 100] };
  props.motion = {
    enter: { durationMs: 0, easing: 'linear' },
    update: { durationMs: 1000, easing: 'linear' },
    exit: { durationMs: 0, easing: 'linear' },
  };
  props.data = {
    lineChartData: [
      {
        legend: 'A',
        color: 'red',
        data: [
          { x: 0, y: 50 },
          { x: 2, y: 20 },
        ],
      },
    ],
  };
  const { container, rerender } = render(<LineChart {...props} />);
  const focused = container.querySelector<SVGGElement>('[data-line-chart-point-key="0"]')!;
  act(() => focused.focus());
  expect(document.activeElement).toBe(focused);
  rerender(
    <LineChart
      {...props}
      yAxis={{ axis: false, domain: [0, 200] }}
      data={{
        lineChartData: [
          {
            legend: 'A',
            color: 'red',
            data: [
              { x: 0, y: 180 },
              { x: 2, y: 20 },
              { x: 4, y: 30 },
            ],
          },
        ],
      }}
    />,
  );
  expect(focused).toHaveAttribute('role', 'option');
  expect(focused).toHaveAttribute('tabindex', '0');
  expect(document.activeElement).toBe(focused);
});

it('adds frame-bound annotation actions without replacing the chart or changing its data geometry', () => {
  const frames: LineChartPlotContext[] = [];
  const onCommit = (plot: LineChartPlotContext) => {
    frames.push(plot);
  };
  const onInvoke = jest.fn();
  const props = continuousProps();
  props.annotations = [{ id: 'existing', text: 'Existing note', coordinates: { type: 'relative', x: 0.2, y: 0.2 } }];
  Object.freeze(props.annotations);
  const layers: NonNullable<LineChartProps['onRenderPlotLayers']> = plot => ({
    aboveSeries: <CommittedPlot plot={plot} onCommit={onCommit} />,
  });
  const { container, rerender } = render(
    <LineChart {...props} getAnnotations={() => []} onRenderPlotLayers={layers} />,
  );
  const svg = container.querySelector('svg');
  const before = frames[frames.length - 1];
  const generated: NonNullable<LineChartProps['getAnnotations']> = plot => [
    {
      id: 'interval-group',
      text: 'Active configuration snapshot',
      coordinates: {
        type: 'mixed',
        xCoordinateType: 'pixel',
        yCoordinateType: 'relative',
        x: plot.plotRect.width / 2,
        y: 0.1,
      },
      action: { label: 'Read interval details', onInvoke },
    },
  ];
  rerender(<LineChart {...props} getAnnotations={generated} onRenderPlotLayers={layers} />);
  const action = screen.getByRole('button', { name: 'Read interval details' });
  expect(screen.getByRole('note', { name: 'Existing note' })).toBeInTheDocument();
  expect(container.querySelector('svg')).toBe(svg);
  const after = frames[frames.length - 1];
  expect(after.geometryVersion).toBe(before.geometryVersion);
  expect(after.series).toBe(before.series);
  expect(after.xScale).toBe(before.xScale);
  fireEvent.click(action);
  expect(onInvoke).toHaveBeenCalledTimes(1);
  rerender(<LineChart {...props} getAnnotations={() => []} onRenderPlotLayers={layers} />);
  expect(screen.queryByRole('button', { name: 'Read interval details' })).not.toBeInTheDocument();
  expect(container.querySelector('svg')).toBe(svg);
});

it('supports roving-points keyboard navigation with a single tab stop across all eligible observations', () => {
  const onChange = jest.fn();
  const props = continuousProps();
  props.data = {
    lineChartData: [
      {
        legend: 'A',
        color: 'red',
        data: [
          { x: 0, y: 1 },
          { x: 1, y: 2 },
          { x: 2, y: 3 },
        ],
      },
      {
        legend: 'B',
        color: 'blue',
        data: [
          { x: 0, y: 2 },
          { x: 2, y: 4 },
        ],
      },
    ],
  };
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'roving-points', xValues: [0, 1, 2] };
  const { container } = render(<LineChart {...props} onInteractionChange={onChange} />);
  const tabStops = container.querySelectorAll('[data-line-chart-point-key][tabindex="0"]');
  const hiddenStops = container.querySelectorAll('[data-line-chart-point-key][tabindex="-1"]');
  expect(tabStops).toHaveLength(1);
  expect(hiddenStops).toHaveLength(4);
  const first = tabStops[0] as SVGGElement;
  act(() => first.focus());
  fireEvent.keyDown(first, { key: 'ArrowRight' });
  expect(document.activeElement?.getAttribute('data-line-chart-point-key')).toBe('1');
  expect(container.querySelectorAll('[data-line-chart-point-key][tabindex="0"]')).toHaveLength(1);
  expect(document.activeElement).toHaveAttribute('tabindex', '0');
});

it('supports slots keyboard mode with a single plot tab stop stepping across missing slots and Escape clearing', () => {
  const changes: LineChartInteractionChange[] = [];
  const props = continuousProps();
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 1, 2] };
  const { container } = render(<LineChart {...props} onInteractionChange={change => changes.push(change)} />);
  expect(container.querySelectorAll('[data-line-chart-point-key][tabindex]')).toHaveLength(0);
  expect(container.querySelectorAll('[role="option"]')).toHaveLength(0);
  const svg = container.querySelector('svg')!;
  act(() => svg.focus());
  fireEvent.keyDown(svg, { key: 'ArrowRight' });
  expect(changes[changes.length - 1]).toMatchObject({
    reason: 'focus',
    state: { activeX: 0, activePoint: { seriesKey: 'A', pointKey: '0' } },
  });
  fireEvent.keyDown(svg, { key: 'ArrowRight' });
  expect(changes[changes.length - 1].reason).toBe('focus');
  expect(changes[changes.length - 1].state.activeX).toBe(1);
  expect(changes[changes.length - 1].state.activePoint).toBeUndefined();
  expect(changes[changes.length - 1].inspection.anchor?.svg.x).toBeCloseTo(300);
  fireEvent.keyDown(svg, { key: 'End' });
  expect(changes[changes.length - 1].state.activeX).toBe(2);
  fireEvent.keyDown(svg, { key: 'Home' });
  expect(changes[changes.length - 1].state.activeX).toBe(0);
  fireEvent.keyDown(svg, { key: 'Escape' });
  expect(changes[changes.length - 1].reason).toBe('escape');
  expect(changes[changes.length - 1].state.activeX).toBeUndefined();
  expect(document.activeElement).toBe(svg);
});

it('renders interactive overlay handles with live coordinate helpers isolated from chart pointer and keyboard handlers', () => {
  const onLineClick = jest.fn();
  const onChange = jest.fn();
  const onHandleKey = jest.fn();
  const onHandleClick = jest.fn();
  let mappedSvg: { x: number; y: number } | undefined;
  const props = continuousProps();
  props.data.lineChartData![0].onLineClick = onLineClick;
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 1, 2] };
  render(
    <LineChart
      {...props}
      onInteractionChange={onChange}
      onRenderInteractiveOverlay={({ plot, clientToSvg, svgToClient }) => {
        const x = plot.projectX(1) ?? 0;
        return (
          <g
            role="slider"
            tabIndex={0}
            aria-label="End date for test annotation"
            aria-valuemin={0}
            aria-valuemax={2}
            aria-valuenow={1}
            onPointerMove={event => {
              mappedSvg = clientToSvg({ x: event.clientX, y: event.clientY });
            }}
            onClick={() => {
              const client = svgToClient({ x, y: plot.plotRect.y });
              onHandleClick(client);
            }}
            onKeyDown={event => {
              onHandleKey(event.key);
            }}
          >
            <rect x={x - 6} y={plot.plotRect.y} width={12} height={plot.plotRect.height} fill="transparent" />
          </g>
        );
      }}
    />,
  );
  const handle = screen.getByRole('slider', { name: 'End date for test annotation' });
  expect(handle.closest('[aria-hidden="true"]')).toBeNull();
  fireEvent(handle, new MouseEvent('pointermove', { bubbles: true, clientX: 300, clientY: 150 }));
  expect(mappedSvg).toEqual({ x: 300, y: 150 });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(handle);
  expect(onHandleClick).toHaveBeenCalledWith({ x: 300, y: 10 });
  expect(onLineClick).not.toHaveBeenCalled();
  act(() => handle.focus());
  fireEvent.keyDown(handle, { key: 'ArrowRight' });
  expect(onHandleKey).toHaveBeenCalledWith('ArrowRight');
  expect(onChange).not.toHaveBeenCalled();
});

it('prevents inspection callout buttons from stealing focus on slot navigation or controlled selection', () => {
  const props = continuousProps();
  props.hideTooltip = false;
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 1, 2] };
  const { container, rerender } = render(
    <div>
      <button type="button">Outside trigger</button>
      <LineChart {...props} onRenderCalloutPerStack={() => <button type="button">Callout action</button>} />
    </div>,
  );
  const svg = container.querySelector('svg')!;
  act(() => svg.focus());
  fireEvent.keyDown(svg, { key: 'Home' });
  expect(screen.getByRole('button', { name: 'Callout action' })).toBeInTheDocument();
  expect(document.activeElement).toBe(svg);

  const outside = screen.getByRole('button', { name: 'Outside trigger' });
  act(() => outside.focus());
  rerender(
    <div>
      <button type="button">Outside trigger</button>
      <LineChart
        {...props}
        interactionState={{ activeX: 0 }}
        onRenderCalloutPerStack={() => <button type="button">Callout action</button>}
      />
    </div>,
  );
  expect(screen.getByRole('button', { name: 'Callout action' })).toBeInTheDocument();
  expect(document.activeElement).toBe(outside);
});

it('skips mode="none" series for roving-points nomination and exposes a single tab stop without extra SVG stop', () => {
  const props = continuousProps();
  props.data = {
    lineChartData: [
      {
        legend: 'HiddenPoints',
        color: 'gray',
        lineOptions: { mode: 'none' },
        data: [{ x: 0, y: 1 }],
      },
      {
        legend: 'VisiblePoints',
        color: 'blue',
        data: [
          { x: 0, y: 2 },
          { x: 2, y: 4 },
        ],
      },
    ],
  };
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'roving-points' };
  const { container } = render(<LineChart {...props} />);
  const svg = container.querySelector('svg')!;
  expect(svg).toHaveAttribute('tabindex', '-1');
  const tabStops = container.querySelectorAll('[data-line-chart-point-key][tabindex="0"]');
  expect(tabStops).toHaveLength(1);
  expect(tabStops[0]).toHaveAttribute('data-line-chart-series-key', 'VisiblePoints');
});

it('announces measured and missing slots via polite live region in slots mode even with hideTooltip and keeps point click hits', () => {
  const onPointClick = jest.fn();
  const props = continuousProps();
  props.data.lineChartData![0].data[0].onDataPointClick = onPointClick;
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 1, 2] };
  const { container } = render(<LineChart {...props} hideTooltip />);
  const svg = container.querySelector('svg')!;
  act(() => svg.focus());
  fireEvent.keyDown(svg, { key: 'ArrowRight' });
  const status = screen.getByRole('status');
  expect(status.textContent).toContain('0');
  expect(status.textContent).toContain('A');
  fireEvent.keyDown(svg, { key: 'ArrowRight' });
  expect(status.textContent).toContain('1');
  expect(status.textContent).toContain('no data');
  const hitCircle = container.querySelector('[data-line-chart-point-key="0"] circle');
  expect(hitCircle).not.toBeNull();
  fireEvent.click(hitCircle!);
  expect(onPointClick).toHaveBeenCalledTimes(1);
});

it('allows overlay child useLayoutEffect to call svgToClient safely, isolates svgProps handlers, preserves inspection on point->overlay focus, and sanitizes dangerouslySetInnerHTML', () => {
  const onSvgClick = jest.fn();
  const onSvgKeyDown = jest.fn();
  const onSvgPointerMove = jest.fn();
  const onLineClick = jest.fn();
  const onChange = jest.fn();
  let mountClient: { x: number; y: number } | undefined;
  const OverlayProbe: React.FC<{
    svgToClient: (p: { x: number; y: number }) => { x: number; y: number } | undefined;
  }> = ({ svgToClient }) => {
    useIsomorphicLayoutEffect(() => {
      mountClient = svgToClient({ x: 10, y: 20 });
    }, [svgToClient]);
    return (
      <g role="slider" tabIndex={0} aria-label="Overlay slider" aria-valuenow={1}>
        <rect x={0} y={0} width={20} height={20} fill="transparent" />
      </g>
    );
  };
  const props = continuousProps();
  props.data.lineChartData![0].onLineClick = onLineClick;
  const unsafeSvgProps = {
    dangerouslySetInnerHTML: { __html: '<rect />' },
    onClick: onSvgClick,
    onKeyDown: onSvgKeyDown,
    onPointerMove: onSvgPointerMove,
  } as unknown as LineChartProps['svgProps'];
  const { container } = render(
    <LineChart
      {...props}
      svgProps={unsafeSvgProps}
      onInteractionChange={onChange}
      onRenderInteractiveOverlay={({ svgToClient }) => <OverlayProbe svgToClient={svgToClient} />}
    />,
  );
  // Child useLayoutEffect runs before parent SVG ref attachment on initial mount: returns undefined without throwing.
  expect(mountClient).toBeUndefined();
  const firstPoint = container.querySelector('[data-line-chart-point-key="0"]') as SVGGElement;
  const slider = screen.getByRole('slider', { name: 'Overlay slider' });
  act(() => firstPoint.focus());
  onChange.mockClear();
  act(() => slider.focus());
  expect(onChange).not.toHaveBeenCalled();
  fireEvent(slider, new MouseEvent('pointermove', { bubbles: true, clientX: 50, clientY: 50 }));
  fireEvent.click(slider);
  fireEvent.keyDown(slider, { key: 'ArrowRight' });
  expect(onSvgPointerMove).not.toHaveBeenCalled();
  expect(onSvgClick).not.toHaveBeenCalled();
  expect(onSvgKeyDown).not.toHaveBeenCalled();
  expect(onLineClick).not.toHaveBeenCalled();
});

it('hit-tests line clicks at click coordinates rather than stale hover hits after moving over overlay', () => {
  const onLineClick = jest.fn();
  const changes: LineChartInteractionChange[] = [];
  let committedPlot: LineChartPlotContext | undefined;
  const props = continuousProps();
  props.data.lineChartData![0].onLineClick = onLineClick;
  const { container } = render(
    <LineChart
      {...props}
      interactionOptions={{ mode: 'nearest-series', hitRadius: 12 }}
      onInteractionChange={change => changes.push(change)}
      onRenderInteractiveOverlay={({ plot }) => {
        committedPlot = plot;
        return (
          <g role="button" tabIndex={0} aria-label="Overlay control">
            <rect x={0} y={0} width={10} height={10} fill="transparent" />
          </g>
        );
      }}
    />,
  );
  const svg = container.querySelector('svg')!;
  const p0 = committedPlot!.series[0].points[0].position;
  fireEvent(svg, new MouseEvent('pointermove', { bubbles: true, clientX: p0.x, clientY: p0.y }));
  expect(changes[changes.length - 1].inspection.hit?.withinRadius).toBe(true);
  // Move onto overlay, then click empty background far from the line.
  const overlay = screen.getByRole('button', { name: 'Overlay control' });
  fireEvent(overlay, new MouseEvent('pointermove', { bubbles: true, clientX: 5, clientY: 5 }));
  fireEvent(svg, new MouseEvent('click', { bubbles: true, clientX: p0.x, clientY: committedPlot!.plotRect.y + 5 }));
  expect(onLineClick).not.toHaveBeenCalled();
  // Clicking directly on the projected curve invokes onLineClick.
  fireEvent(svg, new MouseEvent('click', { bubbles: true, clientX: p0.x, clientY: p0.y }));
  expect(onLineClick).toHaveBeenCalledTimes(1);
});

it('applies render eligibility to slots mode, reverse handoff, callout policy, capture-phase overlay isolation, and formatted slot announcements', () => {
  const onChange = jest.fn();
  const onPointerDownCapture = jest.fn();
  const onPointerUp = jest.fn();
  const onKeyUp = jest.fn();
  const onClickCapture = jest.fn();
  const props = continuousProps();
  props.hideTooltip = false;
  props.data = {
    chartTitle: 'Eligibility chart',
    lineChartData: [
      {
        legend: 'HiddenMode',
        color: 'gray',
        lineOptions: { mode: 'none' },
        data: [
          { x: 0, y: 2 },
          { x: 2, y: 2 },
        ],
      },
      {
        legend: 'ClippedFirst',
        color: 'orange',
        data: [
          { x: 0, y: 10 },
          { x: 2, y: 10 },
        ],
      },
      {
        legend: 'Visible',
        color: 'blue',
        data: [
          { x: 0, y: 2, yAxisCalloutData: { Success: 1 } },
          { x: 2, y: 3 },
        ],
      },
    ],
  };
  props.interactionOptions = {
    mode: 'nearest-x',
    keyboardMode: 'slots',
    xValues: [0, 1, 2],
    slotInstructions: 'Custom slot help',
  };
  const { container, rerender } = render(
    <div>
      <button type="button">Outside</button>
      <LineChart
        {...props}
        svgProps={{ onPointerDownCapture, onPointerUp, onKeyUp, onClickCapture }}
        onInteractionChange={onChange}
        onRenderCalloutPerStack={() => <button type="button">Callout btn</button>}
        calloutPropsPerDataPoint={() => ({ disableAutoFocus: false })}
        onRenderInteractiveOverlay={() => (
          <g role="slider" tabIndex={0} aria-label="Capture probe" aria-valuenow={1}>
            <rect x={0} y={0} width={12} height={12} fill="transparent" />
          </g>
        )}
      />
    </div>,
  );
  const svg = container.querySelector('svg')!;
  // Instructions are associated via aria-describedby before navigation begins.
  expect(svg.getAttribute('aria-describedby')).toBeTruthy();
  expect(document.getElementById(svg.getAttribute('aria-describedby')!)?.textContent).toBe('Custom slot help');

  act(() => svg.focus());
  fireEvent.keyDown(svg, { key: 'Home' });
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      state: expect.objectContaining({ activeX: 0, activePoint: { seriesKey: 'Visible', pointKey: '0' } }),
    }),
  );
  // Object yAxisCalloutData announces readable key/value pairs rather than [object Object].
  expect(screen.getByRole('status').textContent).toContain('Success: 1');
  expect(screen.getByRole('status').textContent).not.toContain('[object Object]');
  // Nested calloutPropsPerDataPoint disableAutoFocus:false cannot steal focus back from the plot SVG.
  expect(document.activeElement).toBe(svg);

  // Capture-phase and bubble-phase overlay events remain isolated from svgProps.
  const slider = screen.getByRole('slider', { name: 'Capture probe' });
  fireEvent(slider, new MouseEvent('pointerdown', { bubbles: true }));
  fireEvent(slider, new MouseEvent('pointerup', { bubbles: true }));
  fireEvent.keyUp(slider, { key: 'ArrowRight' });
  fireEvent.click(slider);
  expect(onPointerDownCapture).not.toHaveBeenCalled();
  expect(onPointerUp).not.toHaveBeenCalled();
  expect(onKeyUp).not.toHaveBeenCalled();
  expect(onClickCapture).not.toHaveBeenCalled();

  // Switch slots -> roving-points while SVG has focus: focus transfers to Visible:0 (skipping HiddenMode and ClippedFirst).
  act(() => svg.focus());
  rerender(
    <div>
      <button type="button">Outside</button>
      <LineChart
        {...props}
        interactionOptions={{ mode: 'nearest-x', keyboardMode: 'roving-points', xValues: [0, 1, 2] }}
        onInteractionChange={onChange}
      />
    </div>,
  );
  expect(document.activeElement?.getAttribute('data-line-chart-series-key')).toBe('Visible');
  expect(document.activeElement?.getAttribute('data-line-chart-point-key')).toBe('0');
});

it('never lets a declined controlled slot proposal resurface on pointer leave or mode switch', () => {
  const changes: LineChartInteractionChange[] = [];
  const props = continuousProps();
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 1, 2] };
  const { container, rerender } = render(
    <LineChart {...props} interactionState={{ activeX: 2 }} onInteractionChange={change => changes.push(change)} />,
  );
  const svg = container.querySelector('svg')!;
  act(() => svg.focus());
  // Propose Home (x=0), but parent declines and keeps activeX=2.
  fireEvent.keyDown(svg, { key: 'Home' });
  expect(changes[changes.length - 1].state.activeX).toBe(0);

  // Pointer leave must preserve committed activeX=2, never resurface declined x=0.
  changes.length = 0;
  fireEvent.pointerLeave(svg);
  for (const change of changes) {
    expect(change.state.activeX).not.toBe(0);
  }

  // Switching to roving-points must physically focus committed activeX=2, not declined x=0.
  changes.length = 0;
  rerender(
    <LineChart
      {...props}
      interactionOptions={{ mode: 'nearest-x', keyboardMode: 'roving-points', xValues: [0, 1, 2] }}
      interactionState={{ activeX: 2 }}
      onInteractionChange={change => changes.push(change)}
    />,
  );
  expect(document.activeElement?.getAttribute('data-line-chart-point-key')).toBe('2');
});

it('skips hidden mode="none" series during nearest-x pointer hover and guards overlay pointerOver/Out/Capture handlers', () => {
  const changes: LineChartInteractionChange[] = [];
  const onPointerOver = jest.fn();
  const onPointerOverCapture = jest.fn();
  const onPointerOut = jest.fn();
  const onPointerOutCapture = jest.fn();
  const onGotPointerCaptureCapture = jest.fn();
  const onLostPointerCaptureCapture = jest.fn();
  let committedPlot: LineChartPlotContext | undefined;
  const props = continuousProps();
  props.data = {
    chartTitle: 'Hidden pointer hover chart',
    lineChartData: [
      {
        legend: 'HiddenMode',
        color: 'gray',
        lineOptions: { mode: 'none' },
        data: [
          { x: 0, y: 1 },
          { x: 2, y: 1 },
        ],
      },
      {
        legend: 'Visible',
        color: 'blue',
        data: [
          { x: 0, y: 3 },
          { x: 2, y: 3 },
        ],
      },
    ],
  };
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 1, 2] };
  const { container } = render(
    <LineChart
      {...props}
      svgProps={{
        onPointerOver,
        onPointerOverCapture,
        onPointerOut,
        onPointerOutCapture,
        onGotPointerCaptureCapture,
        onLostPointerCaptureCapture,
      }}
      onInteractionChange={change => changes.push(change)}
      onRenderInteractiveOverlay={({ plot }) => {
        committedPlot = plot;
        return (
          <g role="slider" tabIndex={0} aria-label="Hover isolation probe" aria-valuenow={0}>
            <rect x={0} y={0} width={10} height={10} fill="transparent" />
          </g>
        );
      }}
    />,
  );
  const svg = container.querySelector('svg')!;
  const hiddenPos = committedPlot!.series[0].points[0].position;
  fireEvent(svg, new MouseEvent('pointermove', { bubbles: true, clientX: hiddenPos.x, clientY: hiddenPos.y }));
  expect(changes[changes.length - 1].state.activePoint).toEqual({ seriesKey: 'Visible', pointKey: '0' });

  const slider = screen.getByRole('slider', { name: 'Hover isolation probe' });
  fireEvent(slider, new MouseEvent('pointerover', { bubbles: true }));
  fireEvent(slider, new MouseEvent('pointerout', { bubbles: true }));
  fireEvent(slider, new Event('gotpointercapture', { bubbles: true }));
  fireEvent(slider, new Event('lostpointercapture', { bubbles: true }));
  expect(onPointerOver).not.toHaveBeenCalled();
  expect(onPointerOverCapture).not.toHaveBeenCalled();
  expect(onPointerOut).not.toHaveBeenCalled();
  expect(onPointerOutCapture).not.toHaveBeenCalled();
  expect(onGotPointerCaptureCapture).not.toHaveBeenCalled();
  expect(onLostPointerCaptureCapture).not.toHaveBeenCalled();
});

it('restores the accepted keyboard slot after an intervening pointer hover and leave in uncontrolled slots mode', () => {
  const changes: LineChartInteractionChange[] = [];
  let committedPlot: LineChartPlotContext | undefined;
  const props = continuousProps();
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 1, 2] };
  const { container } = render(
    <LineChart
      {...props}
      onInteractionChange={change => changes.push(change)}
      onRenderInteractiveOverlay={({ plot }) => {
        committedPlot = plot;
        return null;
      }}
    />,
  );
  const svg = container.querySelector('svg')!;
  act(() => svg.focus());
  fireEvent.keyDown(svg, { key: 'ArrowRight' }); // x=0
  fireEvent.keyDown(svg, { key: 'ArrowRight' }); // x=1 (missing)
  expect(changes[changes.length - 1].state.activeX).toBe(1);

  // Intervening pointer hover over x=2, then pointer leave without moving focus.
  const p2 = committedPlot!.series[0].points[1].position;
  fireEvent(svg, new MouseEvent('pointermove', { bubbles: true, clientX: p2.x, clientY: p2.y }));
  expect(changes[changes.length - 1].state.activeX).toBe(2);
  fireEvent.pointerLeave(svg);
  expect(changes[changes.length - 1].reason).toBe('leave');
  expect(changes[changes.length - 1].state.activeX).toBe(1);
});

it('invalidates saved keyboard slot when controlled state is externally cleared before hover and leave', () => {
  const changes: LineChartInteractionChange[] = [];
  let committedPlot: LineChartPlotContext | undefined;
  const props = continuousProps();
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 1, 2] };
  const { container, rerender } = render(
    <LineChart
      {...props}
      interactionState={{}}
      onInteractionChange={change => changes.push(change)}
      onRenderInteractiveOverlay={({ plot }) => {
        committedPlot = plot;
        return null;
      }}
    />,
  );
  const svg = container.querySelector('svg')!;
  act(() => svg.focus());
  // Keyboard selects x=0 and controlled parent accepts it.
  fireEvent.keyDown(svg, { key: 'Home' });
  expect(changes[changes.length - 1].state.activeX).toBe(0);
  rerender(
    <LineChart
      {...props}
      interactionState={{ activeX: 0, activePoint: { seriesKey: 'A', pointKey: '0' } }}
      onInteractionChange={change => changes.push(change)}
      onRenderInteractiveOverlay={({ plot }) => {
        committedPlot = plot;
        return null;
      }}
    />,
  );
  // Parent externally clears selection while SVG keeps focus.
  rerender(
    <LineChart
      {...props}
      interactionState={{}}
      onInteractionChange={change => changes.push(change)}
      onRenderInteractiveOverlay={({ plot }) => {
        committedPlot = plot;
        return null;
      }}
    />,
  );
  // Hover x=2, then leave the plot: leave must propose cleared state {}, never resurrect x=0.
  changes.length = 0;
  const p2 = committedPlot!.series[0].points[1].position;
  fireEvent(svg, new MouseEvent('pointermove', { bubbles: true, clientX: p2.x, clientY: p2.y }));
  fireEvent.pointerLeave(svg);
  expect(changes[changes.length - 1].reason).toBe('leave');
  expect(changes[changes.length - 1].state.activeX).toBeUndefined();
});

it('measures xAxisLabelRows using untransformed layout dimensions rather than transformed bounding rects', () => {
  let committedPlot: LineChartPlotContext | undefined;
  const scrollHeightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
  const offsetHeightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 20 });
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 20 });
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    width: 400,
    height: 40,
    top: 0,
    left: 0,
    right: 400,
    bottom: 40,
    toJSON: () => ({}),
  });
  try {
    const props = continuousProps();
    render(
      <LineChart
        {...props}
        xAxisLabelRows={[
          {
            key: 'summary',
            layout: 'measured',
            minHeight: 12,
            onRender: ({ plot }) => {
              committedPlot = plot;
              return <div>Row</div>;
            },
          },
        ]}
      />,
    );
    expect(committedPlot?.xAxisLabelRows[0]?.rect.height).toBe(20);
  } finally {
    if (scrollHeightDescriptor) {
      Object.defineProperty(HTMLElement.prototype, 'scrollHeight', scrollHeightDescriptor);
    } else {
      delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
    }
    if (offsetHeightDescriptor) {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', offsetHeightDescriptor);
    } else {
      delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
    }
  }
});

it('applies React-style px units to numeric CSS lengths in tickLabelStyle while keeping unitless properties unitless', () => {
  const props = continuousProps();
  props.xAxis = {
    axis: {
      tickLabelStyle: {
        fontSize: 20,
        fontWeight: 600,
        opacity: 0.75,
        letterSpacing: 1.5,
      },
    },
  };
  const { container } = render(<LineChart {...props} />);
  const tickText = container.querySelector<SVGTextElement>('.tick text');
  expect(tickText).not.toBeNull();
  expect(tickText!.style.fontSize).toBe('20px');
  expect(tickText!.style.fontWeight).toBe('600');
  expect(tickText!.style.opacity).toBe('0.75');
  expect(tickText!.style.letterSpacing).toBe('1.5px');
});

it('keeps color-fill bars, axes, and extension plot projections aligned on source domains when only a colorFillBar legend is selected in multi-select mode', () => {
  // Override the default 300px global getBoundingClientRect mock for the legend container so svg keeps drawable height.
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const isLegend = this.className?.toString().includes('legendContainer');
    const height = isLegend ? 24 : 300;
    return { x: 0, y: 0, width: 600, height, top: 0, left: 0, right: 600, bottom: height, toJSON: () => ({}) };
  });
  const props = continuousProps();
  props.hideLegend = false;
  props.xAxis = undefined;
  props.yAxis = undefined;
  props.data = {
    chartTitle: 'Source-domain fill bars',
    lineChartData: [
      {
        legend: 'A',
        color: 'blue',
        data: [
          { x: 10, y: 20 },
          { x: 20, y: 40 },
        ],
      },
    ],
  };
  let latestPlot: LineChartPlotContext | undefined;
  const { container } = render(
    <LineChart
      {...props}
      colorFillBars={[
        {
          legend: 'Alert Window',
          color: 'red',
          data: [{ startX: 12, endX: 14 }],
        },
      ]}
      legendProps={{ canSelectMultipleLegends: true, allowFocusOnLegends: true }}
      onRenderPlotLayers={plot => {
        latestPlot = plot;
        return {};
      }}
    />,
  );
  const barOption = screen.getByRole('option', { name: 'Alert Window' });
  fireEvent.click(barOption);
  // Line strokes are hidden when only the fill-bar legend is selected, while the fill bar, axes, and plot projection stay aligned on [10, 20].
  expect(container.querySelectorAll('[data-line-chart-series-paint="true"] path')).toHaveLength(0);
  const fillRects = Array.from(container.querySelectorAll('svg rect')).filter(
    rect => rect.getAttribute('fill') === 'red' && Number(rect.getAttribute('height')) > 0,
  );
  expect(fillRects).toHaveLength(1);
  expect(latestPlot?.xScale.kind).toBe('number');
  if (latestPlot?.xScale.kind === 'number') {
    expect(latestPlot.xScale.domain[0]).toBeLessThanOrEqual(10);
    expect(latestPlot.xScale.domain[1]).toBeGreaterThanOrEqual(20);
  }
  expect(Number(fillRects[0].getAttribute('x'))).toBeCloseTo(latestPlot!.projectX(12)!, 4);
  expect(Number(fillRects[0].getAttribute('width'))).toBeCloseTo(
    latestPlot!.projectX(14)! - latestPlot!.projectX(12)!,
    4,
  );
});

it('renders a responsive chart with baselineFill without throwing before container measurement', () => {
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    toJSON: () => ({}),
  });
  const props = continuousProps();
  props.width = undefined;
  props.data = {
    lineChartData: [
      {
        ...props.data.lineChartData![0],
        baselineFill: { value: 0 },
      },
    ],
  };
  expect(() => render(<LineChart {...props} />)).not.toThrow();
});

it('renders data and mixed data-x Date annotations with connectors and actions on time scales', () => {
  const onAction = jest.fn();
  const t0 = new Date('2026-01-01T00:00:00Z');
  const t1 = new Date('2026-01-02T00:00:00Z');
  const t2 = new Date('2026-01-03T00:00:00Z');
  const props: LineChartProps = {
    data: {
      chartTitle: 'Date annotations',
      lineChartData: [
        {
          legend: 'A',
          color: 'red',
          data: [
            { x: t0, y: 10 },
            { x: t2, y: 30 },
          ],
        },
      ],
    },
    width: 600,
    height: 300,
    hideLegend: true,
    margins,
    yScales: [{ key: 'y', domain: [0, 40] }],
    annotations: [
      {
        id: 'date-data',
        text: 'Date data note',
        coordinates: { type: 'data', x: t1, y: 20 },
        connector: { strokeColor: 'blue' },
        action: { label: 'Inspect date data', onInvoke: onAction },
      },
      {
        id: 'date-mixed',
        text: 'Date mixed note',
        coordinates: {
          type: 'mixed',
          xCoordinateType: 'data',
          yCoordinateType: 'relative',
          x: t1,
          y: 0.25,
        },
      },
    ],
  };
  const { container } = render(<LineChart {...props} />);
  const actionButton = screen.getByRole('button', { name: 'Inspect date data' });
  expect(actionButton).toBeInTheDocument();
  expect(screen.getByRole('note', { name: 'Date mixed note' })).toBeInTheDocument();
  const annotationSvg = container.querySelector('[data-chart-annotation-svg="true"]');
  expect(annotationSvg?.querySelectorAll('line').length).toBeGreaterThan(0);
  fireEvent.click(actionButton);
  expect(onAction).toHaveBeenCalledTimes(1);
});

it('preserves translated and scaled svgProps viewBox and annotation viewport during toImage export', async () => {
  const props = continuousProps();
  props.svgProps = {
    viewBox: '1000 1000 300 300',
    preserveAspectRatio: 'xMaxYMid meet',
  };
  props.annotations = [
    {
      id: 'exported-note',
      text: 'Exported note',
      coordinates: { type: 'data', x: 1, y: 2 },
    },
  ];
  const chartRef = React.createRef<{ chartContainer: HTMLElement | null; toImage?: () => Promise<string> }>();
  const capturedSvgDataUrls: string[] = [];
  const originalImage = global.Image;
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
  class MockImage {
    public onload: (() => void) | null = null;
    public onerror: ((err: unknown) => void) | null = null;
    private _src = '';
    public get src(): string {
      return this._src;
    }
    public set src(value: string) {
      this._src = value;
      capturedSvgDataUrls.push(value);
      queueMicrotask(() => this.onload?.());
    }
  }
  HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue({
    fillStyle: '',
    font: '',
    fillRect: jest.fn(),
    drawImage: jest.fn(),
    measureText: jest.fn().mockReturnValue({ width: 20 }),
  });
  HTMLCanvasElement.prototype.toDataURL = jest.fn().mockReturnValue('data:image/png;base64,ok');
  global.Image = MockImage as unknown as typeof Image;
  try {
    render(<LineChart {...props} componentRef={chartRef} />);
    const png = await chartRef.current!.toImage!();
    expect(png).toBe('data:image/png;base64,ok');
    expect(capturedSvgDataUrls).toHaveLength(1);
    const encoded = capturedSvgDataUrls[0].replace(/^data:image\/svg\+xml;base64,/, '');
    const decodedSvg = Buffer.from(encoded, 'base64').toString('utf8');
    const parsed = new DOMParser().parseFromString(decodedSvg, 'image/svg+xml');
    const rootSvg = parsed.documentElement;
    expect(rootSvg.getAttribute('viewBox')).toBe('1000 1000 300 300');
    expect(rootSvg.getAttribute('preserveAspectRatio')).toBe('xMaxYMid meet');
    const annotationSvg = rootSvg.querySelector('[data-chart-annotation-svg="true"]');
    expect(annotationSvg).not.toBeNull();
    expect(annotationSvg!.getAttribute('x')).toBe('1000');
    expect(annotationSvg!.getAttribute('y')).toBe('1000');
    expect(annotationSvg!.getAttribute('width')).toBe('300');
    expect(annotationSvg!.getAttribute('height')).toBe('300');
    expect(annotationSvg!.getAttribute('style')).toContain('overflow: visible');

    // Legacy chart with mismatched plot and annotation overlay viewBoxes composes live CTMs without squeezing.
    capturedSvgDataUrls.length = 0;
    const legacyRef = React.createRef<{ chartContainer: HTMLElement | null; toImage?: () => Promise<string> }>();
    const originalCtm = Object.getOwnPropertyDescriptor(SVGSVGElement.prototype, 'getScreenCTM');
    Object.defineProperty(SVGSVGElement.prototype, 'getScreenCTM', {
      configurable: true,
      value: function (this: SVGSVGElement) {
        if (this.getAttribute('data-chart-annotation-svg') === 'true') {
          // 600x300 overlay with viewBox="0 0 600 300" -> identity CTM.
          return {
            a: 1,
            b: 0,
            c: 0,
            d: 1,
            e: 0,
            f: 0,
            inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
          };
        }
        // 600x300 plot with viewBox="100 100 300 300" xMidYMid meet -> scale=1, translate=(150-100, 0-100) = (50, -100).
        return {
          a: 1,
          b: 0,
          c: 0,
          d: 1,
          e: 50,
          f: -100,
          inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: -50, f: 100 }),
        };
      },
    });
    try {
      render(
        <LineChart
          data={{
            chartTitle: 'Legacy export',
            lineChartData: [
              {
                legend: 'A',
                color: 'red',
                data: [
                  { x: 0, y: 1 },
                  { x: 2, y: 3 },
                ],
              },
            ],
          }}
          width={600}
          height={300}
          hideLegend
          svgProps={{ viewBox: '100 100 300 300', preserveAspectRatio: 'xMidYMid meet' }}
          annotations={[
            {
              id: 'legacy-note',
              text: 'Legacy note',
              coordinates: { type: 'pixel', x: 40, y: 20 },
            },
          ]}
          componentRef={legacyRef}
        />,
      );
      await legacyRef.current!.toImage!();
      expect(capturedSvgDataUrls).toHaveLength(1);
      const legacyEncoded = capturedSvgDataUrls[0].replace(/^data:image\/svg\+xml;base64,/, '');
      const legacyParsed = new DOMParser().parseFromString(
        Buffer.from(legacyEncoded, 'base64').toString('utf8'),
        'image/svg+xml',
      );
      const legacyRoot = legacyParsed.documentElement;
      expect(legacyRoot.getAttribute('viewBox')).toBe('100 100 300 300');
      const wrapper = legacyRoot.querySelector('[data-chart-annotation-export-wrapper="true"]');
      expect(wrapper).not.toBeNull();
      expect(wrapper!.getAttribute('transform')).toBe('matrix(1 0 0 1 -50 100)');
      const legacyOverlay = wrapper!.querySelector('[data-chart-annotation-svg="true"]');
      expect(legacyOverlay).not.toBeNull();
      expect(legacyOverlay!.getAttribute('width')).toBe('600');
      expect(legacyOverlay!.getAttribute('height')).toBe('300');

      // Translated annotation overlay root clears its inline/computed transform on the exported clone so CTM composition does not double-apply it.
      capturedSvgDataUrls.length = 0;
      const translatedRef = React.createRef<{ chartContainer: HTMLElement | null; toImage?: () => Promise<string> }>();
      Object.defineProperty(SVGSVGElement.prototype, 'getScreenCTM', {
        configurable: true,
        value: function (this: SVGSVGElement) {
          if (this.getAttribute('data-chart-annotation-svg') === 'true') {
            return {
              a: 1,
              b: 0,
              c: 0,
              d: 1,
              e: 10,
              f: 0,
              inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: -10, f: 0 }),
            };
          }
          return {
            a: 1,
            b: 0,
            c: 0,
            d: 1,
            e: 0,
            f: 0,
            inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
          };
        },
      });
      const translatedView = render(
        <LineChart
          data={{
            chartTitle: 'Translated overlay export',
            lineChartData: [
              {
                legend: 'A',
                color: 'red',
                data: [
                  { x: 0, y: 1 },
                  { x: 2, y: 3 },
                ],
              },
            ],
          }}
          width={600}
          height={300}
          hideLegend
          getSeriesKey={series => series.legend}
          annotations={[
            {
              id: 'translated-note',
              text: 'Translated note',
              coordinates: { type: 'data', x: 1, y: 2 },
              connector: {},
            },
          ]}
          componentRef={translatedRef}
        />,
      );
      const liveAnnotationSvg = translatedView.container.querySelector<SVGSVGElement>(
        '[data-chart-annotation-svg="true"]',
      )!;
      liveAnnotationSvg.style.transform = 'translateX(10px)';
      liveAnnotationSvg.style.setProperty('translate', '10px 0px');
      const liveGroup = liveAnnotationSvg.querySelector('g')!;
      liveGroup.style.transform = 'translateY(4px)';
      await translatedRef.current!.toImage!();
      expect(capturedSvgDataUrls).toHaveLength(1);
      const translatedEncoded = capturedSvgDataUrls[0].replace(/^data:image\/svg\+xml;base64,/, '');
      const translatedParsed = new DOMParser().parseFromString(
        Buffer.from(translatedEncoded, 'base64').toString('utf8'),
        'image/svg+xml',
      );
      const translatedWrapper = translatedParsed.documentElement.querySelector(
        '[data-chart-annotation-export-wrapper="true"]',
      );
      expect(translatedWrapper).not.toBeNull();
      expect(translatedWrapper!.getAttribute('transform')).toBe('matrix(1 0 0 1 10 0)');
      const exportedOverlay = translatedWrapper!.querySelector<SVGElement>('[data-chart-annotation-svg="true"]')!;
      expect(exportedOverlay.style.transform).toBe('');
      expect(exportedOverlay.style.getPropertyValue('translate')).toBe('');
      expect(exportedOverlay.getAttribute('transform')).toBeNull();
      // Descendant transform inside the annotation overlay remains intact.
      expect(exportedOverlay.querySelector('g')!.style.transform).toBe('translateY(4px)');
      translatedView.unmount();

      // Non-CTM fallback preserves offset/sized annotation overlay bounds and defer/slice preserveAspectRatio.
      capturedSvgDataUrls.length = 0;
      const fallbackRef = React.createRef<{ chartContainer: HTMLElement | null; toImage?: () => Promise<string> }>();
      Object.defineProperty(SVGSVGElement.prototype, 'getScreenCTM', {
        configurable: true,
        value: () => null,
      });
      const rectSpy = jest
        .spyOn(Element.prototype, 'getBoundingClientRect')
        .mockImplementation(function (this: Element) {
          if (this.getAttribute('data-chart-annotation-svg') === 'true') {
            return {
              x: 20,
              y: 10,
              left: 20,
              top: 10,
              right: 520,
              bottom: 260,
              width: 500,
              height: 250,
              toJSON: () => ({}),
            };
          }
          return bounds;
        });
      try {
        render(
          <LineChart
            data={{
              chartTitle: 'Fallback export',
              lineChartData: [
                {
                  legend: 'A',
                  color: 'red',
                  data: [
                    { x: 0, y: 1 },
                    { x: 2, y: 3 },
                  ],
                },
              ],
            }}
            width={600}
            height={300}
            hideLegend
            svgProps={{ viewBox: '100 100 300 300', preserveAspectRatio: 'defer xMaxYMid slice' }}
            annotations={[
              {
                id: 'fallback-note',
                text: 'Fallback note',
                coordinates: { type: 'pixel', x: 40, y: 20 },
              },
            ]}
            componentRef={fallbackRef}
          />,
        );
        await fallbackRef.current!.toImage!();
        expect(capturedSvgDataUrls).toHaveLength(1);
        const fbEncoded = capturedSvgDataUrls[0].replace(/^data:image\/svg\+xml;base64,/, '');
        const fbParsed = new DOMParser().parseFromString(
          Buffer.from(fbEncoded, 'base64').toString('utf8'),
          'image/svg+xml',
        );
        const fbOverlay = fbParsed.documentElement.querySelector('[data-chart-annotation-svg="true"]');
        expect(fbOverlay).not.toBeNull();
        // 600x300 viewport with viewBox 100 100 300 300 slice -> invScale = min(0.5, 1) = 0.5 -> fullW=300, fullH=150,
        // originX = 100, originY = 175. Overlay rect (20,10,500,250) maps to (110, 180, 250, 125).
        expect(Number(fbOverlay!.getAttribute('x'))).toBeCloseTo(110, 4);
        expect(Number(fbOverlay!.getAttribute('y'))).toBeCloseTo(180, 4);
        expect(Number(fbOverlay!.getAttribute('width'))).toBeCloseTo(250, 4);
        expect(Number(fbOverlay!.getAttribute('height'))).toBeCloseTo(125, 4);
      } finally {
        rectSpy.mockRestore();
      }
    } finally {
      if (originalCtm) {
        Object.defineProperty(SVGSVGElement.prototype, 'getScreenCTM', originalCtm);
      }
    }
  } finally {
    global.Image = originalImage;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    HTMLCanvasElement.prototype.toDataURL = originalToDataURL;
  }
});

it('activates multiple actionable points per slot via Up/Down and Enter/Space without repeat firing in slots mode', () => {
  const onClickB = jest.fn();
  const onClickC = jest.fn();
  const props = continuousProps();
  props.data = {
    chartTitle: 'Multi-series slot actions',
    lineChartData: [
      {
        legend: 'A',
        color: 'gray',
        data: [
          { x: 0, y: 1 },
          { x: 2, y: 2 },
        ],
      },
      {
        legend: 'B',
        color: 'red',
        data: [
          { x: 0, y: 2, onDataPointClick: onClickB },
          { x: 2, y: 3 },
        ],
      },
      {
        legend: 'C',
        color: 'blue',
        data: [
          { x: 0, y: 3, onDataPointClick: onClickC },
          { x: 2, y: 1 },
        ],
      },
    ],
  };
  props.interactionOptions = { mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 1, 2] };
  const { container } = render(<LineChart {...props} hideTooltip />);
  const svg = container.querySelector('svg')!;
  expect(svg).toHaveAttribute('tabindex', '0');
  expect(container.querySelectorAll('[data-line-chart-point-key][tabindex]')).toHaveLength(0);

  act(() => svg.focus());
  fireEvent.keyDown(svg, { key: 'ArrowRight' });
  const status = screen.getByRole('status');
  expect(status.textContent).toContain('Press Enter or Space to activate B.');
  expect(status.textContent).toContain('Use Up and Down arrow keys to choose action.');

  const enterPrevented = !fireEvent.keyDown(svg, { key: 'Enter' });
  const spacePrevented = !fireEvent.keyDown(svg, { key: ' ' });
  const repeatedSpacePrevented = !fireEvent.keyDown(svg, { key: ' ', repeat: true });
  expect(enterPrevented).toBe(true);
  expect(spacePrevented).toBe(true);
  expect(repeatedSpacePrevented).toBe(true);
  expect(onClickB).toHaveBeenCalledTimes(2);
  expect(onClickC).toHaveBeenCalledTimes(0);

  // Switch to the second actionable series in the same slot with ArrowDown and activate via keyboard.
  fireEvent.keyDown(svg, { key: 'ArrowDown' });
  expect(status.textContent).toContain('Press Enter or Space to activate C.');
  expect(container.querySelector('[data-line-chart-selected-action="true"]')).not.toBeNull();
  fireEvent.keyDown(svg, { key: 'Enter' });
  expect(onClickC).toHaveBeenCalledTimes(1);

  // Pressing ArrowLeft at the first slot does not reset the selected actionable series C.
  fireEvent.keyDown(svg, { key: 'ArrowLeft' });
  expect(status.textContent).toContain('Press Enter or Space to activate C.');
  fireEvent.keyDown(svg, { key: ' ' });
  expect(onClickC).toHaveBeenCalledTimes(2);
  expect(onClickB).toHaveBeenCalledTimes(2);

  // Hovering another slot and leaving restores slot 0 with series C still selected.
  const hoverOther = new MouseEvent('pointermove', { bubbles: true, clientX: 550, clientY: 100 });
  act(() => {
    svg.dispatchEvent(hoverOther);
  });
  expect(status.textContent).toContain('2:');
  fireEvent.pointerLeave(svg);
  expect(status.textContent).toContain('Press Enter or Space to activate C.');
  fireEvent.keyDown(svg, { key: ' ' });
  expect(onClickC).toHaveBeenCalledTimes(3);
  expect(onClickB).toHaveBeenCalledTimes(2);

  // Switch back with ArrowUp.
  fireEvent.keyDown(svg, { key: 'ArrowUp' });
  expect(status.textContent).toContain('Press Enter or Space to activate B.');

  // Moving to a slot with no observation does not invoke any handler or prevent default.
  fireEvent.keyDown(svg, { key: 'ArrowRight' });
  const missingEnterPrevented = !fireEvent.keyDown(svg, { key: 'Enter' });
  expect(missingEnterPrevented).toBe(false);
  expect(onClickB).toHaveBeenCalledTimes(2);
  expect(onClickC).toHaveBeenCalledTimes(3);
});

it('syncs controlled same-slot action overrides across hover-leave and keeps custom formatSlotAnnouncement localized', () => {
  const onClickB = jest.fn();
  const onClickC = jest.fn();
  const baseProps = continuousProps();
  baseProps.data = {
    chartTitle: 'Controlled slot actions',
    lineChartData: [
      {
        legend: 'B',
        color: 'red',
        data: [
          { x: 0, y: 1, onDataPointClick: onClickB },
          { x: 2, y: 2 },
        ],
      },
      {
        legend: 'C',
        color: 'blue',
        data: [
          { x: 0, y: 2, onDataPointClick: onClickC },
          { x: 2, y: 3 },
        ],
      },
    ],
  };
  baseProps.getSeriesKey = s => s.legend;
  baseProps.getPointKey = p => String(p.x);
  baseProps.interactionOptions = {
    mode: 'nearest-x',
    keyboardMode: 'slots',
    xValues: [0, 2],
    formatSlotAnnouncement: () => 'Créneau zéro',
  };

  const Controlled: React.FC = () => {
    const [state, setState] = React.useState<{
      activeX?: number;
      activePoint?: { seriesKey: string; pointKey: string };
    }>({
      activeX: 0,
    });
    return (
      <>
        <button type="button" onClick={() => setState({ activeX: 0, activePoint: { seriesKey: 'B', pointKey: '0' } })}>
          Force B
        </button>
        <LineChart
          {...baseProps}
          hideTooltip
          interactionState={state}
          onInteractionChange={change => setState(change.state as typeof state)}
        />
      </>
    );
  };

  const { container } = render(<Controlled />);
  const svg = container.querySelector('svg')!;
  // Controlled { activeX: 0 } without activePoint still highlights B and keeps custom announcement free of English text.
  expect(screen.getByRole('status').textContent).toBe('Créneau zéro');
  expect(container.querySelector('[data-line-chart-selected-action="true"]')).not.toBeNull();

  // Select C via keyboard, then have parent override activePoint back to B on the same slot.
  act(() => svg.focus());
  fireEvent.keyDown(svg, { key: 'ArrowDown' });
  fireEvent.click(screen.getByRole('button', { name: 'Force B' }));
  act(() => svg.focus());

  // Hover another slot and leave: must restore B, not stale C.
  act(() => {
    svg.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 550, clientY: 100 }));
  });
  fireEvent.pointerLeave(svg);
  fireEvent.keyDown(svg, { key: 'Enter' });
  expect(onClickB).toHaveBeenCalledTimes(1);
  expect(onClickC).toHaveBeenCalledTimes(0);
});

it('exposes separate series onLineClick actions alongside point actions and for clipped lines across keyboard modes', () => {
  const onLineClick = jest.fn();
  const onPoint0Click = jest.fn();
  const onPoint1Click = jest.fn();
  const pointsProps = continuousProps();
  pointsProps.hideLegend = true;
  pointsProps.data = {
    chartTitle: 'Series and point callbacks',
    lineChartData: [
      {
        legend: 'Series A',
        color: 'red',
        onLineClick,
        data: [
          { x: 0, y: 1, onDataPointClick: onPoint0Click, callOutAccessibilityData: { ariaLabel: 'Series A point 0' } },
          { x: 2, y: 3, onDataPointClick: onPoint1Click, callOutAccessibilityData: { ariaLabel: 'Series A point 1' } },
        ],
      },
    ],
  };

  // 1. points mode: every point has onDataPointClick AND series has its own accessible series action.
  const { rerender, unmount, container } = render(<LineChart {...pointsProps} />);
  const pointOption = screen.getByRole('option', { name: 'Series A point 0' });
  const seriesButton = screen.getByRole('button', { name: 'Series A' });
  act(() => pointOption.focus());
  expect(!fireEvent.keyDown(pointOption, { key: 'Enter' })).toBe(true);
  expect(onPoint0Click).toHaveBeenCalledTimes(1);
  expect(onLineClick).toHaveBeenCalledTimes(0);

  act(() => seriesButton.focus());
  expect(!fireEvent.keyDown(seriesButton, { key: 'Enter' })).toBe(true);
  expect(!fireEvent.keyDown(seriesButton, { key: ' ' })).toBe(true);
  expect(!fireEvent.keyDown(seriesButton, { key: ' ', repeat: true })).toBe(true);
  expect(onLineClick).toHaveBeenCalledTimes(2);
  expect(onPoint0Click).toHaveBeenCalledTimes(1);

  // 2. roving-points mode: both roving point option and series button remain reachable and actionable.
  rerender(<LineChart {...pointsProps} interactionOptions={{ mode: 'nearest-x', keyboardMode: 'roving-points' }} />);
  const rovingSeriesButton = screen.getByRole('button', { name: 'Series A' });
  act(() => rovingSeriesButton.focus());
  fireEvent.keyDown(rovingSeriesButton, { key: 'Enter' });
  expect(onLineClick).toHaveBeenCalledTimes(3);
  const rovingPointOption = screen.getByRole('option', { name: 'Series A point 0' });
  act(() => rovingPointOption.focus());

  // 3. slots mode with both point callbacks and series onLineClick: ArrowDown switches from point action to series action.
  rerender(
    <LineChart
      {...pointsProps}
      hideTooltip
      interactionOptions={{ mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 2] }}
    />,
  );
  const svg = container.querySelector('svg')!;
  expect(document.activeElement).toBe(svg);
  expect(screen.getByRole('status').textContent).toContain('Press Enter or Space to activate Series A point.');
  expect(screen.getByRole('status').textContent).toContain('Use Up and Down arrow keys to choose action.');
  fireEvent.keyDown(svg, { key: 'Enter' });
  expect(onPoint0Click).toHaveBeenCalledTimes(2);
  expect(onLineClick).toHaveBeenCalledTimes(3);

  fireEvent.keyDown(svg, { key: 'ArrowDown' });
  expect(screen.getByRole('status').textContent).toContain('Press Enter or Space to activate Series A series.');
  fireEvent.keyDown(svg, { key: ' ' });
  expect(onLineClick).toHaveBeenCalledTimes(4);
  expect(onPoint0Click).toHaveBeenCalledTimes(2);

  // Switching from points mode series button focus into slots mode transfers focus cleanly to the SVG and preserves the series action.
  rerender(<LineChart {...pointsProps} />);
  const focusSeriesBtn = screen.getByRole('button', { name: 'Series A' });
  act(() => focusSeriesBtn.focus());
  rerender(
    <LineChart
      {...pointsProps}
      hideTooltip
      interactionOptions={{ mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 2] }}
    />,
  );
  expect(document.activeElement).toBe(container.querySelector('svg'));
  fireEvent.keyDown(container.querySelector('svg')!, { key: 'Enter' });
  expect(onLineClick).toHaveBeenCalledTimes(5);
  unmount();

  // Clicking a point circle without onDataPointClick still falls back to series onLineClick.
  const onFallbackLineClick = jest.fn();
  const fallbackProps = continuousProps();
  fallbackProps.data.lineChartData![0].onLineClick = onFallbackLineClick;
  const fallbackView = render(<LineChart {...fallbackProps} />);
  const pointCircle = fallbackView.container.querySelector('[data-line-chart-point-key="0"] circle')!;
  fireEvent.click(pointCircle);
  expect(onFallbackLineClick).toHaveBeenCalledTimes(1);
  fallbackView.unmount();

  // 4. Clipped line crossing exact domain [0, 1] with observations only at x=-1 and x=2 (zero in-plot points).
  const onClippedLineClick = jest.fn();
  const clippedBase: LineChartProps = {
    width: 600,
    height: 300,
    hideLegend: true,
    hideTooltip: true,
    xAxis: { domain: [0, 1] },
    data: {
      chartTitle: 'Clipped crossing line',
      lineChartData: [
        {
          legend: 'Clipped Series',
          color: 'green',
          onLineClick: onClippedLineClick,
          data: [
            { x: -1, y: 10 },
            { x: 2, y: 20 },
          ],
        },
      ],
    },
  };
  for (const mode of ['points', 'roving-points'] as const) {
    const view = render(<LineChart {...clippedBase} interactionOptions={{ mode: 'nearest-x', keyboardMode: mode }} />);
    expect(view.container.querySelectorAll('[role="option"]')).toHaveLength(0);
    const clippedSeriesBtn = screen.getByRole('button', { name: 'Clipped Series' });
    act(() => clippedSeriesBtn.focus());
    fireEvent.keyDown(clippedSeriesBtn, { key: 'Enter' });
    view.unmount();
  }
  expect(onClippedLineClick).toHaveBeenCalledTimes(2);

  const clippedSlots = render(
    <LineChart {...clippedBase} interactionOptions={{ mode: 'nearest-x', keyboardMode: 'slots' }} />,
  );
  const clippedSvg = clippedSlots.container.querySelector('svg')!;
  act(() => clippedSvg.focus());
  expect(screen.getByRole('status').textContent).toContain('Press Enter or Space to activate Clipped Series.');
  expect(!fireEvent.keyDown(clippedSvg, { key: 'Enter' })).toBe(true);
  expect(onClippedLineClick).toHaveBeenCalledTimes(3);
  clippedSlots.unmount();
});

it('honors reflowProps min-width across uneven ticks, custom viewBox/insets, and wrap transitions', () => {
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 120,
    bottom: 300,
    width: 120,
    height: 300,
    toJSON: () => ({}),
  });
  const categories = [
    'Category Alpha 01',
    'Category Beta 02',
    'Category Gamma 03',
    'Category Delta 04',
    'Category Epsilon 05',
  ];
  const { container, rerender, unmount } = render(
    <LineChart
      data={{
        chartTitle: 'Min-width reflow scene',
        lineChartData: [
          {
            legend: 'North',
            color: 'red',
            data: categories.map((x, index) => ({ x, y: (index + 1) * 10 })),
          },
        ],
      }}
      getSeriesKey={series => series.legend}
      xAxisCategoryOrder="data"
      reflowProps={{ mode: 'min-width' }}
      hideLegend
      margins={margins}
    />,
  );
  const svg = container.querySelector('svg')!;
  const unwrappedWidth = Number(svg.getAttribute('width'));
  expect(unwrappedWidth).toBeGreaterThan(120);
  const xTickTexts = Array.from(container.querySelectorAll<SVGTextElement>('.tick text')).filter(text =>
    categories.includes(text.textContent ?? ''),
  );
  expect(xTickTexts).toHaveLength(categories.length);
  for (const text of xTickTexts) {
    expect(text.style.visibility).toBe('visible');
  }

  // Enabling wrapXAxisLables shrinks the required width consistently without sticking to the previous unwrapped width.
  rerender(
    <LineChart
      data={{
        chartTitle: 'Min-width reflow scene',
        lineChartData: [
          {
            legend: 'North',
            color: 'red',
            data: categories.map((x, index) => ({ x, y: (index + 1) * 10 })),
          },
        ],
      }}
      getSeriesKey={series => series.legend}
      xAxisCategoryOrder="data"
      reflowProps={{ mode: 'min-width' }}
      wrapXAxisLables
      hideLegend
      margins={margins}
    />,
  );
  const wrappedWidth = Number(svg.getAttribute('width'));
  expect(wrappedWidth).toBeLessThan(unwrappedWidth);
  unmount();

  // Unevenly spaced numeric ticks [0, 1, 100] expand based on the tightest adjacent gap so [0, 1] do not collide.
  const { container: unevenContainer, unmount: unmountUneven } = render(
    <LineChart
      data={{
        chartTitle: 'Uneven numeric reflow',
        lineChartData: [
          {
            legend: 'North',
            color: 'red',
            data: [
              { x: 0, y: 10 },
              { x: 1, y: 20 },
              { x: 100, y: 30 },
            ],
          },
        ],
      }}
      getSeriesKey={series => series.legend}
      tickValues={[0, 1, 100]}
      xAxis={{ domain: [0, 100], inset: { start: 10, end: 10 } }}
      reflowProps={{ mode: 'min-width' }}
      hideLegend
      margins={margins}
    />,
  );
  expect(Number(unevenContainer.querySelector('svg')!.getAttribute('width'))).toBeGreaterThan(1200);
  unmountUneven();

  // Custom viewBox with insets wider than the narrow host does not throw during reflow probing.
  expect(() =>
    render(
      <LineChart
        data={{
          chartTitle: 'Custom viewBox reflow',
          lineChartData: [
            {
              legend: 'North',
              color: 'red',
              data: [
                { x: 0, y: 10 },
                { x: 10, y: 20 },
              ],
            },
          ],
        }}
        getSeriesKey={series => series.legend}
        xAxis={{ inset: { start: 55, end: 55 } }}
        svgProps={{ viewBox: '0 0 600 300' }}
        reflowProps={{ mode: 'min-width' }}
        hideLegend
        margins={margins}
      />,
    ),
  ).not.toThrow();

  // Single-tick chart with large insets widens enough to keep a positive scale range without throwing.
  const { container: singleTickContainer, unmount: unmountSingleTick } = render(
    <LineChart
      data={{
        chartTitle: 'Single-tick reflow',
        lineChartData: [{ legend: 'North', color: 'red', data: [{ x: 'Only', y: 10 }] }],
      }}
      getSeriesKey={series => series.legend}
      xAxis={{ inset: { start: 55, end: 55 } }}
      reflowProps={{ mode: 'min-width' }}
      hideLegend
      margins={margins}
    />,
  );
  expect(Number(singleTickContainer.querySelector('svg')!.getAttribute('width'))).toBeGreaterThanOrEqual(131);
  unmountSingleTick();

  // Oversized horizontal margins (100 + 80 > 120 host) widen using true uncapped margins so plotRect stays positive.
  let oversizedPlotWidth = 0;
  const { container: oversizedContainer, unmount: unmountOversized } = render(
    <LineChart
      data={{
        chartTitle: 'Oversized margin reflow',
        lineChartData: [{ legend: 'North', color: 'red', data: [{ x: 'Only', y: 10 }] }],
      }}
      getSeriesKey={series => series.legend}
      margins={{ left: 100, right: 80, top: 10, bottom: 10 }}
      xAxis={{ inset: { start: 10, end: 10 } }}
      reflowProps={{ mode: 'min-width' }}
      hideLegend
      onRenderPlotLayers={plot => {
        oversizedPlotWidth = plot.plotRect.width;
        return {};
      }}
    />,
  );
  expect(Number(oversizedContainer.querySelector('svg')!.getAttribute('width'))).toBeGreaterThanOrEqual(201);
  expect(oversizedPlotWidth).toBeGreaterThan(20);
  unmountOversized();

  // No-inset chart with hidden x-axis and 100px/80px margins in a 120px host still preserves a positive plot span.
  let noInsetPlotWidth = 0;
  const { container: noInsetContainer, unmount: unmountNoInset } = render(
    <LineChart
      data={{
        chartTitle: 'No-inset oversized margin reflow',
        lineChartData: [
          {
            legend: 'North',
            color: 'red',
            data: [
              { x: 0, y: 10 },
              { x: 10, y: 20 },
            ],
          },
        ],
      }}
      getSeriesKey={series => series.legend}
      margins={{ left: 100, right: 80, top: 10, bottom: 10 }}
      xAxis={{ axis: false }}
      reflowProps={{ mode: 'min-width' }}
      hideLegend
      onRenderPlotLayers={plot => {
        noInsetPlotWidth = plot.plotRect.width;
        return {};
      }}
    />,
  );
  expect(Number(noInsetContainer.querySelector('svg')!.getAttribute('width'))).toBeGreaterThan(180);
  expect(noInsetPlotWidth).toBeGreaterThan(0);
  unmountNoInset();

  // Annotations in min-width mode share an effective-width inner plotContainer with the wider plot SVG.
  const { container: annotatedReflowContainer, unmount: unmountAnnotatedReflow } = render(
    <LineChart
      data={{
        chartTitle: 'Annotated min-width reflow',
        lineChartData: [
          {
            legend: 'North',
            color: 'red',
            data: categories.map((x, index) => ({ x, y: (index + 1) * 10 })),
          },
        ],
      }}
      getSeriesKey={series => series.legend}
      xAxisCategoryOrder="data"
      reflowProps={{ mode: 'min-width' }}
      hideLegend
      margins={margins}
      annotations={[
        {
          id: 'peak-note',
          text: 'Peak',
          coordinates: { type: 'data', x: 'Category Epsilon 05', y: 50 },
          connector: {},
        },
      ]}
    />,
  );
  const reflowSvg = annotatedReflowContainer.querySelector('svg')!;
  const reflowSvgWidth = Number(reflowSvg.getAttribute('width'));
  expect(reflowSvgWidth).toBeGreaterThan(120);
  const annotationLayerRoot = annotatedReflowContainer.querySelector<HTMLElement>(
    '[data-chart-annotation-layer="true"]',
  )!;
  const plotContainer = annotationLayerRoot.parentElement as HTMLElement;
  expect(plotContainer.contains(reflowSvg)).toBe(true);
  expect(plotContainer.style.width).toBe(`${reflowSvgWidth}px`);
  const annotationOverlaySvg = annotationLayerRoot.querySelector<SVGSVGElement>('[data-chart-annotation-svg="true"]')!;
  expect(annotationOverlaySvg.getAttribute('viewBox')).toBe(reflowSvg.getAttribute('viewBox'));
  unmountAnnotatedReflow();

  // Already-fitting chart with insets and hidden-label chart do not expand unnecessarily past container width.
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(bounds);
  const { container: fittingContainer, unmount: unmountFitting } = render(
    <LineChart
      data={{
        chartTitle: 'Fitting reflow',
        lineChartData: [
          {
            legend: 'North',
            color: 'red',
            data: [
              { x: 0, y: 10 },
              { x: 100, y: 20 },
            ],
          },
        ],
      }}
      getSeriesKey={series => series.legend}
      tickValues={[0, 100]}
      xAxis={{ domain: [0, 100], inset: { start: 10, end: 10 } }}
      reflowProps={{ mode: 'min-width' }}
      hideLegend
      margins={margins}
    />,
  );
  expect(Number(fittingContainer.querySelector('svg')!.getAttribute('width'))).toBe(600);
  unmountFitting();
});

it('dims non-emphasized series for emphasizedSeriesKeys and gives controlled emphasis precedence over legend selection', () => {
  const { container } = render(
    <LineChart
      data={{
        chartTitle: 'Emphasized series scene',
        lineChartData: [
          {
            legend: 'North',
            color: 'red',
            data: [
              { x: 0, y: 10 },
              { x: 10, y: 20 },
            ],
            baselineFill: { value: 0 },
          },
          {
            legend: 'South',
            color: 'blue',
            data: [
              { x: 0, y: 15 },
              { x: 10, y: 25 },
            ],
            baselineFill: { value: 0 },
          },
        ],
      }}
      width={600}
      height={300}
      margins={margins}
      legendProps={{ selectedLegend: 'South' }}
      getSeriesKey={series => series.legend.toLowerCase()}
      interactionState={{ emphasizedSeriesKeys: ['north'] }}
    />,
  );
  const northStroke = container.querySelector('[data-line-chart-series="north"]')!;
  const southStroke = container.querySelector('[data-line-chart-series="south"]')!;
  expect(northStroke).toHaveAttribute('opacity', '1');
  expect(southStroke).toHaveAttribute('opacity', '0.1');
});

it('retains controlled selection during domain animation without letting pointer or keyboard select offscreen target slots', () => {
  const rafCallbacks: FrameRequestCallback[] = [];
  let now = 0;
  jest.spyOn(window.performance, 'now').mockImplementation(() => now);
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => {
    rafCallbacks.push(cb);
    return rafCallbacks.length;
  });
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);

  const onChange = jest.fn();
  const motion = {
    enter: { durationMs: 0, easing: 'linear' },
    update: { durationMs: 200, easing: 'linear' },
    exit: { durationMs: 0, easing: 'linear' },
  };
  const onOffscreenAction = jest.fn();
  const makeData = (endX: number): LineChartPoints[] => [
    {
      legend: 'Series A',
      color: 'red',
      data: [
        { x: 0, y: 10 },
        { x: endX, y: 30, onDataPointClick: onOffscreenAction },
      ],
    },
    {
      legend: 'Series B',
      color: 'blue',
      data: [
        { x: 0, y: 15 },
        { x: endX, y: 35, onDataPointClick: onOffscreenAction },
      ],
    },
  ];
  const { container, rerender } = render(
    <LineChart
      data={{ chartTitle: 'Animated domain', lineChartData: makeData(10) }}
      width={600}
      height={300}
      hideLegend
      margins={margins}
      getSeriesKey={series => series.legend.toLowerCase().replace('series ', '')}
      getPointKey={(_point, _series, index) => `p${index}`}
      xAxis={{ domain: [0, 10] }}
      interactionOptions={{ mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 10, 18] }}
      motion={motion}
      interactionState={{ activePoint: { seriesKey: 'a', pointKey: 'p1' }, activeX: 10 }}
      onInteractionChange={onChange}
    />,
  );
  onChange.mockClear();

  // Keyed update moves p1 from x=10 to x=20 while x domain animates from [0, 10] to [0, 20].
  rerender(
    <LineChart
      data={{ chartTitle: 'Animated domain', lineChartData: makeData(20) }}
      width={600}
      height={300}
      hideLegend
      margins={margins}
      getSeriesKey={series => series.legend.toLowerCase().replace('series ', '')}
      getPointKey={(_point, _series, index) => `p${index}`}
      xAxis={{ domain: [0, 20] }}
      interactionOptions={{ mode: 'nearest-x', keyboardMode: 'slots', xValues: [0, 10, 18, 20] }}
      motion={motion}
      interactionState={{ activePoint: { seriesKey: 'a', pointKey: 'p1' }, activeX: 20 }}
      onInteractionChange={onChange}
    />,
  );

  // Advance partway through the 200ms animation (displayed domain is [0, 15]; slots 18 and 20 are still offscreen).
  now = 100;
  act(() => {
    const pending = rafCallbacks.splice(0, rafCallbacks.length);
    pending.forEach(cb => cb(100));
  });

  const clearedCalls = onChange.mock.calls.filter(
    ([change]: [LineChartInteractionChange]) =>
      change.reason === 'data-change' && change.state.activePoint === undefined,
  );
  expect(clearedCalls).toHaveLength(0);

  // Pressing ArrowDown or Enter while retained activeX=20 is still offscreen does not switch series or fire callbacks.
  const svg = container.querySelector('svg')!;
  act(() => svg.focus());
  onChange.mockClear();
  fireEvent.keyDown(svg, { key: 'ArrowDown' });
  fireEvent.keyDown(svg, { key: 'Enter' });
  expect(onChange).not.toHaveBeenCalled();
  expect(onOffscreenAction).not.toHaveBeenCalled();

  // Pressing End or hovering near the right edge selects the last onscreen slot (10), never offscreen 18 or 20.
  fireEvent.keyDown(svg, { key: 'End' });
  expect(onChange.mock.calls[onChange.mock.calls.length - 1][0].state.activeX).toBe(10);

  onChange.mockClear();
  act(() => {
    svg.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 585, clientY: 150 }));
  });
  expect(onChange.mock.calls[onChange.mock.calls.length - 1][0].state.activeX).toBe(10);
});

it('uses targetDocument/popup window for motion RAF and reduced-motion reset and increments committed frameIds by 1', () => {
  const rafQueue: FrameRequestCallback[] = [];
  const popupRaf = jest.fn((cb: FrameRequestCallback) => {
    rafQueue.push(cb);
    return rafQueue.length;
  });
  const popupCancelRaf = jest.fn();
  const popupMatchMedia = jest.fn().mockReturnValue({
    matches: true,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  });
  const globalRafSpy = jest.spyOn(window, 'requestAnimationFrame');
  let popupNow = 0;
  const reducedMotionDoc = {
    defaultView: {
      matchMedia: popupMatchMedia,
      requestAnimationFrame: popupRaf,
      cancelAnimationFrame: popupCancelRaf,
      performance: { now: () => popupNow },
    },
  } as unknown as Document;
  const noMatchMediaDoc = {
    defaultView: {
      requestAnimationFrame: popupRaf,
      cancelAnimationFrame: popupCancelRaf,
      performance: { now: () => popupNow },
    },
  } as unknown as Document;

  const committedPlots: LineChartPlotContext[] = [];
  const props = continuousProps();
  props.motion = {
    enter: { durationMs: 100, easing: 'linear' },
    update: { durationMs: 100, easing: 'linear' },
    exit: { durationMs: 0, easing: 'linear' },
  };
  const { rerender, unmount } = render(
    <React.StrictMode>
      <FluentProvider value={{ dir: 'ltr', targetDocument: reducedMotionDoc }}>
        <LineChart
          {...props}
          onRenderPlotLayers={plot => ({
            aboveSeries: (
              <CommittedPlot
                plot={plot}
                onCommit={committed => {
                  committedPlots.push(committed);
                }}
              />
            ),
          })}
        />
      </FluentProvider>
    </React.StrictMode>,
  );
  expect(popupMatchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  expect(committedPlots[committedPlots.length - 1].reducedMotion).toBe(true);
  expect(globalRafSpy).not.toHaveBeenCalled();

  // Switching to a window without matchMedia and adding a series in the same render starts entrance motion immediately.
  const updatedProps = continuousProps();
  updatedProps.motion = props.motion;
  updatedProps.data = {
    ...updatedProps.data,
    lineChartData: [
      ...updatedProps.data.lineChartData!,
      {
        legend: 'B',
        color: 'blue',
        data: [
          { x: 0, y: 5 },
          { x: 2, y: 15 },
        ],
      },
    ],
  };
  rerender(
    <React.StrictMode>
      <FluentProvider value={{ dir: 'ltr', targetDocument: noMatchMediaDoc }}>
        <LineChart
          {...updatedProps}
          onRenderPlotLayers={plot => ({
            aboveSeries: (
              <CommittedPlot
                plot={plot}
                onCommit={committed => {
                  committedPlots.push(committed);
                }}
              />
            ),
          })}
        />
      </FluentProvider>
    </React.StrictMode>,
  );
  const switchedPlot = committedPlots[committedPlots.length - 1];
  expect(switchedPlot.reducedMotion).toBe(false);
  expect(switchedPlot.series.find(s => s.data.legend === 'B')?.phase).toBe('enter');
  expect(popupRaf).toHaveBeenCalled();
  expect(rafQueue.length).toBeGreaterThan(0);

  const beforeBatchId = switchedPlot.frameId;
  // Batch multiple RAF callbacks in a single commit: committed frameId advances by 1 per commit without skipping.
  popupNow = 50;
  act(() => {
    const cb = rafQueue[rafQueue.length - 1];
    cb(20);
    cb(40);
    cb(60);
  });
  const afterBatchId = committedPlots[committedPlots.length - 1].frameId;
  expect(afterBatchId).toBe(beforeBatchId + 1);
  unmount();
  expect(popupCancelRaf).toHaveBeenCalled();
});

it('measures responsive host and legend in untransformed layout units under CSS scale transforms', () => {
  const host = document.createElement('div');
  Object.defineProperty(host, 'clientWidth', { configurable: true, value: 600 });
  Object.defineProperty(host, 'clientHeight', { configurable: true, value: 300 });
  jest.spyOn(host, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 1200,
    bottom: 600,
    width: 1200,
    height: 600,
    toJSON: () => ({}),
  });
  const offsetHeightSpy = jest
    .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
    .mockImplementation(function (this: HTMLElement) {
      if (this === host) {
        return 300;
      }
      if (this.querySelector('[aria-label="Legends"]')) {
        return 46; // 30px content + 16px border box
      }
      return 0;
    });
  const clientHeightSpy = jest
    .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
    .mockImplementation(function (this: HTMLElement) {
      if (this === host) {
        return 300;
      }
      if (this.querySelector('[aria-label="Legends"]')) {
        return 30;
      }
      return 0;
    });
  const rectSpy = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.querySelector('[aria-label="Legends"]')) {
      return {
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 1200,
        bottom: 92,
        width: 1200,
        height: 92,
        toJSON: () => ({}),
      };
    }
    return {
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 1200,
      bottom: 600,
      width: 1200,
      height: 600,
      toJSON: () => ({}),
    };
  });
  try {
    const props = continuousProps();
    delete props.width;
    delete props.height;
    props.hideLegend = false;
    props.parentRef = host;
    const { container } = render(<LineChart {...props} />);
    const svg = container.querySelector('svg')!;
    expect(Number(svg.getAttribute('width'))).toBe(600);
    expect(Number(svg.getAttribute('height'))).toBe(254);
  } finally {
    offsetHeightSpy.mockRestore();
    clientHeightSpy.mockRestore();
    rectSpy.mockRestore();
  }
});

it('keeps SVG node count bounded for optimizeLargeData lines-only series while preserving keyboard navigation and custom markers', () => {
  const onLineClick = jest.fn();
  const onPointClick = jest.fn();
  const largePoints = Array.from({ length: 2000 }, (_, index) => ({
    x: index,
    y: (index % 50) + 1,
    onDataPointClick: index === 0 ? onPointClick : () => undefined,
  }));
  const { container, rerender, unmount } = render(
    <LineChart
      width={600}
      height={300}
      hideLegend
      hideTooltip
      optimizeLargeData
      interactionOptions={{ mode: 'nearest-x', keyboardMode: 'slots' }}
      data={{
        chartTitle: 'Bounded large data scene',
        lineChartData: [
          {
            legend: 'Large Series',
            color: 'blue',
            onLineClick,
            baselineFill: { value: 0 },
            data: largePoints,
          },
        ],
      }}
    />,
  );
  // None of the 2,000 points create per-point groups or hit circles in slots mode when inactive, even with callbacks.
  expect(container.querySelectorAll('[data-line-chart-point-key]')).toHaveLength(0);
  expect(container.querySelectorAll('svg *').length).toBeLessThan(150);

  const svg = container.querySelector('svg')!;
  act(() => svg.focus());
  fireEvent.keyDown(svg, { key: 'ArrowRight' });
  expect(screen.getByRole('status').textContent).toContain('0: Large Series 1');
  expect(container.querySelectorAll('[data-line-chart-point-key]')).toHaveLength(1);
  fireEvent.keyDown(svg, { key: 'Enter' });
  expect(onPointClick).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(svg, { key: 'ArrowDown' });
  fireEvent.keyDown(svg, { key: 'Enter' });
  expect(onLineClick).toHaveBeenCalledTimes(1);

  // In roving-points mode, every observation remains reachable via ArrowRight without skipping intermediate points.
  rerender(
    <LineChart
      width={600}
      height={300}
      hideLegend
      hideTooltip
      optimizeLargeData
      interactionOptions={{ mode: 'nearest-x', keyboardMode: 'roving-points' }}
      data={{
        chartTitle: 'Bounded large data scene',
        lineChartData: [
          {
            legend: 'Large Series',
            color: 'blue',
            onLineClick,
            baselineFill: { value: 0 },
            data: [
              { x: 0, y: 1 },
              { x: 1, y: 2 },
              { x: 2, y: 3 },
            ],
          },
        ],
      }}
    />,
  );
  const rovingStart = container.querySelector<SVGGElement>('[data-line-chart-point-key][tabindex="0"]')!;
  act(() => rovingStart.focus());
  fireEvent.keyDown(rovingStart, { key: 'ArrowRight' });
  expect(document.activeElement?.getAttribute('data-line-chart-point-key')).toBe('point-1');
  unmount();

  // Custom onRenderMarker continues to receive per-point invocations even when optimizeLargeData is set.
  const renderedPointKeys = new Set<string>();
  const customMarker = jest.fn(marker => {
    if (marker) {
      renderedPointKeys.add(marker.point.key);
    }
    return <circle r={2} />;
  });
  const customView = render(
    <LineChart
      width={600}
      height={300}
      hideLegend
      optimizeLargeData
      onRenderMarker={customMarker}
      data={{
        lineChartData: [
          {
            legend: 'Custom',
            color: 'purple',
            data: [
              { x: 0, y: 1 },
              { x: 1, y: 2 },
              { x: 2, y: 3 },
            ],
          },
        ],
      }}
    />,
  );
  expect(renderedPointKeys.size).toBe(3);
  expect(customView.container.querySelectorAll('[data-line-chart-point-key]')).toHaveLength(3);
  customView.unmount();
});

it('truncates y-axis labels before width measurement when showYAxisLablesTooltip is enabled and retains full tooltip text', () => {
  const originalGetBBox = (SVGElement.prototype as unknown as { getBBox?: () => DOMRect }).getBBox;
  Object.defineProperty(SVGElement.prototype, 'getBBox', {
    configurable: true,
    value: function (this: SVGElement) {
      if (this.tagName.toLowerCase() === 'g') {
        let maxWidth = 0;
        this.querySelectorAll('text').forEach(text => {
          const tspan = text.querySelector('tspan');
          const content = tspan ? tspan.textContent ?? '' : text.childNodes[0]?.textContent ?? '';
          maxWidth = Math.max(maxWidth, content.length * 8);
        });
        return { x: 0, y: 0, width: maxWidth, height: 20 };
      }
      const tspan = this.querySelector?.('tspan');
      const content = tspan ? tspan.textContent ?? '' : this.childNodes[0]?.textContent ?? '';
      return { x: 0, y: 0, width: content.length * 8, height: 12 };
    },
  });

  try {
    let untruncatedPlotWidth = 0;
    let truncatedPlotWidth = 0;
    const baseData = {
      lineChartData: [
        {
          legend: 'Revenue',
          color: 'teal',
          data: [
            { x: 0, y: 1000 },
            { x: 10, y: 2000 },
          ],
        },
      ],
    };
    const longFormatter = (value: number | string) => `VeryLongCurrencyLabel_${value}_USD`;

    const untruncated = render(
      <LineChart
        width={600}
        height={300}
        hideLegend
        margins={{ left: 20, right: 20, top: 20, bottom: 35 }}
        getSeriesKey={series => series.legend}
        yAxisTickValues={[1000, 2000]}
        yAxisTickFormat={longFormatter}
        data={baseData}
        onRenderPlotLayers={plot => {
          untruncatedPlotWidth = plot.plotRect.width;
          return {};
        }}
      />,
    );
    untruncated.unmount();

    const truncated = render(
      <LineChart
        width={600}
        height={300}
        hideLegend
        margins={{ left: 20, right: 20, top: 20, bottom: 35 }}
        getSeriesKey={series => series.legend}
        yAxisTickValues={[1000, 2000]}
        yAxisTickFormat={longFormatter}
        showYAxisLablesTooltip
        noOfCharsToTruncate={5}
        data={baseData}
        onRenderPlotLayers={plot => {
          truncatedPlotWidth = plot.plotRect.width;
          return {};
        }}
      />,
    );
    const yTickTspans = Array.from(truncated.container.querySelectorAll('.tick text tspan')).map(
      node => node.textContent,
    );
    expect(yTickTspans).toContain('VeryL...');
    const yTickTitles = Array.from(truncated.container.querySelectorAll('.tick text title')).map(
      node => node.textContent,
    );
    expect(yTickTitles).toContain('VeryLongCurrencyLabel_1000_USD');
    expect(truncatedPlotWidth).toBeGreaterThan(untruncatedPlotWidth);
    truncated.unmount();
  } finally {
    if (originalGetBBox) {
      Object.defineProperty(SVGElement.prototype, 'getBBox', { configurable: true, value: originalGetBBox });
    } else {
      Reflect.deleteProperty(SVGElement.prototype, 'getBBox');
    }
  }
});

it('clips point hit circles to plotClipPathId while keeping marker visuals on markerClipPathId and dims unselected colorFillBars on legend hover/select', () => {
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.querySelector('[aria-label="Legends"]')) {
      return {
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 600,
        bottom: 32,
        width: 600,
        height: 32,
        toJSON: () => ({}),
      };
    }
    return bounds;
  });
  const { container, rerender } = render(
    <LineChart
      width={600}
      height={300}
      margins={margins}
      markerClipPadding={8}
      getSeriesKey={series => series.legend}
      colorFillBars={[
        { legend: 'Band A', color: 'green', data: [{ startX: 0, endX: 5 }] },
        { legend: 'Band B', color: 'orange', applyPattern: true, data: [{ startX: 5, endX: 10 }] },
      ]}
      data={{
        chartTitle: 'Marker clip and fill bar emphasis',
        lineChartData: [
          {
            legend: 'Line 1',
            color: 'blue',
            lineOptions: { mode: 'lines+markers' },
            data: [
              { x: 0, y: 10 },
              { x: 10, y: 20 },
            ],
          },
        ],
      }}
    />,
  );

  // Verify the marker host uses marker-clip while the transparent r=8 hit circle uses plot-clip.
  const pointHost = container.querySelector<SVGGElement>('[data-line-chart-point-key]')!;
  const markerHostGroup = pointHost.parentElement!;
  expect(markerHostGroup.getAttribute('clip-path')).toContain('marker-clip');
  const hitCircle = Array.from(pointHost.querySelectorAll('circle')).find(
    circle => circle.getAttribute('fill') === 'transparent' && circle.getAttribute('r') === '8',
  )!;
  expect(hitCircle).toBeDefined();
  expect(hitCircle.getAttribute('clip-path')).toContain('plot-clip');
  expect(hitCircle.getAttribute('clip-path')).not.toContain('marker-clip');

  const getBandRects = () =>
    Array.from(container.querySelectorAll<SVGRectElement>('svg > g[clip-path] > rect')).filter(rect => {
      const op = rect.getAttribute('opacity');
      return op === '0.4' || op === '1' || op === '0.1';
    });

  // Initially both bands have their full base opacities (0.4 and 1).
  let bandRects = getBandRects();
  expect(bandRects).toHaveLength(2);
  expect(bandRects[0]).toHaveAttribute('opacity', '0.4');
  expect(bandRects[1]).toHaveAttribute('opacity', '1');

  // Hovering 'Band A' legend dims 'Band B' to 0.1 while keeping 'Band A' at 0.4.
  const bandAButton = screen.getByRole('option', { name: /Band A/i });
  fireEvent.mouseOver(bandAButton);
  bandRects = getBandRects();
  expect(bandRects[0]).toHaveAttribute('opacity', '0.4');
  expect(bandRects[1]).toHaveAttribute('opacity', '0.1');
  fireEvent.mouseOut(bandAButton);

  // Selecting 'Band B' in single-select mode dims 'Band A' to 0.1 while keeping 'Band B' at 1.
  rerender(
    <LineChart
      width={600}
      height={300}
      margins={margins}
      markerClipPadding={8}
      getSeriesKey={series => series.legend}
      legendProps={{ selectedLegend: 'Band B' }}
      colorFillBars={[
        { legend: 'Band A', color: 'green', data: [{ startX: 0, endX: 5 }] },
        { legend: 'Band B', color: 'orange', applyPattern: true, data: [{ startX: 5, endX: 10 }] },
      ]}
      data={{
        chartTitle: 'Marker clip and fill bar emphasis',
        lineChartData: [
          {
            legend: 'Line 1',
            color: 'blue',
            lineOptions: { mode: 'lines+markers' },
            data: [
              { x: 0, y: 10 },
              { x: 10, y: 20 },
            ],
          },
        ],
      }}
    />,
  );
  bandRects = getBandRects();
  expect(bandRects[0]).toHaveAttribute('opacity', '0.1');
  expect(bandRects[1]).toHaveAttribute('opacity', '1');
});

test('matches legacy lineBorderWidth calculation (strokeWidth + lineBorderWidth)', () => {
  const { container } = render(
    <LineChart
      width={600}
      height={300}
      margins={margins}
      hideLegend
      getSeriesKey={series => series.legend}
      data={{
        chartTitle: 'Border width parity',
        lineChartData: [
          {
            legend: 'North',
            color: 'blue',
            lineOptions: { strokeWidth: 4, lineBorderWidth: 4, lineBorderColor: '#ffffff' },
            data: [
              { x: 0, y: 10 },
              { x: 10, y: 20 },
            ],
          },
        ],
      }}
    />,
  );

  const seriesGroup = container.querySelector<SVGGElement>('[data-line-chart-series="North"]')!;
  const paths = Array.from(seriesGroup.querySelectorAll<SVGPathElement>('path'));
  const borderPath = paths.find(path => path.getAttribute('stroke') === '#ffffff');
  const strokePath = paths.find(path => path.getAttribute('stroke') === 'blue');
  expect(borderPath).toBeDefined();
  expect(strokePath).toBeDefined();
  expect(borderPath!.getAttribute('stroke-width')).toBe('8');
  expect(strokePath!.getAttribute('stroke-width')).toBe('4');
});

test('suppresses single-point callout in nearest-series mode when hovered series has no observation at the active slot', () => {
  let latestPlot: LineChartPlotContext | undefined;
  const onRenderCalloutPerDataPoint = jest.fn(() => <div data-testid="single-callout">Custom</div>);

  const { container } = render(
    <LineChart
      width={600}
      height={300}
      margins={margins}
      hideLegend
      isCalloutForStack={false}
      interactionOptions={{ mode: 'nearest-series', hitRadius: 24 }}
      getSeriesKey={series => series.legend}
      onRenderPlotLayers={plot => {
        latestPlot = plot;
        return {};
      }}
      onRenderCalloutPerDataPoint={onRenderCalloutPerDataPoint}
      data={{
        chartTitle: 'Mixed availability nearest-series',
        lineChartData: [
          {
            legend: 'North',
            color: 'blue',
            lineOptions: { connectGaps: true },
            data: [
              { x: 0, y: 90 },
              { x: 2, y: 90 },
            ],
          },
          {
            legend: 'South',
            color: 'green',
            data: [
              { x: 0, y: 10 },
              { x: 1, y: 10 },
              { x: 2, y: 10 },
            ],
          },
        ],
      }}
    />,
  );

  const svg = container.querySelector('svg')!;
  const xAtSlot1 = latestPlot!.projectX(1)!;
  const yNorth = latestPlot!.projectY('y', 90)!;
  const ySouth = latestPlot!.projectY('y', 10)!;

  // Hover North's connected curve at x=1 where only South has an observation: no South callout should appear.
  fireEvent(svg, new MouseEvent('pointermove', { bubbles: true, clientX: xAtSlot1, clientY: yNorth }));
  expect(container.querySelector('[data-line-chart-callout="true"]')).toBeNull();
  expect(onRenderCalloutPerDataPoint).not.toHaveBeenCalled();

  // Hover South at x=1 where South has an observation: South's callout should appear.
  fireEvent(svg, new MouseEvent('pointermove', { bubbles: true, clientX: xAtSlot1, clientY: ySouth }));
  expect(container.querySelector('[data-line-chart-callout="true"]')).not.toBeNull();
  expect(onRenderCalloutPerDataPoint).toHaveBeenCalledWith(
    expect.objectContaining({
      x: 1,
      values: [expect.objectContaining({ legend: 'South', y: 10 })],
    }),
  );
});

test('filters hideCallout points from callout payloads and suppresses popover when all active points hide callouts', () => {
  const onRenderCalloutPerStack = jest.fn(data => <div data-testid="stack-callout">{data?.values.length}</div>);

  const { container, rerender } = render(
    <LineChart
      width={600}
      height={300}
      margins={margins}
      hideLegend
      getSeriesKey={series => series.legend}
      interactionState={{ activeX: 1 }}
      onRenderCalloutPerStack={onRenderCalloutPerStack}
      data={{
        chartTitle: 'Hide callout filtering',
        lineChartData: [
          {
            legend: 'Primary',
            color: 'blue',
            data: [
              { x: 0, y: 10 },
              { x: 1, y: 20 },
            ],
          },
          {
            legend: 'Helper',
            color: 'gray',
            data: [
              { x: 0, y: 15, hideCallout: true },
              { x: 1, y: 25, hideCallout: true },
            ],
          },
        ],
      }}
    />,
  );

  // Geometry and keyboard markers for the helper series remain intact, while callout only receives Primary.
  expect(container.querySelector('[data-line-chart-series="Helper"]')).not.toBeNull();
  expect(container.querySelectorAll('[data-line-chart-point-key]')).toHaveLength(4);
  expect(container.querySelector('[data-line-chart-callout="true"]')).not.toBeNull();
  expect(onRenderCalloutPerStack).toHaveBeenLastCalledWith(
    expect.objectContaining({
      x: 1,
      values: [expect.objectContaining({ legend: 'Primary', y: 20 })],
    }),
  );

  // When every active point has hideCallout: true, suppress the popover entirely.
  onRenderCalloutPerStack.mockClear();
  rerender(
    <LineChart
      width={600}
      height={300}
      margins={margins}
      hideLegend
      getSeriesKey={series => series.legend}
      interactionState={{ activeX: 1 }}
      onRenderCalloutPerStack={onRenderCalloutPerStack}
      data={{
        chartTitle: 'Hide callout filtering',
        lineChartData: [
          {
            legend: 'Helper',
            color: 'gray',
            data: [
              { x: 0, y: 15, hideCallout: true },
              { x: 1, y: 25, hideCallout: true },
            ],
          },
        ],
      }}
    />,
  );

  expect(container.querySelector('[data-line-chart-callout="true"]')).toBeNull();
  expect(onRenderCalloutPerStack).not.toHaveBeenCalled();
});

test('preserves axis descriptions and keyed-scale titles in the default accessible SVG label', () => {
  const { container } = render(
    <LineChart
      width={600}
      height={300}
      margins={margins}
      xAxisTitle="Hours"
      yAxisTitle="Temperature (°C)"
      getSeriesKey={series => series.legend}
      getSeriesYScaleKey={series => (series.legend === 'Humidity' ? 'humidity' : 'y')}
      yScales={[
        { key: 'y', axis: { title: 'Temperature (°C)' } },
        { key: 'humidity', axis: { side: 'right', title: 'Humidity (%)' } },
      ]}
      data={{
        chartTitle: 'Observations',
        lineChartData: [
          {
            legend: 'Temp',
            color: 'blue',
            data: [
              { x: 0, y: 20 },
              { x: 1, y: 22 },
            ],
          },
          {
            legend: 'Humidity',
            color: 'green',
            data: [
              { x: 0, y: 50 },
              { x: 1, y: 55 },
            ],
          },
        ],
      }}
    />,
  );

  const svg = container.querySelector('svg')!;
  const label = svg.getAttribute('aria-label')!;
  expect(label).toContain('Observations');
  expect(label).toContain('The X axis displays Hours.');
  expect(label).toContain('The Y axis displays Temperature (°C).');
  expect(label).toContain('The humidity Y axis displays Humidity (%).');
});

test('updates scene geometry when showRoundOffXTickValues is toggled', () => {
  let latestPlot: LineChartPlotContext | undefined;
  const baseProps: LineChartProps = {
    width: 600,
    height: 300,
    margins,
    getSeriesKey: series => series.legend,
    onRenderPlotLayers: plot => {
      latestPlot = plot;
      return {};
    },
    data: {
      chartTitle: 'ShowRoundOffXTickValues toggle',
      lineChartData: [
        {
          legend: 'Series',
          color: 'blue',
          data: [
            { x: 0.13, y: 10 },
            { x: 0.87, y: 20 },
          ],
        },
      ],
    },
  };

  const { rerender } = render(<LineChart {...({ ...baseProps, showRoundOffXTickValues: false } as LineChartProps)} />);
  expect(latestPlot!.xScale.domain).toEqual([0.13, 0.87]);

  rerender(<LineChart {...({ ...baseProps, showRoundOffXTickValues: true } as LineChartProps)} />);
  expect(latestPlot!.xScale.domain).toEqual([0.1, 0.9]);
});
