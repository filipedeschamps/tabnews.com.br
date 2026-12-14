import { toggleList } from './toggle-list.mjs';

describe('ui', () => {
  describe('toggleList', () => {
    it.each([
      ['bullet', ['- a', '- b']],
      ['ordered', ['1. a', '2. b']],
      ['task', ['- [ ] a', '- [ ] b']],
    ])('adds the marks of the %s list, and takes them back', (type, list) => {
      expect(toggleList(['a', 'b'], type)).toStrictEqual(list);
      expect(toggleList(list, type)).toStrictEqual(['a', 'b']);
    });

    it.each([
      ['bullet', ['- a', '- b', '- c']],
      ['ordered', ['1. a', '2. b', '3. c']],
      ['task', ['- [ ] a', '- [ ] b', '- [ ] c']],
    ])('replaces the marks of other lists with the ones of the %s list', (type, list) => {
      expect(toggleList(['* a', '- [x] b', '3) c'], type)).toStrictEqual(list);
    });

    it('completes a partial list without doubling its marks', () => {
      expect(toggleList(['- a', 'b', '- c'], 'bullet')).toStrictEqual(['- a', '- b', '- c']);
    });

    it('keeps the indentation and the blank lines', () => {
      expect(toggleList(['- a', '', '  * b'], 'bullet')).toStrictEqual(['a', '', '  b']);
      expect(toggleList(['a', '  b'], 'bullet')).toStrictEqual(['- a', '  - b']);
    });

    it('starts a list on an empty line', () => {
      expect(toggleList([''], 'bullet')).toStrictEqual(['- ']);
    });

    it('does not take other text for a mark', () => {
      expect(toggleList(['-a', '**b**', '1.5 c'], 'bullet')).toStrictEqual(['- -a', '- **b**', '- 1.5 c']);
    });
  });
});
