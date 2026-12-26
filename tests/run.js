'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');
const logicSrc = fs.readFileSync(path.join(root, 'logic.js'), 'utf8');
const sandbox = { console, TextEncoder, TextDecoder, URL, URLSearchParams, btoa, atob, module: { exports: {} } };
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(logicSrc, sandbox);
const L = sandbox.BrevLogic || sandbox.module.exports;

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log('ok  ' + name);
  } catch (err) {
    failed++;
    console.error('fail  ' + name);
    console.error('  ' + (err && err.stack ? err.stack : err));
  }
}

test('fingerprint is stable and case-insensitive', function () {
  assert.strictEqual(L.fingerprint('Hej'), L.fingerprint('  hej  '));
  assert.strictEqual(L.fingerprint('Hej').length, 5);
  assert.notStrictEqual(L.fingerprint('kaffe eller te?'), L.fingerprint('te eller kaffe?'));
});

test('base64url roundtrip keeps Danish letters', function () {
  const samples = ['hej', 'æøå og et spørgsmål?', 'Tak for brevet — det ramte', 'linje 1\nlinje 2'];
  samples.forEach(function (t) {
    assert.strictEqual(L.fromB64url(L.toB64url(t)), t);
  });
});

test('clipped base64url is rejected', function () {
  const enc = L.toB64url('et længere svar som ikke må gættes');
  assert.strictEqual(L.fromB64url(enc.slice(0, Math.max(2, enc.length - 3))), null);
});

test('dateFromStamp rejects impossible dates', function () {
  assert.ok(L.dateFromStamp('2026-12-26'));
  assert.strictEqual(L.dateFromStamp('2026-02-31'), null);
  assert.strictEqual(L.dateFromStamp('2026-13-01'), null);
  assert.strictEqual(L.dateFromStamp('26-12-2026'), null);
});

test('pickDaily stays on the same line when the list grows', function () {
  const a = [{ text: 'Et?' }, { text: 'To?' }, { text: 'Tre?' }];
  const first = L.pickDaily(a, '2026-12-26', 'q');
  const grown = a.concat([{ text: 'Fire?' }, { text: 'Fem?' }]);
  const second = L.pickDaily(grown, '2026-12-26', 'q');
  if (grown.some(function (it) { return it.text === first.text; })) {
    assert.strictEqual(second.text, first.text);
  }
});

test('ordsprog tone keeps deep questions instead of falling back', function () {
  const list = [
    { text: 'Hvad er lykke?', cat: 'dyb' },
    { text: 'Kaffe eller te?', cat: 'let' }
  ];
  assert.deepStrictEqual(L.filterTone(list, 'ordsprog').map(function (it) { return it.text; }), ['Hvad er lykke?']);
});

test('private questions stay out of the public pool', function () {
  const list = [
    { text: 'Hvad er lykke?', cat: 'dyb' },
    { text: 'Et privat spørgsmål?', cat: 'privat' }
  ];
  assert.deepStrictEqual(L.publicItems(list).map(function (it) { return it.text; }), ['Hvad er lykke?']);
  assert.ok(L.filterTone(list, 'alle').every(function (it) { return it.cat !== 'privat'; }));
});

test('letter urls keep replies in the hash', function () {
  const url = L.buildLetterUrl('https://example.test/', '2026-12-26', 'aaaaa', 'bbbbb', ['Hej med dig']);
  assert.ok(url.indexOf('?d=2026-12-26') >= 0);
  assert.ok(url.indexOf('#') >= 0);
  assert.ok(url.indexOf('r=') > url.indexOf('#'));
  const parts = L.urlParts(url, 'https://example.test/');
  assert.strictEqual(parts.c, 'aaaaa');
  assert.strictEqual(L.fromB64url(parts.rs[0]), 'Hej med dig');
});

test('old query-string replies still parse', function () {
  const r = L.toB64url('gammelt svar');
  const parts = L.urlParts('https://example.test/?d=2026-01-02&c=aaaaa&q=bbbbb&r=' + r, 'https://example.test/');
  assert.strictEqual(parts.rs.length, 1);
  assert.strictEqual(L.fromB64url(parts.rs[0]), 'gammelt svar');
});

test('drawer thread merge prefers the longer reply chain', function () {
  const a = L.urlParts('https://x.test/?d=2026-01-01&c=aaaaa&q=bbbbb', 'https://x.test/');
  const b = L.urlParts('https://x.test/?d=2026-01-01&c=aaaaa&q=bbbbb#r=' + L.toB64url('svar'), 'https://x.test/');
  assert.ok(L.sameLetter(a, b));
  assert.ok(L.isStartOf(a, b));
  assert.ok(!L.isStartOf(b, a));
});

test('skuffe web.config does not re-add the sqlite block from the root', function () {
  const child = fs.readFileSync(path.join(root, 'skuffe', 'web.config'), 'utf8');
  assert.ok(!/fileExtension="\.sqlite"/.test(child), 'skuffe/web.config må ikke tilføje .sqlite igen');
});

test('self-hosted fonts are real font files, not HTML downloads', function () {
  ['SpecialElite-Regular.ttf', 'SpecialElite-Regular.woff', 'CourierPrime-Regular.woff'].forEach(function (name) {
    const buf = fs.readFileSync(path.join(root, 'fonts', name));
    const magic = buf.slice(0, 4).toString('ascii');
    assert.ok(magic === '\x00\x01\x00\x00' || magic === 'wOFF' || magic === 'OTTO', name + ' er ikke en skriftfil');
  });
});

test('index.html cache versions exist for local assets', function () {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  ['style.css', 'data.js', 'logic.js', 'app.js'].forEach(function (file) {
    const re = new RegExp(file.replace('.', '\\.') + '\\?v=\\d+');
    assert.ok(re.test(html), file + ' mangler versionsnummer');
  });
});

if (failed) {
  console.error('\n' + failed + ' test(s) failed');
  process.exit(1);
}
console.log('\nall tests passed');
