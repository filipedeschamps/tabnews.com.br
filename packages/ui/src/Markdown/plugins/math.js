// Adapted from `@bytemd/plugin-math@1.22.0`, under the MIT license in `../bytemd/LICENSE`.
import remarkMath from 'remark-math';

const formulaIcon =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 48 48"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="m40 9-3-3H8l18 18L8 42h29l3-3"/></svg>';
const inlineIcon =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 48 48"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="m37 9-3-3H8l17 18L8 42h26l3-3M5 24h10M33 24h10"/></svg>';
const blockIcon =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 48 48"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="m36 11-3-3H12l16 16-16 16h21l3-3M6 5v38M42 5v38"/></svg>';

const actions = [
  {
    icon: formulaIcon,
    handler: {
      type: 'dropdown',
      actions: [
        {
          title: 'Fórmula em linha',
          icon: inlineIcon,
          cheatsheet: '$fórmula$',
          handler: {
            type: 'action',
            click({ editor, wrapText }) {
              wrapText('$');
              editor.focus();
            },
          },
        },
        {
          title: 'Bloco de Fórmula',
          icon: blockIcon,
          cheatsheet: '$$↵fórmula↵$$',
          handler: {
            type: 'action',
            click({ appendBlock, codemirror, editor }) {
              const { line } = appendBlock('$$\n\\TeX\n$$');

              editor.setSelection(codemirror.Pos(line + 1, 0), codemirror.Pos(line + 1, 4));
              editor.focus();
            },
          },
        },
      ],
    },
  },
];

/**
 * Parses the math, and renders on the client whatever `katexMathPlugin` did not render on the server.
 * @param {Object} [options]
 * @param {Object} [options.katexOptions]
 * @returns {import('bytemd').BytemdPlugin}
 */
export function mathPlugin({ katexOptions } = {}) {
  async function renderMath(markdownBody, selector, displayMode) {
    const elements = markdownBody.querySelectorAll(selector);

    if (elements.length === 0) return;

    // On demand, to keep `katex` out of the pages without math.
    const { default: katex } = await import('katex');

    elements.forEach((element) => {
      katex.render(element.innerText, element, { ...katexOptions, displayMode, throwOnError: false });
    });
  }

  return {
    actions,
    remark: (processor) => processor.use(remarkMath),

    viewerEffect({ markdownBody }) {
      renderMath(markdownBody, '.math.math-inline', false);
      renderMath(markdownBody, '.math.math-display', true);
    },
  };
}
