import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

describe('Content deletion', () => {
  const ownComment = {
    id: 'own-comment-id',
    owner_id: 'reader-id',
    owner_username: 'reader',
    parent_id: 'post-id',
    slug: 'own-comment-slug',
    status: 'published',
    body: 'Um comentário que será apagado',
    published_at: '2026-01-01T00:00:00.000Z',
  };

  afterEach(() => {
    fetch.mockImplementation(() => Promise.resolve(new Response(JSON.stringify(publishedReply), { status: 201 })));
  });

  async function deleteContent() {
    fireEvent.click(screen.getByRole('button', { name: 'Editar conteúdo' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Apagar' }));
  }

  it('should tell the page which content was deleted', async () => {
    fetch.mockImplementation(() => Promise.resolve(new Response(JSON.stringify(ownComment), { status: 200 })));
    const onDelete = vi.fn();

    render(<Content content={ownComment} mode="view" onDelete={onDelete} />);

    await deleteContent();

    await waitFor(() => expect(screen.getByText('Conteúdo excluído')).toBeInTheDocument());
    expect(onDelete).toHaveBeenCalledExactlyOnceWith('own-comment-id');
  });

  it('should not tell the page when the deletion fails', async () => {
    fetch.mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ message: 'Erro', action: 'Tente de novo.' }), { status: 400 })),
    );
    const onDelete = vi.fn();

    render(<Content content={ownComment} mode="view" onDelete={onDelete} />);

    await deleteContent();

    await waitFor(() => expect(screen.getByText(/Erro/)).toBeInTheDocument());
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByText('Conteúdo excluído')).not.toBeInTheDocument();
  });
});

describe('Content mode', () => {
  it('should follow a later change of the "mode" prop', () => {
    const { rerender } = render(<Content content={repliedContent} rootContent={rootContent} mode="compact" />);

    expect(button('Responder para author')).toBeInTheDocument();

    rerender(<Content content={repliedContent} rootContent={rootContent} mode="deleted" />);

    expect(screen.getByText('Conteúdo excluído')).toBeInTheDocument();
    expect(screen.queryByText('Publicar')).not.toBeInTheDocument();

    rerender(<Content content={repliedContent} rootContent={rootContent} mode="compact" />);

    expect(button('Responder para author')).toBeInTheDocument();
    expect(screen.queryByText('Conteúdo excluído')).not.toBeInTheDocument();
  });
});
