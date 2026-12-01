import {
  claimPositioningContainer,
  createElementWriter,
  getContainerOwners,
  releaseContainerWrites,
  releasePositioningContainer,
  writeContainerAttribute,
  writeContainerStyles,
} from './elementWrites';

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
    previous.stop();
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

  it.each([
    ['margin', '5px', { marginTop: '5px', marginLeft: '5px' }],
    ['margin-top', '7px', { marginTop: '7px', marginLeft: '3px' }],
  ])(
    'restores a %s that was changed to %s between the writes of a replaced writer and a new one',
    (property, value, expected) => {
      const element = document.createElement('div');
      element.style.margin = '3px';
      element.setAttribute('data-popper-placement', 'consumer');
      // The longhands that a browser tracks for `margin`, jsdom doesn't expand shorthands
      const write = (writer: ReturnType<typeof createElementWriter>) =>
        ['margin-top', 'margin-left'].forEach(longhand => writer.setStyle(longhand, '0px'));
      const previous = createElementWriter(element);
      write(previous);
      previous.setAttribute('data-popper-placement', 'top');
      previous.stop();
      element.style.setProperty(property, value);
      element.setAttribute('data-popper-placement', 'edited');

      const writer = createElementWriter(element);
      write(writer);
      writer.setAttribute('data-popper-placement', 'bottom');
      write(writer);
      writer.releasePrevious();
      releasePositioningContainer(element);

      expect({ marginTop: element.style.marginTop, marginLeft: element.style.marginLeft }).toEqual(expected);
      expect(element.getAttribute('data-popper-placement')).toBe('edited');
    },
  );

  it('restores a value that was changed between two writes of a writer', () => {
    const element = document.createElement('div');
    element.style.top = '1px';
    const writer = createElementWriter(element);
    writer.setStyle('top', '10px');
    element.style.top = '2px';
    writer.setStyle('top', '20px');

    releasePositioningContainer(element);

    expect(element.style.top).toBe('2px');
  });

  it('keeps what previous writers wrote that the current one is going to rewrite', () => {
    const element = document.createElement('div');
    const previous = createElementWriter(element);
    previous.setStyle('width', '10px');
    previous.setStyle('transform', 'translate(1px, 2px)');
    previous.setAttribute('data-popper-placement', 'top');
    previous.stop();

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
    const previous = createElementWriter(element);
    previous.setStyle('width', written);
    previous.stop();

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

  it('keeps what writers that were not stopped wrote', () => {
    const element = document.createElement('div');
    element.style.margin = '3px';
    const other = createElementWriter(element);
    const writer = createElementWriter(element);
    other.setStyle('left', '0px');
    writer.setStyle('margin', '0px');
    other.setStyle('margin', '0px');

    writer.releasePrevious();

    expect(element.style.left).toBe('0px');
    expect(element.style.margin).toBe('0px');
  });
});

describe('claimPositioningContainer', () => {
  it.each([
    ['first', 'second'],
    ['second', 'first'],
  ])('keeps what another claimant positions when the %s claim is released', (firstName, secondName) => {
    const element = document.createElement('div');
    element.style.margin = '3px';
    element.style.left = '3px';
    const claimants = { first: {}, second: {} };
    const claims: Record<string, () => void> = {
      first: claimPositioningContainer(element, claimants.first),
      second: claimPositioningContainer(element, claimants.second),
    };
    const writers: Record<string, ReturnType<typeof createElementWriter>> = {
      first: createElementWriter(element, claimants.first),
      second: createElementWriter(element, claimants.second),
    };
    ['margin', 'left'].forEach(property => {
      writers.first.setStyle(property, '0px');
      writers.second.setStyle(property, '0px');
    });
    writers.second.setStyle('top', '10px');
    writers.first.setStyle('top', '10px');

    claims[firstName]();
    writers[firstName].stop();
    claims[firstName]();
    writers[secondName].releasePrevious(['top']);
    writers[secondName].setStyle('top', '20px');

    expect([element.style.margin, element.style.left, element.style.top]).toEqual(['0px', '0px', '20px']);

    element.style.margin = '5px';
    claims[secondName]();

    expect([element.style.margin, element.style.left, element.style.top]).toEqual(['5px', '3px', '']);
    writers[secondName].setStyle('top', '30px');
    expect(element.style.top).toBe('');
  });

  it('releases only what the writers of the claimant wrote, other position managers keep positioning', () => {
    const element = document.createElement('div');
    element.style.cssText = 'left:3px;top:3px';
    const claimant = {};
    const release = claimPositioningContainer(element, claimant);
    const direct = createElementWriter(element);
    const replaced = createElementWriter(element, claimant);
    const claimed = createElementWriter(element, claimant);
    direct.setStyle('left', '10px');
    replaced.setStyle('transform', 'translate(1px, 2px)');
    replaced.stop();
    claimed.setStyle('left', '20px');
    claimed.setStyle('top', '20px');

    release();

    expect([element.style.left, element.style.top, element.style.transform]).toEqual(['10px', '3px', '']);
    claimed.setStyle('top', '30px');
    direct.setStyle('left', '40px');
    direct.setStyle('top', '40px');
    expect([element.style.left, element.style.top]).toEqual(['40px', '40px']);
    releasePositioningContainer(element);
    expect(element.style.cssText).toBe('left: 3px; top: 3px;');
  });
});

describe('releasePrevious', () => {
  it('forgets the stopped writers, whatever they wrote', () => {
    const element = document.createElement('div');
    let writer = createElementWriter(element);
    for (let index = 0; index < 5; index++) {
      writer.setStyle('top', '0px');
      writer.setAttribute('data-popper-placement', 'top');
      writer.stop();
      writer = createElementWriter(element);
      writer.setStyle('top', '0px');
      writer.releasePrevious(['data-popper-placement']);
    }

    expect([...getContainerOwners(element)]).toEqual([writer]);
    expect(element.getAttribute('data-popper-placement')).toBe('top');

    releasePositioningContainer(element);
    expect(element.style.top).toBe('');
    expect(element.hasAttribute('data-popper-placement')).toBe(false);
  });

  it('restores what a stopped writer kept for a writer that stopped before rewriting it', () => {
    const element = document.createElement('div');
    element.style.cssText = 'transform:scale(1);width:5px';
    element.setAttribute('data-popper-placement', 'consumer');
    const first = createElementWriter(element);
    first.setStyle('transform', 'translate(1px, 2px)');
    first.setStyle('width', 'var(--size)');
    first.setAttribute('data-popper-placement', 'top');
    first.stop();
    const second = createElementWriter(element);
    second.releasePrevious(['transform', ['width', 'var(--size)'], 'data-popper-placement']);
    second.stop();

    createElementWriter(element).releasePrevious();

    expect([element.style.transform, element.style.width]).toEqual(['scale(1)', '5px']);
    expect(element.getAttribute('data-popper-placement')).toBe('consumer');
    expect(getContainerOwners(element).size).toBe(0);
  });

  it('restores what a writer that is still positioning wrote', () => {
    const element = document.createElement('div');
    const survivor = createElementWriter(element);
    const previous = createElementWriter(element);
    survivor.setStyle('transform', 'translate(1px, 2px)');
    previous.setStyle('transform', 'translate(3px, 4px)');
    previous.stop();

    survivor.releasePrevious();

    expect(element.style.transform).toBe('translate(1px, 2px)');
  });
});

describe('releaseContainerWrites', () => {
  it.each([
    ['position manager', 'hook', ['20px', '3px', 'below']],
    ['hook', 'position manager', ['var(--fui-match-target-size)', '0px', 'consumer']],
  ])(
    'restores what the element had, releasing what a %s and then a %s wrote to the same declaration',
    (first, second, survivor) => {
      const element = document.createElement('div');
      element.setAttribute('data-placement', 'consumer');
      const claimant = {};
      const claim = claimPositioningContainer(element, claimant);
      const writer = createElementWriter(element, claimant);
      const hook = {};
      writer.setStyle('--fui-match-target-size', '10px');
      writer.setStyle('width', 'var(--fui-match-target-size)');
      writer.setStyle('margin', '0px');
      writeContainerStyles(element, hook, ['width', 'margin'], () => {
        element.style.width = '20px';
        element.style.margin = '3px';
      });
      writeContainerAttribute(element, hook, 'data-placement', 'below');
      const release = {
        'position manager': () => {
          writer.stop();
          claim();
        },
        hook: () => releaseContainerWrites(element, hook),
      };

      release[first as keyof typeof release]();
      expect([element.style.width, element.style.margin, element.getAttribute('data-placement')]).toEqual(survivor);
      release[second as keyof typeof release]();

      expect(element.style.cssText).toBe('');
      expect(element.getAttribute('data-placement')).toBe('consumer');
    },
  );

  it('restores what another owner wrote last', () => {
    const element = document.createElement('div');
    element.style.margin = '3px';
    const writer = createElementWriter(element);
    const hook = {};
    writer.setStyle('margin', '0px');
    writeContainerStyles(element, hook, ['margin'], () => (element.style.margin = '5px'));

    releaseContainerWrites(element, hook);
    expect(element.style.margin).toBe('0px');

    releasePositioningContainer(element);
    expect(element.style.margin).toBe('3px');
  });
});
