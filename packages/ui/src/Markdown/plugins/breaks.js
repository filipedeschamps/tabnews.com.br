import remarkBreaks from 'remark-breaks';

/**
 * @returns {import('bytemd').BytemdPlugin}
 */
export function breaksPlugin() {
  return {
    remark: (processor) => processor.use(remarkBreaks),
  };
}
