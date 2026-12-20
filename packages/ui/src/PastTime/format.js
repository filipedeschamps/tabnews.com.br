const MS_IN_MINUTE = 60 * 1000;
const MINUTES_IN_DAY = 24 * 60;
const MINUTES_IN_MONTH = 30 * MINUTES_IN_DAY;
const MINUTES_IN_YEAR = 365 * MINUTES_IN_DAY;

// Singular só para 1, como no `date-fns`. O `Intl.NumberFormat` segue o CLDR, que em `pt` também
// trata o 0 como singular ("0 segundo").
const UNITS = {
  second: ['segundo', 'segundos'],
  minute: ['minuto', 'minutos'],
  hour: ['hora', 'horas'],
  day: ['dia', 'dias'],
  month: ['mês', 'meses'],
  year: ['ano', 'anos'],
};

const dateFormatters = {};

function formatUnit(value, unit) {
  return `${value} ${UNITS[unit][value === 1 ? 0 : 1]}`;
}

/**
 * Distância entre duas datas, sem sufixo ("5 minutos", "1 ano"), para quem chama montar a frase.
 * Usa as mesmas unidades, limites e arredondamento do `formatDistanceStrict` do `date-fns` com o
 * locale `ptBR`: segundos até 1 minuto, minutos até 1 hora, horas até 1 dia, dias até 30 dias,
 * meses (de 30 dias) até 365 dias e anos (de 365 dias) a partir daí. Arredondar para 12 meses vira
 * "1 ano". A ordem das datas não importa.
 */
export function formatTimeDistance(date, baseDate = Date.now()) {
  const timestamps = [new Date(date).getTime(), new Date(baseDate).getTime()];

  if (timestamps.some(Number.isNaN)) throw new RangeError('Invalid time value');

  const [earlier, later] = timestamps.sort((a, b) => a - b);
  const milliseconds = later - earlier;
  const minutes = milliseconds / MS_IN_MINUTE;

  if (minutes < 1) return formatUnit(Math.round(milliseconds / 1000), 'second');
  if (minutes < 60) return formatUnit(Math.round(minutes), 'minute');
  if (minutes < MINUTES_IN_DAY) return formatUnit(Math.round(minutes / 60), 'hour');

  // Como o `date-fns`, dias, meses e anos descontam a mudança de horário de verão entre as datas.
  const timezoneOffsetChange = new Date(later).getTimezoneOffset() - new Date(earlier).getTimezoneOffset();
  const calendarMinutes = minutes - timezoneOffsetChange;

  if (calendarMinutes < MINUTES_IN_DAY * 30) return formatUnit(Math.round(calendarMinutes / MINUTES_IN_DAY), 'day');

  if (calendarMinutes < MINUTES_IN_YEAR) {
    const months = Math.round(calendarMinutes / MINUTES_IN_MONTH);
    return months === 12 ? formatUnit(1, 'year') : formatUnit(months, 'month');
  }

  return formatUnit(Math.round(calendarMinutes / MINUTES_IN_YEAR), 'year');
}

function getDateFormatter(timeZone) {
  dateFormatters[timeZone] ??= new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  });

  return dateFormatters[timeZone];
}

/**
 * Data por extenso, como "sábado, 19 de dezembro de 2026 às 11:30", no fuso local. Com `utc`, sai
 * em UTC e com o sufixo " GMT+0", o rótulo que o servidor renderiza sem conhecer o fuso do visitante.
 * A frase é montada com as partes do `Intl` para não depender dos separadores de cada navegador.
 */
export function formatDateLabel(date, { utc = false } = {}) {
  const parts = {};

  for (const { type, value } of getDateFormatter(utc ? 'UTC' : undefined).formatToParts(new Date(date))) {
    parts[type] = value;
  }

  const label = `${parts.weekday}, ${parts.day} de ${parts.month} de ${parts.year} às ${parts.hour}:${parts.minute}`;

  return utc ? `${label} GMT+0` : label;
}
