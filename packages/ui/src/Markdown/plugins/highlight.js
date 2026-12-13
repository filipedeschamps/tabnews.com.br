import rehypeHighlight from 'rehype-highlight';

/**
 * @returns {import('bytemd').BytemdPlugin}
 */
export function highlightPlugin() {
  return {
    rehype: (processor) => processor.use(rehypeHighlight, { ignoreMissing: true }),
  };
}
