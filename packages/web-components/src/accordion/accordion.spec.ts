import { expect, test } from '../../test/playwright/index.js';
import { tagName as AccordionItemTagName } from '../accordion-item/accordion-item.options.js';
import { tagName } from './accordion.options.js';

test.describe('Accordion', () => {
  test.use({
    tagName,
    innerHTML: /* html */ `
      <${AccordionItemTagName} tabindex="0">
        <span slot="heading">Heading 1</span>
        <div>Content 1</div>
      </${AccordionItemTagName}>
      <${AccordionItemTagName} tabindex="0">
        <span slot="heading">Heading 2</span>
        <div>Content 2</div>
      </${AccordionItemTagName}>
    `,
    waitFor: [AccordionItemTagName],
  });

  test('should create with document.createElement()', async ({ page, fastPage }) => {
    await fastPage.setTemplate();

    let hasError = false;

    page.on('pageerror', () => {
      hasError = true;
    });

    await page.evaluate(tagName => {
      document.createElement(tagName);
    }, tagName);

    expect(hasError).toBe(false);
  });

  test('should set an expand mode of `multi` when passed to the `expand-mode` attribute', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'multi' },
    });

    await expect(element).toHaveAttribute('expand-mode', 'multi');
  });

  test('should open/close appropriate accordion items on Enter key in single expand mode', async ({ fastPage }) => {
    const { element } = fastPage;
    const accordionItems = element.locator(AccordionItemTagName);
    const firstItem = accordionItems.nth(0);
    const secondItem = accordionItems.nth(1);

    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'single' },
    });

    await expect(firstItem).toHaveAttribute('expanded');
    await expect(firstItem).toHaveJSProperty('expanded', true);
    await expect(secondItem).not.toHaveAttribute('expanded');
    await expect(secondItem).toHaveJSProperty('expanded', false);

    await firstItem.focus();

    await expect(firstItem).toBeFocused();

    await secondItem.locator('button').press('Enter');

    await expect(firstItem).not.toHaveAttribute('expanded');
    await expect(firstItem).toHaveJSProperty('expanded', false);
    await expect(secondItem).toHaveAttribute('expanded');
    await expect(secondItem).toHaveJSProperty('expanded', true);
  });

  test('should open/close appropriate accordion items on Enter key in multi expand mode', async ({ fastPage }) => {
    const { element } = fastPage;
    const accordionItems = element.locator(AccordionItemTagName);
    const firstItem = accordionItems.nth(0);
    const secondItem = accordionItems.nth(1);

    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'multi' },
    });

    await expect(firstItem).toHaveJSProperty('expanded', false);
    await expect(firstItem).not.toHaveAttribute('expanded');

    await expect(secondItem).not.toHaveAttribute('expanded');
    await expect(secondItem).toHaveJSProperty('expanded', false);

    await firstItem.evaluate(node => {
      node.focus();
    });

    await expect(firstItem).toBeFocused();

    await secondItem.locator('button').press('Enter');

    await expect(secondItem).toHaveAttribute('expanded');
    await expect(secondItem).toHaveJSProperty('expanded', true);

    await expect(firstItem).not.toHaveAttribute('expanded');
    await expect(firstItem).toHaveJSProperty('expanded', false);
  });

  test('should set an expand mode of `single` when passed to the `expand-mode` attribute', async ({ fastPage }) => {
    const { element } = fastPage;
    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'single' },
    });

    await expect(element).toHaveAttribute('expand-mode', 'single');
  });

  test('should set a default expand mode of `multi` when `expand-mode` attribute is not passed', async ({
    fastPage,
  }) => {
    const { element } = fastPage;

    await fastPage.setTemplate();

    await expect(element).toHaveJSProperty('expandmode', 'multi');

    await expect(element).toHaveAttribute('expand-mode', 'multi');
  });

  test('should expand/collapse items when clicked in multi mode', async ({ fastPage }) => {
    const { element } = fastPage;
    const items = element.locator(AccordionItemTagName);

    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'multi' },
    });

    await items.nth(0).click();

    await items.nth(1).click();

    await expect(items.nth(0)).toHaveAttribute('expanded');

    await expect(items.nth(1)).toHaveAttribute('expanded');
  });

  test('should only have one expanded item in single mode', async ({ fastPage }) => {
    const { element } = fastPage;
    const items = element.locator(AccordionItemTagName);
    const firstItem = items.nth(0);
    const secondItem = items.nth(1);

    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'single' },
    });

    await firstItem.click();

    await expect(firstItem).toHaveAttribute('expanded');

    await expect(secondItem).not.toHaveAttribute('expanded');

    const secondItemButton = secondItem.locator(`[part="button"]`);

    await secondItemButton.click();

    await expect(firstItem).not.toHaveAttribute('expanded');

    await expect(secondItem).toHaveAttribute('expanded');
  });

  test("should set the expanded items' button to aria-disabled when in single expand mode", async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'single' },
    });

    const items = element.locator(AccordionItemTagName);

    const firstItem = items.nth(0);

    const secondItem = items.nth(1);

    await firstItem.click();

    await expect(firstItem).toHaveAttribute('expanded');

    await expect(firstItem.locator('button')).toHaveAttribute('aria-disabled', 'true');

    await secondItem.click();

    await expect(firstItem).not.toHaveAttribute('expanded');

    await expect(firstItem.locator('button')).not.toHaveAttribute('aria-disabled', 'true');
    await expect(firstItem.locator('button')).not.toHaveAttribute('aria-disabled', 'false');

    await expect(secondItem).toHaveAttribute('expanded');

    await expect(secondItem.locator('button')).toHaveAttribute('aria-disabled', 'true');
  });

  test("should remove an expanded items' expandbutton aria-disabled attribute when expand mode changes from single to multi", async ({
    fastPage,
  }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'single' },
    });

    const items = element.locator(AccordionItemTagName);

    const firstItem = items.nth(0);

    await firstItem.click();

    await expect(firstItem).toHaveAttribute('expanded');

    await expect(firstItem.locator('button')).toHaveAttribute('aria-disabled', 'true');

    await element.evaluate(node => {
      node.setAttribute('expand-mode', 'multi');
    });

    await expect(firstItem.locator('button')).not.toHaveAttribute('aria-disabled');
  });

  test('should set the first item as expanded if no child is expanded by default in single mode', async ({
    fastPage,
  }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: {
        'expand-mode': 'single',
      },
    });

    const items = element.locator(AccordionItemTagName);

    const firstItem = items.nth(0);

    const secondItem = items.nth(1);

    await expect(firstItem).toHaveAttribute('expanded');

    await expect(secondItem).not.toHaveAttribute('expanded');

    await secondItem.evaluate(node => node.setAttribute('expanded', ''));

    await expect(firstItem).not.toHaveAttribute('expanded');

    await expect(secondItem).toHaveAttribute('expanded');
  });

  test('should set the first item with an expanded attribute to expanded in single mode', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: {
        'expand-mode': 'single',
      },
      innerHTML: /* html */ `
        <${AccordionItemTagName}>
          <span slot="heading">Heading 1</span>
          <div>Content 1</div>
        </${AccordionItemTagName}>
        <${AccordionItemTagName} expanded>
          <span slot="heading">Heading 2</span>
          <div>Content 2</div>
        </${AccordionItemTagName}>
        <${AccordionItemTagName} expanded>
          <span slot="heading">Heading 3</span>
          <div>Content 2</div>
        </${AccordionItemTagName}>
      `,
    });

    const items = element.locator(AccordionItemTagName);

    const firstItem = items.nth(0);

    const secondItem = items.nth(1);

    const thirdItem = items.nth(2);

    await expect(firstItem).not.toHaveAttribute('expanded');

    await expect(secondItem).toHaveAttribute('expanded');

    await expect(thirdItem).not.toHaveAttribute('expanded');
  });

  test('should allow disabled items to be expanded when in single mode', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: {
        'expand-mode': 'single',
      },
      innerHTML: /* html */ `
        <${AccordionItemTagName}>
          <span slot="heading">Heading 1</span>
          <div>Content 1</div>
        </${AccordionItemTagName}>
        <${AccordionItemTagName} expanded disabled>
          <span slot="heading">Heading 2</span>
          <div>Content 2</div>
        </${AccordionItemTagName}>
        <${AccordionItemTagName} expanded>
          <span slot="heading">Heading 3</span>
          <div>Content 2</div>
        </${AccordionItemTagName}>
      `,
    });

    const items = element.locator(AccordionItemTagName);

    const firstItem = items.nth(0);

    const secondItem = items.nth(1);

    const thirdItem = items.nth(2);

    await expect(firstItem).not.toHaveAttribute('expanded');

    await expect(secondItem).toHaveAttribute('expanded');

    await expect(thirdItem).toHaveAttribute('expanded');

    await secondItem.evaluate(node => {
      node.removeAttribute('disabled');
    });

    await expect(firstItem).not.toHaveAttribute('expanded');

    await expect(secondItem).toHaveAttribute('expanded');

    await expect(thirdItem).not.toHaveAttribute('expanded');
  });

  test('should only toggle the clicked item of a nested accordion in multi expand mode', async ({ fastPage }) => {
    const { element } = fastPage;
    const outerItem = element.locator('#outer');
    const innerItem = element.locator('#inner');

    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'multi' },
      innerHTML: /* html */ `
        <${AccordionItemTagName} id="outer" expanded>
          <span slot="heading">Outer</span>
          <${tagName}>
            <${AccordionItemTagName} id="inner">
              <span slot="heading">Inner</span>
              Inner content
            </${AccordionItemTagName}>
          </${tagName}>
        </${AccordionItemTagName}>
        <${AccordionItemTagName}>
          <span slot="heading">Second</span>
          Second content
        </${AccordionItemTagName}>
      `,
    });

    await element.first().evaluate(node => {
      let changes = 0;
      let clicks = 0;
      node.addEventListener('change', () => node.setAttribute('data-changes', `${++changes}`));
      node.addEventListener('click', () => node.setAttribute('data-clicks', `${++clicks}`));
    });

    await innerItem.locator('button[part="button"]').click();

    await expect(innerItem).toHaveJSProperty('expanded', true);
    await expect(outerItem).toHaveJSProperty('expanded', true);
    await expect(element.first()).toHaveAttribute('data-changes', '1');
    await expect(element.first()).toHaveAttribute('data-clicks', '1');
  });

  test('should only toggle the clicked item of a nested accordion in single expand mode', async ({ fastPage }) => {
    const { element } = fastPage;
    const outerItem = element.locator('#outer');
    const innerItem = element.locator('#inner');

    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'single' },
      innerHTML: /* html */ `
        <${AccordionItemTagName} id="outer" expanded>
          <span slot="heading">Outer</span>
          <${tagName}>
            <${AccordionItemTagName} id="inner">
              <span slot="heading">Inner</span>
              Inner content
            </${AccordionItemTagName}>
          </${tagName}>
        </${AccordionItemTagName}>
        <${AccordionItemTagName}>
          <span slot="heading">Second</span>
          Second content
        </${AccordionItemTagName}>
      `,
    });

    await element.first().evaluate(node => {
      let changes = 0;
      let clicks = 0;
      node.addEventListener('change', () => node.setAttribute('data-changes', `${++changes}`));
      node.addEventListener('click', () => node.setAttribute('data-clicks', `${++clicks}`));
    });

    await innerItem.locator('button[part="button"]').click();

    await expect(innerItem).toHaveJSProperty('expanded', true);
    await expect(outerItem).toHaveJSProperty('expanded', true);
    await expect(element.first()).toHaveAttribute('data-changes', '1');
    await expect(element.first()).toHaveAttribute('data-clicks', '1');
  });

  test('should expand an item that is passed on through a slot (CSR)', async ({ fastPage, page, innerHTML }) => {
    const item = page.locator(AccordionItemTagName).first();

    await fastPage.setTemplate('');

    await page.evaluate(
      ([tagName, innerHTML]) => {
        const host = document.createElement('div');
        host.attachShadow({ mode: 'open' }).innerHTML = `<${tagName}><slot></slot></${tagName}>`;

        host.innerHTML = innerHTML;
        document.body.appendChild(host);
      },
      [tagName, innerHTML],
    );

    await item.locator('button[part="button"]').click();

    await expect(item).toHaveJSProperty('expanded', true);
  });

  test('should expand an item that is passed on through a slot (SSR)', async ({ fastPage, page, innerHTML, ssr }) => {
    test.skip(!ssr, 'SSR only');

    const item = page.locator(AccordionItemTagName).first();

    await fastPage.setTemplate(/* html */ `
      <div id="host">
        <template shadowrootmode="open">
          <${tagName}><slot></slot></${tagName}>
        </template>
        ${innerHTML}
      </div>
    `);

    await item.locator('button[part="button"]').click();

    await expect(item).toHaveJSProperty('expanded', true);
  });

  test('should expand an item that is wrapped in another element', async ({ fastPage }) => {
    const { element } = fastPage;
    const item = element.locator(AccordionItemTagName).first();

    await fastPage.setTemplate({
      innerHTML: /* html */ `
        <div>
          <${AccordionItemTagName}>
            <span slot="heading">First</span>
            First content
          </${AccordionItemTagName}>
        </div>
        <div>
          <${AccordionItemTagName}>
            <span slot="heading">Second</span>
            Second content
          </${AccordionItemTagName}>
        </div>
      `,
    });

    await item.locator('button[part="button"]').click();

    await expect(item).toHaveJSProperty('expanded', true);
  });

  test('should ignore `change` events from components other than accordion items', async ({ fastPage }) => {
    const { element } = fastPage;

    await fastPage.setTemplate({
      attributes: { 'expand-mode': 'single' },
      innerHTML: /* html */ `
        <${AccordionItemTagName}>
          <div slot="heading">Accordion Item 1 Heading</div>
          Accordion Item 1 Content
        </${AccordionItemTagName}>
        <${AccordionItemTagName}>
          <div slot="heading">Accordion Item 2 Heading</div>
          <input type="checkbox">A checkbox as content
        </${AccordionItemTagName}>
      `,
    });

    const item = element.locator(AccordionItemTagName).nth(1);

    const button = item.locator('button[part="button"]');

    await button.click();

    await expect(item).toHaveAttribute('expanded');

    const checkbox = item.locator('input[type="checkbox"]');

    await checkbox.click();

    await expect(item).toHaveAttribute('expanded');
  });
});
