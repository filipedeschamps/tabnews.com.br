import { getProcessor as getBytemdProcessor } from 'bytemd';
import { renderToStaticMarkup } from 'react-dom/server';

import { sanitize, usePlugins } from './pipeline';
import { getProcessor } from './processor';

const markdown = `# Título com **ênfase**

Parágrafo com [link externo](https://example.com), [link interno](https://www.tabnews.com.br/a/b), \`código\` e :rocket:.
Quebra de linha simples.

## Subtítulo

- [x] tarefa feita
- [ ] tarefa pendente

| a | b |
| - | :-: |
| 1 | ~~2~~ |

Uma nota[^1] e uma fórmula $x^2 + y^2$.

$$
\\int_0^1 x\\,dx
$$

\`\`\`js
const a = 1;
\`\`\`

\`\`\`mermaid
graph TD
A-->B
\`\`\`

<details><summary>Resumo</summary><p class="hljs foo" onclick="alert(1)">HTML cru</p></details>

<script>alert(1)</script>
<img src="x" onerror="alert(1)">
<a href="javascript:alert(1)" target="_blank">perigoso</a>

[^1]: A nota.
`;

function getPlugins(options) {
  let plugins;

  function Probe() {
    plugins = usePlugins(options);

    return null;
  }

  renderToStaticMarkup(<Probe />);

  return plugins;
}

describe('ui', () => {
  describe('Markdown processor', () => {
    it.each([
      ['with the default options', {}, undefined],
      ['with a clobber prefix', { clobberPrefix: 'author-content-' }, 'author-content-'],
      ['with trusted links and no math', { areLinksTrusted: true, shouldRenderMath: false }, undefined],
    ])('renders the same markup as the `getProcessor` of bytemd %s', (_, options, clobberPrefix) => {
      const processorOptions = {
        plugins: getPlugins({ shouldAddNofollow: () => true, ...options }),
        remarkRehype: { clobberPrefix, footnoteBackLabel: 'Voltar', footnoteLabel: 'Notas' },
        sanitize: sanitize({ clobberPrefix }),
      };

      const expected = String(getBytemdProcessor(processorOptions).processSync(markdown));
      const actual = String(getProcessor(processorOptions).processSync(markdown));

      expect(expected).toContain('<table>');
      expect(expected).not.toContain('<script');
      expect(actual).toBe(expected);
    });

    it('does not let a custom sanitize schema leak into the next call', () => {
      getProcessor({ sanitize: (schema) => ({ ...schema, tagNames: [] }) });

      expect(String(getProcessor({}).processSync('**negrito**'))).toBe('<p><strong>negrito</strong></p>');
    });
  });
});
