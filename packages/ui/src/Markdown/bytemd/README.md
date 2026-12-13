# bytemd

Copy of the build of [`bytemd@1.22.0`](https://github.com/bytedance/bytemd/tree/main/packages/bytemd), under the MIT license in [`LICENSE`](./LICENSE):

| File                 | Origin in the npm package |
| -------------------- | ------------------------- |
| `index.mjs`          | `dist/index.mjs`          |
| `locales/pt_BR.json` | `locales/pt_BR.json`      |

It lives here because a patch applied by the package manager would only reach this repository, not the projects that install `@tabnews/ui`.

`codemirror6.mjs` is not part of bytemd. It is our adapter, which exposes over CodeMirror 6 the part of the CodeMirror 5 API that bytemd and its plugins use.

The changes to `index.mjs` are:

- the `eslint-disable` at the top;
- `createCodeMirror` comes from `codemirror6.mjs` instead of `codemirror-ssr`;
- the `Tab` and `Shift-Tab` key map is gone, since the adapter already binds both keys;
- the editor is destroyed along with the component, because CodeMirror 6 listens to the window and the document.

Prettier ignores `index.mjs` too, so that it can be compared with the original.
