/* ביקור סניף · JEM'S · 2.0 · שלב 5א: היסטוריה ומגמות */
(function () {
  'use strict';
  var J = window.JEMS, A = window.JEMS_AUDIT, I = A._i, sb = J.sb, S = J.state, esc = J.esc;
  var DAY = 864e5;
  function $(id) { return document.getElementById(id); }
  function main() { return $('main'); }
  function r1(x) { return Math.round(x * 10) / 10; }
  function fmt1(x) { return (x == null || isNaN(x)) ? '–' : Number(x).toFixed(1); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dm(t) { var d = new Date(t); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); }
  function avg(a) { return a.length ? r1(a.reduce(function (p, q) { return p + q; }, 0) / a.length) : null; }
  function money(v) { return v == null || v === '' ? '' : '₪' + Number(v).toLocaleString('he-IL'); }
  // network manager sees every branch, but no mystery (visibleTypes)
  function canSeeAll() { return J.isAdmin() || J.has('exec_viewer') || J.has('network_manager'); }
  var HEB_MONTHS = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];

  // ---------- scores: each type keeps its own scale ----------
  function scale(type) { return type === 'tasting' ? 5 : 10; }
  function scoreOf(a) {
    var r = a.result || {};
    if (a.type === 'tasting') return r.score5 != null ? Number(r.score5) : null;
    if (a.type === 'mystery') return r.score10 != null ? Number(r.score10) : null;
    return r.overall != null ? Number(r.overall) : null;
  }
  function colorsFor(type) {
    if (type === 'tasting') return (S.tasting && S.tasting.colors) || { green: 4, yellow: 3 };
    if (type === 'mystery') return (S.mystery && S.mystery.colors) || { green: 8, yellow: 6 };
    return (S.general && S.general.colors) || { green: 8, yellow: 6 };
  }
  function tone(s, type) { if (s == null) return 'none'; var c = colorsFor(type); return s >= c.green ? 'green' : s >= c.yellow ? 'yellow' : 'red'; }
  function chip(s, type) { return '<span class="score-chip t-' + tone(s, type) + '">' + fmt1(s) + (type === 'tasting' && s != null ? '<small class="of5">/5</small>' : '') + '</span>'; }
  function delta(cur, prev) {
    if (cur == null || prev == null) return '';
    var d = r1(cur - prev);
    if (d === 0) return '<span class="dl">＝</span>';
    return '<span class="dl ' + (d > 0 ? 'up' : 'down') + '">' + (d > 0 ? '▲' : '▼') + Math.abs(d).toFixed(1) + '</span>';
  }
  // same rule as audit.js: temperature is judged by the limits saved in the audit snapshot
  function itemResult(item, rec) {
    if (!rec) return null;
    if (rec.r === 'na') return 'na';
    if (item.kind === 'temp') {
      if (rec.v === '' || rec.v == null || isNaN(rec.v)) return null;
      var v = Number(rec.v);
      if (item.max != null && item.max !== '' && v > Number(item.max)) return 'bad';
      if (item.min != null && item.min !== '' && v < Number(item.min)) return 'bad';
      return 'ok';
    }
    return rec.r === 'ok' || rec.r === 'bad' ? rec.r : null;
  }
  function visibleTypes() {
    if (J.isAdmin() || J.has('exec_viewer') || J.has('auditor')) return ['full', 'quick', 'tasting', 'mystery'];
    var t = [];
    if (J.has('branch_manager') || J.has('network_manager')) t.push('full', 'quick', 'tasting');
    if (J.has('mystery_internal')) t.push('mystery');
    return t;
  }

  // =====================================================================
  // HISTORY
  // =====================================================================
  var PAGE = 30;
  var H = { branch: '', type: '', from: '', to: '', auditor: '', q: '', partial: true, open: false, rows: [], done: false, loading: false, seq: 0, auditors: null };
  function activeFilters() { return [H.branch, H.type, H.from, H.to, H.auditor].filter(Boolean).length + (H.partial ? 0 : 1); }

  function viewHistory(m) {
    if (!S.roles.length) { m.innerHTML = '<h2 class="page">היסטוריה</h2>' + J.noRoleBox(); return; }
    var types = visibleTypes();
    var n = activeFilters();
    m.innerHTML = '<h2 class="page">היסטוריה</h2>' +
      '<div class="hsearch"><input class="input" id="hQ" type="search" placeholder="חיפוש: מבקר, סיכום, מנהל משמרת, סניף" value="' + esc(H.q) + '" aria-label="חיפוש בהיסטוריה">' +
      '<button class="btn btn-line hfbtn" id="hFbtn" aria-expanded="' + H.open + '">⚙️ סינון' + (n ? ' <i class="cnt">' + n + '</i>' : '') + '</button></div>' +
      '<div class="hfilters card" id="hF"' + (H.open ? '' : ' hidden') + '>' +
      (S.branches.length > 1 ? '<div class="lbl">סניף</div><div class="chips" id="hBr">' + chipsHtml([{ v: '', n: 'הכל' }].concat(S.branches.map(function (b) { return { v: b.id, n: b.name }; })), H.branch) + '</div>' : '') +
      (types.length > 1 ? '<div class="lbl">סוג</div><div class="chips" id="hTy">' + chipsHtml([{ v: '', n: 'הכל' }].concat(types.map(function (t) { return { v: t, n: J.TYPE_NAMES[t] }; })), H.type) + '</div>' : '') +
      '<div class="lbl">תאריכים</div><div class="dates"><label><span>מתאריך</span><input class="input" type="date" id="hFrom" value="' + esc(H.from) + '"></label>' +
      '<label><span>עד תאריך</span><input class="input" type="date" id="hTo" value="' + esc(H.to) + '"></label></div>' +
      '<div class="lbl">מבקר</div><div class="chips" id="hAu"><span class="muted small">טוען…</span></div>' +
      '<label class="switch"><input type="checkbox" id="hPart"' + (H.partial ? ' checked' : '') + '><span>כולל ביקורות חלקיות</span></label>' +
      (n ? '<button class="btn btn-ghost" id="hClear">ניקוי סינון</button>' : '') +
      '</div>' +
      '<div class="hcount"><span class="muted small" id="hCount"></span><button class="btn btn-sm" id="hCsv">⬇️ לאקסל</button></div>' +
      '<div id="hist" class="list"></div>' +
      '<div id="hMore"></div>';
    $('hFbtn').onclick = function () { H.open = !H.open; viewHistory(m); };
    var qT;
    $('hQ').oninput = function () { var v = this.value; clearTimeout(qT); qT = setTimeout(function () { H.q = v.trim(); reload(); }, 350); };
    bindChips('hBr', function (v) { H.branch = v; viewHistory(m); reload(); });
    bindChips('hTy', function (v) { H.type = v; viewHistory(m); reload(); });
    $('hFrom').onchange = function () { H.from = this.value; reload(); refreshCount(); };
    $('hTo').onchange = function () { H.to = this.value; reload(); refreshCount(); };
    $('hPart').onchange = function () { H.partial = this.checked; reload(); refreshCount(); };
    var cl = $('hClear'); if (cl) cl.onclick = function () { H.branch = H.type = H.from = H.to = H.auditor = ''; H.partial = true; viewHistory(m); reload(); };
    $('hCsv').onclick = exportCsv;
    drawAuditors();
    if (H.rows.length && H.key === qKey()) drawRows(); else reload();
  }
  function refreshCount() { var b = $('hFbtn'), n = activeFilters(); if (b) b.innerHTML = '⚙️ סינון' + (n ? ' <i class="cnt">' + n + '</i>' : ''); }
  function chipsHtml(opts, cur) {
    return opts.map(function (o) { return '<button class="chip' + (o.v === cur ? ' on' : '') + '" data-v="' + esc(o.v) + '" aria-pressed="' + (o.v === cur) + '">' + esc(o.n) + '</button>'; }).join('');
  }
  function bindChips(id, fn) { var el = $(id); if (!el) return; el.querySelectorAll('.chip').forEach(function (c) { c.onclick = function () { fn(c.dataset.v); }; }); }
  function drawAuditors() {
    var el = $('hAu'); if (!el) return;
    var paint = function () {
      var el2 = $('hAu'); if (!el2) return;
      var list = H.auditors || [];
      if (!list.length) { el2.innerHTML = '<span class="muted small">עוד אין ביקורות שמורות</span>'; return; }
      el2.innerHTML = chipsHtml([{ v: '', n: 'הכל' }].concat(list.map(function (n) { return { v: n, n: n }; })), H.auditor);
      bindChips('hAu', function (v) { H.auditor = v; paint(); reload(); refreshCount(); });
    };
    if (H.auditors) { paint(); return; }
    sb.from('audits').select('auditor:data->>auditor').neq('status', 'draft').limit(1000).then(function (r) {
      var seen = {}; H.auditors = [];
      (r.data || []).forEach(function (x) { var n = (x.auditor || '').trim(); if (n && !seen[n]) { seen[n] = 1; H.auditors.push(n); } });
      H.auditors.sort(function (a, b) { return a.localeCompare(b, 'he'); });
      paint();
    }, function () { H.auditors = null; var el2 = $('hAu'); if (el2) el2.innerHTML = '<span class="muted small">אין חיבור</span>'; });
  }
  function qKey() { return JSON.stringify([H.branch, H.type, H.from, H.to, H.auditor, H.q, H.partial]); }
  function cleanTerm(s) { return s.replace(/[,()*%\\:"'.]/g, ' ').replace(/\s+/g, ' ').trim(); }
  var LIST_COLS = 'id,type,branch_id,started_at,status,coverage,not_representative,result,auditor:data->>auditor,manager:data->>manager,guest:data->>guest_name';
  function buildQuery(off, cols, size) {
    var q = sb.from('audits').select(cols || LIST_COLS, { count: off || cols ? undefined : 'exact' });
    q = H.partial ? q.neq('status', 'draft') : q.eq('status', 'done');
    if (H.branch) q = q.eq('branch_id', H.branch);
    if (H.type) q = q.eq('type', H.type);
    if (H.from) q = q.gte('started_at', new Date(H.from + 'T00:00').toISOString());
    if (H.to) q = q.lt('started_at', new Date(new Date(H.to + 'T00:00').getTime() + DAY).toISOString());
    if (H.auditor) q = q.eq('data->>auditor', H.auditor);
    var t = cleanTerm(H.q);
    if (t) {
      var ors = ['auditor', 'summary', 'highlight', 'manager', 'guest_name', 'link_label'].map(function (k) { return 'data->>' + k + '.ilike.*' + t + '*'; });
      // a branch or a type name in the search box also matches
      S.branches.forEach(function (b) { if (b.name.indexOf(t) >= 0 || t.indexOf(b.name) >= 0) ors.push('branch_id.eq.' + b.id); });
      Object.keys(J.TYPE_NAMES).forEach(function (k) { if (J.TYPE_NAMES[k].indexOf(t) >= 0) ors.push('type.eq.' + k); });
      q = q.or(ors.join(','));
    }
    return q.order('started_at', { ascending: false }).range(off, off + (size || PAGE) - 1);
  }

  // ---------- stage 5b: every audit that matches the filter, as a CSV file that opens in Excel ----------
  var CSV_COLS = 'id,type,branch_id,started_at,finished_at,status,coverage,not_representative,partial_reason,result,dept_snap,data';
  function csvCell(v) {
    if (v == null) return '';
    var t = String(v);
    if (/^[=+\-@]/.test(t) && isNaN(Number(t))) t = "'" + t; // never let a text cell run as a formula
    return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }
  function csvRows(rows) {
    var STATUS = { done: 'הושלמה', partial: 'חלקית' };
    var extra = [], seen = {};
    function addCol(k, n) { if (!seen[k]) { seen[k] = 1; extra.push({ k: k, n: n }); } }
    rows.forEach(function (a) {
      var sn = a.dept_snap || {};
      if (a.type === 'mystery') (sn.stages || []).forEach(function (x) { addCol('s:' + x.id, 'שלב: ' + x.name); });
      else if (a.type !== 'tasting') (sn.depts || []).forEach(function (x) { addCol('d:' + x.id, 'מחלקה: ' + x.name); });
    });
    var head = ['תאריך', 'שעה', 'סוג', 'סניף', 'סטטוס', 'ציון', 'מתוך', 'נבדק %', 'לא מייצגת', 'מבקר', 'מנהל משמרת', 'משמרת', 'סיבת סגירה', 'מה היה טוב', 'סיכום', 'מחירים לא תואמים', 'נערכה', 'מזהה'].concat(extra.map(function (x) { return x.n; }));
    var out = [head];
    rows.forEach(function (a) {
      var d = a.data || {}, r = a.result || {}, dt = new Date(a.started_at), s = scoreOf(a);
      var who = a.type === 'mystery' && d.source === 'external' ? 'מבחוץ' + (d.guest_name ? ': ' + d.guest_name : '') : (d.auditor || '');
      var sum = typeof d.summary === 'string' ? d.summary : (d.summary && d.summary.text) || '';
      var line = [pad(dt.getDate()) + '/' + pad(dt.getMonth() + 1) + '/' + dt.getFullYear(), pad(dt.getHours()) + ':' + pad(dt.getMinutes()),
        J.TYPE_NAMES[a.type] || a.type, J.branchName(a.branch_id), STATUS[a.status] || a.status, s == null ? '' : s, scale(a.type),
        a.coverage == null ? '' : Math.round(a.coverage), a.not_representative ? 'כן' : '', who, d.manager || '', d.shift || '', a.partial_reason || '',
        d.highlight || '', sum, a.type === 'mystery' ? (r.mismatches || 0) : '', (d.edits || []).length || '', a.id];
      extra.forEach(function (x) {
        var id = x.k.slice(2), y = x.k[0] === 's' ? (r.stages || {})[id] : (r.depts || {})[id];
        var own = x.k[0] === 's' ? a.type === 'mystery' : a.type === 'full' || a.type === 'quick';
        line.push(own && y && !y.partial && y.score != null ? y.score : '');
      });
      out.push(line);
    });
    return out;
  }
  function exportCsv() {
    var b = $('hCsv'); if (!b || b.disabled) return;
    if (!navigator.onLine) { J.toast('אין קליטה. הייצוא נטען מהענן.'); return; }
    b.disabled = true; b.innerHTML = '<span class="spin"></span>';
    var all = [], STEP = 500;
    function page(off) {
      return buildQuery(off, CSV_COLS, STEP).then(function (r) {
        if (r.error) throw r.error;
        all = all.concat(r.data || []);
        if ((r.data || []).length === STEP && all.length < 10000) return page(off + STEP);
      });
    }
    page(0).then(function () {
      b.disabled = false; b.textContent = '⬇️ לאקסל';
      if (!all.length) { J.toast('אין ביקורות לייצוא בסינון הזה'); return; }
      // BOM + CRLF: Excel opens Hebrew correctly
      var text = '\ufeff' + csvRows(all).map(function (l) { return l.map(csvCell).join(','); }).join('\r\n');
      var d = new Date(), name = 'JEMS-ביקורות-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.csv';
      var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      var u = URL.createObjectURL(blob), l = document.createElement('a');
      l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      J.toast('⬇️ ירד קובץ עם ' + all.length + ' ביקורות');
    }, function () { b.disabled = false; b.textContent = '⬇️ לאקסל'; J.toast('הייצוא לא הצליח. נסו שוב.'); });
  }
  function reload() {
    H.rows = []; H.done = false; H.loading = false; H.key = qKey(); H.total = null;
    var el = $('hist'); if (el) el.innerHTML = '<div class="loading"><span class="spin"></span></div>';
    loadMore();
  }
  function loadMore() {
    if (H.loading || H.done) return;
    H.loading = true; var seq = ++H.seq, off = H.rows.length;
    paintMore();
    buildQuery(off).then(function (r) {
      if (seq !== H.seq) return;
      H.loading = false;
      if (r.error) { H.err = true; drawRows(); return; }
      H.err = false;
      if (r.count != null) H.total = r.count;
      var got = r.data || [];
      H.rows = H.rows.concat(got);
      if (got.length < PAGE) H.done = true;
      drawRows();
    }, function () { if (seq !== H.seq) return; H.loading = false; H.err = true; drawRows(); });
  }
  function rowHtml(a) {
    var who = a.type === 'mystery' && a.guest ? a.guest : a.auditor;
    return '<button class="item tap" data-open="' + a.id + '"><div class="t"><b>' + esc(J.TYPE_NAMES[a.type] || a.type) + ' · ' + esc(J.branchName(a.branch_id)) + '</b>' +
      '<small>' + J.fmtDate(a.started_at) + (who ? ' · ' + esc(who) : '') + '</small></div>' + A.scorePill(a) + '</button>';
  }
  function drawRows() {
    var el = $('hist'); if (!el) return;
    var c = $('hCount');
    if (!H.rows.length) {
      if (H.err) { el.innerHTML = J.emptyBox('📡', 'לא הצלחנו לטעון', 'בדקו חיבור לרשת ונסו שוב.', 'נסו שוב', 'hRetry'); $('hRetry').onclick = reload; if (c) c.textContent = ''; paintMore(); return; }
      var filtered = activeFilters() || H.q;
      el.innerHTML = filtered ? J.emptyBox('🔎', 'לא נמצאו ביקורות', 'נסו לשנות את הסינון או את החיפוש.', 'ניקוי הכל', 'hNone')
        : J.emptyBox('🗂️', 'ההיסטוריה ריקה', 'כל ביקורת שתסיימו תישמר כאן, עם סינון לפי סניף, סוג, תאריך ומבקר.', 'התחלת ביקורת', 'hNew');
      var b1 = $('hNone'); if (b1) b1.onclick = function () { H.branch = H.type = H.from = H.to = H.auditor = H.q = ''; H.partial = true; viewHistory(main()); };
      var b2 = $('hNew'); if (b2) b2.onclick = function () { A.openNew(); };
      if (c) c.textContent = ''; paintMore(); return;
    }
    if (c) c.textContent = (H.total != null ? H.total : H.rows.length) + ' ביקורות';
    el.innerHTML = H.rows.map(rowHtml).join('');
    A.bindOpen(el);
    paintMore();
  }
  var io = null;
  function paintMore() {
    var el = $('hMore'); if (!el) return;
    if (H.loading && H.rows.length) { el.innerHTML = '<div class="loading"><span class="spin"></span></div>'; return; }
    if (H.done || !H.rows.length) { el.innerHTML = H.rows.length > PAGE ? '<p class="muted small center">זה הכל</p>' : ''; return; }
    el.innerHTML = '<button class="btn btn-ghost" id="hMoreBtn">טען עוד</button>';
    var b = $('hMoreBtn'); b.onclick = loadMore;
    // load the next page by itself when the end of the list comes into view
    if ('IntersectionObserver' in window) {
      if (io) io.disconnect();
      io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) loadMore(); }, { rootMargin: '300px' });
      io.observe(b);
    }
  }

  // =====================================================================
  // TRENDS
  // =====================================================================
  var T = { days: 90, branch: '', cmp: '', cache: null };
  function viewTrends(m) {
    if (!S.roles.length) { m.innerHTML = '<h2 class="page">מגמות</h2>' + J.noRoleBox(); return; }
    m.innerHTML = '<h2 class="page">מגמות</h2>' +
      '<div class="chips" id="tDays">' + chipsHtml([{ v: '30', n: '30 יום' }, { v: '90', n: '90 יום' }, { v: '180', n: 'חצי שנה' }, { v: '365', n: 'שנה' }], String(T.days)) + '</div>' +
      '<div id="tBody"><div class="loading"><span class="spin"></span></div></div>';
    bindChips('tDays', function (v) { T.days = Number(v); T.cache = null; viewTrends(m); });
    load().then(function (d) { if ($('tBody')) draw(d); }, function () {
      var el = $('tBody'); if (!el) return;
      el.innerHTML = J.emptyBox('📡', 'לא הצלחנו לטעון', 'בדקו חיבור לרשת ונסו שוב.', 'נסו שוב', 'tRetry');
      $('tRetry').onclick = function () { T.cache = null; viewTrends(m); };
    });
  }
  function load() {
    if (T.cache && T.cache.days === T.days && Date.now() - T.cache.at < 120000) return Promise.resolve(T.cache);
    var now = Date.now(), curFrom = now - T.days * DAY, prevFrom = now - 2 * T.days * DAY;
    var defFrom = new Date(); defFrom.setMonth(defFrom.getMonth() - 5); defFrom.setDate(1); defFrom.setHours(0, 0, 0, 0);
    var jobs = [
      sb.from('audits').select('id,type,branch_id,started_at,status,not_representative,result,dept_snap,data').neq('status', 'draft')
        .gte('started_at', new Date(prevFrom).toISOString()).order('started_at').limit(1500),
      sb.from('long_term_defects').select('id,branch_id,status,created_at,closed_at,due_date').or('created_at.gte.' + defFrom.toISOString() + ',status.eq.open'),
      canSeeAll() ? Promise.resolve({ data: null }) : sb.rpc('trend_network', { p_from: new Date(curFrom).toISOString(), p_to: new Date(now + DAY).toISOString() })
    ];
    return Promise.all(jobs).then(function (res) {
      if (res[0].error) throw res[0].error;
      T.cache = { days: T.days, at: Date.now(), now: now, curFrom: curFrom, prevFrom: prevFrom, defFrom: defFrom.getTime(),
        rows: res[0].data || [], defects: res[1].error ? [] : (res[1].data || []), net: res[2] && !res[2].error ? res[2].data : null };
      return T.cache;
    });
  }
  function branchesIn(rows) {
    var ids = {}; rows.forEach(function (a) { ids[a.branch_id] = 1; });
    var list = S.branches.filter(function (b) { return ids[b.id]; });
    Object.keys(ids).forEach(function (id) { if (!list.some(function (b) { return b.id === id; })) list.push({ id: id, name: J.branchName(id) || 'סניף' }); });
    return list;
  }
  function draw(d) {
    var el = $('tBody');
    var all = d.rows;
    var brs = branchesIn(all);
    if (T.branch && !brs.some(function (b) { return b.id === T.branch; })) T.branch = '';
    var rows = T.branch ? all.filter(function (a) { return a.branch_id === T.branch; }) : all;
    var rep = rows.filter(function (a) { return !a.not_representative && scoreOf(a) != null; });
    var cur = rep.filter(function (a) { return new Date(a.started_at).getTime() >= d.curFrom; });
    var prev = rep.filter(function (a) { return new Date(a.started_at).getTime() < d.curFrom; });
    var colorOf = {}; brs.forEach(function (b, i) { colorOf[b.id] = 's' + (i % 4 + 1); });
    var html = '';
    if (brs.length > 1) html += '<div class="chips" id="tBr">' + chipsHtml([{ v: '', n: 'כל הסניפים' }].concat(brs.map(function (b) { return { v: b.id, n: b.name }; })), T.branch) + '</div>';
    if (!cur.length) {
      html += J.emptyBox('📈', 'עוד אין מה להציג', 'בתקופה הזו אין ביקורות מייצגות' + (T.branch ? ' בסניף הזה' : '') + '. נסו תקופה ארוכה יותר, או התחילו ביקורת.', 'התחלת ביקורת', 'tNew');
      html += defectsSection(d);
      el.innerHTML = html;
      bindChips('tBr', function (v) { T.branch = v; draw(d); });
      var nb = $('tNew'); if (nb) nb.onclick = function () { A.openNew(); };
      bindDef();
      return;
    }
    html += summarySection(cur, prev, d);
    html += chartsSection(cur, d, brs, colorOf);
    html += compareSection(cur, prev, d, brs);
    html += failSection(rows.filter(function (a) { return new Date(a.started_at).getTime() >= d.curFrom && !a.not_representative; }), d);
    html += pricesSection(rows.filter(function (a) { return a.type === 'mystery' && new Date(a.started_at).getTime() >= d.curFrom; }), brs);
    html += defectsSection(d);
    el.innerHTML = html;
    bindChips('tBr', function (v) { T.branch = v; draw(d); });
    el.querySelectorAll('[data-cmp]').forEach(function (b) { b.onclick = function () { T.cmp = b.dataset.cmp; draw(d); var s = $('cmpSec'); if (s) s.scrollIntoView({ block: 'start' }); }; });
    el.querySelectorAll('[data-open]').forEach(function (b) {
      var go = function () { J.go('report', b.getAttribute('data-open')); };
      b.addEventListener('click', go);
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    bindDef();
  }
  function bindDef() { var b = $('tDefBtn'); if (b) b.onclick = function () { J.go('defects'); }; }
  function periodName() { return T.days === 365 ? 'השנה הקודמת' : T.days === 180 ? 'חצי השנה הקודמת' : T.days + ' הימים הקודמים'; }

  // ---------- 1. summary per type ----------
  function summarySection(cur, prev, d) {
    var net = d.net && d.net.types;
    var types = ['full', 'quick', 'tasting', 'mystery'].filter(function (t) { return cur.some(function (a) { return a.type === t; }); });
    return '<div class="tsum">' + types.map(function (t) {
      var c = avg(cur.filter(function (a) { return a.type === t; }).map(scoreOf));
      var p = avg(prev.filter(function (a) { return a.type === t; }).map(scoreOf));
      var n = cur.filter(function (a) { return a.type === t; }).length;
      var nw = net && net[t] && net[t].avg != null ? Number(net[t].avg) : null;
      return '<div class="stat"><div class="l">' + esc(J.TYPE_NAMES[t]) + '</div>' +
        '<div class="n t-' + tone(c, t) + '">' + fmt1(c) + (t === 'tasting' ? '<small class="of5">/5</small>' : '') + ' ' + delta(c, p) + '</div>' +
        '<div class="l small">' + n + (n === 1 ? ' ביקורת' : ' ביקורות') + (p != null ? ' · קודם ' + fmt1(p) : '') + (nw != null ? ' · רשת ' + fmt1(nw) : '') + '</div></div>';
    }).join('') + '</div>' +
      '<p class="muted small">החץ: שינוי מול ' + periodName() + '. ביקורות "לא מייצגות" לא נכנסות.</p>';
  }

  // ---------- 2. line chart per type ----------
  function chartsSection(cur, d, brs, colorOf) {
    var types = ['full', 'quick', 'tasting', 'mystery'].filter(function (t) { return cur.some(function (a) { return a.type === t; }); });
    var showBr = brs.filter(function (b) { return !T.branch || b.id === T.branch; });
    return '<h3 class="sec">ציונים לאורך זמן</h3>' +
      '<div class="legend">' + showBr.map(function (b) { return '<span><i class="sw ' + colorOf[b.id] + '"></i>' + esc(b.name) + '</span>'; }).join('') +
      (d.net ? '<span><i class="sw net"></i>ממוצע הרשת</span>' : '') + '</div>' +
      types.map(function (t) {
        var pts = cur.filter(function (a) { return a.type === t; });
        var netM = d.net && d.net.months && d.net.months[t];
        return '<div class="chart card"><div class="chead"><b>' + esc(J.TYPE_NAMES[t]) + '</b><small>סקאלה 1 עד ' + scale(t) + '</small></div>' + lineChart(pts, t, d, showBr, colorOf, netM) + '</div>';
      }).join('');
  }
  function lineChart(pts, type, d, brs, colorOf, netM) {
    var W = 340, H = 168, L = 30, R = 10, TP = 12, B = 26, top = scale(type), lo = 1;
    var x0 = d.curFrom, x1 = d.now;
    function X(t) { return L + (W - L - R) * (t - x0) / Math.max(1, x1 - x0); }
    function Y(v) { return TP + (H - TP - B) * (1 - (v - lo) / (top - lo)); }
    var g = '';
    var ticks = top === 5 ? [1, 2, 3, 4, 5] : [2, 4, 6, 8, 10];
    ticks.forEach(function (v) { g += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '</text>'; });
    var c = colorsFor(type);
    g += '<line class="thr" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(c.green) + '" y2="' + Y(c.green) + '"/>';
    [x0, (x0 + x1) / 2, x1].forEach(function (t, i) { g += '<text class="ax" x="' + X(t) + '" y="' + (H - 6) + '" text-anchor="' + (i === 0 ? 'start' : i === 2 ? 'end' : 'middle') + '">' + dm(t) + '</text>'; });
    if (netM) {
      var np = Object.keys(netM).sort().map(function (k) {
        var p = k.split('-'), t = new Date(Number(p[0]), Number(p[1]) - 1, 15).getTime();
        return { t: Math.min(Math.max(t, x0), x1), v: Number(netM[k]) };
      });
      if (np.length > 1) g += '<polyline class="ln net" points="' + np.map(function (p) { return X(p.t) + ',' + Y(p.v); }).join(' ') + '"/>';
      np.forEach(function (p) { g += '<circle class="dot net" cx="' + X(p.t) + '" cy="' + Y(p.v) + '" r="3"/>'; });
    }
    brs.forEach(function (b) {
      var ps = pts.filter(function (a) { return a.branch_id === b.id; }).map(function (a) { return { t: new Date(a.started_at).getTime(), v: scoreOf(a), id: a.id }; })
        .sort(function (p, q) { return p.t - q.t; });
      if (!ps.length) return;
      if (ps.length > 1) g += '<polyline class="ln ' + colorOf[b.id] + '" points="' + ps.map(function (p) { return X(p.t) + ',' + Y(p.v); }).join(' ') + '"/>';
      ps.forEach(function (p) {
        g += '<g class="pt" data-open="' + p.id + '" role="button" tabindex="0"><title>' + esc(b.name) + ' · ' + dm(p.t) + ' · ' + fmt1(p.v) + '</title>' +
          '<circle class="hit" cx="' + X(p.t) + '" cy="' + Y(p.v) + '" r="13"/><circle class="dot ' + colorOf[b.id] + '" cx="' + X(p.t) + '" cy="' + Y(p.v) + '" r="4.5"/></g>';
      });
    });
    return '<svg class="lchart" viewBox="0 0 ' + W + ' ' + H + '" style="direction:ltr" role="img" aria-label="ציונים לאורך זמן">' + g + '</svg>' +
      '<p class="muted small chint">הקו המקווקו: סף ירוק. נקודה פותחת את הביקורת.</p>';
  }

  // ---------- 3. compare branches ----------
  function compareSection(cur, prev, d, brs) {
    var kinds = [];
    if (cur.some(function (a) { return a.type === 'full' || a.type === 'quick'; })) kinds.push({ id: 'dept', n: 'מחלקות' });
    if (cur.some(function (a) { return a.type === 'mystery'; })) kinds.push({ id: 'stage', n: 'לקוח סמוי' });
    if (cur.some(function (a) { return a.type === 'tasting'; })) kinds.push({ id: 'dish', n: 'מנות' });
    if (!kinds.length) return '';
    if (!kinds.some(function (k) { return k.id === T.cmp; })) T.cmp = kinds[0].id;
    var cols = brs.filter(function (b) { return !T.branch || b.id === T.branch; });
    var agg = aggregate(cur, T.cmp), aggP = aggregate(prev, T.cmp);
    var netD = null;
    if (T.cmp === 'dept' && d.net && d.net.depts) {
      netD = {};
      ['full', 'quick'].forEach(function (t) {
        var o = d.net.depts[t] || {};
        Object.keys(o).forEach(function (k) { var x = netD[k] || (netD[k] = { s: 0, n: 0 }); x.s += Number(o[k].avg) * o[k].n; x.n += o[k].n; });
      });
    }
    var type = T.cmp === 'dish' ? 'tasting' : T.cmp === 'stage' ? 'mystery' : 'full';
    var keys = Object.keys(agg.names).sort(function (a, b) { return (agg.order[a] || 0) - (agg.order[b] || 0); });
    var head = '<tr><th>' + (T.cmp === 'dish' ? 'מנה' : T.cmp === 'stage' ? 'שלב' : 'מחלקה') + '</th>' + cols.map(function (b) { return '<th>' + esc(b.name) + '</th>'; }).join('') + (netD ? '<th>רשת</th>' : '') + '</tr>';
    var body = keys.map(function (k) {
      return '<tr><td>' + esc(agg.names[k]) + '</td>' + cols.map(function (b) {
        var v = avg((agg.vals[k] || {})[b.id] || []), p = avg((aggP.vals[k] || {})[b.id] || []);
        return '<td>' + (v == null ? '<span class="t-none">–</span>' : chip(v, type) + delta(v, p)) + '</td>';
      }).join('') + (netD ? '<td>' + (netD[k] ? chip(r1(netD[k].s / netD[k].n), type) : '<span class="t-none">–</span>') + '</td>' : '') + '</tr>';
    }).join('');
    return '<h3 class="sec" id="cmpSec">השוואה' + (cols.length > 1 ? ' בין סניפים' : '') + '</h3>' +
      (kinds.length > 1 ? '<div class="tabs t' + kinds.length + '">' + kinds.map(function (k) { return '<button data-cmp="' + k.id + '" class="' + (k.id === T.cmp ? 'on' : '') + '">' + k.n + '</button>'; }).join('') + '</div>' : '') +
      '<div class="tscroll"><table class="ctable">' + head + body + '</table></div>' +
      (T.cmp === 'dept' ? strongWeak(agg) : '');
  }
  // average per row key per branch, from the snapshot saved in each audit
  function aggregate(rows, kind) {
    var names = {}, order = {}, vals = {}, i = 0;
    function put(k, name, bid, v) {
      if (v == null || isNaN(v)) return;
      if (!(k in names)) { names[k] = name; order[k] = i++; }
      var o = vals[k] || (vals[k] = {}); (o[bid] || (o[bid] = [])).push(Number(v));
    }
    rows.slice().reverse().forEach(function (a) { // newest first: the latest name wins
      var res = a.result || {}, snap = a.dept_snap || {};
      if (kind === 'dept' && (a.type === 'full' || a.type === 'quick')) {
        (snap.depts || []).forEach(function (dp) { var x = (res.depts || {})[dp.id]; if (x && !x.partial) put(dp.id, (dp.icon ? dp.icon + ' ' : '') + dp.name, a.branch_id, x.score); });
      } else if (kind === 'stage' && a.type === 'mystery') {
        (snap.stages || []).forEach(function (st) { var x = (res.stages || {})[st.id]; if (x && !x.partial) put(st.id, (st.icon ? st.icon + ' ' : '') + st.name, a.branch_id, x.score); });
      } else if (kind === 'dish' && a.type === 'tasting') {
        ((a.data || {}).dishes || []).forEach(function (x) { var s = (res.dishes || {})[x.id]; if (s) put(x.dish_id || ('n:' + x.name), x.name, a.branch_id, s.score); });
      }
    });
    return { names: names, order: order, vals: vals };
  }
  function strongWeak(agg) {
    var list = Object.keys(agg.names).map(function (k) {
      var all = []; Object.keys(agg.vals[k] || {}).forEach(function (b) { all = all.concat(agg.vals[k][b]); });
      return { k: k, n: agg.names[k], v: avg(all) };
    }).filter(function (x) { return x.v != null; }).sort(function (a, b) { return b.v - a.v; });
    if (list.length < 6) return ''; // with fewer, the same departments would appear in both lists
    var top = list.slice(0, 3), low = list.slice(-3).reverse();
    function li(x) { return '<li><span>' + esc(x.n) + '</span>' + chip(x.v, 'full') + '</li>'; }
    return '<div class="sw2"><div class="card"><b>💪 הכי חזקות</b><ul class="rank">' + top.map(li).join('') + '</ul></div>' +
      '<div class="card"><b>🔧 הכי חלשות</b><ul class="rank">' + low.map(li).join('') + '</ul></div></div>';
  }

  // ---------- 4. items that fail again and again ----------
  function failSection(rows) {
    var map = {};
    rows.filter(function (a) { return a.type === 'full' || a.type === 'quick'; }).forEach(function (a) {
      var items = (a.data || {}).items || {};
      ((a.dept_snap || {}).depts || []).forEach(function (dp) {
        dp.items.forEach(function (it) {
          var r = itemResult(it, items[it.id]); if (r !== 'ok' && r !== 'bad') return;
          var x = map[it.id] || (map[it.id] = { label: it.label, dept: dp.name, crit: !!it.critical, checked: 0, bad: 0, br: {} });
          x.checked++; if (r === 'bad') { x.bad++; x.br[a.branch_id] = (x.br[a.branch_id] || 0) + 1; }
        });
      });
    });
    var list = Object.keys(map).map(function (k) { return map[k]; }).filter(function (x) { return x.bad > 0; })
      .sort(function (a, b) { return b.bad - a.bad || (b.bad / b.checked) - (a.bad / a.checked); }).slice(0, 10);
    var head = '<h3 class="sec">סעיפים שנכשלים שוב ושוב</h3>';
    if (!list.length) return head + '<div class="card muted">אין סעיף שנכשל בתקופה הזו. 👏</div>';
    var multi = branchesIn(rows).length > 1;
    return head + '<ol class="fails">' + list.map(function (x) {
      var pct = Math.round(x.bad / x.checked * 100);
      return '<li class="item col"><div class="rowx"><div class="t"><b>' + esc(x.label) + (x.crit ? ' <span class="crit">קריטי</span>' : '') + '</b>' +
        '<small>' + esc(x.dept) + (multi ? ' · ' + Object.keys(x.br).map(function (b) { return esc(J.branchName(b)) + ' ' + x.br[b]; }).join(', ') : '') + '</small></div>' +
        '<span class="fcount"><b>' + x.bad + '</b>/' + x.checked + '</span></div><div class="fbar"><i style="width:' + pct + '%"></i></div></li>';
    }).join('') + '</ol><p class="muted small">המספר: כמה פעמים נכשל, מתוך כמה פעמים שנבדק.</p>';
  }

  // ---------- 5. price consistency, from mystery visits ----------
  function pricesSection(rows, brs) {
    if (!rows.length) return '';
    var map = {}, free = 0;
    rows.forEach(function (a) {
      ((a.data || {}).bill || []).forEach(function (x) {
        if (x.lib_price == null || x.lib_price === '') { free++; return; }
        if (x.paid == null || x.paid === '') return;
        var k = x.dish_id || x.name, e = map[k] || (map[k] = { name: x.name, br: {} });
        var b = e.br[a.branch_id] || (e.br[a.branch_id] = []);
        b.push({ paid: Number(x.paid), lib: Number(x.lib_price), id: a.id, t: a.started_at });
      });
    });
    var keys = Object.keys(map);
    var head = '<h3 class="sec">אחידות מחירים</h3>';
    if (!keys.length) return head + '<div class="card muted">בביקורי הלקוח הסמוי בתקופה הזו לא נרשמו מנות מהספרייה עם מחיר.</div>';
    var bad = 0;
    keys.forEach(function (k) { Object.keys(map[k].br).forEach(function (b) { if (map[k].br[b].some(function (p) { return p.paid !== p.lib; })) bad++; }); });
    keys.sort(function (a, b) { return map[a].name.localeCompare(map[b].name, 'he'); });
    return head + '<div class="notice' + (bad ? ' bad' : '') + '">' + (bad ? '❗ ' + bad + (bad === 1 ? ' מנה במחיר' : ' מנות במחיר') + ' שלא תואם לספרייה' : '✅ כל המחירים תואמים לספרייה') + '</div>' +
      '<div class="list">' + keys.map(function (k) {
        var e = map[k];
        return '<div class="item col"><b>' + esc(e.name) + '</b>' + Object.keys(e.br).map(function (b) {
          var ps = e.br[b], last = ps[ps.length - 1], miss = ps.filter(function (p) { return p.paid !== p.lib; });
          return '<div class="prow' + (miss.length ? ' miss' : '') + '"><span>' + esc(J.branchName(b)) + '</span>' +
            (miss.length ? '<b>' + money(miss[miss.length - 1].paid) + ' ❗</b><small>בספרייה ' + money(last.lib) + (ps.length > 1 ? ' · ' + miss.length + ' מתוך ' + ps.length + ' ביקורים' : '') + '</small>'
              : '<b>' + money(last.paid) + ' ✓</b><small>' + (ps.length > 1 ? ps.length + ' ביקורים' : 'תואם') + '</small>') + '</div>';
        }).join('') + '</div>';
      }).join('') + '</div>' +
      (free ? '<p class="muted small">' + free + ' פריטים נרשמו בשם חופשי, בלי מחיר בספרייה, למשל משקאות. הם לא נבדקים.</p>' : '');
  }

  // ---------- 6. long-term defects per month ----------
  function defectsSection(d) {
    var list = (d.defects || []).filter(function (x) { return !T.branch || x.branch_id === T.branch; });
    var head = '<h3 class="sec">ליקויים ארוכי טווח</h3>';
    if (!list.length) return head + '<div class="card muted">לא נפתחו ליקויים ארוכי טווח בחצי השנה האחרונה.</div>';
    var months = [], st = new Date(d.defFrom);
    for (var i = 0; i < 6; i++) { var m = new Date(st.getFullYear(), st.getMonth() + i, 1); months.push({ k: m.getFullYear() + '-' + m.getMonth(), n: HEB_MONTHS[m.getMonth()], o: 0, c: 0 }); }
    function mk(t) { var x = new Date(t); return x.getFullYear() + '-' + x.getMonth(); }
    var days = [], open = 0, late = 0, today = new Date().toISOString().slice(0, 10);
    list.forEach(function (x) {
      var a = months.find(function (m) { return m.k === mk(x.created_at); }); if (a) a.o++;
      if (x.status === 'closed' && x.closed_at) {
        var b = months.find(function (m) { return m.k === mk(x.closed_at); }); if (b) b.c++;
        if (new Date(x.created_at).getTime() >= d.defFrom) days.push((new Date(x.closed_at) - new Date(x.created_at)) / DAY);
      } else if (x.status === 'open') { open++; if (x.due_date && x.due_date < today) late++; }
    });
    var max = Math.max.apply(null, months.map(function (m) { return Math.max(m.o, m.c); }).concat([1]));
    var avgDays = days.length ? Math.round(days.reduce(function (p, q) { return p + q; }, 0) / days.length) : null;
    return head + '<div class="tsum"><div class="stat"><div class="l">פתוחים עכשיו</div><div class="n">' + open + '</div><div class="l small">' + (late ? '<span class="t-red">' + late + ' באיחור</span>' : 'אין באיחור') + '</div></div>' +
      '<div class="stat"><div class="l">זמן סגירה ממוצע</div><div class="n">' + (avgDays == null ? '–' : avgDays) + '</div><div class="l small">' + (avgDays == null ? 'עוד לא נסגר ליקוי' : avgDays === 1 ? 'יום' : 'ימים') + '</div></div></div>' +
      '<div class="card dbars"><div class="legend"><span><i class="sw opn"></i>נפתחו</span><span><i class="sw cls"></i>נסגרו</span></div>' + months.map(function (m) {
        return '<div class="dbar"><span class="mn">' + m.n + '</span><div class="bars"><div class="b opn" style="width:' + (m.o / max * 86) + '%"><em>' + (m.o || '') + '</em></div>' +
          '<div class="b cls" style="width:' + (m.c / max * 86) + '%"><em>' + (m.c || '') + '</em></div></div></div>';
      }).join('') + '</div>' +
      '<button class="btn btn-line" id="tDefBtn">לרשימת הליקויים</button>';
  }

  // register: app.js go() looks here before its own placeholder screens
  A.views.history = viewHistory;
  A.views.trends = viewTrends;
  window.JEMS_TRENDS = { _aggregate: aggregate, _scoreOf: scoreOf, _H: H, _T: T, _csvRows: csvRows, _csvCell: csvCell };
})();
