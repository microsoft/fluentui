import { isTextField, needsArrowKeys } from './textFieldKeys';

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

it('knows an element that is editable because of its parent', () => {
  // jsdom does not have isContentEditable
  const element = Object.assign(create('<span tabindex="0"></span>'), { isContentEditable: true });
  expect(isTextField(element)).toBe(true);
  expect(needsArrowKeys(element)).toBe(true);
});

describe('needsArrowKeys', () => {
  it.each([
    '<input />',
    '<textarea></textarea>',
    '<input type="number" />',
    '<input type="range" />',
    '<input type="radio" />',
    '<select></select>',
    '<button role="combobox"></button>',
    '<div contenteditable="true"></div>',
  ])('is true for %s', html => {
    expect(needsArrowKeys(create(html))).toBe(true);
  });

  it.each(['<button></button>', '<input type="checkbox" />'])('is false for %s', html => {
    expect(needsArrowKeys(create(html))).toBe(false);
  });
});
