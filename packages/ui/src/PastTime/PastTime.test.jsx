import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';

import { PastTime } from '.';

const MINUTE = 60 * 1000;
const now = Date.parse('2026-12-19T14:30:00Z');
const fiveMinutesAgo = new Date(now - 5 * MINUTE).toISOString();

describe('ui', () => {
  describe('PastTime', () => {
    beforeEach(() => {
      vi.useFakeTimers({ now, toFake: ['Date'] });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('renders the distance with the "atrás" suffix in a <time>', () => {
      render(<PastTime date={fiveMinutesAgo} />);

      const time = screen.getByText('5 minutos atrás');
      expect(time.tagName).toBe('TIME');
      expect(time).toHaveAttribute('datetime', fiveMinutesAgo);
    });

    it('lets "formatText" build the sentence around the distance', () => {
      render(<PastTime date={fiveMinutesAgo} formatText={(distance) => `Membro há ${distance}`} />);

      expect(screen.getByText('Membro há 5 minutos')).toBeInTheDocument();
    });

    it('measures from the server clock when "clockOffset" is passed', () => {
      vi.setSystemTime(now + 10 * MINUTE);

      render(<PastTime date={fiveMinutesAgo} clockOffset={10 * MINUTE} />);

      expect(screen.getByText('5 minutos atrás')).toBeInTheDocument();
    });

    it('shows the full date in the local time zone in the tooltip', () => {
      const date = new Date(2026, 11, 19, 9, 5).toISOString();

      render(<PastTime date={date} direction="ne" />);

      const tooltip = screen.getByLabelText('sábado, 19 de dezembro de 2026 às 09:05');
      expect(tooltip).toHaveClass('tooltipped-ne');
      expect(tooltip).toContainElement(screen.getByRole('time'));
    });

    it('renders the tooltip in UTC on the server, which does not know the visitor time zone', () => {
      const html = renderToString(<PastTime date="2026-12-19T14:25:00Z" />);

      expect(html).toContain('aria-label="sábado, 19 de dezembro de 2026 às 14:25 GMT+0"');
      expect(html).toContain('5 minutos atrás');
    });

    it('renders the tooltip with the component passed in "tooltipAs"', () => {
      function CustomTooltip({ text, children, position }) {
        return (
          <span data-testid="custom" data-text={text} data-position={position}>
            {children}
          </span>
        );
      }

      render(<PastTime date={fiveMinutesAgo} tooltipAs={CustomTooltip} position="absolute" />);

      const tooltip = screen.getByTestId('custom');
      expect(tooltip).toHaveAttribute('data-text', expect.stringMatching(/^sábado, 19 de dezembro de 2026 às/));
      expect(tooltip).toHaveAttribute('data-position', 'absolute');
      expect(tooltip).toHaveTextContent('5 minutos atrás');
    });

    it('renders empty texts for an invalid date', () => {
      const { container } = render(<PastTime date="invalid" />);

      expect(container.querySelector('time')).toHaveTextContent(/^$/);
      expect(container.querySelector('[aria-label]')).toHaveAttribute('aria-label', '');
    });
  });
});
