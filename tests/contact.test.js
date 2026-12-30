import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contactDestinations, closingCopy, mailto } from '../src/features/contact/domain/contactContent.ts';
import { renderReadingContent } from '../src/app/reading/readingMarkup.js';

test('the bilingual closing page shares a single email destination with the HTML book', () => {
  const html = renderReadingContent();
  assert.equal(mailto, 'mailto:cleo.espivas@gmail.com');
  assert.equal(html.split('href="mailto:').length - 1, 2);
  assert.doesNotMatch(html, /<form\b/i);
  for (const lang of [0, 1]) {
    assert.ok(html.includes(closingCopy.heading[lang]));
    assert.ok(html.includes(closingCopy.body[lang].join(' ')));
    assert.ok(html.includes(closingCopy.question[lang] + ' <a href="' + mailto + '">' + closingCopy.action[lang] + '</a>'));
  }
  assert.deepEqual(contactDestinations.map(link => link.name), ['Descargar CV', 'LinkedIn', 'GitHub']);
});
