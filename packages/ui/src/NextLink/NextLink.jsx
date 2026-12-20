'use client';

import { NavList, Header as PrimerHeader, Link as PrimerLink } from '@primer/react';
import { useRouter } from 'next/compat/router';
import NextLink from 'next/link';
import { Children, cloneElement, isValidElement } from 'react';

import { UnderlineNav as UiUnderlineNav } from '../UnderlineNav';

export function Link({ href, children, ...props }) {
  return (
    <PrimerLink as={NextLink} href={href} prefetch={false} {...props}>
      {children}
    </PrimerLink>
  );
}

export function HeaderLink({ href, children, ...props }) {
  return (
    <PrimerHeader.Link as={NextLink} href={href} prefetch={false} {...props}>
      {children}
    </PrimerHeader.Link>
  );
}

export function NavItem({ href, children, pathname, ...props }) {
  const isCurrent = useIsCurrentHref(pathname);
  return (
    <NavList.Item as={NextLink} href={href} aria-current={isCurrent(href) ? 'page' : false} prefetch={false} {...props}>
      {children}
    </NavList.Item>
  );
}

// No overflow ("Mais") o @primer/react descarta os wrappers e reconstrói cada item a partir das
// props do elemento JSX (repassando-as ao ActionList.LinkItem do menu). Por isso as props que
// precisam valer no menu têm que estar no próprio item, não dá para resolvê-las num wrapper por
// item. Injetamos aqui, no nível do nav (com um único useRouter), via cloneElement:
//   - `as={NextLink}`: sem ele o href (UrlObject) cai numa <a> comum e vira "[object Object]";
//   - `aria-current`: sem ele o Primer não destaca o item ativo nem o traz de volta para a barra
//     visível quando ele cai no menu.
export function UnderlineNav({ children, pathname, ...props }) {
  const isCurrent = useIsCurrentHref(pathname);
  return (
    <UiUnderlineNav {...props}>
      {Children.map(children, (item) => {
        if (!isValidElement(item)) return item;
        return cloneElement(item, {
          as: NextLink,
          prefetch: false,
          'aria-current': isCurrent(item.props.href) ? 'page' : undefined,
        });
      })}
    </UiUnderlineNav>
  );
}

UnderlineNav.Item = UiUnderlineNav.Item;

export const UnderlineNavItem = UiUnderlineNav.Item;

// Com a prop `pathname`, o `href` (ou o `pathname` dele, se for objeto) é comparado com ela. É o caminho no
// App Router: quem renderiza passa o `usePathname()`. Ler o `usePathname()` aqui traria o `next/navigation`
// (cerca de 2 KB gzip) para todas as páginas do Pages Router, que não precisam dele.
//
// Sem a prop, vale o router do Pages Router (o `useRouter` de `next/compat/router` devolve `null` no App Router):
// `href` em string é comparado com o `asPath`; em objeto, o `pathname` dele é o padrão da rota
// (ex.: `/[username]/conteudos/[page]`) e é comparado com o `router.pathname`.
function useIsCurrentHref(pathname) {
  const router = useRouter();

  return (href) => {
    if (pathname !== undefined) return (typeof href === 'string' ? href : href.pathname) === pathname;
    if (router) return typeof href === 'string' ? router.asPath === href : router.pathname === href.pathname;
    return false;
  };
}
