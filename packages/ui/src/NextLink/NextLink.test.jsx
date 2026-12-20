import { render, screen } from '@testing-library/react';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';

import { HeaderLink, Link, NavItem, UnderlineNav, UnderlineNavItem } from '.';

const originalResizeObserver = global.ResizeObserver;

beforeEach(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(() => {
  global.ResizeObserver = originalResizeObserver;
});

// Pages Router: `next/compat/router` lê o `RouterContext`. No App Router ele fica vazio.
function renderInPagesRouter(ui, { asPath, pathname }) {
  const router = { asPath, pathname, prefetch: () => Promise.resolve(), push: () => Promise.resolve() };
  return render(<RouterContext.Provider value={router}>{ui}</RouterContext.Provider>);
}

describe('ui', () => {
  describe('next', () => {
    describe('Link', () => {
      it('renders a link with the href', () => {
        render(<Link href="/faq">FAQ</Link>);

        expect(screen.getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/faq');
      });
    });

    describe('HeaderLink', () => {
      it('renders a link with the href', () => {
        render(<HeaderLink href="/publicar">Publicar</HeaderLink>);

        expect(screen.getByRole('link', { name: 'Publicar' })).toHaveAttribute('href', '/publicar');
      });
    });

    describe('NavItem', () => {
      describe('in the Pages Router', () => {
        it('compares a string href with the "asPath"', () => {
          renderInPagesRouter(
            <ul>
              <NavItem href="/perfil">Perfil</NavItem>
              <NavItem href="/publicar">Publicar</NavItem>
            </ul>,
            { asPath: '/perfil', pathname: '/perfil' },
          );

          expect(screen.getByRole('link', { name: 'Perfil' })).toHaveAttribute('aria-current', 'page');
          expect(screen.getByRole('link', { name: 'Publicar' })).not.toHaveAttribute('aria-current', 'page');
        });

        it('compares a string href with the query string too', () => {
          renderInPagesRouter(
            <ul>
              <NavItem href="/busca?q=a">A</NavItem>
              <NavItem href="/busca">Busca</NavItem>
            </ul>,
            { asPath: '/busca?q=a', pathname: '/busca' },
          );

          expect(screen.getByRole('link', { name: 'A' })).toHaveAttribute('aria-current', 'page');
          expect(screen.getByRole('link', { name: 'Busca' })).not.toHaveAttribute('aria-current', 'page');
        });

        it('compares an object href with the route pattern ("router.pathname")', () => {
          renderInPagesRouter(
            <ul>
              <NavItem href={{ pathname: '/[username]/salvos/[[...slug]]', query: { username: 'alice' } }}>
                Salvos
              </NavItem>
              <NavItem href={{ pathname: '/[username]', query: { username: 'alice' } }}>Perfil</NavItem>
            </ul>,
            { asPath: '/alice/salvos/tabnews', pathname: '/[username]/salvos/[[...slug]]' },
          );

          expect(screen.getByRole('link', { name: 'Salvos' })).toHaveAttribute('aria-current', 'page');
          expect(screen.getByRole('link', { name: 'Perfil' })).not.toHaveAttribute('aria-current', 'page');
        });
      });

      describe('with the "pathname" prop (App Router)', () => {
        it('compares string and object hrefs with it, without a router', () => {
          render(
            <ul>
              <NavItem href="/backoffice" pathname="/backoffice">
                Backoffice
              </NavItem>
              <NavItem href={{ pathname: '/backoffice', query: { tab: 'a' } }} pathname="/backoffice">
                Com query
              </NavItem>
              <NavItem href="/perfil" pathname="/backoffice">
                Perfil
              </NavItem>
            </ul>,
          );

          expect(screen.getByRole('link', { name: 'Backoffice' })).toHaveAttribute('aria-current', 'page');
          expect(screen.getByRole('link', { name: 'Com query' })).toHaveAttribute('aria-current', 'page');
          expect(screen.getByRole('link', { name: 'Perfil' })).not.toHaveAttribute('aria-current', 'page');
        });

        it('takes precedence over the Pages Router', () => {
          renderInPagesRouter(
            <ul>
              <NavItem href="/perfil" pathname="/perfil">
                Perfil
              </NavItem>
            </ul>,
            { asPath: '/perfil?tab=a', pathname: '/perfil' },
          );

          expect(screen.getByRole('link', { name: 'Perfil' })).toHaveAttribute('aria-current', 'page');
        });
      });

      it('marks nothing as current without a router and without the "pathname" prop', () => {
        render(
          <ul>
            <NavItem href="/perfil">Perfil</NavItem>
          </ul>,
        );

        expect(screen.getByRole('link', { name: 'Perfil' })).not.toHaveAttribute('aria-current', 'page');
      });
    });

    describe('UnderlineNav', () => {
      function Nav({ pathname }) {
        return (
          <UnderlineNav aria-label="Conteúdos de alice" pathname={pathname}>
            <UnderlineNavItem href="/alice">Perfil</UnderlineNavItem>
            <UnderlineNavItem
              href={{ pathname: '/[username]/conteudos/[page]', query: { username: 'alice', page: 1 } }}>
              Publicações
            </UnderlineNavItem>
            {null}
          </UnderlineNav>
        );
      }

      it('marks the current item in the Pages Router, resolving object hrefs into links', () => {
        renderInPagesRouter(<Nav />, { asPath: '/alice/conteudos/1', pathname: '/[username]/conteudos/[page]' });

        const current = screen.getByRole('link', { name: 'Publicações' });
        expect(current).toHaveAttribute('aria-current', 'page');
        expect(current).toHaveAttribute('href', '/alice/conteudos/1');
        expect(screen.getByRole('link', { name: 'Perfil' })).not.toHaveAttribute('aria-current', 'page');
      });

      it('marks the current item with the "pathname" prop (App Router)', () => {
        render(<Nav pathname="/alice" />);

        expect(screen.getByRole('link', { name: 'Perfil' })).toHaveAttribute('aria-current', 'page');
        expect(screen.getByRole('link', { name: 'Publicações' })).not.toHaveAttribute('aria-current', 'page');
      });

      it('exposes the Item as "UnderlineNav.Item"', () => {
        expect(UnderlineNav.Item).toBe(UnderlineNavItem);
      });
    });
  });
});
