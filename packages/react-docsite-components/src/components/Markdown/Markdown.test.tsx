import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Markdown } from './Markdown';

// CodeSnippet pulls in react-syntax-highlighter's untranspiled ESM build, which jest can't parse.
jest.mock('../CodeSnippet/index', () => {
  const mockCodeSnippet = (props: React.PropsWithChildren<{ language?: string }>) => (
    <code data-language={props.language}>{props.children}</code>
  );
  return { CodeSnippet: mockCodeSnippet };
});

// Same problem via react-monaco-editor, reached through this barrel.
jest.mock('../../utilities/index2', () => ({
  removeAnchorLink: (url: string) => url.split('#')[0],
}));

const renderHtmlMarkdown = ['```renderhtml', '<div class="injected">raw</div>', '```'].join('\n');
// eslint-disable-next-line no-script-url -- Inert fixture captured by an override, never loaded in a browsing context.
const scriptUrl = 'javascript:void(0)';

function getRenderedProps(markdown: string, tag = 'img') {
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
    const tag = attribute.toLowerCase() === 'src' ? 'img' : 'a';
    const props = getRenderedProps(`<${tag} ${attribute}="${scriptUrl}" />`, tag);

    expect(props).not.toHaveProperty(attribute);
    expect(props[attribute.toLowerCase()]).toBeUndefined();
  });

  it.each([
    '<img SRC="data:text/html,test" />',
    '<IMG sRc="data:text/html,test" />',
    '<img src="https://example.com/" SRC="data:text/html,test" />',
    '<img SRC="data:text/html,test" src="https://example.com/" />',
  ])('does not forward attribute aliases from %s', markdown => {
    const props = getRenderedProps(markdown, markdown.indexOf('<IMG') === 0 ? 'IMG' : 'img');

    expect(props).not.toHaveProperty('SRC');
    expect(props).not.toHaveProperty('sRc');
    expect(props.src === undefined || props.src === 'https://example.com/').toBe(true);
  });

  it.each(['SRC', 'sRc', 'HREF', 'hReF'])('omits unsafe %s URLs when rendering native HTML elements', attribute => {
    const tag = attribute.toLowerCase() === 'src' ? 'img' : 'a';
    const html = renderToStaticMarkup(
      <Markdown overrides={{ [tag]: tag }}>{`<${tag} ${attribute}="${scriptUrl}" />`}</Markdown>,
    );

    expect(html).toContain(`<${tag}`);
    expect(html).not.toContain(`${attribute}=`);
    expect(html).not.toContain(`${attribute.toLowerCase()}=`);
    expect(html).not.toContain(scriptUrl);
  });

  it('preserves safe canonical URLs when rendering native HTML elements', () => {
    const html = renderToStaticMarkup(
      <Markdown overrides={{ img: 'img' }}>{'<img src="https://example.com/" />'}</Markdown>,
    );

    expect(html).toContain('src="https://example.com/"');
  });

  it.each(['src', 'href'])('preserves canonical %s URL sanitization', attribute => {
    const tag = attribute === 'src' ? 'img' : 'a';
    const props = getRenderedProps(`<${tag} ${attribute}="${scriptUrl}" />`, tag);

    expect(props[attribute]).toBeUndefined();
  });

  it.each(['https://example.com/', '/relative', '#section'])('preserves safe canonical URLs: %s', url => {
    const imageProps = getRenderedProps(`<img src="${url}" />`);
    const linkProps = getRenderedProps(`<a href="${url}">Link</a>`, 'a');

    expect(imageProps.src).toBe(url);
    expect(linkProps.href).toBe(url);
  });

  it.each(['SRC', 'sRc', 'HREF', 'hReF'])('preserves safe %s attributes for overrides', attribute => {
    const tag = attribute.toLowerCase() === 'src' ? 'img' : 'a';
    const props = getRenderedProps(`<${tag} ${attribute}="https://example.com/" />`, tag);

    expect(props[attribute]).toBe('https://example.com/');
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

describe('Markdown HTML attributes', () => {
  it.each([undefined, null])('preserves empty Markdown rendering for %s children', children => {
    const { container } = render(<Markdown>{children}</Markdown>);

    expect(container.textContent).toBe('');
  });

  it.each(['formaction', 'formAction', 'FORMACTION'])('rejects script URLs in button %s props', attribute => {
    const button = jest.fn((_props: React.ButtonHTMLAttributes<HTMLButtonElement>) => null);

    render(
      <Markdown overrides={{ button }}>
        {`<form><button type="submit" ${attribute}="javascript:void(0)">Open report</button></form>`}
      </Markdown>,
    );

    expect(button).toHaveBeenCalled();
    expect(button.mock.calls[0][0].formAction).toBeUndefined();
    expect(button.mock.calls[0][0].type).toBe('submit');
  });

  // eslint-disable-next-line no-script-url
  it.each(['javascript:void(0)', 'vbscript:msgbox(0)', 'data:text/html,example', 'java&#x09;script:void(0)'])(
    'rejects unsafe form actions with enableRenderHtmlBlock off: %s',
    url => {
      const button = jest.fn((_props: React.ButtonHTMLAttributes<HTMLButtonElement>) => null);

      render(
        <Markdown enableRenderHtmlBlock={false} overrides={{ button }}>
          {`<form><button type="submit" formaction="${url}">Open report</button></form>`}
        </Markdown>,
      );

      expect(button).toHaveBeenCalled();
      expect(button.mock.calls[0][0].formAction).toBeUndefined();
    },
  );

  it.each([
    ['form', 'action', 'action'],
    ['input', 'formaction', 'formAction'],
    ['object', 'data', 'data'],
  ])('rejects script URLs in %s %s', (tag, attribute, prop) => {
    const component = jest.fn((_props: Record<string, unknown>) => null);

    render(
      <Markdown overrides={{ [tag]: component }}>{`<${tag} ${attribute}="javascript:void(0)"></${tag}>`}</Markdown>,
    );

    expect(component).toHaveBeenCalled();
    expect(component.mock.calls[0][0][prop]).toBeUndefined();
  });

  it('preserves safe form URLs and the default Fluent button', () => {
    const { container, getByRole } = render(
      <Markdown>
        {
          '<form action="/reports"><button type="submit" formaction="https://example.com/report">Open report</button></form>'
        }
      </Markdown>,
    );

    expect(container.querySelector('form')?.getAttribute('action')).toBe('/reports');
    expect(getByRole('button').getAttribute('formaction')).toBe('https://example.com/report');
    expect(getByRole('button').className).toContain('ms-mdButton');
  });

  it('preserves supported embedded documentation HTML and the default image override', () => {
    const { container, getByRole } = render(
      <Markdown>
        {'<div class="ms-Grid"><div class="ms-Grid-row">' +
          '<img alt="Report" src="https://example.com/report.png" /></div></div>'}
      </Markdown>,
    );

    expect(container.querySelector('.ms-Grid > .ms-Grid-row')).not.toBeNull();
    expect(getByRole('img', { name: 'Report' }).getAttribute('src')).toBe('https://example.com/report.png');
    expect(container.querySelector('.ms-mdImage img')).toBe(getByRole('img', { name: 'Report' }));
  });

  it('preserves component overrides for embedded HTML', () => {
    const img = jest.fn((_props: React.ImgHTMLAttributes<HTMLImageElement>) => null);

    render(<Markdown overrides={{ img }}>{'<img alt="Report" src="https://example.com/report.png" />'}</Markdown>);

    expect(img).toHaveBeenCalled();
    expect(img.mock.calls[0][0].src).toBe('https://example.com/report.png');
  });

  it.each(['script', 'iframe', 'style'])('escapes %s tags using the default tag filter', tag => {
    const source = `<${tag}>Filtered content</${tag}>`;
    const { container } = render(<Markdown>{source}</Markdown>);

    expect(container.querySelector(tag)).toBeNull();
    expect(container.textContent).toBe(source);
  });

  it('does not bypass tag filtering for component overrides', () => {
    const iframe = jest.fn((_props: React.IframeHTMLAttributes<HTMLIFrameElement>) => null);
    const source = '<iframe title="Report" src="https://example.com/report"></iframe>';

    const { container } = render(<Markdown overrides={{ iframe }}>{source}</Markdown>);

    expect(iframe).not.toHaveBeenCalled();
    expect(container.textContent).toBe(source);
  });

  it('preserves Markdown formatting and links', () => {
    const { getByRole } = render(<Markdown>{'# Reports\n\n[Open report](https://example.com/report)'}</Markdown>);

    expect(getByRole('heading', { level: 1 }).textContent).toContain('Reports');
    expect(getByRole('link', { name: 'Open report' }).getAttribute('href')).toBe('https://example.com/report');
  });

  it('preserves the code snippet language', () => {
    const { container } = render(<Markdown>{'```tsx\nconst report = true;\n```'}</Markdown>);

    expect(container.querySelector('pre code')?.getAttribute('data-language')).toBe('tsx');
  });

  it('preserves embedded documentation components', () => {
    const { getByRole, getByText } = render(
      <Markdown>
        {'<DisplayToggle label="Theme" onText="Dark" offText="Light" onClass="dark" offClass="light">' +
          '<span class="dark">Dark preview</span><span class="light">Light preview</span></DisplayToggle>'}
      </Markdown>,
    );

    const toggle = getByRole('switch');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(getByText('Light')).toBeTruthy();
    expect(getComputedStyle(getByText('Dark preview')).display).toBe('none');
    expect(getComputedStyle(getByText('Light preview')).display).not.toBe('none');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(getByText('Dark')).toBeTruthy();
    expect(getComputedStyle(getByText('Dark preview')).display).not.toBe('none');
    expect(getComputedStyle(getByText('Light preview')).display).toBe('none');
  });

  it('preserves only the non-event DisplayToggle props without weakening URL sanitization', () => {
    const displayToggle = jest.fn((_props: Record<string, unknown>) => null);

    render(
      <Markdown overrides={{ DisplayToggle: displayToggle }}>
        {'<DisplayToggle label="Theme > preview"\n onText=\'Dark\' onClass="dark" ' +
          'onclick="ignored()" formaction="javascript:void(0)" />'}
      </Markdown>,
    );

    expect(displayToggle).toHaveBeenCalled();
    expect(displayToggle.mock.calls[0][0]).toMatchObject({
      label: 'Theme > preview',
      onText: 'Dark',
      onClass: 'dark',
    });
    expect(displayToggle.mock.calls[0][0].onclick).toBeUndefined();
    expect(displayToggle.mock.calls[0][0].formAction).toBeUndefined();
  });

  it.each(['`%s`', '```html\n%s\n```', '    %s'])('keeps literal DisplayToggle code unchanged: %s', format => {
    const source = '<DisplayToggle onText="Dark" onClass="dark">Preview</DisplayToggle>';
    const { container } = render(<Markdown>{format.replace('%s', source)}</Markdown>);

    expect(container.querySelector('code')?.textContent).toBe(source);
  });

  it('does not interpret other attribute values or existing data attributes as DisplayToggle props', () => {
    const displayToggle = jest.fn((_props: Record<string, unknown>) => null);

    render(
      <Markdown overrides={{ DisplayToggle: displayToggle }}>
        {'<DisplayToggle label="Example onText=\'Example\'" onText="Dark" ' +
          'data-fluent-markdown-ontext="Unchanged" />'}
      </Markdown>,
    );

    expect(displayToggle.mock.calls[0][0]).toMatchObject({
      label: "Example onText='Example'",
      onText: 'Dark',
      'data-fluent-markdown-ontext': 'Unchanged',
    });
  });

  it('does not preserve on-prefixed attributes on other components', () => {
    const button = jest.fn((_props: Record<string, unknown>) => null);

    render(
      <Markdown overrides={{ button }}>
        {'<button onText="Dark" onClass="dark">Preview</button><DisplayToggle onText="Dark" />'}
      </Markdown>,
    );

    expect(button.mock.calls[0][0].onText).toBeUndefined();
    expect(button.mock.calls[0][0].onClass).toBeUndefined();
  });
});
