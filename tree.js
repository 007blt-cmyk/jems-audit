/* ביקור סניף · JEM'S · 2.0 · עץ המערכת: כל המבנה במקום אחד, עם משוב לפי סעיף */
(function () {
  'use strict';
  var J = window.JEMS, A = window.JEMS_AUDIT, sb = J.sb, S = J.state, esc = J.esc, toast = J.toast;
  function $(id) { return document.getElementById(id); }
  var ST = { q: '', hidden: false, open: {} };
  var KIND = { yn: 'כן או לא', r5: 'דירוג 1 עד 5', beerq: 'שאלת הבירה' };

  function seesMystery() { return J.isAdmin() || J.has('exec_viewer') || J.has('auditor') || J.has('mystery_internal'); }
  function refBranch() {
    return S.branches.find(function (b) { return (b.config || {}).legacy_id === 'pt'; }) || S.branches.find(function (b) { return b.name === 'פתח תקווה'; }) || null;
  }
  function vis(arr) { return (arr || []).filter(function (x) { return ST.hidden || !x.hidden; }); }
  function liveItems(b) { var out = []; ((b.config || {}).depts || []).forEach(function (d) { if (d.hidden) return; (d.items || []).forEach(function (i) { if (!i.hidden) out.push(i); }); }); return out; }
  function tags(it) {
    var t = [];
    if (it.critical) t.push('<span class="trg crit">⚠️ קריטי</span>');
    if (it.quick) t.push('<span class="trg">⚡ בזק</span>');
    if (it.kind === 'temp') t.push('<span class="trg">🌡️ ' + (it.max != null ? 'עד ' + it.max + '°' : '') + (it.max != null && it.min != null ? ' · ' : '') + (it.min != null ? 'מעל ' + it.min + '°' : '') + '</span>');
    if (it.hidden) t.push('<span class="trg off">🙈 מוסתר</span>');
    return t.join('');
  }
  function fbBtn(path) { return '<button class="icon-btn trfb" data-fb="' + esc(path) + '" aria-label="משוב על ' + esc(path) + '">💬</button>'; }
  function node(key, summary, body, extraCls) {
    return '<details class="trn' + (extraCls ? ' ' + extraCls : '') + '" data-k="' + esc(key) + '"' + (ST.open[key] ? ' open' : '') + '><summary>' + summary + '</summary><div class="trb">' + body + '</div></details>';
  }
  function sumLine(icon, title, sub, path) {
    return '<span class="trs"><span class="trt"><b>' + esc(icon || '') + ' ' + esc(title) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (path ? fbBtn(path) : '') + '</span>';
  }
  function leaf(label, tagHtml, path, extra) {
    return '<div class="trl" data-s="' + esc(String(label).toLowerCase()) + '"><span class="trt"><span class="trlb">' + esc(label) + '</span>' + (tagHtml ? '<span class="trgs">' + tagHtml + '</span>' : '') + (extra || '') + '</span>' + fbBtn(path) + '</div>';
  }

  function branchTree() {
    var ref = refBranch(), refIds = {};
    if (ref) liveItems(ref).forEach(function (i) { refIds[i.id] = 1; });
    return S.branches.map(function (b) {
      var ds = vis((b.config || {}).depts), live = liveItems(b), ids = {}, nItems = 0, nCrit = 0;
      live.forEach(function (i) { ids[i.id] = 1; nItems++; if (i.critical) nCrit++; });
      var diff = '';
      if (ref && b.id !== ref.id) {
        var added = live.filter(function (i) { return !refIds[i.id]; }).length;
        var missing = Object.keys(refIds).filter(function (k) { return !ids[k]; }).length;
        diff = (added || missing) ? ' · מול פתח תקווה: ' + (added ? added + ' נוספו' : '') + (added && missing ? ', ' : '') + (missing ? missing + ' לא קיימים' : '') : ' · זהה לפתח תקווה';
      }
      var body = ds.map(function (d) {
        var its = vis(d.items), dp = b.name + ' › ' + d.name;
        var sub = its.length + ' סעיפים' + (d.monthly ? ' · בביקורת מלאה בלבד' : '') + (d.weight != null && d.weight !== 1 ? ' · משקל ' + d.weight : '') + (d.hidden ? ' · מוסתרת' : '');
        return node('d:' + b.id + ':' + d.id, sumLine(d.icon, d.name, sub, dp),
          its.map(function (it) { return leaf(it.label, tags(it) + (ref && b.id !== ref.id && !refIds[it.id] && !it.hidden ? '<span class="trg new">חדש</span>' : ''), dp + ' › ' + it.label); }).join('') || '<p class="muted small">אין סעיפים</p>',
          d.hidden ? 'off' : '');
      }).join('');
      return node('b:' + b.id, sumLine('🏬', b.name, (b.ownership === 'franchise' ? 'זיכיון' : 'חברה') + ' · ' + ds.filter(function (d) { return !d.hidden; }).length + ' מחלקות · ' + nItems + ' סעיפים · ' + nCrit + ' קריטיים' + diff, b.name), body);
    }).join('');
  }
  function mysteryTree() {
    var t = S.mystery || {}, stages = t.stages || [], n = 0;
    stages.forEach(function (s) { n += (s.items || []).length; });
    var body = stages.map(function (s) {
      var sp = 'לקוח סמוי › ' + s.name, its = s.items || [];
      var extra = (s.dishes ? '<div class="trl note"><span class="trt"><span class="trlb">כל פריט מהחשבון: מחיר ששולם, ודירוג ב-' + (t.food_criteria || []).length + ' קריטריונים: ' + esc((t.food_criteria || []).map(function (c) { return c.label; }).join(', ')) + '</span></span></div>' : '') +
        (s.prices ? '<div class="trl note"><span class="trt"><span class="trlb">בדיקת מחירים מול הספרייה. בלי ציון.</span></span></div>' : '');
      return node('m:' + s.id, sumLine(s.icon, s.name, its.length + ' סעיפים' + (s.hint ? ' · ' + esc(s.hint) : ''), sp),
        extra + its.map(function (it) { return leaf(it.label, '<span class="trg">' + (KIND[it.kind] || it.kind) + '</span>', sp + ' › ' + it.label, it.note_hint ? '<small class="muted">' + esc(it.note_hint) + '</small>' : ''); }).join(''));
    }).join('');
    var bq = (t.beer_questions || []).map(function (q) { return leaf(q.q, '<span class="trg">בסבב</span>', 'לקוח סמוי › שאלות בירה › ' + q.q, q.key ? '<small class="muted">' + esc(q.key) + '</small>' : ''); }).join('');
    body += node('m:beer', sumLine('🍺', 'שאלות הבירה', (t.beer_questions || []).length + ' שאלות, אחת בכל ביקור', 'לקוח סמוי › שאלות בירה'), bq || '<p class="muted small">אין שאלות</p>');
    body += node('m:times', sumLine('⏱️', 'זמני הביקור', (t.times || []).length + ' נקודות זמן', 'לקוח סמוי › זמנים'),
      (t.times || []).map(function (x) { return leaf(x.label || x.name || x.id, '', 'לקוח סמוי › זמנים › ' + (x.label || x.id)); }).join(''));
    var c = t.colors || {};
    return node('t:mystery', sumLine('🕵️', 'לקוח סמוי', stages.length + ' שלבים · ' + n + ' סעיפים · ירוק מ-' + (c.green || 8) + ', צהוב מ-' + (c.yellow || 6), 'לקוח סמוי'), body);
  }
  function tastingTree() {
    var t = S.tasting || {}, cr = t.criteria || [], c = t.colors || {};
    return node('t:tasting', sumLine('🍽️', 'בדיקת מנות', cr.length + ' קריטריונים, כל אחד 1 עד 5 · ירוק מ-' + (c.green || 4) + ', צהוב מ-' + (c.yellow || 3), 'בדיקת מנות'),
      cr.map(function (x) { return leaf(x.label, '', 'בדיקת מנות › ' + x.label); }).join(''));
  }

  function applySearch(m) {
    var q = ST.q.trim().toLowerCase(), any = false;
    m.querySelectorAll('#tree .trl').forEach(function (l) {
      var hit = !q || (l.dataset.s || '').indexOf(q) >= 0 || l.textContent.toLowerCase().indexOf(q) >= 0;
      l.hidden = !hit; if (hit && q) any = true;
    });
    m.querySelectorAll('#tree details').forEach(function (d) {
      if (!q) { d.hidden = false; d.open = !!ST.open[d.dataset.k]; return; }
      var hit = d.querySelector('.trl:not([hidden])') || d.querySelector('summary').textContent.toLowerCase().indexOf(q) >= 0;
      d.hidden = !hit; d.open = !!hit;
    });
    var e = $('trNone'); if (e) e.hidden = !q || any || !!m.querySelector('#tree > details:not([hidden])');
  }

  function sendFb(path) {
    var kind = 'missing';
    var K = [['missing', '➕ חסר כאן משהו'], ['extra', '➖ מיותר'], ['note', '✏️ הערה']];
    function draw(txt) {
      J.sheet('<h3>💬 משוב על העץ</h3><p class="muted small trpath">' + esc(path) + '</p>' +
        '<div class="chips" id="tfK">' + K.map(function (k) { return '<button class="chip' + (kind === k[0] ? ' on' : '') + '" data-k="' + k[0] + '" aria-pressed="' + (kind === k[0]) + '">' + k[1] + '</button>'; }).join('') + '</div>' +
        '<label class="field"><span>' + (kind === 'missing' ? 'מה חסר?' : kind === 'extra' ? 'למה זה מיותר? לא חובה' : 'מה ההערה?') + '</span><textarea class="input ta" id="tfT" rows="3" maxlength="1500" placeholder="' + (kind === 'missing' ? 'למשל: לבדוק גם את טמפרטורת הבירה בברז' : kind === 'extra' ? 'למשל: אין לנו את זה בסניף' : 'למשל: לנסח אחרת') + '">' + esc(txt || '') + '</textarea></label>' +
        '<div class="stack"><button class="btn btn-primary" id="tfS">📨 שלח לתומר</button><button class="btn btn-ghost" id="tfN">ביטול</button></div>');
      $('tfN').onclick = J.closeSheet;
      $('sheet').querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { kind = b.dataset.k; draw($('tfT').value); }; });
      $('tfS').onclick = function () {
        var note = $('tfT').value.trim();
        if (!note && kind !== 'extra') { toast('כתוב כמה מילים'); $('tfT').focus(); return; }
        if (!navigator.onLine) { toast('אין קליטה. נסה שוב כשיש חיבור, הטקסט נשאר כאן.'); return; }
        var b = this; b.disabled = true;
        var label = { missing: '[חסר]', extra: '[מיותר]', note: '[הערה]' }[kind];
        sb.from('feedback').insert({ user_id: S.me.id, screen: 'tree', text: label + ' ' + path + (note ? '\n' + note : '') }).then(function (r) {
          b.disabled = false;
          if (r.error) { toast('השליחה לא הצליחה. נסה שוב.'); return; }
          J.closeSheet(); toast('תודה! המשוב נשלח לתומר');
          if (J.isAdmin() && window.JEMS_SETTINGS) window.JEMS_SETTINGS.countFeedback();
        }, function () { b.disabled = false; toast('השליחה לא הצליחה. נסה שוב.'); });
      };
    }
    draw('');
  }

  function view(m) {
    if (!S.roles.length) { J.go('home'); return; }
    var total = 0; S.branches.forEach(function (b) { total += liveItems(b).length; });
    m.innerHTML = '<div class="fhead"><button class="icon-btn" id="trBack" aria-label="חזרה">→</button><div class="ft"><b>🌳 עץ המערכת</b><small>כל מה שנבדק, במקום אחד</small></div></div>' +
      '<p class="muted small">לחץ על ענף כדי לפתוח אותו. ראית משהו שחסר או מיותר? לחץ 💬 ליד הסעיף, וזה יגיע לתומר.</p>' +
      '<label class="field"><span>חיפוש</span><input class="input" id="trQ" type="search" value="' + esc(ST.q) + '" placeholder="למשל: ברז, טמפרטורה, שירותים" autocomplete="off"></label>' +
      '<div class="chips trbar"><button class="chip" id="trAll">פתח הכל</button><button class="chip" id="trNone2">סגור הכל</button>' +
      (J.isAdmin() ? '<button class="chip' + (ST.hidden ? ' on' : '') + '" id="trHid" aria-pressed="' + ST.hidden + '">🙈 הצג מוסתרים</button>' : '') + '</div>' +
      '<div id="tree">' +
      node('t:audit', sumLine('📋', 'ביקורת סניף, מלאה ובזק', S.branches.length + ' סניפים · ' + total + ' סעיפים פעילים', 'ביקורת סניף'), branchTree()) +
      (seesMystery() ? mysteryTree() : '') + tastingTree() + '</div>' +
      '<div class="empty" id="trNone" hidden><div class="ico">🔍</div><b>לא נמצא</b><p>נסה מילה אחרת.</p></div>' +
      '<p class="muted small">מקרא: ⚠️ קריטי, כשל מוריד את המחלקה לתקרה · ⚡ מופיע גם בביקורת בזק · 🌡️ נמדד מול סף · חדש: לא קיים בפתח תקווה.</p>';
    $('trBack').onclick = function () { J.go(J.isAdmin() ? 'settings' : 'me'); };
    m.querySelectorAll('#tree details').forEach(function (d) { d.addEventListener('toggle', function () { if (!ST.q) ST.open[d.dataset.k] = d.open; }); });
    m.querySelectorAll('[data-fb]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); sendFb(b.dataset.fb); }; });
    var tmr; $('trQ').oninput = function () { var v = this.value; clearTimeout(tmr); tmr = setTimeout(function () { ST.q = v; applySearch(m); }, 150); };
    $('trAll').onclick = function () { m.querySelectorAll('#tree details').forEach(function (d) { d.open = true; ST.open[d.dataset.k] = true; }); };
    $('trNone2').onclick = function () { ST.open = {}; m.querySelectorAll('#tree details').forEach(function (d) { d.open = false; }); };
    var h = $('trHid'); if (h) h.onclick = function () { ST.hidden = !ST.hidden; view(m); };
    if (ST.q) applySearch(m);
  }

  A.views.tree = view;
  window.JEMS_TREE = { view: view };
})();
