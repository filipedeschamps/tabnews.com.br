import { syntaxTree } from '@codemirror/language';
import { Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';

// A comment, or a whole tag: `/` when it closes, the name, and the attributes.
const tagPattern = /<!--[^]*?(?:-->|$)|<(\/?)([a-z][\w:.-]*)((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi;
const voidElements = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));

/**
 * Closes the HTML tags while typing: `>` adds the closing tag after the cursor, and `</` completes the name of
 * the open element. `Enter` between the two tags leaves each of them on its own line.
 *
 * Like the `autoCloseTags` of `@codemirror/lang-html`, which would bring the parsers of HTML, CSS and JavaScript
 * along, it only acts in an HTML block, and not on a tag in the middle of a paragraph.
 */
export const closeTags = [
  EditorView.inputHandler.of(closeTag),
  // Ahead of the `Enter` of the Markdown, which continues lists and quotes.
  Prec.high(keymap.of([{ key: 'Enter', run: splitTags }])),
];

function closeTag(view, from, to, text, insertTransaction) {
  if (view.composing || view.state.readOnly || from !== to || (text !== '>' && text !== '/')) return false;

  const block = findHtmlBlock(view.state, from);

  if (!block) return false;

  const before = view.state.sliceDoc(block.from, from) + text;
  const after = view.state.sliceDoc(from, block.to);
  const insert = text === '>' ? getClosingTag(before, after) : getClosingName(before, after);

  if (!insert) return false;

  const typed = insertTransaction();
  const cursor = from + text.length;
  const replacedEnd = cursor + (after.startsWith('>') ? 1 : 0);

  view.dispatch([
    typed,
    // On its own, so that undoing takes back only the part that was not typed.
    typed.state.update({
      changes: { from: cursor, to: replacedEnd, insert },
      selection: { anchor: text === '>' ? cursor : cursor + insert.length },
      userEvent: 'input.complete',
      scrollIntoView: true,
    }),
  ]);

  return true;
}

function splitTags({ state, dispatch }) {
  const { empty, head } = state.selection.main;
  const block = empty && !state.readOnly && findHtmlBlock(state, head);

  if (!block) return false;

  const tag = getLastOpeningTag(state.sliceDoc(block.from, head));
  // The indentation and the marks of a quote. Where anything else comes before the tag, such as the mark of a
  // list, `Enter` is left to the Markdown.
  const prefix = state.doc.lineAt(head).text.match(/^([\s>]*)</)?.[1];

  if (!tag || prefix === undefined || !state.sliceDoc(head, block.to).startsWith(`</${tag[2]}>`)) return false;

  const line = `${state.lineBreak}${prefix}`;

  dispatch(
    state.update({
      changes: { from: head, insert: line + line },
      selection: { anchor: head + line.length },
      userEvent: 'input',
      scrollIntoView: true,
    }),
  );

  return true;
}

function findHtmlBlock(state, position) {
  let node = syntaxTree(state).resolveInner(position, -1);

  while (node && node.name !== 'HTMLBlock') node = node.parent;

  return node;
}

function getClosingTag(before, after) {
  const tag = getLastOpeningTag(before);

  if (!tag) return;

  const name = tag[2];

  if (!isClosedAhead(name, before, after)) return `</${name}>`;
}

// Only a tag that ends where the text does.
function getLastOpeningTag(html) {
  const tag = [...html.matchAll(tagPattern)].at(-1);

  if (tag && tag.index + tag[0].length === html.length && isOpening(tag)) return tag;
}

function getClosingName(before, after) {
  if (!before.endsWith('</')) return;

  const name = getOpenElements(before).open.at(-1);

  if (name && !isClosedAhead(name, before, after)) return `${name}>`;
}

function isClosedAhead(name, before, after) {
  const openCount = getOpenElements(before).open.filter((openName) => openName === name).length;
  const closedCount = getOpenElements(after).unmatched.filter((closedName) => closedName === name).length;

  return closedCount >= openCount;
}

/**
 * @returns {{ open: string[], unmatched: string[] }} The elements left open, from the outermost to the innermost,
 * and the closing tags without an opening one.
 */
function getOpenElements(html) {
  const open = [];
  const unmatched = [];

  for (const tag of html.matchAll(tagPattern)) {
    const [, slash, name] = tag;

    if (slash) {
      const index = open.lastIndexOf(name);

      if (index === -1) unmatched.push(name);
      else open.length = index;
    } else if (isOpening(tag)) {
      open.push(name);
    }
  }

  return { open, unmatched };
}

function isOpening([, slash, name, attributes]) {
  return Boolean(name) && !slash && !attributes.endsWith('/') && !voidElements.has(name.toLowerCase());
}
