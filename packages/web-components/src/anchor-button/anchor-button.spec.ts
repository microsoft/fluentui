import type { Locator } from '@playwright/test';
import { expect, pauseHydration, test } from '../../test/playwright/index.js';
import { getNativeBindingAttributes, setRewritingDOMPolicy } from '../../test/playwright/dom-policy.js';
import type { BaseAnchor } from './anchor-button.base.js';
import { tagName } from './anchor-button.options.js';

test.describe('Anchor Button', () => {
  test.use({
    innerHTML: 'Anchor Button',
    tagName,
  });

  test('should create with document.createElement()', async ({ page, fastPage }) => {
    await fastPage.setTemplate('');

    let hasError = false;

    page.on('pageerror', () => {
      hasError = true;
    });

    await page.evaluate(tagName => {
      document.createElement(tagName);
    }, tagName);

    expect(hasError).toBe(false);
  });

  test('should reflect anchor attributes to the internal anchor element', async ({ fastPage }) => {
    const { element } = fastPage;
    const anchor = element.locator('a');

    await fastPage.setTemplate({
      attributes: {
        href: '#foo',
        hreflang: 'en-GB',
        ping: 'ping',
        referrerpolicy: 'no-referrer',
        rel: 'external',
        target: '_blank',
        type: 'foo',
      },
    });

    await expect(anchor).toHaveAttribute('href', '#foo');
    await expect(anchor).toHaveAttribute('hreflang', 'en-GB');
    await expect(anchor).toHaveAttribute('ping', 'ping');
    await expect(anchor).toHaveAttribute('referrerpolicy', 'no-referrer');
    await expect(anchor).toHaveAttribute('rel', 'external');
    await expect(anchor).toHaveAttribute('target', '_blank');
    await expect(anchor).toHaveAttribute('type', 'foo');
  });

  test('should write anchor attributes to the internal anchor through the DOM policy', async ({ fastPage, page }) => {
    await fastPage.setTemplate('');
    await setRewritingDOMPolicy(page, 'a', ['rel']);

    await page.evaluate(tagName => {
      document.body.insertAdjacentHTML(
        'beforeend',
        `<${tagName} href="javascript:void(0)" rel="external"></${tagName}>`,
      );
    }, tagName);

    const element = page.locator(tagName);
    const anchor = element.locator('a');

    await expect(anchor).toHaveAttribute('href', '');
    await expect(anchor).toHaveAttribute('rel', 'guarded-external');

    await element.evaluate(node => {
      node.setAttribute('href', 'https://example.com/');
      node.setAttribute('rel', 'help');
    });

    await expect(anchor).toHaveAttribute('href', 'https://example.com/');
    await expect(anchor).toHaveAttribute('rel', 'guarded-help');

    await element.evaluate(node => {
      node.setAttribute('href', ' JavaScript:void(1)');
      node.removeAttribute('rel');
    });

    await expect(anchor).toHaveAttribute('href', '');
    await expect(anchor).not.toHaveAttribute('rel');

    await element.evaluate(node => node.removeAttribute('href'));

    await expect(anchor).not.toHaveAttribute('href');
  });

  test('should match a native template binding under the default DOM policy', async ({ fastPage, page }) => {
    await fastPage.setTemplate('');

    const element = page.locator(tagName);
    const anchor = element.locator('a');
    const initial: Record<string, string | null> = {
      href: 'javascript:void(0)',
      download: 'file.txt',
      hreflang: 'en-GB',
      ping: '/ping',
      referrerpolicy: 'no-referrer',
      rel: 'external',
      target: '_self',
      type: 'text/plain',
    };
    const updates: Record<string, string | null>[] = [
      { ...initial, href: '  https://example.com/a  ', download: '', rel: 'help' },
      { ...initial, href: 'data:text/plain,hello' },
      Object.fromEntries(Object.keys(initial).map(name => [name, null])),
    ];

    await page.evaluate(
      ({ tagName, initial }) => {
        const node = document.createElement(tagName);
        Object.entries(initial).forEach(([name, value]) => node.setAttribute(name, value!));
        document.body.append(node);
      },
      { tagName, initial },
    );

    for (const values of [initial, ...updates]) {
      await element.evaluate((node, values) => {
        Object.entries(values).forEach(([name, value]) =>
          value === null ? node.removeAttribute(name) : node.setAttribute(name, value),
        );
      }, values);

      const expected = await getNativeBindingAttributes(page, 'a', values);

      await expect
        .poll(() =>
          anchor.evaluate(
            (node, names) => Object.fromEntries(names.map(name => [name, node.getAttribute(name)])),
            Object.keys(values),
          ),
        )
        .toEqual(expected);
    }
  });

  test('should pass ordinary URLs through to the internal anchor unchanged', async ({ fastPage, page }) => {
    await fastPage.setTemplate({ attributes: { href: '#initial' } });

    const element = page.locator(tagName);
    const anchor = element.locator('a');

    for (const url of [
      '/root?query=1#hash',
      '../relative.html',
      'https://example.com/path',
      'mailto:someone@example.com',
      'tel:+15555550100',
    ]) {
      await element.evaluate((node, url) => node.setAttribute('href', url), url);

      await expect(anchor).toHaveAttribute('href', url);
    }
  });

  test('should reflect control attributes to the internal anchor element as aria attributes', async ({ fastPage }) => {
    const { element } = fastPage;
    const anchor = element.locator('a');

    await fastPage.setTemplate({
      attributes: {
        'control-aria-atomic': 'true',
        'control-aria-braillelabel': 'braille',
        'control-aria-brailleroledescription': 'braille description',
        'control-aria-busy': 'true',
        'control-aria-current': 'page',
        'control-aria-description': 'description',
        'control-aria-keyshortcuts': 'shortcut',
        'control-aria-label': 'label',
        'control-aria-live': 'polite',
        'control-aria-relevant': 'additions',
        'control-aria-roledescription': 'roledescription',
      },
    });

    await expect(anchor).toHaveAttribute('aria-atomic', 'true');
    await expect(anchor).toHaveAttribute('aria-braillelabel', 'braille');
    await expect(anchor).toHaveAttribute('aria-brailleroledescription', 'braille description');
    await expect(anchor).toHaveAttribute('aria-busy', 'true');
    await expect(anchor).toHaveAttribute('aria-current', 'page');
    await expect(anchor).toHaveAttribute('aria-description', 'description');
    await expect(anchor).toHaveAttribute('aria-keyshortcuts', 'shortcut');
    await expect(anchor).toHaveAttribute('aria-label', 'label');
    await expect(anchor).toHaveAttribute('aria-live', 'polite');
    await expect(anchor).toHaveAttribute('aria-relevant', 'additions');
    await expect(anchor).toHaveAttribute('aria-roledescription', 'roledescription');
  });

  test('should set reflected ARIA element lists on the internal anchor', async ({ fastPage, innerHTML, tagName }) => {
    const { element } = fastPage;
    const anchor = element.locator('a');

    await fastPage.setTemplate(/* html */ `
      <${tagName}
        control-aria-controls="controls"
        control-aria-describedby="describedby"
        control-aria-details="details"
        control-aria-flowto="flowto"
        control-aria-labelledby="labelledby"
        control-aria-owns="owns"
      >${innerHTML}</${tagName}>
      <div id="controls">Controls</div>
      <div id="describedby">Described By</div>
      <div id="details">Details</div>
      <div id="flowto">Flow to</div>
      <div id="labelledby">Labelled By</div>
      <div id="owns">Owns</div>
    `);

    expect(
      await anchor.evaluate((node: NonNullable<BaseAnchor['control']>) => node.ariaControlsElements?.map(el => el.id)),
    ).toEqual(['controls']);

    expect(
      await anchor.evaluate((node: NonNullable<BaseAnchor['control']>) =>
        node.ariaDescribedByElements?.map(el => el.id),
      ),
    ).toEqual(['describedby']);

    expect(
      await anchor.evaluate((node: NonNullable<BaseAnchor['control']>) => node.ariaDetailsElements?.map(el => el.id)),
    ).toEqual(['details']);

    expect(
      await anchor.evaluate((node: NonNullable<BaseAnchor['control']>) => node.ariaFlowToElements?.map(el => el.id)),
    ).toEqual(['flowto']);

    expect(
      await anchor.evaluate((node: NonNullable<BaseAnchor['control']>) =>
        node.ariaLabelledByElements?.map(el => el.id),
      ),
    ).toEqual(['labelledby']);

    expect(
      await anchor.evaluate((node: NonNullable<BaseAnchor['control']>) => node.ariaOwnsElements?.map(el => el.id)),
    ).toEqual(['owns']);
  });

  test('should name the link from a label in the adopted document', async ({ fastPage, page, tagName }) => {
    await fastPage.setTemplate('');

    await page.evaluate(tagName => {
      const iframe = document.createElement('iframe');
      document.body.append(iframe);

      const iframeDocument = iframe.contentDocument!;
      const label = iframeDocument.createElement('span');
      label.id = 'label';
      label.textContent = 'Label in the iframe';
      iframeDocument.body.append(label);

      const anchor = document.createElement(tagName);
      anchor.setAttribute('href', '#');
      anchor.textContent = 'Anchor in the iframe';
      const anchorButton = iframeDocument.adoptNode(anchor);
      iframeDocument.body.append(anchorButton);
      anchorButton.setAttribute('control-aria-labelledby', 'label');
    }, tagName);

    await expect(page.frameLocator('iframe').getByRole('link')).toHaveAccessibleName('Label in the iframe');
  });

  test.describe('should navigate to the provided URL', () => {
    test('when clicked', async ({ fastPage, page }) => {
      const { element } = fastPage;

      const expectedUrl = '#foo';

      await fastPage.setTemplate({ attributes: { href: expectedUrl } });

      expect(page.url()).not.toMatch(expectedUrl);

      await element.click();

      expect(page.url()).toMatch(expectedUrl);
    });

    test('when clicked while pressing the `Control` key on Windows or `Meta` on Mac', async ({
      context,
      fastPage,
      page,
    }) => {
      const { element } = fastPage;

      const expectedUrl = '#foo';

      await fastPage.setTemplate({ attributes: { href: expectedUrl } });

      const newPagePromise = context.waitForEvent('page');

      await element.click({ modifiers: ['ControlOrMeta'] });

      const newPage = await newPagePromise;

      await expect(page).not.toHaveURL(/#foo/);

      await expect(newPage).toHaveURL(/#foo/);

      await newPage.close();
    });

    test('when `Enter` is pressed via keyboard', async ({ fastPage, page }) => {
      const { element } = fastPage;

      const expectedUrl = '#foo';

      await fastPage.setTemplate({ attributes: { href: expectedUrl } });

      await element.focus();

      await element.press('Enter');

      expect(page.url()).toMatch(expectedUrl);
    });

    test('when `ctrl` and `Enter` are pressed via keyboard', async ({ context, fastPage, page }) => {
      const { element } = fastPage;

      const expectedUrl = '/foo';

      await fastPage.setTemplate({ attributes: { href: expectedUrl } });

      const newPagePromise = context.waitForEvent('page');

      await element.focus();

      await expect(element).toBeFocused();

      await element.press('ControlOrMeta+Enter');

      const newPage = await newPagePromise;

      await expect(page).not.toHaveURL(expectedUrl);

      await expect(newPage).toHaveURL(expectedUrl);

      await newPage.close();
    });
  });

  test('should synchronize anchor and control ARIA attributes changed or removed while disconnected', async ({
    fastPage,
  }) => {
    const { element } = fastPage;
    const anchor = element.locator('a');

    await fastPage.setTemplate({
      attributes: {
        href: '#initial',
        rel: 'external',
        'control-aria-label': 'Initial name',
        'control-aria-current': 'page',
        style: 'border:none',
      },
    });

    await expect(element).toHaveAttribute('control-aria-label', 'Initial name');
    await expect(anchor).toHaveAttribute('href', '#initial');
    await expect(anchor).toHaveAttribute('aria-current', 'page');
    await expect(anchor).toHaveAccessibleName('Initial name');

    await element.evaluate(node => {
      const parent = node.parentNode!;
      const next = node.nextSibling;
      node.remove();
      node.removeAttribute('href');
      node.removeAttribute('control-aria-label');
      node.setAttribute('control-aria-current', 'step');
      node.setAttribute('rel', 'noreferrer');
      parent.insertBefore(node, next);
    });

    await expect(element).not.toHaveAttribute('control-aria-label');
    await expect(element).toHaveAttribute('control-aria-current', 'step');
    await expect(anchor).not.toHaveAttribute('href');
    await expect(anchor).not.toHaveAttribute('aria-label');
    await expect(anchor).toHaveAttribute('aria-current', 'step');
    await expect(anchor).toHaveAttribute('rel', 'noreferrer');
    await expect(anchor).toHaveAccessibleName('');
  });

  test('should expose the native anchor to pointer interactions', async ({ fastPage, page }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({ attributes: { href: '#foo' } });

    await element.hover();

    const pointerHref = await element.evaluate(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      const target = node.shadowRoot!.elementsFromPoint(x + width / 2, y + height / 2);
      console.log(node.shadowRoot, target);
      return target.find(t => t instanceof HTMLAnchorElement)?.href;
    });

    expect(pointerHref).toBe(new URL('#foo', page.url()).href);

    await element.evaluate(node => {
      for (const eventType of ['contextmenu', 'auxclick']) {
        node.addEventListener(eventType, event => {
          node.setAttribute(
            `data-${eventType}-anchor`,
            String(event.composedPath().includes(node.shadowRoot!.querySelector('a[href]')!)),
          );
          event.preventDefault();
        });
      }
    });

    await element.click({ button: 'right' });

    await expect(element).toHaveAttribute('data-contextmenu-anchor', 'true');

    await element.click({ button: 'middle' });

    await expect(element).toHaveAttribute('data-auxclick-anchor', 'true');
  });

  test('should open native links in a new tab on middle-click', async ({ browserName, context, fastPage, page }) => {
    test.skip(browserName === 'webkit', 'Playwright WebKit does not open tabs when middle-clicking native anchors.');

    const { element } = fastPage;

    await fastPage.setTemplate({ attributes: { href: '/foo' } });

    const sourceURL = page.url();
    const newPagePromise = context.waitForEvent('page');

    await element.click({ button: 'middle' });

    const newPage = await newPagePromise;

    await expect(newPage).toHaveURL('/foo');
    await expect(page).toHaveURL(sourceURL);

    await newPage.close();
  });

  test.describe('should allow click handlers to prevent native navigation', () => {
    test('on pointer click', async ({ fastPage, page }) => {
      const { element } = fastPage;

      await fastPage.setTemplate({ attributes: { href: '#foo' } });

      const sourceUrl = page.url();

      await element.evaluate(node => {
        node.addEventListener('click', event => event.preventDefault());
      });

      await element.click();

      await expect(page).toHaveURL(sourceUrl);
    });

    test('on programmatic click', async ({ fastPage, page }) => {
      const { element } = fastPage;

      await fastPage.setTemplate({ attributes: { href: '#foo' } });

      const sourceUrl = page.url();

      await element.evaluate(node => {
        node.addEventListener('click', event => event.preventDefault());
      });

      await element.evaluate((node: BaseAnchor) => node.click());

      await expect(page).toHaveURL(sourceUrl);
    });

    test('on Enter', async ({ fastPage, page }) => {
      const { element } = fastPage;

      await fastPage.setTemplate({ attributes: { href: '#foo' } });

      const sourceUrl = page.url();

      await element.evaluate(node => {
        node.addEventListener('click', event => event.preventDefault());
      });

      await element.press('Enter');

      await expect(page).toHaveURL(sourceUrl);
    });
  });

  test.describe('should navigate to an href changed in the same task', () => {
    test('before a programmatic click', async ({ fastPage, page }) => {
      const { element } = fastPage;

      await fastPage.setTemplate({ attributes: { href: '#old' } });

      await element.evaluate((node: BaseAnchor) => {
        node.href = '#new';
        node.click();
      });

      await expect(page).toHaveURL(/#new$/);
    });

    test('inside a click listener', async ({ fastPage, page }) => {
      const { element } = fastPage;

      await fastPage.setTemplate({ attributes: { href: '#old' } });

      await element.evaluate((node: BaseAnchor) => {
        node.addEventListener('click', () => {
          node.href = '#new';
        });
      });

      await element.click();

      await expect(page).toHaveURL(/#new$/);
    });
  });

  test.describe('should navigate and emit a single click event', () => {
    test('on pointer click', async ({ fastPage, page }) => {
      const { element } = fastPage;

      await fastPage.setTemplate({ attributes: { href: '#foo' } });

      const expectedUrl = new URL('#foo', page.url()).href;

      await element.evaluate(node => {
        let clickCount = 0;
        node.addEventListener('click', () => {
          clickCount += 1;
          node.setAttribute('data-click-count', String(clickCount));
        });
        node.setAttribute('data-click-count', '0');
      });

      await element.click();

      await expect(element).toHaveAttribute('data-click-count', '1');
      await expect(page).toHaveURL(expectedUrl);
    });

    test('on programmatic click', async ({ fastPage, page }) => {
      const { element } = fastPage;

      await fastPage.setTemplate({ attributes: { href: '#foo' } });

      const expectedUrl = new URL('#foo', page.url()).href;

      await element.evaluate(node => {
        let clickCount = 0;
        node.addEventListener('click', () => {
          clickCount += 1;
          node.setAttribute('data-click-count', String(clickCount));
        });
        node.setAttribute('data-click-count', '0');
      });

      await element.evaluate((node: BaseAnchor) => {
        node.click();
      });

      await expect(element).toHaveAttribute('data-click-count', '1');
      await expect(page).toHaveURL(expectedUrl);
    });

    test('on Enter', async ({ fastPage, page }) => {
      const { element } = fastPage;

      await fastPage.setTemplate({ attributes: { href: '#foo' } });

      const expectedUrl = new URL('#foo', page.url()).href;

      await element.evaluate(node => {
        let clickCount = 0;
        node.addEventListener('click', () => {
          clickCount += 1;
          node.setAttribute('data-click-count', String(clickCount));
        });
        node.setAttribute('data-click-count', '0');
      });

      await element.press('Enter');

      await expect(element).toHaveAttribute('data-click-count', '1');
      await expect(page).toHaveURL(expectedUrl);
    });
  });

  test.describe('native focus before and after hydration', () => {
    test.skip(({ ssr }) => !ssr, 'Requires server-rendered markup');

    test.describe('should preserve native focus', () => {
      test('on keyboard focus', async ({ browserName, fastPage, innerHTML, page, tagName }) => {
        const { element } = fastPage;
        const anchor = element.locator('a');
        const previousControl = page.locator('#previous-control');

        const resumeHydration = await pauseHydration(page);

        const rendered = fastPage.setTemplate(/* html */ `
          <button id="previous-control">Previous control</button>
          <${tagName} href="#foo">${innerHTML}</${tagName}>
          <button id="next-control">Next control</button>
        `);

        try {
          await expect(element).toBeVisible();

          expect(await element.evaluate(node => node.matches(':defined'))).toBe(false);

          await previousControl.focus();

          // Safari uses Option+Tab to include links in sequential focus navigation.
          await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');

          await expect(anchor).toBeFocused();
        } finally {
          resumeHydration();
          await rendered;
        }

        await page.waitForFunction(tagName => customElements.whenDefined(tagName), tagName);

        expect(await element.evaluate(node => node.matches(':defined'))).toBe(true);

        await expect(anchor).toBeFocused();

        await expect.poll(() => element.evaluate(node => node.matches(':state(focus-visible)'))).toBe(true);
      });

      test('on pointer focus', async ({ browserName, fastPage, page, tagName }) => {
        test.skip(browserName === 'webkit', 'Safari does not focus links on pointer click');

        const { element } = fastPage;
        const anchor = element.locator('a');

        const resumeHydration = await pauseHydration(page);
        const rendered = fastPage.setTemplate({ attributes: { href: '#foo' } });

        try {
          await expect(element).toBeVisible();
          expect(await element.evaluate(node => node.matches(':defined'))).toBe(false);

          await anchor.evaluate(node => {
            node.addEventListener('click', event => event.preventDefault(), { once: true });
          });

          const point = await element.evaluate(node => {
            const { x, y, width, height } = node.getBoundingClientRect();
            return { x: x + width / 2, y: y + height / 2 };
          });

          // Locator clicks can wait for the navigation whose hydration scripts are paused.
          await page.mouse.click(point.x, point.y);

          await expect(anchor).toBeFocused();
        } finally {
          resumeHydration();
          await rendered;
        }

        await page.waitForFunction(tagName => customElements.whenDefined(tagName), tagName);

        expect(await element.evaluate(node => node.matches(':defined'))).toBe(true);
        await expect(anchor).toBeFocused();

        await expect.poll(() => element.evaluate(node => node.matches(':state(focus-visible)'))).toBe(false);
      });
    });
  });

  test('should delegate keyboard and programmatic focus to the native link with a single tab stop', async ({
    fastPage,
    innerHTML,
    page,
    tagName,
  }) => {
    const { element } = fastPage;
    const anchor = element.locator('a');
    const previous = page.getByRole('button', { name: 'Previous control' });
    const next = page.getByRole('button', { name: 'Next control' });

    await fastPage.setTemplate(/* html */ `
      <button>Previous control</button>
      <${tagName} href="#foo">${innerHTML}</${tagName}>
      <button>Next control</button>
    `);

    await previous.focus();

    await page.keyboard.press('Tab');

    await expect(element).toBeFocused();

    await expect(anchor).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(next).toBeFocused();

    await page.keyboard.press('Shift+Tab');

    await expect(anchor).toBeFocused();

    await page.keyboard.press('Shift+Tab');

    await expect(previous).toBeFocused();

    await element.focus();

    await expect(anchor).toBeFocused();

    await element.click();

    await expect(anchor).toBeFocused();
  });

  test('should toggle `state--focus-visible` during keyboard navigation when custom states are not supported', async ({
    fastPage,
    innerHTML,
    page,
    tagName,
  }) => {
    const { element } = fastPage;
    const focusVisibleAnchor = element.locator('a:focus-visible');
    const previous = page.getByRole('button', { name: 'Previous control' });
    const next = page.getByRole('button', { name: 'Next control' });

    await page.addInitScript(() => {
      Reflect.deleteProperty(ElementInternals.prototype, 'states');

      const originalSupports = CSS.supports.bind(CSS);
      CSS.supports = (property: string, value?: string) => {
        if (property.includes(':state(')) {
          return false;
        }
        return value === undefined ? originalSupports(property) : originalSupports(property, value);
      };
    });

    // Rerun feature detection with custom states disabled.
    await fastPage.goto();

    await fastPage.setTemplate(/* html */ `
      <button>Previous control</button>
      <${tagName} href="#foo">${innerHTML}</${tagName}>
      <button>Next control</button>
    `);

    await expect(element).toHaveJSProperty('elementInternals.states', undefined);

    await previous.focus();

    await expect(element).not.toHaveAttribute('state--focus-visible');

    await page.keyboard.press('Tab');

    await expect(focusVisibleAnchor).toBeFocused();
    await expect(element).toHaveAttribute('state--focus-visible');

    await page.keyboard.press('Tab');

    await expect(next).toBeFocused();
    await expect(element).not.toHaveAttribute('state--focus-visible');

    await page.keyboard.press('Shift+Tab');

    await expect(focusVisibleAnchor).toBeFocused();
    await expect(element).toHaveAttribute('state--focus-visible');

    await page.keyboard.press('Shift+Tab');

    await expect(previous).toBeFocused();
    await expect(element).not.toHaveAttribute('state--focus-visible');
  });

  test('should exclude `tabindex="-1"` from sequential focus while allowing programmatic focus', async ({
    fastPage,
    innerHTML,
    page,
    tagName,
  }) => {
    const { element } = fastPage;
    const anchor = element.locator('a');
    const previous = page.getByRole('button', { name: 'Previous control' });
    const next = page.getByRole('button', { name: 'Next control' });

    await fastPage.setTemplate(/* html */ `
      <button>Previous control</button>
      <${tagName} href="#foo" tabindex="-1">${innerHTML}</${tagName}>
      <button>Next control</button>
    `);

    await previous.focus();
    await page.keyboard.press('Tab');

    await expect(next).toBeFocused();

    await element.focus();

    await expect(element).toBeFocused();

    await expect(anchor).toBeFocused();
  });

  test('should preserve accessible names and descriptions on the native link', async ({
    fastPage,
    innerHTML,
    page,
    tagName,
  }) => {
    const { element } = fastPage;
    const anchor = element.locator('a');
    const linkLabel = page.locator('#link-label');
    const linkDescription = page.locator('#link-description');

    await fastPage.setTemplate(/* html */ `
      <span id="link-label">External label</span>
      <span id="link-description">External description</span>
      <${tagName} href="#foo">${innerHTML}</${tagName}>
    `);

    await expect(anchor).toHaveAccessibleName(innerHTML);

    await fastPage.updateTemplate(element, {
      attributes: {
        'control-aria-label': 'Custom link name',
        'control-aria-current': 'page',
      },
    });

    await expect(anchor).toHaveAccessibleName('Custom link name');

    await expect(anchor).toHaveAttribute('aria-current', 'page');

    await fastPage.updateTemplate(element, {
      attributes: {
        'control-aria-labelledby': 'link-label',
        'control-aria-describedby': 'link-description',
      },
    });

    expect(
      await anchor.evaluate((node: NonNullable<BaseAnchor['control']>) =>
        node.ariaLabelledByElements!.map(element => element.textContent),
      ),
    ).toEqual(['External label']);

    expect(
      await anchor.evaluate((node: NonNullable<BaseAnchor['control']>) =>
        node.ariaDescribedByElements!.map(element => element.textContent),
      ),
    ).toEqual(['External description']);

    await linkLabel.evaluate(node => {
      node.textContent = 'Updated label';
    });

    await linkDescription.evaluate(node => {
      node.textContent = 'Updated description';
    });

    expect(
      await anchor.evaluate((node: NonNullable<BaseAnchor['control']>) =>
        node.ariaLabelledByElements!.map(element => element.textContent),
      ),
    ).toEqual(['Updated label']);

    expect(
      await anchor.evaluate((node: NonNullable<BaseAnchor['control']>) =>
        node.ariaDescribedByElements!.map(element => element.textContent),
      ),
    ).toEqual(['Updated description']);

    await element.evaluate(node => {
      node.removeAttribute('control-aria-labelledby');
      node.removeAttribute('control-aria-describedby');
      node.removeAttribute('control-aria-label');
    });

    await expect(anchor).toHaveAccessibleName(innerHTML);
    await expect(anchor).toHaveAccessibleDescription('');
    await expect(page.getByRole('link')).toHaveCount(1);
  });

  test('should allow programmatic clicks before the native control is rendered', async ({
    fastPage,
    page,
    tagName,
  }) => {
    await fastPage.setTemplate();

    const clickCount = await page.evaluate(tagName => {
      const disconnected = document.createElement(tagName);
      let count = 0;

      disconnected.addEventListener('click', () => {
        count += 1;
      });

      disconnected.click();

      return count;
    }, tagName);

    expect(clickCount).toBe(1);
  });

  for (const { name, attributes } of [
    { name: 'rel="noopener noreferrer"', attributes: { rel: 'noopener noreferrer' } },
    { name: 'rel="noreferrer"', attributes: { rel: 'noreferrer' } },
    { name: 'referrerpolicy="no-referrer"', attributes: { referrerpolicy: 'no-referrer' } },
    { name: 'mixed-case referrer policy', attributes: { referrerpolicy: 'No-ReFeRrEr' } },
    { name: 'rel="noopener"', attributes: { rel: 'noopener' } },
    { name: 'mixed-case rel tokens', attributes: { rel: '\tNOOPENER\nNoReFeRrEr\f' } },
    { name: 'partial rel tokens', attributes: { rel: 'noopener notnoreferrer' } },
  ]) {
    for (const activation of [
      { name: 'click', activate: (element: Locator) => element.click() },
      { name: 'modified click', activate: (element: Locator) => element.click({ modifiers: ['ControlOrMeta'] }) },
      { name: 'Enter', activate: (element: Locator) => element.press('Enter') },
      { name: 'ControlOrMeta+Enter', activate: (element: Locator) => element.press('ControlOrMeta+Enter') },
      {
        name: 'ControlOrMeta+Shift+Enter',
        activate: (element: Locator) => element.press('ControlOrMeta+Shift+Enter'),
      },
    ]) {
      test(`should preserve ${name} on ${activation.name}`, async ({ context, fastPage, page }) => {
        const { element } = fastPage;
        const href = '/?anchor-navigation-result';

        await fastPage.setTemplate({ attributes: { ...attributes, href, target: '_blank' } });

        const sourceUrl = page.url();
        const expectedUrl = new URL(href, sourceUrl).href;

        const newPagePromise = context.waitForEvent('page');

        await activation.activate(element);

        const newPage = await newPagePromise;

        await expect(newPage).toHaveURL(expectedUrl);
        await newPage.waitForLoadState('domcontentloaded');

        const { openerIsNull, referrer } = await newPage.locator('html').evaluate(root => ({
          openerIsNull: root.ownerDocument.defaultView!.opener === null,
          referrer: root.ownerDocument.referrer,
        }));

        expect(openerIsNull).toBe(true);
        expect(referrer).toBe(
          /\bnoreferrer\b/i.test(attributes.rel ?? '') || attributes.referrerpolicy?.toLowerCase() === 'no-referrer'
            ? ''
            : sourceUrl,
        );

        await expect(page).toHaveURL(sourceUrl);

        await newPage.close();
      });
    }
  }
});
