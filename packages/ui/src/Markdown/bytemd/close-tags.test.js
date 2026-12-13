import { defaultKeymap, history, undo } from '@codemirror/commands';
import { EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';

import { closeTags } from './close-tags.mjs';
import { markdownKeymap, markdownLanguage } from './lang-markdown.mjs';

// In the texts, `|` is the cursor.
describe('ui', () => {
  describe('bytemd closeTags', () => {
    it.each([
      ['a block', '<details|', '<details>|</details>'],
      ['a block with attributes', '<div title="a>b"|', '<div title="a>b">|</div>'],
      ['a block in a quote', '> <details|', '> <details>|</details>'],
      ['a tag inside a block', '<details>\n<summary|\n</details>', '<details>\n<summary>|</summary>\n</details>'],
      ['a tag with the name of a closed one', '<div><div|</div>', '<div><div>|</div></div>'],
      ['a tag whose `>` is already there', '<details|>', '<details>|</details>'],
    ])('closes %s on `>`', (_, text, expected) => {
      expect(type(text, '>')).toBe(expected);
    });

    it.each([
      ['a closed tag', '<div|</div>', '<div>|</div>'],
      ['a void element', '<div><br|', '<div><br>|'],
      ['a tag that closes itself', '<div/|', '<div/>|'],
      ['a closing tag', '<div>a</div|', '<div>a</div>|'],
      ['a comparison', '<div>1 |', '<div>1 >|'],
      ['an attribute', '<div title="|"', '<div title=">|"'],
      ['a comment', '<div><!-- <p|', '<div><!-- <p>|'],
      ['a tag in the middle of a paragraph', 'a <b|', 'a <b>|'],
      ['a code block', '```\n<div|\n```', '```\n<div>|\n```'],
    ])('leaves %s as it is on `>`', (_, text, expected) => {
      expect(type(text, '>')).toBe(expected);
    });

    it.each([
      ['the innermost open element', '<details>\n<summary>a<|', '<details>\n<summary>a</summary>|'],
      ['the outer one once the inner is closed', '<div><p>a</p><br><|', '<div><p>a</p><br></div>|'],
      ['the inner one when only the outer is closed', '<div><p>a<|</div>', '<div><p>a</p>|</div>'],
      ['nothing when the element is closed ahead', '<div>a<|</div>', '<div>a</|</div>'],
      ['nothing when every element is closed', '<div>a</div><|', '<div>a</div></|'],
      ['nothing outside a tag', '<div>a|', '<div>a/|'],
    ])('completes %s on `/`', (_, text, expected) => {
      expect(type(text, '/')).toBe(expected);
    });

    it.each([
      ['splits the tags', '<details>|</details>', '<details>\n|\n</details>'],
      ['keeps the indentation', '<div>\n  <p>|</p>\n</div>', '<div>\n  <p>\n  |\n  </p>\n</div>'],
      ['keeps the marks of a quote', '> <p>|</p>', '> <p>\n> |\n> </p>'],
      ['only breaks the line when there is something between the tags', '<p>a|</p>', '<p>a\n|</p>'],
      ['leaves a list to the Markdown', '- <p>|</p>', '- <p>\n- |</p>'],
    ])('%s on Enter', (_, text, expected) => {
      const view = createView(text);

      view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));

      expect(getText(view)).toBe(expected);
    });

    it('takes back only the closing tag when undoing', () => {
      const view = createView('<details|');

      typeInto(view, '>');
      undo(view);

      expect(getText(view)).toBe('<details>|');
    });
  });
});

function type(text, character) {
  const view = createView(text);

  typeInto(view, character);

  return getText(view);
}

function createView(text) {
  const view = new EditorView({
    state: EditorState.create({
      doc: text.replace('|', ''),
      selection: { anchor: text.indexOf('|') },
      extensions: [
        history(),
        markdownLanguage,
        closeTags,
        Prec.high(keymap.of(markdownKeymap)),
        keymap.of(defaultKeymap),
      ],
    }),
  });

  onTestFinished(() => view.destroy());

  return view;
}

// As the view does with the text that comes from the browser.
function typeInto(view, text) {
  const { head } = view.state.selection.main;
  const insert = () =>
    view.state.update({
      changes: { from: head, insert: text },
      selection: { anchor: head + text.length },
      userEvent: 'input.type',
    });
  const isHandled = view.state
    .facet(EditorView.inputHandler)
    .some((handler) => handler(view, head, head, text, insert));

  if (!isHandled) view.dispatch(insert());
}

function getText(view) {
  const { head } = view.state.selection.main;

  return `${view.state.sliceDoc(0, head)}|${view.state.sliceDoc(head)}`;
}
