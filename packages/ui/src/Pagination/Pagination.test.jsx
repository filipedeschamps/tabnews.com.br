import { render } from '@testing-library/react';

import { Pagination } from './Pagination';

describe('Pagination', () => {
  it('should link to the previous, next, first and last pages in Portuguese', () => {
    const { getByLabelText } = render(
      <Pagination currentPage={5} lastPage={53} getPageHref={(page) => `/forum/pagina/${page}`} />,
    );

    expect(getByLabelText('Paginação').tagName).toBe('NAV');
    expect(getByLabelText('Página anterior')).toHaveProperty('href', `${window.location.origin}/forum/pagina/4`);
    expect(getByLabelText('Próxima página')).toHaveProperty('href', `${window.location.origin}/forum/pagina/6`);
    expect(getByLabelText('Página 1')).toHaveProperty('href', `${window.location.origin}/forum/pagina/1`);
    expect(getByLabelText('Página 53')).toHaveProperty('href', `${window.location.origin}/forum/pagina/53`);
  });

  it('should mark the current page', () => {
    const { getByLabelText } = render(
      <Pagination currentPage={5} lastPage={53} getPageHref={(page) => `/forum/pagina/${page}`} />,
    );

    expect(getByLabelText('Página 5').getAttribute('aria-current')).toBe('page');
  });

  it('should disable previous on the first page', () => {
    const { getByText } = render(<Pagination currentPage={1} lastPage={3} getPageHref={(page) => `/pagina/${page}`} />);

    expect(getByText('Anterior').closest('[rel=prev]').getAttribute('aria-disabled')).toBe('true');
    expect(getByText('Próxima').closest('[rel=next]')).toHaveProperty('href', `${window.location.origin}/pagina/2`);
  });

  it('should disable next on the last page', () => {
    const { getByText } = render(<Pagination currentPage={3} lastPage={3} getPageHref={(page) => `/pagina/${page}`} />);

    expect(getByText('Anterior').closest('[rel=prev]')).toHaveProperty('href', `${window.location.origin}/pagina/2`);
    expect(getByText('Próxima').closest('[rel=next]').getAttribute('aria-disabled')).toBe('true');
  });

  it('should render a single page with previous and next disabled', () => {
    const { getByText, getByLabelText } = render(
      <Pagination currentPage={1} lastPage={1} getPageHref={(page) => `/pagina/${page}`} />,
    );

    expect(getByLabelText('Página 1').getAttribute('aria-current')).toBe('page');
    expect(getByText('Anterior').closest('[rel=prev]').getAttribute('aria-disabled')).toBe('true');
    expect(getByText('Próxima').closest('[rel=next]').getAttribute('aria-disabled')).toBe('true');
  });

  it('should build hrefs from basePath', () => {
    const { getByLabelText } = render(<Pagination currentPage={2} lastPage={3} basePath="/recentes/pagina" />);

    expect(getByLabelText('Página anterior')).toHaveProperty('href', `${window.location.origin}/recentes/pagina/1`);
    expect(getByLabelText('Próxima página')).toHaveProperty('href', `${window.location.origin}/recentes/pagina/3`);
  });

  it('should merge the className with its own', () => {
    const { getByLabelText } = render(
      <Pagination className="custom" currentPage={1} lastPage={1} basePath="/pagina" />,
    );

    expect(getByLabelText('Paginação').classList).toContain('custom');
  });
});
