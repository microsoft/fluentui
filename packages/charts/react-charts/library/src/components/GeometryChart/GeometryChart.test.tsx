import * as React from 'react';
// eslint-disable-next-line import/no-extraneous-dependencies -- Supplied by the monorepo for adjacent tests.
import { fireEvent, render, screen } from '@testing-library/react';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';
import {
  AreaChart,
  GeometryChart,
  HorizontalBarChartWithAxis,
  VegaDeclarativeChart,
  VerticalBarChart,
} from '../../index';
import type { GeometryChartSpec, VegaLiteSpec } from '../../index';

const range: GeometryChartSpec = {
  title: 'Native ranges',
  mark: { type: 'bar', cornerRadiusEnd: 4 },
  data: {
    values: [
      { category: 'A', low: 2, high: 8 },
      { category: 'B', low: 4, high: 10 },
    ],
  },
  encoding: {
    x: { field: 'low', type: 'quantitative' },
    x2: { field: 'high' },
    y: { field: 'category', type: 'nominal' },
  },
};
const rangedWithLegend: GeometryChartSpec = {
  title: 'Native ranges with legend',
  mark: { type: 'bar', cornerRadiusEnd: 4 },
  data: {
    values: [
      { category: 'A', low: 2, high: 8, team: 'North' },
      { category: 'B', low: 4, high: 10, team: 'South' },
    ],
  },
  encoding: {
    x: { field: 'low', type: 'quantitative' },
    x2: { field: 'high' },
    y: { field: 'category', type: 'nominal' },
    color: { field: 'team', type: 'nominal' },
  },
};
const area: GeometryChartSpec = {
  title: 'Native centered area',
  mark: 'area',
  data: {
    values: [
      { x: 0, amount: 2, series: 'A' },
      { x: 1, amount: 3, series: 'A' },
      { x: 0, amount: 1, series: 'B' },
      { x: 1, amount: 4, series: 'B' },
    ],
  },
  encoding: {
    x: { field: 'x', type: 'quantitative' },
    y: { field: 'amount', type: 'quantitative', stack: 'center' },
    color: { field: 'series', type: 'nominal' },
  },
};
const areaWithLegend: GeometryChartSpec = {
  title: 'Native centered area with legend',
  mark: 'area',
  data: {
    values: [
      { x: 0, amount: 2, series: 'North' },
      { x: 1, amount: 3, series: 'North' },
      { x: 0, amount: 1, series: 'South' },
      { x: 1, amount: 4, series: 'South' },
    ],
  },
  encoding: {
    x: { field: 'x', type: 'quantitative' },
    y: { field: 'amount', type: 'quantitative', stack: 'center' },
    color: { field: 'series', type: 'nominal' },
  },
};

it('renders and forwards refs for native range geometry through public Fluent chart APIs', () => {
  const ref = React.createRef<HTMLDivElement>();
  const { container } = render(<GeometryChart spec={range} ref={ref} width={320} height={200} />);
  expect(ref.current).toBe(container.firstElementChild);
  expect(screen.getByRole('group', { name: 'Native ranges' })).toBeTruthy();
  expect(container.querySelectorAll('[data-ranged-mark]')).toHaveLength(2);
  expect(container.querySelector('[data-ranged-mark]')).toHaveAttribute('aria-label', 'low: 2 to 8, category: A');
  expect(container.querySelector('[data-ranged-mark]')).toHaveAttribute('tabindex', '0');
  const native = Array.from(container.querySelectorAll('[data-ranged-mark]'), item => item.getAttribute('d'));
  for (const Component of [VerticalBarChart, HorizontalBarChartWithAxis]) {
    const chart = render(<Component geometry={range} width={320} height={200} />);
    expect(Array.from(chart.container.querySelectorAll('[data-ranged-mark]'), item => item.getAttribute('d'))).toEqual(
      native,
    );
    chart.unmount();
  }
});

it('preserves native row identity and explicitly projected tooltip/ARIA content', () => {
  const tooltip = jest.fn(row => <span>{String(row.category)}</span>);
  const label = jest.fn(row => `Native ${String(row.category)}`);
  const { container } = render(<GeometryChart spec={range} renderTooltip={tooltip} getAriaLabel={label} />);
  const mark = container.querySelector('[data-ranged-mark]')!;
  expect(mark).toHaveAttribute('aria-label', 'Native A');
  fireEvent.focus(mark);
  expect(tooltip).toHaveBeenCalledWith(range.data!.values![0]);
  expect(label).toHaveBeenCalledWith(range.data!.values![0]);
  expect(screen.getByRole('tooltip')).toHaveTextContent('A');
});

it('renders centered native area geometry and matches the Vega declarative path', () => {
  const native = render(<AreaChart geometry={area} width={320} height={200} />);
  const paths = Array.from(native.container.querySelectorAll('[data-centered-series]'), item => item.getAttribute('d'));
  const points = native.container.querySelectorAll('[data-centered-point]');
  expect(paths).toHaveLength(2);
  expect(points).toHaveLength(4);
  expect(points[0]).toHaveAttribute('aria-label', 'x: 0; amount: 2; series: A');
  fireEvent.focus(points[0]);
  expect(screen.getByRole('tooltip')).toHaveTextContent('amount2');
  native.unmount();
  const vega = render(
    <VegaDeclarativeChart
      chartSchema={{ vegaLiteSpec: { ...area, mark: 'area', width: 320, height: 200 } as VegaLiteSpec }}
      semanticMode="strict"
    />,
  );
  expect(Array.from(vega.container.querySelectorAll('[data-centered-series]'), item => item.getAttribute('d'))).toEqual(
    paths,
  );
});

it('honors hideLegend and hideTooltip for geometry-ranged families', () => {
  for (const Component of [VerticalBarChart, HorizontalBarChartWithAxis]) {
    const visible = render(<Component geometry={rangedWithLegend} width={320} height={200} />);
    expect(screen.getByText('North')).toBeTruthy();
    fireEvent.focus(visible.container.querySelector('[data-ranged-mark]')!);
    expect(screen.getByRole('tooltip')).toBeTruthy();
    visible.unmount();

    const hidden = render(
      <Component geometry={rangedWithLegend} width={320} height={200} hideLegend={true} hideTooltip={true} />,
    );
    expect(screen.queryByText('North')).toBeNull();
    fireEvent.focus(hidden.container.querySelector('[data-ranged-mark]')!);
    expect(screen.queryByRole('tooltip')).toBeNull();
    hidden.unmount();
  }
});

it('honors hideLegend and hideTooltip for area geometry mode', () => {
  const visible = render(<AreaChart geometry={areaWithLegend} width={320} height={200} />);
  expect(screen.getByText('North')).toBeTruthy();
  fireEvent.focus(visible.container.querySelector('[data-centered-point]')!);
  expect(screen.getByRole('tooltip')).toBeTruthy();
  visible.unmount();

  const hidden = render(
    <AreaChart geometry={areaWithLegend} width={320} height={200} hideLegend={true} hideTooltip={true} />,
  );
  expect(screen.queryByText('North')).toBeNull();
  fireEvent.focus(hidden.container.querySelector('[data-centered-point]')!);
  expect(screen.queryByRole('tooltip')).toBeNull();
});

it('renders with RTL direction and preserves text readability', () => {
  const { container } = render(
    <FluentProvider theme={webLightTheme} dir="rtl">
      <GeometryChart spec={range} width={320} height={200} />
    </FluentProvider>,
  );
  expect(container.querySelectorAll('[data-ranged-mark]')).toHaveLength(2);
  expect(container.querySelector('[data-ranged-mark]')).toHaveAttribute('aria-label', 'low: 2 to 8, category: A');
  expect(container.querySelector('[data-ranged-mark]')).toHaveAttribute('tabindex', '0');
  const textElements = container.querySelectorAll('text');
  expect(textElements).toHaveLength(10);
  expect(textElements[0]).toHaveTextContent('0');
  expect(textElements[7]).toHaveTextContent('A');
  expect(textElements[8]).toHaveTextContent('B');
  expect(textElements[9]).toHaveTextContent('category');
});

it('uses Fluent RTL direction for native ranged and centered geometry', () => {
  const { container } = render(
    <FluentProvider theme={webLightTheme} dir="rtl">
      <GeometryChart spec={range} width={320} height={200} />
      <AreaChart geometry={area} width={320} height={200} />
    </FluentProvider>,
  );
  const svgs = container.querySelectorAll('svg');
  expect(svgs[0].querySelector('[data-ranged-mark]')?.parentElement).toHaveAttribute(
    'transform',
    'translate(248,0) scale(-1,1)',
  );
  expect(svgs[0].querySelector('[id$="-y"] path')).toHaveAttribute('d', 'M248,0L248,128');
  expect(svgs[0].querySelector('[id$="-y"] text')).toHaveAttribute('text-anchor', 'start');
  expect(svgs[1].querySelector('[data-centered-point]')?.parentElement).toHaveAttribute(
    'transform',
    'translate(248,0) scale(-1,1)',
  );
  expect(svgs[1].querySelector('[id$="-x"] text')).toHaveAttribute('x', '248');
});
