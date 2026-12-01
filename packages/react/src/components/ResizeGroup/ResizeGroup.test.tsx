import * as React from 'react';
import { ResizeGroup } from './ResizeGroup';
import { getNextResizeGroupStateProvider, getMeasurementCache, MeasuredContext } from './ResizeGroup.base';
import { ResizeGroupDirection } from './ResizeGroup.types';
import { act, render } from '@testing-library/react';
import { isConformant } from '../../common/isConformant';
import { getBySelector } from '../../common/testUtilities';
import { useIsomorphicLayoutEffect } from '@fluentui/react-hooks';
import type { IResizeGroupState } from './ResizeGroup.base';
import type { IResizeGroup, IResizeGroupProps } from './ResizeGroup.types';

interface ITestScalingData {
  scalingIndex: number;
  cacheKey?: string;
}

function onReduceScalingData(data: ITestScalingData): ITestScalingData {
  return {
    scalingIndex: data.scalingIndex - 1,
  };
}

function onGrowScalingData(data: ITestScalingData): ITestScalingData {
  return {
    scalingIndex: data.scalingIndex + 1,
  };
}

function getRequiredResizeGroupProps() {
  return {
    data: {},
    onReduceData: jest.fn(),
    onRenderData: jest.fn(),
  };
}

describe('ResizeGroup', () => {
  it('renders the ResizeGroup correctly', () => {
    const initialData = { content: 5 };
    const renderedDataId = 'onRenderDataId';
    const onRenderData = (data: any) => <div id={renderedDataId}> Rendered data: {data.content}</div>;
    expect(
      render(
        <ResizeGroup
          data={initialData}
          onReduceData={onReduceScalingData}
          onRenderData={onRenderData}
          className={'TestClassName'}
        />,
      ).container.firstChild,
    ).toMatchSnapshot();
  });

  isConformant({
    Component: ResizeGroup,
    displayName: 'ResizeGroup',
    requiredProps: {
      data: { content: 5 },
      onRenderData: () => <div />,
      onReduceData: onReduceScalingData,
    },
  });

  it('renders the result of onRenderData', () => {
    const initialData = { content: 5 };
    const renderedDataId = 'onRenderDataId';
    const onRenderData = (data: any) => <div id={renderedDataId}> Rendered data: {data.content}</div>;

    const { container } = render(
      <ResizeGroup data={initialData} onReduceData={onReduceScalingData} onRenderData={onRenderData} />,
    );

    expect(getBySelector(container, '#' + renderedDataId)).toBeTruthy();
  });

  describe('getNextResizeGroupStateProvider', () => {
    it('does not provide a new state when there is no container width provided or data to measure', () => {
      const resizeGroupProps = getRequiredResizeGroupProps();
      const resizeGroupState: IResizeGroupState = {};
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub);

      expect(result).toEqual(undefined);
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('sets the renderedData when the contents fit', () => {
      const dataToMeasure = { foo: 'bar' };
      const resizeGroupProps = getRequiredResizeGroupProps();
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'shrink' };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 50);

      expect(result).toEqual({
        renderedData: dataToMeasure,
        measureContainer: false,
        dataToMeasure: undefined,
        resizeDirection: undefined,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
    });

    it('calls onReduceData and sets the next measuredData when contents do not fit', () => {
      const dataToMeasure = { index: 5 };
      const resizeGroupProps = getRequiredResizeGroupProps();
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'shrink' };
      resizeGroupProps.onReduceData.mockReturnValue({ index: 4 });
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 10);

      expect(result).toEqual({
        measureContainer: false,
        dataToMeasure: { index: 4 },
        resizeDirection: 'shrink',
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
    });

    it('does not call getMeasuredElementBounds when the data has already been cached', () => {
      const dataToMeasure = { index: 5, cacheKey: 'foo' };

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataToMeasure, 40);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const resizeGroupProps = getRequiredResizeGroupProps();
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'shrink' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 100);

      expect(result).toEqual({
        renderedData: dataToMeasure,
        measureContainer: false,
        dataToMeasure: undefined,
        resizeDirection: undefined,
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('calls onReduceData multiple times when everything is in the cache', () => {
      const dataArray = [{ cacheKey: '5' }, { cacheKey: '4' }, { cacheKey: '3' }];

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataArray[0], 50);
      measurementCache.addMeasurementToCache(dataArray[1], 40);
      measurementCache.addMeasurementToCache(dataArray[2], 5);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const resizeGroupProps = getRequiredResizeGroupProps();
      let callCount = 0;
      resizeGroupProps.onReduceData = jest.fn(() => {
        callCount++;
        return callCount === 1 ? dataArray[1] : dataArray[2];
      });

      const resizeGroupState: IResizeGroupState = { dataToMeasure: dataArray[0], resizeDirection: 'shrink' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 10);

      expect(result).toEqual({
        renderedData: dataArray[2],
        measureContainer: false,
        dataToMeasure: undefined,
        resizeDirection: undefined,
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('sets dataToMeasure when the current data is cached but the onReduceData result is not cached', () => {
      const dataArray = [{ cacheKey: '5' }, { cacheKey: '4' }];

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataArray[0], 50);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const resizeGroupProps = getRequiredResizeGroupProps();
      resizeGroupProps.onReduceData.mockReturnValueOnce(dataArray[1]);

      const resizeGroupState: IResizeGroupState = { dataToMeasure: dataArray[0], resizeDirection: 'shrink' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 10);

      expect(result).toEqual({
        dataToMeasure: dataArray[1],
        measureContainer: false,
        resizeDirection: 'shrink',
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('renders the last measured data if onReduceData returns undefined', () => {
      const dataToMeasure = { index: 5 };
      const resizeGroupProps = getRequiredResizeGroupProps();

      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'shrink' };
      resizeGroupProps.onReduceData.mockReturnValue(undefined);

      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;

      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 10);

      expect(result).toEqual({
        dataToMeasure: undefined,
        renderedData: dataToMeasure,
        measureContainer: false,
        resizeDirection: undefined,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
    });

    it('renders the last measured data in the cache if onReduceData returns undefined', () => {
      const dataArray = [{ cacheKey: '5' }, { cacheKey: '4' }];

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataArray[0], 50);
      measurementCache.addMeasurementToCache(dataArray[1], 40);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const resizeGroupProps = getRequiredResizeGroupProps();
      let callCount = 0;
      resizeGroupProps.onReduceData = jest.fn(() => {
        callCount++;
        return callCount === 1 ? dataArray[1] : undefined;
      });

      const resizeGroupState: IResizeGroupState = { dataToMeasure: dataArray[0], resizeDirection: 'shrink' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 10);

      expect(result).toEqual({
        dataToMeasure: undefined,
        renderedData: dataArray[1],
        measureContainer: false,
        resizeDirection: undefined,
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('does not crash when the container size is set and there is no dataToMeasure', () => {
      const resizeGroupProps = getRequiredResizeGroupProps();
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, {}, getMeasuredElementWidthStub, 50);

      expect(result).toEqual({
        measureContainer: false,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('makes sure the contents still fit when the container width decreases', () => {
      const initialWidth = 50;
      const reducedWidth = 40;
      const renderedData = { foo: 'bar' };
      const resizeGroupProps = getRequiredResizeGroupProps();
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();

      // Set the initial window width
      getNextResizeGroupState(resizeGroupProps, {}, jest.fn(), initialWidth);

      // Pass in a state that reflects some rendered data
      const currentState = {
        renderedData,
      };

      const result = getNextResizeGroupState(resizeGroupProps, currentState, getMeasuredElementWidthStub, reducedWidth);

      // Important to note that we do not start scaling from the initial data,
      // we continue from the last rendered data.
      expect(result).toEqual({
        renderedData,
        dataToMeasure: renderedData,
        measureContainer: false,
        resizeDirection: 'shrink',
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('starts from the beginning when the container width increases and there is no onGrowData', () => {
      const initialWidth = 50;
      const increasedWidth = 60;
      const renderedData = { foo: 'bar' };
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), data: { foo: 'initialData' } };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();

      // Set the initial window width
      getNextResizeGroupState(resizeGroupProps, {}, jest.fn(), initialWidth);

      // Pass in a state that reflects some rendered data
      const currentState = {
        renderedData,
      };

      const result = getNextResizeGroupState(
        resizeGroupProps,
        currentState,
        getMeasuredElementWidthStub,
        increasedWidth,
      );

      expect(result).toEqual({
        renderedData,
        dataToMeasure: resizeGroupProps.data,
        resizeDirection: 'shrink',
        measureContainer: false,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('renders contents when the resizeDirection is grow, there is no onGrowData, and the contents fit', () => {
      const dataToMeasure = { foo: 'bar' };
      const resizeGroupProps = getRequiredResizeGroupProps();
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'grow' };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 50);

      expect(result).toEqual({
        renderedData: dataToMeasure,
        measureContainer: false,
        dataToMeasure: undefined,
        resizeDirection: undefined,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
    });

    // eslint-disable-next-line @fluentui/max-len
    it('sets resize direction to shrink when resizeDirection is grow, contents do not fit, and there is no onGrowData', () => {
      const dataToMeasure = { index: 8 };
      const resizeGroupProps = getRequiredResizeGroupProps();
      resizeGroupProps.onReduceData.mockReturnValue({ index: 7 });
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'grow' };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(100);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 72);

      expect(result).toEqual({
        measureContainer: false,
        dataToMeasure: { index: 7 },
        resizeDirection: 'shrink',
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
      expect(resizeGroupProps.onReduceData).toHaveBeenCalledTimes(1);
    });

    it('measures the next state when the resizeDirection is grow and the dataToMeasure fits', () => {
      const dataToMeasure = { index: 1 };
      const onGrowData = jest.fn();
      onGrowData.mockReturnValue({ index: 2 });
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), onGrowData };
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'grow' };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 50);

      expect(result).toEqual({
        measureContainer: false,
        dataToMeasure: { index: 2 },
        resizeDirection: 'grow',
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
      expect(onGrowData).toHaveBeenCalledTimes(1);
    });

    it('renders the last measured contents when onGrowData returns undefined', () => {
      const dataToMeasure = { index: 1 };
      const onGrowData = jest.fn();
      onGrowData.mockReturnValue(undefined);
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), onGrowData };
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'grow' };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();
      getMeasuredElementWidthStub.mockReturnValue(25);

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, getMeasuredElementWidthStub, 40);

      expect(result).toEqual({
        measureContainer: false,
        dataToMeasure: undefined,
        renderedData: dataToMeasure,
        resizeDirection: undefined,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
      expect(onGrowData).toHaveBeenCalledTimes(1);
      expect(resizeGroupProps.onReduceData).toHaveBeenCalledTimes(0);
    });

    it('calls onGrowData when the container width increases and onGrowData is provided', () => {
      const initialWidth = 50;
      const increasedWidth = 60;
      const renderedData = { index: 3 };
      const onGrowData = jest.fn();
      onGrowData.mockReturnValue({ index: 4 });
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), data: { foo: 'initialData' }, onGrowData };
      const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
      const getMeasuredElementWidthStub = jest.fn();

      // Set the initial window width
      getNextResizeGroupState(resizeGroupProps, {}, jest.fn(), initialWidth);

      // Pass in a state that reflects some rendered data
      const currentState = {
        renderedData,
      };

      const result = getNextResizeGroupState(
        resizeGroupProps,
        currentState,
        getMeasuredElementWidthStub,
        increasedWidth,
      );

      expect(result).toEqual({
        renderedData,
        dataToMeasure: { index: 4 },
        resizeDirection: 'grow',
        measureContainer: false,
      });
      expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(0);
      expect(onGrowData).toHaveBeenCalledTimes(1);
    });

    it('does not call getMeasuredElementBounds when data has already been cached in the grow resizeDirection', () => {
      const dataToMeasure = { index: 5, cacheKey: 'foo' };

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataToMeasure, 40);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const onGrowData = jest.fn();
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), onGrowData };
      const resizeGroupState: IResizeGroupState = { dataToMeasure, resizeDirection: 'grow' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 100);

      expect(result).toEqual({
        renderedData: dataToMeasure,
        measureContainer: false,
        dataToMeasure: undefined,
        resizeDirection: undefined,
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it('calls onGrowData multiple times when everything is in the cache in the grow resizeDirection', () => {
      const dataArray: ITestScalingData[] = [
        { scalingIndex: 0, cacheKey: '0' },
        { scalingIndex: 1, cacheKey: '1' },
        { scalingIndex: 2, cacheKey: '2' },
        { scalingIndex: 3, cacheKey: '3' },
      ];

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataArray[0], 50);
      measurementCache.addMeasurementToCache(dataArray[1], 70);
      measurementCache.addMeasurementToCache(dataArray[2], 80);
      measurementCache.addMeasurementToCache(dataArray[3], 150);
      const stateProvider = getNextResizeGroupStateProvider(measurementCache);

      const resizeGroupProps = {
        ...getRequiredResizeGroupProps(),
        onGrowData: (data: ITestScalingData) => dataArray[data.scalingIndex + 1],
        onReduceData: (data: ITestScalingData) => dataArray[data.scalingIndex - 1],
      };

      const resizeGroupState: IResizeGroupState = { dataToMeasure: dataArray[0], resizeDirection: 'grow' };
      const measuredElementWidthStub = jest.fn();

      const result = stateProvider.getNextState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 100);

      expect(result).toEqual({
        measureContainer: false,
        renderedData: dataArray[2],
        dataToMeasure: undefined,
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });

    it(`sets dataToMeasure when the current data is in the cache but the onGrowData result is not in the cache
      in the grow resizeDirection`, () => {
      const dataArray = [{ cacheKey: '5' }, { cacheKey: '6' }];

      const measurementCache = getMeasurementCache();
      measurementCache.addMeasurementToCache(dataArray[0], 40);
      const getNextResizeGroupState = getNextResizeGroupStateProvider(measurementCache).getNextState;

      const onGrowData = jest.fn();
      onGrowData.mockReturnValueOnce(dataArray[1]);
      const resizeGroupProps = { ...getRequiredResizeGroupProps(), onGrowData };

      const resizeGroupState: IResizeGroupState = { dataToMeasure: dataArray[0], resizeDirection: 'grow' };
      const measuredElementWidthStub = jest.fn();

      const result = getNextResizeGroupState(resizeGroupProps, resizeGroupState, measuredElementWidthStub, 100);

      expect(result).toEqual({
        dataToMeasure: dataArray[1],
        measureContainer: false,
        resizeDirection: 'grow',
      });
      expect(measuredElementWidthStub).toHaveBeenCalledTimes(0);
    });
  });

  it('does not clear out the rendered contents when setting a new dataToMeasure', () => {
    const initialWidth = 50;
    const renderedData = { index: 4 };
    const resizeGroupProps = getRequiredResizeGroupProps();
    const getNextResizeGroupState = getNextResizeGroupStateProvider().getNextState;
    const getMeasuredElementWidthStub = jest.fn();
    getMeasuredElementWidthStub.mockReturnValue(100);

    // Set the initial window width
    getNextResizeGroupState(resizeGroupProps, {}, jest.fn(), initialWidth);

    // Pass in a state that reflects some rendered data
    const currentState: IResizeGroupState = {
      renderedData,
      dataToMeasure: { index: 8 },
      resizeDirection: 'grow',
    };

    resizeGroupProps.onReduceData.mockReturnValue({ index: 7 });

    const result = getNextResizeGroupState(resizeGroupProps, currentState, getMeasuredElementWidthStub, initialWidth);

    // Important to note that we do not start scaling from the initial data,
    // we continue from the last rendered data.
    expect(result).toEqual({
      renderedData,
      dataToMeasure: { index: 7 },
      measureContainer: false,
      resizeDirection: 'shrink',
    });
    expect(getMeasuredElementWidthStub).toHaveBeenCalledTimes(1);
    expect(resizeGroupProps.onReduceData).toHaveBeenCalledTimes(1);
  });

  it('does not render to the hidden div when there is no dataToMeasure', () => {
    const resizeGroupStateProvider = getNextResizeGroupStateProvider();

    const result = resizeGroupStateProvider.shouldRenderDataForMeasurement(undefined);

    expect(result).toEqual(false);
  });

  it('does render to the hidden div when there is dataToMeasure', () => {
    const resizeGroupStateProvider = getNextResizeGroupStateProvider();

    const result = resizeGroupStateProvider.shouldRenderDataForMeasurement({ index: 18 });

    expect(result).toEqual(true);
  });

  it('does not render to the hidden div when there is dataToMeasure that is in the cache', () => {
    const data = { index: 8, cacheKey: 'myCoolCacheKey' };
    const measurementCache = getMeasurementCache();
    measurementCache.addMeasurementToCache(data, 12);
    const resizeGroupStateProvider = getNextResizeGroupStateProvider(measurementCache);

    const result = resizeGroupStateProvider.shouldRenderDataForMeasurement(data);

    expect(result).toEqual(false);
  });

  it('it tries to measure smaller data when contents do not fit on initial measure and onGrowData is provided', () => {
    const props = {
      data: { scalingIndex: 8 },
      onReduceData: onReduceScalingData,
      onGrowData: onGrowScalingData,
      onRenderData: jest.fn(),
    };

    const stateProvider = getNextResizeGroupStateProvider();

    const initialState = stateProvider.getInitialResizeGroupState(props.data);

    const getElementToMeasureWidth = () => 100;
    const containerWidth = 75;

    const nextState = stateProvider.getNextState(props, initialState, getElementToMeasureWidth, containerWidth);

    expect(nextState!.dataToMeasure.scalingIndex).toEqual(7);
  });
});

describe('ResizeGroup forceLayoutUpdate and remeasure', () => {
  interface IItemsData {
    count: number;
    cacheKey?: string;
  }

  const fullData: IItemsData = { count: 5, cacheKey: 'items5' };
  const onReduceItems = (data: IItemsData): IItemsData | undefined =>
    data.count > 1 ? { count: data.count - 1, cacheKey: data.cacheKey && `items${data.count - 1}` } : undefined;
  const onGrowItems = (data: IItemsData): IItemsData | undefined =>
    data.count < 5 ? { count: data.count + 1, cacheKey: `items${data.count + 1}` } : undefined;
  const onRenderItems = (data: IItemsData) => <div data-item-count={data.count} />;
  const growCases: Array<[string, IResizeGroupProps['onGrowData']]> = [
    ['without onGrowData', undefined],
    ['with onGrowData', onGrowItems],
  ];

  // jsdom has no layout, so each test sets the width of one item and of the container.
  let itemWidth: number;
  let containerWidth: number;
  // How many times the data was measured.
  let measurements: number;
  const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect;

  beforeEach(() => {
    jest.useFakeTimers();
    itemWidth = 100;
    containerWidth = 500;
    measurements = 0;
    Element.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
      let width = 0;
      if (this.classList.contains('resizeGroupRoot')) {
        width = containerWidth;
      } else if (this.style.visibility === 'hidden') {
        // The div that the ResizeGroup renders data into to measure it. The content can say how wide it is.
        // Without that, every item has the same width.
        const content = this.querySelector('[data-item-count]')!;
        const ownWidth = content.getAttribute('data-width');
        width = ownWidth === null ? Number(content.getAttribute('data-item-count')) * itemWidth : Number(ownWidth);
        measurements++;
      }
      return { width, height: 0, top: 0, right: width, bottom: 0, left: 0, x: 0, y: 0 } as DOMRect;
    };
  });

  afterEach(() => {
    Element.prototype.getBoundingClientRect = originalGetBoundingClientRect;
    jest.useRealTimers();
  });

  // The number of items in the div that the ResizeGroup measures data in, or null when it measures nothing.
  const getMeasuredCount = () => {
    const item = document.querySelector('[style*="visibility: hidden"] [data-item-count]');
    return item && Number(item.getAttribute('data-item-count'));
  };

  // A measurement pass ends in a render that schedules the next pass, so run the timers until none are left.
  const runAllTimers = () => {
    for (let pass = 0; pass < 20 && jest.getTimerCount() > 0; pass++) {
      act(() => {
        jest.runAllTimers();
      });
    }
    expect(jest.getTimerCount()).toBe(0);
    // No copy is left in a measuring div, and the content is not hidden.
    expect(getMeasuredCount()).toBeNull();
  };

  // Runs the frames of the fit of a forceLayoutUpdate call until it ends: nothing is measured any more, and the
  // frame of a pass that the fit has asked for has not run.
  const runFramesUntilFitEnds = () => {
    let hasMeasured = false;
    for (let frame = 0; frame < 20; frame++) {
      act(() => {
        jest.runOnlyPendingTimers();
      });
      if (getMeasuredCount() !== null) {
        hasMeasured = true;
      } else if (hasMeasured) {
        break;
      }
    }
    expect(hasMeasured).toBe(true);
    expect(getMeasuredCount()).toBeNull();
    expect(jest.getTimerCount()).toBeGreaterThan(0);
  };

  // Runs frames until the group has data with that many items in its measuring div. The next frame measures it.
  const runFramesUntilMeasuring = (count: number) => {
    for (let frame = 0; frame < 5 && getMeasuredCount() !== count; frame++) {
      act(() => {
        jest.runOnlyPendingTimers();
      });
    }
    expect(getMeasuredCount()).toBe(count);
  };

  const renderResizeGroup = (props: Partial<IResizeGroupProps> = {}, settle: boolean = true) => {
    const componentRef = React.createRef<IResizeGroup>();
    const group = (data: IItemsData = fullData, moreProps: Partial<IResizeGroupProps> = {}) => (
      <ResizeGroup
        className="resizeGroupRoot"
        componentRef={componentRef}
        data={data}
        onReduceData={onReduceItems}
        onRenderData={onRenderItems}
        {...props}
        {...moreProps}
      />
    );
    const { container, rerender } = render(group());
    if (settle) {
      runAllTimers();
    }

    const getRenderedCount = () =>
      Number(
        getBySelector(container, '[data-automation-id="visibleContent"] [data-item-count]')!.getAttribute(
          'data-item-count',
        ),
      );
    const forceLayoutUpdate = () => {
      act(() => {
        componentRef.current!.forceLayoutUpdate();
      });
      runAllTimers();
    };

    return {
      componentRef,
      getRenderedCount,
      forceLayoutUpdate,
      rerenderWithData: (data: IItemsData) => rerender(group(data)),
      rerenderWithProps: (moreProps: Partial<IResizeGroupProps>) => rerender(group(fullData, moreProps)),
    };
  };

  // Leaves the group in the middle of a measurement: three items are rendered, and two items are in the measuring
  // div, because the window has become narrower than it has been before.
  const renderWithMeasurementUnderWay = (props: Partial<IResizeGroupProps> = {}) => {
    containerWidth = 300;
    const result = renderResizeGroup(props);
    expect(result.getRenderedCount()).toBe(3);

    containerWidth = 200;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    // The resize handler is debounced, so run frames until the pass measures the two items.
    for (let frame = 0; frame < 5 && getMeasuredCount() === null; frame++) {
      act(() => {
        jest.runOnlyPendingTimers();
      });
    }
    expect(getMeasuredCount()).toBe(2);
    return result;
  };

  it.each(growCases)(
    'fits the data again when forceLayoutUpdate is called after the content has become larger (%s)',
    (_name, onGrowData) => {
      const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData });
      expect(getRenderedCount()).toBe(5);

      // Something other than the data makes every item wider, for example a style sheet.
      itemWidth = 150;
      forceLayoutUpdate();

      expect(getRenderedCount()).toBe(3);
    },
  );

  it.each(growCases)(
    'fits the data again when forceLayoutUpdate is called after the content has become smaller (%s)',
    (_name, onGrowData) => {
      containerWidth = 300;
      const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData });
      expect(getRenderedCount()).toBe(3);

      itemWidth = 50;
      forceLayoutUpdate();

      expect(getRenderedCount()).toBe(5);
    },
  );

  it.each(growCases)(
    'fits the data again in the direction of the latest render when a frame of an earlier render runs first (%s)',
    (_name, onGrowData) => {
      // Each item is 100px wide and 150px tall. The group is 300px wide in a row, and 300px tall in a column.
      let isVertical = false;
      Element.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
        let width = 0;
        let height = 0;
        if (this.classList.contains('resizeGroupRoot')) {
          width = isVertical ? 0 : 300;
          height = isVertical ? 300 : 0;
        } else if (this.style.visibility === 'hidden') {
          const count = Number(this.querySelector('[data-item-count]')!.getAttribute('data-item-count'));
          width = count * 100;
          height = count * 150;
        }
        return { width, height, top: 0, right: width, bottom: height, left: 0, x: 0, y: 0 } as DOMRect;
      };
      const { componentRef, getRenderedCount, rerenderWithProps } = renderResizeGroup({ onGrowData });
      expect(getRenderedCount()).toBe(3);

      // A render in a row asks for a frame. Before that frame runs, the group becomes a column, and the
      // application calls forceLayoutUpdate. In a column the group has no width.
      rerenderWithProps({});
      isVertical = true;
      rerenderWithProps({ direction: ResizeGroupDirection.vertical });
      act(() => {
        componentRef.current!.forceLayoutUpdate();
      });
      runAllTimers();

      expect(getRenderedCount()).toBe(2);
    },
  );

  it('fits the data when forceLayoutUpdate is called after a first layout that had no size', () => {
    // The same as a ResizeGroup inside an element with display: none.
    itemWidth = 0;
    containerWidth = 0;
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup();
    expect(getRenderedCount()).toBe(5);

    itemWidth = 100;
    containerWidth = 300;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(3);
  });

  it('keeps the cached measurements when forceLayoutUpdate is called while the group has no size', () => {
    containerWidth = 300;
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup();
    expect(getRenderedCount()).toBe(3);

    // The same as an ancestor that got display: none after the first layout. Nothing is measured.
    itemWidth = 0;
    containerWidth = 0;
    measurements = 0;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(3);
    expect(measurements).toBe(0);

    // Shown again in a wider window. The cached measurements are still the real ones, so the resize needs none.
    itemWidth = 100;
    containerWidth = 400;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    runAllTimers();
    expect(getRenderedCount()).toBe(4);
    expect(measurements).toBe(0);
  });

  it('measures the data again when forceLayoutUpdate is called after only the container has changed', () => {
    containerWidth = 300;
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup();
    expect(getRenderedCount()).toBe(3);
    expect(measurements).toBe(3);

    // The cached measurements are dropped, so the new fit measures the five items and then the four items.
    measurements = 0;
    containerWidth = 400;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(4);
    expect(measurements).toBe(2);
  });

  it('fits the data when forceLayoutUpdate is called in the frame that first shows the content', () => {
    const { componentRef, getRenderedCount } = renderResizeGroup({}, false);

    act(() => {
      // The first measurement finds that all items fit. The items get wider before that result is rendered,
      // and forceLayoutUpdate lands in the same render.
      jest.runOnlyPendingTimers();
      itemWidth = 150;
      componentRef.current!.forceLayoutUpdate();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(3);
  });

  it('fits the data again when forceLayoutUpdate is called together with a new data object', () => {
    const { componentRef, getRenderedCount, rerenderWithData } = renderResizeGroup();
    expect(getRenderedCount()).toBe(5);

    // A parent such as CommandBar passes a new data object with the same cacheKey on every render.
    itemWidth = 150;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
      rerenderWithData({ ...fullData });
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(3);
  });

  it('fits the data again from new data with another cacheKey that came just before the call', () => {
    containerWidth = 300;
    const onGrowData = jest.fn(onGrowItems);
    const { componentRef, getRenderedCount, rerenderWithData } = renderResizeGroup({ onGrowData });
    expect(getRenderedCount()).toBe(3);

    // New data with another cacheKey starts a pass, and the application calls forceLayoutUpdate before the first
    // frame of that pass.
    measurements = 0;
    rerenderWithData({ count: 5, cacheKey: 'otherItems5' });
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    runAllTimers();

    // The three items that are rendered belong to the data before it, so the new fit goes on from the new data:
    // five, four and three items.
    expect(getRenderedCount()).toBe(3);
    expect(onGrowData).not.toHaveBeenCalled();
    expect(measurements).toBe(3);
  });

  it('fits the data again from the step that a pass of new data with the same cacheKey is measuring', () => {
    const onGrowData = jest.fn(onGrowItems);
    const { componentRef, getRenderedCount, rerenderWithData } = renderResizeGroup({ onGrowData });
    expect(getRenderedCount()).toBe(5);

    // The container gets narrower, and a new data object with the same cacheKey starts a pass. Its first frame
    // finds the five items in the cache and puts the four items in the measuring div.
    containerWidth = 300;
    rerenderWithData({ ...fullData });
    runFramesUntilMeasuring(4);
    measurements = 0;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    runAllTimers();

    // The pass has taken a step, so the new fit goes on from the four items, as from any pass that is under way:
    // it grows them to the full data and reduces that to the three items that fit.
    expect(getRenderedCount()).toBe(3);
    expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([4]);
    expect(measurements).toBe(3);
  });

  it('fits the data again with the onGrowData of the latest render', () => {
    containerWidth = 300;
    const { getRenderedCount, forceLayoutUpdate, rerenderWithProps } = renderResizeGroup({
      onGrowData: onGrowItems,
    });
    expect(getRenderedCount()).toBe(3);

    // Two renders with the same data object, the second without onGrowData, and then the call. Only the frame of
    // the latest render handles the call. The items get narrower, so all five fit, and without onGrowData only a
    // new fit from the full data can show them.
    rerenderWithProps({});
    rerenderWithProps({ onGrowData: undefined });
    itemWidth = 50;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(5);
  });

  it('fits the data again with the onGrowData of the render that applies the new fit', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount, rerenderWithProps } = renderResizeGroup({ onGrowData: onGrowItems });
    expect(getRenderedCount()).toBe(3);

    // The frame that handles the call and a render without onGrowData, with the same data object, are rendered
    // together, so the new fit lands in a render without onGrowData.
    itemWidth = 50;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    act(() => {
      jest.runOnlyPendingTimers();
      rerenderWithProps({ onGrowData: undefined });
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(5);
  });

  it('fits the data again from the full data when the data has no cacheKey', () => {
    containerWidth = 300;
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ data: { count: 5 } });
    expect(getRenderedCount()).toBe(3);

    // Nothing is cached for this data. The items get narrower, and the new fit starts from the full data, so all
    // five items are shown again, which remeasure does not do for such data.
    measurements = 0;
    itemWidth = 60;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(5);
    expect(measurements).toBe(1);
  });

  it('does not measure cached data again when the window is resized', () => {
    containerWidth = 300;
    const { getRenderedCount } = renderResizeGroup();
    expect(getRenderedCount()).toBe(3);

    measurements = 0;
    containerWidth = 400;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(4);
    expect(measurements).toBe(0);
  });

  it('goes on from the rendered data when forceLayoutUpdate is called after only the container has changed', () => {
    containerWidth = 300;
    const onGrowData = jest.fn(onGrowItems);
    const onReduceData = jest.fn(onReduceItems);
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData, onReduceData });
    expect(getRenderedCount()).toBe(3);

    onGrowData.mockClear();
    onReduceData.mockClear();
    containerWidth = 400;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(4);
    // From the three rendered items, one onGrowData step at a time up to the full data, and one onReduceData step
    // back to the four items that fit.
    expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([3, 4]);
    expect(onReduceData.mock.calls.map(([data]) => data.count)).toEqual([5]);
  });

  it('goes through onGrowData from the rendered data when the content has become smaller', () => {
    containerWidth = 300;
    const onGrowData = jest.fn(onGrowItems);
    const onReduceData = jest.fn(onReduceItems);
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData, onReduceData });
    expect(getRenderedCount()).toBe(3);

    onGrowData.mockClear();
    onReduceData.mockClear();
    itemWidth = 50;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(5);
    // Every item that comes back is one onGrowData step, so that a caller such as CommandBar can update it.
    // The call with five items returns undefined.
    expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([3, 4, 5]);
    expect(onReduceData).not.toHaveBeenCalled();
  });

  it('shows the content when forceLayoutUpdate is called before the frame that ends the first measurement', () => {
    const { componentRef, getRenderedCount } = renderResizeGroup({}, false);

    act(() => {
      // The call lands first. The frame that is already pending then ends the first measurement from the state
      // before the call, in the same batch.
      componentRef.current!.forceLayoutUpdate();
      jest.runOnlyPendingTimers();
    });
    // This also checks that the content is not left hidden.
    runAllTimers();

    expect(getRenderedCount()).toBe(5);
  });

  it('fits the data again when forceLayoutUpdate lands before a frame that an earlier render asked for', () => {
    const { componentRef, getRenderedCount, rerenderWithData } = renderResizeGroup();
    expect(getRenderedCount()).toBe(5);

    // A parent renders the group again with the same data. The frame that this render asks for has not run yet,
    // and its state does not ask for the size of the container.
    rerenderWithData(fullData);
    itemWidth = 150;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
      jest.runOnlyPendingTimers();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(3);
  });

  it('measures in the right div when forceLayoutUpdate lands in the frame that ends the first measurement', () => {
    const { componentRef, getRenderedCount, rerenderWithData } = renderResizeGroup({}, false);

    // In the frame that ends the first measurement, which finds that all items fit, an application calls
    // forceLayoutUpdate after the items got wider. A parent has rendered the group again before that frame, so one more
    // frame of the group runs after the call. The result of the first measurement and the new fit land in the
    // same render, which measures the full data in the div of the first measurement.
    window.requestAnimationFrame(() => {
      itemWidth = 150;
      componentRef.current!.forceLayoutUpdate();
    });
    rerenderWithData(fullData);
    act(() => {
      jest.runOnlyPendingTimers();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(3);
  });

  it('fits the data again from the full data when forceLayoutUpdate is called while a measurement is under way', () => {
    const { componentRef, getRenderedCount } = renderWithMeasurementUnderWay();

    measurements = 0;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(2);
    // Without onGrowData the new fit starts from the full data: five, four, three and two items.
    expect(measurements).toBe(4);
  });

  it('fits the data again from a measurement that is under way when the content has become smaller', () => {
    const onGrowData = jest.fn(onGrowItems);
    const onReduceData = jest.fn(onReduceItems);
    const { componentRef, getRenderedCount } = renderWithMeasurementUnderWay({ onGrowData, onReduceData });

    onGrowData.mockClear();
    onReduceData.mockClear();
    itemWidth = 50;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(4);
    // The new fit starts from the two items that were being measured, grows them to the full data, and reduces
    // that to the four items that fit.
    expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([2, 3, 4]);
    expect(onReduceData.mock.calls.map(([data]) => data.count)).toEqual([5]);
  });

  // The items get wider, and forceLayoutUpdate fits the data again from the three items that are rendered. That fit
  // grows on to the full data, so it measures every step from five items down, and then it shrinks to two items.
  const renderAfterFitOfWiderItems = (props: Partial<IResizeGroupProps> = {}) => {
    containerWidth = 300;
    const result = renderResizeGroup({ onGrowData: onGrowItems, ...props });
    expect(result.getRenderedCount()).toBe(3);

    itemWidth = 150;
    measurements = 0;
    result.forceLayoutUpdate();
    expect(result.getRenderedCount()).toBe(2);
    // Three, four, five and two items.
    expect(measurements).toBe(4);
    return result;
  };

  it('measures nothing for a new data object after the fit of forceLayoutUpdate, as after the first layout', () => {
    const { getRenderedCount, forceLayoutUpdate, rerenderWithData } = renderAfterFitOfWiderItems();

    // A new data object with the same cacheKey starts a pass from the full data, and every step is cached.
    measurements = 0;
    rerenderWithData({ ...fullData });
    runAllTimers();
    expect(getRenderedCount()).toBe(2);
    expect(measurements).toBe(0);

    // The items are narrower again, and the application calls forceLayoutUpdate for it.
    itemWidth = 50;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(5);
  });

  it('fits the data again when the group is shown after a pass that ran while it had no size', () => {
    const { getRenderedCount, forceLayoutUpdate, rerenderWithData } = renderAfterFitOfWiderItems();

    // The same as an ancestor with display: none while a new data object with the same cacheKey gets its pass.
    itemWidth = 0;
    containerWidth = 0;
    rerenderWithData({ ...fullData });
    runAllTimers();

    // Shown again, with the items as wide as at the latest forceLayoutUpdate call.
    itemWidth = 150;
    containerWidth = 300;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(2);
  });

  it('fits the data again when a new data object comes with no size during a forceLayoutUpdate fit', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount, forceLayoutUpdate, rerenderWithData } = renderResizeGroup({
      onGrowData: onGrowItems,
    });
    expect(getRenderedCount()).toBe(3);

    // The items get wider, and forceLayoutUpdate starts a new fit, which measures the three items first.
    itemWidth = 150;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(getMeasuredCount()).toBe(3);

    // Before that fit ends, the group loses its size and gets a new data object with the same cacheKey, which
    // waits for the fit. The fit goes on and measures each step as 0.
    itemWidth = 0;
    containerWidth = 0;
    rerenderWithData({ ...fullData });
    runAllTimers();

    itemWidth = 150;
    containerWidth = 300;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(2);
  });

  it('fits the data again when a wider window lets a pass grow to the full data after forceLayoutUpdate', () => {
    containerWidth = 300;
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData: onGrowItems });
    expect(getRenderedCount()).toBe(3);

    // The items get a little narrower. The new fit grows from the three items, finds that four do not fit, goes
    // on to the full data, and shrinks back to three.
    itemWidth = 90;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(3);

    // The window gets wider. The pass that follows grows to the full data with the measurements of that fit.
    measurements = 0;
    containerWidth = 500;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    runAllTimers();
    expect(getRenderedCount()).toBe(5);
    expect(measurements).toBe(0);

    // Back in the first container.
    containerWidth = 300;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(3);
  });

  it('fits the data again when the group is shown after a forceLayoutUpdate fit measured with no size', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData: onGrowItems });
    expect(getRenderedCount()).toBe(3);

    // The items get wider, and forceLayoutUpdate starts a new fit, which measures the three items first.
    itemWidth = 150;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(getMeasuredCount()).toBe(3);

    // Before that fit ends, the group loses its size. The fit goes on and measures each step as 0.
    itemWidth = 0;
    containerWidth = 0;
    runAllTimers();

    itemWidth = 150;
    containerWidth = 300;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(2);
  });

  it('fits the data again when the items get narrower before the fit of forceLayoutUpdate measures them', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData: onGrowItems });
    expect(getRenderedCount()).toBe(3);

    // The items get wider, and forceLayoutUpdate starts a new fit, which measures the three items first.
    itemWidth = 150;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(getMeasuredCount()).toBe(3);

    // Before that fit measures them, the items get narrower, and nothing calls forceLayoutUpdate for it. The fit
    // grows to the full data at that size.
    itemWidth = 50;
    runAllTimers();
    expect(getRenderedCount()).toBe(5);

    // Back to the size of the earlier forceLayoutUpdate call.
    itemWidth = 150;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(2);
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(2);
  });

  it('follows the container when forceLayoutUpdate is called in every frame while it gets narrower', () => {
    const { componentRef, getRenderedCount } = renderResizeGroup({ onGrowData: onGrowItems });
    expect(getRenderedCount()).toBe(5);

    // Like an application that calls forceLayoutUpdate from a ResizeObserver while the container is dragged narrower.
    const renderedCounts: number[] = [];
    for (let frame = 1; frame <= 12; frame++) {
      containerWidth = 500 - 25 * frame;
      act(() => {
        componentRef.current!.forceLayoutUpdate();
      });
      act(() => {
        jest.runOnlyPendingTimers();
      });
      renderedCounts.push(getRenderedCount());
    }

    // The layout changes while the calls go on, and it ends on what fits.
    expect(Math.min(...renderedCounts)).toBeLessThan(5);
    expect(renderedCounts[renderedCounts.length - 1]).toBeLessThan(5);
    runAllTimers();
    expect(getRenderedCount()).toBe(2);
  });

  it('fits the data again after the fit of an earlier call when forceLayoutUpdate is called during that fit', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount } = renderResizeGroup({ onGrowData: onGrowItems });
    expect(getRenderedCount()).toBe(3);

    // The items get narrower, and forceLayoutUpdate starts a new fit. It measures the three items and goes on to four.
    itemWidth = 50;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    for (let frame = 0; frame < 2; frame++) {
      act(() => {
        jest.runOnlyPendingTimers();
      });
    }
    expect(getMeasuredCount()).toBe(4);

    // While that fit runs, the items get wider again, and the application calls forceLayoutUpdate for it.
    itemWidth = 150;
    act(() => {
      componentRef.current!.forceLayoutUpdate();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(2);
  });

  it('only measures the available space when remeasure is called after the content has become larger', () => {
    containerWidth = 300;
    const { componentRef, getRenderedCount } = renderResizeGroup({ onGrowData: onGrowItems });
    expect(getRenderedCount()).toBe(3);

    // remeasure reads the size of the container and keeps the cached measurements, as it always has. Four items
    // were measured at 400px, so the wider container shows four, although the items have become wider too.
    containerWidth = 400;
    itemWidth = 150;
    measurements = 0;
    act(() => {
      componentRef.current!.remeasure();
    });
    runAllTimers();

    expect(getRenderedCount()).toBe(4);
    expect(measurements).toBe(0);
  });

  it('measures the full data after the last step when no step has its cacheKey', () => {
    containerWidth = 300;
    // onReduceData and onGrowData give the steps cacheKeys of their own, so no step has the cacheKey of the full data.
    const onGrowData = jest.fn(onGrowItems);
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({
      data: { count: 5, cacheKey: 'all' },
      onGrowData,
    });
    expect(getRenderedCount()).toBe(3);

    // The three items are two steps below the full data. The new fit grows them twice, measures the full data
    // itself, and then shrinks the data until it fits. It measures three, four and five items, the full data and
    // two items.
    itemWidth = 150;
    measurements = 0;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(2);
    expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([3, 4]);
    expect(measurements).toBe(5);

    // A pass that a wider window starts after that fit grows the data only until it fills the group, as before.
    onGrowData.mockClear();
    containerWidth = 450;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    runAllTimers();
    expect(getRenderedCount()).toBe(3);
    expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([2]);
  });

  it('measures the full data after the last step when it fits, and shows it', () => {
    containerWidth = 300;
    const allItems: IItemsData = { count: 5, cacheKey: 'all' };
    const { getRenderedCount, forceLayoutUpdate, rerenderWithProps } = renderResizeGroup({
      data: allItems,
      onGrowData: onGrowItems,
    });
    expect(getRenderedCount()).toBe(3);

    // The items get narrower, so that all five fit. The new fit measures three, four and five items, and then the
    // full data itself, because onGrowData has no more steps.
    itemWidth = 50;
    measurements = 0;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(5);
    expect(measurements).toBe(4);

    // A new data object with the same cacheKey finds the full data in the cache.
    measurements = 0;
    rerenderWithProps({ data: { ...allItems } });
    runAllTimers();
    expect(getRenderedCount()).toBe(5);
    expect(measurements).toBe(0);
  });

  it('grows back to the full data when a wider window has grown the data before the call', () => {
    containerWidth = 200;
    const onGrowData = jest.fn(onGrowItems);
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData });
    expect(getRenderedCount()).toBe(2);

    // The window gets wider, and the group grows the two items to three.
    containerWidth = 300;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    runAllTimers();
    expect(getRenderedCount()).toBe(3);

    // The three items are two steps below the full data, so the new fit grows them twice.
    onGrowData.mockClear();
    measurements = 0;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(3);
    expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([3, 4]);
    expect(measurements).toBe(3);
  });

  it('counts the steps from the latest full data when the application reuses its data objects', () => {
    // The application keeps one object for each step. It passes the smallest one as the data, and later the largest.
    const steps: IItemsData[] = [1, 2, 3, 4, 5].map(count => ({ count, cacheKey: `items${count}` }));
    const onReduceData = (data: IItemsData) => steps[data.count - 2];
    const onGrowData = jest.fn((data: IItemsData) => steps[data.count]);
    containerWidth = 600;
    const { getRenderedCount, forceLayoutUpdate, rerenderWithProps } = renderResizeGroup({
      data: steps[1],
      onReduceData,
      onGrowData,
    });
    expect(getRenderedCount()).toBe(5);

    containerWidth = 300;
    rerenderWithProps({ data: steps[4] });
    runAllTimers();
    expect(getRenderedCount()).toBe(3);

    // The three items are two steps below the five items, which are the full data now.
    onGrowData.mockClear();
    measurements = 0;
    forceLayoutUpdate();
    expect(getRenderedCount()).toBe(3);
    expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([3, 4]);
    expect(measurements).toBe(3);
  });

  describe('data that onGrowData has grown from the full data', () => {
    // The full data is the smallest step here: two items. onGrowData adds an item, up to a limit or without one.
    const twoItems: IItemsData = { count: 2, cacheKey: 'items2' };
    const growUpTo = (limit: number) =>
      jest.fn((data: IItemsData): IItemsData | undefined =>
        data.count < limit ? { count: data.count + 1, cacheKey: `items${data.count + 1}` } : undefined,
      );

    it.each([
      ['stops at ten items', 10],
      ['never returns undefined', Infinity],
    ])('grows the data only until it no longer fits when onGrowData %s', (_name, limit) => {
      containerWidth = 550;
      const onGrowData = growUpTo(limit);
      const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ data: twoItems, onGrowData });
      expect(getRenderedCount()).toBe(5);

      // The five items are above the full data, so growing them on would not get to the full data. The new fit
      // measures the five items and the six that do not fit, and ends.
      measurements = 0;
      onGrowData.mockClear();
      forceLayoutUpdate();

      expect(getRenderedCount()).toBe(5);
      expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([5]);
      expect(measurements).toBe(2);
    });

    it('does not measure the full data when onGrowData has no more steps above it', () => {
      containerWidth = 1000;
      const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ data: twoItems, onGrowData: growUpTo(6) });
      expect(getRenderedCount()).toBe(6);

      measurements = 0;
      forceLayoutUpdate();

      expect(getRenderedCount()).toBe(6);
      expect(measurements).toBe(1);
    });
  });

  it('measures the full data itself when the data has grown back to it and no step had its cacheKey', () => {
    const getNextState = getNextResizeGroupStateProvider().getNextState;
    const allItems: IItemsData = { count: 5, cacheKey: 'all' };
    const onGrowData = jest.fn(onGrowItems);
    const props = { data: allItems, onGrowData, onReduceData: onReduceItems, onRenderData: onRenderItems };

    // The pass that forceLayoutUpdate starts has grown to five items, which take 500px in a 300px group.
    let state = getNextState(
      props,
      { dataToMeasure: fullData, resizeDirection: 'grow', growToFullData: true },
      () => 500,
      300,
    )!;
    expect(state.dataToMeasure).toBe(allItems);
    expect(state.resizeDirection).toBe('grow');
    expect(state.growToFullData).toBe(true);
    expect(onGrowData).not.toHaveBeenCalled();

    // With the full data measured, the pass shrinks from it.
    state = getNextState(props, state, () => 500)!;
    expect(state.dataToMeasure).toEqual({ count: 4, cacheKey: 'items4' });
    expect(state.resizeDirection).toBe('shrink');
  });

  it('clears growToFullData in the state when the pass of forceLayoutUpdate ends', () => {
    const getNextState = getNextResizeGroupStateProvider().getNextState;
    const props = { data: fullData, onGrowData: onGrowItems, onReduceData: onReduceItems, onRenderData: onRenderItems };
    const fourItems: IItemsData = { count: 4, cacheKey: 'items4' };

    // The pass that forceLayoutUpdate starts measures four items in a 500px group, and then the five items.
    let state = getNextState(
      props,
      { dataToMeasure: fourItems, resizeDirection: 'grow', growToFullData: true },
      () => 400,
      500,
    )!;
    expect(state.dataToMeasure).toEqual(fullData);
    expect(state.growToFullData).toBe(true);

    state = getNextState(props, state, () => 500)!;
    expect(state.renderedData).toEqual(fullData);
    expect(state.dataToMeasure).toBeUndefined();
    expect(state.growToFullData).toBe(false);
  });

  it('keeps a ref that the content sets only where MeasuredContext says that it is not measured', () => {
    const contentRef = React.createRef<HTMLDivElement>();
    const onRenderData = (data: IItemsData) => (
      <MeasuredContext.Consumer>
        {({ isMeasured }) => <div ref={isMeasured ? undefined : contentRef} data-item-count={data.count} />}
      </MeasuredContext.Consumer>
    );
    const { getRenderedCount, forceLayoutUpdate } = renderResizeGroup({ onGrowData: onGrowItems, onRenderData });
    expect(getRenderedCount()).toBe(5);

    // The new fit measures the data in a hidden copy of the content, and removes that copy again.
    itemWidth = 150;
    forceLayoutUpdate();

    expect(getRenderedCount()).toBe(3);
    expect(contentRef.current).toBe(document.querySelector('[data-automation-id="visibleContent"] [data-item-count]'));
  });

  describe('content that depends on more than the data', () => {
    // Like a CommandBar item that is drawn smaller while it is in the overflow menu: the caller keeps the number
    // of items that are shown up to date in onReduceData and onGrowData, and an item that is not shown takes
    // 10px in place of the width of an item.
    const renderGroupWithShownCount = (
      width: number = 420,
      expectedCount: number = 4,
      props: Partial<IResizeGroupProps> = {},
    ) => {
      let shown = fullData.count;
      const onReduceData = jest.fn((data: IItemsData) => {
        const nextData = onReduceItems(data);
        shown = nextData ? nextData.count : shown;
        return nextData;
      });
      const onGrowData = jest.fn((data: IItemsData) => {
        const nextData = onGrowItems(data);
        shown = nextData ? nextData.count : shown;
        return nextData;
      });
      const onRenderData = (data: IItemsData) => (
        <div
          data-item-count={data.count}
          data-width={Math.min(data.count, shown) * itemWidth + Math.max(data.count - shown, 0) * 10}
        />
      );

      containerWidth = width;
      const result = renderResizeGroup({ onGrowData, onReduceData, onRenderData, ...props });
      // Five items are 500px wide, and four items fit in 420px.
      expect(result.getRenderedCount()).toBe(expectedCount);
      onGrowData.mockClear();
      onReduceData.mockClear();
      measurements = 0;
      return { ...result, onGrowData, onReduceData };
    };

    it('keeps the data that fits, because the new fit goes through onGrowData', () => {
      const { getRenderedCount, forceLayoutUpdate, onGrowData, onReduceData } = renderGroupWithShownCount();

      forceLayoutUpdate();

      expect(getRenderedCount()).toBe(4);
      // The new fit measures every step itself, after onGrowData has updated what is shown: the four items, and
      // then the five items, which do not fit. Measured from the full data while four are shown, the five items
      // would take 410px.
      expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([4]);
      expect(onReduceData.mock.calls.map(([data]) => data.count)).toEqual([5]);
      expect(measurements).toBe(2);
    });

    it('takes the same steps and ends on the same layout when forceLayoutUpdate is called again', () => {
      const { getRenderedCount, forceLayoutUpdate, onGrowData, onReduceData } = renderGroupWithShownCount();
      forceLayoutUpdate();
      onGrowData.mockClear();
      onReduceData.mockClear();
      measurements = 0;

      forceLayoutUpdate();

      expect(getRenderedCount()).toBe(4);
      expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([4]);
      expect(onReduceData.mock.calls.map(([data]) => data.count)).toEqual([5]);
      expect(measurements).toBe(2);
    });

    it('fits the data again when the items get wider after an earlier call', () => {
      const { getRenderedCount, forceLayoutUpdate } = renderGroupWithShownCount();
      forceLayoutUpdate();
      expect(getRenderedCount()).toBe(4);

      itemWidth = 150;
      forceLayoutUpdate();

      expect(getRenderedCount()).toBe(2);
    });

    it('keeps the data that fits for a new data object, because the new fit measured the full data', () => {
      // Four items are 400px wide, and three items fit in 320px.
      const { getRenderedCount, forceLayoutUpdate, rerenderWithData, onGrowData, onReduceData } =
        renderGroupWithShownCount(320, 3);

      forceLayoutUpdate();
      expect(getRenderedCount()).toBe(3);
      // The new fit grows the three items to the full data, and reduces that to the three items again.
      expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([3, 4]);
      expect(onReduceData.mock.calls.map(([data]) => data.count)).toEqual([5, 4]);

      // A parent such as CommandBar passes a new data object with the same cacheKey, which starts a pass from the
      // full data. Measured now, while three items are shown, the five items would take 320px and fit.
      measurements = 0;
      rerenderWithData({ ...fullData });
      runAllTimers();

      expect(getRenderedCount()).toBe(3);
      expect(measurements).toBe(0);
    });

    it('keeps the data that fits for a new data object when no step has the cacheKey of the full data', () => {
      // onReduceData and onGrowData give the steps cacheKeys of their own, so the new fit measures the full data
      // itself after the five items of the last step, while all five are shown.
      const allItems: IItemsData = { count: 5, cacheKey: 'all' };
      const { getRenderedCount, forceLayoutUpdate, rerenderWithProps, onGrowData, onReduceData } =
        renderGroupWithShownCount(320, 3, { data: allItems });

      forceLayoutUpdate();
      expect(getRenderedCount()).toBe(3);
      expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([3, 4]);
      expect(onReduceData.mock.calls.map(([data]) => data.count)).toEqual([5, 4]);

      // A new data object with the same cacheKey starts a pass from the full data. Measured now, while three items
      // are shown, the five items would take 320px and fit.
      measurements = 0;
      rerenderWithProps({ data: { ...allItems } });
      runAllTimers();

      expect(getRenderedCount()).toBe(3);
      expect(measurements).toBe(0);
    });

    it('keeps the data that fits when a second call comes before the pass of a data object that waited', () => {
      // Four items are 400px wide, and three items fit in 320px.
      const { componentRef, getRenderedCount, rerenderWithData, onGrowData, onReduceData } = renderGroupWithShownCount(
        320,
        3,
      );

      // A new data object with the same cacheKey comes while a call is pending, so it waits for the fit of the call.
      act(() => {
        componentRef.current!.forceLayoutUpdate();
      });
      rerenderWithData({ ...fullData });
      // The fit ends in the frame that asks for the pass of that data object. Before that pass runs, the
      // application calls forceLayoutUpdate again.
      runFramesUntilFitEnds();
      expect(getRenderedCount()).toBe(3);
      onGrowData.mockClear();
      onReduceData.mockClear();
      measurements = 0;
      act(() => {
        componentRef.current!.forceLayoutUpdate();
      });
      runAllTimers();

      // The new fit starts from the three items that are rendered, as the first one did, and grows them to the full
      // data. Started from the full data of the pass that waited, it would measure the five items as 320px, while
      // three are shown, and show all five.
      expect(getRenderedCount()).toBe(3);
      expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([3, 4]);
      // The fit reduces the full data to the three items, and the pass of the data object that waited then takes
      // the same two steps from the cache.
      expect(onReduceData.mock.calls.map(([data]) => data.count)).toEqual([5, 4, 5, 4]);
      expect(measurements).toBe(3);
    });

    it('keeps the data that fits when a call comes between the last frame of a fit and a later frame', () => {
      // Four items are 400px wide, and three items fit in 320px.
      const { componentRef, getRenderedCount, rerenderWithData, onGrowData } = renderGroupWithShownCount(320, 3);

      act(() => {
        componentRef.current!.forceLayoutUpdate();
      });
      // The fit measures the five items in its last frame. Before that frame, the application asks for a frame of
      // its own that calls forceLayoutUpdate again, and renders the group with a new data object with the same
      // cacheKey, which waits for the fit and asks for one more frame of the group.
      runFramesUntilMeasuring(5);
      window.requestAnimationFrame(() => componentRef.current!.forceLayoutUpdate());
      rerenderWithData({ ...fullData });
      onGrowData.mockClear();
      // The three frames run one after the other, and React renders only after them. The first one ends the fit and
      // asks for the pass of the data object that waited. The last one still has the state of the fit.
      act(() => {
        jest.runOnlyPendingTimers();
      });
      runAllTimers();

      // The call is handled by the frame of the render that starts that pass, so the new fit starts from the three
      // items that are rendered. Handled by the frame before it, the fit would start from the full data of that
      // pass, measure the five items as 320px while three are shown, and show all five.
      expect(getRenderedCount()).toBe(3);
      expect(onGrowData.mock.calls.map(([data]) => data.count)).toEqual([3, 4]);
    });

    type ParentCase =
      | 'none'
      | 'during the fit'
      | 'after the fit'
      | 'from a layout effect'
      | 'render before the last frame';
    const parentCases: Array<[string, ParentCase]> = [
      ['one call', 'none'],
      ['a second call during the fit', 'during the fit'],
      ['a second call after the fit, before the pass of the latest data object', 'after the fit'],
      ['a second call from a layout effect of the render that starts that pass', 'from a layout effect'],
      ['one call, and one more render of the parent before the last frame of the fit', 'render before the last frame'],
    ];

    it.each(parentCases)(
      'keeps the data that fits when a parent renders the group again from onGrowData during the fit (%s)',
      (_name, parentCase) => {
        // Like a CommandBar in an application that keeps the items in the overflow menu in its state: the parent
        // renders the group again, with a new data object with the same cacheKey, each time that onGrowData brings
        // an item back. Each data object carries the number of the render that made it.
        type IRenderData = IItemsData & { render: number };
        containerWidth = 320;
        let shown = fullData.count;
        let parentRenders = 0;
        let renderParentAgain = (): void => undefined;
        let fitStarts = 0;
        // For the call from a layout effect: the parent also renders the group again from the next onReduceData
        // call, and a layout effect of that render calls forceLayoutUpdate.
        let isLayoutEffectCallArmed = false;
        let isLayoutEffectCallDue = false;
        let layoutEffectCalls = 0;
        const onReduceData = (data: IRenderData): IRenderData | undefined => {
          const nextData =
            data.count > 1 ? { ...data, count: data.count - 1, cacheKey: `items${data.count - 1}` } : undefined;
          shown = nextData ? nextData.count : shown;
          if (isLayoutEffectCallArmed) {
            isLayoutEffectCallArmed = false;
            isLayoutEffectCallDue = true;
            renderParentAgain();
          }
          return nextData;
        };
        const onGrowData = (data: IRenderData): IRenderData | undefined => {
          fitStarts += data.count === 3 ? 1 : 0;
          const nextData =
            data.count < 5 ? { ...data, count: data.count + 1, cacheKey: `items${data.count + 1}` } : undefined;
          if (nextData) {
            shown = nextData.count;
            renderParentAgain();
          }
          return nextData;
        };
        const onRenderData = (data: IRenderData) => (
          <div
            data-item-count={data.count}
            data-render={data.render}
            data-width={Math.min(data.count, shown) * itemWidth + Math.max(data.count - shown, 0) * 10}
          />
        );
        const componentRef = React.createRef<IResizeGroup>();
        const Parent = () => {
          const [, setRenders] = React.useState(0);
          renderParentAgain = () => setRenders(count => count + 1);
          parentRenders++;
          useIsomorphicLayoutEffect(() => {
            if (isLayoutEffectCallDue) {
              isLayoutEffectCallDue = false;
              layoutEffectCalls++;
              componentRef.current!.forceLayoutUpdate();
            }
          });
          return (
            <ResizeGroup
              className="resizeGroupRoot"
              componentRef={componentRef}
              data={{ ...fullData, render: parentRenders }}
              onGrowData={onGrowData}
              onReduceData={onReduceData}
              onRenderData={onRenderData}
            />
          );
        };
        render(<Parent />);
        runAllTimers();
        const getRendered = (name: string) =>
          document.querySelector('[data-automation-id="visibleContent"] [data-item-count]')!.getAttribute(name);
        expect(getRendered('data-item-count')).toBe('3');

        fitStarts = 0;
        isLayoutEffectCallArmed = parentCase === 'from a layout effect';
        act(() => {
          componentRef.current!.forceLayoutUpdate();
        });
        if (parentCase === 'during the fit') {
          // While the fit measures the four items, which the parent has rendered the group again for, the
          // application calls forceLayoutUpdate again.
          runFramesUntilMeasuring(4);
          act(() => {
            componentRef.current!.forceLayoutUpdate();
          });
        } else if (parentCase === 'after the fit') {
          // The fit ends in the frame that asks for the pass of the data object that waited for it. Before that
          // pass runs, while the group still shows the data of the first render, the application calls
          // forceLayoutUpdate again.
          runFramesUntilFitEnds();
          expect(getRendered('data-item-count')).toBe('3');
          expect(getRendered('data-render')).toBe('1');
          act(() => {
            componentRef.current!.forceLayoutUpdate();
          });
        } else if (parentCase === 'render before the last frame') {
          // The fit measures the five items in its last frame. Before that frame, the parent renders the group once
          // more, which asks for one more frame. The two frames run one after the other, and React renders only
          // after them. The first one ends the fit and asks for the pass of the data object that waited. The second
          // one still has the state of the fit.
          runFramesUntilMeasuring(5);
          act(() => {
            renderParentAgain();
          });
          act(() => {
            jest.runOnlyPendingTimers();
          });
        }
        // With the call from a layout effect, the last frame of the fit reduces the data, so the parent renders the
        // group again with a new data object in the render that starts the pass of the data object that waited,
        // and the call lands before the group has seen that new data object in an effect.
        runAllTimers();
        expect(layoutEffectCalls).toBe(parentCase === 'from a layout effect' ? 1 : 0);
        // Each fit starts with the onGrowData step from the three items that are rendered, so a second call that is
        // not lost shows as a second such step.
        const hasSecondCall = parentCase !== 'none' && parentCase !== 'render before the last frame';
        expect(fitStarts).toBe(hasSecondCall ? 2 : 1);

        // The fit grows the three items to the full data and reduces that to three items again, and the group then
        // shows the data of the latest render.
        expect(getRendered('data-item-count')).toBe('3');
        expect(getRendered('data-render')).toBe(String(parentRenders));

        // Measured while four items were shown, the five items would take 410px and fit in 450px.
        containerWidth = 450;
        act(() => {
          window.dispatchEvent(new Event('resize'));
        });
        runAllTimers();
        expect(getRendered('data-item-count')).toBe('4');
      },
    );
  });
});
