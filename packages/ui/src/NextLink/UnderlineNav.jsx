'use client';

import NextLink from 'next/link';
import { Children, cloneElement, isValidElement } from 'react';

import { UnderlineNav as UiUnderlineNav } from '../UnderlineNav';
import { useIsCurrentHref } from './useIsCurrentHref';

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
