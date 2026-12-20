import { ThemeProvider } from '@primer/react';
import { userEvent } from '@testing-library/user-event';
import { act } from 'react';
import { createRoot } from 'react-dom/client';

import { MarkdownEditor } from './MarkdownEditor';

// The icons of the toolbar, in the order bytemd builds them: on the left, the eleven of bytemd, of which
// the first is a dropdown, and then the ones of our plugins; on the right, the table of contents,
// write-only and preview-only ones.
const headingIcon = '.bytemd-toolbar-left [bytemd-tippy-path="0"]';
const codeBlockIcon = '.bytemd-toolbar-left [bytemd-tippy-path="7"]';
const unorderedListIcon = '.bytemd-toolbar-left [bytemd-tippy-path="8"]';
const orderedListIcon = '.bytemd-toolbar-left [bytemd-tippy-path="9"]';
const strikethroughIcon = '.bytemd-toolbar-left [bytemd-tippy-path="11"]';
const taskIcon = '.bytemd-toolbar-left [bytemd-tippy-path="12"]';
const tableIcon = '.bytemd-toolbar-left [bytemd-tippy-path="13"]';
const mathIcon = '.bytemd-toolbar-left [bytemd-tippy-path="14"]';
const mermaidIcon = '.bytemd-toolbar-left [bytemd-tippy-path="15"]';
const tableOfContentsIcon = '.bytemd-toolbar-right [bytemd-tippy-path="1"]';
const writeOnlyIcon = '.bytemd-toolbar-right [bytemd-tippy-path="2"]';
const previewOnlyIcon = '.bytemd-toolbar-right [bytemd-tippy-path="3"]';

// bytemd inserts a block after the first empty line from the cursor on, and adds one to the end when there is none.
const blockInsertionCases = [
  ['after an empty line', 'one\n'],
  ['without an empty line', 'one'],
];

describe('ui', () => {
  describe('MarkdownEditor', () => {
    it('starts write-only', async () => {
      const { container } = await renderEditor();

      expect(container.querySelector(writeOnlyIcon)).toHaveClass('bytemd-toolbar-icon-active');
      expect(container.querySelector('.bytemd-editor').style.width).toBe('calc(100% - 0px)');
      expect(container.querySelector('.bytemd-preview').style.display).toBe('none');
    });

    it('does not take the focus away from the page when it mounts', async () => {
      const { container } = await renderEditor();

      expect(container.contains(document.activeElement)).toBe(false);
    });

    it('stays write-only when the table of contents opens', async () => {
      const { container } = await renderEditor();

      await click(container, tableOfContentsIcon);

      expect(container.querySelector('.bytemd-editor').style.width).toBe('calc(100% - 280px)');
      expect(container.querySelector('.bytemd-preview').style.display).toBe('none');
    });

    it('stays write-only when the page renders it again', async () => {
      const { container, rerender } = await renderEditor();

      await rerender({ value: 'draft' });

      expect(container.querySelector('.bytemd-preview').style.display).toBe('none');
    });

    it('shows only the preview once the reader asks for it', async () => {
      const { container } = await renderEditor();

      await click(container, previewOnlyIcon);

      expect(container.querySelector('.bytemd-editor').style.display).toBe('none');
      expect(container.querySelector('.bytemd-preview').style.width).toBe('calc(100% - 0px)');
    });

    it('shows both panes once the reader leaves the write-only one, and focuses the editor on the way back', async () => {
      const { container } = await renderEditor();

      await click(container, writeOnlyIcon);

      expect(container.querySelector('.bytemd-editor').style.width).toBe('50%');
      expect(container.querySelector('.bytemd-preview').style.width).toBe('50%');
      expect(container.contains(document.activeElement)).toBe(false);

      await click(container, writeOnlyIcon);

      expect(container.querySelector('.bytemd-preview').style.display).toBe('none');
      expect(container.contains(document.activeElement)).toBe(true);
    });

    it('focuses the text area when it is asked to', async () => {
      const { container } = await renderEditor({ autoFocus: true });

      expect(container.contains(document.activeElement)).toBe(true);
    });

    it('opens in a single pane outside the split mode too', async () => {
      const { container } = await renderEditor({ mode: 'tab' });

      expect(container.querySelector('.bytemd-preview').style.display).toBe('none');
    });

    it('survives the throttled scroll sync of bytemd when it is unmounted right after a scroll', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });

      const { container, unmount } = await renderEditor();

      // The first call runs on the leading edge; it takes a second one to schedule the trailing
      // edge, which is the call that outlives the editor.
      scroll(container);
      scroll(container);

      await unmount();

      // bytemd only nulls the preview element the scroll sync dereferences on the next flush of
      // Svelte, which any other bytemd component mounting triggers.
      await renderEditor();

      expect(() => vi.advanceTimersByTime(2000)).not.toThrow();

      vi.useRealTimers();
    });

    it('holds a scrolled editor only until the scroll sync of bytemd has run', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });

      const { container, unmount } = await renderEditor();
      const byteMd = container.querySelector('.bytemd');

      scroll(container);

      await unmount();

      // What detaches the markup of bytemd is its `$destroy`; React only takes away the element
      // around it.
      expect(byteMd.parentNode).not.toBeNull();

      vi.advanceTimersByTime(2000);

      expect(byteMd.parentNode).toBeNull();

      vi.useRealTimers();
    });

    it('destroys an editor that was never scrolled as soon as it unmounts', async () => {
      const { container, unmount } = await renderEditor();
      const byteMd = container.querySelector('.bytemd');

      await unmount();

      expect(byteMd.parentNode).toBeNull();
    });

    it('opens a dropdown inside the toolbar, without tippy complaining about it', async () => {
      const { container } = await renderEditor();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      await hover(container, headingIcon);

      expect(container.querySelector('.bytemd-toolbar .bytemd-dropdown')).not.toBeNull();
      expect(warn).not.toHaveBeenCalled();
    });

    it('keeps the toolbar actions of the split mode', async () => {
      const { container } = await renderEditor();

      expect(container.querySelectorAll('.bytemd-toolbar-left > *').length).toBeGreaterThan(2);
      expect(container.querySelector(writeOnlyIcon)).not.toBeNull();
    });

    it('bolds the word under the cursor, and takes the bold back', async () => {
      const { container } = await renderEditor({ value: 'one two' });
      const editor = codeMirror(container);

      editor.setSelection({ line: 0, ch: 5 }, { line: 0, ch: 5 });
      press(container, { key: 'b', ctrlKey: true });

      expect(editor.getValue()).toBe('one **two**');
      expect(selectedText(editor)).toBe('two');

      press(container, { key: 'b', ctrlKey: true });

      expect(editor.getValue()).toBe('one two');
      expect(selectedText(editor)).toBe('two');
    });

    it('bolds the selection', async () => {
      const { container } = await renderEditor({ value: 'one two three' });
      const editor = codeMirror(container);

      editor.setSelection({ line: 0, ch: 0 }, { line: 0, ch: 7 });
      press(container, { key: 'b', ctrlKey: true });

      expect(editor.getValue()).toBe('**one two** three');
      expect(selectedText(editor)).toBe('one two');
    });

    it('strikes the selection through', async () => {
      const { container } = await renderEditor({ value: 'one two' });
      const editor = codeMirror(container);

      editor.setSelection({ line: 0, ch: 4 }, { line: 0, ch: 7 });
      await click(container, strikethroughIcon);

      expect(editor.getValue()).toBe('one ~~two~~');
      expect(selectedText(editor)).toBe('two');
    });

    it('turns every selected line into a task', async () => {
      const { container } = await renderEditor({ value: 'one\ntwo\nthree' });
      const editor = codeMirror(container);

      editor.setSelection({ line: 0, ch: 1 }, { line: 1, ch: 1 });
      await click(container, taskIcon);

      expect(editor.getValue()).toBe('- [ ] one\n- [ ] two\nthree');
    });

    it.each([
      ['unordered', unorderedListIcon, '- one\n- two'],
      ['ordered', orderedListIcon, '1. one\n2. two'],
      ['task', taskIcon, '- [ ] one\n- [ ] two'],
    ])('toggles the %s list of the selected lines', async (_, icon, list) => {
      const { container } = await renderEditor({ value: 'one\ntwo' });
      const editor = codeMirror(container);

      editor.setSelection({ line: 0, ch: 0 }, { line: 1, ch: 3 });
      await click(container, icon);

      expect(editor.getValue()).toBe(list);
      expect(selectedText(editor)).toBe(list);

      await click(container, icon);

      expect(editor.getValue()).toBe('one\ntwo');
      expect(selectedText(editor)).toBe('one\ntwo');
    });

    it('toggles only the list of the line under the cursor when nothing is selected', async () => {
      const { container } = await renderEditor({ value: '- one\n- two\n- three' });
      const editor = codeMirror(container);

      editor.setSelection({ line: 1, ch: 3 }, { line: 1, ch: 3 });
      await click(container, unorderedListIcon);

      expect(editor.getValue()).toBe('- one\ntwo\n- three');
    });

    it.each(blockInsertionCases)('inserts a table %s, and selects its heading', async (_, value) => {
      const { container } = await renderEditor({ value });
      const editor = codeMirror(container);

      await click(container, tableIcon);

      expect(editor.getValue()).toBe('one\n\n| Cabeçalho da tabela |  |\n| --- | --- |\n|  |  |\n');
      expect(selectedText(editor)).toBe('Cabeçalho da tabela');
    });

    it('turns the selection into an inline formula', async () => {
      const { container } = await renderEditor({ value: 'one x^2' });
      const editor = codeMirror(container);

      editor.setSelection({ line: 0, ch: 4 }, { line: 0, ch: 7 });
      await clickDropdownItem(container, mathIcon, 'Fórmula em linha');

      expect(editor.getValue()).toBe('one $x^2$');
      expect(selectedText(editor)).toBe('x^2');
    });

    it.each(blockInsertionCases)('inserts a block formula %s, and selects its content', async (_, value) => {
      const { container } = await renderEditor({ value });
      const editor = codeMirror(container);

      await clickDropdownItem(container, mathIcon, 'Bloco de Fórmula');

      expect(editor.getValue()).toBe('one\n\n$$\n\\TeX\n$$');
      expect(selectedText(editor)).toBe('\\TeX');
    });

    it.each(blockInsertionCases)('inserts a mermaid diagram %s, and selects its source', async (_, value) => {
      const { container } = await renderEditor({ value });
      const editor = codeMirror(container);

      await clickDropdownItem(container, mermaidIcon, 'Fluxograma');

      expect(editor.getValue()).toBe('one\n\n```mermaid\ngraph TD\nStart --> Stop\n```');
      expect(selectedText(editor)).toBe('graph TD\nStart --> Stop');
    });

    it.each(blockInsertionCases)('inserts a code block %s, and selects its language', async (_, value) => {
      const { container } = await renderEditor({ value });
      const editor = codeMirror(container);

      await click(container, codeBlockIcon);

      expect(editor.getValue()).toBe('one\n\n```js\n```');
      expect(selectedText(editor)).toBe('js');
    });

    it('continues a list on Enter', async () => {
      const { container } = await renderEditor({ value: '- one' });
      const editor = codeMirror(container);

      editor.setSelection({ line: 0, ch: 5 }, { line: 0, ch: 5 });
      press(container, { key: 'Enter' });

      expect(editor.getValue()).toBe('- one\n- ');
    });

    it('removes the mark of the list on Backspace', async () => {
      const { container } = await renderEditor({ value: '- one\n- ' });
      const editor = codeMirror(container);

      editor.setSelection({ line: 1, ch: 2 }, { line: 1, ch: 2 });
      press(container, { key: 'Backspace' });

      expect(editor.getValue()).toBe('- one\n  ');
    });

    it.each([
      ['Ctrl+Enter', { ctrlKey: true }],
      ['Cmd+Enter', { metaKey: true }],
    ])('keeps the text unchanged on %s, and lets the page handle the event', async (_, modifier) => {
      const onKeyDown = vi.fn();
      const { container } = await renderEditor({ value: 'one', onKeyDown });
      const editor = codeMirror(container);

      editor.setSelection({ line: 0, ch: 3 }, { line: 0, ch: 3 });

      const event = press(container, { key: 'Enter', ...modifier });

      expect(editor.getValue()).toBe('one');
      // Otherwise the browser could still insert a line break by itself.
      expect(event.defaultPrevented).toBe(true);
      expect(onKeyDown).toHaveBeenCalledExactlyOnceWith(event);
    });

    it('keeps the text loaded into an empty editor when undoing', async () => {
      const { container, rerender } = await renderEditor();
      const editor = codeMirror(container);

      await rerender({ value: 'draft' });

      expect(editor.getValue()).toBe('draft');

      press(container, { key: 'z', ctrlKey: true });

      expect(editor.getValue()).toBe('draft');

      editor.setSelection({ line: 0, ch: 5 }, { line: 0, ch: 5 });
      editor.replaceSelection(' edited');

      expect(editor.getValue()).toBe('draft edited');

      press(container, { key: 'z', ctrlKey: true });

      expect(editor.getValue()).toBe('draft');
    });

    it('recovers the typed text when undoing a load that replaced it', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });

      const { container, rerender } = await renderEditor();
      const editor = codeMirror(container);

      editor.replaceSelection('typed');

      // The history groups the changes made within 500 ms of each other.
      vi.advanceTimersByTime(1000);

      await rerender({ value: 'draft' });

      expect(editor.getValue()).toBe('draft');

      press(container, { key: 'z', ctrlKey: true });

      expect(editor.getValue()).toBe('typed');

      vi.useRealTimers();
    });

    // The page passes back each value in a render, which can come after the next edit, as the space that the
    // autocorrect of iOS adds right after replacing the word.
    it('keeps the text typed after the value the page passes back', async () => {
      const { container, rerender } = await renderEditor({ value: 'Parabens' });
      const editor = codeMirror(container);

      editor.replaceRange('Parabéns', { line: 0, ch: 0 }, { line: 0, ch: 8 });
      editor.replaceRange(' ', { line: 0, ch: 8 });

      await rerender({ value: 'Parabéns' });

      expect(editor.getValue()).toBe('Parabéns ');

      await rerender({ value: 'Parabéns ' });

      expect(editor.getValue()).toBe('Parabéns ');
    });

    it('takes a value the editor has not emitted, even after typing', async () => {
      const { container, rerender } = await renderEditor();
      const editor = codeMirror(container);

      editor.replaceSelection('typed');

      await rerender({ value: 'typed' });
      await rerender({ value: '' });

      expect(editor.getValue()).toBe('');
    });

    it('indents on Tab and unindents on Shift+Tab', async () => {
      const { container } = await renderEditor({ value: 'one' });
      const editor = codeMirror(container);

      press(container, { key: 'Tab' });

      expect(editor.getValue()).toBe('    one');

      press(container, { key: 'Tab', shiftKey: true });

      expect(editor.getValue()).toBe('one');
    });

    it('checks the spelling, corrects the words and capitalizes the sentences', async () => {
      const { container } = await renderEditor();
      const content = container.querySelector('.cm-content');

      expect(content).toHaveAttribute('contenteditable', 'true');
      expect(content).toHaveAttribute('spellcheck', 'true');
      expect(content).toHaveAttribute('autocorrect', 'on');
      expect(content).toHaveAttribute('autocapitalize', 'sentences');
      // The text predicted ahead of the cursor stays off, as it can interfere with the editor.
      expect(content).toHaveAttribute('writingsuggestions', 'false');
    });

    it('lets the page insert text at the cursor through the element of the editor', async () => {
      const onChange = vi.fn();
      const { container } = await renderEditor({ value: 'Hello, !', onChange });
      const editor = container.querySelector('.cm-content').closest('.cm-editor').CodeMirror;

      editor.setSelection({ line: 0, ch: 7 }, { line: 0, ch: 7 });
      editor.replaceSelection('user');

      expect(editor.getValue()).toBe('Hello, user!');
      expect(onChange).toHaveBeenLastCalledWith('Hello, user!');
    });

    it('stops listening to the document once it is unmounted', async () => {
      const { unmount } = await renderEditor();
      const removeEventListener = vi.spyOn(document, 'removeEventListener');

      await unmount();

      expect(removeEventListener).toHaveBeenCalledWith('selectionchange', expect.any(Function));

      removeEventListener.mockRestore();
    });
  });
});

function codeMirror(container) {
  return container.querySelector('.cm-editor').CodeMirror;
}

function selectedText(editor) {
  const [selection] = editor.listSelections();

  return editor.getRange(selection.from(), selection.to());
}

function press(container, init) {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });

  container.querySelector('.cm-content').dispatchEvent(event);

  return event;
}

function scroll(container) {
  container.querySelector('.cm-scroller').dispatchEvent(new Event('scroll'));
}

function click(container, selector) {
  return userEvent.setup().click(container.querySelector(selector));
}

function hover(container, selector) {
  return userEvent.setup().hover(container.querySelector(selector));
}

async function clickDropdownItem(container, selector, title) {
  await hover(container, selector);

  const items = [...container.querySelectorAll('.bytemd-dropdown-item')];

  await userEvent.setup().click(items.find(({ textContent }) => textContent.trim() === title));
}

async function renderEditor(props) {
  const container = document.createElement('div');
  const root = createRoot(container);

  document.body.appendChild(container);

  function rerender(nextProps) {
    return act(() => {
      root.render(
        <ThemeProvider>
          <MarkdownEditor value="" onChange={() => {}} {...nextProps} />
        </ThemeProvider>,
      );
    });
  }

  await rerender(props);

  return { container, rerender, unmount: () => act(() => root.unmount()) };
}
