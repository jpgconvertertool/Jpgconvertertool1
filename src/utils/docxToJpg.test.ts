import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDocxParagraphs } from './docxToJpg.ts';

const XML = `<?xml version="1.0"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Quarterly Report</w:t></w:r></w:p>
<w:p><w:r><w:t xml:space="preserve">Revenue grew </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>12 percent</w:t></w:r><w:r><w:t> &amp; costs fell.</w:t></w:r></w:p>
<w:p><w:r><w:rPr><w:i/></w:rPr><w:t>Draft — do not share</w:t></w:r></w:p>
<w:p></w:p>
</w:body></w:document>`;

test('parseDocxParagraphs reads headings, emphasis and entities', () => {
  const paras = parseDocxParagraphs(XML);
  assert.equal(paras.length, 3);
  assert.deepEqual(paras[0], { text: 'Quarterly Report', heading: 1, bold: true, italic: false });
  assert.equal(paras[1].text, 'Revenue grew 12 percent & costs fell.');
  assert.equal(paras[1].bold, true);
  assert.equal(paras[1].heading, 0);
  assert.equal(paras[2].italic, true);
});

test('parseDocxParagraphs returns empty for no text', () => {
  assert.deepEqual(parseDocxParagraphs('<w:document><w:body/></w:document>'), []);
});
