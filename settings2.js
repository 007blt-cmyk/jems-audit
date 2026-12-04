/* ביקור סניף · JEM'S · 2.0 · שלב 6ב: הוספת סניף, מחלקות וסעיפים, תבנית לקוח סמוי, קריטריוני מנות, גיבוי */
(function () {
  'use strict';
  var J = window.JEMS, A = window.JEMS_AUDIT, I = A._i, sb = J.sb, S = J.state, esc = J.esc, toast = J.toast;
  function $(id) { return document.getElementById(id); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  function head(title, sub, extra) {
    return '<div class="fhead"><button class="icon-btn" id="sBack" aria-label="חזרה">→</button><div class="ft"><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + (extra || '') + '</div>';
  }
  function bindBack(fn) { var b = $('sBack'); if (b) b.onclick = fn; }
  function guard(m) {
    if (!J.isAdmin()) { m.innerHTML = J.emptyBox('🔒', 'רק מנהל-על', 'המסך הזה פתוח רק למנהל-על.', 'חזרה לבית', 'sHome'); $('sHome').onclick = function () { J.go('home'); }; return false; }
    return true;
  }
  function offline() { if (!navigator.onLine) { toast('אין קליטה. שינוי הגדרות אפשרי רק עם חיבור.'); return true; } return false; }
  function busy(b, on, label) { if (!b) return; b.disabled = on; if (on) { b.dataset.l = b.innerHTML; b.innerHTML = '<span class="spin"></span> ' + (label || 'שומר…'); } else if (b.dataset.l) b.innerHTML = b.dataset.l; }
  function saveMeta() { A.saveMeta(S.me.id, { me: S.me, roles: S.roles, branches: S.branches, general: S.general, tasting: S.tasting, mystery: S.mystery, shortcuts: S.shortcuts }); }
  function errText(e) {
    var m = (e && (e.message || e.msg)) || '';
    var map = { not_allowed: 'אין הרשאה. רק מנהל-על.', bad_name: 'כתבו שם.', name_taken: 'כבר יש סניף בשם הזה.', bad_dept: 'לכל מחלקה חייב להיות שם.', bad_item: 'לכל סעיף חייב להיות טקסט.', dup_item: 'מזהה סעיף כפול. נסו שוב.', dup_dept: 'מזהה מחלקה כפול. נסו שוב.' };
    for (var k in map) if (m.indexOf(k) >= 0) return map[k];
    if (/fetch|network|Failed/i.test(m)) return 'אין חיבור לרשת. נסו שוב.';
    return 'השמירה לא הצליחה. נסו שוב.';
  }
  function reloadBranches() {
    return sb.from('branches').select('id,code,name,ownership,sort,config').eq('active', true).order('sort').then(function (r) {
      if (!r.error && r.data) { S.branches = r.data; saveMeta(); }
    });
  }
  function ordered(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return false; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; return true; }
  function askLeave(onSave, onLeave) {
    J.sheet('<h3>יש שינויים שלא נשמרו</h3><p class="muted small">אם תצא עכשיו, השינויים במסך הזה לא יישמרו.</p>' +
      '<div class="stack"><button class="btn btn-primary" id="lvSave">💾 שמירה</button><button class="btn btn-line" id="lvGo">יציאה בלי לשמור</button><button class="btn btn-ghost" id="lvStay">המשיכו לערוך</button></div>');
    $('lvSave').onclick = function () { J.closeSheet(); onSave(); };
    $('lvGo').onclick = function () { J.closeSheet(); onLeave(); };
    $('lvStay').onclick = J.closeSheet;
  }
  function bn(id) { var b = S.branches.find(function (x) { return x.id === id; }); return b || null; }

  // ======================================================================
  // add branch
  // ======================================================================
  function addBranch() {
    if (!J.isAdmin()) return;
    var st = { own: 'franchise', from: (S.branches[0] || {}).id || '' };
    function draw() {
      var nm = $('nbName') ? $('nbName').value : '';
      J.sheet('<h3>＋ סניף חדש</h3>' +
        '<label class="field"><span>שם הסניף</span><input class="input" id="nbName" value="' + esc(nm) + '" maxlength="40" placeholder="למשל: חיפה"></label>' +
        '<div class="lbl">חברה או זיכיון</div><div class="chips" id="nbOwn">' + [['company', 'חברה'], ['franchise', 'זיכיון']].map(function (o) { return '<button class="chip' + (st.own === o[0] ? ' on' : '') + '" data-o="' + o[0] + '" aria-pressed="' + (st.own === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<div class="lbl">להעתיק את המחלקות והסעיפים מ…</div><div class="chips" id="nbFrom">' + S.branches.map(function (b) { return '<button class="chip' + (st.from === b.id ? ' on' : '') + '" data-f="' + b.id + '" aria-pressed="' + (st.from === b.id) + '">' + esc(b.name) + '</button>'; }).join('') +
        '<button class="chip' + (st.from === '' ? ' on' : '') + '" data-f="" aria-pressed="' + (st.from === '') + '">בלי העתקה</button></div>' +
        '<p class="muted small">ההעתקה כוללת מחלקות, סעיפים, קריטי, בזק וספי טמפרטורה. נמענים ויעד לא מועתקים. אחר כך אפשר לערוך הכל.</p>' +
        '<div class="stack"><button class="btn btn-primary" id="nbSave">💾 יצירת סניף</button><button class="btn btn-ghost" id="nbNo">ביטול</button></div>');
      var sh = $('sheet');
      sh.querySelectorAll('[data-o]').forEach(function (x) { x.onclick = function () { st.own = x.dataset.o; draw(); }; });
      sh.querySelectorAll('[data-f]').forEach(function (x) { x.onclick = function () { st.from = x.dataset.f; draw(); }; });
      if (nm) $('nbName').value = nm;
      $('nbNo').onclick = J.closeSheet;
      $('nbSave').onclick = function () {
        var n = $('nbName').value.trim();
        if (!n) { toast('כתבו שם לסניף'); $('nbName').focus(); return; }
        if (offline()) return;
        var b = this; busy(b, true);
        sb.rpc('admin_add_branch', { p_name: n, p_ownership: st.own, p_copy_from: st.from || null }).then(function (r) {
          if (r.error) { busy(b, false); toast(errText(r.error)); return; }
          return reloadBranches().then(function () { J.closeSheet(); toast('הסניף נוצר'); J.go('branches'); });
        }, function (er) { busy(b, false); toast(errText(er)); });
      };
    }
    draw();
  }

  // ======================================================================
  // departments and items, per branch
  // ======================================================================
  var CATS = [['clean', 'ניקיון'], ['service', 'שירות'], ['product', 'מוצר'], ['safety', 'בטיחות']];
  var EMO = ['🏠', '📋', '🍺', '🍳', '🎫', '🧽', '🏃', '🎉', '🚻', '📦', '📅', '🛎️', '🗄️', '🔥', '❄️', '🧴'];
  var D = null; // { bid, depts }
  function load(bid) { var b = bn(bid); if (!b) return false; D = { bid: bid, depts: clone((b.config || {}).depts || []) }; return true; }
  function persist(btn, done, fail) {
    if (offline()) { if (fail) fail(); return; }
    busy(btn, true);
    sb.rpc('admin_set_branch_depts', { p_id: D.bid, p_depts: D.depts }).then(function (r) {
      busy(btn, false);
      if (r.error) { toast(errText(r.error)); if (fail) fail(); return; }
      var b = bn(D.bid); if (b) b.config = Object.assign({}, b.config, { depts: clone(D.depts) });
      S.general = Object.assign({}, S.general, { config_version: (Number((S.general || {}).config_version) || 1) + 1 });
      saveMeta(); done();
    }, function (er) { busy(btn, false); toast(errText(er)); if (fail) fail(); });
  }
  function visItems(d) { return (d.items || []).filter(function (i) { return !i.hidden; }); }

  function viewDepts(m, param) {
    if (!guard(m)) return;
    if (!param) {
      m.innerHTML = head('מחלקות וסעיפים', 'בחרו סניף לעריכה') + '<div class="list">' + S.branches.map(function (b) {
        var ds = (b.config || {}).depts || [], n = 0; ds.forEach(function (d) { n += visItems(d).length; });
        return '<button class="item tap" data-b="' + b.id + '"><div class="t"><b>' + esc(b.name) + '</b><small>' + ds.length + ' מחלקות · ' + n + ' סעיפים</small></div><span class="go" aria-hidden="true">←</span></button>';
      }).join('') + '</div><p class="muted small">שינוי נכנס לביקורות חדשות בלבד. ביקורות שמורות נשארות עם מה שהיה.</p>';
      bindBack(function () { J.go('settings'); });
      m.querySelectorAll('[data-b]').forEach(function (x) { x.onclick = function () { J.go('depts', x.dataset.b); }; });
      return;
    }
    var bid = param.split('~')[0];
    if (!load(bid)) { J.go('depts'); return; }
    var b = bn(bid);
    function back() { load(bid); }
    m.innerHTML = head(esc(b.name), 'מחלקות וסעיפים', '<button class="btn btn-sm" id="dNew">＋ מחלקה</button>') +
      '<div class="notice"><p class="small">כל שינוי נשמר מיד ונכנס לביקורות חדשות. סעיף שמוחקים מוסתר ולא נמחק, כך שהיסטוריה לא נפגעת.</p></div>' +
      '<div class="list" id="dList">' + D.depts.map(function (d, i) {
        var its = visItems(d), cr = its.filter(function (x) { return x.critical; }).length, qk = its.filter(function (x) { return x.quick; }).length;
        return '<div class="item col dcard' + (d.hidden ? ' off' : '') + '"><button class="dmain" data-e="' + i + '" aria-label="עריכת ' + esc(d.name) + '"><span class="t"><b>' + esc(d.icon || '') + ' ' + esc(d.name) + (d.hidden ? ' <span class="pill">מוסתרת</span>' : '') + (d.monthly ? ' <span class="pill">חודשית</span>' : '') + '</b>' +
          '<small>' + its.length + ' סעיפים · ' + cr + ' קריטיים · ' + qk + ' בבזק · משקל ' + (d.weight != null ? d.weight : 1) + '</small></span><span class="go" aria-hidden="true">←</span></button>' +
          '<div class="row2"><button class="btn btn-sm btn-line" data-up="' + i + '" aria-label="הזז למעלה"' + (i === 0 ? ' disabled' : '') + '>↑</button><button class="btn btn-sm btn-line" data-dn="' + i + '" aria-label="הזז למטה"' + (i === D.depts.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button class="btn btn-sm btn-line" data-hd="' + i + '">' + (d.hidden ? '👁️ הצגה' : '🙈 הסתרה') + '</button></div></div>';
      }).join('') + '</div>' +
      '<div class="stack"><button class="btn btn-line" id="dCopy">📋 החלפה בהעתק מסניף אחר</button></div>';
    bindBack(function () { J.go('depts'); });
    $('dNew').onclick = function () {
      D.depts.push({ id: uid('d'), cat: 'service', icon: '📌', name: 'מחלקה חדשה', items: [], weight: 1, monthly: false, tasting: false });
      persist(null, function () { J.go('depts', bid + '~' + (D.depts.length - 1)); }, back);
    };
    m.querySelectorAll('[data-e]').forEach(function (x) { x.onclick = function () { J.go('depts', bid + '~' + x.dataset.e); }; });
    m.querySelectorAll('[data-up]').forEach(function (x) { x.onclick = function () { var i = Number(x.dataset.up); if (ordered(D.depts, i, -1)) persist(x, function () { viewDepts(m, bid); }, back); }; });
    m.querySelectorAll('[data-dn]').forEach(function (x) { x.onclick = function () { var i = Number(x.dataset.dn); if (ordered(D.depts, i, 1)) persist(x, function () { viewDepts(m, bid); }, back); }; });
    m.querySelectorAll('[data-hd]').forEach(function (x) { x.onclick = function () { var d = D.depts[Number(x.dataset.hd)]; d.hidden = !d.hidden; persist(x, function () { viewDepts(m, bid); toast(d.hidden ? 'המחלקה הוסתרה' : 'המחלקה חזרה'); }, back); }; });
    $('dCopy').onclick = function () {
      var src = null;
      function draw() {
        J.sheet('<h3>📋 החלפה בהעתק</h3><p class="muted small">כל המחלקות והסעיפים של ' + esc(b.name) + ' יוחלפו בעותק של הסניף שתבחרו. ביקורות שמורות לא משתנות.</p>' +
          '<div class="chips">' + S.branches.filter(function (x) { return x.id !== bid; }).map(function (x) { return '<button class="chip' + (src === x.id ? ' on' : '') + '" data-s="' + x.id + '" aria-pressed="' + (src === x.id) + '">' + esc(x.name) + '</button>'; }).join('') + '</div>' +
          '<div class="stack"><button class="btn btn-danger" id="cpGo"' + (src ? '' : ' disabled') + '>החלפה</button><button class="btn btn-ghost" id="cpNo">ביטול</button></div>');
        $('sheet').querySelectorAll('[data-s]').forEach(function (x) { x.onclick = function () { src = x.dataset.s; draw(); }; });
        $('cpNo').onclick = J.closeSheet;
        $('cpGo').onclick = function () {
          var s = bn(src); if (!s) return;
          D.depts = clone((s.config || {}).depts || []);
          persist(this, function () { J.closeSheet(); toast('הועתק מ' + s.name); viewDepts(m, bid); }, back);
        };
      }
      draw();
    };
  }

  function viewDeptEdit(m, param) {
    var p = param.split('~'), bid = p[0], idx = Number(p[1]);
    if (!D || D.bid !== bid) load(bid);
    var d = D && D.depts[idx];
    if (!d) { J.go('depts', bid); return; }
    var b = bn(bid), orig = JSON.stringify(d);
    function keep() {
      var n = $('eName'); if (n) d.name = n.value.trim() || d.name;
      var ic = $('eIcon'); if (ic) d.icon = ic.value.trim();
      var w = $('eW'); if (w && w.value !== '') d.weight = Math.max(0.5, Math.min(3, Number(w.value) || 1));
      m.querySelectorAll('[data-lb]').forEach(function (x) { var it = d.items[Number(x.dataset.lb)]; if (it) it.label = x.value; });
      m.querySelectorAll('[data-mx]').forEach(function (x) { var it = d.items[Number(x.dataset.mx)]; if (it) { if (x.value === '') delete it.max; else it.max = Number(x.value); } });
      m.querySelectorAll('[data-mn]').forEach(function (x) { var it = d.items[Number(x.dataset.mn)]; if (it) { if (x.value === '') delete it.min; else it.min = Number(x.value); } });
    }
    function draw() {
      m.innerHTML = head(esc(d.name), esc(b.name) + ' · עריכת מחלקה') +
        '<label class="field"><span>שם המחלקה</span><input class="input" id="eName" value="' + esc(d.name) + '" maxlength="40"></label>' +
        '<div class="gen2"><label class="field"><span>אייקון</span><input class="input" id="eIcon" value="' + esc(d.icon || '') + '" maxlength="4" aria-label="אייקון"></label>' +
        '<label class="field"><span>משקל בציון</span><input class="input num" id="eW" type="number" inputmode="decimal" step="0.5" min="0.5" max="3" value="' + (d.weight != null ? d.weight : 1) + '"></label></div>' +
        '<div class="chips emo">' + EMO.map(function (e) { return '<button class="chip" data-em="' + e + '" aria-label="אייקון ' + e + '">' + e + '</button>'; }).join('') + '</div>' +
        '<div class="lbl">סוג</div><div class="chips">' + CATS.map(function (c) { return '<button class="chip' + (d.cat === c[0] ? ' on' : '') + '" data-c="' + c[0] + '" aria-pressed="' + (d.cat === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>' +
        '<div class="lbl">מתי היא מופיעה</div><div class="chips"><button class="chip' + (!d.monthly ? ' on' : '') + '" data-mo="0" aria-pressed="' + !d.monthly + '">בכל ביקורת</button><button class="chip' + (d.monthly ? ' on' : '') + '" data-mo="1" aria-pressed="' + !!d.monthly + '">בביקורת מלאה בלבד</button></div>' +
        '<h3 class="sec">סעיפים · ' + visItems(d).length + '</h3>' +
        '<div class="list" id="iList">' + d.items.map(function (it, i) {
          var t = it.kind === 'temp';
          return '<div class="item col icard' + (it.hidden ? ' off' : '') + '">' +
            '<textarea class="input ta" rows="2" data-lb="' + i + '" aria-label="טקסט הסעיף" maxlength="200">' + esc(it.label) + '</textarea>' +
            '<div class="chips"><button class="chip' + (it.critical ? ' on' : '') + '" data-cr="' + i + '" aria-pressed="' + !!it.critical + '">⚠️ קריטי</button>' +
            '<button class="chip' + (it.quick ? ' on' : '') + '" data-qk="' + i + '" aria-pressed="' + !!it.quick + '">⚡ בבזק</button>' +
            '<button class="chip' + (t ? ' on' : '') + '" data-tp="' + i + '" aria-pressed="' + t + '">🌡️ טמפרטורה</button></div>' +
            (t ? '<div class="gen2"><label class="field"><span>עד (מקסימום)</span><input class="input num" type="number" inputmode="decimal" data-mx="' + i + '" value="' + (it.max != null ? it.max : '') + '" placeholder="למשל 4"></label>' +
              '<label class="field"><span>מעל (מינימום)</span><input class="input num" type="number" inputmode="decimal" data-mn="' + i + '" value="' + (it.min != null ? it.min : '') + '" placeholder="לא חובה"></label></div>' : '') +
            '<div class="row2"><button class="btn btn-sm btn-line" data-iu="' + i + '" aria-label="הזז למעלה"' + (i === 0 ? ' disabled' : '') + '>↑</button><button class="btn btn-sm btn-line" data-id="' + i + '" aria-label="הזז למטה"' + (i === d.items.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button class="btn btn-sm btn-line" data-ih="' + i + '">' + (it.hidden ? '👁️ הצגה' : '🙈 הסתרה') + '</button></div></div>';
        }).join('') + '</div>' +
        '<button class="btn btn-line" id="iNew">＋ סעיף</button>' +
        '<div class="stack sticky-save"><button class="btn btn-primary" id="eSave">💾 שמירה</button></div>';
      bindBack(function () {
        keep();
        if (JSON.stringify(d) === orig) { J.go('depts', bid); return; }
        askLeave(function () { $('eSave').click(); }, function () { J.go('depts', bid); });
      });
      m.querySelectorAll('[data-em]').forEach(function (x) { x.onclick = function () { $('eIcon').value = x.dataset.em; }; });
      m.querySelectorAll('[data-c]').forEach(function (x) { x.onclick = function () { keep(); d.cat = x.dataset.c; draw(); }; });
      m.querySelectorAll('[data-mo]').forEach(function (x) { x.onclick = function () { keep(); d.monthly = x.dataset.mo === '1'; draw(); }; });
      m.querySelectorAll('[data-cr]').forEach(function (x) { x.onclick = function () { keep(); var it = d.items[Number(x.dataset.cr)]; it.critical = !it.critical; draw(); }; });
      m.querySelectorAll('[data-qk]').forEach(function (x) { x.onclick = function () { keep(); var it = d.items[Number(x.dataset.qk)]; it.quick = !it.quick; draw(); }; });
      m.querySelectorAll('[data-tp]').forEach(function (x) { x.onclick = function () { keep(); var it = d.items[Number(x.dataset.tp)]; if (it.kind === 'temp') { it.kind = 'check'; delete it.max; delete it.min; } else it.kind = 'temp'; draw(); }; });
      m.querySelectorAll('[data-iu]').forEach(function (x) { x.onclick = function () { keep(); ordered(d.items, Number(x.dataset.iu), -1); draw(); }; });
      m.querySelectorAll('[data-id]').forEach(function (x) { x.onclick = function () { keep(); ordered(d.items, Number(x.dataset.id), 1); draw(); }; });
      m.querySelectorAll('[data-ih]').forEach(function (x) { x.onclick = function () { keep(); var it = d.items[Number(x.dataset.ih)]; it.hidden = !it.hidden; draw(); }; });
      $('iNew').onclick = function () { keep(); d.items.push({ id: uid('i'), kind: 'check', label: '', quick: false, critical: false }); draw(); var l = m.querySelectorAll('[data-lb]'); if (l.length) l[l.length - 1].focus(); };
      $('eSave').onclick = function () {
        keep();
        if (!d.name) { toast('כתבו שם למחלקה'); return; }
        var empty = d.items.find(function (it) { return !it.hidden && !String(it.label || '').trim(); });
        if (empty) { toast('יש סעיף בלי טקסט. מלאו או הסתירו אותו.'); return; }
        d.items.forEach(function (it) { it.label = String(it.label || '').trim() || '(ללא טקסט)'; });
        var bad = d.items.find(function (it) { return it.kind === 'temp' && !it.hidden && it.max == null && it.min == null; });
        if (bad) { toast('לסעיף טמפרטורה צריך "עד" או "מעל": ' + bad.label); return; }
        persist(this, function () { toast('נשמר. נכנס לביקורות חדשות.'); J.go('depts', bid); });
      };
    }
    draw();
  }

  // ======================================================================
  // mystery shopper template
  // ======================================================================
  function saveSetting(key, nv, btn, done) {
    if (offline()) return;
    nv.version = (Number(nv.version) || 1) + 1;
    busy(btn, true);
    sb.from('settings').upsert({ key: key, value: nv, updated_by: S.me.id }).select('key').then(function (r) {
      busy(btn, false);
      if (r.error || !r.data || !r.data.length) { toast('השמירה לא הצליחה. נסו שוב.'); return; }
      S[key] = nv; saveMeta(); done();
    }, function () { busy(btn, false); toast('השמירה לא הצליחה. נסו שוב.'); });
  }
  var KINDS = { yn: 'כן או לא', r5: 'דירוג 1 עד 5', beerq: 'שאלת הבירה' };
  var MT = null, MT0 = ''; // working copy of settings.mystery, and its state when opened

  function viewMtpl(m, param) {
    if (!guard(m)) return;
    if (!MT) MT = clone(S.mystery || {});
    MT.stages = MT.stages || []; MT.food_criteria = MT.food_criteria || []; MT.beer_questions = MT.beer_questions || [];
    MT.colors = MT.colors || { green: 8, yellow: 6 };
    if (!MT0) MT0 = JSON.stringify(MT);
    if (param && param.indexOf('s') === 0) { stageEdit(m, Number(param.slice(1))); return; }
    function keep() {
      var g = $('mG'), y = $('mY'); if (g && y) MT.colors = { green: Number(g.value), yellow: Number(y.value) };
      m.querySelectorAll('[data-fc]').forEach(function (x) { MT.food_criteria[Number(x.dataset.fc)].label = x.value; });
      m.querySelectorAll('[data-bq]').forEach(function (x) { MT.beer_questions[Number(x.dataset.bq)].q = x.value; });
      m.querySelectorAll('[data-bk]').forEach(function (x) { MT.beer_questions[Number(x.dataset.bk)].key = x.value; });
    }
    m.innerHTML = head('תבנית לקוח סמוי', 'שלבים, סעיפים ושאלות הבירה') +
      '<div class="notice"><p class="small">נכנס לביקורים חדשים ולקישורים שעוד לא נפתחו. ביקורים שמורים נשארים כמו שהיו.</p></div>' +
      '<h3 class="sec">שלבי הביקור · ' + MT.stages.length + '</h3><div class="list">' + MT.stages.map(function (s, i) {
        return '<div class="item col dcard"><button class="dmain" data-s="' + i + '"><span class="t"><b>' + esc(s.icon || '') + ' ' + esc(s.name) + '</b><small>' + (s.dishes ? 'כל פריט מהחשבון · ' : '') + (s.prices ? 'בדיקת מחירים, בלי ציון · ' : '') + (s.items || []).length + ' סעיפים</small></span><span class="go" aria-hidden="true">←</span></button>' +
          '<div class="row2"><button class="btn btn-sm btn-line" data-su="' + i + '" aria-label="הזז למעלה"' + (i === 0 ? ' disabled' : '') + '>↑</button><button class="btn btn-sm btn-line" data-sd="' + i + '" aria-label="הזז למטה"' + (i === MT.stages.length - 1 ? ' disabled' : '') + '>↓</button>' +
          (s.dishes || s.prices || (s.items || []).some(function (it) { return it.kind === 'beerq'; }) ? '' : '<button class="btn btn-sm btn-line xdanger" data-sx="' + i + '">🗑️ מחיקה</button>') + '</div></div>';
      }).join('') + '</div><button class="btn btn-line" id="sNew">＋ שלב</button>' +
      '<h3 class="sec">ספי צבע</h3><div class="gen2"><label class="field"><span>🟢 ירוק מ-</span><input class="input num" id="mG" type="number" inputmode="decimal" step="0.1" min="1" max="10" value="' + MT.colors.green + '"></label>' +
      '<label class="field"><span>🟡 צהוב מ-</span><input class="input num" id="mY" type="number" inputmode="decimal" step="0.1" min="1" max="10" value="' + MT.colors.yellow + '"></label></div>' +
      '<h3 class="sec">קריטריונים למנה בחשבון</h3><div class="list">' + MT.food_criteria.map(function (c, i) {
        return '<div class="item"><input class="input" data-fc="' + i + '" value="' + esc(c.label) + '" aria-label="קריטריון ' + (i + 1) + '" maxlength="40"><button class="icon-btn" data-fx="' + i + '" aria-label="מחיקת קריטריון">✕</button></div>';
      }).join('') + '</div><button class="btn btn-line btn-sm" id="fNew">＋ קריטריון</button>' +
      '<h3 class="sec">שאלות הבירה · ' + MT.beer_questions.length + '</h3><p class="muted small">הלקוח הסמוי שואל שאלה אחת, בסבב בין הביקורים. בשדה השני כותבים את התשובה הנכונה, למבקר.</p><div class="list">' + MT.beer_questions.map(function (q, i) {
        return '<div class="item col"><label class="field"><span>השאלה</span><input class="input" data-bq="' + i + '" value="' + esc(q.q) + '" maxlength="120"></label>' +
          '<label class="field"><span>נקודות מפתח לתשובה</span><textarea class="input ta" rows="3" data-bk="' + i + '" maxlength="500">' + esc(q.key || '') + '</textarea></label>' +
          '<div class="row2"><button class="btn btn-sm btn-line xdanger" data-bx="' + i + '">🗑️ מחיקת שאלה</button></div></div>';
      }).join('') + '</div><button class="btn btn-line btn-sm" id="bNew">＋ שאלה</button>' +
      '<p class="muted small">זמני הביקור (כניסה, פנייה, הזמנה…) והפערים ביניהם קבועים כרגע.</p>' +
      '<div class="stack sticky-save"><button class="btn btn-primary" id="mSave">💾 שמירה</button></div>';
    function leave() { MT = null; MT0 = ''; J.go('settings'); }
    bindBack(function () {
      keep();
      if (JSON.stringify(MT) === MT0) { leave(); return; }
      askLeave(function () { $('mSave').click(); }, leave);
    });
    function rerender() { viewMtpl(m, 'r'); }
    m.querySelectorAll('[data-s]').forEach(function (x) { x.onclick = function () { keep(); J.go('mtpl', 's' + x.dataset.s); }; });
    m.querySelectorAll('[data-su]').forEach(function (x) { x.onclick = function () { keep(); ordered(MT.stages, Number(x.dataset.su), -1); rerender(); }; });
    m.querySelectorAll('[data-sd]').forEach(function (x) { x.onclick = function () { keep(); ordered(MT.stages, Number(x.dataset.sd), 1); rerender(); }; });
    m.querySelectorAll('[data-sx]').forEach(function (x) {
      x.onclick = function () {
        keep(); var i = Number(x.dataset.sx), s = MT.stages[i];
        if ((s.items || []).some(function (it) { return it.kind === 'beerq'; })) { toast('בשלב הזה יש את שאלת הבירה, אי אפשר למחוק אותו.'); return; }
        MT.stages.splice(i, 1); rerender();
      };
    });
    $('sNew').onclick = function () { keep(); MT.stages.push({ id: uid('st'), icon: '📌', name: 'שלב חדש', items: [] }); J.go('mtpl', 's' + (MT.stages.length - 1)); };
    m.querySelectorAll('[data-fx]').forEach(function (x) { x.onclick = function () { keep(); if (MT.food_criteria.length <= 1) { toast('צריך לפחות קריטריון אחד.'); return; } MT.food_criteria.splice(Number(x.dataset.fx), 1); rerender(); }; });
    $('fNew').onclick = function () { keep(); MT.food_criteria.push({ id: uid('fc'), label: '' }); rerender(); };
    m.querySelectorAll('[data-bx]').forEach(function (x) { x.onclick = function () { keep(); MT.beer_questions.splice(Number(x.dataset.bx), 1); rerender(); }; });
    $('bNew').onclick = function () { keep(); MT.beer_questions.push({ id: uid('bq_'), q: '', key: '' }); rerender(); };
    $('mSave').onclick = function () {
      keep();
      var c = MT.colors;
      if (!(c.green > c.yellow && c.yellow >= 1 && c.green <= 10)) { toast('הירוק צריך להיות גבוה מהצהוב, בין 1 ל-10'); return; }
      if (MT.food_criteria.some(function (x) { return !String(x.label).trim(); })) { toast('יש קריטריון בלי שם'); return; }
      if (MT.beer_questions.some(function (x) { return !String(x.q).trim(); })) { toast('יש שאלת בירה בלי טקסט'); return; }
      MT.food_criteria.forEach(function (x) { x.label = x.label.trim(); });
      MT.beer_questions.forEach(function (x) { x.q = x.q.trim(); x.key = String(x.key || '').trim(); });
      saveSetting('mystery', clone(MT), this, function () { MT = null; MT0 = ''; toast('נשמר. נכנס לביקורים חדשים.'); J.go('settings'); });
    };
  }

  function stageEdit(m, si) {
    var s = MT.stages[si];
    if (!s) { J.go('mtpl'); return; }
    s.items = s.items || [];
    function keep() {
      var n = $('stName'); if (n) s.name = n.value.trim() || s.name;
      var ic = $('stIcon'); if (ic) s.icon = ic.value.trim();
      var h = $('stHint'); if (h) { if (h.value.trim()) s.hint = h.value.trim(); else delete s.hint; }
      m.querySelectorAll('[data-lb]').forEach(function (x) { s.items[Number(x.dataset.lb)].label = x.value; });
      m.querySelectorAll('[data-nh]').forEach(function (x) { var it = s.items[Number(x.dataset.nh)]; if (x.value.trim()) it.note_hint = x.value.trim(); else delete it.note_hint; });
    }
    function draw() {
      m.innerHTML = head(esc(s.name), 'שלב בתבנית הלקוח הסמוי') +
        '<label class="field"><span>שם השלב</span><input class="input" id="stName" value="' + esc(s.name) + '" maxlength="40"></label>' +
        '<label class="field"><span>אייקון</span><input class="input" id="stIcon" value="' + esc(s.icon || '') + '" maxlength="4"></label>' +
        '<label class="field"><span>הנחיה למבקר</span><input class="input" id="stHint" value="' + esc(s.hint || '') + '" maxlength="120" placeholder="לא חובה"></label>' +
        (s.dishes ? '<p class="muted small">בשלב הזה המבקר רושם גם כל פריט מהחשבון. זה קבוע.</p>' : '') + (s.prices ? '<p class="muted small">שלב המחירים הוא בדיקה בלי ציון, ובלי סעיפים.</p>' : '') +
        '<h3 class="sec">סעיפים · ' + s.items.length + '</h3><div class="list">' + s.items.map(function (it, i) {
          var fixed = it.kind === 'beerq';
          return '<div class="item col icard"><textarea class="input ta" rows="2" data-lb="' + i + '" maxlength="200" aria-label="טקסט הסעיף">' + esc(it.label) + '</textarea>' +
            (fixed ? '<p class="muted small">שאלת הבירה. אי אפשר לשנות סוג או למחוק.</p>' : '<div class="chips">' + ['yn', 'r5'].map(function (k) { return '<button class="chip' + (it.kind === k ? ' on' : '') + '" data-k="' + i + ':' + k + '" aria-pressed="' + (it.kind === k) + '">' + KINDS[k] + '</button>'; }).join('') + '</div>') +
            '<label class="field"><span>הערת עזר למבקר</span><input class="input" data-nh="' + i + '" value="' + esc(it.note_hint || '') + '" maxlength="80" placeholder="לא חובה"></label>' +
            '<div class="row2"><button class="btn btn-sm btn-line" data-iu="' + i + '" aria-label="הזז למעלה"' + (i === 0 ? ' disabled' : '') + '>↑</button><button class="btn btn-sm btn-line" data-id="' + i + '" aria-label="הזז למטה"' + (i === s.items.length - 1 ? ' disabled' : '') + '>↓</button>' +
            (fixed ? '' : '<button class="btn btn-sm btn-line xdanger" data-ix="' + i + '">🗑️ מחיקה</button>') + '</div></div>';
        }).join('') + '</div>' + (s.prices ? '' : '<button class="btn btn-line" id="iNew">＋ סעיף</button>') +
        '<div class="stack sticky-save"><button class="btn btn-primary" id="stOk">סיום, חזרה לתבנית</button></div>';
      bindBack(function () { keep(); J.go('mtpl'); });
      m.querySelectorAll('[data-k]').forEach(function (x) { x.onclick = function () { keep(); var p = x.dataset.k.split(':'); s.items[Number(p[0])].kind = p[1]; draw(); }; });
      m.querySelectorAll('[data-iu]').forEach(function (x) { x.onclick = function () { keep(); ordered(s.items, Number(x.dataset.iu), -1); draw(); }; });
      m.querySelectorAll('[data-id]').forEach(function (x) { x.onclick = function () { keep(); ordered(s.items, Number(x.dataset.id), 1); draw(); }; });
      m.querySelectorAll('[data-ix]').forEach(function (x) { x.onclick = function () { keep(); s.items.splice(Number(x.dataset.ix), 1); draw(); }; });
      var nw = $('iNew'); if (nw) nw.onclick = function () { keep(); s.items.push({ id: uid('m_'), kind: 'yn', label: '' }); draw(); var l = m.querySelectorAll('[data-lb]'); if (l.length) l[l.length - 1].focus(); };
      $('stOk').onclick = function () {
        keep();
        if (s.items.some(function (it) { return !String(it.label).trim(); })) { toast('יש סעיף בלי טקסט'); return; }
        s.items.forEach(function (it) { it.label = it.label.trim(); });
        toast('השינוי ממתין. לחצו "שמירה" בתבנית כדי להפעיל.'); J.go('mtpl');
      };
    }
    draw();
  }
  // ======================================================================
  // tasting criteria
  // ======================================================================
  var TT = null, TT0 = '';
  function viewTtpl(m) {
    if (!guard(m)) return;
    if (!TT) TT = clone(S.tasting || {});
    TT.criteria = TT.criteria || []; TT.colors = TT.colors || { green: 4, yellow: 3 };
    if (!TT0) TT0 = JSON.stringify(TT);
    function keep() {
      m.querySelectorAll('[data-c]').forEach(function (x) { TT.criteria[Number(x.dataset.c)].label = x.value; });
      var g = $('tG'), y = $('tY'); if (g && y) TT.colors = { green: Number(g.value), yellow: Number(y.value) };
    }
    function draw() {
      m.innerHTML = head('בדיקת מנות', 'קריטריונים וספי צבע') +
        '<div class="notice"><p class="small">נכנס לבדיקות חדשות. בדיקות שמורות נשארות עם הקריטריונים שהיו.</p></div>' +
        '<h3 class="sec">קריטריונים · ' + TT.criteria.length + '</h3><p class="muted small">כל מנה מדורגת 1 עד 5 בכל קריטריון.</p><div class="list">' + TT.criteria.map(function (c, i) {
          return '<div class="item col"><input class="input" data-c="' + i + '" value="' + esc(c.label) + '" maxlength="50" aria-label="קריטריון ' + (i + 1) + '">' +
            '<div class="row2"><button class="btn btn-sm btn-line" data-u="' + i + '" aria-label="הזז למעלה"' + (i === 0 ? ' disabled' : '') + '>↑</button><button class="btn btn-sm btn-line" data-d="' + i + '" aria-label="הזז למטה"' + (i === TT.criteria.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button class="btn btn-sm btn-line xdanger" data-x="' + i + '">🗑️ מחיקה</button></div></div>';
        }).join('') + '</div><button class="btn btn-line btn-sm" id="cNew">＋ קריטריון</button>' +
        '<h3 class="sec">ספי צבע, בסולם 1 עד 5</h3><div class="gen2"><label class="field"><span>🟢 ירוק מ-</span><input class="input num" id="tG" type="number" inputmode="decimal" step="0.1" min="1" max="5" value="' + TT.colors.green + '"></label>' +
        '<label class="field"><span>🟡 צהוב מ-</span><input class="input num" id="tY" type="number" inputmode="decimal" step="0.1" min="1" max="5" value="' + TT.colors.yellow + '"></label></div>' +
        '<div class="stack sticky-save"><button class="btn btn-primary" id="tSave">💾 שמירה</button></div>';
      function leave() { TT = null; TT0 = ''; J.go('settings'); }
      bindBack(function () {
        keep();
        if (JSON.stringify(TT) === TT0) { leave(); return; }
        askLeave(function () { $('tSave').click(); }, leave);
      });
      m.querySelectorAll('[data-u]').forEach(function (x) { x.onclick = function () { keep(); ordered(TT.criteria, Number(x.dataset.u), -1); draw(); }; });
      m.querySelectorAll('[data-d]').forEach(function (x) { x.onclick = function () { keep(); ordered(TT.criteria, Number(x.dataset.d), 1); draw(); }; });
      m.querySelectorAll('[data-x]').forEach(function (x) { x.onclick = function () { keep(); if (TT.criteria.length <= 1) { toast('צריך לפחות קריטריון אחד.'); return; } TT.criteria.splice(Number(x.dataset.x), 1); draw(); }; });
      $('cNew').onclick = function () { keep(); TT.criteria.push({ id: uid('c'), label: '' }); draw(); var l = m.querySelectorAll('[data-c]'); if (l.length) l[l.length - 1].focus(); };
      $('tSave').onclick = function () {
        keep();
        var c = TT.colors;
        if (!(c.green > c.yellow && c.yellow >= 1 && c.green <= 5)) { toast('הירוק צריך להיות גבוה מהצהוב, בין 1 ל-5'); return; }
        if (TT.criteria.some(function (x) { return !String(x.label).trim(); })) { toast('יש קריטריון בלי שם'); return; }
        TT.criteria.forEach(function (x) { x.label = x.label.trim(); });
        saveSetting('tasting', clone(TT), this, function () { TT = null; TT0 = ''; toast('נשמר. נכנס לבדיקות חדשות.'); J.go('settings'); });
      };
    }
    draw();
  }

  // ======================================================================
  // backup
  // ======================================================================
  function pageAll(table, cols, order) {
    var out = [], size = 500;
    function next(from) {
      return sb.from(table).select(cols).order(order, { ascending: true }).range(from, from + size - 1).then(function (r) {
        if (r.error) throw r.error;
        out = out.concat(r.data || []);
        if ((r.data || []).length === size) return next(from + size);
        return out;
      });
    }
    return next(0);
  }
  function viewBackup(m) {
    if (!guard(m)) return;
    m.innerHTML = head('גיבוי נתונים', 'קובץ אחד עם כל המידע') +
      '<div class="notice"><p class="small">הקובץ כולל סניפים, הגדרות, ספריית מנות, כל הביקורות (כולל הטיוטות), הליקויים והמשוב. הוא לא כולל תמונות, משתמשים וסיסמאות. שמרו אותו במקום בטוח, הוא מכיל מידע עסקי.</p></div>' +
      '<div class="stack"><button class="btn btn-primary" id="bkGo">⬇️ הורדת גיבוי</button></div><p class="muted small" id="bkSt"></p>' +
      '<p class="muted small">גיבוי יומי אוטומטי ייבנה בשלב 7.</p>';
    bindBack(function () { J.go('settings'); });
    $('bkGo').onclick = function () {
      if (offline()) return;
      var b = this; busy(b, true, 'אוסף נתונים…');
      var st = $('bkSt');
      Promise.all([
        sb.from('branches').select('*').order('sort'), sb.from('settings').select('*'), pageAll('dishes', '*', 'created_at'),
        pageAll('audits', '*', 'created_at'), pageAll('long_term_defects', '*', 'created_at'), pageAll('mystery_links', 'id,branch_id,label,valid_from,valid_to,beer_q,used_at,audit_id,created_at', 'created_at'),
        pageAll('feedback', '*', 'created_at')
      ]).then(function (r) {
        for (var i = 0; i < 2; i++) if (r[i].error) throw r[i].error;
        var data = { app: "JEM'S ביקור סניף", version: (window.JEMS_CONFIG || {}).version, exported_at: new Date().toISOString(), by: S.me.email || S.me.id,
          branches: r[0].data, settings: r[1].data, dishes: r[2], audits: r[3], long_term_defects: r[4], mystery_links: r[5], feedback: r[6] };
        var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
        var d = new Date(), p2 = function (n) { return String(n).padStart(2, '0'); };
        var name = 'jems-backup-' + d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '.json';
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
        busy(b, false);
        st.textContent = 'הורד: ' + name + ' · ' + data.audits.length + ' ביקורות, ' + data.long_term_defects.length + ' ליקויים, ' + data.dishes.length + ' מנות, ' + data.branches.length + ' סניפים.';
        toast('הגיבוי ירד');
      }).catch(function () { busy(b, false); toast('הגיבוי לא הצליח. נסו שוב.'); });
    };
  }

  A.views.depts = function (m, p) { if (p && p.indexOf('~') > 0) { if (!guard(m)) return; viewDeptEdit(m, p); } else viewDepts(m, p); };
  A.views.mtpl = function (m, p) { viewMtpl(m, p); };
  A.views.ttpl = viewTtpl;
  A.views.backup = viewBackup;
  window.JEMS_SETTINGS2 = { addBranch: addBranch, reset: function () { MT = null; MT0 = ''; TT = null; TT0 = ''; D = null; } };
})();
