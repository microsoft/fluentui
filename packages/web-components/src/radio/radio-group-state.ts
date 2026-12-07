import type { BaseRadioGroup } from '../radio-group/radio-group.base.js';
import type { Radio } from './radio.js';

const checkedUpdates = new WeakSet<Radio>();
const connectingRadios = new WeakSet<Radio>();
const disabledUpdates = new WeakSet<Radio>();
const connectingGroups = new WeakSet<BaseRadioGroup>();

/**
 * Updates a radio's checked state as part of a group-owned transaction.
 *
 * @internal
 */
export function setCheckedFromGroup(radio: Radio, checked: boolean): void {
  checkedUpdates.add(radio);
  try {
    radio.checked = checked;
  } finally {
    checkedUpdates.delete(radio);
  }
}

/**
 * Updates a radio's disabled state as part of a group-owned transaction.
 *
 * @internal
 */
export function setDisabledFromGroup(radio: Radio, disabled: boolean): void {
  disabledUpdates.add(radio);
  try {
    radio.disabled = disabled;
  } finally {
    disabledUpdates.delete(radio);
  }
}

/**
 * Runs a radio's connection callback without allowing it to re-enter group validity.
 *
 * @internal
 */
export function runRadioConnection(radio: Radio, callback: () => void): void {
  connectingRadios.add(radio);
  try {
    callback();
  } finally {
    connectingRadios.delete(radio);
  }
}

/**
 * @internal
 */
export function isRadioGroupUpdate(radio: Radio): boolean {
  return checkedUpdates.has(radio) || disabledUpdates.has(radio);
}

/**
 * @internal
 */
export function isRadioConnecting(radio: Radio): boolean {
  return connectingRadios.has(radio);
}

/**
 * @internal
 */
export function beginRadioGroupConnection(group: BaseRadioGroup): void {
  connectingGroups.add(group);
}

/**
 * @internal
 */
export function endRadioGroupConnection(group: BaseRadioGroup): void {
  connectingGroups.delete(group);
}

/**
 * @internal
 */
export function isRadioGroupConnecting(group: BaseRadioGroup): boolean {
  return connectingGroups.has(group);
}
