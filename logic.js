/* ============================================================
   Dagens brev — rene funktioner til link, dato og skuffe
   ------------------------------------------------------------
   De ligger her, så både siden og tests/run.js kan bruge dem.
   Ingen DOM, ingen localStorage.
   ============================================================ */
(function (root) {
  'use strict';

  const FP_LEN = 5;
  const MAX_LINK = 1800;
  const PRIVATE_CATS = { privat: true, intim: true };

  function fingerprint(text) {
    const t = String(text).toLowerCase().replace(/\s+/g, ' ').trim();
    let h = 0x811c9dc5;
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return (h % 60466176).toString(36).padStart(FP_LEN, '0');
  }

  function toB64url(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromB64url(s) {
    if (!s) return '';
    try {
      const b = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
      const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      return toB64url(text) === String(s).replace(/=+$/, '') ? text : null;
    } catch (e) {
      return null;
    }
  }

  function dayStamp(d) {
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function dateFromStamp(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const da = Number(m[3]);
    const d = new Date(y, mo - 1, da);
    if (!isFinite(d.getTime())) return null;
    if (d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== da) return null;
    return d;
  }

  function hash32(text) {
    const t = String(text);
    let h = 0x811c9dc5;
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  // dagens spørgsmål følger datoen og linjens eget aftryk, ikke listens længde
  function pickDaily(list, stamp, salt) {
    if (!list || !list.length) return null;
    let best = list[0];
    let bestScore = -1;
    const key = String(stamp || '') + '|' + String(salt || '');
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const text = typeof item === 'string' ? item : (item && item.text) || '';
      const score = hash32(key + '|' + fingerprint(text) + '|' + text);
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }
    return best;
  }

  function isPrivate(item) {
    const cat = item && typeof item === 'object' ? String(item.cat || '') : '';
    return !!PRIVATE_CATS[cat];
  }

  function publicItems(list) {
    return (list || []).filter(function (it) { return !isPrivate(it); });
  }

  function matchesTone(item, tone) {
    if (!tone || tone === 'alle') return !isPrivate(item);
    if (tone === 'privat') return isPrivate(item);
    const cat = item && typeof item === 'object' ? String(item.cat || '') : '';
    if (tone === 'let') return cat === 'let' || cat === 'hverdag' || cat === 'smag' || cat === 'sjov' || cat === 'sød' || cat === 'ordsprog' || cat === 'mindfulness';
    if (tone === 'dyb') return cat === 'dyb' || cat === 'citat';
    // ordsprog sidder på komplimentet; spørgsmålet skal være et af de dybe
    if (tone === 'ordsprog') return cat === 'ordsprog' || cat === 'citat' || cat === 'mindfulness' || cat === 'dyb';
    return cat === tone;
  }

  function filterTone(list, tone) {
    const src = list || [];
    const out = src.filter(function (it) { return matchesTone(it, tone); });
    return out.length ? out : publicItems(src);
  }

  function findByPrint(list, print, line) {
    if (!print) return null;
    for (let i = 0; i < (list || []).length; i++) {
      if (fingerprint(line(list[i])) === print) return list[i];
    }
    return null;
  }

  function urlParts(url, base) {
    try {
      const u = new URL(url, base || 'https://example.invalid/');
      const q = u.searchParams;
      const hash = new URLSearchParams((u.hash || '').replace(/^#/, ''));
      const fromQuery = q.getAll('r') || [];
      const fromHash = hash.getAll('r') || [];
      return {
        d: q.get('d') || hash.get('d') || '',
        c: q.get('c') || hash.get('c') || '',
        q: q.get('q') || hash.get('q') || '',
        rs: fromQuery.length ? fromQuery : fromHash
      };
    } catch (e) {
      return null;
    }
  }

  function sameLetter(a, b) {
    return a.d === b.d && a.c === b.c && a.q === b.q;
  }

  function isStartOf(short, long) {
    if (short.rs.length > long.rs.length) return false;
    for (let i = 0; i < short.rs.length; i++) if (short.rs[i] !== long.rs[i]) return false;
    return true;
  }

  function buildLetterUrl(base, day, cPrint, qPrint, replies) {
    const p = new URLSearchParams();
    p.set('d', day);
    p.set('c', cPrint);
    p.set('q', qPrint);
    let url = base + '?' + p.toString();
    const rs = replies || [];
    if (rs.length) {
      const h = new URLSearchParams();
      rs.forEach(function (t) { h.append('r', toB64url(t)); });
      url += '#' + h.toString();
    }
    return url;
  }

  const api = {
    FP_LEN: FP_LEN,
    MAX_LINK: MAX_LINK,
    fingerprint: fingerprint,
    toB64url: toB64url,
    fromB64url: fromB64url,
    dayStamp: dayStamp,
    dateFromStamp: dateFromStamp,
    pickDaily: pickDaily,
    isPrivate: isPrivate,
    publicItems: publicItems,
    matchesTone: matchesTone,
    filterTone: filterTone,
    findByPrint: findByPrint,
    urlParts: urlParts,
    sameLetter: sameLetter,
    isStartOf: isStartOf,
    buildLetterUrl: buildLetterUrl
  };

  root.BrevLogic = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
