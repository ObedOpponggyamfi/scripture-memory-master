'use strict';
/* Scripture Memory Master: exercises (missing words, reconstruction, recite, flashcards, quiz engine) */
(function (W) {
  const Ex = W.Ex = {};
  const LV = { easy: { p: 0.2, n: 'Easy' }, medium: { p: 0.4, n: 'Medium' }, hard: { p: 0.6, n: 'Hard' }, expert: { p: 0.8, n: 'Expert' } };
  Ex.LEVELS = LV;

  W.wordPool = function () {
    const tr = W.S.settings.tr;
    if (W.__wp && W.__wp.tr === tr) return W.__wp.w;
    const set = new Set();
    Object.values(W.LIB.byId).forEach(r => W.tokenize(W.refText(r)).forEach(t => {
      if (t.core.length >= 4 && !W.isStop(t.core) && /^[A-Za-z]+$/.test(t.core)) set.add(t.core.toLowerCase());
    }));
    W.__wp = { tr, w: Array.from(set) };
    return W.__wp.w;
  };

  function resultPanel(res, o, extra) {
    const pct = Math.round(res.score * 100);
    const cls = res.score >= 0.9 ? 'ok' : res.score >= 0.6 ? 'mid' : 'bad';
    const msg = res.score >= 0.95 ? 'Excellent. That one is settling in.' : res.score >= 0.9 ? 'Very good.' : res.score >= 0.6 ? 'Getting there. A little more practice will fix it.' : 'Not yet. Read it again, then try once more.';
    return '<div class="result ' + cls + '"><div class="rbig">' + pct + '%</div><div class="rtxt">' + (extra || '') + msg + '</div><div class="ractions">' +
      (o.retry !== false ? '<button class="btn ghost" data-a="retry">Try again</button>' : '') +
      '<button class="btn" data-a="cont">' + esc(o.contLabel || 'Continue') + '</button></div></div>';
  }

  /* ---------- reading ---------- */
  Ex.read = function (el, o) {
    let n = 0;
    function render() {
      const vs = o.verses, multi = vs.length > 1;
      el.innerHTML = '<div class="ex"><div class="ex-bar"><span class="pill">Read and listen</span></div>' +
        '<div class="readbox"><div class="rref">' + esc(o.ref) + '</div><div class="scripture">' +
        vs.map((v, i) => (multi ? '<sup>' + (o.v1 + i) + '</sup>' : '') + esc(v)).join(' ') + '</div></div>' +
        '<div class="row"><button class="btn ghost" data-a="listen">Listen</button><button class="btn ghost" data-a="stop">Stop</button></div>' +
        '<p class="hint">Read it aloud slowly, three times. Tap each time you finish.</p>' +
        '<div class="dots">' + [0, 1, 2].map(i => '<span class="dot' + (i < n ? ' on' : '') + '"></span>').join('') + '</div>' +
        '<div class="ractions">' + (n < 3 ? '<button class="btn" data-a="read">I read it (' + n + '/3)</button>' : '<button class="btn" data-a="cont">' + esc(o.contLabel || 'Continue') + '</button>') +
        (n < 3 ? '<button class="btn ghost" data-a="cont">Skip</button>' : '') + '</div></div>';
    }
    el.onclick = e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      const k = a.dataset.a;
      if (k === 'listen') W.speak(o.ref + '. ' + o.verses.join(' '));
      else if (k === 'stop') W.stopSpeak();
      else if (k === 'read') { n++; render(); }
      else if (k === 'cont') { W.stopSpeak(); o.onDone && o.onDone({ score: 1, correct: 1, total: 1 }); }
    };
    render();
  };

  /* ---------- missing words ---------- */
  Ex.missing = function (el, o) {
    const toks = W.tokenize(o.text);
    let level = o.level || 'easy', mode = o.mode || (level === 'hard' || level === 'expert' ? 'type' : 'choose');
    const seed = o.seed || Math.floor(Math.random() * 1e9); let attempt = 0;
    let blanks, bank, active, checked, res;

    function setup() {
      const rng = W.mulberry(seed + attempt * 7919);
      const idx = toks.map((t, i) => t.core ? i : -1).filter(i => i >= 0);
      const n = Math.max(1, Math.round(idx.length * LV[level].p));
      const content = idx.filter(i => toks[i].core.length >= 3 && !W.isStop(toks[i].core));
      const rest = idx.filter(i => content.indexOf(i) < 0);
      let chosen;
      if (LV[level].p <= 0.5) { chosen = W.shuffle(content, rng).slice(0, n); if (chosen.length < n) chosen = chosen.concat(W.shuffle(rest, rng).slice(0, n - chosen.length)); }
      else chosen = W.shuffle(idx, rng).slice(0, n);
      chosen.sort((a, b) => a - b);
      blanks = chosen.map(i => ({ i, ans: toks[i].core, val: '', chip: null, hint: false, ok: false }));
      const answers = new Set(blanks.map(b => W.cmp(b.ans)));
      const pool = W.shuffle(W.wordPool().filter(w => !answers.has(W.cmp(w))), rng);
      const decoys = pool.slice(0, Math.min(4, Math.max(2, Math.round(blanks.length / 2))));
      bank = W.shuffle(blanks.map((b, k) => ({ id: 'a' + k, w: b.ans.toLowerCase(), used: false })).concat(decoys.map((w, k) => ({ id: 'd' + k, w, used: false }))), rng);
      active = 0; checked = false; res = null;
    }

    function firstEmpty() { return blanks.findIndex(b => !b.val); }

    function render() {
      const bmap = {}; blanks.forEach((b, k) => bmap[b.i] = k);
      let html = '';
      toks.forEach((t, i) => {
        html += (t.sp && i ? ' ' : '');
        const k = bmap[i];
        if (k === undefined) { html += esc(t.raw); return; }
        const b = blanks[k]; let inner;
        if (checked) {
          inner = b.hint ? '<span class="bw hint">' + esc(b.ans) + '</span>' : b.ok ? '<span class="bw ok">' + esc(b.ans) + '</span>' :
            '<span class="bw bad">' + esc(b.val || '___') + '</span><span class="fix">' + esc(b.ans) + '</span>';
        } else if (b.hint) inner = '<span class="bw hint">' + esc(b.ans) + '</span>';
        else if (mode === 'type') inner = '<input class="bi" data-k="' + k + '" value="' + esc(b.val) + '" style="width:' + Math.max(3.2, b.ans.length * 0.62 + 1.2) + 'em" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next">';
        else inner = '<button class="bb' + (k === active ? ' act' : '') + (b.val ? ' filled' : '') + '" data-k="' + k + '" style="min-width:' + Math.max(3, b.ans.length * 0.6) + 'em">' + (b.val ? esc(b.val) : '&nbsp;') + '</button>';
        html += esc(t.pre) + inner + esc(t.post);
      });
      const filled = blanks.filter(b => b.val).length;
      el.innerHTML = '<div class="ex"><div class="ex-bar"><span class="pill">Missing words · ' + LV[level].n + ' · ' + blanks.length + ' gaps</span>' +
        (checked ? '' : '<button class="link" data-a="mode">' + (mode === 'type' ? 'Choose from words' : 'Type answers') + '</button>') + '</div>' +
        (o.ref ? '<div class="rref">' + esc(o.ref) + '</div>' : '') +
        '<div class="scripture gaps">' + html + '</div>' +
        (!checked && mode === 'choose' ? '<div class="bank">' + bank.map(c => '<button class="chip' + (c.used ? ' used' : '') + '" data-c="' + c.id + '">' + esc(c.w) + '</button>').join('') + '</div>' : '') +
        (checked ? resultPanel(res, o, res.hints ? res.correct + ' of ' + res.total + ' right, ' + res.hints + ' hinted. ' : res.correct + ' of ' + res.total + ' right. ') :
          '<div class="ractions"><button class="btn ghost" data-a="hint">Hint</button><button class="btn" data-a="check"' + (filled ? '' : ' disabled') + '>Check</button></div>') + '</div>';
    }

    function doCheck() {
      blanks.forEach(b => { b.ok = !b.hint && W.cmp(b.val) === W.cmp(b.ans); });
      checked = true;
      const correct = blanks.filter(b => b.ok).length;
      res = { score: correct / blanks.length, correct, total: blanks.length, hints: blanks.filter(b => b.hint).length };
      render();
    }
    function fillChip(id) {
      const c = bank.find(x => x.id === id); if (!c || c.used || checked) return;
      let k = (active >= 0 && active < blanks.length && !blanks[active].val && !blanks[active].hint) ? active : blanks.findIndex(b => !b.val && !b.hint);
      if (k < 0) return;
      blanks[k].val = c.w; blanks[k].chip = c.id; c.used = true;
      active = blanks.findIndex((b, j) => j > k && !b.val && !b.hint); if (active < 0) active = blanks.findIndex(b => !b.val && !b.hint);
      render();
    }
    el.onclick = e => {
      const t = e.target;
      const chip = t.closest('[data-c]'); if (chip) return fillChip(chip.dataset.c);
      const bb = t.closest('.bb');
      if (bb && !checked) {
        const k = +bb.dataset.k, b = blanks[k];
        if (b.val) { const c = bank.find(x => x.id === b.chip); if (c) c.used = false; b.val = ''; b.chip = null; }
        active = k; return render();
      }
      const a = t.closest('[data-a]'); if (!a) return;
      const k = a.dataset.a;
      if (k === 'check') doCheck();
      else if (k === 'mode') { mode = mode === 'type' ? 'choose' : 'type'; setup(); render(); }
      else if (k === 'retry') { attempt++; setup(); render(); }
      else if (k === 'cont') o.onDone && o.onDone(res);
      else if (k === 'hint') {
        let k2 = (mode === 'choose' && active >= 0 && !blanks[active].val && !blanks[active].hint) ? active : blanks.findIndex(b => !b.val && !b.hint);
        if (k2 < 0) k2 = blanks.findIndex(b => !b.hint);
        if (k2 < 0) return;
        const b = blanks[k2];
        if (b.chip) { const c = bank.find(x => x.id === b.chip); if (c) c.used = false; }
        b.val = b.ans; b.hint = true; b.chip = null;
        const c2 = bank.find(x => !x.used && x.w === b.ans.toLowerCase()); if (c2) c2.used = true;
        active = blanks.findIndex(x => !x.val && !x.hint); render();
      }
    };
    el.oninput = e => {
      const t = e.target; if (!t.classList.contains('bi')) return;
      blanks[+t.dataset.k].val = t.value;
      const btn = el.querySelector('[data-a="check"]'); if (btn) btn.disabled = !blanks.some(b => b.val.trim());
    };
    el.onkeydown = e => {
      if (e.key !== 'Enter' || !e.target.classList.contains('bi')) return;
      e.preventDefault();
      const ins = Array.from(el.querySelectorAll('.bi')), i = ins.indexOf(e.target);
      if (i < ins.length - 1) ins[i + 1].focus(); else doCheck();
    };
    el._dbg = { get blanks() { return blanks; }, get bank() { return bank; } };
    setup(); render();
    return { forceCheck: doCheck };
  };

  /* ---------- reconstruction ---------- */
  function makeChunks(text, level) {
    const toks = W.tokenize(text);
    const asWords = () => toks.map((t, i) => W.tokText([Object.assign({}, t, { sp: false })]));
    if (level === 'words') return asWords();
    let groups = [], cur = [];
    toks.forEach(t => { cur.push(t); if (/[,;:.?!\u2014\u2013]["\u201d\u2019)]*$/.test(t.raw) || /[\u2014\u2013]$/.test(t.raw)) { groups.push(cur); cur = []; } });
    if (cur.length) groups.push(cur);
    const merged = [];
    groups.forEach(g => { if (merged.length && merged[merged.length - 1].length < 2) merged[merged.length - 1] = merged[merged.length - 1].concat(g); else merged.push(g); });
    if (merged.length > 1 && merged[merged.length - 1].length < 2) { const l = merged.pop(); merged[merged.length - 1] = merged[merged.length - 1].concat(l); }
    const target = Math.max(4, Math.ceil(toks.length / 9)), out = [];
    merged.forEach(g => {
      if (g.length > target * 1.6) { const parts = Math.ceil(g.length / target), size = Math.ceil(g.length / parts); for (let i = 0; i < g.length; i += size) out.push(g.slice(i, i + size)); }
      else out.push(g);
    });
    if (out.length < 3) return asWords();
    return out.map(g => W.tokText(g.map((t, i) => i ? t : Object.assign({}, t, { sp: false }))));
  }
  Ex.makeChunks = makeChunks;

  Ex.rebuild = function (el, o) {
    let level = o.level || 'phrases', expected, pool, answer, checked, res, attempt = 0;
    const seed = o.seed || Math.floor(Math.random() * 1e9);
    function setup() {
      expected = makeChunks(o.text, level);
      const rng = W.mulberry(seed + attempt * 104729);
      let order = expected.map((s, i) => ({ id: i, s, hint: false })), tries = 0, sh;
      do { sh = W.shuffle(order, rng); tries++; } while (tries < 8 && sh.every((x, i) => x.s === expected[i]) && expected.length > 1);
      pool = sh; answer = []; checked = false; res = null;
    }
    function render() {
      const full = pool.length === 0;
      el.innerHTML = '<div class="ex"><div class="ex-bar"><span class="pill">Reconstruct · ' + (level === 'words' ? 'word by word' : 'phrases') + ' · ' + expected.length + ' pieces</span>' +
        (checked ? '' : '<button class="link" data-a="lvl">' + (level === 'words' ? 'Use phrases' : 'Use single words') + '</button>') + '</div>' +
        (o.ref ? '<div class="rref">' + esc(o.ref) + '</div>' : '') +
        '<div class="buildbox scripture' + (answer.length ? '' : ' empty') + '">' +
        (answer.length ? answer.map((c, i) => '<button class="pc' + (checked ? (c.s === expected[i] && !c.hint ? ' ok' : c.hint ? ' hint' : ' bad') : '') + '" data-ai="' + i + '">' + esc(c.s) + '</button>').join(' ') : '<span class="ph">Tap the pieces below in the right order</span>') + '</div>' +
        (checked ? '' : '<div class="bank pieces">' + pool.map((c, i) => '<button class="chip pc" data-pi="' + i + '">' + esc(c.s) + '</button>').join('') + '</div>') +
        (checked ? ((res.correct < res.total) ? '<div class="answerbox"><div class="lab">Correct order</div><div class="scripture">' + esc(expected.join(' ')) + '</div></div>' : '') + resultPanel(res, o, res.correct + ' of ' + res.total + ' in the right place. ') :
          '<div class="ractions"><button class="btn ghost" data-a="hint">Hint</button><button class="btn ghost" data-a="clear"' + (answer.length ? '' : ' disabled') + '>Clear</button><button class="btn" data-a="check"' + (full ? '' : ' disabled') + '>Check</button></div>') + '</div>';
    }
    function doCheck() {
      const correct = answer.filter((c, i) => !c.hint && c.s === expected[i]).length;
      res = { score: correct / expected.length, correct, total: expected.length, hints: answer.filter(c => c.hint).length };
      checked = true; render();
    }
    el.onclick = e => {
      const t = e.target;
      const pi = t.closest('[data-pi]');
      if (pi && !checked) { const c = pool.splice(+pi.dataset.pi, 1)[0]; answer.push(c); return render(); }
      const ai = t.closest('[data-ai]');
      if (ai && !checked) { const c = answer.splice(+ai.dataset.ai, 1)[0]; c.hint = false; pool.push(c); return render(); }
      const a = t.closest('[data-a]'); if (!a) return;
      const k = a.dataset.a;
      if (k === 'check') doCheck();
      else if (k === 'clear') { answer.forEach(c => { c.hint = false; pool.push(c); }); answer = []; render(); }
      else if (k === 'hint') {
        const need = expected[answer.length]; if (need === undefined) return;
        let j = pool.findIndex(c => c.s === need);
        if (j < 0) { // wrong piece placed earlier: send the last one back
          if (answer.length) { const c = answer.pop(); c.hint = false; pool.push(c); } return render();
        }
        const c = pool.splice(j, 1)[0]; c.hint = true; answer.push(c); render();
      }
      else if (k === 'lvl') { level = level === 'words' ? 'phrases' : 'words'; setup(); render(); }
      else if (k === 'retry') { attempt++; setup(); render(); }
      else if (k === 'cont') o.onDone && o.onDone(res);
    };
    el.oninput = null; el.onkeydown = null;
    el._dbg = { get expected() { return expected; } };
    setup(); render();
  };

  /* ---------- recite from memory ---------- */
  function lcsMatch(orig, user) {
    const n = orig.length, m = user.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
      dp[i][j] = orig[i - 1] === user[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    const hit = new Array(n).fill(false); let i = n, j = m;
    while (i > 0 && j > 0) {
      if (orig[i - 1] === user[j - 1]) { hit[i - 1] = true; i--; j--; }
      else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
    }
    return hit;
  }
  Ex.compareRecall = function (text, typed) {
    const toks = W.tokenize(text).filter(t => t.core);
    const orig = toks.map(t => W.cmp(t.core));
    const user = String(typed).replace(/[\u2014\u2013]/g, ' ').split(/\s+/).map(w => W.cmp(w)).filter(Boolean);
    const hit = lcsMatch(orig, user), got = hit.filter(Boolean).length, extra = Math.max(0, user.length - got);
    const score = orig.length ? clamp((got - 0.5 * extra) / orig.length, 0, 1) : 0;
    return { hit, got, extra, total: orig.length, score };
  };
  Ex.recite = function (el, o) {
    let showLetters = o.letters !== false, checked = false, res = null, typed = o.draft || '';
    const allToks = W.tokenize(o.text);
    function initials() {
      return allToks.map((t, i) => (t.sp && i ? ' ' : '') + esc(t.pre) + (t.core ? '<b>' + esc(t.core[0]) + '</b>' + '·'.repeat(Math.min(t.core.length - 1, 5)) : '') + esc(t.post)).join('');
    }
    function render() {
      let body;
      if (checked) {
        const toks = allToks; let k = 0;
        const html = toks.map((t, i) => {
          const sp = (t.sp && i ? ' ' : '');
          if (!t.core) return sp + esc(t.raw);
          const ok = res.hit[k++];
          return sp + esc(t.pre) + '<span class="' + (ok ? 'wk' : 'wm') + '">' + esc(t.core) + '</span>' + esc(t.post);
        }).join('');
        body = '<div class="answerbox"><div class="lab">Compared with the verse</div><div class="scripture">' + html + '</div></div>' +
          resultPanel(res, o, res.got + ' of ' + res.total + ' words right' + (res.extra ? ', ' + res.extra + ' extra' : '') + '. ');
      } else {
        body = (showLetters ? '<div class="letters scripture">' + initials() + '</div>' : '') +
          '<textarea class="recall" rows="6" placeholder="Type the verse from memory" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false">' + esc(typed) + '</textarea>' +
          '<div class="ractions"><button class="btn ghost" data-a="letters">' + (showLetters ? 'Hide first letters' : 'Show first letters') + '</button><button class="btn" data-a="check">Check</button></div>';
      }
      el.innerHTML = '<div class="ex"><div class="ex-bar"><span class="pill">Recite from memory</span></div>' + (o.ref ? '<div class="rref">' + esc(o.ref) + '</div>' : '') + body + '</div>';
    }
    el.onclick = e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      const k = a.dataset.a, ta = el.querySelector('.recall');
      if (ta) typed = ta.value;
      if (k === 'letters') { showLetters = !showLetters; render(); }
      else if (k === 'check') { if (!typed.trim()) { W.toast('Type what you remember first'); return; } res = Ex.compareRecall(o.text, typed); res.letters = showLetters; checked = true; render(); }
      else if (k === 'retry') { typed = ''; checked = false; render(); }
      else if (k === 'cont') o.onDone && o.onDone(res);
    };
    el.oninput = null; el.onkeydown = null;
    render();
  };

  /* ---------- flashcards ---------- */
  Ex.flash = function (el, o) {
    // o.cards: card objects, o.dir: 'ref'|'text'|'mix', o.srs: apply spaced repetition grading
    const queue = o.cards.map(c => ({ c, dir: o.dir === 'mix' ? (Math.random() < 0.5 ? 'ref' : 'text') : o.dir, again: false }));
    const total = queue.length; let done = 0, flipped = false, tally = [0, 0, 0, 0], msg = '';
    function render() {
      if (!queue.length) {
        el.innerHTML = '<div class="ex"><div class="result ok"><div class="rbig">' + done + '</div><div class="rtxt">cards reviewed. Again ' + tally[0] + ', Hard ' + tally[1] + ', Good ' + tally[2] + ', Easy ' + tally[3] + '.</div><div class="ractions"><button class="btn" data-a="end">Done</button></div></div></div>';
        return;
      }
      const it = queue[0], c = it.c, ref = W.cardRef(c), text = W.cardText(c);
      const front = it.dir === 'ref' ? '<div class="fc-ref">' + esc(ref) + '</div><div class="fc-hint">Recall the verse, then tap to check</div>' :
        '<div class="fc-text scripture">' + esc(text) + '</div><div class="fc-hint">Which reference is this? Tap to check</div>';
      const back = it.dir === 'ref' ? '<div class="fc-ref small">' + esc(ref) + '</div><div class="fc-text scripture">' + esc(text) + '</div>' : '<div class="fc-ref">' + esc(ref) + '</div>';
      el.innerHTML = '<div class="ex"><div class="ex-bar"><span class="pill">Flashcards</span><span class="mute">' + (done + 1 > total ? total : done + 1) + ' of ' + total + (queue.length + done > total ? ' (+' + (queue.length + done - total) + ' repeat)' : '') + '</span></div>' +
        '<div class="fc' + (flipped ? ' flip' : '') + '" data-a="flip"><div class="fc-in">' + (flipped ? back : front) + '</div></div>' +
        (msg ? '<div class="mute center">' + esc(msg) + '</div>' : '') +
        (flipped ? '<div class="grades"><button class="btn g0" data-g="0">Again</button><button class="btn g1" data-g="1">Hard</button><button class="btn g2" data-g="2">Good</button><button class="btn g3" data-g="3">Easy</button></div>' +
          '<div class="row"><button class="btn ghost" data-a="listen">Listen</button></div>' : '<div class="ractions"><button class="btn" data-a="flip">Show answer</button></div>') + '</div>';
    }
    el.onclick = e => {
      const g = e.target.closest('[data-g]');
      if (g && flipped) {
        const q = +g.dataset.g, it = queue.shift(); tally[q]++; msg = '';
        if (o.srs && W.getCard(it.c.id) && it.c.learnedOn !== null && !it.again) { const iv = W.gradeCard(it.c, q); W.touch('review'); W.addXP(q >= 2 ? 10 : 4); msg = 'Next review ' + W.ivLabel(iv); }
        else if (it.again === false) { W.addXP(2); }
        if (q === 0) { it.again = true; queue.push(it); } else done++;
        flipped = false; render(); return;
      }
      const a = e.target.closest('[data-a]'); if (!a) return;
      const k = a.dataset.a;
      if (k === 'flip') { flipped = !flipped; render(); }
      else if (k === 'listen') { const it = queue[0]; it && W.speak(W.cardRef(it.c) + '. ' + W.cardText(it.c)); }
      else if (k === 'end') { W.touch('practice'); o.onDone && o.onDone({ done, tally }); }
    };
    el.oninput = null; el.onkeydown = null;
    render();
  };

  /* ---------- challenge pool and questions ---------- */
  W.challengePool = function () {
    const all = [], seen = new Set();
    const add = it => { if (!seen.has(it.id)) { seen.add(it.id); all.push(it); } };
    W.learnedCards().forEach(c => add({ id: c.id, ref: W.cardRef(c), text: W.cardText(c), parsed: c.custom ? null : { b: c.b, c: c.c, v1: c.v1, v2: c.v2 } }));
    const mine = all.length;
    Object.values(W.LIB.byId).forEach(r => add({ id: r.id, ref: r.ref, text: W.refText(r), parsed: { b: r.b, c: r.c, v1: r.v1, v2: r.v2 } }));
    return { all, mine: all.slice(0, mine) };
  };

  function startOf(it, frac) {
    const toks = W.tokenize(it.text), n = toks.length;
    if (n < 8) return null;
    let s = Math.round(n * frac);
    for (let d = 0; d <= Math.round(n * 0.15); d++) for (const j of [s + d, s - d]) { if (j >= Math.ceil(n * 0.35) && j <= Math.floor(n * 0.7) && /[,;:.?!\u2014\u2013]["\u201d\u2019)]*$/.test(toks[j - 1].raw)) { s = j; d = 999; break; } }
    return { toks, s, head: W.tokText(toks.slice(0, s)), tail: W.tokText(toks.slice(s).map((t, i) => i ? t : Object.assign({}, t, { sp: false }))), tailLen: n - s };
  }
  function shortText(t, n) { const w = t.split(/\s+/); return w.length > n ? w.slice(0, n).join(' ') + '…' : t; }
  const QK = {
    gap(it, pool, rng) {
      const toks = W.tokenize(it.text);
      const cand = toks.map((t, i) => i).filter(i => toks[i].core.length >= 4 && !W.isStop(toks[i].core) && /^[A-Za-z']+$/.test(toks[i].core));
      if (!cand.length) return null;
      const i = cand[Math.floor(rng() * cand.length)], ans = toks[i].core;
      const textWords = new Set(toks.map(t => W.cmp(t.core)));
      const dec = W.shuffle(W.wordPool().filter(w => Math.abs(w.length - ans.length) <= 2 && !textWords.has(W.cmp(w))), rng).slice(0, 3);
      if (dec.length < 3) return null;
      const shown = toks.map((t, j) => (t.sp && j ? ' ' : '') + (j === i ? esc(t.pre) + '<span class="gap">_____</span>' + esc(t.post) : esc(t.raw))).join('');
      const opts = W.shuffle([{ t: ans.toLowerCase(), ok: true }].concat(dec.map(w => ({ t: w, ok: false }))), rng);
      return { kind: 'Fill the gap', prompt: '<div class="qtext scripture">' + shown + '</div>', options: opts, explain: it.ref + ': ' + it.text };
    },
    ref(it, pool, rng) {
      const others = W.shuffle(pool.filter(x => x.id !== it.id && x.ref !== it.ref), rng).slice(0, 3);
      if (others.length < 3) return null;
      const opts = W.shuffle([{ t: it.ref, ok: true }].concat(others.map(x => ({ t: x.ref, ok: false }))), rng);
      return { kind: 'Name the reference', prompt: '<div class="qtext scripture">' + esc(shortText(it.text, 40)) + '</div>', options: opts, explain: it.ref + ': ' + it.text };
    },
    ending(it, pool, rng) {
      const a = startOf(it, 0.5); if (!a || a.tailLen < 3) return null;
      const dec = [];
      for (const x of W.shuffle(pool.filter(p => p.id !== it.id), rng)) {
        const b = startOf(x, 0.5); if (!b || b.tailLen < 3) continue;
        if (b.tailLen < a.tailLen * 0.6 || b.tailLen > a.tailLen * 1.7) continue;
        dec.push(b.tail); if (dec.length === 3) break;
      }
      if (dec.length < 3) return null;
      const opts = W.shuffle([{ t: a.tail, ok: true }].concat(dec.map(t => ({ t, ok: false }))), rng);
      return { kind: 'Finish the verse', prompt: '<div class="qtext scripture">' + esc(a.head) + ' <span class="gap">…</span></div><div class="qref">' + esc(it.ref) + '</div>', options: opts, explain: it.ref + ': ' + it.text };
    },
    text(it, pool, rng) {
      const others = W.shuffle(pool.filter(x => x.id !== it.id), rng).slice(0, 3);
      if (others.length < 3) return null;
      const s = shortText(it.text, 14);
      const opts = W.shuffle([{ t: s, ok: true }].concat(others.map(x => ({ t: shortText(x.text, 14), ok: false }))), rng);
      if (new Set(opts.map(o => o.t)).size < 4) return null;
      return { kind: 'Which verse?', prompt: '<div class="qtext big">' + esc(it.ref) + '</div>', options: opts, explain: it.ref + ': ' + it.text };
    },
    type(it) {
      if (!it.parsed) return null;
      return { kind: 'Type the reference', type: true, prompt: '<div class="qtext scripture">' + esc(shortText(it.text, 45)) + '</div>', answer: it.parsed, answerLabel: it.ref, explain: it.ref + ': ' + it.text };
    }
  };
  Ex.makeQuestion = function (kinds, items, pool, rng) {
    for (let t = 0; t < 14; t++) {
      const k = kinds[Math.floor(rng() * kinds.length)], it = items[Math.floor(rng() * items.length)];
      const q = QK[k](it, pool, rng); if (q) { q.id = it.id; return q; }
    }
    for (const it of items) for (const k of ['gap', 'ref', 'text']) { const q = QK[k](it, pool, rng); if (q) { q.id = it.id; return q; } }
    return null;
  };

  /* ---------- quiz runner ---------- */
  // o: { next(i) -> question|null, total, seconds, lives, penalty, onFinish(res), summaryExtra(res) }
  Ex.quiz = function (el, o, onCleanup) {
    let i = 0, correct = 0, lives = o.lives || 0, left = o.seconds || 0, answered = false, q = null, over = false, timer = null, streak = 0, bestStreak = 0, wrong = 0;
    const t0 = Date.now();
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    onCleanup && onCleanup(stop);
    function status() {
      return '<div class="qbar">' + (o.seconds ? '<span class="qtime' + (left <= 10 ? ' low' : '') + '">' + Math.max(0, Math.ceil(left)) + 's</span>' : '') +
        (o.total ? '<span>Question ' + Math.min(i + 1, o.total) + ' of ' + o.total + '</span>' : '<span>Question ' + (i + 1) + '</span>') +
        (o.lives ? '<span class="hearts">' + '♥'.repeat(Math.max(0, lives)) + '<i>' + '♥'.repeat(Math.max(0, o.lives - lives)) + '</i></span>' : '') +
        '<span class="qscore">Score ' + correct + '</span></div>';
    }
    function finish() {
      if (over) return; over = true; stop();
      const res = { score: o.total ? correct / o.total : 0, correct, total: o.total || (i), answered: i, ms: Date.now() - t0, bestStreak };
      el.innerHTML = '<div class="ex"><div class="result ' + (o.total && correct / o.total >= 0.7 ? 'ok' : 'mid') + '"><div class="rbig">' + correct + (o.total ? '/' + o.total : '') + '</div><div class="rtxt">' + (o.summaryExtra ? o.summaryExtra(res) : '') + '</div>' +
        '<div class="ractions"><button class="btn ghost" data-a="again">Play again</button><button class="btn" data-a="end">Done</button></div></div></div>';
      o.onFinish && o.onFinish(res);
    }
    function ask() {
      if (o.total && i >= o.total) return finish();
      q = o.next(i);
      if (!q) return finish();
      answered = false;
      let h = '<div class="ex">' + status() + '<div class="qkind">' + esc(q.kind) + '</div>' + q.prompt;
      if (q.type) h += '<div class="qtype"><input class="qin" placeholder="e.g. John 3:16" autocapitalize="words" autocomplete="off" autocorrect="off" spellcheck="false"><button class="btn" data-a="qcheck">Check</button></div>';
      else h += '<div class="qopts">' + q.options.map((op, k) => '<button class="qo" data-o="' + k + '">' + esc(op.t) + '</button>').join('') + '</div>';
      h += '<div class="qfb"></div></div>';
      el.innerHTML = h;
      const inp = el.querySelector('.qin'); if (inp) { inp.onkeydown = e => { if (e.key === 'Enter') settle(null); }; }
    }
    function settle(k) {
      if (answered || over) return; answered = true;
      let ok;
      if (q.type) {
        const inp = el.querySelector('.qin'), p = W.parseRef(inp.value, 12);
        ok = !p.error && p.b === q.answer.b && p.c === q.answer.c && p.v1 === q.answer.v1 && p.v2 === q.answer.v2;
        inp.disabled = true; inp.classList.add(ok ? 'okc' : 'badc');
      } else {
        ok = q.options[k].ok;
        $$('.qo', el).forEach((b, j) => { b.disabled = true; if (q.options[j].ok) b.classList.add('okc'); else if (j === k) b.classList.add('badc'); });
      }
      if (ok) { correct++; streak++; bestStreak = Math.max(bestStreak, streak); } else { streak = 0; wrong++; if (o.lives) lives--; if (o.penalty) left -= o.penalty; }
      i++;
      const fb = el.querySelector('.qfb');
      if (ok) {
        fb.innerHTML = '<div class="fb ok">Correct</div>';
        setTimeout(() => { if (!over) { if (o.lives && lives <= 0) finish(); else ask(); } }, o.fast ? 450 : 900);
      } else {
        fb.innerHTML = '<div class="fb bad">Not quite</div><div class="explain scripture">' + esc(q.explain) + '</div><div class="ractions"><button class="btn" data-a="nextq">Next</button></div>';
      }
      const sc = el.querySelector('.qscore'); if (sc) sc.textContent = 'Score ' + correct;
    }
    el.onclick = e => {
      const op = e.target.closest('[data-o]'); if (op) return settle(+op.dataset.o);
      const a = e.target.closest('[data-a]'); if (!a) return;
      const k = a.dataset.a;
      if (k === 'qcheck') settle(null);
      else if (k === 'nextq') { if (o.lives && lives <= 0) finish(); else ask(); }
      else if (k === 'again') o.onAgain && o.onAgain();
      else if (k === 'end') o.onEnd && o.onEnd();
    };
    el.oninput = null; el.onkeydown = null;
    if (o.seconds) timer = setInterval(() => {
      left -= 0.25;
      const t = el.querySelector('.qtime'); if (t) { t.textContent = Math.max(0, Math.ceil(left)) + 's'; t.classList.toggle('low', left <= 10); }
      if (left <= 0) finish();
    }, 250);
    ask();
  };
})(window);
