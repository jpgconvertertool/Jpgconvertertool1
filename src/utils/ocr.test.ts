import test from 'node:test';
import assert from 'node:assert/strict';
import { OCR_LANGUAGES, ocrLanguageFor } from './ocr.ts';

test('every site language maps to a Tesseract traineddata code', () => {
  const siteLanguages = [
    'en', 'fr', 'de', 'es', 'it', 'nl', 'pt', 'ru', 'da', 'sv',
    'nb', 'tr', 'vi', 'th', 'ko', 'zh-tw', 'uk', 'id', 'ja', 'ar',
  ];
  for (const lang of siteLanguages) {
    assert.ok(OCR_LANGUAGES[lang], `missing OCR language for ${lang}`);
    assert.match(OCR_LANGUAGES[lang], /^[a-z_]+$/);
  }
});

test('ocrLanguageFor resolves known languages and falls back to English', () => {
  assert.equal(ocrLanguageFor('en'), 'eng');
  assert.equal(ocrLanguageFor('ru'), 'rus');
  assert.equal(ocrLanguageFor('zh-tw'), 'chi_tra');
  assert.equal(ocrLanguageFor('ar'), 'ara');
  assert.equal(ocrLanguageFor('xx'), 'eng');
});
