'use client';

// O TabNews e o curso.dev ainda usam o `TooltipV1` em todo lugar; trocar é outra tarefa.
// eslint-disable-next-line primer-react/a11y-use-accessible-tooltip
import { Tooltip as TooltipV1 } from '@primer/react/deprecated';
import { useSyncExternalStore } from 'react';

import { formatDateLabel, formatTimeDistance } from './format';

const subscribeNever = () => () => {};

function tryFormat(format) {
  try {
    return format();
  } catch {
    return '';
  }
}

/**
 * Tempo decorrido desde `date` ("5 minutos atrás"), com a data completa no tooltip.
 *
 * - `formatText` recebe só a distância ("5 minutos") e monta a frase, como em `Membro há ${date}`.
 * - `clockOffset` é quanto o relógio do dispositivo está adiantado em relação ao do servidor, em ms.
 *   Medir a partir do "agora" do servidor evita que um relógio errado distorça a distância.
 * - `tooltipAs` troca o componente do tooltip, que recebe `text` e as demais props.
 */
export function PastTime({
  date,
  formatText = (distance) => `${distance} atrás`,
  clockOffset = 0,
  tooltipAs: Tooltip = TooltipV1,
  ...props
}) {
  // O servidor não conhece o fuso do visitante, então renderiza em UTC e o cliente reescreve no
  // fuso local. O valor nunca muda depois disso, daí a inscrição vazia.
  const tooltipLabel = useSyncExternalStore(
    subscribeNever,
    () => tryFormat(() => formatDateLabel(date)),
    () => tryFormat(() => formatDateLabel(date, { utc: true })),
  );

  // A distância depende da hora do render, e o `<time>` tolera a diferença entre servidor e cliente.
  // eslint-disable-next-line react-hooks/purity
  const text = tryFormat(() => formatText(formatTimeDistance(date, Date.now() - clockOffset)));

  return (
    <Tooltip text={tooltipLabel} suppressHydrationWarning {...props}>
      <time dateTime={date} style={{ whiteSpace: 'nowrap' }} suppressHydrationWarning>
        {text}
      </time>
    </Tooltip>
  );
}
