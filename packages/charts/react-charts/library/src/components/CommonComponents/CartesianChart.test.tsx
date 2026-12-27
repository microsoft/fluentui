import { fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { ChartTypes, createNumericYAxis, createStringYAxis, XAxisTypes } from '../../utilities/index';
import { CartesianChart } from './CartesianChart';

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

describe('CartesianChart with parentRef', () => {
  let parent: HTMLDivElement;
  let parentHeight: number;
  let legendMeasurements: number;
  let renders: number;

  beforeEach(() => {
    parent = document.createElement('div');
    document.body.appendChild(parent);
    parentHeight = 400;
    legendMeasurements = 0;
    renders = 0;
    const getComputedStyle = window.getComputedStyle;
    const isLegend = (element: Element) => element.classList.contains('fui-cart__legendContainer');
    jest
      .spyOn(window, 'getComputedStyle')
      .mockImplementation(element =>
        isLegend(element)
          ? ({ marginTop: '8px', marginBottom: '0px' } as CSSStyleDeclaration)
          : getComputedStyle(element),
      );
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (isLegend(this)) {
        // A legend of several rows. It gets as high as one row late, so that a loop ends and fails the test.
        return { height: ++legendMeasurements > 50 ? 32 : 92, width: 500 } as DOMRect;
      }
      return (this === parent ? { height: parentHeight, width: 500 } : { height: 0, width: 0 }) as DOMRect;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    parent.remove();
  });

  const chart = (props?: { reflowProps: { mode: 'min-width' } }) => (
    <CartesianChart
      {...props}
      parentRef={parent}
      points={[]}
      chartType={ChartTypes.LineChart}
      xAxisType={XAxisTypes.NumericAxis}
      legendBars={<div>legend</div>}
      hideTooltip
      tickParams={{}}
      getDomainNRangeValues={() => ({ dStartValue: 0, dEndValue: 1, rStartValue: 0, rEndValue: 100 })}
      getMinMaxOfYAxis={() => ({ startValue: 0, endValue: 1 })}
      createYAxis={createNumericYAxis}
      createStringYAxis={createStringYAxis}
    >
      {() => {
        renders++;
        return null;
      }}
    </CartesianChart>
  );

  it('leaves the height of the legend free and stops rendering', () => {
    const { container } = render(chart());

    expect(container.querySelector('svg')!.getAttribute('height')).toBe('300');
    expect(renders).toBeLessThan(10);
  });

  it('renders with reflowProps', () => {
    const props = { reflowProps: { mode: 'min-width' as const } };
    const { container, rerender } = render(chart(props));

    rerender(chart(props));

    expect(container.querySelector('svg')!.getAttribute('height')).toBe('300');
  });

  it('follows the size of the parent when it renders again', () => {
    const { container, rerender } = render(chart());

    parentHeight = 600;
    rerender(chart());

    expect(container.querySelector('svg')!.getAttribute('height')).toBe('500');
  });
});
