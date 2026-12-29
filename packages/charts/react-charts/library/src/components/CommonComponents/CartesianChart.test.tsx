import { fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { ChartTypes, createNumericYAxis, createStringYAxis, XAxisTypes } from '../../utilities/index';
import { CartesianChart } from './CartesianChart';
import { AreaChart } from '../AreaChart/index';
import { GroupedVerticalBarChart } from '../GroupedVerticalBarChart/index';
import { LineChart } from '../LineChart/index';
import { ScatterChart } from '../ScatterChart/index';

const series = (values: number[]) => [{ legend: 'A', data: values.map((y, i) => ({ x: i + 1, y })) }];

describe('CartesianChart y axis ticks', () => {
  const charts: [string, (values: number[]) => React.ReactElement][] = [
    ['LineChart', values => <LineChart data={{ lineChartData: series(values) }} />],
    ['AreaChart', values => <AreaChart data={{ lineChartData: series(values) }} />],
    ['ScatterChart', values => <ScatterChart data={{ scatterChartData: series(values) }} />],
    [
      'GroupedVerticalBarChart',
      values => (
        <GroupedVerticalBarChart
          data={values.map((data, i) => ({ name: `m${i}`, series: [{ key: 'a', legend: 'A', data }] }))}
        />
      ),
    ],
  ];
  // The y axis is the last axis in the chart
  const getYTicks = (container: HTMLElement) => {
    const axes = Array.from(container.querySelectorAll('.tick'), tick => tick.parentElement);
    return Array.from(axes[axes.length - 1]!.querySelectorAll('.tick text'), text => text.textContent);
  };

  it.each(charts)('shows whole number ticks in %s when all values are whole numbers', (name, renderChart) => {
    const { container } = render(renderChart([1, 3, 2]));

    // ScatterChart pads the range of the values by 10%, so its axis ends one step higher
    expect(getYTicks(container)).toEqual(name === 'ScatterChart' ? ['0', '1', '2', '3', '4'] : ['0', '1', '2', '3']);
  });

  it.each(charts)('keeps fraction ticks in %s when a value has a fraction', (_, renderChart) => {
    const { container } = render(renderChart([1, 2.5, 2]));

    expect(getYTicks(container).join(' ')).toContain('.');
  });

  it('keeps fraction ticks in GroupedVerticalBarChart when only a line has a fraction', () => {
    const { container } = render(
      <GroupedVerticalBarChart
        dataV2={[
          { type: 'bar', legend: 'A', data: [{ x: 'm0', y: 3 }] },
          { type: 'line', legend: 'L', data: [{ x: 'm0', y: 1.5 }] },
        ]}
      />,
    );

    expect(getYTicks(container).join(' ')).toContain('.');
  });
});

describe('CartesianChart events', () => {
  it('separates keyboard blur from mouse leave', () => {
    const onChartBlur = jest.fn();
    const onChartMouseLeave = jest.fn();
    const { container } = render(
      <CartesianChart
        points={[]}
        chartType={ChartTypes.LineChart}
        xAxisType={XAxisTypes.NumericAxis}
        width={300}
        height={200}
        legendBars={null}
        hideLegend
        hideTooltip
        tickParams={{}}
        getDomainNRangeValues={() => ({ dStartValue: 0, dEndValue: 1, rStartValue: 0, rEndValue: 100 })}
        getMinMaxOfYAxis={() => ({ startValue: 0, endValue: 1 })}
        createYAxis={createNumericYAxis}
        createStringYAxis={createStringYAxis}
        onChartBlur={onChartBlur}
        onChartMouseLeave={onChartMouseLeave}
      >
        {() => null}
      </CartesianChart>,
    );
    const chart = container.querySelector<HTMLDivElement>('[role="presentation"]');

    expect(chart).not.toBeNull();
    fireEvent.blur(chart!);
    expect(onChartBlur).toHaveBeenCalledTimes(1);
    expect(onChartMouseLeave).not.toHaveBeenCalled();

    fireEvent.mouseLeave(chart!);
    expect(onChartMouseLeave).toHaveBeenCalledTimes(1);
    expect(onChartBlur).toHaveBeenCalledTimes(1);
  });
});
