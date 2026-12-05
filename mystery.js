/* ביקור סניף · JEM'S · 2.0 · שלב 4: לקוח סמוי. ביקור פנימי, מצב דיסקרטי, קישורי הזמנה ודף לאורח מבחוץ */
(function () {
  'use strict';
  var J = window.JEMS, A = window.JEMS_AUDIT, I = A._i;
  var sb = J.sb, S = J.state, esc = J.esc, toast = J.toast;
  var fmt1 = I.fmt1, r1 = I.r1, $ = function (id) { return document.getElementById(id); };

  var FOOD_CRIT = [{ id: 'taste', label: 'טעם' }, { id: 'temp', label: 'טמפרטורת הגשה' }, { id: 'look', label: 'נראות' }, { id: 'size', label: 'גודל מנה' }];
  var SEATS = ['בר', 'שולחן בפנים', 'שולחן בחוץ'];

  function tpl() { return S.mystery || {}; }
  function snap(row) { return (row && row.dept_snap) || {}; }
  function cols(row) { return snap(row).colors || tpl().colors || { green: 8, yellow: 6 }; }
  function tone(s, c) { if (s == null) return 'none'; c = c || { green: 8, yellow: 6 }; return s >= c.green ? 'green' : s >= c.yellow ? 'yellow' : 'red'; }
  function emo(s, c) { return { green: '🟢', yellow: '🟡', red: '🔴', none: '⚪' }[tone(s, c)]; }
  function tone5(v) { return v >= 4 ? 'green' : v >= 3 ? 'yellow' : 'red'; }
  function main() { return $('main'); }
  function money(v) { return v == null || v === '' || isNaN(v) ? '–' : '₪' + Number(v).toLocaleString('he-IL'); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hmOf(iso) { var d = new Date(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function stages(row) { return snap(row).stages || []; }
  function foodCrit(row) { return snap(row).food_criteria || FOOD_CRIT; }
  function allItems(row) { var o = []; stages(row).forEach(function (s) { s.items.forEach(function (it) { o.push({ st: s, it: it }); }); }); return o; }
  function mmText(n) { return n === 1 ? 'מחיר אחד לא תואם' : n + ' מחירים לא תואמים'; }
  function isExt(a) { return a && a.data && a.data.source === 'external'; }

  // ---------- score ----------
  // yes = 10, no = 1, rating 1..5 becomes 1..10. Stage = average. Total = average of the stages checked 50% or more.
  // Separate from the branch score: overall stays null, like dish tastings.
  function val(it, v) {
    if (v == null || v === 'na') return null;
    if (it.kind === 'yn') return v === 'yes' ? 10 : v === 'no' ? 1 : null;
    return typeof v === 'number' ? r1(1 + (v - 1) * 9 / 4) : null;
  }
  function dishScore(x, row) {
    var r = x.r || {}, v = foodCrit(row).map(function (c) { return r[c.id]; }).filter(function (n) { return typeof n === 'number'; });
    return v.length ? r1(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : null;
  }
  function mismatch(x) { return x.lib_price != null && x.lib_price !== '' && x.paid != null && x.paid !== '' && Number(x.paid) !== Number(x.lib_price); }
  function compute(row) {
    var d = row.data || {}, items = d.items || {}, mc = I.minCov(row) / 100;
    var out = {}, sum = 0, n = 0, answered = 0, total = 0, dishes = {};
    (d.bill || []).forEach(function (x) { if (x.rate) dishes[x.id] = dishScore(x, row); });
    stages(row).forEach(function (s) {
      var units = [], a = 0, t = s.items.length;
      s.items.forEach(function (it) {
        var rec = items[it.id]; if (!rec || rec.v == null) return;
        a++; var x = val(it, rec.v); if (x != null) units.push(x);
      });
      if (s.dishes) (d.bill || []).forEach(function (x) { if (x.rate && dishes[x.id] != null) units.push(r1(1 + (dishes[x.id] - 1) * 9 / 4)); });
      total += t; answered += a;
      if (!t && !s.dishes) return; // prices: a check, not a score
      var sc = units.length ? r1(units.reduce(function (p, q) { return p + q; }, 0) / units.length) : null;
      var partial = t > 0 && a / t < mc;
      out[s.id] = { score: sc, answered: a, total: t, partial: partial };
      if (sc != null && !partial) { sum += sc; n++; }
    });
    var coverage = total ? Math.round(answered / total * 1000) / 10 : 0;
    return {
      overall: null, score10: n ? r1(sum / n) : null, stages: out, dishes: dishes, answered: answered, total: total, coverage: coverage,
      mismatches: (d.bill || []).filter(mismatch).length, not_representative: coverage < I.minCov(row)
    };
  }
  function packResult(row) {
    var res = compute(row);
    row.coverage = res.coverage;
    row.result = { overall: null, score10: res.score10, stages: res.stages, dishes: res.dishes, answered: res.answered, total: res.total, coverage: res.coverage, mismatches: res.mismatches };
    return res;
  }
  function save(row) { packResult(row); I.store(I.cloudRow(row)); }

  // strengths: best stages. To improve: answers of no and ratings of 1 or 2, lowest first.
  function insights(a) {
    var res = a.result || compute(a), d = a.data || {}, c = cols(a), items = d.items || {};
    var good = stages(a).filter(function (s) { var x = res.stages[s.id]; return x && !x.partial && x.score != null && x.score >= c.yellow; })
      .sort(function (p, q) { return res.stages[q.id].score - res.stages[p.id].score; })
      .map(function (s) { return { t: s.icon + ' ' + s.name, s: res.stages[s.id].score }; });
    var bad = [];
    allItems(a).forEach(function (o) {
      var rec = items[o.it.id]; if (!rec) return; var v = val(o.it, rec.v);
      if (v != null && v <= 3.25) bad.push({ t: o.it.label, st: o.st, v: v, note: rec.note || '' });
    });
    (d.bill || []).forEach(function (x) { var s5 = res.dishes && res.dishes[x.id]; if (x.rate && s5 != null && s5 < 3) bad.push({ t: 'מנה: ' + x.name + ' · ' + fmt1(s5) + '/5', st: { icon: '🍽️', name: 'אוכל' }, v: r1(1 + (s5 - 1) * 9 / 4), note: x.note || '' }); });
    bad.sort(function (p, q) { return p.v - q.v; });
    return { good: good, bad: bad };
  }

  // ---------- start an internal visit ----------
  function summaryLine() {
    var t = tpl(); if (!t.stages) return 'התבנית לא נטענה. התחברו לרשת ונסו שוב.';
    var n = 0; t.stages.forEach(function (s) { n += s.items.length; });
    return t.stages.length + ' שלבים · ' + n + ' סעיפים · זמנים, מחירים ושאלת בירה';
  }
  function buildSnap(t, q) {
    return { kind: 'mystery', version: t.version || 1, stages: I.clone(t.stages || []), food_criteria: I.clone(t.food_criteria || FOOD_CRIT),
      times: I.clone(t.times || []), gaps: I.clone(t.gaps || []), colors: I.clone(t.colors || { green: 8, yellow: 6 }), beer_q: q ? I.clone(q) : null, min_coverage: I.minCov() };
  }
  function emptyData(src, name) {
    var now = new Date();
    return { source: src, auditor: name || '', visit: { date: todayStr(), time: pad(now.getHours()) + ':' + pad(now.getMinutes()), guests: null, seat: '', table: '', waiter: '' },
      items: {}, times: {}, bill: [], bill_total: null, receipt: [], photos: [], quick: [], summary: {}, last_step: 0 };
  }
  function start(bid) {
    var t = tpl();
    if (!t.stages) { toast('תבנית הלקוח הסמוי לא נטענה. התחברו לרשת ונסו שוב.'); J.closeSheet(); return; }
    var qs = t.beer_questions || [];
    var pick = function (idx) {
      var row = {
        id: I.uuid(), branch_id: bid, created_by: I.uid(), type: 'mystery', status: 'draft',
        started_at: new Date().toISOString(), not_representative: false, partial_reason: null, finished_at: null,
        dept_snap: buildSnap(t, qs.length ? qs[idx % qs.length] : null),
        data: emptyData('internal', J.displayName())
      };
      save(row); J.closeSheet(); J.go('audit', row.id);
    };
    if (!qs.length || !navigator.onLine) { pick(Math.floor(Math.random() * 97)); return; }
    sb.rpc('mystery_q_index', { b: bid }).then(function (r) { pick(r.error ? Math.floor(Math.random() * 97) : Number(r.data) || 0); }, function () { pick(0); });
  }

  // ---------- the form (internal visit and the guest page share it) ----------
  var MF = null; // { row, step, guest, token, lib, put }
  function steps(row) {
    var o = [{ id: 'visit', icon: '📍', name: 'פרטי הביקור' }, { id: 'times', icon: '⏱️', name: 'זמנים' }];
    stages(row).forEach(function (s) { o.push({ id: s.id, icon: s.icon, name: s.name, stage: s }); });
    o.push({ id: 'sum', icon: '⭐', name: 'סיכום' });
    return o;
  }
  function persist() { if (MF.guest) MF.put(MF.row); else save(MF.row); }
  function form(m, row) {
    MF = { row: row, step: Math.min(row.data.last_step || 0, steps(row).length - 1), guest: false, lib: null };
    var lib = window.JEMS_TASTING && window.JEMS_TASTING._loadLib;
    if (lib) lib().then(function (L) { if (MF && MF.row === row) MF.lib = (L || []).filter(function (d) { return !d.hidden && (!d.branch_ids || !d.branch_ids.length || d.branch_ids.indexOf(row.branch_id) >= 0); }); });
    renderForm();
    if (!row.data.disc_offered) { row.data.disc_offered = true; persist(); setTimeout(offerDiscreet, 150); }
  }
  function offerDiscreet() {
    J.sheet('<h3>🕶️ מצב דיסקרטי</h3><p class="muted">בזמן הביקור: מסך כהה ומינימלי, רק זמנים' + (MF.guest ? '' : ', צילום') + ' והערה מהירה. את הדירוג המלא ממלאים אחרי היציאה.</p>' +
      '<div class="stack"><button class="btn btn-primary" id="dGo">🕶️ התחלה במצב דיסקרטי</button><button class="btn btn-ghost" id="dNo">אמלא רגיל</button></div>');
    $('dGo').onclick = function () { J.closeSheet(); discreet(); };
    $('dNo').onclick = J.closeSheet;
  }
  function saveState() { return MF.guest ? '📱 נשמר בטלפון' : I.pendingCount() ? (navigator.onLine ? 'שולחים…' : '📱 נשמר בטלפון') : '☁️ נשמר'; }
  function renderForm() {
    var m = main(); if (!m || !MF) return;
    var row = MF.row, res = compute(row), st = steps(row), b = MF.guest ? { name: MF.branchName } : I.branch(row.branch_id);
    var pct = res.total ? Math.round(res.answered / res.total * 100) : 0;
    var strip = st.map(function (s, i) {
      var x = s.stage ? res.stages[s.stage.id] : null, done = x ? x.answered === x.total && x.total > 0 : false;
      var small = x && x.total ? (done ? '✓' : x.answered + '/' + x.total) : '';
      return '<button class="dchip' + (i === MF.step ? ' on' : '') + (done ? ' done' : '') + '" data-st="' + i + '"><span>' + esc(s.icon) + '</span><b>' + esc(s.name) + '</b>' + (small ? '<small>' + small + '</small>' : '') + '</button>';
    }).join('');
    m.innerHTML =
      '<div class="fhead">' + (MF.guest ? '' : '<button class="icon-btn" id="mBack" aria-label="חזרה לבית">→</button>') +
      '<div class="ft"><b>' + (MF.guest ? '' : I.editTag(row)) + '🕵️ לקוח סמוי · ' + esc(b ? b.name : '') + '</b><small><span id="saveState">' + saveState() + '</span> · <span id="mCnt">' + res.answered + '/' + res.total + '</span></small></div>' +
      '<button class="btn btn-sm" id="mDisc" aria-label="מצב דיסקרטי">🕶️</button></div>' +
      '<div class="prog" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
      '<div class="dstrip" id="mstrip">' + strip + '</div><div id="mbody"></div>';
    var bk = $('mBack'); if (bk) bk.onclick = function () { J.go('home'); };
    $('mDisc').onclick = discreet;
    m.querySelectorAll('[data-st]').forEach(function (c) { c.onclick = function () { setStep(Number(c.dataset.st)); }; });
    var on = m.querySelector('.dchip.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    renderBody();
  }
  function setStep(i) { MF.step = i; MF.row.data.last_step = i; persist(); renderForm(); window.scrollTo(0, 0); }
  function refresh() {
    if (!MF) return;
    var row = MF.row, res = compute(row), st = steps(row);
    var pct = res.total ? Math.round(res.answered / res.total * 100) : 0;
    var p = document.querySelector('.prog i'); if (p) p.style.width = pct + '%';
    var c = $('mCnt'); if (c) c.textContent = res.answered + '/' + res.total;
    var ss = $('saveState'); if (ss) ss.textContent = saveState();
    st.forEach(function (s, i) {
      if (!s.stage) return; var el = document.querySelector('.dchip[data-st="' + i + '"]'), x = res.stages[s.stage.id]; if (!el || !x || !x.total) return;
      var done = x.answered === x.total; el.classList.toggle('done', done);
      var sm = el.querySelector('small'); if (sm) sm.textContent = done ? '✓' : x.answered + '/' + x.total;
    });
    var hs = $('stScore'); if (hs && st[MF.step].stage) hs.innerHTML = stScoreHtml(res.stages[st[MF.step].stage.id]);
  }
  function stScoreHtml(x) {
    if (MF.guest) return '';
    if (!x || x.score == null) return '<span class="score-chip none">–</span>';
    return '<span class="score-chip t-' + tone(x.score, cols(MF.row)) + '">' + fmt1(x.score) + '</span>';
  }
  function navHtml(i, n) {
    return '<div class="fnav">' + (i > 0 ? '<button class="btn btn-line" id="mPrev">→ הקודם</button>' : '<span></span>') +
      (i < n - 1 ? '<button class="btn btn-primary" id="mNext">הבא ←</button>' : '<button class="btn btn-primary" id="mEnd">' + (MF.guest ? '📨 שליחה' : '💾 סיום הביקור') + '</button>') + '</div>';
  }
  function renderBody() {
    var el = $('mbody'), row = MF.row, st = steps(row), s = st[MF.step];
    var h = '';
    if (s.id === 'visit') h = visitHtml(row);
    else if (s.id === 'times') h = timesHtml(row, true);
    else if (s.id === 'sum') h = sumHtml(row);
    else {
      var x = compute(row).stages[s.stage.id];
      h = '<div class="dhead"><h2>' + esc(s.icon) + ' ' + esc(s.name) + '</h2><span id="stScore">' + stScoreHtml(x) + '</span></div>' +
        (s.stage.hint ? '<p class="muted small">' + esc(s.stage.hint) + '</p>' : '') +
        (s.stage.prices ? pricesHtml(row) : '') +
        (s.stage.items.length ? '<div class="items">' + s.stage.items.map(function (it) { return itemHtml(row, it); }).join('') + '</div>' : '') +
        (s.stage.dishes ? billHtml(row) : '');
    }
    el.innerHTML = h + navHtml(MF.step, st.length);
    var pv = $('mPrev'); if (pv) pv.onclick = function () { setStep(MF.step - 1); };
    var nx = $('mNext'); if (nx) nx.onclick = function () { setStep(MF.step + 1); };
    var en = $('mEnd'); if (en) en.onclick = MF.guest ? guestSend : openFinish;
    bind(el);
    I.loadThumbs(el);
  }

  // ----- items -----
  function itemHtml(row, it) {
    var rec = row.data.items[it.id] || {}, v = rec.v;
    var cls = v == null ? '' : v === 'na' ? ' ans na' : val(it, v) >= 6 ? ' ans ok' : ' ans bad';
    var ctl;
    if (it.kind === 'yn') {
      ctl = '<div class="segs">' +
        '<button class="seg ok' + (v === 'yes' ? ' on' : '') + '" data-iv="' + it.id + '" data-v="yes" aria-pressed="' + (v === 'yes') + '">✓ כן</button>' +
        '<button class="seg bad' + (v === 'no' ? ' on' : '') + '" data-iv="' + it.id + '" data-v="no" aria-pressed="' + (v === 'no') + '">✗ לא</button>' +
        '<button class="seg na' + (v === 'na' ? ' on' : '') + '" data-iv="' + it.id + '" data-v="na" aria-pressed="' + (v === 'na') + '">לא רלוונטי</button></div>';
    } else {
      ctl = (it.kind === 'beerq' ? beerQHtml(row) : '') + '<div class="r5" role="group" aria-label="' + esc(it.label) + '">' + [1, 2, 3, 4, 5].map(function (n) {
        return '<button class="' + (v === n ? 'on v-' + tone5(n) : '') + '" data-iv="' + it.id + '" data-v="' + n + '" aria-pressed="' + (v === n) + '">' + n + '</button>';
      }).join('') + '</div><div class="r5lbl"><span>1 · גרוע</span><span>5 · מצוין</span></div>' +
        '<button class="seg na mna' + (v === 'na' ? ' on' : '') + '" data-iv="' + it.id + '" data-v="na" aria-pressed="' + (v === 'na') + '">לא רלוונטי</button>';
    }
    var showNote = it.kind !== 'yn' || v === 'no' || rec.note || rec.noteOpen;
    var note = showNote ? '<input class="input mnote" data-inote="' + it.id + '" value="' + esc(rec.note || '') + '" placeholder="' + esc(it.note_hint || (it.kind === 'yn' ? 'מה ראית? לא חובה' : 'הערה: מה בדיוק היה')) + '">'
      : '<button class="link" data-onote="' + it.id + '">📝 הערה</button>';
    return '<div class="it' + cls + '" id="it-' + it.id + '"><div class="il"><span>' + esc(it.label) + '</span></div>' + ctl + note + '</div>';
  }
  function beerQHtml(row) {
    var q = snap(row).beer_q; if (!q) return '<p class="muted small">אין שאלת בירה בתבנית.</p>';
    return '<div class="bq"><div class="lbl">שאל את איש השירות, בטבעיות:</div><b>"' + esc(q.q) + '"</b>' +
      '<details><summary>נקודות המפתח לתשובה טובה</summary><p>' + esc(q.key) + '</p></details>' +
      '<div class="lbl">דרגו את התשובה לפי נקודות המפתח</div></div>';
  }

  // ----- visit details -----
  function visitHtml(row) {
    var v = row.data.visit || (row.data.visit = {});
    return '<div class="dhead"><h2>📍 פרטי הביקור</h2></div>' +
      (MF.guest ? '<div class="notice">הביקור מתנהל כמו של אורח רגיל. בלי להזדהות ובלי לבקש דברים חריגים. הטופס נשמר בטלפון עד השליחה.</div>' +
        '<label class="field"><span>השם שלך</span><input class="input" data-vf="guest_name" value="' + esc(row.data.guest_name || '') + '" placeholder="לא חובה" autocomplete="name"></label>' : '') +
      '<div class="mrow2"><label class="field"><span>תאריך</span><input class="input" type="date" data-vk="date" value="' + esc(v.date || '') + '"></label>' +
      '<label class="field"><span>שעה</span><input class="input" type="time" data-vk="time" value="' + esc(v.time || '') + '"></label></div>' +
      '<div class="lbl">כמה סועדים</div><div class="chips" id="vGuests">' + [1, 2, 3, 4, 5, 6].map(function (n) { return '<button class="chip' + (v.guests === n ? ' on' : '') + '" data-g="' + n + '">' + (n === 6 ? '6+' : n) + '</button>'; }).join('') + '</div>' +
      '<div class="lbl">איפה ישבתי</div><div class="chips" id="vSeat">' + SEATS.map(function (s) { return '<button class="chip' + (v.seat === s ? ' on' : '') + '" data-seat="' + s + '">' + s + '</button>'; }).join('') + '</div>' +
      '<div class="mrow2"><label class="field"><span>מספר שולחן</span><input class="input" inputmode="numeric" data-vk="table" value="' + esc(v.table || '') + '" placeholder="מהחשבון"></label>' +
      '<label class="field"><span>שם המלצר או הברמן</span><input class="input" data-vk="waiter" value="' + esc(v.waiter || '') + '" placeholder="מהחשבון או מהתג"></label></div>';
  }

  // ----- times -----
  function tlist(row) { return snap(row).times || []; }
  function gapMin(t, g) { var a = t[g.from], b = t[g.to]; if (!a || !b) return null; return Math.round((new Date(b) - new Date(a)) / 60000); }
  function gapsHtml(row) {
    var t = row.data.times || {}, gs = (snap(row).gaps || []).map(function (g) { return { g: g, m: gapMin(t, g) }; }).filter(function (x) { return x.m != null; });
    if (!gs.length) return '';
    return '<div class="gaps">' + gs.map(function (x) { return '<div><span>' + esc(x.g.label) + '</span><b>' + (x.m < 0 ? '–' : x.m + ' דק\'') + '</b></div>'; }).join('') + '</div>';
  }
  function timesHtml(row, withHead) {
    var t = row.data.times || (row.data.times = {});
    return (withHead ? '<div class="dhead"><h2>⏱️ זמנים</h2></div><p class="muted small">לחיצה רושמת את השעה עכשיו. לחיצה נוספת: תיקון או מחיקה. זמני הביניים מחושבים לבד.</p>' : '') +
      '<div class="tgrid">' + tlist(row).map(function (x) {
        return '<button class="tbtn' + (t[x.id] ? ' on' : '') + '" data-time="' + x.id + '"><b>' + esc(x.label) + '</b><span>' + (t[x.id] ? hmOf(t[x.id]) : 'עכשיו') + '</span></button>';
      }).join('') + '</div>' + gapsHtml(row);
  }
  function tapTime(id, rerender) {
    var row = MF.row, t = row.data.times;
    if (!t[id]) { t[id] = new Date().toISOString(); persist(); rerender(); toast('⏱️ ' + hmOf(t[id])); return; }
    var lab = (tlist(row).find(function (x) { return x.id === id; }) || {}).label || '';
    J.sheet('<h3>⏱️ ' + esc(lab) + '</h3><label class="field"><span>השעה שנרשמה</span><input class="input" type="time" id="tIn" value="' + hmOf(t[id]) + '"></label>' +
      '<div class="stack"><button class="btn btn-primary" id="tSave">💾 שמירת שעה</button><button class="btn btn-line" id="tNow">עדכון לעכשיו</button><button class="btn btn-ghost danger-t" id="tDel">🗑️ מחיקה</button></div>');
    $('tSave').onclick = function () {
      var v = $('tIn').value; if (!/^\d\d:\d\d$/.test(v)) { toast('בחרו שעה'); return; }
      var d = new Date(t[id]); d.setHours(Number(v.slice(0, 2)), Number(v.slice(3)), 0, 0); t[id] = d.toISOString();
      persist(); J.closeSheet(); rerender();
    };
    $('tNow').onclick = function () { t[id] = new Date().toISOString(); persist(); J.closeSheet(); rerender(); };
    $('tDel').onclick = function () { delete t[id]; persist(); J.closeSheet(); rerender(); };
  }

  // ----- what I ordered: price paid and a short dish rating -----
  function billHtml(row) {
    var bill = row.data.bill || (row.data.bill = []), res = compute(row);
    return '<h3 class="sec">מה הזמנתי</h3><p class="muted small">כל פריט מהחשבון: מה שילמת' + (MF.guest ? '' : ', מול המחיר בספרייה') + '. מנה לדירוג: 4 קריטריונים מ-1 עד 5.</p>' +
      (bill.length ? '<div class="dishes">' + bill.map(function (x, i) { return billRow(row, x, i, res); }).join('') + '</div>' : '') +
      '<button class="btn btn-line addish" id="mAdd">＋ פריט מהחשבון</button>';
  }
  function billRow(row, x, i, res) {
    var bad = !MF.guest && mismatch(x), s5 = res.dishes[x.id];
    var h = '<section class="dish open" id="b-' + x.id + '"><div class="dish-h static"><span class="n">' + (i + 1) + '</span><span class="t"><b>' + esc(x.name) + '</b><small>' + esc(x.category || (x.dish_id ? '' : 'שם חופשי')) + '</small></span>' +
      (x.rate && !MF.guest ? '<span class="score-chip t-' + (s5 == null ? 'none' : tone5(s5)) + '">' + fmt1(s5) + '</span>' : '') + '</div><div class="dish-b">' +
      '<div class="prow"><label class="field"><span>שילמתי · ₪</span><input class="input' + (bad ? ' bad-in' : '') + '" inputmode="decimal" data-paid="' + x.id + '" value="' + esc(x.paid == null ? '' : x.paid) + '" placeholder="מהחשבון"></label>' +
      (MF.guest ? '' : '<div class="libp' + (bad ? ' bad-t' : '') + '"><span>בספרייה</span><b>' + money(x.lib_price) + '</b>' + (bad ? '<small>❗ לא תואם</small>' : '') + '</div>') + '</div>' +
      '<div class="chips"><button class="chip' + (x.rate ? ' on' : '') + '" data-rate="' + x.id + '" aria-pressed="' + !!x.rate + '">🍽️ לדרג כמנה</button></div>';
    if (x.rate) {
      var r = x.r || {};
      h += foodCrit(row).map(function (c) {
        var v = r[c.id];
        return '<div class="crow"><div class="cl">' + esc(c.label) + '</div><div class="r5" role="group" aria-label="' + esc(c.label) + '">' + [1, 2, 3, 4, 5].map(function (n) {
          return '<button class="' + (v === n ? 'on v-' + tone5(n) : '') + '" data-dr="' + x.id + '" data-c="' + c.id + '" data-v="' + n + '" aria-pressed="' + (v === n) + '">' + n + '</button>';
        }).join('') + '</div></div>';
      }).join('') + '<label class="field"><span>הערה</span><input class="input" data-bnote="' + x.id + '" value="' + esc(x.note || '') + '" placeholder="מה בלט לטוב או לרע"></label>';
    }
    return h + '<div class="iact"><button class="link danger-t" data-bdel="' + x.id + '">הסר פריט</button></div></div></section>';
  }
  function libList() { return MF.lib || []; }
  function openPicker() {
    var bid = MF.row.branch_id;
    J.sheet('<h3>＋ פריט מהחשבון</h3>' +
      '<label class="field"><span>חיפוש בתפריט או שם חופשי</span><input class="input" id="pkQ" placeholder="למשל: בורגר, פילזנר" autocomplete="off"></label>' +
      '<div id="pkList" class="pick"></div>');
    var q = $('pkQ');
    function draw() {
      var t = q.value.trim(), tl = t.toLowerCase();
      var list = libList().filter(function (d) { return !tl || (d.name + ' ' + (d.category || '')).toLowerCase().indexOf(tl) >= 0; });
      var exact = list.some(function (d) { return d.name.trim() === t; });
      var html = t && !exact ? '<button class="item tap free" id="pkFree"><div class="t"><b>＋ "' + esc(t) + '"</b><small>שם חופשי: משקה, תוספת, מה שלא ברשימה</small></div></button>' : '';
      var cat = null;
      list.forEach(function (d) {
        var c = d.category || 'בלי קטגוריה';
        if (c !== cat) { html += '<div class="lbl pkcat">' + esc(c) + '</div>'; cat = c; }
        html += '<button class="item tap" data-pk="' + d.id + '"><div class="t"><b>' + esc(d.name) + '</b>' + (MF.guest ? '' : '<small>' + money((d.prices || {})[bid]) + '</small>') + '</div><span class="go">＋</span></button>';
      });
      if (!list.length && !t) html = J.emptyBox('📚', 'אין מנות ברשימה', 'כתבו את שם הפריט למעלה.', '', '');
      $('pkList').innerHTML = '<div class="list">' + html + '</div>';
      var f = $('pkFree'); if (f) f.onclick = function () { addBill(null, t); };
      document.querySelectorAll('[data-pk]').forEach(function (b) { b.onclick = function () { addBill(libList().find(function (d) { return d.id === b.dataset.pk; }), null); }; });
    }
    q.oninput = draw;
    q.onkeydown = function (e) { if (e.key === 'Enter') { var f = $('pkFree') || document.querySelector('[data-pk]'); if (f) f.click(); } };
    draw(); setTimeout(function () { q.focus(); }, 60);
  }
  function addBill(d, free) {
    var row = MF.row, bid = row.branch_id;
    // the library price is copied now. Library edits later don't change this visit.
    var x = d ? { id: I.uuid(), dish_id: d.id, name: d.name, category: d.category || '', lib_price: MF.guest ? null : ((d.prices || {})[bid] != null ? Number(d.prices[bid]) : null), paid: null, rate: true, r: {}, note: '' }
      : { id: I.uuid(), dish_id: null, name: free, category: '', lib_price: null, paid: null, rate: false, r: {}, note: '' };
    row.data.bill.push(x); persist(); J.closeSheet(); renderBody(); refresh();
    var el = $('b-' + x.id); if (el) el.scrollIntoView({ block: 'center' });
  }

  // ----- prices stage -----
  function pricesHtml(row) {
    var d = row.data, bill = d.bill || [];
    var sum = bill.reduce(function (a, x) { return a + (x.paid != null && x.paid !== '' ? Number(x.paid) : 0); }, 0);
    var h = '<label class="field"><span>סכום החשבון · ₪</span><input class="input" inputmode="decimal" id="mTotal" value="' + esc(d.bill_total == null ? '' : d.bill_total) + '" placeholder="הסכום הסופי בחשבון"></label>';
    if (!MF.guest) {
      h += '<div class="iact"><label class="btn btn-line cam-wide">🧾 ' + ((d.receipt || []).length ? 'צילום חוזר של החשבון' : 'צילום החשבון') + '<input type="file" accept="image/*" capture="environment" data-rcpt="1" hidden></label>' +
        '<label class="link gal-link">🖼️ מהגלריה<input type="file" accept="image/*" data-rcpt="1" hidden></label></div>' +
        '<div class="thumbs">' + (d.receipt || []).map(function (p) { return '<img class="thumb" data-path="' + esc(p) + '" data-kind="receipt" alt="צילום החשבון">'; }).join('') + '</div>';
    }
    if (!bill.length) return h + '<div class="notice">את הפריטים מהחשבון מוסיפים בשלב "אוכל": לכל פריט, המחיר ששולם.</div>';
    h += priceTable(bill, !MF.guest);
    if (d.bill_total != null && d.bill_total !== '' && sum && Math.abs(sum - Number(d.bill_total)) >= 1) h += '<p class="muted small">סכום הפריטים ' + money(sum) + ', החשבון ' + money(d.bill_total) + '. ההפרש יכול להיות טיפ, הנחה או פריט שלא נרשם.</p>';
    return h;
  }
  function priceTable(bill, showLib) {
    return '<table class="ptable"><thead><tr><th>פריט</th><th>שולם</th>' + (showLib ? '<th>בספרייה</th>' : '') + '</tr></thead><tbody>' + bill.map(function (x) {
      var bad = showLib && mismatch(x);
      return '<tr' + (bad ? ' class="bad"' : '') + '><td>' + esc(x.name) + '</td><td>' + money(x.paid) + '</td>' + (showLib ? '<td>' + money(x.lib_price) + (bad ? ' ❗' : '') + '</td>' : '') + '</tr>';
    }).join('') + '</tbody></table>';
  }

  // ----- summary -----
  function sumHtml(row) {
    var s = row.data.summary || (row.data.summary = {});
    var grid = function (key, from, to) {
      var o = ''; for (var n = from; n <= to; n++) o += '<button class="' + (s[key] === n ? 'on v-' + (n >= 8 ? 'green' : n >= 6 ? 'yellow' : 'red') : '') + '" data-sk="' + key + '" data-v="' + n + '" aria-pressed="' + (s[key] === n) + '">' + n + '</button>';
      return '<div class="r10' + (to - from > 9 ? ' r11' : '') + '">' + o + '</div>';
    };
    return '<div class="dhead"><h2>⭐ סיכום</h2></div>' +
      '<div class="it"><div class="il"><span>רושם כללי מהביקור</span></div>' + grid('impression', 1, 10) + '</div>' +
      '<div class="it"><div class="il"><span>הייתי חוזר</span></div><div class="segs two">' +
      '<button class="seg ok' + (s.ret === 'yes' ? ' on' : '') + '" data-sret="yes">✓ כן</button><button class="seg bad' + (s.ret === 'no' ? ' on' : '') + '" data-sret="no">✗ לא</button></div></div>' +
      '<div class="it"><div class="il"><span>כמה סביר שהייתי ממליץ לחבר</span></div>' + grid('nps', 0, 10) + '<div class="r5lbl"><span>0 · בכלל לא</span><span>10 · בטוח</span></div></div>' +
      '<label class="field"><span>📝 במשפט אחד: איך היה?</span><textarea class="input ta" id="sText" rows="3" placeholder="לא חובה">' + esc(s.text || '') + '</textarea></label>' +
      (row.data.quick && row.data.quick.length ? '<h3 class="sec">הערות מהביקור</h3><div class="list">' + row.data.quick.map(function (q) { return '<div class="item"><div class="t"><b>' + esc(q.text) + '</b><small>' + hmOf(q.t) + '</small></div></div>'; }).join('') + '</div>' : '');
  }

  // ----- events -----
  function bind(root) {
    var row = MF.row, d = row.data;
    root.querySelectorAll('[data-iv]').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.iv, raw = b.dataset.v, v = /^\d$/.test(raw) ? Number(raw) : raw;
        var rec = d.items[id] || (d.items[id] = {});
        rec.v = rec.v === v ? null : v; if (rec.v == null) delete rec.v;
        if (!Object.keys(rec).length) delete d.items[id];
        persist();
        var it = allItems(row).find(function (o) { return o.it.id === id; }).it, el = $('it-' + id);
        var tmp = document.createElement('div'); tmp.innerHTML = itemHtml(row, it); el.replaceWith(tmp.firstChild);
        bind($('it-' + id)); refresh();
        if (v === 'no') { var n = document.querySelector('[data-inote="' + id + '"]'); if (n && !n.value) n.focus({ preventScroll: true }); }
      };
    });
    root.querySelectorAll('[data-onote]').forEach(function (b) {
      b.onclick = function () { var id = b.dataset.onote, rec = d.items[id] || (d.items[id] = {}); rec.noteOpen = true; var it = allItems(row).find(function (o) { return o.it.id === id; }).it, el = $('it-' + id); var tmp = document.createElement('div'); tmp.innerHTML = itemHtml(row, it); el.replaceWith(tmp.firstChild); bind($('it-' + id)); var n = document.querySelector('[data-inote="' + id + '"]'); if (n) n.focus(); };
    });
    root.querySelectorAll('[data-inote]').forEach(function (inp) {
      inp.onchange = function () { var rec = d.items[inp.dataset.inote] || (d.items[inp.dataset.inote] = {}); rec.note = inp.value.trim(); if (!rec.note) delete rec.note; delete rec.noteOpen; persist(); };
    });
    root.querySelectorAll('[data-vk]').forEach(function (inp) { inp.onchange = function () { d.visit[inp.dataset.vk] = inp.value.trim(); persist(); }; });
    root.querySelectorAll('[data-vf]').forEach(function (inp) { inp.onchange = function () { d[inp.dataset.vf] = inp.value.trim(); persist(); }; });
    root.querySelectorAll('#vGuests [data-g]').forEach(function (b) { b.onclick = function () { var n = Number(b.dataset.g); d.visit.guests = d.visit.guests === n ? null : n; persist(); renderBody(); }; });
    root.querySelectorAll('#vSeat [data-seat]').forEach(function (b) { b.onclick = function () { d.visit.seat = d.visit.seat === b.dataset.seat ? '' : b.dataset.seat; persist(); renderBody(); }; });
    root.querySelectorAll('[data-time]').forEach(function (b) { b.onclick = function () { tapTime(b.dataset.time, renderBody); }; });
    var add = root.querySelector('#mAdd'); if (add) add.onclick = openPicker;
    root.querySelectorAll('[data-paid]').forEach(function (inp) {
      inp.oninput = function () { inp.value = inp.value.replace(/[^\d.]/g, ''); };
      inp.onchange = function () {
        var x = d.bill.find(function (y) { return y.id === inp.dataset.paid; }), v = inp.value.trim();
        x.paid = v === '' || isNaN(Number(v)) ? null : Number(v); persist(); renderBody();
        if (!MF.guest && mismatch(x)) toast('❗ המחיר לא תואם לספרייה: ' + money(x.paid) + ' מול ' + money(x.lib_price));
      };
    });
    root.querySelectorAll('[data-rate]').forEach(function (b) { b.onclick = function () { var x = d.bill.find(function (y) { return y.id === b.dataset.rate; }); x.rate = !x.rate; persist(); renderBody(); refresh(); }; });
    root.querySelectorAll('[data-dr]').forEach(function (b) {
      b.onclick = function () {
        var x = d.bill.find(function (y) { return y.id === b.dataset.dr; }), r = x.r || (x.r = {}), v = Number(b.dataset.v), c = b.dataset.c;
        r[c] = r[c] === v ? null : v; if (r[c] == null) delete r[c];
        persist();
        var y = window.scrollY; renderBody(); window.scrollTo(0, y); refresh();
      };
    });
    root.querySelectorAll('[data-bnote]').forEach(function (inp) { inp.onchange = function () { d.bill.find(function (y) { return y.id === inp.dataset.bnote; }).note = inp.value.trim(); persist(); }; });
    root.querySelectorAll('[data-bdel]').forEach(function (b) {
      b.onclick = function () { d.bill = d.bill.filter(function (y) { return y.id !== b.dataset.bdel; }); persist(); renderBody(); refresh(); toast('הפריט הוסר'); };
    });
    var tot = root.querySelector('#mTotal'); if (tot) { tot.oninput = function () { tot.value = tot.value.replace(/[^\d.]/g, ''); }; tot.onchange = function () { var v = tot.value.trim(); d.bill_total = v === '' ? null : Number(v); persist(); renderBody(); }; }
    root.querySelectorAll('[data-rcpt]').forEach(function (inp) { inp.onchange = function () { if (inp.files && inp.files[0]) addPhoto(inp.files[0], 'receipt', function () { renderBody(); }); inp.value = ''; }; });
    root.querySelectorAll('img.thumb[data-kind]').forEach(function (t) { t.onclick = function () { viewPhoto(t.dataset.path, t.dataset.kind); }; });
    root.querySelectorAll('[data-sk]').forEach(function (b) { b.onclick = function () { var k = b.dataset.sk, v = Number(b.dataset.v); d.summary[k] = d.summary[k] === v ? null : v; persist(); renderBody(); }; });
    root.querySelectorAll('[data-sret]').forEach(function (b) { b.onclick = function () { d.summary.ret = d.summary.ret === b.dataset.sret ? null : b.dataset.sret; persist(); renderBody(); }; });
    var st = root.querySelector('#sText'); if (st) st.onchange = function () { d.summary.text = st.value.trim(); persist(); };
  }

  // ---------- photos (internal visits only) ----------
  function addPhoto(file, kind, done) {
    var row = MF.row;
    I.compress(file).then(function (blob) {
      var path = row.branch_id + '/' + row.id + '/m-' + kind + '-' + Date.now() + '.jpg';
      var attach = function () {
        if (kind === 'receipt') (row.data.receipt = row.data.receipt || []).push(path);
        else (row.data.photos = row.data.photos || []).push({ p: path, t: new Date().toISOString() });
        persist(); toast(kind === 'receipt' ? '🧾 החשבון צולם' : '📷 נשמר'); if (done) done();
      };
      return I.idbPut(path, blob).then(function () { var q = I.photoq(); q.push(path); I.setPhotoq(q); attach(); }, function () {
        if (!navigator.onLine) throw new Error('nostore');
        return sb.storage.from('photos').upload(path, blob, { upsert: true, contentType: 'image/jpeg' }).then(function (r) { if (r.error) throw r.error; attach(); });
      });
    }).catch(function (e) {
      var m = (e && e.message) || '';
      toast(m === 'big' ? 'התמונה גדולה מדי. נסו שוב.' : m === 'nostore' ? 'אין מקום בטלפון ואין קליטה.' : 'התמונה לא נשמרה. נסו שוב.');
    });
  }
  function dropPhoto(p) { I.setPhotoq(I.photoq().filter(function (x) { return x !== p; })); I.idbDel(p); }
  function viewPhoto(path, kind) {
    I.photoUrl(path).then(function (u) {
      J.sheet('<div class="photo-full">' + (u ? '<img src="' + esc(u) + '" alt="תמונה">' : '<p class="muted">התמונה לא זמינה כרגע.</p>') + '</div>' +
        (kind && MF ? '<button class="btn btn-ghost" id="phDel">🗑️ הסר תמונה</button>' : ''));
      var d = $('phDel'); if (d) d.onclick = function () {
        var dd = MF.row.data;
        if (kind === 'receipt') dd.receipt = (dd.receipt || []).filter(function (p) { return p !== path; });
        else dd.photos = (dd.photos || []).filter(function (p) { return p.p !== path; });
        dropPhoto(path); persist(); J.closeSheet(); renderBody();
      };
    });
  }

  // ---------- discreet mode: dark, minimal, only times, photo and a quick note ----------
  function discreet() {
    if (!MF) return;
    J.closeSheet();
    var old = $('disc'); if (old) old.remove();
    var el = document.createElement('div'); el.id = 'disc'; el.className = 'disc'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'מצב דיסקרטי');
    document.body.appendChild(el); document.body.classList.add('in-disc');
    drawDisc();
  }
  function drawDisc() {
    var el = $('disc'); if (!el || !MF) return;
    var d = MF.row.data, t = d.times;
    el.innerHTML = '<div class="disc-top"><span>🕶️</span><button class="disc-exit" id="dExit">יצאתי, למילוי ←</button></div>' +
      '<div class="disc-grid">' + tlist(MF.row).map(function (x) {
        return '<button class="disc-t' + (t[x.id] ? ' on' : '') + '" data-dt="' + x.id + '"><b>' + esc(x.label) + '</b><span>' + (t[x.id] ? hmOf(t[x.id]) : '·') + '</span></button>';
      }).join('') + '</div>' +
      '<div class="disc-bar">' + (MF.guest ? '' : '<label class="disc-b" aria-label="צילום">📷<i>' + ((d.photos || []).length || '') + '</i><input type="file" accept="image/*" capture="environment" id="dCam" hidden></label>') +
      '<button class="disc-b" id="dNote" aria-label="הערה מהירה">📝<i>' + ((d.quick || []).length || '') + '</i></button></div>' +
      '<div class="disc-note" id="dNoteBox" hidden><textarea id="dNoteIn" rows="3" placeholder="הערה קצרה"></textarea><div class="mrow2"><button class="disc-b wide" id="dNoteOk">שמירה</button><button class="disc-b wide" id="dNoteNo">ביטול</button></div></div>';
    $('dExit').onclick = closeDisc;
    el.querySelectorAll('[data-dt]').forEach(function (b) { b.onclick = function () { tapTime(b.dataset.dt, drawDisc); }; });
    var cam = $('dCam'); if (cam) cam.onchange = function () { if (cam.files && cam.files[0]) addPhoto(cam.files[0], 'visit', drawDisc); cam.value = ''; };
    $('dNote').onclick = function () { $('dNoteBox').hidden = false; $('dNoteIn').focus(); };
    $('dNoteNo').onclick = function () { $('dNoteBox').hidden = true; };
    $('dNoteOk').onclick = function () {
      var v = $('dNoteIn').value.trim(); if (!v) { $('dNoteBox').hidden = true; return; }
      (d.quick = d.quick || []).push({ t: new Date().toISOString(), text: v }); persist(); toast('📝 נשמר'); drawDisc();
    };
  }
  function closeDisc() {
    var el = $('disc'); if (el) el.remove(); document.body.classList.remove('in-disc');
    if (MF) { var i = steps(MF.row).findIndex(function (s) { return s.id === 'arrive'; }); if (MF.step < 2 && i > 0) MF.step = i; MF.row.data.last_step = MF.step; persist(); renderForm(); window.scrollTo(0, 0); }
  }

  // ---------- finish (internal) ----------
  function openFinish() {
    var row = MF.row, res = compute(row), c = cols(row);
    var missing = res.total - res.answered;
    J.sheet('<h3>סיום ביקור לקוח סמוי</h3>' +
      '<div class="bigscore t-' + tone(res.score10, c) + '"><b>' + fmt1(res.score10) + '</b><span>מתוך 10 · נבדק ' + Math.round(res.coverage) + '%</span></div>' +
      (missing ? '<div class="notice">' + missing + ' סעיפים בלי תשובה.</div>' : '<div class="notice ok">כל הסעיפים נענו 👏</div>') +
      (res.mismatches ? '<div class="notice bad">❗ ' + mmText(res.mismatches) + ' לספרייה.</div>' : '') +
      '<div class="stack"><button class="btn btn-primary" id="fDone">💾 סיום ושמירה</button>' +
      '<button class="btn btn-line" id="fPart">⏹️ סגירה בלי להשלים</button>' +
      '<button class="btn btn-ghost" id="fCont">המשיכו למלא</button></div>');
    $('fCont').onclick = J.closeSheet;
    $('fDone').onclick = function () {
      if (res.score10 == null) { toast('עוד לא נענה אף סעיף'); return; }
      if (missing) { partial(row, true); return; }
      finish(row, 'done', null);
    };
    $('fPart').onclick = function () { partial(row, false); };
  }
  function partial(row, fromDone) {
    var res = compute(row);
    J.sheet('<h3>⏹️ סגירה חלקית</h3>' +
      (fromDone ? '<p class="muted">נשארו ' + (res.total - res.answered) + ' סעיפים בלי תשובה, אז הביקור יישמר כחלקי.</p>' : '') +
      (res.not_representative ? '<div class="notice">נבדק ' + Math.round(res.coverage) + '%, פחות מ-' + I.minCov() + '%. הביקור יסומן "לא מייצג" ולא ייכנס לממוצעים.</div>' : '') +
      '<div class="lbl">למה סוגרים?</div><div class="chips" id="rsn">' + I.REASONS.map(function (r) { return '<button class="chip" data-r="' + r + '">' + r + '</button>'; }).join('') + '</div>' +
      '<div class="stack"><button class="btn btn-ghost" id="pBack">חזרה לטופס</button></div>');
    document.querySelectorAll('#rsn .chip').forEach(function (c) { c.onclick = function () { finish(row, 'partial', c.dataset.r); }; });
    $('pBack').onclick = J.closeSheet;
  }
  function finish(row, status, reason) {
    var res = compute(row);
    row.status = status; row.partial_reason = reason; row.not_representative = res.not_representative;
    I.finishing(row);
    save(row);
    J.closeSheet(); MF = null; closeDiscQuiet();
    toast(status === 'done' ? 'הביקור נשמר' : 'נשמר כביקור חלקי');
    J.go('report', row.id, 'replace');
  }
  function closeDiscQuiet() { var el = $('disc'); if (el) el.remove(); document.body.classList.remove('in-disc'); }

  // ---------- list pill ----------
  function pill(a) {
    var s = a.result && a.result.score10, mm = a.result && a.result.mismatches;
    return '<span class="pills">' + (a.status === 'partial' ? '<span class="pill pill-warn">חלקית</span>' : '') +
      (a.not_representative ? '<span class="pill">לא מייצגת</span>' : '') + (mm ? '<span class="pill pill-bad">❗' + mm + '</span>' : '') +
      '<span class="score-chip t-' + tone(s, cols(a)) + '">' + fmt1(s) + '</span></span>';
  }

  // ---------- report ----------
  function report(m, a) {
    MF = null; closeDiscQuiet();
    var res = a.result && a.result.stages ? a.result : compute(a), d = a.data || {}, c = cols(a), s = res.score10, v = d.visit || {};
    var ins = insights(a), sn = snap(a), t = d.times || {};
    var photos = [];
    (d.receipt || []).forEach(function (p) { photos.push({ p: p, label: '🧾 החשבון' }); });
    (d.photos || []).forEach(function (p) { photos.push({ p: p.p, label: hmOf(p.t) }); });
    var bill = d.bill || [], mm = bill.filter(mismatch).length;
    var beer = stages(a).find(function (x) { return x.id === 'beer'; });
    var who = isExt(a) ? 'לקוח סמוי מבחוץ' + (d.guest_name ? ' · ' + d.guest_name : '') + (d.link_label ? ' · ' + d.link_label : '') : (d.auditor || '');
    m.innerHTML = '<div class="fhead"><button class="icon-btn" id="rBack" aria-label="חזרה">→</button><div class="ft"><b>🕵️ לקוח סמוי · ' + esc(J.branchName(a.branch_id)) + '</b><small>' +
      esc(visitWhen(a)) + '</small></div></div>' +
      '<div class="bigscore t-' + tone(s, c) + '"><b>' + fmt1(s) + '</b><span>מתוך 10 · נבדק ' + Math.round(res.coverage || 0) + '%</span></div>' +
      '<div class="tags">' + (a.status === 'partial' ? '<span class="pill pill-warn">⏹️ חלקית' + (a.partial_reason ? ' · ' + esc(a.partial_reason) : '') + '</span>' : '<span class="pill pill-ok">הושלמה</span>') +
      (a.not_representative ? '<span class="pill">לא מייצגת · לא נכנסת לממוצעים</span>' : '') + (isExt(a) ? '<span class="pill">🔗 מבחוץ</span>' : '') +
      (mm ? '<span class="pill pill-bad">❗ ' + mmText(mm) + '</span>' : '') + '</div>' +
      '<div class="kv card"><div>מבקר: <b>' + esc(who) + '</b></div>' +
      '<div>' + esc([v.guests ? v.guests + ' סועדים' : '', v.seat, v.table ? 'שולחן ' + v.table : ''].filter(Boolean).join(' · ') || 'פרטי ביקור לא מולאו') + '</div>' +
      (v.waiter ? '<div>איש שירות: <b>' + esc(v.waiter) + '</b></div>' : '') + (d.bill_total != null ? '<div>סכום החשבון: <b>' + money(d.bill_total) + '</b></div>' : '') +
      (d.summary && d.summary.text ? '<div>📝 <b>' + esc(d.summary.text) + '</b></div>' : '') + '</div>' +
      '<div id="xBar"></div>' +
      '<div class="card tldr"><div class="lbl">💪 חוזקות</div>' + (ins.good.length ? '<ul>' + ins.good.slice(0, 3).map(function (x) { return '<li>' + esc(x.t) + ' · <b>' + fmt1(x.s) + '</b></li>'; }).join('') + '</ul>' : '<p class="muted small">אין שלב עם ציון גבוה.</p>') +
      '<div class="lbl">🎯 לשיפור</div>' + (ins.bad.length ? '<ul>' + ins.bad.slice(0, 3).map(function (x) { return '<li>' + esc(x.t) + (x.note ? ' · <span class="muted">' + esc(x.note) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="muted small">לא נמצאו נקודות חלשות.</p>') + '</div>' +
      summaryCard(d) +
      '<h3 class="sec">ציון לכל שלב</h3><div class="mbars">' + stages(a).filter(function (x) { return res.stages[x.id]; }).map(function (x) {
        var y = res.stages[x.id];
        return '<div class="mbar"><span class="mn">' + esc(x.icon + ' ' + x.name) + '</span><span class="mt"><i class="b-' + tone(y.score, c) + '" style="width:' + (y.score == null ? 0 : y.score * 10) + '%"></i></span><b>' + (y.partial ? 'חלקי' : fmt1(y.score)) + '</b></div>';
      }).join('') + '</div>' +
      '<h3 class="sec">⏱️ ציר זמן</h3>' + timeline(a) +
      (beer ? '<h3 class="sec">🍺 בירה ובר</h3><div class="card">' + (sn.beer_q ? '<div class="bq"><div class="lbl">שאלת הבירה</div><b>"' + esc(sn.beer_q.q) + '"</b><p class="muted small">' + esc(sn.beer_q.key) + '</p></div>' : '') +
        '<ul class="ans">' + beer.items.map(ansLi(d)).join('') + '</ul></div>' : '') +
      '<h3 class="sec">🏷️ בדיקת מחירים</h3>' + (bill.length ? priceTable(bill, true) + (mm ? '<p class="small bad-t">❗ ' + (mm === 1 ? 'פריט אחד' : mm + ' פריטים') + ' במחיר שונה מהספרייה. לבדוק אם הספרייה מעודכנת או שהסניף גובה אחרת.</p>' : '<p class="small muted">כל המחירים שנבדקו תואמים לספרייה.</p>') : '<p class="muted small">לא נרשמו פריטים מהחשבון.</p>') +
      (bill.some(function (x) { return x.rate; }) ? '<h3 class="sec">🍽️ מנות</h3><div class="list">' + bill.filter(function (x) { return x.rate; }).map(function (x) {
        var s5 = (res.dishes || {})[x.id], r = x.r || {};
        return '<div class="item col"><div class="rowx"><div class="t"><b>' + esc(x.name) + '</b></div><span class="score-chip t-' + (s5 == null ? 'none' : tone5(s5)) + '">' + fmt1(s5) + '<small class="of5">/5</small></span></div>' +
          '<div class="cgrid">' + foodCrit(a).map(function (k) { var vv = r[k.id]; return '<span class="cg' + (typeof vv === 'number' && vv <= 3 ? ' weak' : '') + '">' + esc(k.label) + ' <b>' + (typeof vv === 'number' ? vv : '–') + '</b></span>'; }).join('') + '</div>' +
          (x.note ? '<p class="muted small">📝 ' + esc(x.note) + '</p>' : '') + '</div>';
      }).join('') + '</div>' : '') +
      '<h3 class="sec">פירוט לפי שלב</h3><div class="list">' + stages(a).filter(function (x) { return x.items.length && x.id !== 'beer'; }).map(function (x) {
        var y = res.stages[x.id] || {};
        return '<details class="item col"><summary><b>' + esc(x.icon + ' ' + x.name) + '</b> · ' + (y.partial ? 'חלקי' : fmt1(y.score)) + '</summary><ul class="ans">' + x.items.map(ansLi(d)).join('') + '</ul></details>';
      }).join('') + '</div>' +
      (ins.bad.length ? '<h3 class="sec">📌 המלצות לפעולה</h3><div class="list">' + ins.bad.map(function (x) { return '<div class="item"><div class="t"><b>' + esc(x.t) + '</b><small>' + esc(x.st.icon + ' ' + x.st.name) + (x.note ? ' · ' + esc(x.note) : '') + '</small></div></div>'; }).join('') + '</div>' : '') +
      ((d.quick || []).length ? '<h3 class="sec">📝 הערות מהביקור</h3><div class="list">' + d.quick.map(function (q) { return '<div class="item"><div class="t"><b>' + esc(q.text) + '</b><small>' + hmOf(q.t) + '</small></div></div>'; }).join('') + '</div>' : '') +
      (photos.length ? '<h3 class="sec">תמונות (' + photos.length + ')</h3><div class="pgrid">' + photos.map(function (x) { return '<figure><img class="thumb" data-path="' + esc(x.p) + '" alt="' + esc(x.label) + '"><figcaption>' + esc(x.label) + '</figcaption></figure>'; }).join('') + '</div>' : '') +
      '<p class="muted small center">ציון לקוח סמוי נפרד מציון הסניף ולא נכנס אליו.</p><div id="xFoot"></div>';
    $('rBack').onclick = function () { J.back('home'); };
    if (window.JEMS_EXPORT) window.JEMS_EXPORT.mount(m, a);
    I.loadThumbs(m);
    m.querySelectorAll('.thumb').forEach(function (th) { th.onclick = function () { viewPhoto(th.dataset.path, null); }; });
  }
  function visitWhen(a) {
    var v = (a.data || {}).visit || {};
    var dt = v.date ? v.date.split('-').reverse().join('/') : I.dmy(a.started_at);
    return dt + ' · ' + (v.time || I.hm(a.started_at));
  }
  function ansLi(d) {
    return function (it) {
      var rec = (d.items || {})[it.id] || {}, v = rec.v, sc = val(it, v);
      var a = v == null ? '<span class="muted">–</span>' : v === 'na' ? '<span class="muted">לא רלוונטי</span>' : it.kind === 'yn' ? (v === 'yes' ? '<b class="ok-t">✓ כן</b>' : '<b class="bad-t">✗ לא</b>') : '<b class="' + (sc >= 6 ? 'ok-t' : 'bad-t') + '">' + v + '/5</b>';
      return '<li><span>' + esc(it.label) + '</span>' + a + (rec.note ? '<small>📝 ' + esc(rec.note) + '</small>' : '') + '</li>';
    };
  }
  function summaryCard(d) {
    var s = d.summary || {}; if (s.impression == null && !s.ret && s.nps == null) return '';
    return '<div class="stat-row">' + (s.impression != null ? '<div class="stat"><div class="n gold">' + s.impression + '</div><div class="l">רושם כללי</div></div>' : '') +
      (s.ret ? '<div class="stat"><div class="n">' + (s.ret === 'yes' ? '✓' : '✗') + '</div><div class="l">הייתי חוזר</div></div>' : '') +
      (s.nps != null ? '<div class="stat"><div class="n">' + s.nps + '</div><div class="l">הייתי ממליץ</div></div>' : '') + '</div>';
  }
  function timeline(a) {
    var t = (a.data || {}).times || {}, lst = tlist(a).filter(function (x) { return t[x.id]; });
    if (!lst.length) return '<p class="muted small">לא נרשמו זמנים.</p>';
    lst.sort(function (p, q) { return t[p.id] < t[q.id] ? -1 : 1; });
    var first = new Date(t[lst[0].id]);
    return '<div class="tl">' + lst.map(function (x) { var mn = Math.round((new Date(t[x.id]) - first) / 60000); return '<div><b>' + hmOf(t[x.id]) + '</b><span>' + esc(x.label) + '</span><small>' + (mn ? '+' + mn + ' דק\'' : '') + '</small></div>'; }).join('') + '</div>' + gapsHtml(a);
  }
  function waText(a) {
    var res = a.result && a.result.stages ? a.result : compute(a), d = a.data || {}, c = cols(a), s = res.score10, ins = insights(a), t = d.times || {};
    var L = [
      "🕵️ *ג'מס · לקוח סמוי*",
      '📍 ' + J.branchName(a.branch_id),
      '🗓️ ' + visitWhen(a),
      '👤 ' + (isExt(a) ? 'לקוח סמוי מבחוץ' : 'מבקר: ' + (d.auditor || '')),
      '',
      '*ציון: ' + fmt1(s) + '/10* ' + emo(s, c) + (res.coverage != null && res.coverage < 100 ? ' · נבדק ' + Math.round(res.coverage) + '%' : '')
    ];
    if (a.status === 'partial') L.push('⏹️ נסגר חלקית' + (a.partial_reason ? ': ' + a.partial_reason : ''));
    if (ins.good.length) { L.push('', '💪 *חוזקות*'); ins.good.slice(0, 3).forEach(function (x) { L.push('• ' + x.t + ' ' + fmt1(x.s)); }); }
    if (ins.bad.length) { L.push('', '🎯 *לשיפור*'); ins.bad.slice(0, 3).forEach(function (x) { L.push('• ' + x.t + (x.note ? ' (' + x.note + ')' : '')); }); }
    L.push('', '*לפי שלב*');
    stages(a).forEach(function (x) { var y = res.stages[x.id]; if (y) L.push(emo(y.partial ? null : y.score, c) + ' ' + x.name + ' ' + (y.partial ? 'חלקי' : fmt1(y.score))); });
    var gs = (snap(a).gaps || []).map(function (g) { return { l: g.label, m: gapMin(t, g) }; }).filter(function (x) { return x.m != null && x.m >= 0; });
    if (gs.length) { L.push('', '⏱️ *זמנים*'); gs.forEach(function (x) { L.push(x.l + ': ' + x.m + ' דק\''); }); }
    var mm = (d.bill || []).filter(mismatch);
    if (mm.length) { L.push('', '❗ *מחירים לא תואמים*'); mm.forEach(function (x) { L.push(x.name + ': שולם ' + money(x.paid) + ', בספרייה ' + money(x.lib_price)); }); }
    var sm = d.summary || {};
    if (sm.impression != null || sm.ret || sm.nps != null) L.push('', [sm.impression != null ? 'רושם ' + sm.impression + '/10' : '', sm.ret ? (sm.ret === 'yes' ? 'הייתי חוזר' : 'לא הייתי חוזר') : '', sm.nps != null ? 'ממליץ ' + sm.nps + '/10' : ''].filter(Boolean).join(' · '));
    if (sm.text) L.push('📝 ' + sm.text);
    L.push('', '_כן = 10, לא = 1, דירוג 1 עד 5 מומר ל-1 עד 10 · 🟢 ' + c.green + ' ומעלה · 🟡 ' + c.yellow + ' עד ' + fmt1(c.green - 0.1) + ' · 🔴 מתחת ל-' + c.yellow + '_', '', I.SIG);
    return L.join('\n');
  }

  // ---------- invite links (super admin) ----------
  // stage 6a: the link goes to guest.html, which has its own neutral WhatsApp card, then on to #m/<token>
  function linkUrl(tk) { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'guest.html?t=' + tk; }
  function linkState(l) {
    var t = todayStr();
    if (l.used_at) return { k: 'used', t: '✓ נשלח ' + I.dm(l.used_at) };
    if (t > l.valid_to) return { k: 'exp', t: 'פג תוקף' };
    if (t < l.valid_from) return { k: 'wait', t: 'מתחיל ' + I.dm(l.valid_from) };
    return { k: 'live', t: 'פעיל עד ' + I.dm(l.valid_to) };
  }
  function viewLinks(m) {
    MF = null;
    if (!J.isAdmin()) { J.go('home'); return; }
    m.innerHTML = '<div class="fhead"><button class="icon-btn" id="lBack" aria-label="חזרה">→</button><div class="ft"><b>🕵️ קישורי לקוח סמוי</b><small>קישור חד-פעמי לסניף ולטווח תאריכים</small></div>' +
      '<button class="btn btn-sm" id="lNew">＋ קישור</button></div><div id="lkList"><div class="loading"><span class="spin"></span></div></div>';
    $('lBack').onclick = function () { J.back('settings'); };
    $('lNew').onclick = newLink;
    sb.from('mystery_links').select('*').order('created_at', { ascending: false }).limit(100).then(function (r) {
      var el = $('lkList'); if (!el) return;
      if (r.error) { el.innerHTML = J.emptyBox('📡', 'לא הצלחנו לטעון', 'בדקו חיבור לרשת ונסו שוב.', '', ''); return; }
      var rows = r.data || [];
      if (!rows.length) { el.innerHTML = J.emptyBox('🔗', 'עוד אין קישורים', 'צרו קישור, שלחו אותו למבקר מבחוץ, והוא ימלא את הטופס מהטלפון. בלי חשבון ובלי ציון.', '＋ קישור לקוח סמוי', 'lNew2'); $('lNew2').onclick = newLink; return; }
      el.innerHTML = '<div class="list">' + rows.map(function (l) {
        var s = linkState(l);
        return '<div class="item col"><div class="rowx"><div class="t"><b>' + esc(J.branchName(l.branch_id)) + (l.label ? ' · ' + esc(l.label) : '') + '</b><small>' + I.dm(l.valid_from) + ' עד ' + I.dm(l.valid_to) + '</small></div>' +
          '<span class="pill' + (s.k === 'live' ? ' pill-ok' : s.k === 'used' ? '' : ' pill-warn') + '">' + s.t + '</span></div>' +
          '<div class="row3">' + (l.used_at ? (l.audit_id ? '<button class="btn btn-sm" data-rep="' + l.audit_id + '">📄 לדוח</button>' : '') :
            '<button class="btn btn-sm" data-cp="' + l.token + '">📋 העתקה</button><a class="btn btn-sm btn-line" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(inviteText(l)) + '">💬 וואטסאפ</a>' +
            '<button class="btn btn-sm btn-ghost" data-rm="' + l.id + '">🗑️ ביטול</button>') + '</div></div>';
      }).join('') + '</div>';
      el.querySelectorAll('[data-cp]').forEach(function (b) { b.onclick = function () { I.copy(linkUrl(b.dataset.cp)); }; });
      el.querySelectorAll('[data-rep]').forEach(function (b) { b.onclick = function () { J.go('report', b.dataset.rep); }; });
      el.querySelectorAll('[data-rm]').forEach(function (b) {
        b.onclick = function () {
          J.sheet('<h3>לבטל את הקישור?</h3><p class="muted">מי שקיבל אותו לא יוכל למלא את הטופס.</p><div class="stack"><button class="btn btn-danger" id="yRm">🗑️ ביטול קישור</button><button class="btn btn-ghost" id="nRm">חזרה</button></div>');
          $('nRm').onclick = J.closeSheet;
          $('yRm').onclick = function () { sb.from('mystery_links').delete().eq('id', b.dataset.rm).is('used_at', null).then(function (r) { J.closeSheet(); toast(r.error ? 'הביטול לא הצליח' : 'הקישור בוטל'); viewLinks(main()); }); };
        };
      });
    });
  }
  function inviteText(l) {
    return "שלום! מצורף קישור לביקור לקוח סמוי בג'מס " + J.branchName(l.branch_id) + ', בין ' + I.dm(l.valid_from) + ' ל-' + I.dm(l.valid_to) + '.\n' +
      'פתחו את הקישור לפני הביקור, כדי לראות על מה לשים לב. הטופס נשמר בטלפון עד השליחה, ואפשר לשלוח פעם אחת.\n' + linkUrl(l.token);
  }
  function newLink() {
    var bs = S.branches, bid = bs.length === 1 ? bs[0].id : null;
    var to = new Date(); to.setDate(to.getDate() + 14);
    var toS = to.getFullYear() + '-' + pad(to.getMonth() + 1) + '-' + pad(to.getDate());
    J.sheet('<h3>＋ קישור לקוח סמוי</h3><div class="lbl">סניף</div><div class="chips" id="nlBr">' + bs.map(function (b) { return '<button class="chip' + (b.id === bid ? ' on' : '') + '" data-b="' + b.id + '">' + esc(b.name) + '</button>'; }).join('') + '</div>' +
      '<div class="mrow2"><label class="field"><span>מתאריך</span><input class="input" type="date" id="nlFrom" value="' + todayStr() + '"></label><label class="field"><span>עד תאריך</span><input class="input" type="date" id="nlTo" value="' + toS + '"></label></div>' +
      '<label class="field"><span>למי</span><input class="input" id="nlLabel" placeholder="לא חובה, למשל: דנה מהשכונה"></label>' +
      '<div class="stack"><button class="btn btn-primary" id="nlOk">🔗 יצירת קישור</button></div><div id="nlOut"></div>');
    document.querySelectorAll('#nlBr .chip').forEach(function (c) { c.onclick = function () { bid = c.dataset.b; document.querySelectorAll('#nlBr .chip').forEach(function (x) { x.classList.toggle('on', x === c); }); }; });
    $('nlOk').onclick = function () {
      var f = $('nlFrom').value, t = $('nlTo').value;
      if (!bid) { toast('בחרו סניף'); return; }
      if (!f || !t || t < f) { toast('תאריך הסיום לפני תאריך ההתחלה'); return; }
      if (!navigator.onLine) { toast('אין קליטה. יצירת קישור דורשת חיבור.'); return; }
      var btn = this; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> יוצר…';
      sb.from('mystery_links').insert({ branch_id: bid, valid_from: f, valid_to: t, label: $('nlLabel').value.trim() || null, created_by: I.uid() }).select().single().then(function (r) {
        if (r.error || !r.data) { btn.disabled = false; btn.textContent = '🔗 יצירת קישור'; toast('היצירה לא הצליחה. נסו שוב.'); return; }
        var l = r.data, u = linkUrl(l.token);
        btn.remove();
        $('nlOut').innerHTML = '<div class="notice ok">הקישור מוכן. הוא נסגר אחרי שליחה אחת.</div><div class="linkbox ltr">' + esc(u) + '</div>' +
          '<div class="stack"><button class="btn btn-primary" id="nlCp">📋 העתקת קישור</button><a class="btn btn-line" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(inviteText(l)) + '">💬 שליחה בוואטסאפ</a></div>';
        $('nlCp').onclick = function () { I.copy(u); };
        if (J.state.tab === 'mlinks') viewLinks(main());
      });
    };
  }

  // ---------- the guest page: #m/<token>, no account, no score ----------
  function gKey(tk) { return 'jems-mg-' + tk; }
  function gGet(tk) { try { return JSON.parse(localStorage.getItem(gKey(tk))); } catch (e) { return null; } }
  function gSet(tk, v) { try { localStorage.setItem(gKey(tk), JSON.stringify(v)); return true; } catch (e) { toast('הזיכרון בטלפון מלא'); return false; } }
  var GUEST = null;
  function guestShell(inner) {
    var t = document.documentElement.dataset.theme;
    document.getElementById('app').innerHTML = '<header class="topbar"><span class="topmark"><img class="ink ink-dark sun" src="icons/sun-dark-ink.png" alt="JEM\'S"><img class="ink ink-light sun" src="icons/sun-light-ink.png" alt="" aria-hidden="true"></span>' +
      '<div class="who"><b>לקוח סמוי</b><small>JEM\'S Beer Factory</small></div>' +
      '<button class="icon-btn" id="themeBtn" aria-label="' + (t === 'light' ? 'מעבר למצב לילה' : 'מעבר למצב יום') + '">' + (t === 'light' ? '🌙' : '☀️') + '</button></header><main id="main" class="guest">' + inner + '</main>';
  }
  function guestMsg(ico, title, text) { guestShell(J.emptyBox(ico, title, text, '', '')); }
  function guest(token) {
    if (GUEST === token) return; GUEST = token;
    document.body.classList.add('in-form');
    guestShell('<div class="loading"><span class="spin"></span></div>');
    var saved = gGet(token);
    if (saved && saved.sent) { guestMsg('🙏', 'תודה, הטופס נשלח', 'קיבלנו את המשוב. אפשר לסגור את הדף.'); return; }
    var go = function (f) {
      var row = saved && saved.row;
      if (!row) {
        var t = f.template || {};
        row = { id: 'guest', branch_id: f.branch_id, type: 'mystery', started_at: new Date().toISOString(), dept_snap: buildSnap(t, f.beer_q), data: emptyData('external', '') };
      }
      var keep = function (r) { gSet(token, { form: f, row: r }); };
      keep(row);
      MF = { row: row, step: Math.min(row.data.last_step || 0, steps(row).length - 1), guest: true, token: token, lib: f.dishes || [], branchName: f.branch_name, put: keep, validTo: f.valid_to };
      renderForm();
      if (!row.data.disc_offered) { row.data.disc_offered = true; keep(row); guestIntro(f); }
    };
    if (!navigator.onLine && saved && saved.form) { go(saved.form); return; }
    sb.rpc('mystery_form', { p_token: token }).then(function (r) {
      if (r.error) { if (saved && saved.form) { go(saved.form); return; } guestMsg('📡', 'לא הצלחנו לטעון', 'בדקו חיבור לרשת ורעננו את הדף.'); GUEST = null; return; }
      var f = r.data || {};
      if (f.error) { gErr(f); return; }
      go(f);
    }, function () { if (saved && saved.form) go(saved.form); else { guestMsg('📡', 'אין חיבור', 'בדקו חיבור לרשת ורעננו את הדף.'); GUEST = null; } });
  }
  function gErr(f) {
    var m = { used: ['✅', 'הטופס כבר נשלח', 'הקישור הזה כבר שימש לשליחה, ולכן הוא סגור. תודה!'],
      expired: ['⌛', 'פג תוקף הקישור', 'הקישור היה בתוקף עד ' + (f.valid_to ? f.valid_to.split('-').reverse().join('/') : '') + '. בקשו קישור חדש ממי ששלח לכם.'],
      not_yet: ['🗓️', 'הקישור עוד לא פעיל', 'אפשר למלא החל מ-' + (f.valid_from ? f.valid_from.split('-').reverse().join('/') : '') + '.'],
      not_found: ['🔍', 'הקישור לא נמצא', 'אולי הוא בוטל, או שחסר בו חלק. בקשו קישור חדש.'] }[f.error] || ['⚠️', 'משהו השתבש', 'נסו שוב מאוחר יותר.'];
    guestMsg(m[0], m[1], m[2]);
  }
  function guestIntro(f) {
    J.sheet('<h3>🕵️ ביקור לקוח סמוי · ' + esc(f.branch_name || '') + '</h3>' +
      '<p class="muted">תודה שעזרתם לנו! בקרו כמו אורחים רגילים, בלי להזדהות. בזמן הביקור אפשר לעבור למצב דיסקרטי: מסך כהה, רק זמנים והערה מהירה. את השאר ממלאים אחרי היציאה.</p>' +
      '<p class="muted small">בתוקף עד ' + esc((f.valid_to || '').split('-').reverse().join('/')) + '. הטופס נשמר בטלפון ונשלח פעם אחת.</p>' +
      '<div class="stack"><button class="btn btn-primary" id="gGo">🕶️ התחלה במצב דיסקרטי</button><button class="btn btn-ghost" id="gNo">קודם אקרא את הטופס</button></div>');
    $('gGo').onclick = function () { J.closeSheet(); discreet(); };
    $('gNo').onclick = J.closeSheet;
  }
  function guestSend() {
    var row = MF.row, res = compute(row);
    var missing = res.total - res.answered;
    J.sheet('<h3>📨 לשלוח את הטופס?</h3>' + (missing ? '<div class="notice">' + missing + ' סעיפים בלי תשובה. אפשר לחזור ולהשלים, או לשלוח כמו שזה.</div>' : '<div class="notice ok">כל הסעיפים נענו 👏</div>') +
      '<p class="muted">אחרי השליחה אי אפשר לערוך, והקישור נסגר.</p><div class="stack"><button class="btn btn-primary" id="gSend">📨 שליחה</button><button class="btn btn-ghost" id="gBack">חזרה לטופס</button></div>');
    $('gBack').onclick = J.closeSheet;
    $('gSend').onclick = function () {
      if (!navigator.onLine) { toast('אין קליטה. הטופס שמור בטלפון, שלחו כשתחזור הקליטה.'); return; }
      var btn = this; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> שולחים…';
      var r2 = I.clone(row); packResult(r2);
      var payload = { data: r2.data, dept_snap: r2.dept_snap, result: r2.result, coverage: r2.coverage, not_representative: res.not_representative, started_at: r2.started_at };
      delete payload.data.disc_offered; delete payload.data.last_step;
      sb.rpc('submit_mystery', { p_token: MF.token, p_payload: payload }).then(function (r) {
        var out = r.data || {};
        if (r.error || out.error) {
          btn.disabled = false; btn.textContent = '📨 שליחה';
          if (out.error === 'used') { gSet(MF.token, { sent: true }); J.closeSheet(); gErr(out); return; }
          if (out.error === 'expired') { J.closeSheet(); gErr({ error: 'expired', valid_to: MF.validTo }); return; }
          toast('השליחה לא הצליחה. הטופס שמור, נסו שוב.'); return;
        }
        var tk = MF.token; gSet(tk, { sent: true }); J.closeSheet(); MF = null; closeDiscQuiet();
        guestMsg('🙏', 'תודה, הטופס נשלח', 'קיבלנו את המשוב. אפשר לסגור את הדף.');
      }, function () { btn.disabled = false; btn.textContent = '📨 שליחה'; toast('השליחה לא הצליחה. נסו שוב.'); });
    };
  }

  A.views.mlinks = viewLinks;
  window.JEMS_MYSTERY = {
    start: start, form: form, save: save, compute: compute, report: report, pill: pill, partial: partial, summaryLine: summaryLine, guest: guest,
    leave: function () { MF = null; closeDiscQuiet(); },
    // exposed for tests
    _waText: waText, _insights: insights
  };
})();
