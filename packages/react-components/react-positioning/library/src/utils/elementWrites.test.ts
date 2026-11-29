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

  it('restores what previous writers wrote and the current one did not rewrite, unless it was changed since', () => {
    const element = document.createElement('div');
    element.style.cssText = 'transform:scale(1);width:5px';
    element.setAttribute('data-popper-escaped', 'consumer');
    const previous = createElementWriter(element);
    previous.setStyle('margin', '0px');
    previous.setStyle('transform', 'translate(1px, 2px)');
    previous.setStyle('--fui-match-target-size', '10px');
    previous.setStyle('width', 'var(--fui-match-target-size)');
    previous.setStyle('opacity', '0.5');
    previous.setAttribute('data-popper-escaped', '');
    element.style.opacity = '1';
    const writer = createElementWriter(element);

    writer.setStyle('margin', '0px');
    writer.setDefaultStyle('width', '20px');
    writer.releasePrevious();

    expect(element.style.margin).toBe('0px');
    expect(element.style.width).toBe('20px');
    expect(element.style.transform).toBe('scale(1)');
    expect(element.style.getPropertyValue('--fui-match-target-size')).toBe('');
    expect(element.style.opacity).toBe('1');
    expect(element.getAttribute('data-popper-escaped')).toBe('consumer');

    releasePositioningContainer(element);
    expect(element.style.getPropertyValue('margin')).toBe('');
    expect(element.style.width).toBe('5px');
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

  it('keeps what previous writers wrote that the current one is going to rewrite', () => {
    const element = document.createElement('div');
    const previous = createElementWriter(element);
    previous.setStyle('width', '10px');
    previous.setStyle('transform', 'translate(1px, 2px)');
    previous.setAttribute('data-popper-placement', 'top');

    createElementWriter(element).releasePrevious(['transform', 'data-popper-placement']);

    expect(element.style.width).toBe('');
    expect(element.style.transform).toBe('translate(1px, 2px)');
    expect(element.getAttribute('data-popper-placement')).toBe('top');
  });

  it.each([
    ['var(--size)', 'var(--size)'],
    ['100px', '200px'],
  ])('keeps a previous write of %s only if it has the kept value', (written, expected) => {
    const element = document.createElement('div');
    element.style.width = '200px';
    createElementWriter(element).setStyle('width', written);

    createElementWriter(element).releasePrevious([['width', 'var(--size)']]);

    expect(element.style.width).toBe(expected);
  });

  it('does not write with a stopped writer, nor take over what others wrote', () => {
    const element = document.createElement('div');
    const stopped = createElementWriter(element);
    const writer = createElementWriter(element);
    writer.setStyle('top', '10px');
    stopped.stop();

    stopped.setStyle('top', '20px');
    stopped.setAttribute('data-popper-placement', 'top');
    writer.releasePrevious();

    expect(element.style.top).toBe('10px');
    expect(element.hasAttribute('data-popper-placement')).toBe(false);
  });
});
