import * as React from 'react';
import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Markdown } from './Markdown';

// CodeSnippet pulls in react-syntax-highlighter's untranspiled ESM build, which jest can't parse.
jest.mock('../CodeSnippet/index', () => {
  const mockCodeSnippet: React.FunctionComponent<React.PropsWithChildren<{}>> = props => <code>{props.children}</code>;
  return { CodeSnippet: mockCodeSnippet };
});

// Same problem via react-monaco-editor, reached through this barrel.
jest.mock('../../utilities/index2', () => ({
  removeAnchorLink: (url: string) => url.split('#')[0],
}));

const renderHtmlMarkdown = ['```renderhtml', '<div class="injected">raw</div>', '```'].join('\n');
// eslint-disable-next-line no-script-url -- Inert fixture captured by an override, never loaded in a browsing context.
const scriptUrl = 'javascript:void(0)';

function getRenderedProps(markdown: string, tag = 'iframe') {
  const receivedProps: Record<string, unknown>[] = [];
  const Capture = (props: Record<string, unknown>) => {
    receivedProps.push(props);
    return null;
  };

  render(<Markdown overrides={{ [tag]: Capture }}>{markdown}</Markdown>);

  expect(receivedProps).toHaveLength(1);
  return receivedProps[0];
}

describe('Markdown HTML URL attributes', () => {
  it.each(['SRC', 'sRc', 'HREF', 'hReF'])('does not forward the %s sanitizer bypass to overrides', attribute => {
    const props = getRenderedProps(`<iframe ${attribute}="${scriptUrl}"></iframe>`);

    expect(props).not.toHaveProperty(attribute);
    expect(props[attribute.toLowerCase()]).toBeUndefined();
  });

  it.each([
    '<iframe SRC="data:text/html,test" />',
    '<IFRAME sRc="data:text/html,test"></IFRAME>',
    '<iframe src="https://example.com/" SRC="data:text/html,test"></iframe>',
    '<iframe SRC="data:text/html,test" src="https://example.com/"></iframe>',
  ])('does not forward attribute aliases from %s', markdown => {
    const props = getRenderedProps(markdown, markdown.indexOf('<IFRAME') === 0 ? 'IFRAME' : 'iframe');

    expect(props).not.toHaveProperty('SRC');
    expect(props).not.toHaveProperty('sRc');
    expect(props.src).toBe(markdown.indexOf('https://example.com/') !== -1 ? 'https://example.com/' : undefined);
  });

  it('removes aliases before rendering native HTML elements', () => {
    const html = renderToStaticMarkup(<Markdown>{'<iframe SRC="https://example.com/"></iframe>'}</Markdown>);

    expect(html).toContain('<iframe');
    expect(html).not.toMatch(/\ssrc=/i);
  });

  it.each(['src', 'href'])('preserves canonical %s URL sanitization', attribute => {
    const props = getRenderedProps(`<iframe ${attribute}="${scriptUrl}"></iframe>`);

    expect(props[attribute]).toBeUndefined();
  });

  it.each(['https://example.com/', '/relative', '#section'])('preserves safe canonical URLs: %s', url => {
    const props = getRenderedProps(`<iframe src="${url}" href="${url}"></iframe>`);

    expect(props.src).toBe(url);
    expect(props.href).toBe(url);
  });

  it.each(['a', 'img'])('filters aliases when the built-in %s override is replaced', tag => {
    const props = getRenderedProps(`<${tag} SRC="${scriptUrl}" HREF="${scriptUrl}" />`, tag);

    expect(props).not.toHaveProperty('SRC');
    expect(props).not.toHaveProperty('HREF');
  });

  it('preserves ordinary Markdown links and images with the built-in overrides', () => {
    const { getByRole } = render(
      <>
        <Markdown>{'[Link](https://example.com/)'}</Markdown>
        <Markdown>{'![Image](/image.png)'}</Markdown>
      </>,
    );

    expect(getByRole('link').getAttribute('href')).toBe('https://example.com/');
    expect(getByRole('img').getAttribute('src')).toBe('/image.png');
  });

  it('preserves case-sensitive component props and children', () => {
    const props = getRenderedProps(
      '<DisplayToggle onText="Show" offText="Hide" className="custom">Content</DisplayToggle>',
      'DisplayToggle',
    );

    expect(props).toEqual(expect.objectContaining({ onText: 'Show', offText: 'Hide', className: 'custom' }));
    expect(props.children).toEqual(['Content']);
  });
});

describe('Markdown renderhtml code blocks', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  it('does not render raw HTML by default', () => {
    const { container } = render(<Markdown>{renderHtmlMarkdown}</Markdown>);

    expect(container.querySelector('.injected')).toBeNull();
    expect(container.textContent).toContain('<div class="injected">raw</div>');
  });

  it('does not render raw HTML when enableRenderHtmlBlock is explicitly false', () => {
    const { container } = render(<Markdown enableRenderHtmlBlock={false}>{renderHtmlMarkdown}</Markdown>);

    expect(container.querySelector('.injected')).toBeNull();
  });

  it('renders raw HTML only when enableRenderHtmlBlock is opted into', () => {
    const { container } = render(<Markdown enableRenderHtmlBlock>{renderHtmlMarkdown}</Markdown>);

    expect(container.querySelector('.injected')).not.toBeNull();
  });

  it('warns when enableRenderHtmlBlock is opted into', () => {
    render(<Markdown enableRenderHtmlBlock>{renderHtmlMarkdown}</Markdown>);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('enableRenderHtmlBlock'));
  });
});
