// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';

import EditProfile from 'pages/perfil';

vi.mock('next/router', () => ({
  useRouter: vi.fn(),
}));

// The page only needs the current user and the error-message formatter from
// `interface`; the real hook would fetch the session from the API.
vi.mock('interface', () => ({
  createErrorMessage: (responseBody) => responseBody.message,
  getLoginUrl: () => '/login',
  suggestEmail: () => null,
  useUser: () => ({
    user: {
      username: 'usuarioTeste',
      email: 'usuario@teste.com.br',
      description: 'Descrição atual',
      notifications: true,
    },
    fetchUser: vi.fn(),
    isLoading: false,
  }),
}));

// DefaultLayout renders the full app Header and the Editor needs browser APIs
// jsdom doesn't implement; neither is what this test is about.
vi.mock('@/TabNewsUI', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    DefaultLayout: ({ children }) => children,
    Editor: () => null,
    useConfirm: () => () => Promise.resolve(true),
  };
});

describe('pages > perfil', () => {
  beforeEach(() => {
    useRouter.mockReturnValue({ asPath: '/perfil', push: vi.fn() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should show the API error and stop loading when saving with an expired session (401)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        status: 401,
        json: () =>
          Promise.resolve({
            name: 'UnauthorizedError',
            message: 'Você não possui permissão para executar esta ação.',
            action: 'Verifique se você está logado.',
            status_code: 401,
          }),
      }),
    );

    render(<EditProfile />);

    // Change something so the form actually sends a PATCH.
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => screen.getByText('Você não possui permissão para executar esta ação.'));

    expect(screen.getByRole('button', { name: 'Salvar' })).not.toBeDisabled();
  });
});
