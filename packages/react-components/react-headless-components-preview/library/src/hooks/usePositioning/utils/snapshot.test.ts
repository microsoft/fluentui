import { snapshot } from './snapshot';

describe('snapshot', () => {
  it('restores declarations with their priority and attributes', () => {
    const element = document.createElement('div');
    element.style.setProperty('top', '1px', 'important');
    element.setAttribute('data-placement', 'consumer');
    const [, restore] = snapshot(element, ['top', 'left'], ['data-placement', 'data-popper-escaped']);

    element.style.top = '5px';
    element.style.left = '6px';
    element.setAttribute('data-placement', 'below');
    element.setAttribute('data-popper-escaped', '');
    restore();

    expect(element.style.top).toBe('1px');
    expect(element.style.getPropertyPriority('top')).toBe('important');
    expect(element.style.left).toBe('');
    expect(element.getAttribute('data-placement')).toBe('consumer');
    expect(element.hasAttribute('data-popper-escaped')).toBe(false);
  });

  it('keeps what was changed since the writes were recorded', () => {
    const element = document.createElement('div');
    element.style.margin = '3px';
    const [record, restore] = snapshot(element, ['margin-top', 'position'], ['data-placement']);

    element.style.margin = '0px';
    element.style.position = 'fixed';
    element.setAttribute('data-placement', 'below');
    record();
    // e.g. a consumer `style` that changes in the same commit as the positioning
    element.style.marginTop = '5px';
    element.setAttribute('data-placement', 'consumer');
    restore();

    expect(element.style.marginTop).toBe('5px');
    expect(element.style.position).toBe('');
    expect(element.getAttribute('data-placement')).toBe('consumer');
  });

  it('restores what an update cleared after the writes were recorded', () => {
    const element = document.createElement('div');
    element.style.height = '600px';
    const [record, restore] = snapshot(element, ['height', 'max-height'], []);

    element.style.height = '';
    element.style.maxHeight = '300px';
    record();
    // The next update clears the sizing before it measures, and stops positioning meanwhile
    element.style.maxHeight = '';
    restore();

    expect(element.style.height).toBe('600px');
    expect(element.style.maxHeight).toBe('');
  });
});
