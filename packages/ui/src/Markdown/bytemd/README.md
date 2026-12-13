# bytemd

Copy of the build of [`bytemd@1.22.0`](https://github.com/bytedance/bytemd/tree/main/packages/bytemd), under the MIT license in [`LICENSE`](./LICENSE):

| File                 | Origin in the npm package |
| -------------------- | ------------------------- |
| `index.mjs`          | `dist/index.mjs`          |
| `locales/pt_BR.json` | `locales/pt_BR.json`      |

It lives here because a patch applied by the package manager would only reach this repository, not the projects that install `@tabnews/ui`.

The only change to `index.mjs` is the `eslint-disable` at the top. Prettier ignores the file too, so that it can be compared with the original.
