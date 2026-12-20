import { formatDateLabel, formatTimeDistance } from './format';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const base = Date.parse('2026-12-19T14:30:00Z');

describe('ui', () => {
  describe('PastTime', () => {
    describe('formatTimeDistance', () => {
      // Valores gerados pelo `formatDistanceStrict(date, base, { locale: ptBR })` do `date-fns` 4.4.0.
      it.each([
        ['0', 0, '0 segundos'],
        ['1 s', SECOND, '1 segundo'],
        ['44 s', 44 * SECOND, '44 segundos'],
        ['59,4 s', 59.4 * SECOND, '59 segundos'],
        ['59,5 s', 59.5 * SECOND, '60 segundos'],
        ['60 s', MINUTE, '1 minuto'],
        ['59 min', 59 * MINUTE, '59 minutos'],
        ['59 min 30 s', 59 * MINUTE + 30 * SECOND, '60 minutos'],
        ['60 min', HOUR, '1 hora'],
        ['23 h', 23 * HOUR, '23 horas'],
        ['23 h 30 min', 23 * HOUR + 30 * MINUTE, '24 horas'],
        ['24 h', DAY, '1 dia'],
        ['29,5 dias', 29.5 * DAY, '30 dias'],
        ['30 dias', 30 * DAY, '1 mês'],
        ['45 dias - 1 ms', 45 * DAY - 1, '1 mês'],
        ['45 dias', 45 * DAY, '2 meses'],
        ['345 dias - 1 ms', 345 * DAY - 1, '11 meses'],
        ['345 dias', 345 * DAY, '1 ano'],
        ['365 dias', 365 * DAY, '1 ano'],
        ['547,5 dias - 1 ms', 547.5 * DAY - 1, '1 ano'],
        ['547,5 dias', 547.5 * DAY, '2 anos'],
        ['1000 anos', 1000 * 365 * DAY, '1000 anos'],
      ])('formats %s as "%s"', (_, milliseconds, expected) => {
        expect(formatTimeDistance(base - milliseconds, base)).toBe(expected);
        expect(formatTimeDistance(base + milliseconds, base)).toBe(expected);
      });

      it('accepts ISO strings and Date objects', () => {
        expect(formatTimeDistance('2026-12-19T14:25:00Z', new Date(base))).toBe('5 minutos');
      });

      it('measures from now by default', () => {
        vi.useFakeTimers({ now: base });

        expect(formatTimeDistance(base - 5 * MINUTE)).toBe('5 minutos');

        vi.useRealTimers();
      });

      it('throws on invalid dates', () => {
        expect(() => formatTimeDistance('invalid', base)).toThrow(RangeError);
        expect(() => formatTimeDistance(base, NaN)).toThrow(RangeError);
      });

      describe('across a daylight saving time change', () => {
        // Fuso de Nova York: UTC-4 até 1º/11/2026 e UTC-5 depois.
        beforeEach(() => {
          const change = Date.parse('2026-11-01T06:00:00Z');
          vi.spyOn(Date.prototype, 'getTimezoneOffset').mockImplementation(function () {
            return this.getTime() < change ? 240 : 300;
          });
        });

        afterEach(() => {
          vi.restoreAllMocks();
        });

        it('discounts the change from days, months and years, like date-fns', () => {
          expect(formatTimeDistance(base - 547.5 * DAY, base)).toBe('1 ano');
          expect(formatTimeDistance(base - 547.5 * DAY - HOUR + 1, base)).toBe('1 ano');
          expect(formatTimeDistance(base - 547.5 * DAY - HOUR, base)).toBe('2 anos');
          expect(formatTimeDistance(base, base - 547.5 * DAY - HOUR)).toBe('2 anos');
        });

        it('does not discount the change from hours', () => {
          const afterChange = Date.parse('2026-11-01T12:00:00Z');

          expect(formatTimeDistance(afterChange - 23.5 * HOUR, afterChange)).toBe('24 horas');
        });
      });
    });

    describe('formatDateLabel', () => {
      it('formats the date in the local time zone', () => {
        expect(formatDateLabel(new Date(2026, 11, 19, 9, 5))).toBe('sábado, 19 de dezembro de 2026 às 09:05');
        expect(formatDateLabel(new Date(2026, 0, 1, 0, 0))).toBe('quinta-feira, 1 de janeiro de 2026 às 00:00');
      });

      it('formats the date in UTC with the "GMT+0" suffix', () => {
        expect(formatDateLabel('2026-12-19T14:30:00Z', { utc: true })).toBe(
          'sábado, 19 de dezembro de 2026 às 14:30 GMT+0',
        );
        expect(formatDateLabel('2026-03-01T23:59:00-03:00', { utc: true })).toBe(
          'segunda-feira, 2 de março de 2026 às 02:59 GMT+0',
        );
      });

      it('throws on invalid dates', () => {
        expect(() => formatDateLabel('invalid')).toThrow(RangeError);
      });
    });
  });
});
