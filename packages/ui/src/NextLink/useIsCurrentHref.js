import { useRouter } from 'next/compat/router';

// Com a prop `pathname`, o `href` (ou o `pathname` dele, se for objeto) é comparado com ela. É o caminho no
// App Router: quem renderiza passa o `usePathname()`. Ler o `usePathname()` aqui traria o `next/navigation`
// (cerca de 2 KB gzip) para todas as páginas do Pages Router, que não precisam dele.
//
// Sem a prop, vale o router do Pages Router (o `useRouter` de `next/compat/router` devolve `null` no App Router):
// `href` em string é comparado com o `asPath`; em objeto, o `pathname` dele é o padrão da rota
// (ex.: `/[username]/conteudos/[page]`) e é comparado com o `router.pathname`.
export function useIsCurrentHref(pathname) {
  const router = useRouter();

  return (href) => {
    if (pathname !== undefined) return (typeof href === 'string' ? href : href.pathname) === pathname;
    if (router) return typeof href === 'string' ? router.asPath === href : router.pathname === href.pathname;
    return false;
  };
}
