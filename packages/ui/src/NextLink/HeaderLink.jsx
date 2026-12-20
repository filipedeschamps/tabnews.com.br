'use client';

import { Header as PrimerHeader } from '@primer/react';
import NextLink from 'next/link';

export function HeaderLink({ href, children, ...props }) {
  return (
    <PrimerHeader.Link as={NextLink} href={href} prefetch={false} {...props}>
      {children}
    </PrimerHeader.Link>
  );
}
