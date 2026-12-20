import { snapshot } from './snapshot';

describe('snapshot', () => {
  it('restores declarations with their priority, and attributes', () => {
    const element = document.createElement('div');
    element.style.setProperty('top', '1px', 'important');
    element.setAttribute('data-placement', 'consumer');
    const [recordStyles, restoreStyles] = snapshot(element);
    const [recordAttributes, restoreAttributes] = snapshot(element, true);

    recordStyles(['top', 'left'], () => {
      element.style.top = '5px';
      element.style.left = '6px';
    });
    recordAttributes(['data-placement', 'data-popper-escaped'], () => {
      element.setAttribute('data-placement', 'below');
      element.setAttribute('data-popper-escaped', '');
    });
    restoreStyles();
    restoreAttributes();

    expect(element.style.top).toBe('1px');
    expect(element.style.getPropertyPriority('top')).toBe('important');
    expect(element.style.left).toBe('');
    expect(element.getAttribute('data-placement')).toBe('consumer');
    expect(element.hasAttribute('data-popper-escaped')).toBe(false);
  });

  it('keeps what was changed since the last write, and what was never written', () => {
    const element = document.createElement('div');
    element.style.margin = '3px';
    const [record, restore] = snapshot(element);

    record(['margin-top', 'margin-left', 'position'], () => {
      element.style.margin = '0px';
      element.style.position = 'fixed';
    });
    // e.g. a consumer `style` that changes in the same commit as the positioning
    element.style.marginTop = '5px';
    element.style.transform = 'scale(2)';
    restore();

    expect(element.style.marginTop).toBe('5px');
    expect(element.style.marginLeft).toBe('3px');
    expect(element.style.position).toBe('');
    expect(element.style.transform).toBe('scale(2)');
  });

  it('restores the value before the first write once the last write is unchanged', () => {
    const element = document.createElement('div');
    element.style.maxHeight = '600px';
    const [record, restore] = snapshot(element);

    record(['max-height'], () => (element.style.maxHeight = '300px'));
    // e.g. an update that clears the sizing before it measures, and stops positioning meanwhile
    record(['max-height'], () => (element.style.maxHeight = ''));
    restore();

    expect(element.style.maxHeight).toBe('600px');
  });

  it('returns the result of the write', () => {
    const [record] = snapshot(document.createElement('div'));

    expect(record([], () => 'result')).toBe('result');
  });
});
