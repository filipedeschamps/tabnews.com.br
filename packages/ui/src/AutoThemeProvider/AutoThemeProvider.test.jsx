import { useTheme } from '@primer/react';
import { act, render } from '@testing-library/react';

import { AutoThemeProvider, NoFlashGlobalStyle } from '.';
import { ColorModeCookieSync, ColorModeStorageSync } from './AutoThemeProvider';

const COLOR_MODE_COOKIE = 'cm';
const setColorMode = vi.hoisted(() => vi.fn());

vi.mock('@primer/react', () => ({
  useTheme: vi.fn().mockImplementation(() => ({
    resolvedColorMode: 'light',
    setColorMode,
    theme: { colorSchemes: { dark: { colors: { canvas: { default: '#0d1117' } } } } },
  })),
}));

const noFlashCss = `html[data-no-flash] { visibility: hidden; }
:root[data-no-flash='dark'], :root[data-no-flash='night'] { color-scheme: dark; background-color: #0d1117; }
@media (prefers-color-scheme: dark) { :root[data-no-flash='auto'] { color-scheme: dark; background-color: #0d1117; } }`;

vi.mock('../ThemeProvider', () => ({
  ThemeProvider: ({ children, colorMode, ...props }) => (
    <div data-testid="ThemeProvider" data-test-colormode={colorMode} {...props}>
      {children}
    </div>
  ),
}));

describe('ui', () => {
  beforeEach(() => {
    document.cookie = `${COLOR_MODE_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
  });

  describe('AutoThemeProvider', () => {
    afterEach(() => {
      localStorage.clear();
      vi.useRealTimers();
    });

    it('renders children correctly', () => {
      const { getByTestId } = render(
        <AutoThemeProvider>
          <div data-testid="child">Child Content</div>
        </AutoThemeProvider>,
      );

      expect(getByTestId('child').innerHTML).toBe('Child Content');
    });

    it('sets initial color mode', () => {
      const { container } = render(<AutoThemeProvider />);
      const colorMode = container.querySelector('[data-testid="ThemeProvider"]').getAttribute('data-test-colormode');

      expect(colorMode).toBe('light');
    });

    it('sets initial color mode to "dark" via "defaultColorMode"', () => {
      const { container } = render(<AutoThemeProvider defaultColorMode="dark" />);
      const colorMode = container.querySelector('[data-testid="ThemeProvider"]').getAttribute('data-test-colormode');

      expect(colorMode).toBe('dark');
    });

    it('uses cached color mode from localStorage if available', () => {
      localStorage.setItem('colorMode', 'dark');
      const { container } = render(<AutoThemeProvider defaultColorMode="light" />);
      const colorMode = container.querySelector('[data-testid="ThemeProvider"]').getAttribute('data-test-colormode');

      expect(colorMode).toBe('dark');
    });

    it('ignores an invalid cached color mode', () => {
      localStorage.setItem('colorMode', 'invalid');
      const { container } = render(<AutoThemeProvider defaultColorMode="dark" />);
      const colorMode = container.querySelector('[data-testid="ThemeProvider"]').getAttribute('data-test-colormode');

      expect(colorMode).toBe('dark');
      expect(document.documentElement.getAttribute('data-color-mode')).not.toBe('invalid');
    });

    it('removes data-no-flash attribute after setting color mode', () => {
      vi.useFakeTimers();
      document.documentElement.setAttribute('data-no-flash', 'dark');
      render(<AutoThemeProvider defaultColorMode="light" />);

      vi.runAllTimers();

      expect(document.documentElement.getAttribute('data-no-flash')).toBeNull();
    });

    it('applies NoFlashGlobalStyle correctly', () => {
      const { container } = render(<AutoThemeProvider defaultColorMode="light" />);
      const styleTag = container.querySelector('style');

      expect(styleTag).not.toBeNull();
      expect(styleTag.textContent).toBe(noFlashCss);
    });

    it('does not apply NoFlashGlobalStyle when noFlash is false', () => {
      const { container } = render(<AutoThemeProvider noFlash={false} />);
      const styleTag = container.querySelector('style');

      expect(styleTag).toBeNull();
    });

    it('applies ColorModeCookieSync correctly', () => {
      render(<AutoThemeProvider defaultColorMode="light" />);

      expect(document.cookie).toContain(`${COLOR_MODE_COOKIE}=light`);
    });
  });

  describe('NoFlashGlobalStyle', () => {
    it('renders the correct global style', () => {
      const { container } = render(<NoFlashGlobalStyle />);
      const styleTag = container.querySelector('style');

      expect(styleTag).not.toBeNull();
      expect(styleTag.innerHTML).toBe(noFlashCss);
    });
  });

  describe('ColorModeCookieSync', () => {
    it('sets the color mode cookie with the resolved color mode', () => {
      render(<ColorModeCookieSync />);

      expect(document.cookie).toContain(`${COLOR_MODE_COOKIE}=light`);
    });

    it('updates the color mode cookie when the resolved color mode changes', () => {
      const { rerender } = render(<ColorModeCookieSync />);
      useTheme.mockReturnValueOnce({ resolvedColorMode: 'dark' });

      rerender(<ColorModeCookieSync />);

      expect(document.cookie).toContain(`${COLOR_MODE_COOKIE}=dark`);
    });
  });

  describe('ColorModeStorageSync', () => {
    const dispatchStorage = (key, newValue) =>
      act(() => window.dispatchEvent(new StorageEvent('storage', { key, newValue })));

    beforeEach(() => {
      setColorMode.mockClear();
      document.documentElement.setAttribute('data-color-mode', 'light');
    });

    it('applies the color mode changed in another tab', () => {
      render(<ColorModeStorageSync />);

      dispatchStorage('colorMode', 'dark');

      expect(setColorMode).toHaveBeenCalledExactlyOnceWith('dark');
      expect(document.documentElement.getAttribute('data-color-mode')).toBe('dark');
    });

    it('ignores other keys and invalid color modes', () => {
      render(<ColorModeStorageSync />);

      dispatchStorage('otherKey', 'dark');
      dispatchStorage('colorMode', 'invalid');
      dispatchStorage(null, null);

      expect(setColorMode).not.toHaveBeenCalled();
      expect(document.documentElement.getAttribute('data-color-mode')).toBe('light');
    });

    it('stops listening after unmount', () => {
      const { unmount } = render(<ColorModeStorageSync />);

      unmount();
      dispatchStorage('colorMode', 'dark');

      expect(setColorMode).not.toHaveBeenCalled();
    });
  });
});
