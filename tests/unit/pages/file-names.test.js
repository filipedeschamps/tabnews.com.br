import fs from 'node:fs';
import path from 'node:path';

// `pages` used to be served through `pageExtensions` with a `.public` suffix. Next.js now routes
// every file, so a page or API route still named `*.public.js` is served at a path ending in
// `.public` and the intended one returns 404, with nothing failing before the request is made.
describe('pages', () => {
  it('should not name any file with the old `.public` suffix', () => {
    const filesWithOldSuffix = files('pages').filter((file) => /\.public\.[cm]?[jt]sx?$/.test(file));

    expect(filesWithOldSuffix).toStrictEqual([]);
  });
});

function files(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    return entry.isDirectory() ? files(entryPath) : entryPath;
  });
}
