import type { ElementViewTemplate } from '@microsoft/fast-element';
import { html, ref } from '@microsoft/fast-element';
import { staticallyCompose } from '../utils/template-helpers.js';
import type { Slider } from './slider.js';
import type { SliderOptions } from './slider.options.js';

export function sliderTemplate<T extends Slider>(options: SliderOptions = {}): ElementViewTemplate<T> {
  return html<T>`
    <template @click="${x => x.clickHandler()}">
      <input
        ${ref('control')}
        class="control"
        type="range"
        min="${x => x.min}"
        max="${x => x.max}"
        step="${x => x.step}"
        aria-orientation="${x => x.orientation}"
        :value="${x => x.value}"
        ?disabled="${x => x.controlDisabled}"
        @input="${(x, c) => x.controlInputHandler(c.event)}"
        @change="${(x, c) => x.controlChangeHandler(c.event)}"
      />
      <div ${ref('track')} part="track-container" class="track" aria-hidden="true">
        <div ${ref('thumb')} part="thumb-container" class="thumb-container">
          <slot name="thumb">${staticallyCompose(options.thumb)}</slot>
        </div>
      </div>
    </template>
  `;
}

export const template: ElementViewTemplate<Slider> = sliderTemplate({
  thumb: `<div class="thumb"></div>`,
});
