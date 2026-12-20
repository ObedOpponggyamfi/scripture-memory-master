'use strict';
/* Scripture Memory Master: screens, flows, settings */
(function (W) {
  const Ex = W.Ex;
  let tab = 'today', vSub = 'mine', vFilter = 'all', pracSrc = null, pracLevel = 'easy', ov = null, sheetOpen = false, confirmOpen = null;

  /* ---------- small helpers ---------- */
  W.toast = function (msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(W.__tt); W.__tt = setTimeout(() => t.classList.remove('show'), 2400);
  };
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  W.LIB.tmp = {};
  const lookup = id => W.LIB.byId[id] || W.LIB.tmp[id];
  function info(id) {
    const c = W.S.cards[id];
    if (c) return { id, card: c, ref: W.cardRef(c), text: W.cardText(c), p: c.custom ? null : c };
    const x = lookup(id); if (x) return { id, card: null, ref: x.ref, text: W.refText(x), p: x };
    return null;
  }
  function pseudo(id) { const c = W.S.cards[id]; if (c) return c; const x = lookup(id); return { id, b: x.b, c: x.c, v1: x.v1, v2: x.v2, custom: null, learnedOn: null, reps: 0, interval: 0, due: null }; }
  const STATUS = { new: 'New', learning: 'Learning', due: 'Due', mastered: 'Mastered' };
  const chip = s => '<span class="st st-' + s + '">' + STATUS[s] + '</span>';
  const snippet = (t, n) => { const w = t.split(/\s+/); return w.length > n ? w.slice(0, n).join(' ') + '…' : t; };
  const ICON = {
    today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    practice: '<path d="M12 2l10 5-10 5L2 7z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
    challenge: '<circle cx="12" cy="8" r="6"/><path d="M15.5 13.9L17 23l-5-3-5 3 1.5-9.1"/>',
    verses: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    schedule: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'
  };
  const TABS = [['today', 'Today'], ['practice', 'Practise'], ['challenge', 'Challenge'], ['verses', 'Verses'], ['schedule', 'Schedule']];

  /* ---------- overlay (full screen sessions) ---------- */
  function openOverlay(title, onClose) {
    const el = $('#ov'); el.className = 'ov show';
    el.innerHTML = '<div class="ov-head"><button class="x" data-act="ovclose" aria-label="Close">&#10005;</button><div class="ov-title">' + esc(title) + '</div><div class="ov-prog"></div></div><div class="ov-bar"><i></i></div><div class="ov-body"></div>';
    ov = {
      el, body: $('.ov-body', el), cleanups: [], onClose,
      setProg(i, n, label) { $('.ov-prog', el).textContent = label || (i + 1 > n ? n : i + 1) + ' / ' + n; $('.ov-bar i', el).style.width = Math.round(100 * i / Math.max(1, n)) + '%'; },
      setTitle(t) { $('.ov-title', el).textContent = t; }
    };
    return ov;
  }
  function closeOverlay() {
    if (!ov) return;
    const o = ov; ov = null;
    o.cleanups.forEach(f => { try { f(); } catch (e) { } });
    o.el.className = 'ov'; o.el.innerHTML = ''; W.stopSpeak();
    if (o.onClose) o.onClose();
    render();
  }

  /* ---------- sheets and confirm ---------- */
  function openSheet(html) {
    const s = $('#sheet'); s.innerHTML = '<div class="sh-back" data-act="shclose"></div><div class="sh-panel"><div class="sh-grip"></div><div class="sh-body">' + html + '</div></div>';
    s.className = 'sheet show'; sheetOpen = true; $('.sh-body', s).scrollTop = 0;
  }
  function closeSheet() { const s = $('#sheet'); s.className = 'sheet'; s.innerHTML = ''; sheetOpen = false; }
  function confirmBox(msg, yesLabel, onYes) {
    const c = $('#confirm'); confirmOpen = onYes;
    c.innerHTML = '<div class="cf-back" data-act="cfno"></div><div class="cf-box"><p>' + esc(msg) + '</p><div class="ractions"><button class="btn ghost" data-act="cfno">Cancel</button><button class="btn danger" data-act="cfyes">' + esc(yesLabel) + '</button></div></div>';
    c.className = 'confirm show';
  }
  function closeConfirm() { const c = $('#confirm'); c.className = 'confirm'; c.innerHTML = ''; confirmOpen = null; }

  W.onAndroidBack = function () {
    if (confirmOpen) { closeConfirm(); return true; }
    if (sheetOpen) { closeSheet(); return true; }
    if (ov) { closeOverlay(); return true; }
    if (tab !== 'today') { setTab('today'); return true; }
    return false;
  };

  /* ---------- shell ---------- */
  function applyTheme() {
    const s = W.S.settings, d = document.documentElement;
    d.dataset.theme = s.theme; d.style.fontSize = (s.size === 0 ? 15 : s.size === 2 ? 18.5 : 16.5) + 'px';
    const dark = s.theme === 'dark' || (s.theme === 'auto' && W.matchMedia && W.matchMedia('(prefers-color-scheme: dark)').matches);
    W.andr('setBars', dark ? '#141b27' : '#1b3556', dark ? '#181e28' : '#fffdf8', !dark);
  }
  function setTab(t) { tab = t; render(); $('#view').scrollTop = 0; }
  function render() {
    if (!W.S) return;
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const fn = { today: vToday, practice: vPractice, challenge: vChallenge, verses: vVerses, schedule: vSchedule }[tab];
    const sc = $('#view').scrollTop;
    $('#view').innerHTML = fn();
    $('#view').scrollTop = sc;
    $('#title').textContent = { today: 'Scripture Memory Master', practice: 'Practise', challenge: 'Challenges', verses: 'Verses', schedule: 'Revision schedule' }[tab];
  }
  W.renderAll = render;

  /* ---------- TODAY ---------- */
  function vToday() {
    const st = W.S.stats, lvl = W.level(st.xp), lo = W.levelFloor(lvl), hi = W.levelFloor(lvl + 1), t = W.today();
    const hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    const due = W.dueCards(), ids = W.todaysVerses();
    let h = '<div class="hello"><div><div class="hi">' + greet + '</div><div class="mute">' + new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + '</div></div>' +
      '<button class="gear" data-act="settings" aria-label="Settings"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button></div>';
    h += '<div class="stats3"><div class="stat"><b>' + W.streakNow() + '</b><span>day streak</span></div><div class="stat"><b>' + W.learnedCards().length + '</b><span>verses learned</span></div><div class="stat"><b>' + lvl + '</b><span>' + W.rankName(lvl) + '</span></div></div>';
    h += '<div class="xpbar"><i style="width:' + pct(st.xp - lo, hi - lo) + '%"></i></div><div class="xplab mute">' + st.xp + ' XP · ' + (hi - st.xp) + ' to level ' + (lvl + 1) + '</div>';

    h += '<h3 class="sec">Today\'s memory verse' + (ids.length > 1 ? 's' : '') + '</h3>';
    if (!ids.length) h += '<div class="card"><p>You have learned every verse in the library. Add more from the Verses tab, or keep revising.</p></div>';
    ids.forEach(id => {
      const v = info(id); if (!v) return;
      const learnedToday = v.card && v.card.learnedOn === t, learned = v.card && v.card.learnedOn !== null;
      h += '<div class="card verse"><div class="vtop"><span class="rref">' + esc(v.ref) + '</span>' + (learned ? chip(W.statusOf(v.card)) : '<span class="st st-new">New</span>') + '</div>' +
        '<div class="scripture vtext">' + esc(v.text) + '</div><div class="vact">' +
        '<button class="btn ghost" data-act="listen" data-id="' + esc(id) + '">Listen</button>' +
        (learned ? '<button class="btn ghost" data-act="verse" data-id="' + esc(id) + '">Practise</button>' : '<button class="btn" data-act="learn" data-id="' + esc(id) + '">Start learning</button>') + '</div>' +
        (learnedToday ? '<div class="done-note">Learned today. First review is ' + W.ivLabel(v.card.interval) + '.</div>' : '') + '</div>';
    });
    const plan = W.LIB.plans.find(p => p.id === W.S.plan.id), pp = W.planProgress(W.S.plan.id);
    if (plan) h += '<div class="mute small center">Plan: ' + esc(plan.name) + ' · ' + pp.done + ' of ' + pp.n + ' learned</div>';

    h += '<h3 class="sec">Revision</h3>';
    if (due.length) h += '<div class="card row-card"><div><b>' + due.length + ' verse' + (due.length > 1 ? 's' : '') + ' due</b><div class="mute small">' + (due.some(c => c.due < t) ? 'Some are overdue. Do them while they are fresh.' : 'Review these today to lock them in.') + '</div></div><button class="btn" data-act="review">Start review</button></div>';
    else {
      const next = W.learnedCards().filter(c => c.due !== null).sort((a, b) => a.due - b.due)[0];
      h += '<div class="card"><b>Nothing due right now.</b><div class="mute small">' + (next ? 'Next review: ' + W.dayLabel(next.due).toLowerCase() + ' (' + W.learnedCards().filter(c => c.due === next.due).length + ' verse' + (W.learnedCards().filter(c => c.due === next.due).length > 1 ? 's' : '') + ').' : 'Learn your first verse above and it will appear here.') + '</div></div>';
    }

    h += '<h3 class="sec">Quick practice</h3><div class="tiles">' +
      [['missing', 'Missing words', 'Fill the gaps'], ['rebuild', 'Reconstruct', 'Put it in order'], ['flash', 'Flashcards', 'Flip and grade'], ['recite', 'Recite', 'Type from memory']].map(x => '<button class="tile" data-act="quick" data-k="' + x[0] + '"><b>' + x[1] + '</b><span>' + x[2] + '</span></button>').join('') + '</div>';

    const dc = st.daily.day === t;
    h += '<button class="card row-card link-card" data-act="chal" data-k="daily"><div><b>Daily Challenge</b><div class="mute small">' + (dc ? 'Done today: ' + st.daily.score + ' of 10. Play again for practice.' : '10 questions from your verses. Worth bonus XP.') + '</div></div><span class="go">&rsaquo;</span></button>';

    // last 7 days
    let dots = '';
    for (let i = 6; i >= 0; i--) { const n = t - i, d = st.days[W.dayStr(n)], a = d && (d.r + d.l + (d.p || 0)) > 0; dots += '<div class="wd' + (a ? ' on' : '') + (i === 0 ? ' now' : '') + '"><i></i><span>' + new Date(n * 86400000).toLocaleDateString('en-GB', { weekday: 'narrow', timeZone: 'UTC' }) + '</span></div>'; }
    h += '<h3 class="sec">This week</h3><div class="week">' + dots + '</div>';
    return h;
  }

  /* ---------- PRACTISE ---------- */
  function practiceSet() {
    const src = pracSrc || (W.allCards().length ? 'mine' : 'sample');
    let list = [];
    if (src === 'due') list = W.dueCards();
    else if (src === 'mine') list = W.allCards();
    else if (src === 'sample') { const p = W.LIB.plans.find(x => x.id === W.S.plan.id) || W.LIB.plans[0]; list = p.items.map(pseudo); }
    return { src, list };
  }
  function vPractice() {
    const { src, list } = practiceSet(), due = W.dueCards().length, mine = W.allCards().length;
    const seg = (k, label, n) => '<button class="seg' + (src === k ? ' on' : '') + '" data-act="psrc" data-k="' + k + '">' + label + (n !== undefined ? ' (' + n + ')' : '') + '</button>';
    let h = '<h3 class="sec first">Practise with</h3><div class="segs">' + seg('due', 'Due', due) + seg('mine', 'My verses', mine) + seg('sample', 'Sample') + '</div>' +
      '<div class="mute small pad">' + (src === 'sample' ? 'Verses from your active plan, so you can try every exercise before you have learned anything.' : src === 'due' ? 'Practising due verses does not change their schedule. Use Start review on Today for that.' : 'Up to 8 random verses from your list per session.') + '</div>';
    h += '<h3 class="sec">Difficulty (missing words)</h3><div class="segs">' + Object.keys(Ex.LEVELS).map(k => '<button class="seg' + (pracLevel === k ? ' on' : '') + '" data-act="plevel" data-k="' + k + '">' + Ex.LEVELS[k].n + '<small>' + Math.round(Ex.LEVELS[k].p * 100) + '%</small></button>').join('') + '</div>';
    h += '<h3 class="sec">Exercises</h3><div class="list">' +
      [['missing', 'Missing words', 'Blank out words and fill them in by choosing or typing.'], ['rebuild', 'Verse reconstruction', 'Rebuild the verse from scrambled phrases or single words.'], ['flash', 'Flashcards', 'Reference to verse, verse to reference, or mixed.'], ['recite', 'Recite from memory', 'Type the whole verse. First letters available as help.']]
        .map(x => '<button class="item" data-act="pstart" data-k="' + x[0] + '"><div><b>' + x[1] + '</b><div class="mute small">' + x[2] + '</div></div><span class="go">&rsaquo;</span></button>').join('') + '</div>';
    if (!list.length) h += '<div class="card"><p>' + (src === 'due' ? 'Nothing is due right now.' : 'You have no verses yet. Add some in Verses or switch to Sample.') + '</p></div>';
    return h;
  }

  /* ---------- CHALLENGE ---------- */
  function vChallenge() {
    const hs = W.S.stats.hs, t = W.today(), d = W.S.stats.daily;
    const row = (k, name, desc, best) => '<button class="item" data-act="chal" data-k="' + k + '"><div><b>' + name + '</b><div class="mute small">' + desc + '</div></div><span class="best">' + best + '</span></button>';
    const learned = W.learnedCards().length;
    return (learned < 4 ? '<div class="card note"><b>Using sample verses for now.</b><div class="mute small">Challenges draw on the verses you have learned. Until you have four, questions come from the starter library.</div></div>' : '') +
      '<h3 class="sec' + (learned < 4 ? '' : ' first') + '">Play</h3><div class="list">' +
      row('daily', 'Daily Challenge', '10 mixed questions. The same set all day, new tomorrow.', d.day === t ? 'Today ' + d.score + '/10' : (d.best ? 'Best ' + d.best : '')) +
      row('speed', 'Speed Round', '60 seconds. A wrong answer costs 3 seconds.', hs.speed ? 'Best ' + hs.speed : '') +
      row('survive', 'Survival', 'Three lives. How far can you go?', hs.survive ? 'Best ' + hs.survive : '') +
      row('refs', 'Where is it?', 'See the verse, type the reference (for example Rom 8:28).', hs.refs ? 'Best ' + hs.refs + '/8' : '') +
      row('perfect', 'Word Perfect', 'Recite one verse with no help. Aim for 95% or more.', W.S.stats.perfect ? 'Done' : '') + '</div>' +
      '<h3 class="sec">Achievements</h3><div class="ach">' + W.ACH.map(a => { const on = W.S.ach[a.id] !== undefined; return '<div class="ac' + (on ? ' on' : '') + '"><b>' + esc(a.n) + '</b><span>' + esc(a.d) + '</span></div>'; }).join('') + '</div>';
  }

  /* ---------- VERSES ---------- */
  function vVerses() {
    const seg = (k, l) => '<button class="seg' + (vSub === k ? ' on' : '') + '" data-act="vsub" data-k="' + k + '">' + l + '</button>';
    let h = '<div class="segs top">' + seg('mine', 'My verses') + seg('plans', 'Plans') + seg('add', 'Add and search') + '</div>';
    if (vSub === 'mine') {
      const all = W.allCards();
      const f = k => '<button class="fchip' + (vFilter === k ? ' on' : '') + '" data-act="vfilter" data-k="' + k + '">' + ({ all: 'All', new: 'New', learning: 'Learning', due: 'Due', mastered: 'Mastered' })[k] + '</button>';
      h += '<div class="fchips">' + ['all', 'due', 'learning', 'new', 'mastered'].map(f).join('') + '</div>';
      const list = all.filter(c => vFilter === 'all' || W.statusOf(c) === vFilter).sort((a, b) => (a.b - b.b) || (a.c - b.c) || (a.v1 - b.v1));
      if (!all.length) h += '<div class="card"><p>No verses yet. Open Plans to add a set, or use Add and search for any verse in the Bible.</p></div>';
      else if (!list.length) h += '<div class="card"><p>No verses match this filter.</p></div>';
      else h += '<div class="list">' + list.map(c => rowHTML(c.id, W.cardRef(c), W.cardText(c), W.statusOf(c), c)).join('') + '</div>';
    } else if (vSub === 'plans') {
      h += '<div class="list">' + W.LIB.plans.map(p => {
        const pr = W.planProgress(p.id), act = W.S.plan.id === p.id;
        return '<button class="item plan" data-act="plan" data-id="' + p.id + '"><div><b>' + esc(p.name) + (act ? ' <span class="st st-learning">Active</span>' : '') + '</b><div class="mute small">' + esc(p.desc) + '</div><div class="pbar"><i style="width:' + pct(pr.done, pr.n) + '%"></i></div><div class="mute small">' + pr.done + ' of ' + pr.n + ' learned</div></div><span class="go">&rsaquo;</span></button>';
      }).join('') + '</div>';
    } else {
      h += '<div class="card"><label class="lab">Add by reference</label><div class="inrow"><input id="refin" placeholder="e.g. Psalm 119:105 or 1 Cor 13:4-7" autocapitalize="words" autocomplete="off" autocorrect="off" spellcheck="false"><button class="btn" data-act="refgo">Preview</button></div><div id="refout"></div></div>' +
        '<div class="card"><label class="lab">Search the Bible (' + esc(W.S.settings.tr) + ')</label><div class="inrow"><input id="srchin" placeholder="word or phrase, e.g. lamp unto my feet" autocomplete="off" spellcheck="false"><button class="btn" data-act="srchgo">Search</button></div><div id="srchout"></div></div>' +
        '<div class="card"><label class="lab">Add your own text</label><input id="cref" placeholder="Reference or label" autocomplete="off"><textarea id="ctext" rows="4" placeholder="Paste the verse text, for example from another translation"></textarea><button class="btn" data-act="custom">Add to my verses</button></div>';
    }
    return h;
  }
  function rowHTML(id, ref, text, status, card) {
    let meta = '';
    if (card && card.learnedOn !== null) meta = ' · next ' + (card.due <= W.today() ? 'now' : W.dayLabel(card.due).toLowerCase());
    return '<button class="item vrow" data-act="verse" data-id="' + esc(id) + '"><div><b>' + esc(ref) + '</b> ' + chip(status) + '<div class="mute small">' + esc(snippet(text, 12)) + meta + '</div></div><span class="go">&rsaquo;</span></button>';
  }

  /* ---------- SCHEDULE ---------- */
  function vSchedule() {
    const t = W.today(), learned = W.learnedCards(), due = W.dueCards(), st = W.S.stats;
    const by = {}; learned.forEach(c => { if (c.due === null) return; const d = Math.max(c.due, t); (by[d] = by[d] || []).push(c); });
    let h = '<div class="stats3"><div class="stat"><b>' + due.length + '</b><span>due now</span></div><div class="stat"><b>' + learned.filter(c => c.due !== null && c.due > t && c.due <= t + 7).length + '</b><span>next 7 days</span></div><div class="stat"><b>' + learned.filter(W.isMastered).length + '</b><span>mastered</span></div></div>';
    if (due.length) h += '<button class="btn wide" data-act="review">Review ' + due.length + ' now</button>';
    // forecast
    let max = 1; const cols = [];
    for (let i = 0; i < 14; i++) { const n = (by[t + i] || []).length; cols.push(n); if (n > max) max = n; }
    h += '<h3 class="sec">Next 14 days</h3><div class="forecast">' + cols.map((n, i) => '<div class="fc-col"><span class="fn">' + (n || '') + '</span><i style="height:' + (n ? Math.max(6, Math.round(56 * n / max)) : 2) + 'px"' + (n ? '' : ' class="z"') + '></i><span class="fd">' + (i === 0 ? 'Now' : new Date((t + i) * 86400000).toLocaleDateString('en-GB', { weekday: 'narrow', timeZone: 'UTC' })) + '</span></div>').join('') + '</div>';
    const days = Object.keys(by).map(Number).sort((a, b) => a - b).slice(0, 12);
    if (!learned.length) h += '<div class="card"><p>Your schedule appears here once you learn a verse. Each verse comes back after 1 day, then 3, 7 and onward, spreading further apart every time you recall it well.</p></div>';
    days.forEach(d => {
      h += '<div class="dayhead"><b>' + W.dayLabel(d) + (d === t && by[d].some(c => c.due < t) ? ' (includes overdue)' : '') + '</b><span class="mute">' + by[d].length + '</span></div><div class="list">' + by[d].map(c => rowHTML(c.id, W.cardRef(c), W.cardText(c), W.statusOf(c), c)).join('') + '</div>';
    });
    h += '<h3 class="sec">How the schedule works</h3><div class="card small">New verses return after 1 day, then 3, then 7, then the gap multiplies by about 2.3 each time you recall the verse well. If you forget, the verse returns tomorrow. Verses with a gap of 60 days or more count as mastered.</div>';
    // heatmap
    const start = t - 83, off = new Date(start * 86400000).getUTCDay();
    let cells = ''; for (let i = 0; i < off; i++) cells += '<i class="hm pad"></i>';
    for (let n = start; n <= t; n++) { const d = st.days[W.dayStr(n)], a = d ? d.r + d.l + (d.p || 0) : 0; cells += '<i class="hm l' + (a === 0 ? 0 : a < 3 ? 1 : a < 6 ? 2 : 3) + '" title="' + W.dayStr(n) + '"></i>'; }
    h += '<h3 class="sec">Activity, last 12 weeks</h3><div class="heat">' + cells + '</div><div class="mute small center">Streak ' + W.streakNow() + ' days · best ' + st.best + ' · ' + st.reviews + ' reviews · ' + st.xp + ' XP</div>';
    return h;
  }

  /* ---------- verse sheet ---------- */
  function openVerse(id) {
    const v = info(id); if (!v) return;
    const c = v.card, status = c ? W.statusOf(c) : null;
    let meta = '';
    if (c && c.learnedOn !== null) meta = '<div class="meta"><span>Learned ' + W.dayLabel(c.learnedOn).toLowerCase() + '</span><span>Next review ' + (c.due <= W.today() ? 'now' : W.dayLabel(c.due).toLowerCase()) + '</span><span>Gap ' + c.interval + ' d</span><span>Lapses ' + c.lapses + '</span></div>';
    openSheet('<div class="vtop"><span class="rref big">' + esc(v.ref) + '</span>' + (status ? chip(status) : '') + '</div><div class="mute small">' + esc(W.S.settings.tr) + ' · ' + W.TRANSLATIONS[W.S.settings.tr].name + '</div><div class="scripture vtext">' + esc(v.text) + '</div>' + meta +
      '<div class="vact"><button class="btn ghost" data-act="listen" data-id="' + esc(id) + '">Listen</button>' +
      (c && c.learnedOn !== null ? '' : '<button class="btn" data-act="learn" data-id="' + esc(id) + '">Learn this verse</button>') + '</div>' +
      '<div class="lab">Practise this verse</div><div class="tiles four">' + [['missing', 'Missing words'], ['rebuild', 'Reconstruct'], ['recite', 'Recite'], ['flash', 'Flashcard']].map(x => '<button class="tile sm" data-act="vpractice" data-k="' + x[0] + '" data-id="' + esc(id) + '"><b>' + x[1] + '</b></button>').join('') + '</div>' +
      '<div class="vact">' + (c ? '<button class="btn ghost danger-t" data-act="remove" data-id="' + esc(id) + '">Remove from my verses</button>' : '<button class="btn ghost" data-act="addcard" data-id="' + esc(id) + '">Add to my verses</button>') + '<button class="btn ghost" data-act="shclose">Close</button></div>');
  }
  function openPlan(pid) {
    const p = W.LIB.plans.find(x => x.id === pid), pr = W.planProgress(pid);
    openSheet('<div class="vtop"><span class="rref big">' + esc(p.name) + '</span></div><div class="mute small">' + esc(p.desc) + '</div><div class="pbar"><i style="width:' + pct(pr.done, pr.n) + '%"></i></div><div class="mute small">' + pr.done + ' of ' + pr.n + ' learned</div>' +
      '<div class="vact">' + (W.S.plan.id === pid ? '<span class="st st-learning">Active plan</span>' : '<button class="btn" data-act="setplan" data-id="' + pid + '">Use for daily verses</button>') + '<button class="btn ghost" data-act="addplan" data-id="' + pid + '">Add all to my verses</button><button class="btn ghost" data-act="shclose">Close</button></div>' +
      '<div class="list tight">' + p.items.map(id => { const v = info(id), c = v.card; return rowHTML(id, v.ref, v.text, c ? W.statusOf(c) : 'new', c); }).join('') + '</div>');
  }

  /* ---------- flows ---------- */
  function startLearn(id) {
    const x = info(id); if (!x) return;
    closeSheet();
    const card = x.card || W.ensureCard(x.p);
    const steps = [
      { t: 'read' }, { t: 'missing', level: 'easy', mode: 'choose', label: 'Missing words' }, { t: 'rebuild', level: 'phrases', label: 'Reconstruct' },
      { t: 'missing', level: 'hard', mode: 'type', label: 'Missing words' }, { t: 'recite', letters: true, label: 'Recite' }
    ];
    const scores = [];
    openOverlay('Learn: ' + W.cardRef(card));
    const text = W.cardText(card), ref = W.cardRef(card);
    function show(i) {
      if (!ov) return;
      if (i >= steps.length) return finish();
      ov.setProg(i, steps.length, 'Step ' + (i + 1) + ' of ' + steps.length);
      const s = steps[i], o = { text, ref, level: s.level, mode: s.mode, letters: s.letters, contLabel: i === steps.length - 1 ? 'Finish' : 'Next step', onDone: res => { if (s.t !== 'read') scores.push(res.score); show(i + 1); } };
      ov.body.scrollTop = 0;
      if (s.t === 'read') Ex.read(ov.body, Object.assign(o, { verses: W.cardVerses(card), v1: card.v1 }));
      else if (s.t === 'missing') Ex.missing(ov.body, o);
      else if (s.t === 'rebuild') Ex.rebuild(ov.body, o);
      else Ex.recite(ov.body, o);
    }
    function finish() {
      const avg = scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length), last = scores[scores.length - 1] || 0;
      const q = avg >= 0.95 && last >= 0.95 ? 3 : avg >= 0.8 ? 2 : 1;
      W.markLearned(card, q); W.touch('learn'); W.addXP(40 + Math.round(avg * 20));
      if (last >= 0.999) { W.S.stats.perfect = true; W.checkAch(); }
      W.save(true);
      ov.setProg(steps.length, steps.length, 'Done');
      const remaining = W.todaysVerses().filter(i => { const c = W.S.cards[i]; return !c || c.learnedOn === null; });
      ov.body.innerHTML = '<div class="ex"><div class="result ok"><div class="rbig">Learned</div><div class="rtxt">' + esc(ref) + ' is now in your revision schedule. First review ' + W.ivLabel(card.interval) + '. Average score ' + Math.round(avg * 100) + '%.</div>' +
        '<div class="ractions">' + (remaining.length ? '<button class="btn ghost" data-act="learnnext" data-id="' + esc(remaining[0]) + '">Learn next verse</button>' : '') + '<button class="btn" data-act="ovclose">Done</button></div></div></div>';
    }
    show(0);
  }

  function exerciseFor(c) {
    const r = c.reps || 0;
    if (r <= 0) return { t: 'missing', level: 'easy', mode: 'choose' };
    if (r === 1) return { t: 'missing', level: 'medium', mode: 'choose' };
    if (r === 2) return { t: 'rebuild', level: 'phrases' };
    if (r === 3) return { t: 'missing', level: 'hard', mode: 'type' };
    if (r === 4) return { t: 'recite', letters: true };
    if (r === 5) return { t: 'missing', level: 'expert', mode: 'type' };
    return { t: 'recite', letters: false };
  }
  function startReview(cards) {
    const queue = (cards || W.dueCards()).slice();
    if (!queue.length) { W.toast('Nothing is due right now'); return; }
    const total = queue.length, redo = new Set(), tally = [0, 0, 0, 0]; let done = 0, xp = 0;
    openOverlay('Review');
    function next() {
      if (!ov) return;
      if (!queue.length) return summary();
      ov.setProg(done, total, done + ' of ' + total);
      const c = queue[0], ex = exerciseFor(c), isRedo = redo.has(c.id);
      const o = {
        text: W.cardText(c), ref: W.cardRef(c), level: ex.level, mode: ex.mode, letters: ex.letters, retry: false, contLabel: 'Next',
        onDone: res => {
          queue.shift();
          if (isRedo) { done++; return next(); }
          let q = W.scoreToGrade(res.score);
          if (q === 2 && res.hints) q = 1;
          if (q === 2 && res.score >= 0.98 && ex.t === 'recite') q = 3;
          const iv = W.gradeCard(c, q); tally[q]++; W.touch('review');
          const gain = [2, 6, 10, 14][q]; W.addXP(gain); xp += gain;
          W.toast(q === 0 ? 'Back tomorrow. Read it once more now.' : 'Next review ' + W.ivLabel(iv));
          if (q === 0) { redo.add(c.id); queue.push(c); } else done++;
          next();
        }
      };
      ov.body.scrollTop = 0;
      if (ex.t === 'missing') Ex.missing(ov.body, o); else if (ex.t === 'rebuild') Ex.rebuild(ov.body, o); else Ex.recite(ov.body, o);
    }
    function summary() {
      ov.setProg(total, total, 'Done');
      ov.body.innerHTML = '<div class="ex"><div class="result ok"><div class="rbig">' + total + '</div><div class="rtxt">verse' + (total > 1 ? 's' : '') + ' reviewed. Again ' + tally[0] + ', Hard ' + tally[1] + ', Good ' + tally[2] + ', Easy ' + tally[3] + '. +' + xp + ' XP.</div><div class="ractions"><button class="btn" data-act="ovclose">Done</button></div></div></div>';
    }
    next();
  }

  function startPractice(kind, cards, level) {
    if (!cards.length) { W.toast('No verses to practise yet'); return; }
    const labels = { missing: 'Missing words', rebuild: 'Reconstruct', recite: 'Recite', flash: 'Flashcards' };
    openOverlay(labels[kind]);
    if (kind === 'flash') { ov.setProg(0, 1, cards.length + ' cards'); Ex.flash(ov.body, { cards, dir: 'mix', srs: false, onDone: () => closeOverlay() }); return; }
    const scores = []; let i = 0;
    function next() {
      if (!ov) return;
      if (i >= cards.length) {
        const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
        ov.setProg(cards.length, cards.length, 'Done');
        ov.body.innerHTML = '<div class="ex"><div class="result ' + (avg >= 0.8 ? 'ok' : 'mid') + '"><div class="rbig">' + Math.round(avg * 100) + '%</div><div class="rtxt">average over ' + cards.length + ' verse' + (cards.length > 1 ? 's' : '') + '.</div><div class="ractions"><button class="btn ghost" data-act="again" data-k="' + kind + '">Again</button><button class="btn" data-act="ovclose">Done</button></div></div></div>';
        return;
      }
      ov.setProg(i, cards.length);
      const c = cards[i];
      const o = { text: W.cardText(c), ref: W.cardRef(c), level: kind === 'rebuild' ? 'phrases' : level, letters: true, contLabel: i === cards.length - 1 ? 'Finish' : 'Next', onDone: res => { scores.push(res.score); W.touch('practice'); W.addXP(3 + res.score * 7); i++; next(); } };
      ov.body.scrollTop = 0;
      if (kind === 'missing') Ex.missing(ov.body, o); else if (kind === 'rebuild') Ex.rebuild(ov.body, o); else Ex.recite(ov.body, o);
    }
    next();
  }

  function sessionCards(n) {
    const { list } = practiceSet();
    return W.shuffle(list).slice(0, n || 8);
  }

  /* ---------- challenges ---------- */
  function hashDay(extra) { let h = 2166136261 ^ (W.today() + extra * 7919); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; }
  function startChallenge(kind) {
    const pool = W.challengePool(), items = pool.mine.length >= 4 ? pool.mine : pool.all;
    const names = { daily: 'Daily Challenge', speed: 'Speed Round', survive: 'Survival', refs: 'Where is it?', perfect: 'Word Perfect' };
    const hs = W.S.stats.hs, t = W.today();
    if (kind === 'perfect') {
      const learned = W.learnedCards();
      const c = learned.length ? W.pick(learned) : pseudo(W.pick(Object.keys(W.LIB.byId)));
      openOverlay(names[kind]); ov.setProg(0, 1, 'No help');
      Ex.recite(ov.body, {
        text: W.cardText(c), ref: W.cardRef(c), letters: false, contLabel: 'Done',
        onDone: res => {
          W.touch('practice');
          if (res.score >= 0.95) { W.addXP(40); W.toast('Word perfect. +40 XP'); if (res.score >= 0.999) { W.S.stats.perfect = true; W.checkAch(); } }
          closeOverlay();
        }
      });
      return;
    }
    openOverlay(names[kind]);
    const again = () => { closeOverlay(); startChallenge(kind); };
    const end = () => closeOverlay();
    const reg = fn => ov.cleanups.push(fn);
    if (kind === 'daily') {
      const rng = W.mulberry(hashDay(1)), order = W.shuffle(items, rng), kinds = ['gap', 'ref', 'ending', 'text', 'gap', 'ref', 'ending', 'text', 'gap', 'ref'], qs = [];
      for (let i = 0; i < 10; i++) { const q = Ex.makeQuestion([kinds[i]], [order[i % order.length]], pool.all, rng); qs.push(q); }
      const first = W.S.stats.daily.day !== t;
      Ex.quiz(ov.body, {
        total: 10, next: i => qs[i], onAgain: again, onEnd: end,
        summaryExtra: r => first ? '' : 'Practice run. Bonus XP is for the first try each day. ',
        onFinish: r => {
          const d = W.S.stats.daily; W.touch('practice');
          if (first) { const xp = r.correct * 6 + (r.correct === 10 ? 30 : 0); W.addXP(xp); d.day = t; d.score = r.correct; W.toast('+' + xp + ' XP'); }
          d.best = Math.max(d.best || 0, r.correct); W.checkAch(); W.save(true);
        }
      }, reg);
    } else if (kind === 'speed') {
      Ex.quiz(ov.body, {
        seconds: 60, penalty: 3, fast: true, next: () => Ex.makeQuestion(['gap', 'ref', 'ending', 'text'], items, pool.all, Math.random), onAgain: again, onEnd: end,
        summaryExtra: r => (r.correct > hs.speed ? 'New best. ' : 'Best ' + hs.speed + '. ') + 'Longest streak ' + r.bestStreak + '. ',
        onFinish: r => { if (r.correct > hs.speed) hs.speed = r.correct; W.addXP(r.correct * 3); W.touch('practice'); W.checkAch(); W.save(true); }
      }, reg);
    } else if (kind === 'survive') {
      Ex.quiz(ov.body, {
        lives: 3, next: () => Ex.makeQuestion(['gap', 'ref', 'ending', 'text'], items, pool.all, Math.random), onAgain: again, onEnd: end,
        summaryExtra: r => (r.correct > hs.survive ? 'New best. ' : 'Best ' + hs.survive + '. '),
        onFinish: r => { if (r.correct > hs.survive) hs.survive = r.correct; W.addXP(r.correct * 4); W.touch('practice'); W.save(true); }
      }, reg);
    } else if (kind === 'refs') {
      const typed = items.filter(x => x.parsed), src = typed.length >= 4 ? typed : pool.all, qs = W.shuffle(src).slice(0, 8).map(it => Ex.makeQuestion(['type'], [it], pool.all, Math.random));
      Ex.quiz(ov.body, {
        total: qs.length, next: i => qs[i], onAgain: again, onEnd: end,
        summaryExtra: r => (r.correct > hs.refs ? 'New best. ' : 'Best ' + hs.refs + '. '),
        onFinish: r => { if (r.correct > hs.refs) hs.refs = r.correct; W.addXP(r.correct * 5); W.touch('practice'); W.save(true); }
      }, reg);
    }
  }

  /* ---------- settings ---------- */
  function openSettings() {
    const s = W.S.settings;
    const sg = (key, val, label) => '<button class="seg' + (String(s[key]) === String(val) ? ' on' : '') + '" data-act="set" data-key="' + key + '" data-val="' + val + '">' + label + '</button>';
    openSheet('<div class="rref big">Settings</div>' +
      '<div class="lab">Bible translation</div><div class="segs">' + Object.keys(W.TRANSLATIONS).map(k => sg('tr', k, k + ' <small>' + W.TRANSLATIONS[k].name.replace(' Version', '').replace('Berean Standard Bible', 'Berean Standard') + '</small>')).join('') + '</div>' +
      '<div class="lab">New verses per day</div><div class="segs">' + [1, 2, 3].map(n => sg('perDay', n, n)).join('') + '</div>' +
      '<div class="lab">Daily reminder</div><div class="segs">' + sg('remind', 'true', 'On') + sg('remind', 'false', 'Off') + '</div>' +
      (s.remind ? '<div class="inrow"><label class="mute">Remind me at</label><input type="time" id="rtime" value="' + esc(s.time) + '"></div>' : '') +
      '<div class="lab">Appearance</div><div class="segs">' + sg('theme', 'auto', 'Auto') + sg('theme', 'light', 'Light') + sg('theme', 'dark', 'Dark') + '</div>' +
      '<div class="lab">Text size</div><div class="segs">' + sg('size', 0, 'Small') + sg('size', 1, 'Medium') + sg('size', 2, 'Large') + '</div>' +
      '<div class="lab">Your data</div><div class="vact"><button class="btn ghost" data-act="backup">Backup and restore</button><button class="btn ghost danger-t" data-act="reset">Reset progress</button></div>' +
      '<p class="mute small">Everything is stored on this phone. No account, no internet permission. King James Version and Berean Standard Bible texts are public domain. Use Backup now and then so you can restore your progress after a reinstall.</p>' +
      '<div class="vact"><button class="btn" data-act="shclose">Done</button></div>');
  }
  function openBackup() {
    const json = JSON.stringify(W.S);
    openSheet('<div class="rref big">Backup and restore</div><p class="mute small">Copy this text and keep it somewhere safe (a note to yourself works). To restore, paste a saved backup into the lower box.</p>' +
      '<textarea id="bk" rows="5" readonly>' + esc(json) + '</textarea><div class="vact"><button class="btn" data-act="bkcopy">Copy</button><button class="btn ghost" data-act="bkshare">Share</button></div>' +
      '<div class="lab">Restore from backup</div><textarea id="bkin" rows="4" placeholder="Paste a backup here"></textarea><div class="vact"><button class="btn ghost danger-t" data-act="bkrestore">Restore</button><button class="btn ghost" data-act="shclose">Close</button></div>');
  }

  /* ---------- add / search ---------- */
  function previewRef() {
    const inp = $('#refin'), out = $('#refout'); if (!inp) return;
    const p = W.parseRef(inp.value, 12);
    if (p.error) { out.innerHTML = '<div class="err">' + esc(p.error) + '</div>'; return; }
    if (!lookup(p.id)) W.LIB.tmp[p.id] = p;
    const inDeck = !!W.S.cards[p.id];
    out.innerHTML = '<div class="prev"><div class="rref">' + esc(p.ref) + '</div><div class="scripture">' + esc(W.refText(p)) + '</div><div class="vact">' +
      (inDeck ? '<span class="st st-learning">Already in your verses</span>' : '<button class="btn ghost" data-act="addcard" data-id="' + esc(p.id) + '">Add</button>') + '<button class="btn" data-act="learn" data-id="' + esc(p.id) + '">Learn now</button></div></div>';
  }
  function runSearch() {
    const q = ($('#srchin').value || '').trim().toLowerCase(), out = $('#srchout');
    if (q.length < 3) { out.innerHTML = '<div class="err">Type at least 3 letters</div>'; return; }
    const bib = W.BIBLES[W.S.settings.tr], res = [];
    for (let b = 0; b < 66 && res.length < 40; b++) for (let c = 0; c < bib[b].length && res.length < 40; c++) for (let v = 0; v < bib[b][c].length; v++) {
      if (bib[b][c][v].toLowerCase().indexOf(q) >= 0) { res.push([b, c + 1, v + 1]); if (res.length >= 40) break; }
    }
    if (!res.length) { out.innerHTML = '<div class="err">No verses found</div>'; return; }
    out.innerHTML = '<div class="list tight">' + res.map(r => {
      const x = { b: r[0], c: r[1], v1: r[2], v2: r[2], id: W.mkId(r[0], r[1], r[2], r[2]), ref: W.refName(r[0], r[1], r[2], r[2]) };
      if (!lookup(x.id)) W.LIB.tmp[x.id] = x;
      const c = W.S.cards[x.id];
      return rowHTML(x.id, x.ref, W.refText(x), c ? W.statusOf(c) : 'new', c);
    }).join('') + '</div>' + (res.length >= 40 ? '<div class="mute small center">Showing the first 40 matches</div>' : '');
  }

  /* ---------- actions ---------- */
  const ACT = {
    ovclose() { closeOverlay(); },
    shclose() { closeSheet(); },
    cfno() { closeConfirm(); },
    cfyes() { const f = confirmOpen; closeConfirm(); f && f(); },
    settings() { openSettings(); },
    listen(el) { const v = info(el.dataset.id); if (v) W.speak(v.ref + '. ' + v.text); },
    learn(el) { startLearn(el.dataset.id); },
    learnnext(el) { const id = el.dataset.id; closeOverlay(); startLearn(id); },
    verse(el) { openVerse(el.dataset.id); },
    review() { startReview(); },
    quick(el) {
      const k = el.dataset.k; pracSrc = null;
      const { src } = practiceSet(); const due = W.dueCards();
      startPractice(k, W.shuffle(due.length ? due : (src === 'sample' ? practiceSet().list : W.allCards())).slice(0, 8), pracLevel);
    },
    psrc(el) { pracSrc = el.dataset.k; render(); },
    plevel(el) { pracLevel = el.dataset.k; render(); },
    pstart(el) { startPractice(el.dataset.k, sessionCards(8), pracLevel); },
    again(el) { closeOverlay(); startPractice(el.dataset.k, sessionCards(8), pracLevel); },
    chal(el) { startChallenge(el.dataset.k); },
    vsub(el) { vSub = el.dataset.k; render(); },
    vfilter(el) { vFilter = el.dataset.k; render(); },
    plan(el) { openPlan(el.dataset.id); },
    setplan(el) { W.S.plan.id = el.dataset.id; W.S.daily = { day: -1, ids: [] }; W.save(true); W.todaysVerses(); openPlan(el.dataset.id); render(); W.toast('Daily verses now come from this plan'); },
    addplan(el) {
      const p = W.LIB.plans.find(x => x.id === el.dataset.id); let n = 0;
      p.items.forEach(id => { if (!W.S.cards[id]) { W.ensureCard(W.LIB.byId[id]); n++; } });
      W.save(true); W.toast(n ? n + ' verses added' : 'Already in your verses'); openPlan(p.id); render();
    },
    addcard(el) { const x = lookup(el.dataset.id); if (x) { W.ensureCard(x); W.save(true); W.toast('Added to your verses'); closeSheet(); render(); const p = $('#refout'); if (p) previewRef(); } },
    remove(el) { const id = el.dataset.id; confirmBox('Remove this verse and its revision history?', 'Remove', () => { W.removeCard(id); closeSheet(); render(); W.toast('Removed'); }); },
    vpractice(el) { const id = el.dataset.id, k = el.dataset.k; closeSheet(); startPractice(k, [pseudo(id)], pracLevel); },
    refgo() { previewRef(); },
    srchgo() { runSearch(); },
    custom() {
      const ref = ($('#cref').value || '').trim(), text = ($('#ctext').value || '').trim();
      if (!ref || text.split(/\s+/).length < 3) { W.toast('Add a reference and the verse text'); return; }
      const c = W.addCustom(ref, text); W.toast('Added'); $('#cref').value = ''; $('#ctext').value = ''; vSub = 'mine'; render(); openVerse(c.id);
    },
    set(el) {
      const key = el.dataset.key; let val = el.dataset.val;
      if (key === 'perDay' || key === 'size') val = +val; if (key === 'remind') val = val === 'true';
      const prev = W.S.settings[key];
      if (key === 'tr') {
        W.loadBible(val).then(() => { W.S.settings.tr = val; W.__wp = null; W.save(true); render(); openSettings(); }).catch(() => W.toast('Could not load that translation'));
        return;
      }
      W.S.settings[key] = val; W.save(true);
      if (key === 'theme' || key === 'size') applyTheme();
      if (key === 'remind') W.applyReminder();
      if (key === 'perDay' && prev !== val) { W.S.daily = { day: -1, ids: [] }; W.todaysVerses(); }
      render(); openSettings();
    },
    backup() { openBackup(); },
    bkcopy() { const t = $('#bk'); t.select(); if (W.Android && W.Android.copy) W.andr('copy', t.value); else try { document.execCommand('copy'); } catch (e) { } W.toast('Backup copied'); },
    bkshare() { W.andr('share', JSON.stringify(W.S)); },
    bkrestore() {
      const txt = ($('#bkin').value || '').trim(); if (!txt) { W.toast('Paste a backup first'); return; }
      confirmBox('Replace all current progress with this backup?', 'Restore', () => {
        try { W.importState(txt); } catch (e) { W.toast('That does not look like a backup'); return; }
        W.loadBible(W.S.settings.tr).then(() => { W.__wp = null; applyTheme(); W.applyReminder(); closeSheet(); render(); W.toast('Backup restored'); });
      });
    },
    reset() { confirmBox('Delete all verses, progress and settings on this phone? This cannot be undone.', 'Delete everything', () => { W.resetState(); W.loadBible('KJV').then(() => { applyTheme(); W.applyReminder(); closeSheet(); render(); W.toast('Progress reset'); }); }); }
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const f = ACT[el.dataset.act]; if (f) { e.preventDefault(); f(el, e); }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'rtime') { W.S.settings.time = e.target.value || '07:00'; W.save(true); W.applyReminder(); W.toast('Reminder set for ' + W.S.settings.time); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id === 'refin') previewRef();
    if (e.key === 'Enter' && e.target.id === 'srchin') runSearch();
  });

  /* ---------- boot ---------- */
  W.startApp = function () {
    W.S = W.loadState();
    W.buildLibrary();
    $('#tabs').innerHTML = TABS.map(t => '<button data-tab="' + t[0] + '"><svg viewBox="0 0 24 24">' + ICON[t[0]] + '</svg><span>' + t[1] + '</span></button>').join('');
    $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (ov) closeOverlay(); closeSheet(); setTab(b.dataset.tab); } });
    applyTheme(); render(); W.applyReminder(); W.checkAch();
    const sp = $('#splash'); if (sp) sp.classList.add('gone');
    W.andr('appReady');
  };
  W.__test = { setTab, startLearn, startReview, startPractice, startChallenge, openVerse, openPlan, openSettings, ACT, getOv: () => ov };
})(window);
