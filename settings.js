/* ביקור סניף · JEM'S · 2.0 · שלב 6א: מסך ההגדרות, משתמשים, סניפים, הגדרות כלליות, קיצורי ייצוא ומשוב */
(function () {
  'use strict';
  var J = window.JEMS, A = window.JEMS_AUDIT, I = A._i, sb = J.sb, S = J.state, esc = J.esc, toast = J.toast;
  function $(id) { return document.getElementById(id); }
  function main() { return $('main'); }
  function X() { return window.JEMS_EXPORT; }
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var SITE = 'https://007blt-cmyk.github.io/jems-audit/';

  var ROLES = [
    { id: 'super_admin', n: 'מנהל-על', d: 'הכל, כולל הגדרות ומשתמשים' },
    { id: 'network_manager', n: 'מנהל רשת', d: 'כל הסניפים: רואה ומבצע ביקורת מלאה, בזק ומנות. בלי לקוח סמוי ובלי הגדרות' },
    { id: 'exec_viewer', n: 'צופה הנהלה', d: 'רואה את כל הסניפים, הדוחות והמגמות' },
    { id: 'auditor', n: 'מבקר', d: 'כל סוגי הביקורת בסניפים שלו' },
    { id: 'branch_manager', n: 'מנהל סניף', d: 'מלאה, בזק ומנות בסניף שלו. בלי לקוח סמוי' },
    { id: 'mystery_internal', n: 'לקוח סמוי פנימי', d: 'רק לקוח סמוי, ורואה רק מה שהוא מילא' }
  ];
  function roleName(r) { var x = ROLES.find(function (y) { return y.id === r; }); return x ? x.n : r; }
  function seesAll(roles) { return roles.indexOf('super_admin') >= 0 || roles.indexOf('exec_viewer') >= 0 || roles.indexOf('network_manager') >= 0; }

  function back(to) { return '<button class="icon-btn" id="sBack" aria-label="חזרה">→</button>'; }
  function head(title, sub, extra) {
    return '<div class="fhead">' + back() + '<div class="ft"><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + (extra || '') + '</div>';
  }
  function bindBack(to) { var b = $('sBack'); if (b) b.onclick = function () { J.go(to || 'settings'); }; }
  function guard(m) {
    if (!J.isAdmin()) { m.innerHTML = J.emptyBox('🔒', 'רק מנהל-על', 'המסך הזה פתוח רק למנהל-על.', 'חזרה לבית', 'sHome'); $('sHome').onclick = function () { J.go('home'); }; return false; }
    return true;
  }
  function offline() { if (!navigator.onLine) { toast('אין קליטה. שינוי הגדרות אפשרי רק עם חיבור.'); return true; } return false; }
  function busy(b, on, label) { if (!b) return; b.disabled = on; if (on) { b.dataset.l = b.innerHTML; b.innerHTML = '<span class="spin"></span> ' + (label || 'שומר…'); } else if (b.dataset.l) b.innerHTML = b.dataset.l; }
  function errText(e) {
    var m = (e && (e.message || e.msg)) || '';
    var map = {
      not_allowed: 'אין הרשאה. רק מנהל-על.', bad_email: 'נראה שחסר משהו בכתובת. למשל: name@gmail.com',
      bad_roles: 'בחרו לפחות תפקיד אחד.', already_user: 'המייל הזה כבר משתמש במערכת. אפשר לערוך אותו ברשימה.',
      self_admin: 'אי אפשר להוריד ממך את מנהל-על.', self_disable: 'אי אפשר להשבית את עצמך.',
      bad_name: 'כתבו שם לסניף.', bad_target: 'יעד בין 0 ל-500.'
    };
    for (var k in map) if (m.indexOf(k) >= 0) return map[k];
    if (/fetch|network|Failed/i.test(m)) return 'אין חיבור לרשת. נסו שוב.';
    return 'השמירה לא הצליחה. נסו שוב.';
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function ago(iso) {
    if (!iso) return '';
    var d = new Date(iso), now = new Date(), t = pad(d.getHours()) + ':' + pad(d.getMinutes());
    var days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    if (days <= 0) return 'היום ב-' + t;
    if (days === 1) return 'אתמול ב-' + t;
    if (days < 7) return 'לפני ' + days + ' ימים';
    return I.dmy(iso);
  }

  // ======================================================================
  // settings home
  // ======================================================================
  var fbOpen = null;
  function countFeedback() {
    if (!J.isAdmin() || !navigator.onLine) return Promise.resolve(fbOpen);
    return sb.from('feedback').select('id', { count: 'exact', head: true }).eq('status', 'open').then(function (r) { if (!r.error) fbOpen = r.count || 0; paintBadge(); return fbOpen; }, function () { return fbOpen; });
  }
  function paintBadge() {
    var b = $('setBtn'); if (!b) return;
    var x = b.querySelector('.nbadge');
    if (fbOpen) { if (!x) { x = document.createElement('span'); x.className = 'nbadge'; b.appendChild(x); } x.textContent = fbOpen; b.setAttribute('aria-label', 'הגדרות · ' + fbOpen + ' הודעות משוב חדשות'); }
    else if (x) { x.remove(); b.setAttribute('aria-label', 'הגדרות'); }
  }
  function row(id, e, t, d, badge) {
    return '<button class="srow" id="' + id + '"><span class="e">' + e + '</span><span class="t"><b>' + t + '</b><small>' + d + '</small></span>' + (badge ? '<span class="nb">' + badge + '</span>' : '') + '<span class="go" aria-hidden="true">←</span></button>';
  }
  function viewSettings(m) {
    if (!guard(m)) return;
    var sc = ((S.shortcuts || {}).list || []).length, g = S.general || {}, c = g.colors || { green: 8, yellow: 6 };
    m.innerHTML = '<h2 class="page">הגדרות</h2>' +
      '<p class="muted small">כל שינוי נכנס לביקורות חדשות בלבד. ביקורות שמורות נשארות כמו שהן.</p>' +
      '<h3 class="sec">אנשים</h3><div class="slist">' +
      row('goUsers', '👥', 'משתמשים', 'הזמנה, תפקיד וסניפים, השבתה') +
      row('goFb', '💬', 'משוב מהמשתמשים', 'הערות שנשלחו מהאפליקציה', fbOpen ? fbOpen : '') + '</div>' +
      '<h3 class="sec">הרשת</h3><div class="slist">' +
      row('goBr', '🏬', 'סניפים', S.branches.map(function (b) { return esc(b.name); }).join(' · ')) +
      row('goGen', '🎨', 'הגדרות כלליות', 'ירוק מ-' + c.green + ' · צהוב מ-' + c.yellow + ' · תקרה ' + (g.critical_cap != null ? g.critical_cap : 5.9) + ' · כיסוי ' + (g.min_coverage != null ? g.min_coverage : 50) + '%') +
      row('goSc', '⚡', 'קיצורי ייצוא', sc ? sc + ' קיצורים' : 'עוד אין') + '</div>' +
      '<h3 class="sec">תוכן הביקורת</h3><div class="slist">' +
      row('goDp', '🧱', 'מחלקות וסעיפים', 'לכל סניף: סעיפים, קריטי, בזק וטמפרטורות') +
      row('goMt', '🕵️', 'תבנית לקוח סמוי', 'שלבים, סעיפים, שאלות בירה וספי צבע') +
      row('goTt', '🌭', 'בדיקת מנות', 'קריטריונים וספי צבע') +
      row('goLib', '🍽️', 'ספריית מנות', 'מנות, מחירים ובדיקות קבועות') +
      row('goMl', '🕵️', 'קישורי לקוח סמוי', 'קישור הזמנה למבקר מבחוץ') + '</div>' +
      '<h3 class="sec">נתונים</h3><div class="slist">' +
      row('goBk', '💾', 'גיבוי נתונים', 'הורדת קובץ עם כל המידע') + '</div>';
    $('goUsers').onclick = function () { J.go('users'); };
    $('goFb').onclick = function () { J.go('feedback'); };
    $('goBr').onclick = function () { J.go('branches'); };
    $('goGen').onclick = function () { J.go('general'); };
    $('goSc').onclick = function () { J.go('shortcuts'); };
    var S2 = window.JEMS_SETTINGS2;
    $('goDp').onclick = function () { S2.reset(); J.go('depts'); };
    $('goMt').onclick = function () { S2.reset(); J.go('mtpl'); };
    $('goTt').onclick = function () { S2.reset(); J.go('ttpl'); };
    $('goBk').onclick = function () { J.go('backup'); };
    $('goLib').onclick = function () { J.go('dishes'); };
    $('goMl').onclick = function () { J.go('mlinks'); };
    countFeedback().then(function (n) { var el = $('goFb'); if (!el || !n) return; var nb = el.querySelector('.nb'); if (!nb) { nb = document.createElement('span'); nb.className = 'nb'; el.insertBefore(nb, el.querySelector('.go')); } nb.textContent = n; });
  }

  // ======================================================================
  // users
  // ======================================================================
  var U = { data: null };
  function loadUsers() {
    return sb.rpc('admin_users').then(function (r) { if (r.error) throw r.error; U.data = r.data || { users: [], invites: [] }; return U.data; });
  }
  function rolesText(roles) { return (roles || []).map(roleName).join(' · ') || 'בלי תפקיד'; }
  function branchesText(roles, ids) {
    if (seesAll(roles || [])) return 'כל הסניפים';
    var n = (ids || []).map(J.branchName).filter(Boolean);
    return n.length ? n.join(' · ') : 'בלי סניף';
  }
  function viewUsers(m) {
    if (!guard(m)) return;
    m.innerHTML = head('משתמשים', 'רק מי שהוזמן יכול להיכנס', '<button class="btn btn-sm" id="uNew">＋ הזמנה</button>') + '<div id="uBody"><div class="loading"><span class="spin"></span></div></div>';
    bindBack(); $('uNew').onclick = function () { inviteSheet(null); };
    if (!navigator.onLine && !U.data) { $('uBody').innerHTML = J.emptyBox('📡', 'אין קליטה', 'רשימת המשתמשים נטענת מהענן.', 'נסו שוב', 'uRetry'); $('uRetry').onclick = function () { viewUsers(m); }; return; }
    loadUsers().then(drawUsers, function () {
      if (U.data) { drawUsers(U.data); return; }
      var el = $('uBody'); if (!el) return; el.innerHTML = J.emptyBox('📡', 'הרשימה לא נטענה', 'בדקו חיבור ונסו שוב.', 'נסו שוב', 'uRetry'); $('uRetry').onclick = function () { viewUsers(m); };
    });
  }
  function drawUsers(d) {
    var el = $('uBody'); if (!el) return;
    var act = d.users.filter(function (u) { return !u.disabled_at; }), off = d.users.filter(function (u) { return u.disabled_at; });
    var h = '';
    if (d.invites.length) {
      h += '<h3 class="sec">ממתינים לכניסה ראשונה · ' + d.invites.length + '</h3><div class="list">' + d.invites.map(function (v) {
        return '<div class="item col ucard"><div class="t"><b class="ltr">' + esc(v.email) + '</b><small>' + esc(rolesText(v.roles)) + ' · ' + esc(branchesText(v.roles, v.branch_ids)) + '</small>' +
          '<small>הוזמן ' + ago(v.created_at) + (v.invited_by ? ' · על ידי ' + esc(v.invited_by) : '') + '</small></div>' +
          '<div class="row2"><button class="btn btn-sm" data-msg="' + esc(v.email) + '">📨 שליחת הודעה</button><button class="btn btn-sm btn-line" data-inv="' + esc(v.email) + '">✏️ עריכה</button></div></div>';
      }).join('') + '</div>';
    }
    h += '<h3 class="sec">פעילים · ' + act.length + '</h3><div class="list">' + act.map(userCard).join('') + '</div>';
    if (off.length) h += '<h3 class="sec">מושבתים · ' + off.length + '</h3><div class="list">' + off.map(userCard).join('') + '</div>';
    if (!d.invites.length && act.length <= 1) h += '<div class="notice"><b>איך מוסיפים אנשים</b><p class="small muted">"＋ הזמנה" למעלה: מייל, תפקיד וסניפים. אחר כך שולחים לו הודעה בוואטסאפ או במייל עם הקישור. הוא מקליד את המייל שלו ומקבל קוד. בלי סיסמה.</p></div>';
    el.innerHTML = h;
    el.querySelectorAll('[data-u]').forEach(function (b) { b.onclick = function () { var u = d.users.find(function (x) { return x.id === b.dataset.u; }); if (u) userSheet(u); }; });
    el.querySelectorAll('[data-msg]').forEach(function (b) { b.onclick = function () { var v = d.invites.find(function (x) { return x.email === b.dataset.msg; }); if (v) messageSheet(v); }; });
    el.querySelectorAll('[data-inv]').forEach(function (b) { b.onclick = function () { var v = d.invites.find(function (x) { return x.email === b.dataset.inv; }); if (v) inviteSheet(v); }; });
  }
  function userCard(u) {
    var seen = u.last_seen_at || u.last_sign_in_at;
    if (u.last_seen_at && u.last_sign_in_at && u.last_sign_in_at > u.last_seen_at) seen = u.last_sign_in_at;
    var me = S.me && u.id === S.me.id;
    return '<button class="item tap ucard' + (u.disabled_at ? ' off' : '') + '" data-u="' + u.id + '"><div class="t"><b>' + esc(u.full_name || u.email.split('@')[0]) + (me ? ' <span class="pill">אני</span>' : '') + '</b>' +
      '<small class="ltr">' + esc(u.email) + '</small>' +
      '<small>' + esc(rolesText(u.roles)) + ' · ' + esc(branchesText(u.roles, u.branch_ids)) + '</small>' +
      '<small>' + (u.disabled_at ? '⏸️ הושבת ' + ago(u.disabled_at) : seen ? '🟢 נראה לאחרונה ' + ago(seen) : 'עוד לא נכנס') + '</small></div><span class="go" aria-hidden="true">←</span></button>';
  }
  // role and branch pickers, shared by invite and edit
  function pickerHtml(roles, bids) {
    return '<div class="lbl">תפקיד</div><div class="types rpick" id="pRoles">' + ROLES.map(function (r) {
      var on = roles.indexOf(r.id) >= 0;
      return '<button class="type' + (on ? ' on' : '') + '" data-role="' + r.id + '" aria-pressed="' + on + '"><span class="t"><b>' + r.n + '</b><small>' + r.d + '</small></span><span class="ck" aria-hidden="true">' + (on ? '✓' : '') + '</span></button>';
    }).join('') + '</div>' +
      '<div class="lbl">סניפים</div><div class="chips" id="pBr">' + S.branches.map(function (b) {
        var on = bids.indexOf(b.id) >= 0;
        return '<button class="chip' + (on ? ' on' : '') + '" data-br="' + b.id + '" aria-pressed="' + on + '">' + esc(b.name) + '</button>';
      }).join('') + '</div><p class="muted small" id="pHint"></p>';
  }
  function bindPicker(st) {
    function hint() {
      var x = $('pHint'); if (!x) return;
      x.textContent = seesAll(st.roles) ? 'מנהל-על, מנהל רשת וצופה הנהלה רואים את כל הסניפים בכל מקרה.' : !st.bids.length ? 'בלי סניף הוא לא יראה כלום. בחרו לפחות סניף אחד.' : '';
    }
    document.querySelectorAll('#pRoles [data-role]').forEach(function (b) {
      b.onclick = function () {
        var r = b.dataset.role, i = st.roles.indexOf(r);
        if (i >= 0) st.roles.splice(i, 1); else st.roles.push(r);
        var on = i < 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.querySelector('.ck').textContent = on ? '✓' : ''; hint();
      };
    });
    document.querySelectorAll('#pBr [data-br]').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.br, i = st.bids.indexOf(id);
        if (i >= 0) st.bids.splice(i, 1); else st.bids.push(id);
        b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', i < 0); hint();
      };
    });
    hint();
  }
  function checkPick(st) {
    if (!st.roles.length) { toast('בחרו לפחות תפקיד אחד'); return false; }
    if (!seesAll(st.roles) && !st.bids.length) { toast('בחרו לפחות סניף אחד'); return false; }
    return true;
  }
  // order roles so the main one comes first (it is the one shown under the name)
  function ordered(roles) { return ROLES.map(function (r) { return r.id; }).filter(function (r) { return roles.indexOf(r) >= 0; }); }

  function inviteSheet(v) {
    var st = { roles: v ? v.roles.slice() : ['auditor'], bids: v ? v.branch_ids.slice() : [] };
    J.sheet('<h3>' + (v ? '✏️ עריכת הזמנה' : '＋ הזמנת משתמש') + '</h3>' +
      (v ? '<p class="muted ltr-line"><b class="ltr">' + esc(v.email) + '</b></p>' :
        '<label class="field"><span>המייל שלו</span><input class="input ltr" id="iEmail" type="email" inputmode="email" autocomplete="off" placeholder="name@gmail.com"><div class="hint">איתו הוא נכנס. הקוד נשלח למייל הזה.</div></label>') +
      pickerHtml(st.roles, st.bids) +
      '<div class="stack"><button class="btn btn-primary" id="iSave">' + (v ? '💾 שמירה' : '➕ הזמנה') + '</button>' +
      (v ? '<button class="btn btn-line xdanger" id="iDel">🗑️ ביטול ההזמנה</button>' : '') +
      '<button class="btn btn-ghost" id="iNo">ביטול</button></div>');
    bindPicker(st);
    $('iNo').onclick = J.closeSheet;
    var e = $('iEmail'); if (e) setTimeout(function () { e.focus(); }, 60);
    $('iSave').onclick = function () {
      var email = v ? v.email : $('iEmail').value.trim().toLowerCase();
      if (!EMAIL_RE.test(email)) { toast('נראה שחסר משהו בכתובת. למשל: name@gmail.com'); if (e) e.focus(); return; }
      if (!checkPick(st) || offline()) return;
      var b = this; busy(b, true);
      var roles = ordered(st.roles);
      sb.rpc('admin_invite', { p_email: email, p_roles: roles, p_branches: st.bids }).then(function (r) {
        busy(b, false);
        if (r.error) { toast(errText(r.error)); return; }
        toast(v ? 'ההזמנה עודכנה' : 'ההזמנה נשמרה');
        var inv = { email: email, roles: roles, branch_ids: st.bids };
        if (v) J.closeSheet(); else messageSheet(inv, true);
        loadUsers().then(drawUsers, function () {});
      }, function (er) { busy(b, false); toast(errText(er)); });
    };
    var d = $('iDel');
    if (d) d.onclick = function () {
      if (offline()) return;
      J.sheet('<h3>לבטל את ההזמנה?</h3><p class="muted"><span class="ltr">' + esc(v.email) + '</span> לא יוכל להיכנס. אפשר להזמין שוב בכל זמן.</p>' +
        '<div class="stack"><button class="btn btn-danger" id="yDelI">🗑️ ביטול הזמנה</button><button class="btn btn-ghost" id="nDelI">חזרה</button></div>');
      $('nDelI').onclick = function () { inviteSheet(v); };
      $('yDelI').onclick = function () {
        var b = this; busy(b, true, 'מבטל…');
        sb.rpc('admin_revoke_invite', { p_email: v.email }).then(function (r) {
          busy(b, false); if (r.error) { toast(errText(r.error)); return; }
          J.closeSheet(); toast('ההזמנה בוטלה'); loadUsers().then(drawUsers, function () {});
        });
      };
    };
  }
  function inviteMsg(v) {
    var role = roleName(v.roles[0]);
    return "שלום! הוזמנתם ל-JEM'S Checker, מערכת הביקורת של JEM'S, בתפקיד " + role + '.\n' +
      'נכנסים כאן: ' + SITE + '\n' +
      'מקלידים את המייל ' + v.email + ' ומקבלים קוד של ' + ((window.JEMS_CONFIG || {}).codeLength || 8) + ' ספרות. בלי סיסמה.\n' +
      'כדאי להוסיף למסך הבית: באייפון בכפתור השיתוף, באנדרואיד בשלוש הנקודות.\n' +
      'מדריך קצר: ' + guideUrl(v.roles) + '\n' +
      '— ' + J.displayName();
  }
  // the guide that fits the role: HQ guide for network, viewers and admin; branch guide for everyone else
  function guideUrl(roles) {
    var hq = (roles || []).some(function (r) { return r === 'super_admin' || r === 'network_manager' || r === 'exec_viewer'; });
    return SITE.replace(/\/?$/, '/') + (hq ? 'guide-hq.html' : 'guide.html') + '#short';
  }
  function messageSheet(v, fresh) {
    var text = inviteMsg(v);
    J.sheet('<h3>' + (fresh ? '✅ ההזמנה נשמרה' : '📨 הודעת הזמנה') + '</h3>' +
      '<p class="muted">המערכת לא שולחת הודעה לבד. שלחו לו את זה, והוא יוכל להיכנס:</p>' +
      '<div class="msgprev">' + esc(text).replace(/\n/g, '<br>') + '</div>' +
      '<div class="xwhere"><button class="btn btn-line" id="mWa"><span>💬</span> <b>וואטסאפ</b></button>' +
      '<button class="btn btn-line" id="mGm"><span>✉️</span> <b>Gmail</b></button>' +
      '<button class="btn btn-line" id="mMail"><span>✉️</span> <b>אפליקציית המייל</b></button>' +
      '<button class="btn btn-line" id="mCp"><span>📋</span> <b>העתקה</b></button></div>' +
      '<button class="btn btn-ghost" id="mDone">סגירה</button>');
    var subj = "הזמנה ל-JEM'S Checker", e = encodeURIComponent;
    function open(u) { var w = window.open(u, '_blank'); if (w) { try { w.opener = null; } catch (e) {} } else location.href = u; }
    $('mWa').onclick = function () { open('https://wa.me/?text=' + e(text)); };
    $('mGm').onclick = function () { open('https://mail.google.com/mail/?view=cm&fs=1&to=' + e(v.email) + '&su=' + e(subj) + '&body=' + e(text)); };
    $('mMail').onclick = function () { location.href = 'mailto:' + e(v.email) + '?subject=' + e(subj) + '&body=' + e(text); };
    $('mCp').onclick = function () { I.copy(text); };
    $('mDone').onclick = J.closeSheet;
  }
  function userSheet(u) {
    var me = S.me && u.id === S.me.id;
    var st = { roles: (u.roles || []).slice(), bids: (u.branch_ids || []).slice() };
    J.sheet('<h3>' + esc(u.full_name || u.email.split('@')[0]) + '</h3>' +
      '<p class="muted small"><span class="ltr">' + esc(u.email) + '</span><br>' +
      'נוסף ' + I.dmy(u.created_at) + (u.last_sign_in_at ? ' · נכנס עם קוד ' + ago(u.last_sign_in_at) : '') + (u.last_seen_at ? ' · נראה ' + ago(u.last_seen_at) : '') + '</p>' +
      (u.disabled_at ? '<div class="notice bad"><b>⏸️ המשתמש מושבת</b><p class="small muted">לא יכול להיכנס ולא רואה כלום. התפקידים והסניפים שמורים, וחוזרים בהחזרה.</p></div>' : '') +
      pickerHtml(st.roles, st.bids) +
      '<div class="stack"><button class="btn btn-primary" id="eSave">💾 שמירה</button>' +
      (me ? '<p class="muted small center">זה החשבון שלך. אי אפשר להשבית אותו או להוריד ממנו את מנהל-על.</p>' :
        u.disabled_at ? '<button class="btn btn-line" id="eOn">▶️ החזרה לפעילות</button>' : '<button class="btn btn-line xdanger" id="eOff">⏸️ השבתה</button>') +
      '<button class="btn btn-ghost" id="eNo">ביטול</button></div>');
    bindPicker(st);
    $('eNo').onclick = J.closeSheet;
    $('eSave').onclick = function () {
      if (me && st.roles.indexOf('super_admin') < 0) { toast('אי אפשר להוריד ממך את מנהל-על.'); return; }
      if (!checkPick(st) || offline()) return;
      var b = this; busy(b, true);
      sb.rpc('admin_set_user', { p_user: u.id, p_roles: ordered(st.roles), p_branches: st.bids }).then(function (r) {
        busy(b, false); if (r.error) { toast(errText(r.error)); return; }
        J.closeSheet(); toast('נשמר. ייכנס לתוקף בפתיחה הבאה של האפליקציה אצלו.'); loadUsers().then(drawUsers, function () {});
      }, function (er) { busy(b, false); toast(errText(er)); });
    };
    function toggle(dis) {
      if (offline()) return;
      J.sheet('<h3>' + (dis ? '⏸️ להשבית את ' : '▶️ להחזיר את ') + esc(u.full_name || u.email) + '?</h3>' +
        '<p class="muted">' + (dis ? 'הוא יוצא מהמערכת מיד, בכל הטלפונים, ולא יוכל להיכנס. הביקורות שלו נשארות. אפשר להחזיר בכל זמן.' : 'הוא יוכל להיכנס שוב, עם אותם תפקידים וסניפים.') + '</p>' +
        '<div class="stack"><button class="btn ' + (dis ? 'btn-danger' : 'btn-primary') + '" id="yT">' + (dis ? '⏸️ השבתה' : '▶️ החזרה לפעילות') + '</button><button class="btn btn-ghost" id="nT">חזרה</button></div>');
      $('nT').onclick = function () { userSheet(u); };
      $('yT').onclick = function () {
        var b = this; busy(b, true);
        sb.rpc('admin_disable_user', { p_user: u.id, p_disable: dis }).then(function (r) {
          busy(b, false); if (r.error) { toast(errText(r.error)); return; }
          J.closeSheet(); toast(dis ? 'המשתמש הושבת' : 'המשתמש חזר לפעילות'); loadUsers().then(drawUsers, function () {});
        });
      };
    }
    var off = $('eOff'); if (off) off.onclick = function () { toggle(true); };
    var on = $('eOn'); if (on) on.onclick = function () { toggle(false); };
  }

  // ======================================================================
  // branches
  // ======================================================================
  function monthCounts() {
    var d = new Date(), from = new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
    return sb.from('audits').select('branch_id,type').neq('status', 'draft').gte('started_at', from).in('type', ['full', 'quick']).limit(2000).then(function (r) {
      var c = {}; (r.data || []).forEach(function (a) { c[a.branch_id] = (c[a.branch_id] || 0) + 1; }); return c;
    }, function () { return null; });
  }
  function viewBranches(m, id) {
    if (!guard(m)) return;
    if (id) { branchForm(m, id); return; }
    m.innerHTML = head('סניפים', 'שם, משמרות, יעד ונמענים', '<button class="btn btn-sm" id="bNew">＋ סניף</button>') + '<div class="list" id="bList">' + S.branches.map(function (b) {
      var c = b.config || {};
      return '<button class="item tap" data-b="' + b.id + '"><div class="t"><b>' + esc(b.name) + ' <span class="pill">' + (b.ownership === 'franchise' ? 'זיכיון' : 'חברה') + '</span></b>' +
        '<small>משמרות: ' + esc((c.shifts || []).join(', ') || 'אין') + '</small>' +
        '<small id="bt-' + b.id + '">יעד: ' + (c.target != null ? c.target + ' ביקורות בחודש' : 'לא הוגדר') + '</small>' +
        '<small>נמענים קבועים: ' + ((c.recipients || []).filter(function (r) { return r.email; }).length || 'אין') + '</small></div><span class="go" aria-hidden="true">←</span></button>';
    }).join('') + '</div>' +
      '<p class="muted small">היעד סופר ביקורות מלאות ובזק. מחלקות וסעיפים נערכים ב⚙️ ואז "מחלקות וסעיפים".</p>';
    bindBack();
    $('bNew').onclick = function () { window.JEMS_SETTINGS2.addBranch(); };
    m.querySelectorAll('[data-b]').forEach(function (b) { b.onclick = function () { J.go('branches', b.dataset.b); }; });
    monthCounts().then(function (c) {
      if (!c) return;
      S.branches.forEach(function (b) {
        var el = $('bt-' + b.id), t = (b.config || {}).target; if (!el || t == null) return;
        var n = c[b.id] || 0;
        el.innerHTML = 'יעד: ' + t + ' בחודש · החודש <b class="' + (n >= t ? 'okc' : '') + '">' + n + ' מתוך ' + t + '</b>';
      });
    });
  }
  function branchForm(m, id) {
    var b = S.branches.find(function (x) { return x.id === id; });
    if (!b) { J.go('branches'); return; }
    var c = b.config || {};
    var st = { name: b.name, own: b.ownership || 'company', shifts: (c.shifts || []).slice(), target: c.target, rc: (c.recipients || []).map(function (r) { return { name: r.name || '', email: r.email || '' }; }) };
    function draw() {
      m.innerHTML = head(esc(b.name), 'פרטי הסניף') +
        '<label class="field"><span>שם הסניף</span><input class="input" id="bName" value="' + esc(st.name) + '"></label>' +
        '<div class="lbl">חברה או זיכיון</div><div class="chips" id="bOwn">' +
        [['company', 'חברה'], ['franchise', 'זיכיון']].map(function (o) { return '<button class="chip' + (st.own === o[0] ? ' on' : '') + '" data-o="' + o[0] + '" aria-pressed="' + (st.own === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<div class="lbl">משמרות</div><p class="muted small">מופיעות בפתיחת ביקורת מלאה, בזק ובדיקת מנות.</p><div class="chips" id="bSh">' + st.shifts.map(function (s, i) {
          return '<span class="rchip on"><span class="chip on">' + esc(s) + '</span><button class="rdel" data-sd="' + i + '" aria-label="הסר את ' + esc(s) + '">✕</button></span>';
        }).join('') + '</div>' +
        '<div class="addr"><input class="input" id="bShIn" placeholder="למשל: בוקר" aria-label="משמרת להוספה"><button class="btn btn-sm" id="bShAdd">＋ הוספה</button></div>' +
        '<label class="field"><span>יעד ביקורות בחודש</span><input class="input num" id="bTg" type="number" inputmode="numeric" min="0" max="500" value="' + (st.target != null ? st.target : '') + '" placeholder="לא חובה"><div class="hint">מלאות ובזק. מוצג ברשימת הסניפים.</div></label>' +
        '<div class="lbl">נמענים קבועים</div><p class="muted small">מופיעים במסך המייל של כל דוח מהסניף, ללחיצה אחת.</p><div class="rcl" id="bRc">' + st.rc.map(function (r, i) {
          return '<div class="rcr"><input class="input" data-rn="' + i + '" value="' + esc(r.name) + '" placeholder="תפקיד או שם" aria-label="שם נמען ' + (i + 1) + '">' +
            '<input class="input ltr" data-re="' + i + '" type="email" inputmode="email" value="' + esc(r.email) + '" placeholder="name@gmail.com" aria-label="מייל נמען ' + (i + 1) + '">' +
            '<button class="icon-btn" data-rx="' + i + '" aria-label="הסר נמען ' + (i + 1) + '">✕</button></div>';
        }).join('') + '</div>' +
        '<button class="btn btn-line btn-sm" id="bRcAdd">＋ נמען</button>' +
        '<button class="btn btn-line" id="bDp">🧱 מחלקות וסעיפים של הסניף</button>' +
        '<div class="stack sticky-save"><button class="btn btn-primary" id="bSave">💾 שמירה</button></div>';
      bindBack('branches');
      $('bDp').onclick = function () { window.JEMS_SETTINGS2.reset(); J.go('depts', b.id); };
      m.querySelectorAll('[data-o]').forEach(function (x) { x.onclick = function () { keep(); st.own = x.dataset.o; draw(); }; });
      m.querySelectorAll('[data-sd]').forEach(function (x) { x.onclick = function () { keep(); st.shifts.splice(Number(x.dataset.sd), 1); draw(); }; });
      m.querySelectorAll('[data-rx]').forEach(function (x) { x.onclick = function () { keep(); st.rc.splice(Number(x.dataset.rx), 1); draw(); }; });
      function addShift() { var v = $('bShIn').value.trim(); if (!v) return; keep(); if (st.shifts.indexOf(v) < 0) st.shifts.push(v); draw(); $('bShIn').focus(); }
      $('bShAdd').onclick = addShift;
      $('bShIn').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); addShift(); } };
      $('bRcAdd').onclick = function () { keep(); st.rc.push({ name: '', email: '' }); draw(); var l = m.querySelectorAll('[data-rn]'); if (l.length) l[l.length - 1].focus(); };
      $('bSave').onclick = save;
    }
    function keep() {
      var n = $('bName'); if (n) st.name = n.value;
      var t = $('bTg'); if (t) st.target = t.value === '' ? null : Number(t.value);
      m.querySelectorAll('[data-rn]').forEach(function (x) { st.rc[Number(x.dataset.rn)].name = x.value.trim(); });
      m.querySelectorAll('[data-re]').forEach(function (x) { st.rc[Number(x.dataset.re)].email = x.value.trim().toLowerCase(); });
      var si = $('bShIn'); if (si && si.value.trim() && st.shifts.indexOf(si.value.trim()) < 0) { st.shifts.push(si.value.trim()); si.value = ''; }
    }
    function save() {
      keep();
      if (!st.name.trim()) { toast('כתבו שם לסניף'); $('bName').focus(); return; }
      if (st.target != null && (isNaN(st.target) || st.target < 0 || st.target > 500)) { toast('יעד בין 0 ל-500'); $('bTg').focus(); return; }
      var bad = st.rc.find(function (r) { return r.email && !EMAIL_RE.test(r.email); });
      if (bad) { toast('כתובת לא תקינה: ' + bad.email); return; }
      var rc = st.rc.filter(function (r) { return r.name || r.email; });
      if (offline()) return;
      var btn = $('bSave'); busy(btn, true);
      sb.rpc('admin_update_branch', { p_id: b.id, p_name: st.name.trim(), p_ownership: st.own, p_shifts: st.shifts, p_target: st.target == null ? null : Math.round(st.target), p_recipients: rc }).then(function (r) {
        busy(btn, false);
        if (r.error) { toast(errText(r.error)); return; }
        b.name = st.name.trim(); b.ownership = st.own;
        b.config = Object.assign({}, b.config, { name: b.name, shifts: st.shifts.slice(), target: st.target == null ? null : Math.round(st.target), recipients: rc });
        A.saveMeta(S.me.id, { me: S.me, roles: S.roles, branches: S.branches, general: S.general, tasting: S.tasting, mystery: S.mystery, shortcuts: S.shortcuts });
        toast('הסניף נשמר'); J.go('branches');
      }, function (er) { busy(btn, false); toast(errText(er)); });
    }
    draw();
  }

  // ======================================================================
  // general settings
  // ======================================================================
  function viewGeneral(m) {
    if (!guard(m)) return;
    var g = S.general || {}, c = g.colors || { green: 8, yellow: 6 };
    m.innerHTML = head('הגדרות כלליות', 'ביקורת מלאה ובזק') +
      '<div class="notice"><p class="small">נכנס לביקורות שיתחילו מעכשיו. ביקורות שמורות, וגם ביקורות שכבר בעבודה, נשארות עם הכללים שהיו כשהתחילו.</p></div>' +
      '<h3 class="sec">ספי צבע</h3>' +
      '<div class="gen2"><label class="field"><span>🟢 ירוק מ-</span><input class="input num" id="gG" type="number" inputmode="decimal" step="0.1" min="1" max="10" value="' + c.green + '"></label>' +
      '<label class="field"><span>🟡 צהוב מ-</span><input class="input num" id="gY" type="number" inputmode="decimal" step="0.1" min="1" max="10" value="' + c.yellow + '"></label></div>' +
      '<div class="legend" id="gLeg"></div>' +
      '<h3 class="sec">ציון</h3>' +
      '<label class="field"><span>תקרה בכשל קריטי</span><input class="input num" id="gCap" type="number" inputmode="decimal" step="0.1" min="1" max="10" value="' + (g.critical_cap != null ? g.critical_cap : 5.9) + '"><div class="hint">מחלקה עם סעיף קריטי לא תקין לא תעלה מעל המספר הזה.</div></label>' +
      '<label class="field"><span>כיסוי מינימלי, באחוזים</span><input class="input num" id="gCov" type="number" inputmode="numeric" step="5" min="0" max="100" value="' + (g.min_coverage != null ? g.min_coverage : 50) + '"><div class="hint">מחלקה שנבדקה פחות מזה לא נכנסת לציון. ביקורת שנבדקה פחות מזה מסומנת "לא מייצגת".</div></label>' +
      '<p class="muted small">ללקוח סמוי ולבדיקת מנות יש ספי צבע משלהם. עורכים אותם ב⚙️ בתבנית שלהם.</p>' +
      '<div class="stack sticky-save"><button class="btn btn-primary" id="gSave">💾 שמירה</button></div>';
    bindBack();
    function vals() { return { g: Number($('gG').value), y: Number($('gY').value), cap: Number($('gCap').value), cov: Number($('gCov').value) }; }
    function legend() {
      var v = vals(), el = $('gLeg'); if (!el) return;
      var ok = v.g > v.y && v.y >= 1 && v.g <= 10;
      el.innerHTML = ok ? '<span class="t-green">🟢 ' + v.g + ' ומעלה תקין</span><span class="t-yellow">🟡 ' + v.y + ' עד ' + I.fmt1(v.g - 0.1) + ' טעון שיפור</span><span class="t-red">🔴 מתחת ל-' + v.y + ' דורש טיפול</span>' : '<span class="t-red">הירוק צריך להיות גבוה מהצהוב, בין 1 ל-10.</span>';
    }
    ['gG', 'gY'].forEach(function (k) { $(k).oninput = legend; });
    legend();
    $('gSave').onclick = function () {
      var v = vals();
      if (!(v.g > v.y && v.y >= 1 && v.g <= 10)) { toast('הירוק צריך להיות גבוה מהצהוב, בין 1 ל-10'); return; }
      if (!(v.cap >= 1 && v.cap <= 10)) { toast('תקרה בין 1 ל-10'); return; }
      if (!(v.cov >= 0 && v.cov <= 100)) { toast('כיסוי בין 0 ל-100'); return; }
      if (offline()) return;
      var nv = Object.assign({}, S.general, { colors: { green: Math.round(v.g * 10) / 10, yellow: Math.round(v.y * 10) / 10 }, critical_cap: Math.round(v.cap * 10) / 10, min_coverage: Math.round(v.cov), config_version: (Number((S.general || {}).config_version) || 1) + 1 });
      var b = this; busy(b, true);
      sb.from('settings').update({ value: nv, updated_by: S.me.id }).eq('key', 'general').select('key').then(function (r) {
        busy(b, false);
        if (r.error || !r.data || !r.data.length) { toast('השמירה לא הצליחה. נסו שוב.'); return; }
        S.general = nv; saveMetaNow(); toast('נשמר. נכנס לביקורות חדשות.'); J.go('settings');
      }, function () { busy(b, false); toast('השמירה לא הצליחה. נסו שוב.'); });
    };
  }
  function saveMetaNow() { A.saveMeta(S.me.id, { me: S.me, roles: S.roles, branches: S.branches, general: S.general, tasting: S.tasting, mystery: S.mystery, shortcuts: S.shortcuts }); }

  // ======================================================================
  // export shortcuts
  // ======================================================================
  var EMOJI = ['⚡', '💬', '✉️', '📄', '🖼️', '🔁', '⭐', '📌'];
  function scList() { return ((S.shortcuts || {}).list || []).slice(); }
  function saveSc(list, btn, done) {
    if (offline()) return;
    var nv = { version: 1, list: list };
    busy(btn, true);
    sb.from('settings').upsert({ key: 'shortcuts', value: nv, updated_by: S.me.id }).select('key').then(function (r) {
      busy(btn, false);
      if (r.error || !r.data || !r.data.length) { toast('השמירה לא הצליחה. נסו שוב.'); return; }
      S.shortcuts = nv; saveMetaNow(); done();
    }, function () { busy(btn, false); toast('השמירה לא הצליחה. נסו שוב.'); });
  }
  function scDesc(x) {
    var W = X().WHAT, R = X().WHERE, MA = X().MAIL_APPS;
    if (!W[x.what] || !R[x.where]) return 'לא תקין';
    var t = W[x.what].n + ' · ' + (x.where === 'mail' ? (MA[x.app] || 'מייל') + ((x.to || []).length ? ' · ' + x.to.join(', ') : '') : R[x.where].n);
    var ty = (x.types || []).length ? x.types.map(function (k) { return J.TYPE_NAMES[k]; }).join(', ') : 'כל סוגי הביקורת';
    return t + ' · ' + ty;
  }
  function viewShortcuts(m) {
    if (!guard(m)) return;
    var l = scList();
    m.innerHTML = head('קיצורי ייצוא', 'כפתור אחד בכל דוח', '<button class="btn btn-sm" id="scNew">＋ קיצור</button>') +
      '<p class="muted small">הקיצורים מופיעים בכל דוח, ליד "שיתוף וייצוא", אצל כל המשתמשים. למשל "סיכום במייל": הסיכום נפתח במייל, עם הנמענים שבחרתם, בלחיצה אחת.</p>' +
      (l.length ? '<div class="list">' + l.map(function (x, i) {
        return '<button class="item tap" data-sc="' + i + '"><div class="t"><b>' + esc(x.e || '⚡') + ' ' + esc(x.name) + '</b><small>' + esc(scDesc(x)) + '</small></div><span class="go" aria-hidden="true">←</span></button>';
      }).join('') + '</div>' : J.emptyBox('⚡', 'עוד אין קיצורים', 'קיצור שומר "מה" ו"לאן" בלחיצה אחת. למשל סיכום בוואטסאפ, או דוח במייל לדניאל.', '＋ קיצור ראשון', 'scFirst'));
    bindBack();
    $('scNew').onclick = function () { scSheet(null); };
    var f = $('scFirst'); if (f) f.onclick = function () { scSheet(null); };
    m.querySelectorAll('[data-sc]').forEach(function (b) { b.onclick = function () { scSheet(Number(b.dataset.sc)); }; });
  }
  function scSheet(idx) {
    var W = X().WHAT, R = X().WHERE, MA = X().MAIL_APPS;
    var l = scList(), x = idx == null ? { id: 'sc' + Date.now().toString(36), name: '', e: '⚡', what: 'sum', where: 'wa', app: 'gmail', to: [], types: [] } : JSON.parse(JSON.stringify(l[idx]));
    x.to = x.to || []; x.types = x.types || []; x.app = x.app || 'gmail';
    function keep() { var n = $('scName'); if (n) x.name = n.value; var t = $('scTo'); if (t && t.value.trim()) addTo(); }
    function addTo() {
      var t = $('scTo'), v = t.value.trim().toLowerCase();
      if (!v) return true;
      if (!EMAIL_RE.test(v)) { toast('נראה שחסר משהו בכתובת. למשל: name@gmail.com'); t.focus(); return false; }
      if (x.to.indexOf(v) < 0) x.to.push(v); t.value = ''; return true;
    }
    function draw() {
      var wl = W[x.what].where.filter(function (k) { return k !== 'share' || !!navigator.share || x.where === 'share'; });
      if (wl.indexOf(x.where) < 0) x.where = wl[0];
      J.sheet('<h3>' + (idx == null ? '＋ קיצור חדש' : '✏️ עריכת קיצור') + '</h3>' +
        '<label class="field"><span>שם הכפתור</span><input class="input" id="scName" value="' + esc(x.name) + '" placeholder="למשל: סיכום במייל" maxlength="40"></label>' +
        '<div class="lbl">אייקון</div><div class="chips emo" id="scE">' + EMOJI.map(function (e) { return '<button class="chip' + (x.e === e ? ' on' : '') + '" data-e="' + e + '" aria-label="אייקון ' + e + '" aria-pressed="' + (x.e === e) + '">' + e + '</button>'; }).join('') + '</div>' +
        '<div class="lbl">מה לשלוח?</div><div class="chips" id="scW">' + Object.keys(W).map(function (k) { return '<button class="chip' + (x.what === k ? ' on' : '') + '" data-w="' + k + '" aria-pressed="' + (x.what === k) + '">' + W[k].e + ' ' + W[k].n + '</button>'; }).join('') + '</div>' +
        '<div class="lbl">לאן?</div><div class="chips" id="scR">' + wl.map(function (k) { return '<button class="chip' + (x.where === k ? ' on' : '') + '" data-r="' + k + '" aria-pressed="' + (x.where === k) + '">' + R[k].e + ' ' + R[k].n + '</button>'; }).join('') + '</div>' +
        (x.where === 'mail' ? '<div class="lbl">לפתוח ב…</div><div class="chips" id="scA">' + Object.keys(MA).map(function (k) { return '<button class="chip' + (x.app === k ? ' on' : '') + '" data-a="' + k + '" aria-pressed="' + (x.app === k) + '">' + MA[k] + '</button>'; }).join('') + '</div>' +
          '<div class="lbl">למי?</div>' + (x.to.length ? '<div class="chips">' + x.to.map(function (e, i) { return '<span class="rchip on"><span class="chip on ltr">' + esc(e) + '</span><button class="rdel" data-td="' + i + '" aria-label="הסר את ' + esc(e) + '">✕</button></span>'; }).join('') + '</div>' : '<p class="muted small">בלי נמען קבוע: הקיצור יפתח את מסך המייל לבחירה.</p>') +
          '<div class="addr"><input class="input ltr" id="scTo" type="email" inputmode="email" placeholder="name@gmail.com" aria-label="נמען להוספה"><button class="btn btn-sm" id="scToAdd">＋ הוספה</button></div>' +
          '<p class="muted small">מייל שולח את הטקסט בגוף ההודעה. קובץ PDF מצרפים דרך "דוח מלא" ואז שיתוף.</p>' : '') +
        (x.what === 'full' ? '<p class="muted small">דוח מלא נפתח בחלון ההדפסה. משם שומרים כ-PDF או משתפים.</p>' : '') +
        '<div class="lbl">באילו דוחות להציג?</div><div class="chips" id="scT"><button class="chip' + (!x.types.length ? ' on' : '') + '" data-t="" aria-pressed="' + !x.types.length + '">הכל</button>' +
        J.TYPES.map(function (t) { var on = x.types.indexOf(t.id) >= 0; return '<button class="chip' + (on ? ' on' : '') + '" data-t="' + t.id + '" aria-pressed="' + on + '">' + t.e + ' ' + t.n + '</button>'; }).join('') + '</div>' +
        '<div class="stack"><button class="btn btn-primary" id="scSave">💾 שמירה</button>' +
        (idx != null ? '<button class="btn btn-line xdanger" id="scDel">🗑️ מחיקת קיצור</button>' : '') +
        '<button class="btn btn-ghost" id="scNo">ביטול</button></div>');
      var sh = $('sheet');
      sh.querySelectorAll('[data-e]').forEach(function (b) { b.onclick = function () { keep(); x.e = b.dataset.e; draw(); }; });
      sh.querySelectorAll('[data-w]').forEach(function (b) { b.onclick = function () { keep(); x.what = b.dataset.w; draw(); }; });
      sh.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { keep(); x.where = b.dataset.r; draw(); }; });
      sh.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { keep(); x.app = b.dataset.a; draw(); }; });
      sh.querySelectorAll('[data-td]').forEach(function (b) { b.onclick = function () { keep(); x.to.splice(Number(b.dataset.td), 1); draw(); }; });
      sh.querySelectorAll('[data-t]').forEach(function (b) {
        b.onclick = function () {
          keep(); var t = b.dataset.t;
          if (!t) x.types = []; else { var i = x.types.indexOf(t); if (i >= 0) x.types.splice(i, 1); else x.types.push(t); if (x.types.length === J.TYPES.length) x.types = []; }
          draw();
        };
      });
      var ta = $('scToAdd'); if (ta) { ta.onclick = function () { keep(); if (addTo()) draw(); }; $('scTo').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); keep(); draw(); } }; }
      $('scNo').onclick = J.closeSheet;
      $('scSave').onclick = function () {
        var n = $('scName').value.trim();
        var t = $('scTo'); if (t && t.value.trim() && !addTo()) return;
        if (!n) { toast('תנו שם לכפתור'); $('scName').focus(); return; }
        x.name = n;
        var out = { id: x.id, name: x.name, e: x.e, what: x.what, where: x.where, types: x.types };
        if (x.where === 'mail') { out.app = x.app; out.to = x.to; }
        var l2 = scList(); if (idx == null) l2.push(out); else l2[idx] = out;
        saveSc(l2, this, function () { J.closeSheet(); toast('הקיצור נשמר'); viewShortcuts(main()); });
      };
      var d = $('scDel');
      if (d) d.onclick = function () { var l2 = scList(); l2.splice(idx, 1); saveSc(l2, this, function () { J.closeSheet(); toast('הקיצור נמחק'); viewShortcuts(main()); }); };
    }
    draw();
  }

  // ======================================================================
  // feedback: everyone sends, the super admin reads
  // ======================================================================
  var SCREENS = { home: 'בית', trends: 'מגמות', history: 'היסטוריה', me: 'אני', audit: 'טופס ביקורת', report: 'דוח', defects: 'ליקויים', dishes: 'ספריית מנות', mlinks: 'קישורי לקוח סמוי', settings: 'הגדרות', users: 'משתמשים', branches: 'סניפים', general: 'הגדרות כלליות', shortcuts: 'קיצורי ייצוא', feedback: 'משוב', depts: 'מחלקות וסעיפים', mtpl: 'תבנית לקוח סמוי', ttpl: 'בדיקת מנות', backup: 'גיבוי', tree: 'עץ המערכת' };
  function feedback(opt) {
    opt = opt || {};
    var screen = opt.screen || S.tab || 'me', file = null;
    J.sheet('<h3>💬 משוב</h3>' +
      '<p class="muted small">משהו לא ברור, לא עובד, או רעיון לשיפור? ההודעה מגיעה לתומר.' + (opt.audit_id ? ' היא תקושר לדוח הזה.' : '') + '</p>' +
      '<label class="field"><span>מה תרצו לספר?</span><textarea class="input ta" id="fbT" rows="4" maxlength="4000" placeholder="למשל: הכפתור של הצילום לא נפתח אצלי"></textarea></label>' +
      '<div class="fbph" id="fbPh"><label class="btn btn-line btn-sm fbpick"><input type="file" accept="image/*" id="fbF" hidden>📎 צרף צילום מסך · לא חובה</label></div>' +
      '<div class="stack"><button class="btn btn-primary" id="fbS">📨 שליחה</button><button class="btn btn-ghost" id="fbN">ביטול</button></div>');
    setTimeout(function () { var t = $('fbT'); if (t) t.focus(); }, 60);
    $('fbN').onclick = J.closeSheet;
    $('fbF').onchange = function () {
      file = this.files && this.files[0]; if (!file) return;
      var u = URL.createObjectURL(file);
      $('fbPh').innerHTML = '<div class="fbprev"><img src="' + u + '" alt="צילום המסך שצירפת"><button class="btn btn-ghost btn-sm" id="fbX">✕ הסר</button></div>';
      $('fbX').onclick = function () { file = null; URL.revokeObjectURL(u); $('fbPh').innerHTML = '<label class="btn btn-line btn-sm fbpick"><input type="file" accept="image/*" id="fbF2" hidden>📎 צרף צילום מסך · לא חובה</label>'; $('fbF2').onchange = $('fbF').onchange; };
    };
    $('fbS').onclick = function () {
      var text = $('fbT').value.trim();
      if (!text) { toast('כתבו משהו קודם'); $('fbT').focus(); return; }
      if (!navigator.onLine) { toast('אין קליטה. נסו שוב כשיש חיבור, הטקסט נשאר כאן.'); return; }
      var b = this; busy(b, true, 'שולחים…');
      var up = file ? I.compress(file).then(function (bl) {
        var path = 'feedback/' + S.me.id + '/' + Date.now() + '.jpg';
        return sb.storage.from('photos').upload(path, bl, { contentType: bl.type || 'image/jpeg', upsert: false }).then(function (r) { return r.error ? null : path; });
      }).catch(function () { return null; }) : Promise.resolve(null);
      up.then(function (path) {
        return sb.from('feedback').insert({ user_id: S.me.id, screen: screen, audit_id: opt.audit_id || null, text: text, photo: path }).then(function (r) {
          busy(b, false);
          if (r.error) { toast('השליחה לא הצליחה. נסו שוב.'); return; }
          J.closeSheet(); toast(file && !path ? 'נשלח, בלי התמונה. היא לא עלתה.' : 'תודה! ההודעה נשלחה לתומר');
          if (J.isAdmin()) countFeedback();
        });
      }).catch(function () { busy(b, false); toast('השליחה לא הצליחה. נסו שוב.'); });
    };
  }
  var fbTab = 'open';
  function viewFeedback(m) {
    if (!guard(m)) return;
    m.innerHTML = head('משוב מהמשתמשים', 'מה שנשלח מהאפליקציה') +
      '<div class="tabs"><button data-t="open" class="' + (fbTab === 'open' ? 'on' : '') + '">חדש</button><button data-t="done" class="' + (fbTab === 'done' ? 'on' : '') + '">טופל</button></div>' +
      '<div id="fbList"><div class="loading"><span class="spin"></span></div></div>';
    bindBack();
    m.querySelectorAll('.tabs [data-t]').forEach(function (b) { b.onclick = function () { fbTab = b.dataset.t; viewFeedback(m); }; });
    sb.from('feedback').select('id,created_at,screen,audit_id,text,photo,status,handled_at,profiles!feedback_user_id_fkey(full_name,email)').eq('status', fbTab)
      .order(fbTab === 'open' ? 'created_at' : 'handled_at', { ascending: false }).limit(100).then(function (r) {
        var el = $('fbList'); if (!el) return;
        if (r.error) { el.innerHTML = J.emptyBox('📡', 'הרשימה לא נטענה', 'בדקו חיבור ונסו שוב.', 'נסו שוב', 'fbR'); $('fbR').onclick = function () { viewFeedback(m); }; return; }
        var rows = r.data || [];
        if (fbTab === 'open') { fbOpen = rows.length; paintBadge(); }
        if (!rows.length) { el.innerHTML = J.emptyBox(fbTab === 'open' ? '📭' : '✅', fbTab === 'open' ? 'אין משוב חדש' : 'עוד לא סומן כלום כטופל', fbTab === 'open' ? 'כשמישהו ילחץ "💬 משוב" באפליקציה, ההודעה תופיע כאן.' : 'משוב שתסמן "✓ טופל" יעבור לכאן.', '', ''); return; }
        el.innerHTML = '<div class="list">' + rows.map(function (f) {
          var p = f.profiles || {};
          return '<div class="item col fbcard"><div class="t"><b>' + esc(p.full_name || (p.email || '').split('@')[0] || 'משתמש') + '</b>' +
            '<small>' + ago(f.created_at) + ' · מהמסך: ' + esc(SCREENS[f.screen] || f.screen || '') + '</small></div>' +
            '<p class="fbtext">' + esc(f.text) + '</p>' +
            (f.photo ? '<button class="fbimg" data-ph="' + esc(f.photo) + '" aria-label="פתיחת צילום המסך"><span class="spin"></span></button>' : '') +
            '<div class="row2">' + (f.audit_id ? '<button class="btn btn-sm btn-line" data-rep="' + f.audit_id + '">📄 לדוח</button>' : '<span></span>') +
            '<button class="btn btn-sm" data-fd="' + f.id + '">' + (f.status === 'open' ? '✓ טופל' : '↩️ החזרה לחדש') + '</button></div>' +
            (f.handled_at ? '<small class="muted">טופל ' + ago(f.handled_at) + '</small>' : '') + '</div>';
        }).join('') + '</div>';
        el.querySelectorAll('[data-rep]').forEach(function (b) { b.onclick = function () { J.go('report', b.dataset.rep); }; });
        el.querySelectorAll('[data-ph]').forEach(function (b) {
          I.photoUrl(b.dataset.ph).then(function (u) {
            if (!u) { b.innerHTML = '<span class="muted small">התמונה לא נטענה</span>'; return; }
            b.innerHTML = '<img src="' + u + '" alt="צילום מסך מהמשוב">';
            b.onclick = function () { window.open(u, '_blank', 'noopener'); };
          });
        });
        el.querySelectorAll('[data-fd]').forEach(function (b) {
          b.onclick = function () {
            var f = rows.find(function (x) { return x.id === b.dataset.fd; }); if (!f || offline()) return;
            busy(b, true, '');
            sb.from('feedback').update({ status: f.status === 'open' ? 'done' : 'open' }).eq('id', f.id).select('id').then(function (r2) {
              if (r2.error || !r2.data || !r2.data.length) { busy(b, false); toast('לא נשמר. נסו שוב.'); return; }
              toast(f.status === 'open' ? 'סומן כטופל' : 'הוחזר לחדש'); viewFeedback(m); countFeedback();
            });
          };
        });
      });
  }

  // ---------- register ----------
  A.views.settings = viewSettings;
  A.views.users = viewUsers;
  A.views.branches = viewBranches;
  A.views.general = viewGeneral;
  A.views.shortcuts = viewShortcuts;
  A.views.feedback = viewFeedback;
  window.JEMS_SETTINGS = { feedback: feedback, countFeedback: countFeedback, paintBadge: paintBadge, ROLES: ROLES, _inviteMsg: inviteMsg, _ago: ago };
})();
