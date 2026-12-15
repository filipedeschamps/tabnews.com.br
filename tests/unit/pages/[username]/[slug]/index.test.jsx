// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import Post from 'pages/[username]/[slug]';

vi.mock('interface', async (importOriginal) => ({
  ...(await importOriginal()),
  useUser: () => ({ user: { id: 'reader-id', features: [] }, fetchUser: () => {} }),
}));

vi.mock('next/router', () => ({ useRouter: () => ({ push: () => {}, asPath: '/author/post-slug' }) }));

// DefaultLayout renders the full app Header, which is unrelated to the comment tree. Confetti needs
// a canvas context, which jsdom doesn't implement.
vi.mock('@/TabNewsUI', async (importOriginal) => ({
  ...(await importOriginal()),
  Confetti: () => null,
  DefaultLayout: ({ children }) => children,
}));

// Deleting asks for a confirmation, which is mounted outside the React tree. It is mocked where it
// comes from, since `Content` is loaded by `@/TabNewsUI` itself, before its mock is in place.
vi.mock('@tabnews/ui', async (importOriginal) => ({
  ...(await importOriginal()),
  useConfirm: () => vi.fn().mockResolvedValue(true),
}));

const publishedAt = '2026-01-01T00:00:00.000Z';

function buildContent({ id, owner = 'reader', parent_id = 'post-id', children = [], ...rest }) {
  return {
    id,
    owner_id: `${owner}-id`,
    owner_username: owner,
    parent_id,
    slug: `${id}-slug`,
    status: 'published',
    body: `Corpo de ${id}`,
    tabcoins: 1,
    created_at: publishedAt,
    published_at: publishedAt,
    updated_at: publishedAt,
    children,
    children_deep_count: children.reduce((count, child) => count + 1 + child.children_deep_count, 0),
    ...rest,
  };
}

function buildPost(id = 'post-id', owner = 'author') {
  const nestedReply = buildContent({ id: 'nested-reply', owner: 'other', parent_id: 'middle-comment' });
  const middleComment = buildContent({ id: 'middle-comment', children: [nestedReply] });
  const leafComment = buildContent({ id: 'leaf-comment' });

  return buildContent({
    id,
    owner,
    parent_id: null,
    title: `Título de ${id}`,
    children: [middleComment, leafComment],
  });
}

function renderPost(contentFound) {
  return render(<Post contentFound={contentFound} contentMetadata={{}} />);
}

// The closest element around the body that has the options of that content.
function optionsButtonOf(body) {
  let element = screen.getByText(body);

  while (!within(element).queryByRole('button', { name: 'Editar conteúdo' })) {
    element = element.parentElement;
  }

  return within(element).getByRole('button', { name: 'Editar conteúdo' });
}

async function deleteComment(body) {
  fireEvent.click(optionsButtonOf(body));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Apagar' }));
}

// `Tooltip` renders a hidden copy of its children to reserve their space, so the buttons are
// counted through the tooltip that labels them.
function replyButtons() {
  return screen.queryAllByRole('tooltip', { name: /^Responder para / });
}

describe('pages > [username] > [slug]', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify({ status: 'deleted' }), { status: 200 }))),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('removes a deleted comment without replies from the tree', async () => {
    renderPost(buildPost());

    expect(replyButtons()).toHaveLength(4);

    await deleteComment('Corpo de leaf-comment');

    // `Content` shows the placeholder first, and the tree drops the row once it gets the new list.
    await waitFor(() => expect(replyButtons()).toHaveLength(3));
    expect(screen.queryByText('Corpo de leaf-comment')).not.toBeInTheDocument();
    expect(screen.queryByText('Conteúdo excluído')).not.toBeInTheDocument();
  });

  it('keeps a deleted comment with replies as a placeholder, without replying or voting', async () => {
    renderPost(buildPost());

    const votesBefore = screen.getAllByRole('button', { name: 'Creditar TabCoin' }).length;

    await deleteComment('Corpo de middle-comment');

    await waitFor(() => expect(replyButtons()).toHaveLength(3));
    expect(screen.queryByText('Corpo de middle-comment')).not.toBeInTheDocument();
    expect(screen.getAllByText('Conteúdo excluído')).toHaveLength(1);
    expect(screen.getByText('Corpo de nested-reply')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Creditar TabCoin' })).toHaveLength(votesBefore - 1);
  });

  it('removes the replies and the comment tree when the post itself is deleted', async () => {
    renderPost(buildPost('post-id', 'reader'));

    await deleteComment('Corpo de post-id');

    await waitFor(() => expect(screen.queryByText('Corpo de post-id')).not.toBeInTheDocument());
    expect(screen.queryByText('Corpo de middle-comment')).not.toBeInTheDocument();
    expect(replyButtons()).toHaveLength(0);
  });

  it('starts with nothing deleted after navigating to another post', async () => {
    const { rerender } = renderPost(buildPost());

    await deleteComment('Corpo de leaf-comment');

    await waitFor(() => expect(replyButtons()).toHaveLength(3));

    rerender(<Post contentFound={buildPost('another-post-id')} contentMetadata={{}} />);

    expect(screen.getByText('Corpo de leaf-comment')).toBeInTheDocument();
    expect(replyButtons()).toHaveLength(4);
  });
});
