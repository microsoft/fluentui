import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { TagPicker } from './TagPicker';
import { TagPickerControl } from '../TagPickerControl/TagPickerControl';
import { TagPickerInput } from '../TagPickerInput/TagPickerInput';
import { TagPickerList } from '../TagPickerList/TagPickerList';
import { TagPickerOption } from '../TagPickerOption/TagPickerOption';
import { TagPickerButton } from '../TagPickerButton/TagPickerButton';

/**
 * Presses Tab on `target` the way Tabster sees it: a `tabster:movefocus` event is dispatched with the Tab keydown as
 * its related event, and the keydown is stopped before React handles it. This isolates the movefocus handling path.
 */
const pressTabWithTabsterMoveFocus = (target: HTMLElement) => {
  const doc = target.ownerDocument;
  const onKeyDown = (event: KeyboardEvent) => {
    event.stopImmediatePropagation();
    doc.dispatchEvent(new CustomEvent('tabster:movefocus', { cancelable: true, detail: { relatedEvent: event } }));
  };

  doc.addEventListener('keydown', onKeyDown, true);
  try {
    fireEvent.keyDown(target, { key: 'Tab' });
  } finally {
    doc.removeEventListener('keydown', onKeyDown, true);
  }
};

const createTriggerRef = () => React.createRef<HTMLInputElement & HTMLButtonElement>();
type TriggerRef = ReturnType<typeof createTriggerRef>;

describe('TagPicker', () => {
  it.each([
    ['single', 'Enter', true],
    ['single', ' ', true],
    ['single', 'Enter', false],
    ['single', ' ', false],
    ['multiselect', 'Enter', true],
    ['multiselect', ' ', true],
  ] as const)('closes once for %s %s with hasOption=%s', (selectionMode, key, hasOption) => {
    const onOpenChange = jest.fn();
    const onOptionSelect = jest.fn();
    const { getByRole } = render(
      <TagPicker open selectionMode={selectionMode} onOpenChange={onOpenChange} onOptionSelect={onOptionSelect}>
        <TagPickerControl>
          <TagPickerInput />
        </TagPickerControl>
        <TagPickerList>{hasOption && <TagPickerOption value="apple">Apple</TagPickerOption>}</TagPickerList>
      </TagPicker>,
    );
    const input = getByRole('combobox');
    fireEvent.change(input, { target: { value: 'a' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key, code: key === ' ' ? 'Space' : 'Enter' });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0][1].open).toBe(false);
    expect(onOptionSelect).toHaveBeenCalledTimes(hasOption ? 1 : 0);
    expect((input as HTMLInputElement).value).toBe('');
  });

  isConformant({
    Component: TagPicker,
    displayName: 'TagPicker',
    requiredProps: { children: <></> },
    disabledTests: [
      // TagPicker does not render DOM elements
      'component-handles-ref',
      'component-has-root-ref',
      'component-handles-classname',
      'component-has-static-classnames-object',
      // TagPicker does not have own styles
      'make-styles-overrides-win',
    ],
  });

  it('renders a default state', () => {
    const result = render(
      <TagPicker>
        <>Default Picker</>
        <>Default Picker</>
      </TagPicker>,
    );
    expect(result.container).toMatchSnapshot();
  });

  it('does not change expand label if label exists', () => {
    const { getByRole } = render(
      <TagPicker>
        <TagPickerControl
          expandIcon={{ 'aria-label': 'Expand Icon aria-label', 'aria-labelledby': 'Expand Icon aria-labelledby' }}
        >
          <TagPickerInput aria-labelledby="Selected Employees" />
        </TagPickerControl>
        <TagPickerList />
      </TagPicker>,
    );

    const expandButton = getByRole('button');
    expect(expandButton.getAttribute('aria-labelledby')).toContain('Expand Icon aria-label');
    expect(expandButton.getAttribute('aria-labelledby')).toContain('Expand Icon aria-labelledby');
  });

  it('sets expand label if not labelled', () => {
    const { getByRole } = render(
      <TagPicker>
        <TagPickerControl>
          <TagPickerInput aria-labelledby="Selected Employees" />
        </TagPickerControl>
        <TagPickerList />
      </TagPicker>,
    );

    const expandButton = getByRole('button');
    expect(expandButton.getAttribute('aria-labelledby')).toContain('Selected Employees');
  });

  it('sets expand button to disabled when TagPicker is disabled', () => {
    const { getByRole } = render(
      <TagPicker disabled>
        <TagPickerControl>
          <TagPickerInput />
        </TagPickerControl>
        <TagPickerList />
      </TagPicker>,
    );

    const expandButton = getByRole('button');
    expect(expandButton.getAttribute('aria-disabled')).toEqual('true');
  });

  it.each([
    ['TagPickerInput', (ref: TriggerRef) => <TagPickerInput ref={ref} />],
    ['TagPickerButton', (ref: TriggerRef) => <TagPickerButton ref={ref} />],
  ] as const)(
    'selects the active option when Tabster moves focus from an open single-select %s and keeps the consumer ref',
    (_, renderTrigger) => {
      const onOptionSelect = jest.fn();
      const ref = createTriggerRef();
      const { getByRole } = render(
        <TagPicker open selectionMode="single" onOptionSelect={onOptionSelect}>
          <TagPickerControl>{renderTrigger(ref)}</TagPickerControl>
          <TagPickerList>
            <TagPickerOption value="apple">Apple</TagPickerOption>
            <TagPickerOption value="banana">Banana</TagPickerOption>
          </TagPickerList>
        </TagPicker>,
      );
      const trigger = getByRole('combobox');

      expect(ref.current).toBe(trigger);

      pressTabWithTabsterMoveFocus(trigger);

      expect(onOptionSelect).toHaveBeenCalledTimes(1);
      expect(onOptionSelect.mock.calls[0][1]).toMatchObject({ value: 'apple' });
    },
  );
});
