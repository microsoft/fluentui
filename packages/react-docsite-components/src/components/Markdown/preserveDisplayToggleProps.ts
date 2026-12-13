import * as React from 'react';
import type { MarkdownToJSX } from 'markdown-to-jsx';

export function preserveDisplayToggleProps(source: string | null | undefined): {
  children: string;
  createElement?: MarkdownToJSX.Options['createElement'];
} {
  source = source ?? '';
  let prefix = 'data-fluent-markdown-';
  while (source.indexOf(prefix) !== -1) {
    prefix += '-';
  }
  const aliases = { onText: `${prefix}ontext`, onClass: `${prefix}onclass` };

  // Alias these two non-event props until element creation; the parser strips all quoted on* attributes.
  const children = source.replace(
    /<([A-Za-z][\w:.-]*)(?=[\s/>])(?:[^"'<>]|"[^"]*"|'[^']*')*>/g,
    (tag: string, name: string) =>
      /^[A-Z]/.test(name) && name.toLowerCase() === 'displaytoggle'
        ? tag.replace(
            /"[^"]*"|'[^']*'|(\s+)(onText|onClass)(?=\s*=)/g,
            (attribute: string, whitespace: string | undefined, prop: 'onText' | 'onClass') =>
              whitespace ? whitespace + aliases[prop] : attribute,
          )
        : tag,
  );

  if (children === source) {
    return { children };
  }

  const restore = (text: string): string =>
    text.split(aliases.onText).join('onText').split(aliases.onClass).join('onClass');
  // Tags in literal Markdown (including code examples) must keep their original spelling.
  const restoreChild = (child: React.ReactNode): React.ReactNode =>
    typeof child === 'string' ? restore(child) : Array.isArray(child) ? child.map(restoreChild) : child;

  return {
    children,
    createElement: (type, props, ...childNodes) => {
      const inputProps: Record<string, unknown> = { ...props };
      const restoredProps: Record<string, unknown> = {};
      for (const name of Object.keys(inputProps)) {
        const value = inputProps[name];
        let restoredValue = typeof value === 'string' ? restore(value) : value;
        if (name === 'children' && Array.isArray(value)) {
          restoredValue = value.map(restoreChild);
        } else if (
          name === 'dangerouslySetInnerHTML' &&
          value &&
          typeof value === 'object' &&
          '__html' in value &&
          typeof value.__html === 'string'
        ) {
          restoredValue = { ...value, __html: restore(value.__html) };
        }
        restoredProps[restore(name)] = restoredValue;
      }
      return React.createElement(type, restoredProps, ...childNodes.map(restoreChild));
    },
  };
}
