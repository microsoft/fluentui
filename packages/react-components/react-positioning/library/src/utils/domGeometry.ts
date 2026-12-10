// Re-exports the geometry modules, which can be imported directly to bundle only what is used
export {
  getBounds,
  getDocument,
  getRoot,
  getStyle,
  getVisualOffsets,
  getWindow,
  isSet,
  isWebKit,
  NO_OFFSET,
  px,
  rect,
  setInlineStyle,
} from './geometry/domHelpers';
export type { Scale } from './geometry/domHelpers';
export { getClientRect, getDimensions, getScale } from './geometry/dimensions';
export {
  findAncestor,
  getPhysicalParent,
  getScrollAncestors,
  isContainingBlock,
  isTopLayer,
} from './geometry/ancestors';
export { convertWindowRect, getCoordinateSpace, getOffsetParent, getReferenceRect } from './geometry/coordinateSpace';
export type { CoordinateSpace } from './geometry/coordinateSpace';
export { getClippingRect, intersect } from './geometry/clipping';
