import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';

const schemaString = JSON.stringify(defaultSchema);

/**
 * Same as the `getProcessor` of `bytemd@1.22.0`, which can't be imported without the editor: its
 * whole build is a single module that imports CodeMirror at the top, and since neither declares
 * itself free of side effects, the bundler keeps all of it in every page that only renders markdown.
 * @param {Partial<import('./pipeline').MarkdownPipeline>} pipeline
 */
export function getProcessor({ plugins, remarkRehype: remarkRehypeOptions = {}, sanitize }) {
  let processor = unified().use(remarkParse);

  plugins?.forEach(({ remark }) => {
    if (remark) processor = remark(processor);
  });

  processor = processor.use(remarkRehype, { allowDangerousHtml: true, ...remarkRehypeOptions }).use(rehypeRaw);

  // Copied through JSON, as bytemd does.
  let schema = JSON.parse(schemaString);
  schema.attributes['*'].push('className');

  if (typeof sanitize === 'function') {
    schema = sanitize(schema);
  }

  processor = processor.use(rehypeSanitize, schema);

  plugins?.forEach(({ rehype }) => {
    if (rehype) processor = rehype(processor);
  });

  return processor.use(rehypeStringify);
}
