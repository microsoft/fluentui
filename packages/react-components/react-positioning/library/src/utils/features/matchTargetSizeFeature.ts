import { px } from '../geometry/domHelpers';
import type { PositioningFeature } from './types';

/**
 * Sets the width of the container to the width of the target (`matchTargetSize: 'width'`) with the
 * `--fui-match-target-size` CSS variable, unless the container has an inline width.
 * @internal
 */
export const matchTargetSizeFeature: PositioningFeature = ({ options }) => {
  let matchWidth = options.matchTargetSize;
  return {
    base: context => {
      const { reference, floating, container, setStyle, resetsLeft } = context;
      if (matchWidth && reference.width !== floating.width) {
        const property = '--fui-match-target-size';
        setStyle(property, px(reference.width));
        if (!container.style.width) {
          setStyle('width', `var(${property})`);
        }
        matchWidth = undefined;
        if (resetsLeft) {
          context.remeasure();
          return true;
        }
      }
    },
  };
};
