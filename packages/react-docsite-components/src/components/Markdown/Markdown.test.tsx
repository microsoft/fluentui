import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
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

  it('preserves trusted embedded HTML', () => {
    const { getByTitle } = render(
      <Markdown>{'<iframe title="Report" src="https://example.com/report"></iframe>'}</Markdown>,
    );

    expect(getByTitle('Report').tagName).toBe('IFRAME');
    expect(getByTitle('Report').getAttribute('src')).toBe('https://example.com/report');
  });

  it('preserves component overrides for embedded HTML', () => {
    const iframe = jest.fn((_props: React.IframeHTMLAttributes<HTMLIFrameElement>) => null);

    render(
      <Markdown overrides={{ iframe }}>{'<iframe title="Report" src="https://example.com/report"></iframe>'}</Markdown>,
    );

    expect(iframe).toHaveBeenCalled();
    expect(iframe.mock.calls[0][0].src).toBe('https://example.com/report');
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
    const { getByRole } = render(
      <Markdown>{'<DisplayToggle label="Theme" onText="Dark" offText="Light">Preview</DisplayToggle>'}</Markdown>,
    );

    const toggle = getByRole('switch');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
  });
});
