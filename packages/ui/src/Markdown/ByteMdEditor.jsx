import { useEffect, useRef } from 'react';
import tippy from 'tippy.js';

import { Editor } from './bytemd';

// A side effect at the top of the module, although the package declares only its CSS as having any.
// That is fine, since it only has to run where the editor is used, and it is the only way to reach
// the tippy instances that bytemd creates.
// tippy warns whenever an interactive tooltip is not the next sibling of its reference, since a
// keyboard would tab past it. Repeating the placement tippy already gives them only tells it the
// order is deliberate, which it is: the dropdowns of the toolbar are not focusable to begin with,
// and they cannot leave it, because bytemd delegates the clicks of their items to the toolbar.
tippy.setDefaultProps({
  plugins: [
    ...tippy.defaultProps.plugins,
    {
      name: 'appendDropdownToToolbar',
      // Not on create: bytemd only marks a dropdown as interactive once tippy has built it.
      fn: (instance) => ({
        onShow() {
          const toolbar = instance.reference.closest('.bytemd-toolbar');
          const untouched = instance.props.appendTo === tippy.defaultProps.appendTo;

          if (toolbar && untouched && instance.props.interactive) {
            instance.setProps({ appendTo: () => instance.reference.parentNode });
          }
        },
      }),
    },
  ],
});

// bytemd throttles the scroll sync between its panes by a second, and destroying the editor neither
// cancels the pending call nor unsubscribes it from the scroll. The trailing call then lands after
// the `bind:this` of Svelte has nulled the preview element it dereferences, and throws. The value
// mirrors the `throttle(…, 1e3)` of bytemd@1.22.0.
const scrollSyncThrottle = 1000;

/**
 * Same as the `Editor` of `@bytemd/react`, except that an editor scrolled moments ago is destroyed
 * late, so that the scroll sync of bytemd still has the preview element it works on, and that a
 * `value` the editor itself has emitted does not replace what was typed after it.
 */
export function ByteMdEditor({ onChange, ...props }) {
  const editorRef = useRef(null);
  const elementRef = useRef(null);
  const onChangeRef = useRef(onChange);
  // The values the editor has emitted and the page has not passed back yet, from the oldest.
  const emittedValuesRef = useRef([]);

  useEffect(() => {
    const target = elementRef.current;
    const editor = new Editor({ props, target });
    let lastScroll = -Infinity;

    editor.$on('change', (event) => {
      emittedValuesRef.current.push(event.detail.value);
      onChangeRef.current?.(event.detail.value);
    });
    editorRef.current = editor;

    function rememberScroll() {
      lastScroll = Date.now();
    }

    // In the capture phase because scroll events do not bubble, and on the whole editor because
    // both panes schedule the sync.
    target.addEventListener('scroll', rememberScroll, { capture: true, passive: true });

    return () => {
      target.removeEventListener('scroll', rememberScroll, { capture: true });

      const remaining = scrollSyncThrottle - (Date.now() - lastScroll);

      if (remaining > 0) {
        setTimeout(() => editor.$destroy(), remaining);
      } else {
        editor.$destroy();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // bytemd replaces the whole text whenever `value` differs from it. The page passes back each
  // value the editor emits, but in a render, and the effect runs after it: an edit that lands in
  // between, as the space that the autocorrect of iOS adds right after replacing the word, would be
  // undone by the value that came before it, and then redone by the next render. A value the editor
  // has emitted is therefore replaced by the latest one it emitted, which the page will pass in turn.
  // Any other value, such as a draft or the empty text after publishing, comes from the page.
  useEffect(() => {
    const emittedValues = emittedValuesRef.current;
    const index = emittedValues.lastIndexOf(props.value);

    if (index === -1) {
      emittedValues.length = 0;
      editorRef.current?.$set(props);
      return;
    }

    emittedValues.splice(0, index + 1);
    editorRef.current?.$set({ ...props, value: emittedValues.at(-1) ?? props.value });
  }, [props]);

  return <div ref={elementRef} />;
}
