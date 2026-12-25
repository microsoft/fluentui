import { ArrowDown, ArrowUp } from '@fluentui/keyboard-keys';
import { isTextField, usesArrowKey } from './textFieldKeys';

const create = (html: string) => {
  const container = document.createElement('div');
  container.innerHTML = html;
  return container.firstElementChild as HTMLElement;
};

describe('isTextField', () => {
  it.each(['<input />', '<input type="number" />', '<textarea></textarea>', '<div contenteditable="true"></div>'])(
    'is true for %s',
    html => {
      expect(isTextField(create(html))).toBe(true);
    },
  );

  it.each(['<input type="checkbox" />', '<input type="range" />', '<button></button>', '<select></select>'])(
    'is false for %s',
    html => {
      expect(isTextField(create(html))).toBe(false);
    },
  );
});

describe('usesArrowKey', () => {
  it.each([
    ['ArrowUp at the start', ArrowUp, 0, 0, false],
    ['ArrowUp in the middle', ArrowUp, 2, 2, true],
    ['ArrowUp with a selection from the start', ArrowUp, 0, 2, true],
    ['ArrowDown at the start', ArrowDown, 0, 0, true],
    ['ArrowDown at the end', ArrowDown, 5, 5, false],
    ['ArrowDown with a selection to the end', ArrowDown, 2, 5, true],
  ])('%s of the text', (_, key, start, end, expected) => {
    const field = create('<textarea>hello</textarea>') as HTMLTextAreaElement;
    field.setSelectionRange(start, end);
    expect(usesArrowKey(field, key)).toBe(expected);
  });

  it.each([
    '<select></select>',
    '<input type="range" />',
    '<input type="number" value="1" />',
    '<div contenteditable="true"></div>',
  ])('is true for %s', html => {
    expect(usesArrowKey(create(html), ArrowDown)).toBe(true);
  });

  it.each(['<button></button>', '<input type="email" value="a@b" />'])('is false for %s', html => {
    expect(usesArrowKey(create(html), ArrowDown)).toBe(false);
  });
});
