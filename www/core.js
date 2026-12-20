'use strict';
/* Scripture Memory Master: core (utilities, Bible access, state, spaced repetition) */
(function (W) {
  W.$ = (s, el) => (el || document).querySelector(s);
  W.$$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  W.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  W.A = () => W.Android || null;
  W.andr = function (fn) { try { const a = W.Android; if (a && typeof a[fn] === 'function') return a[fn].apply(a, Array.prototype.slice.call(arguments, 1)); } catch (e) { console.log('bridge', fn, e); } };

  W.mulberry = function (seed) {
    let a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  };
  W.shuffle = function (arr, rng) { const a = arr.slice(), r = rng || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  W.pick = (arr, rng) => arr[Math.floor((rng || Math.random)() * arr.length)];
  W.clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ---------- time ---------- */
  W.__dayShift = 0; // used only by tests
  W.today = function () { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000) + W.__dayShift; };
  W.dayStr = n => new Date(n * 86400000).toISOString().slice(0, 10);
  W.dayLabel = function (n) {
    const t = W.today();
    if (n === t) return 'Today'; if (n === t + 1) return 'Tomorrow'; if (n === t - 1) return 'Yesterday';
    const d = new Date(n * 86400000);
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  };

  /* ---------- books ---------- */
  const BOOKS = [
    ['Genesis', 'gen,ge,gn'], ['Exodus', 'exo,exod,ex'], ['Leviticus', 'lev,le,lv'], ['Numbers', 'num,nu,nm,nb'], ['Deuteronomy', 'deut,deu,dt,de'],
    ['Joshua', 'josh,jos,jsh'], ['Judges', 'judg,jdg,jg'], ['Ruth', 'rut,ru'], ['1 Samuel', '1sam,1sa,1sm,1s,isam'], ['2 Samuel', '2sam,2sa,2sm,2s'],
    ['1 Kings', '1kgs,1ki,1kin,1k'], ['2 Kings', '2kgs,2ki,2kin,2k'], ['1 Chronicles', '1chron,1chr,1ch'], ['2 Chronicles', '2chron,2chr,2ch'],
    ['Ezra', 'ezr'], ['Nehemiah', 'neh,ne'], ['Esther', 'est,esth'], ['Job', 'jb'], ['Psalm', 'ps,psa,psalms,pslm,psm,pss'], ['Proverbs', 'prov,pro,prv,pr'],
    ['Ecclesiastes', 'eccl,eccles,ecc,ec,qoh'], ['Song of Solomon', 'song,sos,songofsongs,ss,canticles'], ['Isaiah', 'isa,is'], ['Jeremiah', 'jer,je,jr'],
    ['Lamentations', 'lam,la'], ['Ezekiel', 'ezek,eze,ezk'], ['Daniel', 'dan,da,dn'], ['Hosea', 'hos,ho'], ['Joel', 'jl'], ['Amos', 'am'], ['Obadiah', 'obad,ob'],
    ['Jonah', 'jon,jnh'], ['Micah', 'mic,mi'], ['Nahum', 'nah,na'], ['Habakkuk', 'hab,hb'], ['Zephaniah', 'zeph,zep,zp'], ['Haggai', 'hag,hg'],
    ['Zechariah', 'zech,zec,zc'], ['Malachi', 'mal,ml'], ['Matthew', 'matt,mt,mat'], ['Mark', 'mrk,mk,mr'], ['Luke', 'luk,lk'], ['John', 'jn,jhn'],
    ['Acts', 'act,ac'], ['Romans', 'rom,ro,rm'], ['1 Corinthians', '1cor,1co,1c'], ['2 Corinthians', '2cor,2co,2c'], ['Galatians', 'gal,ga'],
    ['Ephesians', 'eph,ephes'], ['Philippians', 'phil,php,pp'], ['Colossians', 'col,co'], ['1 Thessalonians', '1thess,1thes,1th'], ['2 Thessalonians', '2thess,2thes,2th'],
    ['1 Timothy', '1tim,1ti,1tm'], ['2 Timothy', '2tim,2ti,2tm'], ['Titus', 'tit,ti'], ['Philemon', 'philem,phm,pm'], ['Hebrews', 'heb'], ['James', 'jas,jam,jm'],
    ['1 Peter', '1pet,1pe,1pt,1p'], ['2 Peter', '2pet,2pe,2pt,2p'], ['1 John', '1jn,1jo,1joh,1j'], ['2 John', '2jn,2jo,2joh,2j'], ['3 John', '3jn,3jo,3joh,3j'],
    ['Jude', 'jud,jd'], ['Revelation', 'rev,re,rv,revelations,apocalypse']
  ];
  W.BOOK_NAMES = BOOKS.map(b => b[0]);
  const ALIAS = {};
  BOOKS.forEach((b, i) => { ALIAS[b[0].toLowerCase().replace(/\s+/g, '')] = i; b[1].split(',').forEach(a => { if (!(a in ALIAS)) ALIAS[a] = i; }); });

  /* ---------- Bible data ---------- */
  W.TRANSLATIONS = { KJV: { name: 'King James Version', file: 'kjv.js' }, BSB: { name: 'Berean Standard Bible', file: 'bsb.js' } };
  W.loadBible = function (code) {
    return new Promise((res, rej) => {
      if (W.BIBLES && W.BIBLES[code]) return res();
      const s = document.createElement('script');
      s.src = W.TRANSLATIONS[code].file;
      s.onload = () => { W.__lc = null; res(); };
      s.onerror = () => rej(new Error('Could not load ' + code));
      document.head.appendChild(s);
    });
  };
  const anyBible = () => (W.BIBLES && (W.BIBLES.KJV || W.BIBLES.BSB)) || null;

  W.refName = (b, c, v1, v2) => BOOKS[b][0] + ' ' + c + ':' + v1 + (v2 > v1 ? '-' + v2 : '');
  W.mkId = (b, c, v1, v2) => b + '.' + c + '.' + v1 + '-' + v2;

  W.parseRef = function (input, maxVerses) {
    maxVerses = maxVerses || 12;
    const bib = anyBible(); if (!bib) return { error: 'Bible is still loading' };
    let s = String(input || '').trim().toLowerCase().replace(/[–—]/g, '-').replace(/\./g, ' ').replace(/\s+/g, ' ');
    if (!s) return { error: 'Type a reference such as John 3:16' };
    s = s.replace(/^(iii|3rd|third)\s+/, '3 ').replace(/^(ii|2nd|second)\s+/, '2 ').replace(/^(i|1st|first)\s+(?=[a-z])/, '1 ');
    const m = s.match(/^([1-3]?\s?[a-z][a-z ]*?)\s*(\d+)(?:\s*[:v]\s*|\s+)?(\d+)?(?:\s*-\s*(\d+))?$/);
    if (!m) return { error: 'Use a form like John 3:16 or Psalm 23:1-3' };
    const key = m[1].replace(/\s+/g, '');
    let b = ALIAS[key];
    if (b === undefined && key.length >= 3) { const k = Object.keys(ALIAS).find(a => a.length > 3 && a.startsWith(key) && !/^\d/.test(a) === !/^\d/.test(key)); if (k) b = ALIAS[k]; }
    if (b === undefined) return { error: 'Book not recognised: ' + m[1].trim() };
    const chs = bib[b];
    let c = +m[2], v1 = m[3] ? +m[3] : null, v2 = m[4] ? +m[4] : null;
    if (chs.length === 1 && v1 === null) { v1 = c; c = 1; if (m[4]) v2 = +m[4]; }
    if (c < 1 || c > chs.length) return { error: BOOKS[b][0] + ' has ' + chs.length + ' chapter' + (chs.length > 1 ? 's' : '') };
    const nv = chs[c - 1].length;
    let whole = false;
    if (v1 === null) { v1 = 1; v2 = nv; whole = true; }
    if (v2 === null || v2 < v1) v2 = v1;
    if (v1 < 1 || v1 > nv) return { error: BOOKS[b][0] + ' ' + c + ' has ' + nv + ' verses' };
    if (v2 > nv) v2 = nv;
    if (v2 - v1 + 1 > maxVerses) return { error: whole ? BOOKS[b][0] + ' ' + c + ' has ' + nv + ' verses. Add a range of up to ' + maxVerses + ', for example ' + BOOKS[b][0] + ' ' + c + ':1-' + Math.min(nv, maxVerses) + '.' : 'Choose up to ' + maxVerses + ' verses at a time' };
    return { b, c, v1, v2, id: W.mkId(b, c, v1, v2), ref: W.refName(b, c, v1, v2) };
  };

  W.passage = function (b, c, v1, v2, tr) {
    const bib = W.BIBLES[tr || W.S.settings.tr] || anyBible();
    return bib[b][c - 1].slice(v1 - 1, v2).join(' ');
  };
  W.passageVerses = function (b, c, v1, v2, tr) {
    const bib = W.BIBLES[tr || W.S.settings.tr] || anyBible();
    return bib[b][c - 1].slice(v1 - 1, v2);
  };
  W.cardText = c => c.custom ? c.custom.text : W.passage(c.b, c.c, c.v1, c.v2);
  W.cardVerses = c => c.custom ? [c.custom.text] : W.passageVerses(c.b, c.c, c.v1, c.v2);
  W.cardRef = c => c.custom ? c.custom.ref : W.refName(c.b, c.c, c.v1, c.v2);
  W.refText = r => W.passage(r.b, r.c, r.v1, r.v2);

  /* curated library */
  W.LIB = { byId: {}, plans: [] };
  W.buildLibrary = function () {
    W.LIB.byId = {}; W.LIB.plans = [];
    W.PLANS.forEach(p => {
      const items = [];
      p.items.forEach(r => {
        const x = W.parseRef(r, 12);
        if (x.error) { console.warn('Bad plan ref', p.id, r, x.error); return; }
        if (!W.LIB.byId[x.id]) W.LIB.byId[x.id] = x;
        items.push(x.id);
      });
      W.LIB.plans.push({ id: p.id, name: p.name, desc: p.desc, items });
    });
  };

  /* ---------- words ---------- */
  const STOP = new Set('the and of to a in that is was for it as with be by on not he i you his they at this from or but are we my me ye thou thy thee unto shall will have has had him them their which who all so if your our us her she do did an up out no then there when what hath doth thine said am were been would should can may let into upon also than'.split(' '));
  W.isStop = w => STOP.has(W.norm(w));
  W.norm = s => String(s).toLowerCase().replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[^a-z0-9'\u00c0-\u024f]/g, '');
  W.cmp = s => W.norm(s).replace(/'/g, '');
  W.tokenize = function (text) {
    const t = String(text).replace(/\s+/g, ' ').trim(), out = [];
    const re = /[^\s\u2014\u2013]+[\u2014\u2013]*|[\u2014\u2013]+/g; let m;
    while ((m = re.exec(t))) {
      const raw = m[0], mm = raw.match(/^([^A-Za-z0-9\u00C0-\u024F]*)(.*?)([^A-Za-z0-9\u00C0-\u024F]*)$/);
      out.push({ raw, pre: mm[1], core: mm[2], post: mm[3], sp: m.index > 0 && t[m.index - 1] === ' ' });
    }
    return out;
  };
  W.tokText = toks => toks.map((t, i) => (t.sp && i ? ' ' : '') + t.raw).join('');

  /* ---------- state ---------- */
  const KEY = 'smm.v1';
  function blankState() {
    return {
      v: 1,
      settings: { tr: 'KJV', perDay: 1, remind: false, time: '07:00', theme: 'auto', size: 1 },
      cards: {}, plan: { id: 'foundations' }, daily: { day: -1, ids: [] },
      stats: { xp: 0, streak: 0, best: 0, last: -1, days: {}, reviews: 0, learned: 0, hs: { speed: 0, survive: 0, refs: 0 }, daily: { day: -1, score: 0, best: 0 } },
      ach: {}
    };
  }
  function merge(base, o) {
    if (!o || typeof o !== 'object') return base;
    for (const k of Object.keys(base)) {
      if (!(k in o)) continue;
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && k !== 'cards' && k !== 'days' && k !== 'ach') base[k] = merge(base[k], o[k]);
      else base[k] = o[k];
    }
    return base;
  }
  W.loadState = function () {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { }
    if (!raw) { const b = W.andr('loadBackup'); if (b) raw = b; }
    let st = blankState();
    if (raw) { try { st = merge(st, JSON.parse(raw)); } catch (e) { console.log('state parse', e); } }
    return st;
  };
  let saveT = null;
  W.save = function (now) {
    const go = () => {
      const j = JSON.stringify(W.S);
      try { localStorage.setItem(KEY, j); } catch (e) { }
      W.andr('saveBackup', j);
      W.pushReminderText();
    };
    if (now) { clearTimeout(saveT); go(); return; }
    clearTimeout(saveT); saveT = setTimeout(go, 400);
  };
  W.resetState = function () { W.S = blankState(); W.save(true); };
  W.importState = function (txt) {
    const o = JSON.parse(txt);
    if (!o || typeof o !== 'object' || !o.cards || !o.settings) throw new Error('Not a Scripture Memory Master backup');
    W.S = merge(blankState(), o); W.save(true);
  };

  /* ---------- cards ---------- */
  W.getCard = id => W.S.cards[id];
  W.ensureCard = function (x) { // x: parsed ref
    let c = W.S.cards[x.id];
    if (!c) {
      c = W.S.cards[x.id] = { id: x.id, b: x.b, c: x.c, v1: x.v1, v2: x.v2, custom: null, added: W.today(), learnedOn: null, reps: 0, ease: 2.3, interval: 0, due: null, lapses: 0, last: null, hist: [] };
      W.save();
    }
    return c;
  };
  W.addCustom = function (ref, text) {
    const id = 'x' + Date.now().toString(36);
    const c = W.S.cards[id] = { id, b: -1, c: 0, v1: 0, v2: 0, custom: { ref, text }, added: W.today(), learnedOn: null, reps: 0, ease: 2.3, interval: 0, due: null, lapses: 0, last: null, hist: [] };
    W.save(); return c;
  };
  W.removeCard = id => { delete W.S.cards[id]; W.save(); };
  W.allCards = () => Object.values(W.S.cards);
  W.learnedCards = () => W.allCards().filter(c => c.learnedOn !== null);
  W.dueCards = function () { const t = W.today(); return W.learnedCards().filter(c => c.due !== null && c.due <= t).sort((a, b) => a.due - b.due); };
  W.isMastered = c => c.learnedOn !== null && c.interval >= 60;
  W.statusOf = function (c) {
    if (c.learnedOn === null) return 'new';
    if (c.due !== null && c.due <= W.today()) return 'due';
    if (W.isMastered(c)) return 'mastered';
    return 'learning';
  };

  /* ---------- XP, streak, achievements ---------- */
  W.level = xp => 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 40));
  W.levelFloor = l => 40 * (l - 1) * (l - 1);
  const RANKS = ['Seeker', 'Reader', 'Learner', 'Keeper', 'Memoriser', 'Meditator', 'Scribe', 'Steward', 'Sage', 'Master'];
  W.rankName = l => RANKS[Math.min(RANKS.length, l) - 1];
  W.addXP = function (n) { W.S.stats.xp += Math.round(n); const d = W.dayStr(W.today()); const o = W.S.stats.days[d] || (W.S.stats.days[d] = { r: 0, l: 0, xp: 0 }); o.xp += Math.round(n); };
  W.touch = function (kind) { // record daily activity and streak
    const st = W.S.stats, t = W.today(), d = W.dayStr(t);
    const o = st.days[d] || (st.days[d] = { r: 0, l: 0, xp: 0 });
    if (kind === 'review') { o.r++; st.reviews++; }
    if (kind === 'learn') { o.l++; st.learned = W.learnedCards().length; }
    if (kind === 'practice') { o.p = (o.p || 0) + 1; }
    if (st.last !== t) { st.streak = (st.last === t - 1) ? st.streak + 1 : 1; st.last = t; if (st.streak > st.best) st.best = st.streak; }
    W.checkAch(); W.save();
  };
  W.streakNow = function () { const st = W.S.stats, t = W.today(); return (st.last === t || st.last === t - 1) ? st.streak : 0; };

  W.ACH = [
    { id: 'first', n: 'First verse', d: 'Learn your first verse', f: s => W.learnedCards().length >= 1 },
    { id: 'ten', n: 'Ten in the heart', d: 'Learn 10 verses', f: s => W.learnedCards().length >= 10 },
    { id: 'fifty', n: 'Fifty strong', d: 'Learn 50 verses', f: s => W.learnedCards().length >= 50 },
    { id: 'hundred', n: 'A hundred hidden', d: 'Learn 100 verses', f: s => W.learnedCards().length >= 100 },
    { id: 's3', n: 'Three days running', d: '3 day streak', f: s => s.stats.best >= 3 },
    { id: 's7', n: 'A full week', d: '7 day streak', f: s => s.stats.best >= 7 },
    { id: 's30', n: 'Thirty days', d: '30 day streak', f: s => s.stats.best >= 30 },
    { id: 'm5', n: 'Rooted', d: 'Master 5 verses (60+ day interval)', f: s => W.allCards().filter(W.isMastered).length >= 5 },
    { id: 'r100', n: 'Faithful reviewer', d: 'Complete 100 reviews', f: s => s.stats.reviews >= 100 },
    { id: 'daily', n: 'Daily challenger', d: 'Finish a Daily Challenge', f: s => s.stats.daily.day >= 0 },
    { id: 'perfect', n: 'Word perfect', d: 'Recite a verse with 100% accuracy', f: s => !!s.stats.perfect },
    { id: 'speed15', n: 'Quick draw', d: 'Score 15 in the Speed Round', f: s => s.stats.hs.speed >= 15 }
  ];
  W.checkAch = function () {
    W.ACH.forEach(a => { if (!W.S.ach[a.id] && a.f(W.S)) { W.S.ach[a.id] = W.today(); W.toast('Achievement: ' + a.n); W.addXP(25); } });
  };

  /* ---------- spaced repetition ---------- */
  // q: 0 again, 1 hard, 2 good, 3 easy. Returns next interval in days.
  W.gradeCard = function (card, q) {
    const t = W.today(); let iv = Math.max(1, card.interval || 1);
    if (q === 0) { card.lapses++; card.reps = 0; card.interval = 1; card.ease = Math.max(1.3, card.ease - 0.2); }
    else {
      let good;
      if (card.reps <= 0) good = 1; else if (card.reps === 1) good = 3; else if (card.reps === 2) good = 7; else good = Math.round(iv * card.ease);
      if (q === 1) { card.interval = Math.max(1, Math.min(good, Math.round(iv * 1.2))); card.ease = Math.max(1.3, card.ease - 0.12); }
      else if (q === 2) { card.interval = good; }
      else { card.interval = Math.round(good * 1.4) + 1; card.ease = Math.min(3.0, card.ease + 0.1); }
      card.reps++;
    }
    card.interval = Math.min(365, card.interval);
    card.due = t + card.interval; card.last = t;
    card.hist.push([t, q]); if (card.hist.length > 40) card.hist.shift();
    W.save();
    return card.interval;
  };
  W.markLearned = function (card, q) {
    const t = W.today();
    card.learnedOn = t; card.reps = 1; card.interval = 1; card.due = t + card.interval; card.last = t; card.hist.push([t, q]);
    if (q === 1) card.ease = 2.1;
    W.save();
  };
  W.scoreToGrade = s => s >= 0.9 ? 2 : s >= 0.6 ? 1 : 0;
  W.ivLabel = d => d <= 1 ? 'tomorrow' : d < 14 ? 'in ' + d + ' days' : d < 60 ? 'in ' + Math.round(d / 7) + ' weeks' : 'in ' + Math.round(d / 30) + ' months';

  /* ---------- plan progress ---------- */
  W.planProgress = function (pid) {
    const p = W.LIB.plans.find(x => x.id === pid); if (!p) return { n: 0, done: 0 };
    return { n: p.items.length, done: p.items.filter(id => { const c = W.S.cards[id]; return c && c.learnedOn !== null; }).length };
  };
  W.todaysVerses = function () {
    const t = W.today(), d = W.S.daily;
    if (d.day === t && d.ids.length) return d.ids;
    const order = [W.S.plan.id].concat(W.LIB.plans.map(p => p.id));
    const picked = [];
    for (const pid of order) {
      const p = W.LIB.plans.find(x => x.id === pid); if (!p) continue;
      for (const id of p.items) { const c = W.S.cards[id]; if ((!c || c.learnedOn === null) && !picked.includes(id)) picked.push(id); if (picked.length >= W.S.settings.perDay) break; }
      if (picked.length >= W.S.settings.perDay) break;
    }
    W.S.daily = { day: t, ids: picked };
    W.save();
    return picked;
  };

  /* ---------- reminders ---------- */
  W.pushReminderText = function () {
    try {
      if (!W.LIB.plans.length || !W.S.settings.remind) return;
      const due = W.dueCards().length, ids = (W.S.daily.day === W.today() ? W.S.daily.ids : []);
      const nxt = ids.map(i => W.LIB.byId[i]).filter(Boolean)[0];
      let body = due ? due + ' verse' + (due > 1 ? 's' : '') + ' ready to revise' : 'Take a few minutes with the Word today.';
      if (nxt) body += ' Today\'s verse: ' + W.refName(nxt.b, nxt.c, nxt.v1, nxt.v2) + '.';
      W.andr('updateReminderText', 'Scripture Memory Master', body);
    } catch (e) { }
  };
  W.applyReminder = function () {
    const s = W.S.settings, p = String(s.time || '07:00').split(':');
    W.andr('setReminder', !!s.remind, +p[0] || 7, +p[1] || 0);
    W.pushReminderText();
  };

  W.speak = function (text) {
    if (W.Android && W.Android.speak) { W.andr('speak', text); return; }
    try { if (W.speechSynthesis) { W.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 0.9; W.speechSynthesis.speak(u); } } catch (e) { }
  };
  W.stopSpeak = function () { if (W.Android && W.Android.stopSpeak) W.andr('stopSpeak'); else try { W.speechSynthesis && W.speechSynthesis.cancel(); } catch (e) { } };

  W.S = null;
})(window);
