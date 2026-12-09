import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import Content from 'interface/components/Content';

vi.mock('interface', async (importOriginal) => ({
  ...(await importOriginal()),
  useUser: () => ({ user: { id: 'reader-id' }, fetchUser: () => {} }),
}));

vi.mock('next/router', () => ({ useRouter: () => ({ push: () => {}, asPath: '/author/post-slug' }) }));

// Publishing a short body asks for a confirmation, which is mounted outside the React tree.
vi.mock('@/TabNewsUI', async (importOriginal) => ({
  ...(await importOriginal()),
  useConfirm: () => vi.fn().mockResolvedValue(true),
}));

const rootContent = { id: 'post-id', title: 'Post title' };
const repliedContent = { owner_id: 'author-id', owner_username: 'author', parent_id: 'post-id', slug: 'post-slug' };
const publishedReply = {
  id: 'reply-id',
  owner_id: 'reader-id',
  owner_username: 'reader',
  parent_id: 'post-id',
  slug: 'reply-slug',
  status: 'published',
  body: 'A minha resposta',
};

// The `ui` project runs without isolation, so the globals touched here are restored afterwards.
beforeAll(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(publishedReply), { status: 201 }))),
  );
});

afterAll(() => {
  vi.unstubAllGlobals();
});

function renderReplyBox() {
  render(<Content content={repliedContent} rootContent={rootContent} mode="compact" />);
}

// `Tooltip` renders a hidden copy of its children to reserve their space, so the buttons are
// reached through the tooltip that labels them.
function button(tooltipText) {
  return within(screen.getByRole('tooltip', { name: tooltipText })).getByRole('button');
}

function publishReply() {
  fireEvent.click(button('Responder para author'));
  fireEvent.click(screen.getByText('Publicar'));

  return waitFor(() => expect(screen.getByText(publishedReply.body)).toBeInTheDocument());
}

describe('Content reply box', () => {
  it('should keep the share button of the replied content while replying and after publishing', async () => {
    renderReplyBox();

    expect(screen.getByRole('button', { name: 'Compartilhar publicação' })).toBeInTheDocument();

    fireEvent.click(button('Responder para author'));

    expect(screen.getByRole('button', { name: 'Compartilhar publicação' })).toBeInTheDocument();

    await publishReply();

    expect(screen.getByRole('button', { name: 'Compartilhar publicação' })).toBeInTheDocument();
  });

  // Without JavaScript, text-mode browsers (Lynx, w3m, ELinks) ignore `aria-label` and CSS, so the label
  // must be in the server HTML, and only once.
  it('should render the share button label once as text in the server HTML', () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Content content={repliedContent} rootContent={rootContent} mode="compact" />);

    expect(within(container).getAllByText('Compartilhar publicação')).toHaveLength(1);
  });

  it('should show the published reply carrying its own share button', async () => {
    renderReplyBox();

    await publishReply();

    // Being inside the article is what makes the button follow the reply, including when it is deleted.
    expect(document.getElementById('reader-reply-slug')).toContainElement(
      screen.getByRole('button', { name: 'Compartilhar comentário' }),
    );
  });

  it('should disable the reply button while replying and once a reply is published', async () => {
    renderReplyBox();

    expect(button('Responder para author')).not.toBeDisabled();

    fireEvent.click(button('Responder para author'));

    expect(button('Responder para author')).toBeDisabled();

    await publishReply();

    expect(button('Responder para author')).toBeDisabled();
  });
});

describe('Content table of contents', () => {
  const post = {
    id: 'post-id',
    owner_id: 'author-id',
    owner_username: 'author',
    parent_id: null,
    slug: 'post-slug',
    status: 'published',
    title: 'Post title',
    published_at: '2026-01-01T00:00:00.000Z',
  };
  const bodyWithHeadings = '## Primeiro\n\nTexto.\n\n### Detalhe\n\nTexto.\n\n## Segundo\n\nTexto.';

  it('should list the headings of a post, linking to their ids', async () => {
    render(<Content content={{ ...post, body: bodyWithHeadings }} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Sumário' }));

    const items = await screen.findAllByRole('menuitem');

    expect(items.map((item) => item.textContent)).toStrictEqual(['Primeiro', 'Detalhe', 'Segundo']);
    expect(items.map((item) => item.getAttribute('href'))).toStrictEqual([
      '#author-content-primeiro',
      '#author-content-detalhe',
      '#author-content-segundo',
    ]);
    items.forEach((item) => expect(document.querySelector(item.getAttribute('href'))).not.toBeNull());
  });

  // The headings are only known once the viewer runs in the browser, so the button must not be in
  // the server HTML, or hydrating it would not match.
  it('should add the table of contents after hydrating the server HTML, without warning', async () => {
    const element = <Content content={{ ...post, body: bodyWithHeadings }} />;
    const container = document.createElement('div');
    const errors = [];

    container.innerHTML = renderToString(element);
    document.body.append(container);

    expect(within(container).queryByRole('button', { name: 'Sumário' })).not.toBeInTheDocument();

    const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args.join(' ')));
    let root;

    await act(() => {
      root = hydrateRoot(container, element);
    });

    expect(await within(container).findByRole('button', { name: 'Sumário' })).toBeInTheDocument();
    expect(errors.filter((error) => /hydrat/i.test(error))).toStrictEqual([]);

    consoleError.mockRestore();
    await act(() => root.unmount());
    container.remove();
  });

  it('should not show the table of contents of a post with a single heading', async () => {
    render(<Content content={{ ...post, body: '## Único\n\nTexto.' }} />);

    await waitFor(() => expect(document.getElementById('author-content-único')).not.toBeNull());

    expect(screen.queryByRole('button', { name: 'Sumário' })).not.toBeInTheDocument();
  });

  it('should not show the table of contents of a comment', async () => {
    render(<Content content={{ ...post, parent_id: 'parent-id', title: null, body: bodyWithHeadings }} />);

    await waitFor(() => expect(document.getElementById('author-content-segundo')).not.toBeNull());

    expect(screen.queryByRole('button', { name: 'Sumário' })).not.toBeInTheDocument();
  });
});
