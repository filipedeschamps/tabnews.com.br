'use client';
import dynamic from 'next/dynamic';
import { createContext, useContext } from 'react';

import { EditorSkeleton } from './EditorSkeleton';

// The `loading` of `next/dynamic` gets none of the props, so the height reaches it this way.
const InitialHeightContext = createContext(undefined);

function Loading() {
  return <EditorSkeleton height={useContext(InitialHeightContext)} />;
}

// The editor brings CodeMirror, the toolbar of bytemd and tippy, about 130 kB compressed, so it is
// only downloaded where it is rendered. A page that renders it on the server, such as one that opens
// with the editor, already gets its chunk in the HTML; elsewhere, such as a reply box opened by a
// click, a skeleton holds its place until the chunk arrives.
const DynamicMarkdownEditor = dynamic(() => import('./MarkdownEditor.jsx').then((module) => module.MarkdownEditor), {
  loading: Loading,
});

export function MarkdownEditor(props) {
  return (
    <InitialHeightContext.Provider value={props.initialHeight}>
      <DynamicMarkdownEditor {...props} />
    </InitialHeightContext.Provider>
  );
}
