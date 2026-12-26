'use strict';

/* Engangsoprydning af data.js: tegnsætning, kategorier, dubletter og
   private spørgsmål. Kør: node scripts/clean-data.js */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(src, ctx);

const textOf = (it) => (typeof it === 'string' ? it : (it && it.text) || '');
const catOf = (it) => (typeof it === 'string' ? '' : (it && it.cat) || '');
const byOf = (it) => (typeof it === 'string' ? '' : (it && it.by) || '');

function tidy(text, kind) {
  let t = String(text).replace(/\s+/g, ' ').trim();
  t = t.replace(/(^|[\s,;:–—-])I\b/g, '$1i');
  t = t.replace(/\bidag\b/gi, 'i dag');
  t = t.replace(/\bigår\b/gi, 'i går');
  t = t.replace(/\bgodt kunne lide\b/gi, 'godt kunnet lide');
  t = t.replace(/\baltid synes at\b/gi, 'altid syntes at');
  t = t.replace(/\bforandret sig\b/gi, 'forandret dig');
  t = t.replace(/\s+([,.;:!?])/g, '$1');
  if (!t) return '';
  t = t.charAt(0).toLocaleUpperCase('da-DK') + t.slice(1);
  if (kind === 'question') {
    if (!/[?!.…]$/.test(t)) t += '?';
  } else if (!/[?!.…]$/.test(t) && !/—/.test(t)) {
    t += t.indexOf('?') >= 0 ? '' : '.';
    if (!/[?!.…]$/.test(t)) t += '.';
  }
  return t;
}

function tidyScore(it) {
  const t = it.text;
  let s = 0;
  if (/^[A-ZÆØÅ]/.test(t)) s += 4;
  if (/[?.!]$/.test(t)) s += 4;
  if (it.cat) s += 2;
  if (it.by) s += 1;
  return s;
}

const PRIVATE_RE = [
  /\bsex\b/i, /trekant/i, /one-night/i, /\butro\b/i, /\bpik\b/i, /nøgne/i,
  /frækkeste fantasi/i, /vildeste fantasi/i, /fantaseret om mig/i,
  /tage livet af dig selv/i, /nakkeskyde/i, /ond diktator/i,
  /menneskeracer/i, /terror/i, /skizofren/i, /seksuelt afvigende/i,
  /klinch med loven/i, /rørt en anden mands/i
];

function isPrivateText(t) {
  return PRIVATE_RE.some((re) => re.test(t));
}

function questionCat(text, existing) {
  if (isPrivateText(text)) return 'privat';
  if (existing) return existing;
  const t = text.toLowerCase();
  if (/ville du helst|hvad vil du helst|hvad ville du helst|kaffe eller te|te eller kaffe|hund|kattemenneske|bakker eller hav/.test(t)) return 'let';
  if (/yndlings|favorit|kan du lide|pizza|morgenmad|sodavand|slik|is\b|film|sang|musik|bog|farve|dyr|sko|tøj/.test(t)) return 'smag';
  if (/barn|barndom|lille|folkeskole|forældre|mor|far|søskende|opvækst|opdrag/.test(t)) return 'barndom';
  if (/ven|venskab|kæreste|kærlighed|forelsk|partner|date|kys/.test(t)) return 'venskab';
  if (/job|arbejde|karriere|kollega|chef|løn|uddannelse|gymnasi/.test(t)) return 'arbejde';
  if (/død|livet|lykke|mening|gud|sorg|tilgiv|ensom|frygt|drøm/.test(t)) return 'dyb';
  if (/hvis du|hvis dit|forestil|superhelt|tidsrejse|øde ø/.test(t)) return 'hypotetisk';
  return 'hverdag';
}

function complimentCat(text, existing) {
  if (existing) return existing;
  const t = text.toLowerCase();
  if (/storm p|kierkegaard|h\.c\. andersen|livet må forstås/.test(t)) return 'citat';
  if (/bedre sent|brændt barn|ordsprog/.test(t)) return 'ordsprog';
  return 'skæv';
}

function normalizeList(list, kind) {
  const out = [];
  const seen = new Map();
  (list || []).forEach((raw) => {
    const text = tidy(textOf(raw), kind);
    if (!text) return;
    const item = {
      text,
      cat: kind === 'question' ? questionCat(text, catOf(raw)) : complimentCat(text, catOf(raw)),
      by: byOf(raw)
    };
    const key = text.toLowerCase().replace(/[?!.]+$/, '');
    if (seen.has(key)) {
      const prev = seen.get(key);
      if (tidyScore(item) > tidyScore(prev)) {
        const idx = out.indexOf(prev);
        if (idx >= 0) out[idx] = item;
        seen.set(key, item);
      }
      return;
    }
    seen.set(key, item);
    out.push(item);
  });
  return out;
}

function dropKnownDupes(list) {
  const drop = new Set([
    'te eller kaffe?',
    'hvad var dit yndlingslegetøj da du var mindre?',
    'spiller du et instrument?',
    'hvad spiser du til morgenmad?'
  ]);
  return list.filter((it) => !drop.has(it.text.toLowerCase()));
}

const compliments = normalizeList(ctx.window.DATA.compliments, 'compliment');
const questions = dropKnownDupes(normalizeList(ctx.window.DATA.questions, 'question'));

function fmt(it) {
  const t = JSON.stringify(it.text);
  if (!it.cat && !it.by) return '    ' + t;
  return '    { text: ' + t +
    (it.cat ? ', cat: ' + JSON.stringify(it.cat) : '') +
    (it.by ? ', by: ' + JSON.stringify(it.by) : '') +
    ' }';
}

const out = '/* Renset ' + new Date().toISOString().slice(0, 10) +
  ': tegnsætning, kategorier og private spørgsmål skilt fra. */\n' +
  'window.DATA = {\n  compliments: [\n' +
  compliments.map(fmt).join(',\n') +
  '\n  ],\n  questions: [\n' +
  questions.map(fmt).join(',\n') +
  '\n  ]\n};\n';

fs.writeFileSync(path.join(root, 'data.js'), out);

const cats = {};
questions.forEach((q) => { cats[q.cat] = (cats[q.cat] || 0) + 1; });
console.log('compliments', compliments.length);
console.log('questions', questions.length);
console.log('question cats', cats);
console.log('private', questions.filter((q) => q.cat === 'privat').length);
