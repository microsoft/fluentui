import {
  createComputePosition,
  createPositionManagerBase,
  flipFeature,
  shiftFeature,
} from '@fluentui/react-positioning';

console.log(createPositionManagerBase, createComputePosition([flipFeature, shiftFeature]));

export default {
  name: 'createPositionManagerBase + createComputePosition (flip, shift)',
};
