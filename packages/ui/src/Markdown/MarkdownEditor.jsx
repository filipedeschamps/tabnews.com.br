'use client';
import { clsx } from 'clsx';
import { useEffect, useRef } from 'react';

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

  useEffect(() => {
    const editorElement = editorRef.current;
    editorElement?.addEventListener('keydown', onKeyDown);
    return () => editorElement?.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);

  return (
    <div className={clsx(classes.Editor, isInvalid && 'is-invalid')} ref={editorRef}>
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
