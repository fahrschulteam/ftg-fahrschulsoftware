const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function load(file) {
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {}; new Function('exports', compiled)(exports); return exports;
}
const terms = require('../lib/practice-terms.json');
const { practiceTranslations } = load('lib/practice-translations.ts');
const { examLanguages, getExamLanguage } = load('lib/exam-languages.ts');
assert.equal(terms.length, 108);
assert.equal(new Set(terms.map(term => term.id)).size, 108);
for (const [index, count] of [10,8,29,17,4,40].entries()) {
  const group = terms.filter(term => term.id.startsWith(`${index+1}.`));
  assert.equal(group.length, count);
  group.forEach((term, i) => assert.equal(term.id, `${index+1}.${i+1}`));
}
for (const language of examLanguages.filter(item => item.code !== 'de')) {
  const translations = practiceTranslations[language.code];
  assert.equal(translations.length, terms.length, language.label);
  translations.forEach((text, i) => assert.ok(text.trim() && !text.includes('\uFFFD'), `${language.code} ${terms[i].id}`));
  assert.equal(getExamLanguage(language.label).code, language.code);
  assert.equal(getExamLanguage(language.native).code, language.code);
}
assert.equal(getExamLanguage('de-DE').code, 'de');
assert.equal(getExamLanguage('Türkisch').code, 'tr');
assert.equal(getExamLanguage(undefined), undefined);
assert.equal(getExamLanguage('not-a-language'), undefined);
assert.equal(fs.readFileSync('public/lernmaterial/Begriffsbestimmungen.pdf').subarray(0,4).toString(), '%PDF');
console.log('108 numbered terms, 12 complete translations, language mapping and PDF verified.');
