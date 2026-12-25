/*
 * @jest-environment node
 */

import { IdPrefixProvider } from '@fluentui/react-utilities';
import * as React from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';

import { FluentProvider } from './FluentProvider';

const hostilePrefix = 'msrc</style><script data-test="inert"></script><style>';

function expectSafeStyleRule(html: string): void {
  expect(html).not.toContain('</style><script');
  expect(html).not.toContain('<script');
  expect(html).toContain('\\3C /style>');
  expect(html).toContain('\\3C script data-test="inert">');
}

describe('FluentProvider prefix SSR', () => {
  // React 17 doesn't have identifierPrefix
  const itWithIdentifierPrefix = parseInt(React.version, 10) >= 18 ? it : it.skip;

  it('escapes an IdPrefixProvider value in the theme style selector', () => {
    const html = renderToStaticMarkup(
      <IdPrefixProvider value={hostilePrefix}>
        <FluentProvider theme={{ colorBrandBackground: 'red' }} />
      </IdPrefixProvider>,
    );

    expectSafeStyleRule(html);
  });

  itWithIdentifierPrefix('escapes React identifierPrefix in the theme style selector', () => {
    const html = renderToString(<FluentProvider theme={{ colorBrandBackground: 'red' }} />, {
      identifierPrefix: hostilePrefix,
    });

    expectSafeStyleRule(html);
  });
});
