import remarkGemoji from 'remark-gemoji';

/**
 * @returns {import('bytemd').BytemdPlugin}
 */
export function gemojiPlugin() {
  return {
    remark: (processor) => processor.use(remarkGemoji),
  };
}
