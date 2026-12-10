import type { PositionManager } from './types';
import { computePosition } from './utils/computePosition';
import { createPositionManagerBase } from './createPositionManagerBase';
import type { PositionManagerBaseOptions } from './createPositionManagerBase';

/** @internal */
export type PositionManagerOptions = Omit<PositionManagerBaseOptions, 'compute'>;

/**
 * @internal
 * @returns manager that handles positioning out of the react lifecycle, with all positioning features
 */
export function createPositionManager(managerOptions: PositionManagerOptions): PositionManager {
  return createPositionManagerBase({ compute: computePosition, ...managerOptions });
}
