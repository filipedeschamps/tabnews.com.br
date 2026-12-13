'use client';
import { clsx } from 'clsx';
import { useEffect, useRef, useState } from 'react';

import byteMDLocale from './bytemd/locales/pt_BR.json';
import { ByteMdEditor } from './ByteMdEditor';
import { defaultEditorHeight } from './EditorSkeleton';
import classes from './Markdown.module.css';
import { useMarkdownPipeline } from './pipeline';
import { EditorStyles } from './styles';

export function MarkdownEditor({
  autoFocus = false,
  editorConfig = {},
  initialHeight = defaultEditorHeight,
  isInvalid,
  mode = 'split', // 'tab'
  onKeyDown,
  ...options
}) {
  const { pipeline, props } = useMarkdownPipeline(options);
  const editorRef = useRef();
  // The write-only layout is ours until the reader picks a pane in the toolbar. bytemd only leaves
  // the split on its own when `activeTab` becomes `'write'`, and it focuses the editor whenever
  // that happens — which drags the page to whichever comment box is halfway down it. The other
  // modes already open in a single pane.
  const [isWriteOnly, setIsWriteOnly] = useState(mode === 'split');

  useEffect(() => {
    const editorElement = editorRef.current;
    editorElement?.addEventListener('keydown', onKeyDown);
    return () => editorElement?.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);

  useEffect(() => {
    const editorPane = editorRef.current?.querySelector('.bytemd-editor');

    if (!editorPane) return;

    // Every layout bytemd computes for the split gives each pane half of the width, so an inline
    // style without it means the reader has chosen, and from there on the panes are bytemd's again.
    const observer = new MutationObserver(() => {
      if (editorPane.style.cssText.includes('50%')) return;

      observer.disconnect();
      setIsWriteOnly(false);
    });

    observer.observe(editorPane, { attributeFilter: ['style'] });

    return () => observer.disconnect();
  }, []);

  return (
    <div className={clsx(classes.Editor, isInvalid && 'is-invalid', isWriteOnly && 'is-write-only')} ref={editorRef}>
      <ByteMdEditor
        {...pipeline}
        mode={mode}
        locale={byteMDLocale}
        editorConfig={{
          autofocus: autoFocus,
          autocapitalize: 'sentences',
          autocorrect: true,
          spellcheck: true,
          ...editorConfig,
        }}
        {...props}
      />
      <EditorStyles height={initialHeight} mode={mode} />
    </div>
  );
}
