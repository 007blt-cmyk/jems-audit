/* ביקור סניף · JEM'S · 2.0 · שלב 2: ביקורת מלאה ובזק, טיוטות, עבודה בלי קליטה, ליקויים ארוכי טווח. בדיקת מנות: tasting.js. לקוח סמוי: mystery.js */
(function () {
  'use strict';
  var J = window.JEMS;
  var sb = J.sb, S = J.state, esc = J.esc, toast = J.toast;

  var REASONS = ['אין זמן', 'הפרעה תפעולית', 'סניף סגור חלקית', 'אחר'];
  var DAY = 86400000;
  var SIG = "_JEM'S Checker_";

  // ---------- small helpers ----------
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function r1(x) { return Math.round(x * 10) / 10; }
  function fmt1(x) { return (x == null || isNaN(x)) ? '–' : Number(x).toFixed(1); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dmy(iso) { var d = new Date(iso); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function hm(iso) { var d = new Date(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dm(iso) { var d = new Date(iso.length <= 10 ? iso + 'T00:00' : iso); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function uid() { return S.me && S.me.id; }
  function branch(id) { return S.branches.find(function (b) { return b.id === id; }) || null; }
  function gen() { return S.general || {}; }
  // Score rules: color thresholds, critical cap, minimum coverage. Stage 6a: every new full or quick audit keeps
  // a copy in dept_snap.rules, so a settings change never touches a saved audit. Older ones used these values.
  var LEGACY = { colors: { green: 8, yellow: 6 }, critical_cap: 5.9, min_coverage: 50 };
  function curRules() {
    var g = gen();
    return { colors: g.colors || LEGACY.colors, critical_cap: g.critical_cap != null ? Number(g.critical_cap) : 5.9, min_coverage: g.min_coverage != null ? Number(g.min_coverage) : 50 };
  }
  function rulesOf(row) {
    var sn = row && row.dept_snap;
    if (!sn) return curRules();
    if (sn.rules) return sn.rules;
    if (row.type === 'full' || row.type === 'quick') return LEGACY;
    return curRules();
  }
  var RR = null; // the saved audit on screen, if any
  function ctxRow() { return RR || (F && F.row) || null; }
  function colors(row) { return rulesOf(row || ctxRow()).colors; }
  function cap(row) { return Number(rulesOf(row || ctxRow()).critical_cap); }
  function minCov(row) {
    var r = row || ctxRow(), sn = r && r.dept_snap;
    if (sn && sn.min_coverage != null) return Number(sn.min_coverage);
    return Number(rulesOf(r).min_coverage);
  }
  function tone(s, row) { if (s == null) return 'none'; var c = colors(row); return s >= c.green ? 'green' : s >= c.yellow ? 'yellow' : 'red'; }
  function toneEmoji(s, row) { return { green: '🟢', yellow: '🟡', red: '🔴', none: '⚪' }[tone(s, row)]; }
  function main() { return document.getElementById('main'); }
  function T() { return window.JEMS_TASTING; } // stage 3: dish tastings live in tasting.js
  function isT(row) { return row && row.type === 'tasting'; }
  function M() { return window.JEMS_MYSTERY; } // stage 4: mystery shopper lives in mystery.js
  function isM(row) { return row && row.type === 'mystery'; }
  function $(id) { return document.getElementById(id); }

  // ---------- phone storage ----------
  // Everything is written here first, then sent to the cloud. Nothing is lost without signal.
  function key(k) { return 'jems-a2-' + (uid() || 'x') + '-' + k; }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('הזיכרון בטלפון מלא. התחברו לרשת כדי לשלוח.'); return false; } }
  function local() { return lsGet(key('audits'), {}); }
  function setLocal(m) { lsSet(key('audits'), m); }
  function defq() { return lsGet(key('defq'), []); }
  function setDefq(q) { lsSet(key('defq'), q); }
  function photoq() { return lsGet(key('photoq'), []); }
  function setPhotoq(q) { lsSet(key('photoq'), q); }

  function saveMeta(id, meta) { try { localStorage.setItem('jems-a2-meta-' + id, JSON.stringify(meta)); } catch (e) {} }
  function loadMeta(id) { try { return JSON.parse(localStorage.getItem('jems-a2-meta-' + id)); } catch (e) { return null; } }

  // photos waiting for signal live in IndexedDB (too big for localStorage)
  var idbP = null;
  function idb() {
    if (idbP) return idbP;
    idbP = new Promise(function (res, rej) {
      var r = indexedDB.open('jems-a2', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('photos'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return idbP;
  }
  function idbPut(k, v) { return idb().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction('photos', 'readwrite'); t.objectStore('photos').put(v, k); t.oncomplete = res; t.onerror = function () { rej(t.error); }; }); }); }
  function idbGet(k) { return idb().then(function (db) { return new Promise(function (res) { var q = db.transaction('photos').objectStore('photos').get(k); q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { res(null); }; }); }); }
  function idbDel(k) { return idb().then(function (db) { return new Promise(function (res) { var t = db.transaction('photos', 'readwrite'); t.objectStore('photos').delete(k); t.oncomplete = res; t.onerror = res; }); }); }

  // ---------- sync ----------
  var syncing = false, syncAgain = false, saveT = null;
  function pendingCount() {
    var m = local(), n = 0;
    Object.keys(m).forEach(function (k) { if (m[k].dirty && !m[k].edit) n++; });
    return n + defq().length + photoq().length;
  }
  function syncBadge() {
    var n = pendingCount();
    var el = $('syncbar');
    if (!el) { el = document.createElement('div'); el.id = 'syncbar'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    if (!n) { el.className = ''; el.textContent = ''; return; }
    el.className = 'show' + (navigator.onLine ? '' : ' off');
    el.textContent = navigator.onLine ? '⏳ שולחים לענן…' : '📱 נשמר בטלפון, ממתין לשליחה';
    var f = $('saveState'); if (f) f.textContent = navigator.onLine ? 'שולחים…' : '📱 נשמר בטלפון';
  }
  function permanent(err) { return err && (err.code === '42501' || err.code === '23503' || err.code === '23514' || err.code === '22P02' || /row-level security/i.test(err.message || '')); }

  function sync() {
    if (!uid()) return Promise.resolve();
    if (syncing) { syncAgain = true; return Promise.resolve(); }
    if (!navigator.onLine) { syncBadge(); return Promise.resolve(); }
    syncing = true; syncBadge();
    return syncAudits().then(syncPhotos).then(syncDefects).catch(function () {}).then(function () {
      syncing = false; syncBadge();
      var f = $('saveState'); if (f && !pendingCount()) f.textContent = '☁️ נשמר';
      if (syncAgain) { syncAgain = false; return sync(); }
    });
  }
  function syncAudits() {
    var m = local(), ids = Object.keys(m).filter(function (k) { return m[k].dirty && !m[k].edit; }); // an edit in progress stays on the phone until "save"
    return ids.reduce(function (p, id) {
      return p.then(function () {
        var e = local()[id]; if (!e || !e.dirty || e.edit) return;
        var rev = e.rev;
        return sb.from('audits').upsert(e.row, { onConflict: 'id' }).then(function (r) {
          var cur = local();
          if (r.error) {
            if (permanent(r.error) && cur[id]) {
              // an edit of a saved audit after the 24-hour window: the cloud copy stays, the phone copy goes
              if (cur[id].row.status !== 'draft' && (cur[id].row.data.edits || []).length) { delete cur[id]; setLocal(cur); toast('חלון העריכה נסגר, ולכן השינויים לא נשמרו. אחרי 24 שעות: רק מנהל-על.'); return; }
              cur[id].error = r.error.message; cur[id].dirty = false; setLocal(cur); toast('ביקורת אחת לא נשמרה בענן: אין הרשאה לסניף הזה.'); return;
            }
            throw r.error;
          }
          if (cur[id] && cur[id].rev === rev) {
            cur[id].dirty = false;
            if (cur[id].row.status !== 'draft') delete cur[id]; // finished and safe in the cloud
            setLocal(cur);
          }
        });
      });
    }, Promise.resolve());
  }
  function syncPhotos() {
    var q = photoq();
    return q.reduce(function (p, path) {
      return p.then(function () {
        return idbGet(path).then(function (blob) {
          if (!blob) { setPhotoq(photoq().filter(function (x) { return x !== path; })); return; }
          return sb.storage.from('photos').upload(path, blob, { upsert: true, contentType: 'image/jpeg' }).then(function (r) {
            if (r.error && !/exists|Duplicate/i.test(r.error.message || '')) {
              if (/row-level|security|403|Unauthorized/i.test(r.error.message || '')) { setPhotoq(photoq().filter(function (x) { return x !== path; })); toast('תמונה אחת לא נשמרה בענן: אין הרשאה לסניף הזה.'); return idbDel(path); }
              throw r.error;
            }
            setPhotoq(photoq().filter(function (x) { return x !== path; }));
            return idbDel(path);
          });
        });
      });
    }, Promise.resolve());
  }
  function syncDefects() {
    var q = defq();
    return q.reduce(function (p, op) {
      return p.then(function () {
        var req = op.op === 'insert' ? sb.from('long_term_defects').upsert(op.row, { onConflict: 'id' })
          : sb.from('long_term_defects').update(op.row).eq('id', op.id);
        return req.then(function (r) {
          if (r.error && !permanent(r.error)) throw r.error;
          if (r.error) toast('עדכון ליקוי לא נשמר: אין הרשאה.');
          setDefq(defq().filter(function (x) { return x.k !== op.k; }));
        });
      });
    }, Promise.resolve());
  }
  window.addEventListener('online', function () { syncBadge(); sync(); });
  window.addEventListener('offline', syncBadge);
  var started = false;
  function start() {
    syncBadge();
    if (started) return; started = true;
    setInterval(sync, 30000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') sync(); });
    sync();
  }

  // ---------- audit model ----------
  // dept_snap: the departments and items of this branch at the moment the audit started, filtered by type.
  // Later settings changes never touch an audit that already exists.
  function buildSnap(b, type) {
    var cfg = (b && b.config) || {};
    var depts = (cfg.depts || []).filter(function (d) {
      if (d.tasting || d.hidden) return false; // dish tastings come in stage 3; hidden departments are skipped
      if (d.monthly && type !== 'full') return false;
      return true;
    }).map(function (d) {
      var items = (d.items || []).filter(function (i) { return !i.hidden && (type !== 'quick' || (i.quick != null ? i.quick : i.critical)); });
      return { id: d.id, name: d.name, icon: d.icon, weight: d.weight, cat: d.cat, monthly: !!d.monthly, items: clone(items) };
    }).filter(function (d) { return d.items.length; });
    return { config_version: gen().config_version || 1, legacy_branch: cfg.legacy_id || null, rules: clone(curRules()), depts: depts };
  }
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
  // score: dept = 1 + 9 × ok/(ok+bad), critical fail caps at 5.9.
  // A dept checked under 50% is "partial" and stays out of the total. Total = weighted average.
  function compute(row) {
    var snap = row.dept_snap || { depts: [] }, items = (row.data && row.data.items) || {};
    var depts = {}, wS = 0, sS = 0, total = 0, answered = 0, notChecked = {}, critUnchecked = [];
    var mc = minCov(row) / 100;
    snap.depts.forEach(function (d) {
      var ok = 0, bad = 0, na = 0, crit = false, miss = [];
      d.items.forEach(function (it) {
        var r = itemResult(it, items[it.id]);
        if (r === 'ok') ok++; else if (r === 'bad') { bad++; if (it.critical) crit = true; } else if (r === 'na') na++;
        else { miss.push(it.id); if (it.critical) critUnchecked.push(it.id); }
      });
      var t = d.items.length, a = ok + bad + na;
      total += t; answered += a;
      var s = ok + bad ? 1 + 9 * ok / (ok + bad) : null;
      if (s != null && crit) s = Math.min(s, cap(row));
      s = s == null ? null : r1(s);
      var partial = t > 0 && a / t < mc;
      var w = Number(d.weight) || 0;
      if (s != null && !partial && w > 0) { wS += w; sS += w * s; }
      depts[d.id] = { score: s, ok: ok, bad: bad, na: na, total: t, answered: a, critFail: crit, partial: partial };
      if (miss.length) notChecked[d.id] = miss;
    });
    var coverage = total ? Math.round(answered / total * 1000) / 10 : 0;
    return {
      overall: wS ? r1(sS / wS) : null, coverage: coverage, answered: answered, total: total,
      not_representative: coverage < minCov(row), depts: depts, not_checked: notChecked, crit_unchecked: critUnchecked
    };
  }
  function store(row) {
    row.updated_at = new Date().toISOString();
    var m = local(), e = m[row.id] || { rev: 0 };
    e.row = row; e.rev = (e.rev || 0) + 1; e.dirty = true; delete e.error;
    m[row.id] = e; setLocal(m); syncBadge();
    clearTimeout(saveT); saveT = setTimeout(sync, 700);
  }
  function cloudRow(row) {
    // only real columns go to the cloud
    var o = {};
    ['id', 'branch_id', 'created_by', 'type', 'status', 'coverage', 'not_representative', 'partial_reason', 'data', 'dept_snap', 'result', 'started_at', 'finished_at'].forEach(function (k) { if (row[k] !== undefined) o[k] = row[k]; });
    return o;
  }
  // stage 5b: one place for "the audit is finished". Keeps the first finish time, closes an edit, opens the export sheet.
  var justFinished = null;
  function finishing(row) {
    row.finished_at = row.finished_at || new Date().toISOString();
    var m = local(), e = m[row.id];
    if (e && e.edit) {
      var ed = row.data.edits || (row.data.edits = []);
      ed.push({ at: new Date().toISOString(), by: J.displayName(), uid: uid() });
      delete e.edit; setLocal(m);
    }
    justFinished = row.id;
  }
  function takeFinished(id) { var y = justFinished === id; if (y) justFinished = null; return y; }
  function editing(id) { var e = local()[id]; return !!(e && e.edit); }
  function save(row) {
    if (isT(row)) { T().save(row); return; }
    if (isM(row)) { M().save(row); return; }
    var res = compute(row);
    row.coverage = res.coverage;
    row.result = { overall: res.overall, coverage: res.coverage, answered: res.answered, total: res.total, depts: res.depts, not_checked: res.not_checked };
    store(cloudRow(row));
  }

  // ---------- new audit ----------
  function openNew() {
    if (J.needName && J.needName()) { J.askName(openNew); return; }
    var ok = J.allowedTypes();
    if (!ok.length) { J.sheet('<h3>ביקורת חדשה</h3>' + J.noRoleBox()); return; }
    var live = { full: 1, quick: 1, tasting: 1, mystery: 1 };
    J.sheet('<h3>איזו ביקורת?</h3><div class="types">' + J.TYPES.filter(function (t) { return ok.indexOf(t.id) >= 0; }).map(function (t) {
      return '<button class="type" data-type="' + t.id + '"' + (live[t.id] ? '' : ' disabled') + '><span class="e">' + t.e + '</span><span class="t"><b>' + t.n + '</b><small>' + t.d + '</small></span>' +
        (live[t.id] ? '' : '<span class="pill">בקרוב</span>') + '</button>';
    }).join('') + '</div>');
    document.querySelectorAll('.type[data-type]').forEach(function (b) {
      b.onclick = function () { if (live[b.dataset.type]) pickBranch(b.dataset.type); };
    });
  }
  function writableBranches() {
    return S.branches.filter(function (b) { return b.config && b.config.depts && b.config.depts.length; });
  }
  function pickBranch(type, chosen) {
    var bs = writableBranches();
    if (!bs.length) { J.sheet('<h3>אין סניף זמין</h3>' + J.emptyBox('🏬', 'לא שויך לכם סניף', 'בקשו מתומר לשייך אתכם לסניף.', '', '')); return; }
    var bid = chosen || (bs.length === 1 ? bs[0].id : null);
    var b = bid ? branch(bid) : null;
    var isMy = type === 'mystery';
    var shifts = b && !isMy ? (b.config.shifts || []) : [];
    var lastMgr = lsGet(key('lastmgr-' + bid), '');
    J.sheet('<h3>' + esc(J.TYPE_NAMES[type]) + '</h3>' +
      (bs.length === 1 && J.lean() ? '<p class="muted">' + esc(bs[0].name) + '</p>' : '<div class="lbl">סניף</div><div class="chips" id="brChips">' + bs.map(function (x) {
        return '<button class="chip' + (x.id === bid ? ' on' : '') + '" data-b="' + x.id + '" aria-pressed="' + (x.id === bid) + '">' + esc(x.name) + '</button>';
      }).join('') + '</div>') +
      (b ? (shifts.length ? '<div class="lbl">משמרת</div><div class="chips" id="shChips">' + shifts.map(function (s, i) {
        return '<button class="chip' + (i === guessShift(shifts) ? ' on' : '') + '" data-s="' + esc(s) + '">' + esc(s) + '</button>';
      }).join('') + '</div>' : '') +
        (isMy ? '' : '<label class="field"><span>מנהל המשמרת</span><input class="input" id="mgrIn" value="' + esc(lastMgr) + '" placeholder="לא חובה" autocomplete="off"></label>') +
        '<div class="hint-line">' + (type === 'tasting' ? T().summaryLine(b) : isMy ? M().summaryLine(b) : snapSummary(b, type)) + '</div>' +
        (type === 'full' || type === 'quick' ? '<div id="resumeBox"></div>' : '') +
        '<button class="btn btn-primary" id="goAudit">' + (type === 'tasting' ? 'התחילו בדיקה' : isMy ? 'התחילו ביקור' : 'התחילו ביקורת') + '</button>' : '<p class="muted">בחרו סניף כדי להמשיך.</p>'));
    document.querySelectorAll('#brChips .chip').forEach(function (c) { c.onclick = function () { pickBranch(type, c.dataset.b); }; });
    document.querySelectorAll('#shChips .chip').forEach(function (c) {
      c.onclick = function () { document.querySelectorAll('#shChips .chip').forEach(function (x) { x.classList.toggle('on', x === c); }); };
    });
    var g = $('goAudit'); if (g) g.onclick = function () {
      if (g.disabled) return; g.disabled = true; g.innerHTML = '<span class="spin"></span> פותחים…';
      var sh = document.querySelector('#shChips .chip.on');
      if (isMy) { M().start(bid); return; }
      var mgr = $('mgrIn').value.trim(); lsSet(key('lastmgr-' + bid), mgr);
      var rz = $('resumeIn'), focus = rz && rz.checked ? resumeOffer : null;
      if (type === 'tasting') T().start(bid, sh ? sh.dataset.s : '', mgr); else startAudit(type, bid, sh ? sh.dataset.s : '', mgr, focus);
    };
    if (b && (type === 'full' || type === 'quick')) offerResume(type, b);
  }
  // stage 5a: the last saved audit of this branch and type. What it left unchecked can come first this time.
  var resumeOffer = null;
  function offerResume(type, b) {
    resumeOffer = null;
    if (!navigator.onLine) return;
    var snapIds = {}; buildSnap(b, type).depts.forEach(function (d) { d.items.forEach(function (it) { snapIds[it.id] = 1; }); });
    sb.from('audits').select('id,started_at,result').eq('branch_id', b.id).eq('type', type).neq('status', 'draft')
      .order('started_at', { ascending: false }).limit(1).then(function (r) {
        var el = $('resumeBox'); if (!el || r.error || !r.data || !r.data[0]) return;
        var last = r.data[0], nc = (last.result && last.result.not_checked) || {}, ids = [];
        Object.keys(nc).forEach(function (k) { (nc[k] || []).forEach(function (id) { if (snapIds[id]) ids.push(id); }); });
        if (!ids.length) return;
        resumeOffer = { from: last.id, date: last.started_at, ids: ids };
        el.innerHTML = '<label class="resume" id="resumeLbl"><input type="checkbox" id="resumeIn"><span><b>⏮️ להתחיל ממה שלא נבדק בפעם הקודמת</b>' +
          '<small>בביקורת מ-' + dm(last.started_at) + ' לא נבדקו ' + ids.length + ' סעיפים. הם יסומנו בטופס, והטופס ייפתח במחלקה הראשונה שלהם.</small></span></label>';
        $('resumeIn').onchange = function () { $('resumeLbl').classList.toggle('on', this.checked); };
      }, function () {});
  }
  function guessShift(shifts) { if (shifts.length < 2) return 0; return new Date().getHours() >= 16 ? shifts.length - 1 : 0; }
  function snapSummary(b, type) {
    var s = buildSnap(b, type), n = 0, c = 0;
    s.depts.forEach(function (d) { n += d.items.length; d.items.forEach(function (i) { if (i.critical) c++; }); });
    return s.depts.length + ' מחלקות · ' + n + ' סעיפים · ' + c + ' קריטיים';
  }
  function startAudit(type, bid, shift, mgr, focus) {
    var b = branch(bid);
    var row = {
      id: uuid(), branch_id: bid, created_by: uid(), type: type, status: 'draft',
      started_at: new Date().toISOString(), not_representative: false, partial_reason: null, finished_at: null,
      dept_snap: buildSnap(b, type),
      data: { shift: shift, manager: mgr, auditor: J.displayName(), items: {}, depts: {}, defect_check: {}, open_defects: [], summary: '', highlight: '' }
    };
    if (focus && focus.ids.length) {
      var fi = {}; focus.ids.forEach(function (id) { fi[id] = 1; });
      row.data.focus = { from: focus.from, date: focus.date, ids: focus.ids };
      var first = row.dept_snap.depts.findIndex(function (d) { return d.items.some(function (it) { return fi[it.id]; }); });
      if (first > 0) row.data.last_dept = first;
    }
    // open long-term defects of this branch, as a checklist at the start
    var cached = lsGet(key('defcache-' + bid), []);
    var go = function (list) {
      row.data.open_defects = list.map(function (d) { return { id: d.id, text: d.text, owner: d.owner || '', due_date: d.due_date || null }; });
      save(row);
      J.closeSheet(); J.go('audit', row.id);
    };
    if (!navigator.onLine) { go(cached); return; }
    sb.from('long_term_defects').select('id,text,owner,due_date').eq('branch_id', bid).eq('status', 'open').order('created_at').then(function (r) {
      if (r.error) { go(cached); return; }
      lsSet(key('defcache-' + bid), r.data || []); go(r.data || []);
    }, function () { go(cached); });
  }

  // ---------- load an audit (phone first, then cloud) ----------
  function getAudit(id) {
    var e = local()[id];
    if (e) return Promise.resolve(e.row);
    return sb.from('audits').select('*').eq('id', id).maybeSingle().then(function (r) {
      if (r.error || !r.data) return null;
      return r.data;
    });
  }

  // ---------- the form ----------
  var F = null; // { row, dept: index (-1 = defects step) }
  function viewAudit(m, id) {
    m.innerHTML = '<div class="loading"><span class="spin"></span></div>';
    getAudit(id).then(function (row) {
      if (!row) { m.innerHTML = J.emptyBox('🔍', 'הביקורת לא נמצאה', 'אולי נמחקה, או שאין חיבור לרשת.', 'חזרה לבית', 'backHome'); $('backHome').onclick = function () { J.go('home'); }; return; }
      var ed = editing(id);
      if (row.status !== 'draft' && !ed) { J.go('report', id, 'replace'); return; }
      if (row.created_by !== uid() && !ed) { J.go('report', id, 'replace'); return; }
      var e = local()[id]; if (!e) { var mm = local(); mm[id] = { row: row, rev: 0, dirty: false }; setLocal(mm); }
      if (isT(row)) { F = null; T().form(m, row); return; }
      if (isM(row)) { F = null; M().form(m, row); return; }
      ['items', 'depts', 'defect_check'].forEach(function (k) { if (!row.data[k]) row.data[k] = {}; });
      var startAt = (row.data.open_defects || []).length && !row.data.defects_seen ? -1 : (row.data.last_dept || 0);
      F = { row: row, dept: startAt };
      renderForm();
      if (F.dept > 0) setTimeout(function () { if (F) scrollToDept(F.dept, true); }, 0);
    });
  }
  function depts() { return F.row.dept_snap.depts; }
  function editTag(row) { return editing(row.id) ? '<span class="edtag">✏️ עריכה</span> ' : ''; }
  function inFocus(id) { var f = F && F.row.data.focus; return !!(f && f.ids && f.ids.indexOf(id) >= 0); }
  function focusLeft(d) { return d.items.some(function (it) { return inFocus(it.id) && !itemResult(it, F.row.data.items[it.id]); }); }
  function rec(itemId) { var it = F.row.data.items; return it[itemId] || (it[itemId] = {}); }
  function deptDone(d, res) { var x = res.depts[d.id]; return x && x.answered === x.total; }

  function renderForm() {
    var m = main(); if (!m) return;
    RR = null;
    var row = F.row, b = branch(row.branch_id), res = compute(row);
    var hasDef = (row.data.open_defects || []).length > 0;
    var pct = res.total ? Math.round(res.answered / res.total * 100) : 0;
    var strip = (hasDef ? '<button class="dchip' + (F.dept === -1 ? ' on' : '') + '" data-d="-1"><span>🔁</span><b>ליקויים</b><small>' + defDoneCount() + '/' + row.data.open_defects.length + '</small></button>' : '') +
      depts().map(function (d, i) {
        var x = res.depts[d.id] || {};
        var cls = 'dchip' + (i === F.dept ? ' on' : '') + (x.answered === x.total ? ' done' : '') + (x.bad ? ' has-bad' : '') + (skipped(i, x) ? ' skip' : '');
        return '<button class="' + cls + '" data-d="' + i + '"><span>' + esc(d.icon || '•') + '</span><b>' + esc(d.name) + '</b><small>' + (x.answered === x.total ? '✓' : x.answered + '/' + x.total) + '</small>' + (focusLeft(d) ? '<i class="fdot" aria-label="יש כאן סעיפים שלא נבדקו בפעם הקודמת"></i>' : '') + '</button>';
      }).join('');
    m.innerHTML =
      '<div class="fhead">' +
      '<button class="icon-btn" id="fBack" aria-label="חזרה לבית">→</button>' +
      '<div class="ft"><b>' + editTag(row) + esc(J.TYPE_NAMES[row.type]) + ' · ' + esc(b ? b.name : '') + '</b><small><span id="saveState">' + (pendingCount() ? (navigator.onLine ? 'שולחים…' : '📱 נשמר בטלפון') : '☁️ נשמר') + '</span> · ' + res.answered + '/' + res.total + '</small></div>' +
      '<button class="btn btn-sm" id="fFinish">סיום</button></div>' +
      '<div class="prog" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
      '<div class="dstrip" id="dstrip">' + strip + '</div>' +
      '<div id="fbody"></div>';
    $('fBack').onclick = function () { J.back('home'); };
    $('fFinish').onclick = openFinish;
    document.querySelectorAll('.dchip').forEach(function (c) { c.onclick = function () { setDept(Number(c.dataset.d)); }; });
    var on = document.querySelector('.dchip.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    renderBody();
    document.documentElement.style.setProperty('--dtop', Math.round(stickTop()) + 'px');
  }
  // continuous form (04/12): all departments in one scroll. The chips jump; the defects step stays separate.
  function setDept(i) {
    var wasDefects = F.dept === -1;
    F.dept = i;
    if (i >= 0) { F.row.data.last_dept = i; }
    if (i === -1 || wasDefects || !$('ds-0')) { renderForm(); if (i > 0) scrollToDept(i, true); else window.scrollTo(0, 0); return; }
    markChip(i); scrollToDept(i);
  }
  function stickTop() {
    var tb = document.querySelector('.topbar'), st = $('dstrip');
    return (tb ? tb.getBoundingClientRect().height : 0) + (st ? st.getBoundingClientRect().height : 0);
  }
  function scrollToDept(i, instant) {
    var sec = $('ds-' + i); if (!sec) return;
    F.jumping = Date.now();
    window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - stickTop() + 1, behavior: instant ? 'auto' : 'smooth' });
  }
  function markChip(i) {
    document.querySelectorAll('.dchip').forEach(function (c) { c.classList.toggle('on', Number(c.dataset.d) === i); });
    var on = document.querySelector('.dchip.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    refreshChrome();
  }
  // a department we already scrolled past that still has unanswered items gets a red counter
  function skipped(i, x) { return F.dept >= 0 && i < F.dept && x && x.answered < x.total; }
  function onFormScroll() {
    if (!F || F.dept === -1 || !$('ds-0') || !document.body.classList.contains('in-form')) return;
    var line = stickTop() + 24, cur = 0;
    depts().forEach(function (d, i) { var s = $('ds-' + i); if (s && s.getBoundingClientRect().top <= line) cur = i; });
    if (cur !== F.dept) {
      if (F.jumping && Date.now() - F.jumping < 900) return;
      F.dept = cur; F.row.data.last_dept = cur; markChip(cur);
    }
  }
  window.addEventListener('scroll', function () { if (onFormScroll.t) return; onFormScroll.t = setTimeout(function () { onFormScroll.t = 0; onFormScroll(); }, 80); }, { passive: true });
  function refreshChrome() {
    // light refresh without redrawing the open department
    var res = compute(F.row);
    var pct = res.total ? Math.round(res.answered / res.total * 100) : 0;
    var p = document.querySelector('.prog i'); if (p) p.style.width = pct + '%';
    var sm = document.querySelector('.fhead small'); if (sm) sm.innerHTML = '<span id="saveState">' + (pendingCount() ? (navigator.onLine ? 'שולחים…' : '📱 נשמר בטלפון') : '☁️ נשמר') + '</span> · ' + res.answered + '/' + res.total;
    depts().forEach(function (d, i) {
      var c = document.querySelector('.dchip[data-d="' + i + '"]'); if (!c) return;
      var x = res.depts[d.id];
      c.classList.toggle('done', x.answered === x.total); c.classList.toggle('has-bad', x.bad > 0); c.classList.toggle('skip', skipped(i, x));
      c.querySelector('small').textContent = x.answered === x.total ? '✓' : skipped(i, x) ? '⚠️ ' + (x.total - x.answered) : x.answered + '/' + x.total;
      var hs = $('deptScore-' + i); if (hs) hs.innerHTML = secScore(x);
    });
    var dc = document.querySelector('.dchip[data-d="-1"] small'); if (dc) dc.textContent = defDoneCount() + '/' + F.row.data.open_defects.length;
  }
  function deptScoreHtml(x) {
    if (!x || x.score == null) return '<span class="score-chip none">–</span>';
    return '<span class="score-chip t-' + tone(x.score) + '">' + fmt1(x.score) + (x.critFail ? ' ⚠️' : '') + '</span>';
  }
  function defDoneCount() { var c = F.row.data.defect_check || {}; return (F.row.data.open_defects || []).filter(function (d) { return c[d.id]; }).length; }

  function renderBody() {
    var el = $('fbody');
    if (F.dept === -1) { renderDefectStep(el); return; }
    if (!depts()[F.dept]) F.dept = 0;
    el.innerHTML = depts().map(function (d, i) { return '<section class="dsec" id="ds-' + i + '" data-di="' + i + '">' + sectionHtml(d, i) + '</section>'; }).join('') +
      '<div class="fnav one"><button class="btn btn-primary" id="endD">סיום הביקורת</button></div>';
    depts().forEach(function (d, i) { bindSection(i); });
    $('endD').onclick = openFinish;
    loadThumbs(el);
  }
  function sectionHtml(d, i) {
    var res = compute(F.row);
    var note = (F.row.data.depts[d.id] || {}).note || '';
    return '<div class="dhead"><h2>' + esc(d.icon || '') + ' ' + esc(d.name) + '</h2>' +
      (allOkIds(d).length ? '<button class="btn btn-sm btn-line" data-allok="' + i + '">↺ ביטול "הכל תקין"</button>' : '<button class="btn btn-sm btn-soft" data-allok="' + i + '">✓ הכל תקין</button>') +
      '<span id="deptScore-' + i + '">' + secScore(res.depts[d.id]) + '</span></div>' +
      '<div class="items">' + d.items.map(itemHtml).join('') + '</div>' +
      '<label class="field"><span>הערה ל' + esc(d.name) + '</span><textarea class="input ta" data-note="' + i + '" rows="2" placeholder="לא חובה">' + esc(note) + '</textarea></label>';
  }
  // in the sticky title a score shows only once there is one, so an empty chip is not mistaken for a button
  function secScore(x) { return x && x.score != null ? deptScoreHtml(x) : ''; }
  function renderSection(i) {
    var sec = $('ds-' + i); if (!sec) return;
    sec.innerHTML = sectionHtml(depts()[i], i); bindSection(i); loadThumbs(sec);
  }
  function bindSection(i) {
    var sec = $('ds-' + i), d = depts()[i];
    sec.querySelector('[data-allok]').onclick = function () {
      var dd = F.row.data.depts[d.id] = F.row.data.depts[d.id] || {};
      var undo = allOkIds(d);
      if (undo.length) {
        // undo: clear only what "all ok" marked and nobody changed since
        undo.forEach(function (id) { var r = F.row.data.items[id]; if (r) { r.r = null; } });
        dd.allok = [];
        save(F.row); renderSection(i); refreshChrome(); toast('בוטל. ' + undo.length + ' סעיפים חזרו ללא סימון'); return;
      }
      var n = 0, ids = [];
      d.items.forEach(function (it) { if (it.kind === 'check' && !itemResult(it, F.row.data.items[it.id])) { rec(it.id).r = 'ok'; ids.push(it.id); n++; } });
      if (!n) { toast('כל הסעיפים כבר סומנו'); return; }
      dd.allok = ids;
      save(F.row); renderSection(i); refreshChrome();
      var temps = d.items.filter(function (it) { return it.kind === 'temp' && !itemResult(it, F.row.data.items[it.id]); }).length;
      toast(n + ' סומנו תקין' + (temps ? ' · נשארו ' + temps + ' מדידות טמפרטורה' : ''));
    };
    sec.querySelector('[data-note]').onchange = function () { (F.row.data.depts[d.id] = F.row.data.depts[d.id] || {}).note = this.value.trim(); save(F.row); };
    bindItems(sec, d);
  }
  function deptOfItem(id) { return depts().find(function (d) { return d.items.some(function (x) { return x.id === id; }); }); }
  function allOkIds(d) {
    var dd = F.row.data.depts[d.id] || {};
    return (dd.allok || []).filter(function (id) { var r = F.row.data.items[id]; return r && r.r === 'ok'; });
  }
  // compact row (04/12): the item, three buttons and a small camera on one line. Flag and photos show below only when they exist.
  function itemHtml(it) {
    var r = F.row.data.items[it.id] || {}, res = itemResult(it, r);
    var badge = (it.critical ? '<span class="crit">קריטי</span>' : '') + (inFocus(it.id) && !res ? '<span class="prevtag">⏮️ לא נבדק בפעם הקודמת</span>' : '');
    var ctl, lim = '';
    if (it.kind === 'temp') {
      lim = it.max != null ? 'עד ' + it.max + '°' : it.min != null ? 'מעל ' + it.min + '°' : '';
      ctl = '<div class="csegs ctemp"><input class="input tin" type="text" inputmode="decimal" data-temp="' + it.id + '" value="' + esc(r.r === 'na' ? '' : (r.v == null ? '' : r.v)) + '" placeholder="°" aria-label="טמפרטורה שנמדדה' + (lim ? ', ' + lim : '') + '">' +
        '<button class="seg na' + (res === 'na' ? ' on' : '') + '" data-na="' + it.id + '" aria-pressed="' + (res === 'na') + '" aria-label="לא רלוונטי" title="לא רלוונטי">—</button></div>';
    } else {
      ctl = '<div class="csegs">' +
        '<button class="seg ok' + (res === 'ok' ? ' on' : '') + '" data-set="ok" data-id="' + it.id + '" aria-pressed="' + (res === 'ok') + '" aria-label="תקין" title="תקין">✓</button>' +
        '<button class="seg bad' + (res === 'bad' ? ' on' : '') + '" data-set="bad" data-id="' + it.id + '" aria-pressed="' + (res === 'bad') + '" aria-label="לא תקין" title="לא תקין">✗</button>' +
        '<button class="seg na' + (res === 'na' ? ' on' : '') + '" data-set="na" data-id="' + it.id + '" aria-pressed="' + (res === 'na') + '" aria-label="לא רלוונטי" title="לא רלוונטי">—</button></div>';
    }
    var flag = r.flag, extra = '';
    if (res === 'bad') {
      extra = flag ? '<button class="flagline" data-flag="' + it.id + '">🚩 <b>' + esc(flag.text) + '</b>' + (flag.owner ? ' · ' + esc(flag.owner) : '') +
          '<span class="pill ' + (flag.long ? 'pill-warn' : 'pill-ok') + '">' + (flag.long ? '⏳ ארוך טווח' : '✔️ טופל במקום') + '</span></button>'
        : '<button class="link flaglink" data-flag="' + it.id + '">🚩 הוסיפו דגל · לא חובה</button>';
    }
    var np = (r.photos || []).length;
    var photos = (r.photos || []).map(function (p) { return '<img class="thumb" data-path="' + esc(p) + '" alt="תמונה">'; }).join('');
    return '<div class="it cmp' + (res ? ' ans ' + res : '') + '" id="it-' + it.id + '"><div class="crow">' +
      '<div class="il"><span>' + esc(it.label) + '</span>' + (lim ? '<span class="lim">' + lim + '</span>' : '') + badge + '</div>' + ctl +
      '<button class="cam" id="cam-' + it.id + '" data-cam="' + it.id + '" aria-label="צילום לסעיף">📷' + (np ? '<i>' + np + '</i>' : '') + '</button></div>' +
      (extra || np ? '<div class="iact">' + extra + '<div class="thumbs">' + photos + '</div></div>' : '') + '</div>';
  }
  function redrawItem(it) {
    var el = $('it-' + it.id); if (!el || !el.parentNode) return;
    var tmp = document.createElement('div'); tmp.innerHTML = itemHtml(it);
    var n = tmp.firstChild; el.replaceWith(n);
    bindItems(n, deptOfItem(it.id)); loadThumbs(n);
  }
  function bindItems(root, d) {
    var find = function (id) { return d.items.find(function (x) { return x.id === id; }); };
    root.querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () {
        var it = find(b.dataset.id), r = rec(it.id);
        r.r = r.r === b.dataset.set ? null : b.dataset.set; // tap again to clear
        if (r.r !== 'bad' && r.flag && !r.flag.long) delete r.flag;
        save(F.row); redrawItem(it); refreshChrome();
      };
    });
    root.querySelectorAll('[data-temp]').forEach(function (inp) {
      var it = find(inp.dataset.temp);
      inp.oninput = function () { inp.value = inp.value.replace(/,/g, '.').replace(/[^\d.\-]/g, ''); };
      inp.onchange = function () {
        if (!F || !inp.isConnected) return;
        var r = rec(it.id), v = inp.value.trim();
        if (String(r.v == null ? '' : r.v) === v && r.r !== 'na') return;
        if (v === '' || isNaN(Number(v))) { delete r.v; if (r.r !== 'na') r.r = null; } else { r.v = Number(v); r.r = null; }
        save(F.row); refreshChrome();
        setTimeout(function () { if (!F) return; redrawItem(it); if (itemResult(it, r) === 'bad') toast('חריגה מהסף: ' + v + '°'); }, 0);
      };
    });
    root.querySelectorAll('[data-na]').forEach(function (b) {
      b.onclick = function () { var it = find(b.dataset.na), r = rec(it.id); r.r = r.r === 'na' ? null : 'na'; if (r.r === 'na') delete r.v; save(F.row); redrawItem(it); refreshChrome(); };
    });
    root.querySelectorAll('[data-flag]').forEach(function (b) { b.onclick = function () { openFlag(find(b.dataset.flag)); }; });
    root.querySelectorAll('[data-cam]').forEach(function (b) { b.onclick = function () { pickPhoto(find(b.dataset.cam)); }; });
    root.querySelectorAll('.thumb').forEach(function (t) { t.onclick = function () { viewPhoto(t.dataset.path, true); }; });
  }

  // ---------- flags ----------
  function openFlag(it) {
    var r = rec(it.id), f = r.flag || { text: it.label, owner: '', long: false };
    var locked = !!f.defect_id;
    J.sheet('<h3>🚩 דגל על סעיף</h3><p class="muted">' + esc(it.label) + '</p>' +
      '<label class="field"><span>מה צריך לתקן</span><textarea class="input ta" id="flText" rows="2">' + esc(f.text) + '</textarea></label>' +
      '<label class="field"><span>אחראי</span><input class="input" id="flOwner" value="' + esc(f.owner) + '" placeholder="לא חובה, למשל: מנהל המשמרת"></label>' +
      (locked ? '<div class="notice">⏳ הועבר לליקויים ארוכי טווח. הסגירה נעשית שם.</div>' :
        '<div class="hint-line">ברירת המחדל: טופל במקום.</div>') +
      '<div class="stack">' +
      '<button class="btn btn-primary" id="flSave">' + (locked ? 'שמירה' : '✔️ טופל במקום') + '</button>' +
      (locked ? '' : '<button class="btn btn-line" id="flLong">⏳ העברה לארוך טווח</button>') +
      (r.flag && !locked ? '<button class="btn btn-ghost" id="flDel">הסרת דגל</button>' : '') + '</div>');
    var t = $('flText'); setTimeout(function () { t.focus(); t.select(); }, 60);
    function read() { var x = t.value.trim(); if (!x) { toast('כתבו מה צריך לתקן'); t.focus(); return null; } return { text: x, owner: $('flOwner').value.trim() }; }
    $('flSave').onclick = function () {
      var v = read(); if (!v) return;
      r.flag = Object.assign(f, v); save(F.row); J.closeSheet(); redrawItem(it);
      if (f.defect_id) queueDefect({ op: 'update', id: f.defect_id, row: { text: v.text, owner: v.owner || null } });
    };
    var lg = $('flLong'); if (lg) lg.onclick = function () {
      var v = read(); if (!v) return;
      var d = deptOfItem(it.id);
      var id = uuid();
      r.flag = { text: v.text, owner: v.owner, long: true, defect_id: id };
      save(F.row); // the audit goes to the cloud before the defect that points to it
      queueDefect({ op: 'insert', id: id, row: { id: id, branch_id: F.row.branch_id, text: v.text, owner: v.owner || null, category: d ? d.name : null, source_audit_id: F.row.id, created_by: uid(), note: it.label } });
      J.closeSheet(); redrawItem(it); toast('נוסף לליקויים ארוכי טווח');
    };
    var dl = $('flDel'); if (dl) dl.onclick = function () { delete r.flag; save(F.row); J.closeSheet(); redrawItem(it); };
  }
  function queueDefect(op) {
    op.k = uuid();
    var q = defq();
    // merge updates of the same defect
    if (op.op === 'update') {
      var ins = q.find(function (x) { return x.op === 'insert' && x.id === op.id; });
      if (ins) { Object.assign(ins.row, op.row); setDefq(q); syncBadge(); clearTimeout(saveT); saveT = setTimeout(sync, 400); return; }
    }
    q.push(op); setDefq(q); syncBadge();
    clearTimeout(saveT); saveT = setTimeout(sync, 400);
  }

  // ---------- defects checklist at the start of the audit ----------
  function renderDefectStep(el) {
    var list = F.row.data.open_defects || [], c = F.row.data.defect_check || (F.row.data.defect_check = {});
    el.innerHTML = '<div class="dhead"><h2>🔁 ליקויים פתוחים בסניף</h2></div>' +
      '<p class="muted">לפני שמתחילים: מה מהרשימה עדיין פתוח?</p>' +
      '<div class="items">' + list.map(function (d) {
        var v = c[d.id];
        return '<div class="it' + (v ? ' ans ' + (v === 'done' ? 'ok' : 'bad') : '') + '"><div class="il"><span>' + esc(d.text) + '</span>' +
          (d.due_date && d.due_date < today() ? '<span class="crit">באיחור</span>' : '') + '</div>' +
          (d.owner ? '<small class="muted">אחראי: ' + esc(d.owner) + '</small>' : '') +
          '<div class="segs two"><button class="seg bad' + (v === 'open' ? ' on' : '') + '" data-dc="' + d.id + '" data-v="open">עדיין פתוח</button>' +
          '<button class="seg ok' + (v === 'done' ? ' on' : '') + '" data-dc="' + d.id + '" data-v="done">✓ טופל</button></div></div>';
      }).join('') + '</div>' +
      '<div class="fnav"><span></span><button class="btn btn-primary" id="defNext">לביקורת ←</button></div>';
    el.querySelectorAll('[data-dc]').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.dc, v = b.dataset.v, was = c[id];
        c[id] = was === v ? null : v;
        save(F.row);
        if (c[id] === 'done') queueDefect({ op: 'update', id: id, row: { status: 'done' } });
        else if (was === 'done') toast('הליקוי כבר סומן כטופל. פתיחה מחדש: רק מנהל-על, ממסך הליקויים.');
        renderDefectStep(el); refreshChrome();
      };
    });
    $('defNext').onclick = function () { F.row.data.defects_seen = true; save(F.row); setDept(0); };
  }

  // ---------- photos ----------
  function compress(file) {
    var max = 1280;
    function draw(src, w, hh) {
      var k = Math.min(1, max / Math.max(w, hh));
      var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(hh * k);
      c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, 'image/jpeg', 0.72); });
    }
    var viaImg = function () {
      return new Promise(function (res, rej) {
        var img = new Image(), u = URL.createObjectURL(file);
        img.onload = function () { URL.revokeObjectURL(u); draw(img, img.naturalWidth, img.naturalHeight).then(res, rej); };
        img.onerror = function () { URL.revokeObjectURL(u); rej(new Error('img')); };
        img.src = u;
      });
    };
    var p = window.createImageBitmap ? createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bm) { return draw(bm, bm.width, bm.height); }).catch(viaImg) : viaImg();
    // if the phone cannot shrink it, keep the original (up to 4.5MB)
    return p.catch(function () { if (file.size && file.size < 4.5 * 1024 * 1024) return file; throw new Error('big'); });
  }
  // one 📷 per row; the choice sheet works the same on Android and iPhone
  function pickPhoto(it) {
    if (!it) return;
    J.sheet('<h3>📷 תמונה לסעיף</h3><p class="muted small">' + esc(it.label) + '</p><div class="stack">' +
      '<label class="btn btn-primary">📷 צילום עכשיו<input type="file" accept="image/*" capture="environment" data-sp hidden></label>' +
      '<label class="btn btn-line">🖼️ בחירה מהגלריה<input type="file" accept="image/*" data-sp hidden></label>' +
      '<button class="btn btn-ghost" id="spNo">ביטול</button></div>');
    $('spNo').onclick = J.closeSheet;
    document.querySelectorAll('#sheet [data-sp]').forEach(function (inp) {
      inp.onchange = function () { var f = inp.files && inp.files[0]; J.closeSheet(); if (f && F) addPhoto(it, f); };
    });
  }
  function camBusy(id, on) { var c = $('cam-' + id); if (c) c.classList.toggle('busy', on); }
  function addPhoto(it, file) {
    var row = F.row, itemId = it.id;
    camBusy(itemId, true);
    compress(file).then(function (blob) {
      var path = row.branch_id + '/' + row.id + '/' + itemId + '-' + Date.now() + '.jpg';
      var attach = function () {
        var r = row.data.items[itemId] || (row.data.items[itemId] = {}); (r.photos = r.photos || []).push(path);
        save(row); if (F && F.row === row) redrawItem(it);
        toast('📷 התמונה נשמרה');
      };
      // phone storage first; if the phone refuses, send straight to the cloud
      return idbPut(path, blob).then(function () {
        var q = photoq(); q.push(path); setPhotoq(q); attach();
      }, function () {
        if (!navigator.onLine) throw new Error('nostore');
        return sb.storage.from('photos').upload(path, blob, { upsert: true, contentType: 'image/jpeg' }).then(function (r) {
          if (r.error) throw r.error; attach();
        });
      });
    }).catch(function (e) {
      camBusy(itemId, false);
      var m = (e && e.message) || '';
      toast(m === 'big' ? 'התמונה גדולה מדי. נסו שוב, או צלמו ברזולוציה נמוכה יותר.' : m === 'nostore' ? 'אין מקום בטלפון ואין קליטה. נסו שוב כשיש קליטה.' : 'התמונה לא נשמרה. נסו שוב.');
    });
  }
  var urlCache = {};
  function photoUrl(path) {
    if (urlCache[path]) return Promise.resolve(urlCache[path]);
    return idbGet(path).then(function (blob) {
      if (blob) return (urlCache[path] = URL.createObjectURL(blob));
      if (!navigator.onLine) return null;
      return sb.storage.from('photos').createSignedUrl(path, 3600).then(function (r) { return r.data ? (urlCache[path] = r.data.signedUrl) : null; });
    }).catch(function () { return null; });
  }
  function loadThumbs(root) {
    root.querySelectorAll('img[data-path]').forEach(function (img) {
      photoUrl(img.dataset.path).then(function (u) { if (u) img.src = u; else img.classList.add('missing'); });
    });
  }
  function viewPhoto(path, canDelete) {
    photoUrl(path).then(function (u) {
      J.sheet('<div class="photo-full">' + (u ? '<img src="' + esc(u) + '" alt="תמונה">' : '<p class="muted">התמונה לא זמינה כרגע.</p>') + '</div>' +
        (canDelete && F ? '<button class="btn btn-ghost" id="phDel">🗑️ הסרת תמונה</button>' : ''));
      var d = $('phDel'); if (d) d.onclick = function () {
        var hit = [];
        Object.keys(F.row.data.items).forEach(function (k) {
          var r = F.row.data.items[k]; if (r.photos && r.photos.indexOf(path) >= 0) { r.photos = r.photos.filter(function (p) { return p !== path; }); hit.push(k); }
        });
        setPhotoq(photoq().filter(function (p) { return p !== path; })); idbDel(path);
        save(F.row); J.closeSheet();
        hit.forEach(function (k) { var d = deptOfItem(k); if (d) redrawItem(d.items.find(function (x) { return x.id === k; })); });
      };
    });
  }

  // ---------- finish ----------
  function openFinish() {
    var row = F.row, res = compute(row), missing = res.total - res.answered;
    J.sheet('<h3>סיום הביקורת</h3>' +
      '<div class="bigscore t-' + tone(res.overall) + '"><b>' + fmt1(res.overall) + '</b><span>נבדק ' + Math.round(res.coverage) + '%</span></div>' +
      (missing ? '<div class="notice">' + missing + ' סעיפים עוד לא נבדקו.</div>' : '<div class="notice ok">כל הסעיפים נבדקו 👏</div>') +
      '<label class="field"><span>💪 מה היה טוב</span><input class="input" id="fHi" value="' + esc(row.data.highlight || '') + '" placeholder="לא חובה"></label>' +
      '<label class="field"><span>📝 סיכום קצר</span><textarea class="input ta" id="fSum" rows="2" placeholder="לא חובה">' + esc(row.data.summary || '') + '</textarea></label>' +
      '<div class="stack"><button class="btn btn-primary" id="fDone">💾 סיום ושמירה</button>' +
      '<button class="btn btn-line" id="fPart">⏹️ סגירה בלי להשלים</button>' +
      '<button class="btn btn-ghost" id="fCont">המשיכו לבדוק</button></div>');
    function keep() { row.data.highlight = $('fHi').value.trim(); row.data.summary = $('fSum').value.trim(); }
    // closing the sheet by tapping outside keeps what was typed
    $('fHi').oninput = $('fSum').oninput = function () { keep(); save(row); };
    $('fCont').onclick = function () { keep(); save(row); J.closeSheet(); };
    $('fDone').onclick = function () { keep(); if (missing) { openPartial(true); return; } finish('done', null); };
    $('fPart').onclick = function () { keep(); openPartial(false); };
  }
  function openPartial(fromDone) {
    var res = compute(F.row);
    var critNames = res.crit_unchecked.map(function (id) {
      var it = null; depts().some(function (d) { it = d.items.find(function (x) { return x.id === id; }); return !!it; });
      return it ? it.label : id;
    });
    J.sheet('<h3>⏹️ סגירה חלקית</h3>' +
      (fromDone ? '<p class="muted">נשארו ' + (res.total - res.answered) + ' סעיפים שלא נבדקו, אז הביקורת תישמר כחלקית.</p>' : '') +
      (critNames.length ? '<div class="notice bad"><b>⚠️ ' + critNames.length + ' סעיפים קריטיים לא נבדקו:</b><ul>' + critNames.slice(0, 8).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + (critNames.length > 8 ? '<li>ועוד ' + (critNames.length - 8) + '</li>' : '') + '</ul></div>' : '') +
      (res.coverage < minCov() ? '<div class="notice">נבדק ' + Math.round(res.coverage) + '%, פחות מ-' + minCov() + '%. הביקורת תסומן "לא מייצגת" ולא תיכנס לממוצעים.</div>' : '') +
      '<div class="lbl">למה סוגרים?</div><div class="chips" id="rsn">' + REASONS.map(function (r) { return '<button class="chip" data-r="' + r + '">' + r + '</button>'; }).join('') + '</div>' +
      '<div class="stack"><button class="btn btn-ghost" id="pBack">חזרה לביקורת</button></div>');
    document.querySelectorAll('#rsn .chip').forEach(function (c) { c.onclick = function () { finish('partial', c.dataset.r); }; });
    $('pBack').onclick = J.closeSheet;
  }
  function finish(status, reason) {
    var row = F.row, res = compute(row);
    row.status = status;
    row.partial_reason = reason;
    row.not_representative = res.not_representative;
    finishing(row);
    // dept_snap was taken when the audit started: names, weights and items as they were. It never changes after.
    save(row);
    J.closeSheet(); F = null;
    toast(status === 'done' ? 'הביקורת נשמרה' : 'נשמרה כביקורת חלקית');
    J.go('report', row.id, 'replace');
  }

  // ---------- drafts ----------
  function deleteDraft(id) {
    var m = local(); var e = m[id];
    delete m[id]; setLocal(m);
    // photos of this draft that never left the phone
    setPhotoq(photoq().filter(function (p) { if (p.indexOf('/' + id + '/') > 0) { idbDel(p); return false; } return true; }));
    if (!navigator.onLine) { toast('הטיוטה נמחקה מהטלפון'); return Promise.resolve(); }
    return sb.from('audits').delete().eq('id', id).eq('status', 'draft').then(function () { toast('הטיוטה נמחקה'); });
  }
  function draftCard(a) {
    var res = isT(a) ? T().compute(a) : isM(a) ? M().compute(a) : a.dept_snap ? compute(a) : { answered: 0, total: 0 };
    var pct = res.total ? Math.round(res.answered / res.total * 100) : 0;
    var old = Date.now() - new Date(a.started_at).getTime() > 7 * DAY;
    var e = local()[a.id];
    return '<div class="dcard' + (old ? ' old' : '') + '"><button class="dmain" data-cont="' + a.id + '">' +
      '<div class="t"><b>' + esc(J.TYPE_NAMES[a.type]) + ' · ' + esc(J.branchName(a.branch_id)) + '</b>' +
      '<small>התחילה ' + dm(a.started_at) + ' ב-' + hm(a.started_at) + ' · ' + res.answered + '/' + res.total + (e && e.dirty ? ' · 📱 ממתין לשליחה' : '') + '</small></div>' +
      '<span class="go">המשיכו ←</span></button>' +
      '<div class="prog"><i style="width:' + pct + '%"></i></div>' +
      (old ? '<div class="remind">⏰ פתוחה יותר משבוע. להשלים, לסגור חלקית או למחוק?' +
        '<div class="row3"><button class="btn btn-sm" data-cont="' + a.id + '">השלימו</button><button class="btn btn-sm btn-line" data-part="' + a.id + '">סגירה חלקית</button><button class="btn btn-sm btn-ghost" data-del="' + a.id + '">מחיקה</button></div></div>'
        : '<button class="mini-del" data-del="' + a.id + '" aria-label="מחיקת טיוטה">🗑️</button>') +
      '</div>';
  }

  // ---------- home ----------
  function home(m) {
    if (J.lean()) { leanHome(m); return; }
    m.innerHTML = '<h2 class="page">שלום ' + esc(J.displayName()) + '</h2>' +
      '<div class="stat-row"><div class="stat"><div class="n gold" id="stDraft">–</div><div class="l">ביקורות בעבודה</div></div>' +
      '<button class="stat tap" id="stDefBtn"><div class="n" id="stDef">–</div><div class="l" id="stDefL">ליקויים פתוחים</div></button></div>' +
      '<h3 class="sec">ביקורות בעבודה</h3><div id="drafts" class="list"></div>' +
      '<h3 class="sec">ליקויים ארוכי טווח <button class="link" id="allDef">לכל הרשימה</button></h3><div id="defects"></div>' +
      '<h3 class="sec">ביקורות אחרונות</h3><div id="recent"></div>';
    $('stDefBtn').onclick = $('allDef').onclick = function () { J.go('defects'); };
    // drafts: phone first, then cloud
    var shown = {};
    function drawDrafts(cloud) {
      var m2 = local(), rows = [];
      Object.keys(m2).forEach(function (k) { var r = m2[k].row; if (r && r.status === 'draft' && r.created_by === uid()) { rows.push(r); shown[k] = 1; } });
      (cloud || []).forEach(function (r) { if (!shown[r.id]) { rows.push(r); shown[r.id] = 1; } });
      rows.sort(function (a, b) { return b.started_at < a.started_at ? -1 : 1; });
      var el = $('drafts'); if (!el) return;
      $('stDraft').textContent = rows.length;
      el.innerHTML = rows.length ? rows.map(draftCard).join('') : J.emptyBox('📝', 'אין ביקורת פתוחה', 'ביקורת שהתחלתם ועצרתם תחכה כאן, ותמשיכו מאותו מקום.', 'התחילו ביקורת', 'emptyNew');
      var b = $('emptyNew'); if (b) b.onclick = openNew;
      bindDrafts(el, function () { home(main()); });
    }
    drawDrafts([]);
    if (navigator.onLine) sb.from('audits').select('id,type,branch_id,started_at,status,created_by,dept_snap,data').eq('status', 'draft').eq('created_by', uid()).then(function (r) {
      if (r.error) return;
      // keep a phone copy of cloud drafts so they open without signal
      var m2 = local(), ch = false;
      (r.data || []).forEach(function (row) { if (!m2[row.id]) { m2[row.id] = { row: row, rev: 0, dirty: false }; ch = true; } });
      if (ch) setLocal(m2);
      drawDrafts(r.data);
    });
    homeDefects();
    sb.from('audits').select('id,type,branch_id,started_at,status,coverage,not_representative,result').neq('status', 'draft').order('started_at', { ascending: false }).limit(5).then(function (r) {
      var el = $('recent'); if (!el) return;
      var rows = r.data || [];
      el.innerHTML = rows.length ? J.list(rows) : J.emptyBox('🗂️', 'עוד אין ביקורות שמורות', 'כשתסיימו ביקורת ראשונה, היא תופיע כאן עם הציון.', '', '');
      bindOpen(el);
    }, function () { var el = $('recent'); if (el) el.innerHTML = J.emptyBox('📡', 'אין חיבור', 'הביקורות האחרונות יופיעו כשתחזור הקליטה.', '', ''); });
  }
  function bindDrafts(el, reload) {
    el.querySelectorAll('[data-cont]').forEach(function (x) { x.onclick = function () { J.go('audit', x.dataset.cont); }; });
    el.querySelectorAll('[data-del]').forEach(function (x) {
      x.onclick = function () {
        J.sheet('<h3>למחוק את הטיוטה?</h3><p class="muted">כל מה שסומן בה יימחק, ואי אפשר לשחזר.</p><div class="stack"><button class="btn btn-danger" id="yDel">🗑️ מחיקת טיוטה</button><button class="btn btn-ghost" id="nDel">ביטול</button></div>');
        $('nDel').onclick = J.closeSheet;
        $('yDel').onclick = function () { J.closeSheet(); deleteDraft(x.dataset.del).then(reload); };
      };
    });
    el.querySelectorAll('[data-part]').forEach(function (x) {
      x.onclick = function () {
        getAudit(x.dataset.part).then(function (row) { if (!row) return; if (isT(row)) { T().partial(row); return; } if (isM(row)) { M().partial(row, false); return; } F = { row: row, dept: 0 }; openPartial(false); });
      };
    });
  }
  // lean home (04/12): one big button, the last score, and open defects only if there are any
  function myDrafts(cb) {
    function collect(cloud) {
      var m2 = local(), rows = [], seen = {};
      Object.keys(m2).forEach(function (k) { var r = m2[k].row; if (r && r.status === 'draft' && r.created_by === uid()) { rows.push(r); seen[k] = 1; } });
      (cloud || []).forEach(function (r) { if (!seen[r.id]) { rows.push(r); seen[r.id] = 1; } });
      return rows.sort(function (a, b) { return b.started_at < a.started_at ? -1 : 1; });
    }
    cb(collect([]));
    if (navigator.onLine) sb.from('audits').select('id,type,branch_id,started_at,status,created_by,dept_snap,data').eq('status', 'draft').eq('created_by', uid()).then(function (r) {
      if (r.error) return;
      var m3 = local(), ch = false;
      (r.data || []).forEach(function (row) { if (!m3[row.id]) { m3[row.id] = { row: row, rev: 0, dirty: false }; ch = true; } });
      if (ch) setLocal(m3);
      cb(collect(r.data));
    });
  }
  function leanHome(m) {
    var bs = writableBranches();
    m.innerHTML = '<h2 class="page">שלום ' + esc(J.displayName()) + '</h2>' +
      (bs.length === 1 ? '<p class="muted lsub">' + esc(bs[0].name) + '</p>' : '') +
      '<div id="lGo"></div>' +
      '<h3 class="sec">ציון אחרון</h3><div id="lLast"><div class="loading"><span class="spin"></span></div></div>' +
      '<div id="lDef"></div>';
    myDrafts(function (rows) {
      var el = $('lGo'); if (!el) return;
      var d = rows[0];
      if (d) {
        var res = isT(d) ? T().compute(d) : isM(d) ? M().compute(d) : d.dept_snap ? compute(d) : { answered: 0, total: 0 };
        el.innerHTML = '<button class="btn btn-primary lbig" id="lCont"><span>▶️ המשיכו את הביקורת</span><small>' + esc(J.TYPE_NAMES[d.type]) + ' · ' + res.answered + '/' + res.total + ' · התחילה ' + dm(d.started_at) + '</small></button>' +
          (rows.length > 1 ? '<h3 class="sec">עוד בעבודה</h3><div class="list">' + rows.slice(1).map(draftCard).join('') + '</div>' : '');
        $('lCont').onclick = function () { J.go('audit', d.id); };
        bindDrafts(el, function () { leanHome(main()); });
      } else {
        el.innerHTML = '<button class="btn btn-primary lbig" id="lStart"><span>▶️ התחילו ביקורת</span><small>הסניף והמשמרת כבר מסומנים</small></button>';
        $('lStart').onclick = openNew;
      }
    });
    sb.from('audits').select('id,type,branch_id,started_at,status,coverage,not_representative,result').neq('status', 'draft').order('started_at', { ascending: false }).limit(1).then(function (r) {
      var el = $('lLast'); if (!el) return;
      var rows = r.data || [];
      el.innerHTML = rows.length ? J.list(rows) : '<p class="muted">עוד אין ביקורת שמורה. הציון יופיע כאן אחרי הביקורת הראשונה.</p>';
      bindOpen(el);
    }, function () { var el = $('lLast'); if (el) el.innerHTML = '<p class="muted">📡 אין חיבור. הציון יופיע כשתחזור הקליטה.</p>'; });
    sb.from('long_term_defects').select('id,text,due_date').eq('status', 'open').order('created_at', { ascending: false }).then(function (r) {
      var el = $('lDef'); if (!el || r.error) return;
      var rows = r.data || []; if (!rows.length) return;
      var late = rows.filter(function (d) { return d.due_date && d.due_date < today(); }).length;
      el.innerHTML = '<h3 class="sec">ליקויים פתוחים</h3><button class="item tap" id="lDefB"><div class="t"><b>' + rows.length + ' פתוחים' + (late ? ' · <span class="bad-t">' + late + ' באיחור</span>' : '') + '</b><small>' +
        esc(rows.slice(0, 2).map(function (d) { return d.text; }).join(' · ')) + '</small></div><span class="go">←</span></button>';
      $('lDefB').onclick = function () { J.go('defects'); };
    });
  }
  function homeDefects() {
    sb.from('long_term_defects').select('id,text,due_date,branch_id').eq('status', 'open').order('created_at', { ascending: false }).then(function (r) {
      var el = $('defects'); if (!el || r.error) return;
      var rows = r.data || [], t = today();
      var late = rows.filter(function (d) { return d.due_date && d.due_date < t; }).length;
      $('stDef').textContent = rows.length;
      $('stDefL').textContent = late ? 'פתוחים · ' + late + ' באיחור' : 'ליקויים פתוחים';
      el.innerHTML = rows.length ? '<button class="item tap" id="defSum"><div class="t"><b>' + rows.length + ' פתוחים' + (late ? ' · <span class="bad-t">' + late + ' באיחור</span>' : '') + '</b><small>' +
        esc(rows.slice(0, 2).map(function (d) { return d.text; }).join(' · ')) + '</small></div><span class="go">←</span></button>'
        : J.emptyBox('✅', 'אין ליקויים פתוחים', 'ליקוי שצריך זמן לתקן יופיע כאן, עד שמישהו בסניף יסמן שטופל.', '', '');
      var s = $('defSum'); if (s) s.onclick = function () { J.go('defects'); };
    });
  }
  function bindOpen(el) {
    el.querySelectorAll('[data-open]').forEach(function (b) { b.onclick = function () { J.go('report', b.dataset.open); }; });
  }
  function scorePill(a) {
    if (a.status === 'draft') return '<span class="pill">בעבודה</span>';
    if (isT(a)) return T().pill(a);
    if (isM(a)) return M().pill(a);
    var s = a.result && a.result.overall;
    return '<span class="pills">' + (a.status === 'partial' ? '<span class="pill pill-warn">חלקית</span>' : '') +
      (a.not_representative ? '<span class="pill">לא מייצגת</span>' : '') +
      '<span class="score-chip t-' + tone(s, a) + '">' + fmt1(s) + '</span></span>';
  }

  // ---------- saved audit: view only ----------
  function viewReport(m, id) {
    m.innerHTML = '<div class="loading"><span class="spin"></span></div>';
    getAudit(id).then(function (a) {
      if (!a) { m.innerHTML = J.emptyBox('🔍', 'הביקורת לא נמצאה', 'אולי אין לכם הרשאה אליה, או שאין חיבור לרשת.', 'חזרה לבית', 'backHome'); $('backHome').onclick = function () { J.go('home'); }; return; }
      if (a.status === 'draft' && a.created_by === uid()) { J.go('audit', id); return; }
      if (isT(a)) { T().report(m, a); return; }
      if (isM(a)) { M().report(m, a); return; }
      renderReport(m, a);
    });
  }
  function renderReport(m, a) {
    RR = a;
    var snap = a.dept_snap || { depts: [] }, res = a.result || compute(a), items = (a.data && a.data.items) || {};
    var s = res.overall, d = a.data || {};
    var flags = [];
    snap.depts.forEach(function (dp) { dp.items.forEach(function (it) { var r = items[it.id]; if (r && r.flag) flags.push({ dept: dp, it: it, f: r.flag }); }); });
    var photos = [];
    snap.depts.forEach(function (dp) { dp.items.forEach(function (it) { ((items[it.id] || {}).photos || []).forEach(function (p) { photos.push({ p: p, label: it.label }); }); }); });
    m.innerHTML = '<div class="fhead"><button class="icon-btn" id="rBack" aria-label="חזרה">→</button><div class="ft"><b>' + esc(J.TYPE_NAMES[a.type]) + ' · ' + esc(J.branchName(a.branch_id)) + '</b><small>' + dmy(a.started_at) + ' · ' + hm(a.started_at) + (d.shift ? ' · ' + esc(d.shift) : '') + '</small></div></div>' +
      '<div class="bigscore t-' + tone(s) + '"><b>' + fmt1(s) + '</b><span>נבדק ' + Math.round(res.coverage || 0) + '%</span></div>' +
      '<div class="tags">' + (a.status === 'partial' ? '<span class="pill pill-warn">⏹️ חלקית' + (a.partial_reason ? ' · ' + esc(a.partial_reason) : '') + '</span>' : '<span class="pill pill-ok">הושלמה</span>') +
      (a.not_representative ? '<span class="pill">לא מייצגת · לא נכנסת לממוצעים</span>' : '') + '</div>' +
      '<div class="kv card"><div>מבקר: <b>' + esc(d.auditor || '') + '</b></div>' + (d.manager ? '<div>מנהל משמרת: <b>' + esc(d.manager) + '</b></div>' : '') +
      (d.highlight ? '<div>💪 <b>' + esc(d.highlight) + '</b></div>' : '') + (d.summary ? '<div>📝 <b>' + esc(d.summary) + '</b></div>' : '') + '</div>' +
      '<div id="xBar"></div>' +
      '<h3 class="sec">מחלקות</h3><div class="list">' + snap.depts.map(function (dp) {
        var x = (res.depts || {})[dp.id] || {};
        var right = x.partial ? '<span class="pill">חלקית</span>' : '<span class="score-chip t-' + tone(x.score) + '">' + fmt1(x.score) + (x.critFail ? ' ⚠️' : '') + '</span>';
        var bads = dp.items.filter(function (it) { return itemResult(it, items[it.id]) === 'bad'; });
        var note = ((d.depts || {})[dp.id] || {}).note;
        return '<div class="item col"><div class="rowx"><div class="t"><b>' + esc(dp.icon || '') + ' ' + esc(dp.name) + '</b><small>' + (x.answered || 0) + '/' + (x.total || dp.items.length) + ' נבדקו</small></div>' + right + '</div>' +
          (bads.length ? '<ul class="bads">' + bads.map(function (it) { var r = items[it.id]; return '<li>✗ ' + esc(it.label) + (it.kind === 'temp' && r.v != null ? ' · ' + r.v + '°' : '') + (it.critical ? ' <span class="crit">קריטי</span>' : '') + '</li>'; }).join('') + '</ul>' : '') +
          (note ? '<p class="muted small">' + esc(note) + '</p>' : '') + '</div>';
      }).join('') + '</div>' +
      (flags.length ? '<h3 class="sec">🚩 דגלים (' + flags.length + ')</h3><div class="list">' + flags.map(function (x) {
        return '<div class="item"><div class="t"><b>' + esc(x.f.text) + '</b><small>' + esc(x.dept.name) + (x.f.owner ? ' · ' + esc(x.f.owner) : '') + '</small></div><span class="pill ' + (x.f.long ? 'pill-warn' : 'pill-ok') + '">' + (x.f.long ? '⏳ ארוך טווח' : '✔️ טופל במקום') + '</span></div>';
      }).join('') + '</div>' : '') +
      (Object.keys(res.not_checked || {}).length ? '<h3 class="sec">לא נבדק</h3><div class="list">' + snap.depts.filter(function (dp) { return (res.not_checked || {})[dp.id]; }).map(function (dp) {
        var ids = res.not_checked[dp.id];
        return '<details class="item col"><summary><b>' + esc(dp.icon || '') + ' ' + esc(dp.name) + '</b> · ' + ids.length + '</summary><ul class="bads">' +
          ids.map(function (id) { var it = dp.items.find(function (i) { return i.id === id; }); return '<li>' + esc(it ? it.label : id) + (it && it.critical ? ' <span class="crit">קריטי</span>' : '') + '</li>'; }).join('') + '</ul></details>';
      }).join('') + '</div>' : '') +
      (photos.length ? '<h3 class="sec">תמונות (' + photos.length + ')</h3><div class="pgrid">' + photos.map(function (x) { return '<figure><img class="thumb" data-path="' + esc(x.p) + '" alt="' + esc(x.label) + '"><figcaption>' + esc(x.label) + '</figcaption></figure>'; }).join('') + '</div>' : '') +
      '<div id="xFoot"></div>';
    $('rBack').onclick = function () { J.back('home'); };
    if (window.JEMS_EXPORT) window.JEMS_EXPORT.mount(m, a);
    loadThumbs(m);
    m.querySelectorAll('.thumb').forEach(function (t) { t.onclick = function () { F = null; viewPhoto(t.dataset.path, false); }; });
  }
  function copy(text) {
    var done = function () { toast('הסיכום הועתק. הדביקו בוואטסאפ'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    function fallback() { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('ההעתקה נכשלה'); } t.remove(); }
  }
  // WhatsApp text, in the 1.5.1 wording
  function waText(a) {
    var snap = a.dept_snap || { depts: [] }, res = a.result || compute(a), d = a.data || {}, items = d.items || {}, c = colors(a);
    var s = res.overall;
    var L = [
      "🍺 *ג'מס · סיכום ביקורת" + (a.type === 'quick' ? ' בזק ⚡' : '') + '*',
      '📍 ' + J.branchName(a.branch_id),
      '🗓️ ' + dmy(a.started_at) + (d.shift ? ' · ' + d.shift : ''),
      '👤 מבקר: ' + (d.auditor || '') + (d.manager ? ' · מנהל משמרת: ' + d.manager : ''),
      '',
      '*ציון כולל: ' + fmt1(s) + '/10* ' + toneEmoji(s, a) + ' · נבדק ' + Math.round(res.coverage || 0) + '%'
    ];
    if (a.status === 'partial') L.push('⏹️ נסגרה חלקית' + (a.partial_reason ? ': ' + a.partial_reason : ''));
    if (a.not_representative) L.push('_לא מייצגת: נבדק פחות מ-' + minCov(a) + '%_');
    L.push('', '*מחלקות*');
    snap.depts.forEach(function (dp) {
      var x = (res.depts || {})[dp.id] || {}, note = ((d.depts || {})[dp.id] || {}).note;
      if (x.partial) { if (x.answered) L.push('⚪ ' + dp.name + ' · חלקית'); return; }
      if (x.score == null) return;
      L.push(toneEmoji(x.score, a) + ' ' + dp.name + ' ' + fmt1(x.score) + (x.critFail ? ' ⚠️' : '') + (note ? ' · ' + note : ''));
    });
    var flags = [];
    snap.depts.forEach(function (dp) { dp.items.forEach(function (it) { var r = items[it.id]; if (r && r.flag) flags.push(r.flag); }); });
    L.push('');
    if (flags.length) {
      L.push('*ליקויים לטיפול (' + flags.length + ')*');
      flags.forEach(function (f, i) { L.push((i + 1) + '. ' + f.text + (f.owner ? ' · ' + f.owner : '') + (f.long ? ' · ⏳ ארוך טווח' : ' · ✔️ טופל במקום')); });
    } else L.push('✅ אין ליקויים לטיפול');
    var fixed = Object.keys(d.defect_check || {}).filter(function (k) { return d.defect_check[k] === 'done'; }).length;
    var still = Object.keys(d.defect_check || {}).filter(function (k) { return d.defect_check[k] === 'open'; }).length;
    var rf = []; if (still) rf.push('🔁 עדיין פתוחים: ' + still); if (fixed) rf.push('✔️ תוקנו מהקודמת: ' + fixed);
    if (rf.length) L.push(rf.join(' · '));
    if (d.highlight || d.summary) L.push('');
    if (d.highlight) L.push('💪 ' + d.highlight);
    if (d.summary) L.push('📝 ' + d.summary);
    L.push('', '_🟢 ' + c.green + ' ומעלה תקין · 🟡 בין ' + c.yellow + ' ל-' + fmt1(c.green - 0.1) + ' טעון שיפור · 🔴 מתחת ל-' + c.yellow + ' דורש טיפול · ⚠️ כשל קריטי_');
    L.push('', SIG);
    return L.join('\n');
  }

  // ---------- long-term defects ----------
  var defTab = 'open', defBranch = '';
  function viewDefects(m) {
    m.innerHTML = '<div class="fhead"><button class="icon-btn" id="dBack" aria-label="חזרה">→</button><div class="ft"><b>ליקויים ארוכי טווח</b><small>פתוח או טופל</small></div><button class="btn btn-sm" id="dNew">＋ ליקוי</button></div>' +
      '<div class="tabs"><button data-t="open" class="' + (defTab === 'open' ? 'on' : '') + '">פתוחים</button><button data-t="done" class="' + (defTab === 'done' ? 'on' : '') + '">נסגרו לאחרונה</button></div>' +
      (S.branches.length > 1 ? '<div class="chips" id="dBr"><button class="chip' + (!defBranch ? ' on' : '') + '" data-b="">כל הסניפים</button>' + S.branches.map(function (b) { return '<button class="chip' + (defBranch === b.id ? ' on' : '') + '" data-b="' + b.id + '">' + esc(b.name) + '</button>'; }).join('') + '</div>' : '') +
      '<div id="dList"><div class="loading"><span class="spin"></span></div></div>';
    $('dBack').onclick = function () { J.back('home'); };
    $('dNew').onclick = newDefect;
    m.querySelectorAll('.tabs button').forEach(function (b) { b.onclick = function () { defTab = b.dataset.t; viewDefects(m); }; });
    m.querySelectorAll('#dBr .chip').forEach(function (b) { b.onclick = function () { defBranch = b.dataset.b; viewDefects(m); }; });
    var q = sb.from('long_term_defects').select('*').eq('status', defTab);
    if (defBranch) q = q.eq('branch_id', defBranch);
    q = defTab === 'open' ? q.order('created_at', { ascending: false }) : q.order('closed_at', { ascending: false }).limit(30);
    q.then(function (r) {
      var el = $('dList'); if (!el) return;
      if (r.error) { el.innerHTML = J.emptyBox('📡', 'לא הצלחנו לטעון', 'בדקו חיבור לרשת ונסו שוב.', '', ''); return; }
      var rows = r.data || [], t = today();
      // changes still waiting on the phone
      var pend = {}; defq().forEach(function (o) { pend[o.id] = o; });
      if (!rows.length) { el.innerHTML = defTab === 'open' ? J.emptyBox('✅', 'אין ליקויים פתוחים', 'ליקוי נכנס לכאן מדגל בביקורת, או בכפתור ＋ ליקוי.', '', '') : J.emptyBox('🗂️', 'עוד לא נסגרו ליקויים', 'ליקוי שיסומן "טופל" יופיע כאן.', '', ''); return; }
      el.innerHTML = '<div class="list">' + rows.map(function (d) {
        var late = d.status === 'open' && d.due_date && d.due_date < t;
        var p = pend[d.id] && pend[d.id].row.status === 'done';
        return '<div class="item col' + (late ? ' late' : '') + '"><div class="rowx"><div class="t"><b>' + esc(d.text) + '</b><small>' + esc(J.branchName(d.branch_id)) +
          (d.category ? ' · ' + esc(d.category) : '') + (d.owner ? ' · ' + esc(d.owner) : '') + (d.due_date ? ' · יעד ' + dm(d.due_date) : '') + (late ? ' · <span class="bad-t">באיחור</span>' : '') +
          (d.status === 'done' && d.closed_at ? ' · נסגר ' + dm(d.closed_at) : '') + '</small></div>' +
          (d.status === 'open' ? (p ? '<span class="pill">📱 ממתין</span>' : '<button class="btn btn-sm" data-fix="' + d.id + '">✓ טופל</button>') :
            (J.isAdmin() ? '<button class="btn btn-sm btn-line" data-re="' + d.id + '">↺ פתיחה מחדש</button>' : '<span class="pill pill-ok">טופל</span>')) + '</div>' +
          ((d.photo_path || d.close_photo_path) ? '<div class="thumbs">' + [d.photo_path, d.close_photo_path].filter(Boolean).map(function (p) { return '<img class="thumb" data-path="' + esc(p) + '" alt="תמונה">'; }).join('') + '</div>' : '') +
          (d.source_audit_id ? '<button class="link" data-src="' + d.source_audit_id + '">מתוך ביקורת ←</button>' : '') + '</div>';
      }).join('') + '</div>';
      loadThumbs(el);
      el.querySelectorAll('.thumb').forEach(function (t2) { t2.onclick = function () { F = null; viewPhoto(t2.dataset.path, false); }; });
      el.querySelectorAll('[data-src]').forEach(function (b) { b.onclick = function () { J.go('report', b.dataset.src); }; });
      el.querySelectorAll('[data-fix]').forEach(function (b) { b.onclick = function () { closeDefect(rows.find(function (x) { return x.id === b.dataset.fix; })); }; });
      el.querySelectorAll('[data-re]').forEach(function (b) {
        b.onclick = function () {
          b.disabled = true;
          sb.from('long_term_defects').update({ status: 'open', close_photo_path: null }).eq('id', b.dataset.re).then(function (r2) {
            if (r2.error) { b.disabled = false; toast('הפתיחה מחדש לא הצליחה'); return; }
            toast('הליקוי נפתח מחדש'); viewDefects(main());
          });
        };
      });
    });
  }
  function closeDefect(d) {
    var blob = null;
    J.sheet('<h3>✓ טופל</h3><p>' + esc(d.text) + '</p>' +
      '<label class="btn btn-line cam-wide">📷 צרף תמונה של התיקון (לא חובה)<input type="file" accept="image/*" capture="environment" id="cfPh" hidden></label>' +
      '<div id="cfPrev" class="thumbs"></div>' +
      '<div class="stack"><button class="btn btn-primary" id="cfOk">✓ סימון שטופל</button><button class="btn btn-ghost" id="cfNo">ביטול</button></div>');
    $('cfNo').onclick = J.closeSheet;
    $('cfPh').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      compress(f).then(function (b) { blob = b; $('cfPrev').innerHTML = '<img class="thumb" src="' + URL.createObjectURL(b) + '" alt="תמונת תיקון">'; });
    };
    $('cfOk').onclick = function () {
      var row = { status: 'done' };
      var p = Promise.resolve();
      if (blob) {
        var path = d.branch_id + '/defects/' + d.id + '-' + Date.now() + '.jpg';
        row.close_photo_path = path;
        p = idbPut(path, blob).then(function () { var q = photoq(); q.push(path); setPhotoq(q); });
      }
      p.then(function () {
        queueDefect({ op: 'update', id: d.id, row: row });
        J.closeSheet(); toast(navigator.onLine ? 'סומן שטופל' : 'נשמר בטלפון. יישלח כשתחזור הקליטה');
        setTimeout(function () { if (S.tab === 'defects') viewDefects(main()); }, navigator.onLine ? 1200 : 0);
      });
    };
  }
  function newDefect() {
    var bs = S.branches; var bid = defBranch || (bs.length === 1 ? bs[0].id : (bs[0] && bs[0].id));
    J.sheet('<h3>＋ ליקוי ארוך טווח</h3>' +
      (bs.length > 1 ? '<div class="lbl">סניף</div><div class="chips" id="ndBr">' + bs.map(function (b) { return '<button class="chip' + (b.id === bid ? ' on' : '') + '" data-b="' + b.id + '">' + esc(b.name) + '</button>'; }).join('') + '</div>' : '') +
      '<label class="field"><span>מה צריך לתקן</span><textarea class="input ta" id="ndText" rows="2"></textarea></label>' +
      '<label class="field"><span>אחראי</span><input class="input" id="ndOwner" placeholder="לא חובה"></label>' +
      '<label class="field"><span>תאריך יעד</span><input class="input" type="date" id="ndDue"></label>' +
      '<div class="stack"><button class="btn btn-primary" id="ndOk">הוספת ליקוי</button></div>');
    document.querySelectorAll('#ndBr .chip').forEach(function (c) { c.onclick = function () { bid = c.dataset.b; document.querySelectorAll('#ndBr .chip').forEach(function (x) { x.classList.toggle('on', x === c); }); }; });
    setTimeout(function () { $('ndText').focus(); }, 60);
    $('ndOk').onclick = function () {
      var t = $('ndText').value.trim(); if (!t) { toast('כתבו מה צריך לתקן'); return; }
      var id = uuid();
      queueDefect({ op: 'insert', id: id, row: { id: id, branch_id: bid, text: t, owner: $('ndOwner').value.trim() || null, due_date: $('ndDue').value || null, created_by: uid() } });
      J.closeSheet(); toast('הליקוי נוסף');
      setTimeout(function () { viewDefects(main()); }, navigator.onLine ? 1200 : 0);
    };
  }

  window.JEMS_AUDIT = {
    views: { audit: viewAudit, report: viewReport, defects: viewDefects },
    openNew: openNew, home: home, bindOpen: bindOpen, scorePill: scorePill, start: start, sync: sync,
    saveMeta: saveMeta, loadMeta: loadMeta,
    // shared with tasting.js
    _i: { store: store, cloudRow: cloudRow, local: local, setLocal: setLocal, uuid: uuid, compress: compress, idbPut: idbPut, idbDel: idbDel, photoq: photoq, setPhotoq: setPhotoq,
      loadThumbs: loadThumbs, photoUrl: photoUrl, copy: copy, pendingCount: pendingCount, syncBadge: syncBadge, branch: branch, lsGet: lsGet, lsSet: lsSet, key: key,
      dmy: dmy, hm: hm, dm: dm, fmt1: fmt1, r1: r1, getAudit: getAudit, minCov: function (row) { return row ? minCov(row) : curRules().min_coverage; }, curRules: curRules, rulesOf: rulesOf, SIG: SIG, REASONS: REASONS, uid: uid, clone: clone, sync: sync,
      finishing: finishing, takeFinished: takeFinished, editing: editing, editTag: editTag, idbGet: idbGet, today: today, colors: colors, tone: tone, compute: compute, itemResult: itemResult },
    // exposed for tests
    _compute: compute, _buildSnap: buildSnap, _waText: waText
  };
})();
