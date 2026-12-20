/* eslint-disable import/namespace */
import * as ui from '.';
import * as document from './_document';
import * as markdown from './Markdown';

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
});
