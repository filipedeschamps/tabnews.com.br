import { EditorView } from '@codemirror/view';

import { createCodeMirror } from './codemirror6.mjs';

describe('ui', () => {
  describe('bytemd codemirror6', () => {
    // Without it, CodeMirror does not place the list of emojis.
    it.each([
      ['is in view below an `innerHeight` cut by the virtual keyboard', { top: 347, bottom: 647 }, true],
      ['is out of view below the page', { top: 700, bottom: 1000 }, false],
      ['is out of view above the page', { top: -400, bottom: -100 }, false],
    ])('%s', (_, rect, expected) => {
      vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(320);
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(660);
      onTestFinished(() => vi.restoreAllMocks());

      const view = mountEditor();
      vi.spyOn(view.dom, 'getBoundingClientRect').mockReturnValue(rect);

      expect(view.inView).toBe(expected);
    });
  });
});

function mountEditor() {
  const element = document.createElement('div');
  document.body.append(element);

  const editor = createCodeMirror()(element, { value: '', tabSize: 2, indentUnit: 2 });
  onTestFinished(() => {
    editor.destroy();
    element.remove();
  });

  return EditorView.findFromDOM(element.querySelector('.cm-editor'));
}
