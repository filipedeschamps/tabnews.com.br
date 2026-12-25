import {
  acceptCompletion,
  autocompletion,
  closeCompletion,
  completionStatus,
  insertCompletionText,
  pickedCompletion,
} from '@codemirror/autocomplete';
import { syntaxTree } from '@codemirror/language';
import { Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { nameToEmoji } from 'gemoji';

// The same map `remark-gemoji` uses to render the shortcodes, so the editor suggests exactly what the viewer
// knows, and nothing is added to the bundle besides `@codemirror/autocomplete`.
const options = Object.entries(nameToEmoji).map(([name, emoji]) => ({ label: `:${name}:`, apply: insertEmoji, emoji }));

// Where a `:` is text, and not the start of a shortcode.
const literalNodes = new Set(['InlineCode', 'FencedCode', 'CodeBlock', 'Autolink', 'URL', 'HTMLBlock', 'Comment']);

// A shortcode starts after a space or punctuation that opens something, so `10:30` and `http://` stay as they are.
const shortcodeBefore = /(?:^|[\s([{"'])(:[\w+-]*)$/;

/**
 * Suggests the emoji when `:` is followed by two characters of its name, as on GitHub, and inserts the emoji
 * itself, which reads the same anywhere the text goes.
 */
export function emojiSource(context) {
  const line = context.state.doc.lineAt(context.pos);
  const match = shortcodeBefore.exec(line.text.slice(0, context.pos - line.from));

  if (!match) return null;

  const shortcode = match[1];

  if (shortcode.length < 3 && !context.explicit) return null;

  for (let node = syntaxTree(context.state).resolveInner(context.pos, -1); node; node = node.parent) {
    if (literalNodes.has(node.name)) return null;
  }

  return {
    from: context.pos - shortcode.length,
    options,
    validFor: /^:[\w+-]*$/,
  };
}

// With a space after it, to go on with the sentence or start another shortcode. One that is already there is reused.
function insertEmoji(view, completion, from, to) {
  const end = view.state.sliceDoc(to, to + 1) === ' ' ? to + 1 : to;

  view.dispatch({
    ...insertCompletionText(view.state, `${completion.emoji} `, from, end),
    annotations: pickedCompletion.of(completion),
  });
}

// The same look as the dropdowns of the toolbar, `.bytemd-dropdown` in `editor.css`, in the box of the
// `light-border` theme of tippy.
const theme = EditorView.theme({
  '.cm-tooltip.cm-tooltip-autocomplete': {
    backgroundColor: 'var(--bgColor-default)',
    color: 'var(--fgColor-default)',
    border: 'none',
    borderRadius: '6px',
    boxShadow: 'var(--shadow-floating-small)',
    overflow: 'hidden',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': {
    fontFamily: 'inherit',
    fontSize: '14px',
    maxHeight: '320px',
    minWidth: '200px',
    padding: '4px 0',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
    height: '32px',
    padding: '4px 12px',
    lineHeight: '24px',
    cursor: 'pointer',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li:hover, .cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    backgroundColor: 'var(--control-transparent-bgColor-selected)',
    color: 'var(--fgColor-default)',
  },
  '.cm-completionEmoji': {
    display: 'inline-block',
    width: '24px',
    marginRight: '4px',
    textAlign: 'center',
  },
  '.cm-completionMatchedText': {
    textDecoration: 'none',
    fontWeight: '600',
  },
});

export const emojiCompletion = [
  autocompletion({
    override: [emojiSource],
    icons: false,
    addToOptions: [
      {
        position: 20,
        render(completion) {
          const element = document.createElement('span');
          element.className = 'cm-completionEmoji';
          element.textContent = completion.emoji;
          return element;
        },
      },
    ],
  }),
  // Besides the `Enter` of CodeMirror. While the list is closed, `Tab` is left to the indentation.
  Prec.highest(keymap.of([{ key: 'Tab', run: acceptCompletion }])),
  // The forms cancel the edit on `Escape`. While the list is open, it only closes the list. Not with the
  // `stopPropagation` of a key binding: CodeMirror merges the bindings of a key, so it would also hold back the
  // `Escape` that only clears a selection.
  Prec.highest(
    EditorView.domEventHandlers({
      keydown(event, view) {
        if (event.key !== 'Escape' || completionStatus(view.state) !== 'active') return false;

        closeCompletion(view);
        event.preventDefault();
        event.stopPropagation();
        return true;
      },
    }),
  ),
  theme,
];
