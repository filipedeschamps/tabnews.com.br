import { ThemeProvider } from '@primer/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';

import { MarkdownViewer } from '../Markdown';

async function render(value, props = {}) {
  const container = document.createElement('div');
  const onTableOfContentsChange = vi.fn();

  document.body.append(container);

  await act(() => {
    createRoot(container).render(
      <ThemeProvider>
        <MarkdownViewer value={value} onTableOfContentsChange={onTableOfContentsChange} {...props} />
      </ThemeProvider>,
    );
  });

  return { container, headings: onTableOfContentsChange.mock.lastCall?.[0], onTableOfContentsChange };
}

describe('ui', () => {
  describe('tableOfContentsPlugin', () => {
    afterEach(() => {
      document.body.innerHTML = '';
    });

    it('lists the headings in order, with their depth', async () => {
      const { headings } = await render('# Um\n\ntexto\n\n## Dois\n\n### Três\n\n## Quatro');

      expect(headings).toStrictEqual([
        { depth: 1, id: 'user-content-um', text: 'Um' },
        { depth: 2, id: 'user-content-dois', text: 'Dois' },
        { depth: 3, id: 'user-content-três', text: 'Três' },
        { depth: 2, id: 'user-content-quatro', text: 'Quatro' },
      ]);
    });

    it('gives every heading the id it has on the page', async () => {
      const { container, headings } = await render('## Repetido\n\n## Repetido\n\n<h3>Em HTML</h3>', {
        clobberPrefix: 'Autor-content-',
      });

      expect(headings.map(({ id }) => id)).toStrictEqual([
        'autor-content-repetido',
        'autor-content-repetido-1',
        'autor-content-em-html',
      ]);

      headings.forEach(({ id }) => expect(container.querySelector(`[id="${id}"]`)).not.toBeNull());
    });

    it('uses the text of the heading without its formatting', async () => {
      const { headings } = await render('## Usando `git rebase` com **cuidado** e [links](https://a.com)');

      expect(headings).toStrictEqual([
        {
          depth: 2,
          id: 'user-content-usando-git-rebase-com-cuidado-e-links',
          text: 'Usando git rebase com cuidado e links',
        },
      ]);
    });

    it('skips headings without text and the label of the footnotes', async () => {
      const { headings } = await render('## Título[^1]\n\n## <!-- comentário -->\n\n[^1]: Nota.');
      const { headings: headingsWithPrefix } = await render('## Título[^1]\n\n[^1]: Nota.', {
        clobberPrefix: 'autor-content-',
      });

      expect(headings).toStrictEqual([{ depth: 2, id: 'user-content-título1', text: 'Título1' }]);
      expect(headingsWithPrefix).toStrictEqual([{ depth: 2, id: 'autor-content-título1', text: 'Título1' }]);
    });

    it('lists nothing when there are no headings', async () => {
      const { headings } = await render('Só um parágrafo.');

      expect(headings).toStrictEqual([]);
    });

    it('is not applied without `onTableOfContentsChange`', async () => {
      const { onTableOfContentsChange } = await render('## Título', { onTableOfContentsChange: undefined });

      expect(onTableOfContentsChange).not.toHaveBeenCalled();
    });
  });
});
