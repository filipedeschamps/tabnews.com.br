import { CompletionContext, completionStatus, currentCompletions, startCompletion } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import { createCodeMirror } from './codemirror6.mjs';
import { emojiCompletion, emojiSource } from './emoji-completion.mjs';
import { markdownLanguage } from './lang-markdown.mjs';

// In the texts, `|` is the cursor.
describe('ui', () => {
  describe('bytemd emojiCompletion', () => {
    it.each([
      ['at the start of the text', ':sm|'],
      ['after a space', 'Oi :sm|'],
      ['after a parenthesis', 'Oi (:sm|'],
      ['in a list', '- :sm|'],
      ['in a quote', '> :sm|'],
    ])('suggests the emoji %s', (_, text) => {
      const result = complete(text);

      expect(result.from).toBe(text.lastIndexOf(':s'));
      expect(result.options).toContainEqual(expect.objectContaining({ label: ':smile:', emoji: '😄' }));
    });

    it.each([
      ['only the `:`', ':|'],
      ['a single character', ':s|'],
      ['a time', 'Às 10:30|'],
      ['a word before it', 'nota:sm|'],
      ['a URL', 'https://tabnews.com.br|'],
      ['inline code', '`:sm|`'],
      ['a code block', '```\n:sm|\n```'],
      ['the address of a link', '[a](:sm|)'],
      ['a closed shortcode', ':smile:|'],
    ])('suggests nothing with %s', (_, text) => {
      expect(complete(text)).toBeNull();
    });

    it('suggests with a single character when asked for', () => {
      expect(complete(':s|', { explicit: true })).not.toBeNull();
    });

    // The editor in full, since the `Escape` that clears a selection comes from its key map.
    it('closes the list on `Escape`, without letting the form cancel the edit', async () => {
      const { root, view } = mountEditor(createRoot(), ':smi|');
      const formListener = vi.fn();
      root.addEventListener('keydown', formListener);

      await openList(view);
      pressKey(view, 'Escape');

      expect(completionStatus(view.state)).toBeNull();
      expect(formListener).not.toHaveBeenCalled();
    });

    it.each([
      ['the list is closed', 'Oi|', { anchor: 2 }],
      ['it only clears a selection', 'Oi|', { anchor: 0, head: 2 }],
    ])('lets the `Escape` reach the form when %s', (_, text, selection) => {
      const { root, view } = mountEditor(createRoot(), text);
      const formListener = vi.fn();
      root.addEventListener('keydown', formListener);
      view.dispatch({ selection });

      pressKey(view, 'Escape');

      expect(formListener).toHaveBeenCalledOnce();
    });

    it.each([
      ['at the end of the text', 'Oi :tada|', 'Oi 🎉 |'],
      ['before a space, without doubling it', 'Oi :tada| tudo bem?', 'Oi 🎉 |tudo bem?'],
      ['before a line break', 'Oi :tada|\nTudo bem?', 'Oi 🎉 |\nTudo bem?'],
    ])('inserts the selected emoji and a space %s', async (_, text, expected) => {
      const { view } = mountEditor(createRoot(), text);

      await openList(view);
      await waitForKeys();
      pressKey(view, 'Enter');

      expect(view.state.doc.toString()).toBe(expected.replace('|', ''));
      expect(view.state.selection.main.head).toBe(expected.indexOf('|'));
      expect(completionStatus(view.state)).toBeNull();
    });

    it('inserts the selected emoji on `Tab`', async () => {
      const { view } = mountEditor(createRoot(), 'Oi :tada|');

      await openList(view);
      await waitForKeys();
      pressKey(view, 'Tab');

      expect(view.state.doc.toString()).toBe('Oi 🎉 ');
      expect(completionStatus(view.state)).toBeNull();
    });

    it('indents on `Tab` when the list is closed', () => {
      const { view } = mountEditor(createRoot(), '|Oi');

      pressKey(view, 'Tab');

      expect(view.state.doc.toString()).toBe('  Oi');
    });

    it('opens the list out of the editor, whose `clip-path` would cut it, in the root of the portals of Primer', async () => {
      const root = createRoot({ portalRoot: 'true' });
      const { element, view } = mountEditor(root, ':smi|');

      const list = await openList(view);

      expect(element).not.toContainElement(list);
      expect(root).toContainElement(list);
    });

    it('opens the list in the body when there is no root of the portals', async () => {
      const root = createRoot();
      const { view } = mountEditor(root, ':smi|');

      const list = await openList(view);

      expect(root).not.toContainElement(list);
      expect(document.body).toContainElement(list);
    });
  });
});

function createState(text) {
  return EditorState.create({
    doc: text.replace('|', ''),
    selection: { anchor: text.indexOf('|') },
    extensions: [markdownLanguage, emojiCompletion],
  });
}

function complete(text, { explicit = false } = {}) {
  const state = createState(text);

  return emojiSource(new CompletionContext(state, state.selection.main.head, explicit));
}

function createRoot(dataset = {}) {
  const root = document.createElement('div');
  Object.assign(root.dataset, dataset);
  document.body.append(root);
  onTestFinished(() => root.remove());

  return root;
}

// As bytemd creates the editor: through the adapter, in an element of the page.
function mountEditor(root, text) {
  const element = document.createElement('div');
  root.append(element);

  const editor = createCodeMirror()(element, { value: text.replace('|', ''), tabSize: 2, indentUnit: 2 });
  onTestFinished(() => editor.destroy());

  const view = EditorView.findFromDOM(element.querySelector('.cm-editor'));
  view.dispatch({ selection: { anchor: text.indexOf('|') } });

  return { root, element, view };
}

async function openList(view) {
  startCompletion(view);
  await vi.waitFor(() => expect(completionStatus(view.state)).toBe('active'));
  expect(currentCompletions(view.state).length).toBeGreaterThan(0);

  return document.querySelector('.cm-tooltip-autocomplete');
}

// CodeMirror ignores the keys right after the list opens, so as not to accept it by accident.
function waitForKeys() {
  return new Promise((resolve) => setTimeout(resolve, 100));
}

function pressKey(view, key) {
  view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}
