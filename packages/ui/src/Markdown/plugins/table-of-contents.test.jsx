import { ThemeProvider } from '@primer/react';
import { act } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';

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
    beforeAll(() => {
      // `@bytemd/plugin-math` reads the formula from `innerText`, which jsdom does not implement.
      Object.defineProperty(HTMLElement.prototype, 'innerText', {
        configurable: true,
        get() {
          return this.textContent;
        },
      });
    });

    afterEach(() => {
      document.body.innerHTML = '';
      vi.restoreAllMocks();
      vi.doUnmock('./katex-math.server');
      vi.resetModules();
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

    it('uses the text of a formula once, without its TeX source', async () => {
      const { container, headings } = await render('## Fórmula $x^2$ no título');

      expect(headings).toStrictEqual([
        { depth: 2, id: container.querySelector('h2').id, text: 'Fórmula x2 no título' },
      ]);
    });

    it('links to the headings rendered by the server after hydration, without warning', async () => {
      const markdown = '## Fórmula $x^2$\n\n## Repetido\n\n## Repetido';
      const container = document.createElement('div');

      container.innerHTML = renderToStaticMarkup(
        <ThemeProvider>
          <MarkdownViewer value={markdown} />
        </ThemeProvider>,
      ).replace(/^(<link[^>]*>)+/, '');
      document.body.append(container);

      const errors = [];
      vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args.join(' ')));

      vi.doMock('./katex-math.server', () => import('./katex-math.browser'));
      vi.resetModules();

      const { ThemeProvider: ClientThemeProvider } = await import('@primer/react');
      const { MarkdownViewer: ClientMarkdownViewer } = await import('../Markdown');
      const onTableOfContentsChange = vi.fn();

      await act(() => {
        hydrateRoot(
          container,
          <ClientThemeProvider>
            <ClientMarkdownViewer value={markdown} onTableOfContentsChange={onTableOfContentsChange} />
          </ClientThemeProvider>,
        );
      });

      const headings = onTableOfContentsChange.mock.lastCall[0];

      expect(headings).toHaveLength(3);
      expect(headings[0].text).toBe('Fórmula x2');
      headings.forEach(({ id }) => expect(container.querySelector(`[id="${id}"]`)).not.toBeNull());
      expect(errors.filter((error) => /hydrat/i.test(error))).toStrictEqual([]);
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
