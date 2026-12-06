'use client';

import { Pagination as PrimerPagination } from '@primer/react';
import { clsx } from 'clsx';
import NextLink from 'next/link';
import { cloneElement } from 'react';

import classes from './Pagination.module.css';

const steps = {
  'page-prev': { text: 'Anterior', label: 'Página anterior' },
  'page-next': { text: 'Próxima', label: 'Próxima página' },
};

/**
 * Page navigation with numbered links, labeled in Portuguese and using `next/link`.
 *
 * Provide `basePath` (usable from Server Components) or `getPageHref`; `getPageHref` takes precedence when both are set.
 *
 * @param {Object} props
 * @param {number} props.currentPage The current page, starting at 1.
 * @param {number} props.lastPage The total number of pages.
 * @param {string} [props.basePath] Builds the href as `${basePath}/${page}`.
 * @param {(page: number) => string} [props.getPageHref] Builds the href for a page.
 * @param {string} [props.className] Additional class names to merge with the navigation's own styles.
 */
export function Pagination({ currentPage, lastPage, basePath, getPageHref, className }) {
  return (
    <PrimerPagination
      aria-label="Paginação"
      className={clsx(classes.Wrapper, className)}
      pageCount={lastPage}
      currentPage={currentPage}
      hrefBuilder={getPageHref ?? ((page) => `${basePath}/${page}`)}
      surroundingPageCount={1}
      renderPage={renderPage}
    />
  );
}

// O Primer escreve os rótulos em inglês e renderiza `<a>`, que recarrega a página inteira.
function renderPage({ key, number, children, ...props }) {
  const step = steps[key];
  const content = step ? cloneElement(children, {}, <span className={classes.StepText}>{step.text}</span>) : children;

  if (!props.href) {
    return (
      <span key={key} {...props}>
        {content}
      </span>
    );
  }

  return (
    <NextLink key={key} {...props} prefetch={false} aria-label={step?.label ?? `Página ${number}`}>
      {content}
    </NextLink>
  );
}
