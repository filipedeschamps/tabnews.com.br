/**
 * Marks the contents deleted on the page as the API will return them from then on, recounting the
 * published descendants (`children_deep_count`), which is what decides whether a deleted content
 * still holds a place in the tree.
 *
 * @param {Object[]} [children] - The children tree, as returned by the API.
 * @param {Set<string>} deletedIds
 * @returns {Object[]} A new tree, or the same one when nothing was deleted.
 */
export default function applyDeletedContents(children, deletedIds) {
  if (!children || !deletedIds.size) return children;

  return children.map((child) => {
    const grandchildren = applyDeletedContents(child.children, deletedIds);
    const status = deletedIds.has(child.id) ? 'deleted' : child.status;
    const children_deep_count =
      grandchildren?.reduce(
        (count, grandchild) => count + (grandchild.status === 'published' ? 1 : 0) + grandchild.children_deep_count,
        0,
      ) ?? 0;

    return { ...child, status, children: grandchildren, children_deep_count };
  });
}
