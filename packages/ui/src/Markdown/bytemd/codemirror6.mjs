// bytemd@1.22.0 was written for CodeMirror 5. This module creates a CodeMirror 6 editor and exposes it
// through the part of the CodeMirror 5 API that bytemd and our plugins use, so that the rest of
// bytemd works unchanged.
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorSelection, EditorState, Prec, Transaction } from '@codemirror/state';
import { EditorView, keymap, placeholder as placeholderExtension, tooltips } from '@codemirror/view';
import { tags } from '@lezer/highlight';

import { closeTags } from './close-tags.mjs';
import { emojiCompletion } from './emoji-completion.mjs';
import { markdownKeymap, markdownLanguage } from './lang-markdown.mjs';

// Where a piece of text has more than one tag, the last rule wins.
const highlightStyle = HighlightStyle.define([
  { tag: tags.list, color: 'var(--color-prettylights-syntax-markup-list)' },
  { tag: tags.quote, color: 'var(--color-prettylights-syntax-markup-inserted-text)' },
  { tag: tags.heading, color: 'var(--color-prettylights-syntax-markup-heading)', fontWeight: '700' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.link, color: 'var(--fgColor-accent)', textDecoration: 'underline' },
  { tag: tags.url, color: 'var(--color-prettylights-syntax-string)' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: tags.monospace, color: 'var(--color-prettylights-syntax-variable)' },
  { tag: tags.contentSeparator, color: 'var(--color-prettylights-syntax-sublimelinter-gutter-mark)' },
]);

// `defaultKeymap` inserts a blank line on `Mod-Enter`, which the forms use to submit. Both keys are here
// because the forms accept either of them on any system, while `Mod` is only one of the two.
const submitKeymap = ['Ctrl-Enter', 'Meta-Enter'].map((key) => ({ key, run: () => true }));

const theme = EditorView.theme({
  '&': {
    height: '100%',
    fontSize: '14px',
    lineHeight: '1.5',
    backgroundColor: 'var(--bgColor-inset)',
  },
  '&.cm-focused': {
    outline: 'none',
    backgroundColor: 'var(--bgColor-default)',
  },
  '.cm-scroller': {
    fontFamily: 'SFMono-Regular, Consolas, Liberation Mono, Menlo, monospace',
    lineHeight: 'inherit',
  },
  '.cm-content': {
    maxWidth: '800px',
    width: '100%',
    margin: '0 auto',
    padding: '16px 0',
    // CodeMirror sets black or white. This is the color of the system on iOS, and the one of the text elsewhere.
    caretColor: 'auto',
  },
  '.cm-line': {
    padding: '0 4%',
  },
  '.cm-placeholder': {
    color: 'var(--bgColor-muted)',
  },
  // Safari on iOS zooms into the page when focusing text smaller than 16px. Inside `@media`, `&` would be
  // replaced by the query itself, so the rule targets `.cm-content`.
  '@media (max-width: 767px), (pointer: coarse)': {
    '.cm-content': {
      fontSize: '16px',
    },
  },
});

function Pos(line, ch) {
  return { line, ch };
}

// CodeMirror 5 names the keys with the letter in upper case (`Ctrl-B`), and 6 with the one `event.key` has.
function toCodeMirror6Key(name) {
  return name.replace(/-([A-Z])$/, (_, letter) => `-${letter.toLowerCase()}`);
}

// The tooltips, such as the list of emojis, go out of the editor, because the `clip-path` of `.bytemd-editor` cuts
// even the fixed elements inside it. They go where Primer puts its overlays, the `BaseStyles`, inside the element
// that declares the colors of the theme as variables. The body does not have them.
function findTooltipParent(element) {
  return element.closest('[data-portal-root]') ?? element.ownerDocument.body;
}

// CodeMirror only places the tooltips while the editor is in view, but checks it with `innerHeight`, which a virtual
// keyboard may shrink without moving the elements. The tooltips would then stay hidden until a scroll.
class Editor extends EditorView {
  get inView() {
    const { top, bottom } = this.dom.getBoundingClientRect();

    return top < this.dom.ownerDocument.documentElement.clientHeight && bottom > 0;
  }
}

function createEditor(element, options) {
  const listeners = { change: [], scroll: [] };
  const extraKeyMaps = [];
  const keyMapCompartment = new Compartment();

  const contentAttributes = {};
  if (options.spellcheck) contentAttributes.spellcheck = 'true';
  // CodeMirror 6 turns it off by default, which keeps the iOS keyboard from correcting and suggesting words.
  if (options.autocorrect) contentAttributes.autocorrect = 'on';
  if (options.autocapitalize) contentAttributes.autocapitalize = options.autocapitalize;

  function emit(type) {
    listeners[type].forEach((listener) => listener(adapter));
  }

  function buildKeyMaps() {
    return Prec.high(
      keymap.of(
        extraKeyMaps.flatMap((keyMap) =>
          Object.entries(keyMap).map(([key, handler]) => ({
            key: toCodeMirror6Key(key),
            preventDefault: true,
            run: () => {
              handler(adapter);
              return true;
            },
          })),
        ),
      ),
    );
  }

  const view = new Editor({
    parent: element,
    state: EditorState.create({
      doc: options.value ?? '',
      extensions: [
        history(),
        EditorView.lineWrapping,
        EditorState.tabSize.of(options.tabSize),
        indentUnit.of(' '.repeat(options.indentUnit)),
        markdownLanguage,
        closeTags,
        emojiCompletion,
        tooltips({ parent: findTooltipParent(element) }),
        Prec.high(keymap.of(markdownKeymap)),
        syntaxHighlighting(highlightStyle),
        keyMapCompartment.of(buildKeyMaps()),
        keymap.of([...submitKeymap, indentWithTab, ...defaultKeymap, ...historyKeymap]),
        EditorView.contentAttributes.of(contentAttributes),
        options.placeholder ? placeholderExtension(options.placeholder) : [],
        EditorView.updateListener.of((update) => {
          if (update.docChanged) emit('change');
        }),
        theme,
      ],
    }),
  });

  view.scrollDOM.addEventListener('scroll', () => emit('scroll'), { passive: true });

  const doc = () => view.state.doc;

  function toOffset({ line, ch }) {
    if (line < 0) return 0;
    if (line >= doc().lines) return doc().length;
    const docLine = doc().line(line + 1);
    if (ch == null) return docLine.to;
    return docLine.from + Math.max(0, Math.min(ch, docLine.length));
  }

  function toPos(offset) {
    const docLine = doc().lineAt(offset);
    return Pos(docLine.number - 1, offset - docLine.from);
  }

  function toRange({ from, to }) {
    return { from: () => toPos(from), to: () => toPos(to) };
  }

  const adapter = {
    getValue: () => doc().toString(),
    // Text loaded into an empty editor, such as a draft, stays out of the history. Otherwise, undoing would
    // erase it.
    setValue(value) {
      view.dispatch({
        changes: { from: 0, to: doc().length, insert: value },
        annotations: Transaction.addToHistory.of(doc().length > 0),
      });
    },
    focus: () => view.focus(),
    destroy: () => view.destroy(),
    on(type, listener) {
      listeners[type].push(listener);
    },
    addKeyMap(keyMap) {
      extraKeyMaps.push(keyMap);
      view.dispatch({ effects: keyMapCompartment.reconfigure(buildKeyMaps()) });
    },
    removeKeyMap(keyMap) {
      const index = extraKeyMaps.indexOf(keyMap);
      if (index === -1) return;
      extraKeyMaps.splice(index, 1);
      view.dispatch({ effects: keyMapCompartment.reconfigure(buildKeyMaps()) });
    },
    setOption() {},
    setSize: () => view.requestMeasure(),
    getScrollInfo() {
      const { scrollTop, scrollHeight, clientHeight } = view.scrollDOM;
      return { top: scrollTop, height: scrollHeight, clientHeight };
    },
    scrollTo(x, y) {
      if (x != null) view.scrollDOM.scrollLeft = x;
      if (y != null) view.scrollDOM.scrollTop = y;
    },
    heightAtLine(line) {
      return view.lineBlockAt(toOffset(Pos(line, 0))).top + view.documentPadding.top;
    },
    lineCount: () => doc().lines,
    getLine: (line) => doc().line(line + 1).text,
    getCursor: () => toPos(view.state.selection.main.head),
    somethingSelected: () => view.state.selection.ranges.some((range) => !range.empty),
    listSelections: () => view.state.selection.ranges.map(toRange),
    findWordAt(pos) {
      const offset = toOffset(pos);
      return toRange(view.state.wordAt(offset) ?? { from: offset, to: offset });
    },
    getRange: (from, to) => view.state.sliceDoc(toOffset(from), toOffset(to)),
    // As in the `replaceRange` of CodeMirror 5, a selection inside the replaced text moves to its end:
    // the `wrapText` of bytemd relies on it to select the text it has wrapped.
    replaceRange(text, start, end = start) {
      const from = toOffset(start);
      const to = toOffset(end);
      const insertedEnd = from + text.length;
      const delta = text.length - (to - from);
      const map = (offset) => {
        if (offset < from) return offset;
        if (offset <= to) return insertedEnd;
        return offset + delta;
      };
      const { ranges, mainIndex } = view.state.selection;

      view.dispatch({
        changes: { from, to, insert: text },
        selection: EditorSelection.create(
          ranges.map((range) => EditorSelection.range(map(range.anchor), map(range.head))),
          mainIndex,
        ),
      });
    },
    replaceSelection(text) {
      view.dispatch(view.state.replaceSelection(text));
    },
    setSelection(anchor, head) {
      view.dispatch({ selection: EditorSelection.single(toOffset(anchor), toOffset(head)), scrollIntoView: true });
    },
  };

  // CodeMirror 5 keeps the instance in the element of the editor, where the projects that use this
  // package look for it to insert text at the cursor.
  view.dom.CodeMirror = adapter;

  if (options.autofocus) view.focus();

  return adapter;
}

export function createCodeMirror() {
  return Object.assign(createEditor, { Pos });
}
