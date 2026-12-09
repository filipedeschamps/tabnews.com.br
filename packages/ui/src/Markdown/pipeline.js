import breaksPlugin from '@bytemd/plugin-breaks';
import gemojiPlugin from '@bytemd/plugin-gemoji';
import gfmPlugin from '@bytemd/plugin-gfm';
import gfmLocale from '@bytemd/plugin-gfm/locales/pt_BR.json';
import highlightSsrPlugin from '@bytemd/plugin-highlight-ssr';
import mathPlugin from '@bytemd/plugin-math';
import mathLocale from '@bytemd/plugin-math/locales/pt_BR.json';
import mermaidLocale from '@bytemd/plugin-mermaid/locales/pt_BR.json';
import { useTheme } from '@primer/react';
import { useMemo } from 'react';

import {
  anchorHeadersPlugin,
  copyAnchorLinkPlugin,
  copyCodeToClipboardPlugin,
  externalLinksPlugin,
  katexMathPlugin,
  katexRawGuardPlugin,
  katexStylesheetPlugin,
  mermaidPlugin,
  removeDuplicateClobberPrefix,
  strictInlineMathPlugin,
} from './plugins';

// Shared, so that a formula comes out the same whether the server or the client rendered it. The
// MathML is what a screen reader reads, since the visual markup is `aria-hidden`.
const katexOptions = { output: 'htmlAndMathml' };

// The `default` theme of mermaid derives every pie slice from a hue rotation of its cream
// `primaryColor`, so all twelve come out as pastels of very high lightness — which an HDR screen
// washes out to white. These are the `--display-*-bgColor-emphasis` of Primer, whose medium tone
// keeps the dark label of the slice legible under the 0.7 opacity mermaid paints them with. The
// eleventh is the only departure from the scale: its teal is hard to tell apart from the cyan of the
// seventh, so it takes the indigo instead.
// https://primer.style/product/ui-patterns/data-visualization/
const mermaidLightPieColors = Object.fromEntries(
  [
    '#006edb',
    '#866e04',
    '#ce2c85',
    '#2c8141',
    '#894ceb',
    '#b8500f',
    '#007b94',
    '#df0c24',
    '#527a29',
    '#856d4c',
    '#5a61e7',
    '#9d615c',
  ].map((color, index) => [`pie${index + 1}`, color]),
);

const bytemdPluginBaseList = [
  gfmPlugin({ locale: gfmLocale }),
  highlightSsrPlugin(),
  mathPlugin({
    locale: mathLocale,
    katexOptions,
  }),
  strictInlineMathPlugin(),
  breaksPlugin(),
  gemojiPlugin(),
  copyCodeToClipboardPlugin(),
];

export function usePlugins({
  areLinksTrusted,
  clobberPrefix,
  copyAnchorLink,
  katexStylesheetHref,
  shouldAddNofollow,
  shouldRenderMath = true,
}) {
  const { colorScheme } = useTheme();

  const plugins = useMemo(() => {
    const isDarkTheme = colorScheme === 'dark';
    const pluginList = [
      ...bytemdPluginBaseList,
      ...(shouldRenderMath
        ? [katexStylesheetPlugin({ href: katexStylesheetHref }), katexMathPlugin({ katexOptions })]
        : []),
      mermaidPlugin({
        locale: mermaidLocale,
        theme: isDarkTheme ? 'dark' : 'default',
        themeVariables: isDarkTheme ? {} : mermaidLightPieColors,
      }),
      anchorHeadersPlugin({ prefix: clobberPrefix ?? 'user-content-' }),
      removeDuplicateClobberPrefix({ clobberPrefix }),
    ];

    if (copyAnchorLink !== false) {
      pluginList.push(copyAnchorLinkPlugin());
    }

    if (!areLinksTrusted) {
      pluginList.push(externalLinksPlugin({ shouldAddNofollow }));
    }

    if (shouldRenderMath) {
      pluginList.push(katexRawGuardPlugin());
    }

    return pluginList;
  }, [
    areLinksTrusted,
    clobberPrefix,
    colorScheme,
    copyAnchorLink,
    katexStylesheetHref,
    shouldAddNofollow,
    shouldRenderMath,
  ]);

  return plugins;
}

export function sanitize(customSchema = {}) {
  return (defaultSchema) => {
    const schema = { ...defaultSchema, ...customSchema };

    schema.attributes['*'] = schema.attributes['*'].filter((attr) => !['className', 'target'].includes(attr));

    schema.attributes['*'].push(['className', /^hljs|^language-|^bytemd-mermaid$|^math/]);

    return schema;
  };
}

/**
 * What bytemd takes to process the markdown, in the shape `getProcessor`, the `Viewer` and the
 * `Editor` of bytemd receive it.
 * @typedef {Object} MarkdownPipeline
 * @property {import('bytemd').BytemdPlugin[]} plugins
 * @property {Object} remarkRehype
 * @property {(schema: Object) => Object} sanitize
 */

/**
 * The pipeline of the viewer and the editor, derived the same way for both, so that a preview in
 * the editor comes out like the published content.
 * @returns {{ clobberPrefix?: string, pipeline: MarkdownPipeline, props: Object }} The pipeline, the
 * normalized `clobberPrefix`, and in `props` whatever is left for the component itself.
 */
export function useMarkdownPipeline({
  areLinksTrusted,
  clobberPrefix: clobberPrefixProp,
  copyAnchorLink,
  footnoteBackLabel = 'Voltar ao conteúdo',
  footnoteLabel = 'Notas de rodapé',
  katexStylesheetHref,
  shouldAddNofollow,
  shouldRenderMath,
  ...props
}) {
  const clobberPrefix = clobberPrefixProp?.toLowerCase();
  const plugins = usePlugins({
    areLinksTrusted,
    clobberPrefix,
    copyAnchorLink,
    katexStylesheetHref,
    shouldAddNofollow,
    shouldRenderMath,
  });
  const sanitizeSchema = useMemo(() => sanitize({ clobberPrefix }), [clobberPrefix]);
  const remarkRehype = useMemo(
    () => ({ clobberPrefix, footnoteBackLabel, footnoteLabel }),
    [clobberPrefix, footnoteBackLabel, footnoteLabel],
  );

  return { clobberPrefix, pipeline: { plugins, remarkRehype, sanitize: sanitizeSchema }, props };
}
