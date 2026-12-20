'use client';

import { Link as PrimerLink } from '@primer/react';
import NextLink from 'next/link';

export function Link({ href, children, ...props }) {
  return (
    <PrimerLink as={NextLink} href={href} prefetch={false} {...props}>
      {children}
    </PrimerLink>
  );
}
