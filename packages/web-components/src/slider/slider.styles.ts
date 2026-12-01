import { css } from '@microsoft/fast-element';
import { nativeDisabledState } from '../styles/states/index.js';
import {
  borderRadiusCircular,
  borderRadiusMedium,
  borderRadiusSmall,
  colorCompoundBrandBackground,
  colorCompoundBrandBackgroundHover,
  colorCompoundBrandBackgroundPressed,
  colorNeutralBackground1,
  colorNeutralBackgroundDisabled,
  colorNeutralForegroundDisabled,
  colorNeutralStroke1,
  colorNeutralStrokeAccessible,
  colorStrokeFocus1,
  colorStrokeFocus2,
} from '../theme/design-tokens.js';
import { display } from '../utils/display.js';

/**
 * Slider styles
 * @public
 */
export const styles = css`
  ${display('inline-block')}

  :host {
    --_thumb-size: 20px;
    --_track-size: 4px;
    --_rail-color: ${colorCompoundBrandBackground};
    --_track-color: ${colorNeutralStrokeAccessible};
    --_slider-direction: 90deg;
    --_border-radius: ${borderRadiusMedium};
    --_slider-min: 0;

    position: relative;
    box-sizing: border-box;
    outline: none;
    user-select: none;
    inline-size: 120px;
    min-inline-size: 120px;
    block-size: 32px;
    min-block-size: 32px;
    padding-inline: calc(var(--_thumb-size) / 2);
  }

  :host(:hover) {
    --_rail-color: ${colorCompoundBrandBackgroundHover};
  }

  :host(:active) {
    --_rail-color: ${colorCompoundBrandBackgroundPressed};
  }

  :host(${nativeDisabledState}) {
    --_rail-color: ${colorNeutralForegroundDisabled};
    --_track-color: ${colorNeutralBackgroundDisabled};
  }

  :host(:dir(rtl)) {
    --_slider-direction: -90deg;
  }

  :host([size='small']) {
    --_thumb-size: 16px;
    --_track-size: 2px;
    --_border-radius: ${borderRadiusSmall};
  }

  :host([orientation='vertical']) {
    writing-mode: vertical-lr;
    direction: rtl;
    --_slider-direction: 0deg;
  }

  :host(:not([slot='input'])) .control:focus-visible {
    box-shadow: 0 0 0 2pt ${colorStrokeFocus2};
    outline: 1px solid ${colorStrokeFocus1};
  }

  .control {
    display: block;
    appearance: none;
    inline-size: calc(100% + var(--_thumb-size));
    block-size: 100%;
    margin: 0;
    margin-inline: calc(var(--_thumb-size) / -2);
    padding: 0;
    border: 0;
    background: transparent;
    outline: none;
    cursor: pointer;
    writing-mode: inherit;
    direction: inherit;
    touch-action: none;
  }

  .control:disabled {
    cursor: default;
  }

  .control::-webkit-slider-thumb {
    appearance: none;
    inline-size: var(--_thumb-size);
    block-size: var(--_thumb-size);
    opacity: 0;
  }

  .control::-moz-range-thumb {
    inline-size: var(--_thumb-size);
    block-size: var(--_thumb-size);
    border: 0;
    opacity: 0;
  }

  .control::-webkit-slider-runnable-track {
    background: transparent;
  }

  .control::-moz-range-track {
    background: transparent;
  }

  .track {
    --_slider-value: var(--_slider-min);
    --_slider-max: 100;
    --_slider-step: 1;
    /* Only the minimum is reachable when the range is shorter than a step. */
    --_slider-range: max(var(--_slider-step), calc(var(--_slider-max) - var(--_slider-min)));
    --_slider-progress: calc((var(--_slider-value) - var(--_slider-min)) / var(--_slider-range) * 100%);
    --_step-rate: calc(var(--_slider-step) / var(--_slider-range) * 100%);
    container-type: inline-size;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    position: absolute;
    inset-inline: 0;
    inset-block-start: 50%;
    block-size: var(--_track-size);
    translate: 0 -50%;
    border-radius: var(--_border-radius);
    pointer-events: none;
    forced-color-adjust: none;
    background: linear-gradient(
      var(--_slider-direction),
      var(--_rail-color) var(--_slider-progress),
      var(--_track-color) var(--_slider-progress)
    );
  }

  @supports (--foo: attr(data-value type(<number>), 0)) {
    :host {
      --_slider-min: attr(min type(<number>), 0);
    }

    .track {
      --_slider-value: attr(data-value type(<number>), var(--_slider-min));
      --_slider-max: attr(data-max type(<number>), 100);
      --_slider-step: attr(data-step type(<number>), 1);
    }
  }

  :host([orientation='vertical']) .track {
    translate: -50% 0;
  }

  :host([step]) .track::after {
    content: '';
    position: absolute;
    inset: 0;
    inset-inline: calc(var(--_thumb-size) / 2);
    border-radius: inherit;
    clip-path: inset(0 1px);
    background: repeating-linear-gradient(
      var(--_slider-direction),
      transparent 0%,
      transparent calc(var(--_step-rate) - 1px),
      ${colorNeutralBackground1} calc(var(--_step-rate) - 1px),
      ${colorNeutralBackground1} var(--_step-rate)
    );
  }

  :host([orientation='vertical']) .track::after {
    clip-path: inset(1px 0);
  }

  .thumb-container {
    --_thumb-offset: calc((100cqi - 100%) * (var(--_slider-value) - var(--_slider-min)) / var(--_slider-range));
    grid-area: 1 / 1;
    justify-self: start;
    align-self: center;
    translate: var(--_thumb-offset) 0;
    z-index: 1;
  }

  :host(:dir(rtl)) .thumb-container {
    translate: calc(-1 * var(--_thumb-offset)) 0;
  }

  :host([orientation='vertical']) .thumb-container {
    translate: 0 calc(-1 * var(--_thumb-offset));
  }

  .thumb {
    inline-size: var(--_thumb-size);
    block-size: var(--_thumb-size);
    border-radius: ${borderRadiusCircular};
    box-shadow: 0 0 0 calc(var(--_thumb-size) * 0.2) ${colorNeutralBackground1} inset;
    border: calc(var(--_thumb-size) * 0.05) solid ${colorNeutralStroke1};
    box-sizing: border-box;
    background: var(--_rail-color);
    forced-color-adjust: none;
  }

  @media (forced-colors: active) {
    :host,
    :host(:hover),
    :host(:active) {
      --_rail-color: Highlight;
      --_track-color: WindowText;
    }

    :host(${nativeDisabledState}) {
      --_rail-color: GrayText;
      --_track-color: GrayText;
    }

    .thumb {
      background: ButtonText;
    }
  }
`;
