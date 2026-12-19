import { createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';

import Content from 'interface/components/Content';

vi.mock('interface', async (importOriginal) => ({
  ...(await importOriginal()),
  useUser: () => ({ user: { id: 'reader-id' }, fetchUser: () => {} }),
}));

vi.mock('next/router', () => ({ useRouter: () => ({ push: () => {}, asPath: '/author/post-slug' }) }));

const { confirm } = vi.hoisted(() => ({ confirm: vi.fn() }));

// Publishing a short body asks for a confirmation, which is mounted outside the React tree.
vi.mock('@/TabNewsUI', async (importOriginal) => ({
  ...(await importOriginal()),
  useConfirm: () => confirm,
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

beforeEach(() => {
  localStorage.clear();
  confirm.mockReset().mockResolvedValue(true);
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

describe('Content edit cancellation', () => {
  const publishedContent = {
    id: 'post-id',
    owner_id: 'reader-id',
    owner_username: 'reader',
    parent_id: null,
    slug: 'post-slug',
    status: 'published',
    title: 'Título original',
    body: 'Corpo original',
    source_url: null,
  };

  const titleInput = () => screen.getByRole('textbox', { name: /Título/ });

  function changeTitle(value) {
    fireEvent.change(titleInput(), { target: { value } });
  }

  function cancel() {
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  }

  function waitForViewMode() {
    return waitFor(() => expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument());
  }

  it('should not ask for confirmation when nothing was changed', async () => {
    render(<Content content={publishedContent} mode="edit" />);

    cancel();

    await waitForViewMode();
    expect(confirm).not.toHaveBeenCalled();
  });

  it('should not ask for confirmation when the change was undone', async () => {
    render(<Content content={publishedContent} mode="edit" />);

    changeTitle('Título alterado');
    changeTitle(publishedContent.title);
    cancel();

    await waitForViewMode();
    expect(confirm).not.toHaveBeenCalled();
  });

  it.each(['Título alterado', ''])('should ask for confirmation when the title was changed to "%s"', async (title) => {
    render(<Content content={publishedContent} mode="edit" />);

    changeTitle(title);
    cancel();

    await waitForViewMode();
    expect(confirm).toHaveBeenCalledOnce();
  });

  it('should ask for confirmation when a changed draft was restored', async () => {
    localStorage.setItem(
      'content-edit-post-id',
      JSON.stringify({ title: publishedContent.title, body: 'Corpo do rascunho', source_url: '' }),
    );
    render(<Content content={publishedContent} mode="edit" />);

    cancel();

    await waitForViewMode();
    expect(confirm).toHaveBeenCalledOnce();
  });

  it('should keep editing when the confirmation is refused', async () => {
    confirm.mockResolvedValue(false);
    render(<Content content={publishedContent} mode="edit" />);

    changeTitle('Título alterado');
    cancel();

    await waitFor(() => expect(confirm).toHaveBeenCalledOnce());
    expect(titleInput()).toHaveValue('Título alterado');
  });

  it.each([
    ['title', 'input[name="title"]'],
    ['markdown editor', '.cm-content'],
  ])('should handle the `Escape` pressed in the %s, so it does not close the confirmation', async (_, selector) => {
    render(<Content content={publishedContent} mode="edit" />);

    await waitFor(() => expect(document.querySelector(selector)).toBeInTheDocument());
    changeTitle('Título alterado');

    const field = document.querySelector(selector);
    const event = createEvent.keyDown(field, { key: 'Escape' });
    fireEvent(field, event);

    expect(event.defaultPrevented).toBe(true);
    await waitForViewMode();
    expect(confirm).toHaveBeenCalledOnce();
  });
});
