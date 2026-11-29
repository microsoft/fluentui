import { createElementWriter, releasePositioningContainer } from './elementWrites';

describe('releasePositioningContainer', () => {
  it('restores the values from before the first write, unless they were changed since the latest write', () => {
    const element = document.createElement('div');
    element.style.setProperty('max-height', '100px', 'important');
    element.setAttribute('data-popper-placement', 'consumer');
    const writer = createElementWriter(element);

    writer.setStyle('max-height', '10px');
    writer.setStyle('max-height', '20px');
    writer.setStyle('box-sizing', 'border-box');
    writer.setStyle('width', '30px');
    writer.setAttribute('data-popper-placement', 'top');
    writer.setAttribute('data-popper-escaped', '');
    element.style.width = '40px';
    releasePositioningContainer(element);

    expect(element.style.getPropertyValue('max-height')).toBe('100px');
    expect(element.style.getPropertyPriority('max-height')).toBe('important');
    expect(element.style.boxSizing).toBe('');
    expect(element.style.width).toBe('40px');
    expect(element.getAttribute('data-popper-placement')).toBe('consumer');
    expect(element.hasAttribute('data-popper-escaped')).toBe(false);
  });

  it('restores a style that a previous writer wrote, unless it was changed since', () => {
    const element = document.createElement('div');
    element.style.transform = 'scale(1)';
    createElementWriter(element).setStyle('transform', 'translate(1px, 2px)');
    createElementWriter(element).setStyle('opacity', '0.5');
    element.style.opacity = '1';
    const writer = createElementWriter(element);

    writer.restoreStyle('transform');
    writer.restoreStyle('opacity');
    expect(element.style.transform).toBe('scale(1)');
    expect(element.style.opacity).toBe('1');

    element.style.transform = 'scale(2)';
    releasePositioningContainer(element);
    expect(element.style.transform).toBe('scale(2)');
  });

  it('stops the writers of the element, later writers write again', () => {
    const element = document.createElement('div');
    const writer = createElementWriter(element);
    writer.setStyle('top', '10px');
    releasePositioningContainer(element);

    writer.setStyle('top', '20px');
    writer.setAttribute('data-popper-placement', 'top');
    expect(element.style.top).toBe('');
    expect(element.hasAttribute('data-popper-placement')).toBe(false);

    createElementWriter(element).setStyle('top', '30px');
    expect(element.style.top).toBe('30px');
    releasePositioningContainer(element);
    expect(element.style.top).toBe('');
  });
});
