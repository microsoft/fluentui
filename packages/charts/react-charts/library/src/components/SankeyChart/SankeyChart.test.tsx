import { FluentProvider } from '@fluentui/react-provider';
import { webDarkTheme } from '@fluentui/react-theme';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getByClass, getById, testWithWait, testWithoutWait } from '../../utilities/TestUtility.test';
import { groupNodesByColumn, SankeyChart } from './SankeyChart';
import type { ChartProps } from './index';
import { resetIdsForTests } from '@fluentui/react-utilities';
import { useArrowNavigationGroup } from '@fluentui/react-tabster';
import type { SankeyChartAccessibilityProps, SankeyChartProps, SankeyChartStrings } from './index';

expect.extend(toHaveNoViolations);

const data: () => ChartProps = () => ({
  chartTitle: 'Sankey Chart',
  SankeyChartData: {
    nodes: [
      { nodeId: 0, name: '192.168.42.72', color: '#8764B8', borderColor: '#4B3867' },
      { nodeId: 1, name: '172.152.48.13', color: '#8764B8', borderColor: '#4B3867' },
      { nodeId: 2, name: '124.360.55.1', color: '#8764B8', borderColor: '#4B3867' },
      { nodeId: 3, name: '192.564.10.2', color: '#8764B8', borderColor: '#4B3867' },
      { nodeId: 4, name: '124.124.50.1', color: '#8764B8', borderColor: '#4B3867' },
      { nodeId: 5, name: '172.630.89.4', color: '#8764B8', borderColor: '#4B3867' },
      { nodeId: 6, name: 'inbox', color: '#0E7878', borderColor: '#004E4E' },
      { nodeId: 7, name: 'Junk Folder', color: '#0E7878', borderColor: '#004E4E' },
      { nodeId: 8, name: 'Deleted Folder', color: '#0E7878', borderColor: '#004E4E' },
      { nodeId: 9, name: 'Clicked', color: '#4F6BED', borderColor: '#3B52B4' },
      { nodeId: 10, name: 'Opened', color: '#4F6BED', borderColor: '#3B52B4' },
      { nodeId: 11, name: ' No further action  required', color: '#4F6BED', borderColor: '#3B52B4' },
    ],
    links: [
      { source: 0, target: 6, value: 80 },
      { source: 1, target: 6, value: 50 },
      { source: 1, target: 7, value: 28 },
      { source: 2, target: 7, value: 14 },
      { source: 3, target: 7, value: 7 },
      { source: 3, target: 8, value: 20 },
      { source: 4, target: 7, value: 10 },
      { source: 5, target: 7, value: 10 },

      { source: 6, target: 9, value: 30 },
      { source: 6, target: 10, value: 55 },
      { source: 7, target: 11, value: 60 },
      { source: 8, target: 11, value: 2 },
    ],
  },
});

const dataWithoutColors: () => ChartProps = () => ({
  chartTitle: 'Sankey Chart',
  SankeyChartData: {
    nodes: [
      { nodeId: 0, name: '192.168.42.72' },
      { nodeId: 1, name: '172.152.48.13' },
      { nodeId: 2, name: '124.360.55.1' },
      { nodeId: 3, name: '192.564.10.2' },
      { nodeId: 4, name: '124.124.50.1' },
      { nodeId: 5, name: '172.630.89.4' },
      { nodeId: 6, name: 'inbox' },
      { nodeId: 7, name: 'Junk Folder' },
      { nodeId: 8, name: 'Deleted Folder' },
      { nodeId: 9, name: 'Clicked' },
      { nodeId: 10, name: 'Opened' },
      { nodeId: 11, name: ' No further action  required' },
    ],
    links: [
      { source: 0, target: 6, value: 80 },
      { source: 1, target: 6, value: 50 },
      { source: 1, target: 7, value: 28 },
      { source: 2, target: 7, value: 14 },
      { source: 3, target: 7, value: 7 },
      { source: 3, target: 8, value: 20 },
      { source: 4, target: 7, value: 10 },
      { source: 5, target: 7, value: 10 },

      { source: 6, target: 9, value: 30 },
      { source: 6, target: 10, value: 55 },
      { source: 7, target: 11, value: 60 },
      { source: 8, target: 11, value: 2 },
    ],
  },
});

function chartPointsWithStringNodeId(): ChartProps {
  return {
    chartTitle: 'Sankey Chart',
    SankeyChartData: {
      nodes: [
        { nodeId: 'zero', name: '192.168.42.72', color: '#757575', borderColor: '#4B3867' },
        { nodeId: 'one', name: '172.152.48.13', color: '#8764B8', borderColor: '#4B3867' },
        { nodeId: 'two', name: '124.360.55.1', color: '#757575', borderColor: '#4B3867' },
        { nodeId: 'three', name: '192.564.10.2', color: '#8764B8', borderColor: '#4B3867' },
      ],
      links: [
        { source: 0, target: 2, value: 80 },
        { source: 1, target: 3, value: 50 },
      ],
    },
  };
}

const emptyChartPoints: ChartProps = {
  chartData: [],
};

function sharedBeforeEach() {
  resetIdsForTests();
}

beforeAll(() => {
  // https://github.com/jsdom/jsdom/issues/3368
  global.ResizeObserver = class ResizeObserver {
    public observe() {
      // do nothing
    }
    public unobserve() {
      // do nothing
    }
    public disconnect() {
      // do nothing
    }
  };
});

describe('Sankey bar chart rendering', () => {
  beforeEach(sharedBeforeEach);

  testWithoutWait(
    'Should render the Sankey chart with string node data',
    SankeyChart,
    { data: chartPointsWithStringNodeId() },
    container => {
      // Assert
      expect(container).toMatchSnapshot();
    },
  );
});

describe('SankeyChart - prototype pollution hardening', () => {
  it('groups a node with a __proto__ column without using Object.prototype', () => {
    const node = { nodeId: 0, name: 'malicious', layer: '__proto__' };
    const graph = { nodes: [node], links: [] } as unknown as Parameters<typeof groupNodesByColumn>[0];

    const nodesByColumn = groupNodesByColumn(graph);

    expect(Object.prototype.hasOwnProperty.call(nodesByColumn, '__proto__')).toBe(true);
    expect(nodesByColumn['__proto__' as unknown as number]).toEqual([node]);
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, '0')).toBe(false);
  });
});

describe('Sankey chart - Theme', () => {
  beforeEach(sharedBeforeEach);

  test('Should reflect theme change', () => {
    // Arrange
    const { container } = render(
      <FluentProvider theme={webDarkTheme}>
        <SankeyChart data={chartPointsWithStringNodeId()} />
      </FluentProvider>,
    );
    // Assert
    expect(container).toMatchSnapshot();
  });
});

describe('Sankey chart - Subcomponent Node', () => {
  beforeEach(sharedBeforeEach);

  // Replace the original method with the mock implementation
  const mockGetComputedTextLength = jest.fn().mockReturnValue(100);
  Object.defineProperty(
    Object.getPrototypeOf(document.createElementNS('http://www.w3.org/2000/svg', 'tspan')),
    'getComputedTextLength',
    {
      value: mockGetComputedTextLength,
    },
  );
  testWithWait(
    'Should update path color same as node color when we clck on node',
    SankeyChart,
    { data: chartPointsWithStringNodeId() },
    async container => {
      const nodes = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      fireEvent.click(nodes[0]);
      await waitFor(() => {
        const pathsAfterMouseOver = screen.getAllByText(
          (content, element) => element!.tagName.toLowerCase() === 'path',
        );
        // Assert
        expect(pathsAfterMouseOver).toBeDefined();
        expect(pathsAfterMouseOver[0].getAttribute('stroke')).toEqual('#757575');
        expect(nodes[0].getAttribute('fill')).toEqual('#757575');
        expect(nodes[2].getAttribute('fill')).toEqual('#757575');
      });
    },
  );
});

describe('Sankey chart - Subcomponent Label', () => {
  beforeEach(sharedBeforeEach);

  testWithoutWait(
    'Should render sankey chart with node labels',
    SankeyChart,
    { data: chartPointsWithStringNodeId() },
    async container => {
      const nodes = getByClass(container, /nodeName/i);
      expect(nodes).toHaveLength(4);
      expect(screen.queryByText('192.168.42.72')).not.toBeNull();
    },
  );
});

describe('Sankey chart - Mouse events', () => {
  beforeEach(sharedBeforeEach);

  testWithoutWait(
    'Should reset path on mouse leave from path',
    SankeyChart,
    { data: chartPointsWithStringNodeId() },
    async container => {
      const paths = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'path');
      const prevStroke = paths[0].getAttribute('stroke');
      fireEvent.mouseOver(paths[0]);
      expect(paths[0]).not.toHaveAttribute('stroke', prevStroke);
      fireEvent.mouseOut(paths[0]);
      expect(paths[0]).toHaveAttribute('stroke', prevStroke);
    },
  );

  testWithWait(
    'Should reset node on mouse leave from node',
    SankeyChart,
    { data: chartPointsWithStringNodeId() },
    async _container => {
      const nodes = screen.getAllByText((content, element) => element!.tagName.toLowerCase() === 'rect');
      const prevFill = nodes[1].getAttribute('fill');
      fireEvent.mouseOver(nodes[0]);
      await waitFor(() => {
        expect(nodes[1]).not.toHaveAttribute('fill', prevFill);
      });
      fireEvent.mouseOut(nodes[0]);
      await waitFor(() => {
        expect(nodes[1]).toHaveAttribute('fill', prevFill);
      });
    },
  );
});

describe('Sankey chart rendering', () => {
  beforeEach(sharedBeforeEach);

  test('Should re-render the Sankey chart with data', async () => {
    // Arrange
    const { container, rerender } = render(<SankeyChart data={emptyChartPoints} />);
    // Assert
    expect(container).toMatchSnapshot();
    expect(getById(container, /_SankeyChart_empty/i)).toHaveLength(1);
    // Act
    rerender(<SankeyChart data={chartPointsWithStringNodeId()} />);
    await waitFor(() => {
      // Assert
      expect(container).toMatchSnapshot();
      expect(getById(container, /_SankeyChart_empty/i)).toHaveLength(0);
    });
  });
});

describe('Sankey Chart - axe-core', () => {
  beforeEach(sharedBeforeEach);

  test('Should pass accessibility tests', async () => {
    const { container } = render(<SankeyChart data={chartPointsWithStringNodeId()} />);
    let axeResults;
    await act(async () => {
      axeResults = await axe(container);
    });
    expect(axeResults).toHaveNoViolations();
  });
});

describe('Sankey Chart snapShot testing', () => {
  it('renders Sankey correctly', () => {
    const component = render(<SankeyChart data={data()} height={500} width={800} />);
    expect(component).toMatchSnapshot();
  });

  it('renders Sankey correctly on providing nodecolors and border colors ', () => {
    const nodeColors = ['#E3008C', '#00A2AD', '#022F22', '#00188F'];
    const borderColors = ['#002E39', '#43002C', '#3B52B4'];

    const component = render(
      <SankeyChart
        data={dataWithoutColors()}
        height={500}
        width={800}
        colorsForNodes={nodeColors}
        borderColorsForNodes={borderColors}
      />,
    );
    expect(component).toMatchSnapshot();
  });

  it('renders Sankey correctly with supplied resource strings', () => {
    // ARRANGE
    const data2 = {
      chartTitle: 'Sankey Chart',
      SankeyChartData: {
        nodes: [
          { nodeId: 0, name: 'First' },
          { nodeId: 1, name: 'Second' },
        ],
        links: [{ source: 0, target: 1, value: 10 }],
      },
    };
    const strings: SankeyChartStrings = {
      linkFrom: 'source {0}',
    };
    const accessibilityStrings: SankeyChartAccessibilityProps = {
      linkAriaLabel: '{2} items moved from {0} to {1}',
      nodeAriaLabel: 'element {0} with size {1}',
    };
    // ACT
    const component = render(
      <SankeyChart data={data2} height={500} width={800} strings={strings} accessibility={accessibilityStrings} />,
    );
    // ASSERT
    expect(component).toMatchSnapshot();
  });

  describe('number formatting', () => {
    it('renders Sankey correctly by formatting large numbers', () => {
      // ARRANGE
      const data2 = {
        chartTitle: 'Sankey Chart',
        SankeyChartData: {
          nodes: [
            { nodeId: 0, name: 'First' },
            { nodeId: 1, name: 'Second' },
            { nodeId: 2, name: 'Third' },
            { nodeId: 3, name: 'Fourth' },
            { nodeId: 4, name: 'Five' },
            { nodeId: 5, name: 'Six' },
            { nodeId: 6, name: 'Seven' },
          ],
          links: [
            { source: 0, target: 1, value: 1234567890 },
            { source: 0, target: 2, value: 100000000 },
            { source: 0, target: 5, value: 1234 },
            { source: 0, target: 6, value: 100 },
            { source: 1, target: 3, value: 1000000000 },
            { source: 1, target: 4, value: 234567890 },
            { source: 2, target: 3, value: 1000 },
            { source: 2, target: 4, value: 9999000 },
          ],
        },
      };
      const strings: SankeyChartStrings = {
        linkFrom: 'source {0}',
      };
      const accessibilityStrings: SankeyChartAccessibilityProps = {
        linkAriaLabel: '{2} items moved from {0} to {1}',
        nodeAriaLabel: 'element {0} with size {1}',
      };
      // ACT
      const component = render(
        <SankeyChart
          data={data2}
          height={500}
          width={800}
          strings={strings}
          accessibility={accessibilityStrings}
          formatNumberOptions={{
            maximumFractionDigits: 2,
            notation: 'compact',
            compactDisplay: 'short',
          }}
          culture="en-US"
        />,
      );
      // ASSERT
      expect(component).toMatchSnapshot();
    });
    it('renders Sankey correctly by styling numbers as percentages', () => {
      // ARRANGE
      const data2 = {
        chartTitle: 'Sankey Chart',
        SankeyChartData: {
          nodes: [
            { nodeId: 0, name: 'First' },
            { nodeId: 1, name: 'Second' },
            { nodeId: 2, name: 'Third' },
            { nodeId: 3, name: 'Fourth' },
            { nodeId: 4, name: 'Five' },
          ],
          links: [
            { source: 0, target: 1, value: 0.6 },
            { source: 0, target: 2, value: 0.4 },
            { source: 1, target: 3, value: 0.25 },
            { source: 1, target: 4, value: 0.35 },
            { source: 2, target: 3, value: 0.15 },
            { source: 2, target: 4, value: 0.25 },
          ],
        },
      };
      const strings: SankeyChartStrings = {
        linkFrom: 'source {0}',
      };
      const accessibilityStrings: SankeyChartAccessibilityProps = {
        linkAriaLabel: '{2} items moved from {0} to {1}',
        nodeAriaLabel: 'element {0} with size {1}',
      };
      // ACT
      const component = render(
        <SankeyChart
          data={data2}
          height={500}
          width={800}
          strings={strings}
          accessibility={accessibilityStrings}
          formatNumberOptions={{
            style: 'percent',
          }}
          culture="en-US"
        />,
      );
      // ASSERT
      expect(component).toMatchSnapshot();
    });
  });
});

describe('Render calling with respective to props', () => {
  it('No prop changes', () => {
    const props: SankeyChartProps = {
      data: data(),
      height: 500,
      width: 800,
    };
    const { rerender, container } = render(<SankeyChart {...props} />);
    const htmlBefore = container.innerHTML;
    rerender(<SankeyChart {...props} />);
    const htmlAfter = container.innerHTML;
    expect(htmlAfter).toBe(htmlBefore);
  });

  it('prop changes', () => {
    const props = {
      data: data(),
      height: 700,
      width: 1100,
    };
    const props1 = {
      data: data(),
      height: 1000,
      width: 1100,
    };
    const { rerender, container } = render(<SankeyChart {...props} />);
    const htmlBefore = container.innerHTML;
    rerender(<SankeyChart {...props1} />);
    const htmlAfter = container.innerHTML;
    expect(htmlAfter).not.toBe(htmlBefore);
  });
});

describe('SankeyChart - mouse events', () => {
  function sharedBeforeEach() {
    resetIdsForTests();
  }
  beforeEach(sharedBeforeEach);
  it('Should render correctly on node mouseover', () => {
    const wrapper = render(<SankeyChart data={data()} height={500} width={800} />);
    const rects = wrapper.container.querySelectorAll('rect');
    fireEvent.mouseOver(rects[1]);
    expect(wrapper).toMatchSnapshot();
  });

  it('Should render callout correctly on mouseover when height of node is less than 24px', () => {
    const { getByLabelText, container } = render(<SankeyChart data={data()} height={500} width={800} />);
    const node = getByLabelText('node 124.360.55.1 with weight 14');
    fireEvent.mouseOver(node);
    expect(container).toMatchSnapshot();
  });

  it('Should render tooltip correctly on mouseover when node description is large', () => {
    const { container } = render(<SankeyChart data={data()} height={500} width={800} />);
    const textElement = container.querySelector('text[x="740"]');
    fireEvent.mouseOver(textElement!);
    expect(container).toMatchSnapshot();
  });

  it('Should not add elements to the diagram when moving inside a "link" element and then back out', () => {
    // ARRANGE
    const wrapper = render(<SankeyChart data={data()} height={500} width={800} />);
    let addedCount = 0;
    let removedCount = 0;
    const observer = new MutationObserver(mutations => {
      mutations.forEach((mutation: MutationRecord) => {
        addedCount += mutation.addedNodes.length;
        removedCount += mutation.removedNodes.length;
      });
    });
    observer.observe(wrapper.container.ownerDocument.body, {
      childList: true,
      attributes: true,
      characterData: true,
      subtree: true,
    });
    const originalHtml = wrapper.container.innerHTML;
    // ACT
    // The following finds the second "path" within the diagram, which happens to be within the "links" collection.
    const paths = wrapper.container.querySelectorAll('path');
    fireEvent.mouseEnter(paths[0]);
    fireEvent.mouseMove(paths[0]);
    fireEvent.mouseLeave(paths[0]);
    // ASSERT
    const finalHtml = wrapper.container.innerHTML;
    expect(finalHtml).toBe(originalHtml);
    observer.disconnect();
    expect(addedCount).toBe(0);
    expect(removedCount).toBe(0);
  });

  it.skip('Should not add elements to the diagram when moving inside a "node" element and then back out', () => {
    // ARRANGE
    const wrapper = render(<SankeyChart data={data()} height={500} width={800} />);
    let addedCount = 0;
    let removedCount = 0;
    const observer = new MutationObserver(mutations => {
      mutations.forEach((mutation: MutationRecord) => {
        addedCount += mutation.addedNodes.length;
        removedCount += mutation.removedNodes.length;
      });
    });
    observer.observe(wrapper.container.ownerDocument.body, {
      childList: true,
      attributes: true,
      characterData: true,
      subtree: true,
    });
    const originalHtml = wrapper.container.innerHTML;
    // ACT
    // The following finds the second "rect" within the diagram, which happens to be within the "nodes" collection.
    const rects = wrapper.container.querySelectorAll('rect');
    fireEvent.mouseEnter(rects[1]);
    fireEvent.mouseMove(rects[1]);
    fireEvent.mouseLeave(rects[1]);

    // ASSERT
    const finalHtml = wrapper.container.innerHTML;
    expect(finalHtml).toBe(originalHtml);
    observer.disconnect();
    expect(addedCount).toBe(0);
    expect(removedCount).toBe(0);
  });
});

describe('SankeyChart - Min Height of Node Test', () => {
  it('renders Sankey correctly on providing height less than onepercent of total height', () => {
    const onepercentheightdata: ChartProps = {
      chartTitle: 'Sankey Chart',
      SankeyChartData: {
        nodes: [
          { nodeId: 0, name: 'node0', color: '#0078D4' },
          { nodeId: 1, name: 'node1', color: '#0078D4' },
          { nodeId: 2, name: 'node2', color: '#0078D4' },
          { nodeId: 3, name: 'node3', color: '#0078D4' },
          { nodeId: 4, name: 'node4', color: '#0078D4' },
          { nodeId: 5, name: 'node5', color: '#0078D4' },
          { nodeId: 6, name: 'node6', color: '#E3008C' },
          { nodeId: 7, name: 'node7', color: '#E3008C' },
        ],
        links: [
          { source: 0, target: 6, value: 5 },
          { source: 1, target: 6, value: 5 },
          { source: 2, target: 6, value: 5 },
          { source: 3, target: 6, value: 5 },
          { source: 4, target: 7, value: 900 },
          { source: 5, target: 7, value: 80 },
        ],
      },
    };
    const component = render(<SankeyChart data={onepercentheightdata} height={400} width={912} />);
    expect(component).toMatchSnapshot();
  });

  it('renders Sankey correctly on providing height less than onepercent of total height for two columns', () => {
    // ARRANGE
    // This chart has 4 nodes: 2 in each of 2 columns.
    // In each column, there is a large node and a tiny node.
    // The tiny node is valued at 1, and the large node is valued at 10000.
    // This creates a huge disparity in the height of the nodes in each column.
    // The final appearance should show a small node, and should render values for the nodes
    // which match the original values.
    const onepercentheightdata: ChartProps = {
      chartTitle: 'Sankey Chart',
      SankeyChartData: {
        nodes: [
          { nodeId: 0, name: 'Large Source' },
          { nodeId: 1, name: 'Tiny Source' },
          { nodeId: 2, name: 'Large Target' },
          { nodeId: 3, name: 'Tiny Target' },
        ],
        links: [
          { source: 0, target: 2, value: 10000 },
          { source: 1, target: 2, value: 1 },
          { source: 0, target: 3, value: 1 },
          { source: 1, target: 3, value: 1 },
        ],
      },
    };
    // ACT
    const component = render(<SankeyChart data={onepercentheightdata} height={400} width={912} />);
    // ASSERT
    expect(component).toMatchSnapshot();
  });
});

describe('SankeyChart - node ID prototype pollution hardening', () => {
  const magicKeys = ['__proto__', 'constructor', 'prototype'];
  const pollutionKey = 'sankeyPrototypePollutionTarget';

  beforeEach(sharedBeforeEach);

  afterEach(() => {
    delete (Object.prototype as Record<string, unknown>)[pollutionKey];
    delete (Object as unknown as Record<string, unknown>)[pollutionKey];
  });

  it.each(magicKeys)('renders safely when the source node ID is "%s"', sourceId => {
    const maliciousData: ChartProps = {
      chartTitle: 'Sankey Chart',
      SankeyChartData: {
        nodes: [
          { nodeId: sourceId, name: 'Source' },
          { nodeId: pollutionKey, name: 'Target' },
        ],
        links: [{ source: 0, target: 1, value: 1 }],
      },
    };

    expect(() => render(<SankeyChart data={maliciousData} width={820} height={412} />)).not.toThrow();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, pollutionKey)).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(Object, pollutionKey)).toBe(false);
  });

  it.each(magicKeys)('renders safely when the target node ID is "%s"', targetId => {
    const maliciousData: ChartProps = {
      chartTitle: 'Sankey Chart',
      SankeyChartData: {
        nodes: [
          { nodeId: 'source', name: 'Source' },
          { nodeId: targetId, name: 'Target' },
        ],
        links: [{ source: 0, target: 1, value: 1 }],
      },
    };

    expect(() => render(<SankeyChart data={maliciousData} width={820} height={412} />)).not.toThrow();
  });

  it('does not pollute Object.prototype during server rendering', () => {
    const maliciousData: ChartProps = {
      chartTitle: 'Sankey Chart',
      SankeyChartData: {
        nodes: [
          { nodeId: '__proto__', name: 'Source' },
          { nodeId: pollutionKey, name: 'Target' },
        ],
        links: [{ source: 0, target: 1, value: 1 }],
      },
    };

    try {
      renderToStaticMarkup(<SankeyChart data={maliciousData} width={820} height={412} />);
    } catch {
      // SankeyChart currently accesses browser-only APIs after processing link values.
    }

    expect(Object.prototype.hasOwnProperty.call(Object.prototype, pollutionKey)).toBe(false);
  });
});

describe('SankeyChart - keyboard navigation', () => {
  beforeEach(sharedBeforeEach);

  it('puts every node and link in an arrow navigation group for both pairs of arrow keys', () => {
    // Grid navigation skips nodes and links here. See the comment above the chart wrapper in SankeyChart.tsx.
    const BothAxesGroup = () => <div data-testid="both-axes-group" {...useArrowNavigationGroup({ axis: 'both' })} />;
    const { nodes, links } = data().SankeyChartData!;
    const { container } = render(
      <>
        <SankeyChart data={data()} />
        <BothAxesGroup />
      </>,
    );
    const chartWrapper = getByClass(container, /fui-sc__chartWrapper/)[0];
    expect(chartWrapper.querySelectorAll('[tabindex="0"]')).toHaveLength(nodes.length + links.length);
    expect(chartWrapper.getAttribute('data-tabster')).toBe(
      screen.getByTestId('both-axes-group').getAttribute('data-tabster'),
    );
  });
});
