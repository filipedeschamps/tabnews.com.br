'use client';

import { NavList } from '@primer/react';
import NextLink from 'next/link';

import { useIsCurrentHref } from './useIsCurrentHref';

export function NavItem({ href, children, pathname, ...props }) {
  const isCurrent = useIsCurrentHref(pathname);
  return (
    <NavList.Item as={NextLink} href={href} aria-current={isCurrent(href) ? 'page' : false} prefetch={false} {...props}>
      {children}
    </NavList.Item>
  );
}
