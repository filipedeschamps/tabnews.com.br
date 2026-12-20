'use client';

import { MoonIcon, SunIcon } from '@primer/octicons-react';
import { Button, SegmentedControl, useTheme } from '@primer/react';
import { clsx } from 'clsx';

import classes from './ThemeSelector.module.css';
import { COLOR_MODE_STORAGE_KEY } from '../constants/public';

const SELECTABLE_COLOR_MODES = ['dark', 'auto', 'light'];

// No App Router o `<html>` vem do servidor com `data-color-mode`, que o CSS global usa para pintar o fundo.
// Por isso o atributo é atualizado junto com o Primer, como no `AutoThemeProvider`.
function persistColorMode(mode) {
  localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
  document.documentElement.setAttribute('data-color-mode', mode);
}

export function ThemeSelector({ onSelect, as: As = 'div', className, ...props }) {
  const { colorMode, setColorMode } = useTheme();

  const handleChangeColorMode = (index) => {
    const mode = SELECTABLE_COLOR_MODES[index];
    setColorMode(mode);
    onSelect?.(mode);
    persistColorMode(mode);
  };

  return (
    <As className={clsx(classes.Wrapper, className)} {...props}>
      <SegmentedControl
        aria-label="Seletor de tema: claro, automático ou escuro"
        size="small"
        onChange={handleChangeColorMode}
        fullWidth>
        <SegmentedControl.IconButton
          aria-label="Tema escuro"
          selected={['night', 'dark'].includes(colorMode)}
          icon={MoonIcon}
          size="small"
        />
        <SegmentedControl.Button aria-label="Tema automático" selected={'auto' === colorMode} size="small">
          Auto
        </SegmentedControl.Button>
        <SegmentedControl.IconButton
          aria-label="Tema claro"
          selected={['day', 'light'].includes(colorMode)}
          icon={SunIcon}
          size="small"
        />
      </SegmentedControl>
    </As>
  );
}

export function ThemeSwitcher({ className, ...props }) {
  const { resolvedColorMode: mode, setColorMode } = useTheme();
  const isLight = ['day', 'light'].includes(mode);

  const handleSwitchMode = () => {
    const newMode = isLight ? 'dark' : 'light';
    setColorMode(newMode);
    persistColorMode(newMode);
  };

  return (
    <Button
      aria-label='Alternar tema entre "claro" e "escuro"'
      onClick={handleSwitchMode}
      variant="invisible"
      className={clsx(classes.Switcher, isLight ? classes.SwitcherLight : classes.SwitcherDark, className)}
      {...props}>
      {isLight ? <MoonIcon size={16} /> : <SunIcon size={16} />}
    </Button>
  );
}
