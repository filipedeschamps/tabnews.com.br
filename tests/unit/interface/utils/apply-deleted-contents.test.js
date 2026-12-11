import { applyDeletedContents } from 'interface';

function node(id, children = [], status = 'published') {
  return { id, status, children, children_deep_count: 0 };
}

// [a] -> [b] -> [c]
//     -> [d]
// [e]
function buildTree() {
  return [
    { ...node('a', [{ ...node('b', [node('c')]), children_deep_count: 1 }, node('d')]), children_deep_count: 3 },
    node('e'),
  ];
}

describe('applyDeletedContents', () => {
  it('should return the same tree when nothing was deleted', () => {
    const tree = buildTree();

    expect(applyDeletedContents(tree, new Set())).toBe(tree);
  });

  it('should keep a deleted content that still has published descendants', () => {
    const [a] = applyDeletedContents(buildTree(), new Set(['a']));

    expect(a.status).toBe('deleted');
    expect(a.children_deep_count).toBe(3);
  });

  it('should recount the published descendants of every ancestor', () => {
    const [a, e] = applyDeletedContents(buildTree(), new Set(['c', 'e']));
    const [b, d] = a.children;

    expect(b.children[0].status).toBe('deleted');
    expect(b.children_deep_count).toBe(0);
    expect(d.children_deep_count).toBe(0);
    expect(a.children_deep_count).toBe(2);
    expect(e.status).toBe('deleted');
  });

  it('should leave a deleted content without published descendants', () => {
    const [a] = applyDeletedContents(buildTree(), new Set(['a', 'b', 'c', 'd']));

    expect(a.status).toBe('deleted');
    expect(a.children_deep_count).toBe(0);
  });

  it('should count placeholders of contents deleted before, which have no status', () => {
    const tree = [{ id: 'gone', children: [node('f')], children_deep_count: 1 }];

    expect(applyDeletedContents(tree, new Set(['f']))[0].children_deep_count).toBe(0);
    expect(applyDeletedContents(tree, new Set(['other']))[0].children_deep_count).toBe(1);
  });

  it('should not change the original tree', () => {
    const tree = buildTree();

    applyDeletedContents(tree, new Set(['a', 'c']));

    expect(tree).toStrictEqual(buildTree());
  });
});
