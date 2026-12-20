import { PastTime as BasePastTime } from '@tabnews/ui';
import { useTimes } from 'next-swr';

import { Tooltip } from '@/TabNewsUI';

// Mede a distância a partir do relógio do servidor e usa o `Tooltip` do TabNews, que aceita
// `position="absolute"`.
export default function PastTime(props) {
  const { offset, firstLoad } = useTimes();

  return <BasePastTime clockOffset={firstLoad ? 0 : offset} tooltipAs={Tooltip} {...props} />;
}
