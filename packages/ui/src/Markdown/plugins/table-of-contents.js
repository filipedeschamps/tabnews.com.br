const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6';

// A formula rendered by KaTeX repeats itself: once hidden, for the eyes, and once as MathML, which
// carries the TeX source in an `annotation`. The buttons other plugins add to a heading have no
// text of their own, but they are not part of it either.
const IGNORED_SELECTOR = '[aria-hidden="true"], annotation, button';

/**
 * @typedef {Object} TableOfContentsHeading
 * @property {number} depth - From 1 to 6, the level of the heading.
 * @property {string} id - The `id` the heading has on the page.
 * @property {string} text - The text of the heading, without its formatting.
 */

/**
 * Lists the headings of the content, with the same `id` they have on the page, so that they can be
 * linked from outside the markdown body.
 *
 * It reads the headings from the rendered markup, not from the tree of the processor: after
 * hydration, the markup on screen is the one the server rendered, and a formula in a heading gives
 * it a different `id` there, since only the server renders math while the tree is built.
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
    viewerEffect({ markdownBody }) {
      const headings = [...markdownBody.querySelectorAll(HEADING_SELECTOR)]
        .map((heading) => ({ depth: Number(heading.tagName[1]), id: heading.id, text: getText(heading) }))
        .filter(({ id, text }) => id && text && !footnoteLabelIds.has(id));

      onChange(headings);
    },
  };
}

function getText(heading) {
  const clone = heading.cloneNode(true);

  clone.querySelectorAll(IGNORED_SELECTOR).forEach((element) => element.remove());

  return clone.textContent.replace(/\s+/g, ' ').trim();
}
