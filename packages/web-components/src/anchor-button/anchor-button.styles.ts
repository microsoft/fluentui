import { css } from '@microsoft/fast-element';
import { createBaseButtonStyles } from '../button/button.styles.js';
import { focusVisibleState } from '../styles/states/index.js';
import type { AnchorButton } from './anchor-button.js';

/**
 * Styles for the {@link AnchorButton} component.
 *
 * @public
 */
export const styles = css`
  ${createBaseButtonStyles(`:is(:not(:defined):focus-within, ${focusVisibleState})`)}

  a {
    display: inherit;
    align-items: inherit;
    justify-content: inherit;
    color: inherit;
    text-decoration: inherit;
    outline-style: none;
  }

  a::after {
    content: '';
    inset: 0;
    position: absolute;
  }

  @media (forced-colors: active) {
    :host {
      border-color: LinkText;
      color: LinkText;
    }
  }
`;
