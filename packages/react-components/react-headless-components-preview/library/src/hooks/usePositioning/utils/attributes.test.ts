import { restoreAttribute, writeAttribute } from './attributes';

describe('restoreAttribute', () => {
  it('restores the value before the first write', () => {
    const element = document.createElement('div');
    writeAttribute(element, 'data-placement', 'below');
    writeAttribute(element, 'data-placement', 'above');

    restoreAttribute(element, 'data-placement');

    expect(element.hasAttribute('data-placement')).toBe(false);
  });

  it('restores a value that was changed between two writes', () => {
    const element = document.createElement('div');
    writeAttribute(element, 'data-placement', 'below');
    element.setAttribute('data-placement', 'custom');
    writeAttribute(element, 'data-placement', 'below');

    restoreAttribute(element, 'data-placement');

    expect(element.getAttribute('data-placement')).toBe('custom');
  });

  it('keeps the latest value of another owner that holds the attribute', () => {
    const element = document.createElement('div');
    const first = {};
    const second = {};
    writeAttribute(element, 'data-popper-escaped', '', first);
    writeAttribute(element, 'data-popper-escaped', null, second);

    restoreAttribute(element, 'data-popper-escaped', second);
    expect(element.getAttribute('data-popper-escaped')).toBe('');

    restoreAttribute(element, 'data-popper-escaped', first);
    expect(element.hasAttribute('data-popper-escaped')).toBe(false);
  });
});
