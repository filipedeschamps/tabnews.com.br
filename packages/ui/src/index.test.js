/* eslint-disable import/namespace */
import * as ui from '.';
import * as document from './_document';
import * as markdown from './Markdown';
import * as next from './next';

const exportedByIndex = [
  'ActionList',
  'ActionMenu',
  'AnchoredOverlay',
  'AutoThemeProvider',
  'BranchName',
  'Button',
  'ButtonWithLoader',
  'Checkbox',
  'COLOR_MODE_COOKIE',
  'COLOR_MODE_STORAGE_KEY',
  'CounterLabel',
  'Dialog',
  'Flash',
  'FormControl',
  'formatTimeDistance',
  'GlobalStyle',
  'GoToTopButton',
  'Heading',
  'IconButton',
  'Label',
  'LabelGroup',
  'NavList',
  'NoFlashGlobalStyle',
  'Overlay',
  'Pagination',
  'PastTime',
  'PrimerRoot',
  'SegmentedControl',
  'Select',
  'Spinner',
  'Text',
  'TextInput',
  'ThemeProvider',
  'ThemeSelector',
  'ThemeSwitcher',
  'Tooltip',
  'TooltipV1',
  'Truncate',
  'Turnstile',
  'UnderlineNav',
  'useAlert',
  'useConfirm',
  'useTheme',
];

const exportedBy_document = ['Document'];

const exportedByMarkdown = [
  'MarkdownEditor',
  'MarkdownViewer',
  'anchorHeadersPlugin',
  'copyAnchorLinkPlugin',
  'copyCodeToClipboardPlugin',
  'externalLinksPlugin',
  'removeDuplicateClobberPrefix',
];

const exportedByNext = ['HeaderLink', 'Link', 'NavItem', 'NextNProgress', 'UnderlineNav', 'UnderlineNavItem'];

describe('ui', () => {
  describe('index', () => {
    it.each(exportedByIndex)('should export "%s"', (exported) => {
      expect(ui[exported]).toBeDefined();
    });
  });

  describe('_document', () => {
    it.each(exportedBy_document)('should export "%s"', (exported) => {
      expect(document[exported]).toBeDefined();
    });
  });

  describe('markdown', () => {
    it.each(exportedByMarkdown)('should export "%s"', (exported) => {
      expect(markdown[exported]).toBeDefined();
    });
  });

  describe('next', () => {
    it.each(exportedByNext)('should export "%s"', (exported) => {
      expect(next[exported]).toBeDefined();
    });
  });
});
