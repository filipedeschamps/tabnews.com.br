import { render, screen } from '@testing-library/react';
import { act } from 'react';

const helpers = vi.hoisted(() => ({ isProduction: false }));

vi.mock('@tabnews/helpers', () => helpers);
vi.mock('next/script', () => ({ default: () => null }));

const originalFetch = window.fetch;

function challengedResponse() {
  return new Response(null, { status: 403, headers: { 'cf-mitigated': 'challenge' } });
}

function okResponse() {
  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}

function mockTurnstileApi({ onExecute = (options) => options.callback('token') } = {}) {
  window.turnstile = {
    render: vi.fn(() => 'widget-id'),
    execute: vi.fn((_element, options) => onExecute(options)),
    remove: vi.fn(),
  };
}

async function renderTurnstile(sitekey = 'site-key') {
  vi.stubEnv('NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY', sitekey);
  const { Turnstile } = await import('.');
  render(<Turnstile />);
  if (window.onloadTurnstileCallback) act(() => window.onloadTurnstileCallback());
}

beforeEach(() => {
  vi.resetModules();
  helpers.isProduction = false;
});

afterEach(() => {
  window.fetch = originalFetch;
  delete window.onloadTurnstileCallback;
  delete window.turnstile;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('ui', () => {
  describe('Turnstile', () => {
    it('leaves `fetch` untouched without a site key', async () => {
      const fetchMock = vi.spyOn(window, 'fetch');

      await renderTurnstile('');

      expect(window.fetch).toBe(fetchMock);
    });

    it('returns the response when it is not challenged', async () => {
      vi.spyOn(window, 'fetch').mockResolvedValue(okResponse());
      mockTurnstileApi();
      await renderTurnstile();

      const response = await window.fetch('/api/v1/sessions', { method: 'POST' });

      expect(response.status).toBe(200);
      expect(window.turnstile.execute).not.toHaveBeenCalled();
    });

    it('solves the challenge and retries the request', async () => {
      const fetchMock = vi
        .spyOn(window, 'fetch')
        .mockResolvedValueOnce(challengedResponse())
        .mockResolvedValueOnce(okResponse());
      mockTurnstileApi();
      await renderTurnstile();

      const response = await window.fetch('/api/v1/sessions', { method: 'POST' });

      expect(await response.json()).toStrictEqual({ ok: true });
      expect(window.turnstile.render).toHaveBeenCalledWith(
        expect.any(HTMLElement),
        expect.objectContaining({ sitekey: 'site-key' }),
      );
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/sessions', { method: 'POST' });
    });

    it('shows the overlay while the challenge is interactive', async () => {
      vi.spyOn(window, 'fetch').mockResolvedValue(challengedResponse());
      mockTurnstileApi({ onExecute: (options) => options['before-interactive-callback']() });
      await renderTurnstile();

      act(() => {
        window.fetch('/api/v1/sessions');
      });

      expect(await screen.findByText('Executando verificação de segurança...')).toBeVisible();
    });

    it('returns the challenged response when the challenge fails', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const fetchMock = vi.spyOn(window, 'fetch').mockResolvedValue(challengedResponse());
      mockTurnstileApi({ onExecute: (options) => options['error-callback']('300030') });
      await renderTurnstile();

      const response = await window.fetch('/api/v1/sessions');

      expect(response.status).toBe(403);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith('[Turnstile] 300030');
      warn.mockRestore();
    });

    it.each([
      ['timeout-callback', 'Tempo esgotado para resolver o desafio.'],
      ['unsupported-callback', 'Navegador não suportado.'],
    ])('returns the challenged response when `%s` is called without arguments', async (callback, message) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(window, 'fetch').mockResolvedValue(challengedResponse());
      mockTurnstileApi({ onExecute: (options) => options[callback]() });
      await renderTurnstile();

      const response = await window.fetch('/api/v1/sessions');

      expect(response.status).toBe(403);
      expect(warn).toHaveBeenCalledWith(`[Turnstile] ${message}`);
      warn.mockRestore();
    });

    it('describes a request blocked by the firewall in production', async () => {
      helpers.isProduction = true;
      vi.spyOn(window, 'fetch').mockResolvedValue(
        new Response('<html></html>', { status: 403, headers: { 'cf-ray': '123-GRU' } }),
      );
      mockTurnstileApi();
      await renderTurnstile();

      const response = await window.fetch('/api/v1/sessions');

      expect(response.status).toBe(403);
      expect(await response.json()).toStrictEqual({
        message: 'Requisição bloqueada pelo Firewall.',
        action: 'Verifique seu equipamento e os dados enviados.',
        error_id: 'cf-ray: 123-GRU',
        blocked: true,
      });
    });

    it('keeps a 403 from the application untouched', async () => {
      helpers.isProduction = true;
      vi.spyOn(window, 'fetch').mockResolvedValue(
        new Response('{"message":"app"}', { status: 403, headers: { 'x-vercel-id': 'gru1::1' } }),
      );
      mockTurnstileApi();
      await renderTurnstile();

      const response = await window.fetch('/api/v1/sessions');

      expect(await response.json()).toStrictEqual({ message: 'app' });
    });
  });
});
