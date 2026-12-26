import * as React from 'react';
import userEvent from '@testing-library/user-event';
import type { RenderResult } from '@testing-library/react';
import { render, fireEvent, screen } from '@testing-library/react';
import { SearchBox } from './SearchBox';
import { isConformant } from '../../testing/isConformant';
import { resetIdsForTests } from '@fluentui/react-utilities';
import { searchBoxClassNames } from './useSearchBoxStyles.styles';
import type { ExtractSlotProps, SlotRenderFunction } from '@fluentui/react-utilities';
import type { SearchBoxSlots } from './SearchBox.types';

function getSearchBox(): HTMLInputElement {
  return screen.getByRole('searchbox') as HTMLInputElement;
}

describe('SearchBox', () => {
  beforeEach(() => {
    resetIdsForTests();
  });

  let renderedComponent: RenderResult | undefined;

  afterEach(() => {
    if (renderedComponent) {
      renderedComponent.unmount();
      renderedComponent = undefined;
    }
  });

  isConformant({
    Component: SearchBox,
    displayName: 'SearchBox',
    primarySlot: 'input',
    testOptions: {
      'has-static-classnames': [
        {
          props: {
            contentBefore: 'Test ContentBefore',
            contentAfter: 'Test ContentAfter',
            dismiss: 'Test Dismiss',
          },
          expectedClassNames: {
            root: searchBoxClassNames.root,
            contentAfter: searchBoxClassNames.contentAfter,
            dismiss: searchBoxClassNames.dismiss,
          },
        },
      ],
      'consistent-callback-args': {
        legacyCallbacks: ['onChange'],
      },
    },
  });

  it('renders a default state', () => {
    const result = render(<SearchBox />);
    expect(result.container).toMatchSnapshot();
  });

  // Tests from Input, added here since they were reimplemented for SearchBox
  it('respects value', () => {
    renderedComponent = render(<SearchBox value="hello" />);
    expect(getSearchBox().value).toEqual('hello');
  });

  it('respects updates to value', () => {
    renderedComponent = render(<SearchBox value="hello" />);
    expect(getSearchBox().value).toEqual('hello');

    renderedComponent.rerender(<SearchBox value="world" />);
    expect(getSearchBox().value).toEqual('world');
  });

  it('respects defaultValue', () => {
    renderedComponent = render(<SearchBox defaultValue="hello" />);
    expect(getSearchBox().value).toEqual('hello');
  });

  it('ignores updates to defaultValue', () => {
    renderedComponent = render(<SearchBox defaultValue="hello" />);
    expect(getSearchBox().value).toEqual('hello');

    renderedComponent.rerender(<SearchBox defaultValue="world" />);
    expect(getSearchBox().value).toEqual('hello');
  });

  it('prefers value over defaultValue', () => {
    renderedComponent = render(<SearchBox value="hello" defaultValue="world" />);
    expect(getSearchBox().value).toEqual('hello');
  });

  it('with value, calls onChange but does not update on text entry', () => {
    const onChange = jest.fn();
    renderedComponent = render(<SearchBox value="hello" onChange={onChange} />);
    const searchBox = getSearchBox();
    fireEvent.change(searchBox, { target: { value: 'world' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][1]).toEqual({ value: 'world' });
    expect(searchBox.value).toBe('hello');
  });

  it('with defaultValue, calls onChange and updates value on text entry', () => {
    const onChange = jest.fn();
    renderedComponent = render(<SearchBox defaultValue="hello" onChange={onChange} />);
    const searchBox = getSearchBox();
    fireEvent.change(searchBox, { target: { value: 'world' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][1]).toEqual({ value: 'world' });
    expect(searchBox.value).toBe('world');
  });

  it('does not call onChange when value prop updates', () => {
    const onChange = jest.fn();
    renderedComponent = render(<SearchBox value="hello" onChange={onChange} />);
    renderedComponent.rerender(<SearchBox value="world" onChange={onChange} />);
    expect(onChange).toHaveBeenCalledTimes(0);
  });

  it('clears value when dismiss is clicked', () => {
    const onClick = jest.fn();
    renderedComponent = render(<SearchBox defaultValue="hello" dismiss={{ onClick }} />);

    userEvent.click(renderedComponent.getByRole('button'));
    expect(getSearchBox().value).toBe('');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('invokes `onChange` when the dismiss button is clicked', () => {
    const onChange = jest.fn();
    renderedComponent = render(<SearchBox defaultValue="hello" onChange={onChange} />);

    userEvent.click(renderedComponent.getByRole('button'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ value: '' }));
  });

  it.each([
    ['disabled', { disabled: true }],
    ['readOnly', { readOnly: true }],
    ['input.disabled', { input: { disabled: true } }],
    ['input.readOnly', { input: { readOnly: true } }],
  ])('does not clear the value when %s', (_, props) => {
    const onChange = jest.fn();
    const onClick = jest.fn();
    renderedComponent = render(<SearchBox defaultValue="hello" onChange={onChange} dismiss={{ onClick }} {...props} />);
    const dismiss = renderedComponent.getByRole('button');

    expect(dismiss.getAttribute('aria-disabled')).toBe('true');

    fireEvent.click(dismiss);
    expect(getSearchBox().value).toBe('hello');
    expect(onChange).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not set aria-disabled on the dismiss button when the value can be cleared', () => {
    renderedComponent = render(<SearchBox defaultValue="hello" />);
    expect(renderedComponent.getByRole('button').hasAttribute('aria-disabled')).toBe(false);
  });

  it('keeps contentAfter collapsed on focus while the value is empty and it has no content', () => {
    renderedComponent = render(<SearchBox />);
    userEvent.click(getSearchBox());

    const contentAfter = renderedComponent.container.querySelector<HTMLElement>(`.${searchBoxClassNames.contentAfter}`);
    expect(getComputedStyle(contentAfter!).overflow).toBe('hidden');
  });

  it('keeps contentAfter collapsed on focus when the dismiss button is turned off and it has no content', () => {
    renderedComponent = render(<SearchBox defaultValue="hello" dismiss={null} />);
    userEvent.click(getSearchBox());

    const contentAfter = renderedComponent.container.querySelector<HTMLElement>(`.${searchBoxClassNames.contentAfter}`);
    expect(getComputedStyle(contentAfter!).overflow).toBe('hidden');
  });

  it.each([
    ['an empty string', ''],
    ['false', false],
    ['true', true],
    ['an empty array', []],
    ['an array that renders nothing', [null, false, '']],
  ])('keeps contentAfter collapsed on focus while the value is empty and its children are %s', (_, children) => {
    renderedComponent = render(<SearchBox contentAfter={{ children }} />);
    userEvent.click(getSearchBox());

    const contentAfter = renderedComponent.container.querySelector<HTMLElement>(`.${searchBoxClassNames.contentAfter}`);
    expect(getComputedStyle(contentAfter!).overflow).toBe('hidden');
  });

  it('shows contentAfter content on focus while the value is empty', () => {
    renderedComponent = render(<SearchBox contentAfter={<span>After</span>} />);
    userEvent.click(getSearchBox());

    expect(getComputedStyle(renderedComponent.getByText('After').parentElement!).overflow).not.toBe('hidden');
  });

  it('shows a contentAfter of 0 on focus while the value is empty', () => {
    renderedComponent = render(<SearchBox contentAfter={0} />);
    userEvent.click(getSearchBox());

    expect(getComputedStyle(renderedComponent.getByText('0')).overflow).not.toBe('hidden');
  });

  it('shows contentAfter content from a render function on focus while the value is empty', () => {
    const renderContentAfter: SlotRenderFunction<ExtractSlotProps<SearchBoxSlots['contentAfter']>> = (
      Component,
      props,
    ) => <Component {...props}>After</Component>;
    renderedComponent = render(<SearchBox contentAfter={{ children: renderContentAfter }} />);
    userEvent.click(getSearchBox());

    expect(getComputedStyle(renderedComponent.getByText('After')).overflow).not.toBe('hidden');
  });
});
