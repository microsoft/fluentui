import type { Page } from '@playwright/test';

/**
 * Installs a DOM policy which keeps FAST's default guards (such as URL sanitization) and prefixes the value of the
 * given attributes with `guarded-`. The boolean attributes in `blockedBooleans` are never added.
 */
export async function setRewritingDOMPolicy(
  page: Page,
  tagName: string,
  attributes: string[],
  blockedBooleans: string[] = [],
): Promise<void> {
  await page.waitForFunction(() => 'DOMPolicy' in window);

  await page.evaluate(
    ({ tagName, attributes, blockedBooleans }) => {
      const { DOM, DOMPolicy } = window as any;
      const rewrite =
        (_tagName: string, _aspect: number, _aspectName: string, sink: (...args: unknown[]) => void) =>
        (target: Node, name: string, value: unknown, ...rest: unknown[]) =>
          sink(target, name, value === null || value === undefined ? value : `guarded-${value}`, ...rest);

      const block =
        (_tagName: string, _aspect: number, _aspectName: string, sink: (...args: unknown[]) => void) =>
        (target: Node, name: string) =>
          sink(target, name, false);

      DOM.setPolicy(
        DOMPolicy.create({
          guards: {
            // 1 is `DOMAspect.attribute` and 2 is `DOMAspect.booleanAttribute`
            elements: {
              [tagName]: {
                1: Object.fromEntries(attributes.map(attribute => [attribute, rewrite])),
                2: Object.fromEntries(blockedBooleans.map(attribute => [attribute, block])),
              },
            },
          },
        }),
      );
    },
    { tagName, attributes, blockedBooleans },
  );
}

/**
 * Binds the values to a native element in a FAST template and returns the resulting attributes.
 */
export async function getNativeBindingAttributes(
  page: Page,
  tagName: string,
  values: Record<string, string | null>,
): Promise<Record<string, string | null>> {
  await page.waitForFunction(() => 'html' in window);

  return page.evaluate(
    ({ tagName, values }) => {
      const names = Object.keys(values);
      // The equivalent of html`<tagName first="${x => x.first}" second="${x => x.second}"></tagName>`
      const strings = names.map((name, i) => `${i ? '"' : `<${tagName}`} ${name}="`).concat(`"></${tagName}>`);
      const bindings = names.map(name => (source: Record<string, string | null>) => source[name]);
      const host = document.createElement('div');

      // `html` only accepts a template strings array, which has a `raw` property.
      (window as any).html(Object.assign(strings, { raw: strings }), ...bindings).render(values, host);

      const element = host.querySelector(tagName)!;

      return Object.fromEntries(names.map(name => [name, element.getAttribute(name)]));
    },
    { tagName, values },
  );
}
