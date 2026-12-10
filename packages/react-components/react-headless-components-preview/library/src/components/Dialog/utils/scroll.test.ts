import { lockDocumentScroll, unlockDocumentScroll } from './scroll';

describe('document scroll lock', () => {
  it('ignores a document without a body', () => {
    const doc = document.implementation.createHTMLDocument();
    doc.body.remove();

    expect(() => {
      lockDocumentScroll(doc);
      unlockDocumentScroll(doc);
    }).not.toThrow();
  });
});
