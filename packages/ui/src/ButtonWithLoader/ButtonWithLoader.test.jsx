import { HeartIcon } from '@primer/octicons-react';
import { render, screen } from '@testing-library/react';

import { ButtonWithLoader } from '.';

describe('ui', () => {
  describe('ButtonWithLoader', () => {
    it('renders the children inside the button using only phrasing content', () => {
      render(<ButtonWithLoader>Salvar</ButtonWithLoader>);

      const button = screen.getByRole('button', { name: 'Salvar' });
      expect(button).toBeEnabled();
      expect(button.querySelector('div')).toBeNull();
    });

    it('keeps the Spinner mounted (hidden) while not loading, so the button width does not change', () => {
      render(<ButtonWithLoader>Salvar</ButtonWithLoader>);

      const button = screen.getByRole('button');
      expect(button.querySelector('svg')).toBeInTheDocument();
    });

    it('marks the content with "data-loading" only while loading, to show the Spinner', () => {
      const { rerender } = render(<ButtonWithLoader>Salvar</ButtonWithLoader>);

      const button = screen.getByRole('button');
      expect(button.querySelector('[data-loading]')).toBeNull();

      rerender(<ButtonWithLoader isLoading>Salvar</ButtonWithLoader>);

      expect(button.querySelector('[data-loading]')).toHaveTextContent('Salvar');
    });

    it('disables the button while loading', () => {
      render(<ButtonWithLoader isLoading>Salvar</ButtonWithLoader>);

      expect(screen.getByRole('button')).toBeDisabled();
    });

    it('announces the Spinner only while loading', () => {
      const { rerender } = render(<ButtonWithLoader>Salvar</ButtonWithLoader>);

      expect(screen.getByRole('button')).toHaveAccessibleName('Salvar');

      rerender(<ButtonWithLoader isLoading>Salvar</ButtonWithLoader>);

      expect(screen.getByRole('button')).toHaveAccessibleName(/Loading/);
    });

    it('keeps the button disabled when "disabled" is passed', () => {
      render(<ButtonWithLoader disabled>Salvar</ButtonWithLoader>);

      expect(screen.getByRole('button')).toBeDisabled();
    });

    it('forwards the other props to the Button', () => {
      render(
        <ButtonWithLoader type="submit" variant="primary">
          Salvar
        </ButtonWithLoader>,
      );

      expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
    });

    it('replaces the leadingVisual with the Spinner while loading', () => {
      const { rerender } = render(<ButtonWithLoader leadingVisual={HeartIcon}>Curtir</ButtonWithLoader>);

      const button = screen.getByRole('button');
      expect(button.querySelector('svg.octicon-heart')).toBeInTheDocument();

      rerender(
        <ButtonWithLoader leadingVisual={HeartIcon} isLoading>
          Curtir
        </ButtonWithLoader>,
      );

      expect(button.querySelector('svg.octicon-heart')).toBeNull();
      expect(button.querySelectorAll('svg')).toHaveLength(1);
      expect(button).toBeDisabled();
    });

    it('renders a counter when "count" is passed', () => {
      render(
        <ButtonWithLoader count={3} variant="primary">
          Respostas
        </ButtonWithLoader>,
      );

      const counter = screen.getByText('3');
      expect(screen.getByRole('button')).toContainElement(counter);
      expect(counter).toHaveAttribute('data-variant', 'primary');
    });

    it('renders a counter of zero', () => {
      render(<ButtonWithLoader count={0}>Respostas</ButtonWithLoader>);

      expect(screen.getByText('0')).toHaveAttribute('data-variant', 'default');
    });
  });
});
