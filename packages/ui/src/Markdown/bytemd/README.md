# bytemd

Copy of the build of [`bytemd@1.22.0`](https://github.com/bytedance/bytemd/tree/main/packages/bytemd), under the MIT license in [`LICENSE`](./LICENSE):

| File                 | Origin in the npm package |
| -------------------- | ------------------------- |
| `index.mjs`          | `dist/index.mjs`          |
| `locales/pt_BR.json` | `locales/pt_BR.json`      |

It lives here because a patch applied by the package manager would only reach this repository, not the projects that install `@tabnews/ui`.

`codemirror6.mjs` is not part of bytemd. It is our adapter, which exposes over CodeMirror 6 the part of the CodeMirror 5 API that bytemd and our plugins use.

The toolbar actions of `gfm.js`, `math.js` and `mermaid-actions.js`, in `../plugins/`, came from the `@bytemd/plugin-*` packages of the same version, under the same license.

The changes to `index.mjs` are:

- the `eslint-disable` at the top;
- `createCodeMirror` comes from `codemirror6.mjs` instead of `codemirror-ssr`;
- `debounce` and `throttle` come from `timers.mjs` instead of `lodash-es`, and `defaultSchema` from `rehype-sanitize` instead of `hast-util-sanitize`;
- the `Tab` and `Shift-Tab` key map is gone, since the adapter already binds both keys;
- the editor is destroyed along with the component, because CodeMirror 6 listens to the window and the document;
- the image upload is gone, along with the `uploadImages` prop and `select-files`: no project passes the prop. The "Image" button only shows the syntax in the help, as it already did without the prop;
- the word count of the status bar is gone, along with `word-count`: `editor.css` hides the bar, but the words were counted on every change;
- `appendBlock` returns the line where the block starts also when there is no empty line from the cursor on. It returned the one after it, so the toolbar actions selected the wrong text;
- the list buttons toggle the list through `toggleList`, from `toggle-list.mjs`. They added the mark again to the lines that already had it;
- the split mode opens write-only instead of with both panes. The editor is not focused then, as bytemd only does it on the click in the toolbar.

The `void 0` in the arrays returned by `instance` and `instance$4` hold the place of what was removed, because the compiled Svelte code refers to the others by index.

Prettier ignores `index.mjs` too, so that it can be compared with the original.
