import { ThemeProvider } from '@primer/react';
import { waitFor } from '@testing-library/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';

import { EditorSkeleton } from './EditorSkeleton';
import { MarkdownEditor } from './LazyMarkdownEditor';
import classes from './Markdown.module.css';

describe('ui', () => {
  describe('LazyMarkdownEditor', () => {
    it('holds the place of the editor with its height until the chunk arrives', async () => {
      const container = await render({ initialHeight: '200px' });
      const skeleton = container.querySelector(`.${classes.EditorSkeleton}`);

      expect(skeleton).toHaveAttribute('aria-busy', 'true');
      expect(skeleton.querySelector(`.${classes.EditorSkeletonBody}`).style.height).toBe('200px');

      await waitFor(() => expect(container.querySelector('.bytemd')).not.toBeNull());

      expect(container.querySelector(`.${classes.EditorSkeleton}`)).toBeNull();
    });

    it('renders the editor right away once the chunk is loaded', async () => {
      const container = await render();

      expect(container.querySelector('.bytemd')).not.toBeNull();
      expect(container.querySelector(`.${classes.EditorSkeleton}`)).toBeNull();
    });

    it('gives the skeleton the default height of the editor', () => {
      const html = renderToStaticMarkup(<EditorSkeleton />);

      expect(html).toContain('height:30vh');
    });
  });
});

async function render(props) {
  const container = document.createElement('div');

  document.body.appendChild(container);

  await act(() => {
    createRoot(container).render(
      <ThemeProvider>
        <MarkdownEditor value="" onChange={() => {}} {...props} />
      </ThemeProvider>,
    );
  });

  return container;
}
