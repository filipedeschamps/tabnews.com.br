import classes from './Markdown.module.css';

export const defaultEditorHeight = '30vh';

/**
 * Holds the place of the editor while its chunk loads, so that the page doesn't jump when it
 * arrives. It draws the box of bytemd: the border of `.bytemd`, a `.bytemd-toolbar` one icon tall
 * and a `.bytemd-body` of the height the editor is given, as `styles/editor.css` sets them.
 * @param {Object} props
 * @param {string} [props.height] - The `initialHeight` of the editor.
 */
export function EditorSkeleton({ height = defaultEditorHeight }) {
  return (
    <div className={classes.EditorSkeleton} aria-busy="true">
      <div className={classes.EditorSkeletonToolbar} />
      <div className={classes.EditorSkeletonBody} style={{ height }} />
    </div>
  );
}
