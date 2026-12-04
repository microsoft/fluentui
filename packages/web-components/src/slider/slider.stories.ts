import { html, ref } from '@microsoft/fast-element';
import { type Meta, renderComponent, type StoryArgs, type StoryObj } from '../helpers.stories.js';
import { getStorybookHelpers } from '../../.storybook/wc-toolkit-helpers.js';
import { SliderOrientation as SliderSetOrientation, SliderSize as SliderSetSize } from './slider.options.js';
import type { Slider as FluentSlider } from './slider.js';

type Story = StoryObj<FluentSlider>;
const { argTypes } = getStorybookHelpers<FluentSlider>('fluent-slider');

const storyTemplate = html<StoryArgs<FluentSlider>>`
  <fluent-slider
    ?disabled="${story => story.disabled}"
    id="${story => story.id}"
    step="${story => story.step}"
    size="${story => story.size}"
    min="${story => story.min}"
    max="${story => story.max}"
    orientation="${story => story.orientation}"
    value="${story => story.value}"
    slot="${story => story.slot}"
  ></fluent-slider>
`;

export default {
  title: 'Components/Slider',
  render: renderComponent(storyTemplate),
  argTypes,
} as Meta<FluentSlider>;

export const Default: Story = {};

export const SliderInField: Story = {
  render: renderComponent(html`
    <fluent-field label-position="before">
      <label slot="label" for="slider-in-field">Slider</label>
      <fluent-slider slot="input" id="slider-in-field"></fluent-slider>
    </fluent-field>
  `),
};

export const VerticalOrientation: Story = {
  args: {
    orientation: SliderSetOrientation.vertical,
  },
};

export const SmallSize: Story = {
  args: {
    size: SliderSetSize.small,
  },
};

export const MediumSize: Story = {
  args: {
    size: SliderSetSize.medium,
  },
};

export const SliderWithValue: Story = {
  render: renderComponent(html`
    <fluent-field label-position="above">
      <label slot="label" for="slider-with-value">Slider value</label>
      <fluent-slider slot="input" id="slider-with-value" ${ref('slider')}></fluent-slider>
      <fluent-text slot="message" size="200">
        Current value: <output :value="${x => x.slider.value}"></output>
      </fluent-text>
    </fluent-field>
  `),
};

export const MinMax: Story = {
  args: {
    // @ts-expect-error Slider attrs are typed as strings??
    min: 0,
    // @ts-expect-error Slider attrs are typed as strings??
    max: 100,
  },
};

export const SliderSteps: Story = {
  args: {
    // @ts-expect-error Slider attrs are typed as strings??
    step: 10,
  },
};

export const SliderDisabled = {
  args: {
    disabled: true,
  },
};

export const SliderInDisabledFieldset: Story = {
  render: renderComponent(html`
    <fieldset disabled>
      <fluent-field label-position="before">
        <label slot="label" for="slider-in-disabled-fieldset">Slider in disabled fieldset</label>
        <fluent-slider slot="input" id="slider-in-disabled-fieldset"></fluent-slider>
      </fluent-field>
    </fieldset>
  `),
};
