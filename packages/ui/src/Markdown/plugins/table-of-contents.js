const HEADING_TAG_NAMES = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

/**
 * @typedef {Object} TableOfContentsHeading
 * @property {number} depth - From 1 to 6, the level of the heading.
 * @property {string} id - The `id` given by `rehype-slug`, the same one the heading has on the page.
 * @property {string} text - The text of the heading, without its formatting.
 */

/**
 * Lists the headings of the content, with the same `id` they have on the page, so that they can be
 * linked from outside the markdown body.
 *
 * It reads the tree after `anchorHeadersPlugin` and `removeDuplicateClobberPrefix`, so it must come
 * after them in the plugin list.
 *
 * @param {Object} options
 * @param {string} [options.clobberPrefix='user-content-']
 * @param {(headings: TableOfContentsHeading[]) => void} options.onChange - Called with the headings
 * every time the viewer renders the content.
 * @returns {import('bytemd').BytemdPlugin}
 */
export function tableOfContentsPlugin({ clobberPrefix = 'user-content-', onChange }) {
  // The heading `remark-rehype` adds before the footnotes is not part of the content. Its `id` only
  // has the prefix when one is given to the viewer.
  const footnoteLabelIds = new Set(['footnote-label', `${clobberPrefix}footnote-label`]);

  return {
    rehype: (processor) =>
      processor.use(() => (tree, file) => {
        file.data.tableOfContents = collectHeadings(tree).filter(({ id }) => !footnoteLabelIds.has(id));
      }),
    viewerEffect({ file }) {
      onChange(file.data.tableOfContents ?? []);
    },
  };
}

function collectHeadings(node, headings = []) {
  if (node.type === 'element' && HEADING_TAG_NAMES.has(node.tagName)) {
    const id = node.properties?.id;
    const text = getText(node).replace(/\s+/g, ' ').trim();

    if (id && text) {
      headings.push({ depth: Number(node.tagName[1]), id, text });
    }

    return headings;
  }

  node.children?.forEach((child) => collectHeadings(child, headings));

  return headings;
}

function getText(node) {
  if (node.type === 'text') return node.value;

  // A formula rendered by KaTeX repeats itself: once hidden, for the eyes, and once as MathML,
  // which carries the TeX source in an `annotation`. Only the MathML text is kept.
  if (node.properties?.ariaHidden === 'true' || node.tagName === 'annotation') return '';

  return node.children?.map(getText).join('') ?? '';
}
