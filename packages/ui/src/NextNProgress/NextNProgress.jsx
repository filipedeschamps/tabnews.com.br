'use client';

// Original code from: https://github.com/apal21/nextjs-progressbar
// Só funciona no Pages Router: o App Router não tem `Router.events`.

import Router from 'next/router';
import NProgress from 'nprogress';
import { useEffect, useRef } from 'react';

export function NextNProgress({
  color = '#29D',
  startPosition = 0.3,
  stopDelayMs = 200,
  height = 3,
  showOnShallow = true,
  options,
}) {
  const settings = useRef();

  useEffect(() => {
    settings.current = { options, showOnShallow, startPosition, stopDelayMs };
  });

  // Inscreve uma vez só e lê as props pelo ref. Quem usa costuma passar `options` inline, e o `_app` renderiza de
  // novo logo depois do `routeChangeComplete`: refazer a inscrição a cada render cancelaria o `done` agendado.
  useEffect(() => {
    let timer = null;

    const routeChangeStart = (url, { shallow }) => {
      const { options, showOnShallow, startPosition } = settings.current;
      if (Router.asPath === url) return;
      if (!shallow || showOnShallow) {
        if (options) NProgress.configure(options);
        NProgress.set(startPosition);
        NProgress.start();
      }
    };

    const routeChangeEnd = (_, { shallow }) => {
      const { showOnShallow, stopDelayMs } = settings.current;
      if (NProgress.status === null) return;
      if (!shallow || showOnShallow) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          NProgress.done(true);
        }, stopDelayMs);
      }
    };

    Router.events.on('routeChangeStart', routeChangeStart);
    Router.events.on('routeChangeComplete', routeChangeEnd);
    Router.events.on('routeChangeError', routeChangeEnd);
    return () => {
      if (timer) clearTimeout(timer);
      Router.events.off('routeChangeStart', routeChangeStart);
      Router.events.off('routeChangeComplete', routeChangeEnd);
      Router.events.off('routeChangeError', routeChangeEnd);
    };
  }, []);

  return <style>{getStyles({ color, height })}</style>;
}

function getStyles({ color, height }) {
  return `
#nprogress {
  pointer-events: none;
}
#nprogress .bar {
  background: ${color};
  position: fixed;
  z-index: 9999;
  top: 0;
  left: 0;
  width: 100%;
  height: ${height}px;
}
#nprogress .peg {
  display: block;
  position: absolute;
  right: 0px;
  width: 100px;
  height: 100%;
  box-shadow:
    0 0 10px ${color},
    0 0 5px ${color};
  opacity: 1;
  transform: rotate(3deg) translate(0px, -4px);
}
#nprogress .spinner {
  display: block;
  position: fixed;
  z-index: 1031;
  top: 15px;
  right: 15px;
}
#nprogress .spinner-icon {
  width: 18px;
  height: 18px;
  box-sizing: border-box;
  border: solid 2px transparent;
  border-top-color: ${color};
  border-left-color: ${color};
  border-radius: 50%;
  animation: nprogress-spinner 400ms linear infinite;
}
.nprogress-custom-parent {
  overflow: hidden;
  position: relative;
}
.nprogress-custom-parent #nprogress .spinner,
.nprogress-custom-parent #nprogress .bar {
  position: absolute;
}
@keyframes nprogress-spinner {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}
`;
}
