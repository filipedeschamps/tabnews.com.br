'use client';

import { isProduction } from '@tabnews/helpers';
import Script from 'next/script';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useConfirm } from '../useConfirm';
import classes from './Turnstile.module.css';

const BLOCKED_RESPONSE_MESSAGE = 'Requisição bloqueada pelo Firewall.';
const BLOCKED_RESPONSE_ACTION = 'Verifique seu equipamento e os dados enviados.';

const sitekey = process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY;

const turnstile = {
  ignore: false,
  queue: [],
  check: () => {},
};

/**
 * Retries `fetch` requests challenged by the Cloudflare WAF after solving the challenge with Turnstile,
 * which requires a widget with pre-clearance enabled. Without `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY`,
 * `fetch` is left untouched.
 */
export function Turnstile() {
  const [isInteractive, setIsInteractive] = useState(false);
  const widgetRef = useRef(null);
  const widgetIdRef = useRef(null);

  useEffect(() => {
    if (!sitekey || window.onloadTurnstileCallback) return;

    replaceOriginalFetch();

    const turnstileOptions = {
      sitekey,
      theme: 'dark',
      language: 'pt-BR',
      appearance: 'interaction-only',
      execution: 'execute',
      callback: refetchQueue,
      'before-interactive-callback': () => setIsInteractive(true),
      'after-interactive-callback': () => setIsInteractive(false),
      // Turnstile calls `error-callback` with an error code and the others with no arguments.
      'error-callback': rejectQueue,
      'unsupported-callback': () => rejectQueue('Navegador não suportado.'),
      'timeout-callback': () => rejectQueue('Tempo esgotado para resolver o desafio.'),
    };

    window.onloadTurnstileCallback = () => {
      turnstile.check = () => {
        if (turnstile.ignore) rejectQueue(new Error('Ignorado pelo usuário.'));

        if (!widgetIdRef.current) {
          widgetIdRef.current = window.turnstile.render(widgetRef.current, turnstileOptions);
        }

        window.turnstile.execute(widgetRef.current, turnstileOptions);
      };

      if (turnstile.queue.length) turnstile.check();
    };
  }, []);

  const confirm = useConfirm();

  const handleCancel = useCallback(async () => {
    if (
      !(await confirm({
        title: 'Executando verificação de segurança!',
        content: 'Recomendamos continuar para não bloquear funcionalidades do site.',
        confirmButtonContent: 'Continuar',
        cancelButtonContent: 'Ignorar',
      }))
    ) {
      turnstile.ignore = true;
      setIsInteractive(false);
      window.turnstile.remove(widgetIdRef.current);
      turnstile.check();
    }
  }, [confirm]);

  return (
    // Clicking the backdrop is only a shortcut to cancel; the Turnstile widget handles its own interaction.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className={classes.Overlay} style={{ display: isInteractive ? 'block' : 'none' }} onClick={handleCancel}>
      <div className={classes.MessageWrapper}>
        <span className={classes.Message}>Executando verificação de segurança...</span>
      </div>
      <div ref={widgetRef} className={classes.Widget}></div>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onloadTurnstileCallback&render=explicit" />
    </div>
  );
}

function replaceOriginalFetch() {
  const originalFetch = window.fetch;

  window.fetch = async function (...args) {
    let response = await originalFetch(...args);

    if (isChallenged(response)) {
      await new Promise((resolve, reject) => {
        turnstile.queue.push({ resolve, reject });
        if (turnstile.queue.length === 1) turnstile.check();
      })
        .then(() => (response = originalFetch(...args)))
        .catch((error) => {
          const errorMessage = error instanceof Error ? error.message : String(error);
          console.warn(`[Turnstile] ${errorMessage}`);
        });
    }

    return checkFirewallResponse(response);
  };
}

function checkFirewallResponse(response) {
  if (!isBlocked(response)) return response;

  const { headers } = response;

  return new Response(
    JSON.stringify({
      message: BLOCKED_RESPONSE_MESSAGE,
      action: BLOCKED_RESPONSE_ACTION,
      error_id: headers?.has('cf-ray') ? `cf-ray: ${headers.get('cf-ray')}` : '',
      blocked: true,
    }),
    response,
  );
}

function isChallenged({ headers }) {
  // Cloudflare returns a 403 status code with a `cf-mitigated: challenge`
  // header when the request fails the challenge.
  // Return `true` for simulate interactive challenges in development mode.
  // return true;
  return headers?.has('cf-mitigated') && headers.get('cf-mitigated') === 'challenge';
}

function isBlocked({ status, headers }) {
  // Cloudflare returns a 403 status code without Vercel headers when the request is blocked.
  return status === 403 && isProduction && !headers?.has('x-vercel-id');
}

function refetchQueue() {
  while (turnstile.queue.length) {
    turnstile.queue.shift().resolve();
  }
}

function rejectQueue(e) {
  while (turnstile.queue.length) {
    turnstile.queue.shift().reject(e);
  }
}
