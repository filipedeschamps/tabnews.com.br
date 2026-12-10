'use client';
import { useMarkdownPipeline } from './pipeline';
import { Viewer } from './Viewer';

export function MarkdownViewer({ value, ...options }) {
  const { clobberPrefix, pipeline } = useMarkdownPipeline(options);

  return <Viewer {...pipeline} clobberPrefix={clobberPrefix} value={value} />;
}
