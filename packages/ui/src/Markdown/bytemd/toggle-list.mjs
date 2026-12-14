// Checked in this order because a task is also a bullet.
const lists = [
  { type: 'task', pattern: /^[-*+] \[[ xX]\] /, mark: () => '- [ ] ' },
  { type: 'bullet', pattern: /^[-*+] /, mark: () => '- ' },
  { type: 'ordered', pattern: /^\d+[.)] /, mark: (index) => `${index + 1}. ` },
];

function findList(text) {
  return lists.find(({ pattern }) => pattern.test(text));
}

/**
 * Takes the marks of the list back when every line with text already has them. Otherwise, turns all
 * the lines into that list, replacing the marks of another one.
 * @param {string[]} lines
 * @param {'task' | 'bullet' | 'ordered'} type
 * @returns {string[]}
 */
export function toggleList(lines, type) {
  const { mark } = lists.find((list) => list.type === type);
  const filledLines = lines.filter((line) => line.trim());
  const isThatList = filledLines.length > 0 && filledLines.every((line) => findList(line.trimStart())?.type === type);

  return lines.map((line, index) => {
    const text = line.trimStart();
    const indentation = line.slice(0, line.length - text.length);
    const list = findList(text);
    const content = list ? text.replace(list.pattern, '') : text;

    return indentation + (isThatList ? '' : mark(index)) + content;
  });
}
