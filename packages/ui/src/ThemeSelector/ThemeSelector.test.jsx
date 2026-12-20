import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ThemeSelector, ThemeSwitcher } from '.';
import { COLOR_MODE_STORAGE_KEY } from '../constants/public';
import { ThemeProvider } from '../ThemeProvider';

function renderWithTheme(ui, { colorMode = 'light' } = {}) {
  return render(<ThemeProvider colorMode={colorMode}>{ui}</ThemeProvider>);
}

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-color-mode');
});

describe('ui', () => {
  describe('ThemeSelector', () => {
    it('marks the current color mode as selected', () => {
      renderWithTheme(<ThemeSelector />, { colorMode: 'night' });

      expect(screen.getByRole('button', { name: 'Tema escuro' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('button', { name: 'Tema claro' })).toHaveAttribute('aria-pressed', 'false');
    });

    it.each([
      ['Tema escuro', 'dark'],
      ['Tema automático', 'auto'],
      ['Tema claro', 'light'],
    ])('persists the mode chosen with "%s" and calls onSelect', async (label, mode) => {
      const onSelect = vi.fn();
      renderWithTheme(<ThemeSelector onSelect={onSelect} />, { colorMode: mode === 'light' ? 'dark' : 'light' });

      await userEvent.click(screen.getByRole('button', { name: label }));

      expect(onSelect).toHaveBeenCalledWith(mode);
      expect(localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBe(mode);
      expect(document.documentElement).toHaveAttribute('data-color-mode', mode);
      expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true');
    });

    it('renders as another element, keeping the given props', () => {
      const { container } = render(
        <ul>
          <ThemeSelector as="li" role="none" className="custom" />
        </ul>,
      );

      const item = container.querySelector('ul > li');
      expect(item).toHaveAttribute('role', 'none');
      expect(item).toHaveClass('custom');
    });
  });

  describe('ThemeSwitcher', () => {
    it.each([
      ['light', 'dark'],
      ['dark', 'light'],
    ])('switches from "%s" to "%s"', async (from, to) => {
      renderWithTheme(<ThemeSwitcher />, { colorMode: from });

      await userEvent.click(screen.getByRole('button', { name: 'Alternar tema entre "claro" e "escuro"' }));

      expect(localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBe(to);
      expect(document.documentElement).toHaveAttribute('data-color-mode', to);
    });
  });
});
