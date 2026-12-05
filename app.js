// Login code length must match Supabase: Auth, Email, Email OTP Length.
var CODE_LEN = (window.JEMS_CONFIG && window.JEMS_CONFIG.codeLength) || 8;
/* ביקור סניף · JEM'S · 2.0 · שלב 1: כניסה ושלד. שלב 2: audit.js. שלב 3: tasting.js. שלב 4: mystery.js. שלב 5א: trends.js. שלב 5ב: export.js. שלב 6א: settings.js */
(function () {
  'use strict';
  var C = window.JEMS_CONFIG;
  var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'jems-audit-auth' }
  });

  var $app = document.getElementById('app');
  var state = { me: null, roles: [], branches: [], general: {}, tab: 'home', param: null, loginEmail: '', cooldown: 0 };
  function A() { return window.JEMS_AUDIT; }

  var ROLE_NAMES = {
    super_admin: 'מנהל-על', exec_viewer: 'צופה הנהלה', auditor: 'מבקר',
    branch_manager: 'מנהל סניף', mystery_internal: 'לקוח סמוי', network_manager: 'מנהל רשת'
  };
  var TYPE_NAMES = { full: 'ביקורת מלאה', quick: 'ביקורת בזק', tasting: 'בדיקת מנות', mystery: 'לקוח סמוי' };
  var TYPES = [
    { id: 'full', e: '📝', n: 'ביקורת מלאה', d: 'כ-30 דקות' },
    { id: 'quick', e: '⚡', n: 'ביקורת בזק', d: 'כ-10 דקות' },
    { id: 'tasting', e: '🍽️', n: 'בדיקת מנות', d: 'שמונה קריטריונים לכל מנה' },
    { id: 'mystery', e: '🕵️', n: 'לקוח סמוי', d: 'רק למורשים' }
  ];

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function h(html) { $app.innerHTML = html; }
  var toastT;
  function toast(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function has(r) { return state.roles.indexOf(r) >= 0; }
  function isAdmin() { return has('super_admin'); }
  // lean view: a user whose only role is branch manager gets a short menu and a simple home
  function lean() { return state.roles.length > 0 && state.roles.every(function (r) { return r === 'branch_manager'; }); }
  function fmtDate(d) { try { return new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' }); } catch (e) { return ''; } }
  function branchName(id) { var b = state.branches.find(function (x) { return x.id === id; }); return b ? b.name : ''; }

  // ---------- theme ----------
  function theme() { return document.documentElement.dataset.theme; }
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('jems-theme', t); } catch (e) {}
    var m = document.getElementById('themeColor'); if (m) m.content = t === 'light' ? '#f8f3ea' : '#16120d';
    var b = document.getElementById('themeBtn'); if (b) { b.textContent = t === 'light' ? '🌙' : '☀️'; b.setAttribute('aria-label', t === 'light' ? 'מעבר למצב לילה' : 'מעבר למצב יום'); }
  }
  setTheme(theme());
  function themeBtn() {
    var t = theme();
    return '<button class="icon-btn" id="themeBtn" aria-label="' + (t === 'light' ? 'מעבר למצב לילה' : 'מעבר למצב יום') + '">' + (t === 'light' ? '🌙' : '☀️') + '</button>';
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('#themeBtn')) setTheme(theme() === 'light' ? 'dark' : 'light');
  });

  // ---------- error text ----------
  function authError(err) {
    var m = (err && (err.message || err.msg)) || '';
    if (/banned/i.test(m)) return 'החשבון הזה הושבת. אם זו טעות, פנה לתומר.';
    if (/Database error|not_invited|Signups not allowed|saving new user/i.test(m)) return 'המייל הזה עוד לא הוזמן למערכת. בקשו מתומר להוסיף אתכם.';
    if (/after \d+ seconds|rate limit|too many/i.test(m)) return 'נשלחו יותר מדי קודים. חכו דקה ונסו שוב.';
    if (/expired|invalid|otp/i.test(m)) return 'הקוד לא נכון או שפג תוקפו. בדקו את המייל האחרון, או בקשו קוד חדש.';
    if (/fetch|network|Failed to/i.test(m)) return 'אין חיבור לרשת. בדקו קליטה ונסו שוב.';
    return 'משהו השתבש. נסו שוב בעוד רגע.';
  }

  // ---------- login ----------
  // Logo comes in two inks: dark for day mode, light for night mode. CSS shows the right one.
  function logoImg(name, alt) {
    return '<img class="ink ink-dark ' + name + '" src="icons/' + name + '-dark-ink.png" alt="' + alt + '">' +
      '<img class="ink ink-light ' + name + '" src="icons/' + name + '-light-ink.png" alt="" aria-hidden="true">';
  }
  function brand() {
    return '<div class="brand">' + logoImg('logo', 'JEM\'S Beer Factory') + '<h1 dir="ltr">JEM\'S Checker</h1><small>מערכת ביקורת ותפעול</small></div>';
  }
  // personal signature on screens. Reports carry "JEM'S Checker" instead, whoever sends them.
  var SIGN = '<p class="sig">תומר בר-לוי · סמנכ"ל תפעול</p>';
  function renderEmail(err) {
    h('<div class="login"><div class="glow"></div>' + brand() +
      '<form class="card" id="emailForm" novalidate>' +
      '<label class="field"><span>המייל שלכם</span>' +
      '<input class="input ltr" id="email" type="email" inputmode="email" autocomplete="email" placeholder="name@gmail.com" value="' + esc(state.loginEmail) + '" required>' +
      '<div class="hint">נשלח אליכם קוד של ' + CODE_LEN + ' ספרות. בלי סיסמה.</div></label>' +
      '<div class="err" id="err">' + esc(err || '') + '</div>' +
      '<button class="btn btn-primary" id="sendBtn" type="submit">שלחו לי קוד</button>' +
      '</form>' +
      '<div class="row-links" style="justify-content:center">' + themeBtn() + '</div>' + SIGN +
      '</div>');
    var f = document.getElementById('emailForm');
    var inp = document.getElementById('email');
    setTimeout(function () { inp.focus(); }, 50);
    inp.addEventListener('input', function () { document.getElementById('err').textContent = ''; });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = inp.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { document.getElementById('err').textContent = 'נראה שחסר משהו בכתובת. למשל: name@gmail.com'; inp.focus(); return; }
      state.loginEmail = email;
      sendCode(document.getElementById('sendBtn'), function (e2) { if (e2) document.getElementById('err').textContent = e2; else renderCode(); });
    });
  }
  function sendCode(btn, done) {
    var label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> שולח…';
    sb.auth.signInWithOtp({ email: state.loginEmail, options: { shouldCreateUser: true } }).then(function (r) {
      btn.disabled = false; btn.innerHTML = label;
      if (r.error) return done(authError(r.error));
      startCooldown(); done(null);
    }).catch(function (e) { btn.disabled = false; btn.innerHTML = label; done(authError(e)); });
  }
  var cdT;
  function startCooldown() {
    state.cooldown = 60; clearInterval(cdT);
    cdT = setInterval(function () {
      state.cooldown--; var b = document.getElementById('resendBtn');
      if (b) { b.disabled = state.cooldown > 0; b.textContent = state.cooldown > 0 ? 'קוד חדש בעוד ' + state.cooldown : 'שלחו קוד חדש'; }
      if (state.cooldown <= 0) clearInterval(cdT);
    }, 1000);
  }
  function renderCode(err) {
    h('<div class="login"><div class="glow"></div>' + brand() +
      '<form class="card" id="codeForm" novalidate>' +
      '<p class="sent-to">שלחנו קוד אל <b>' + esc(state.loginEmail) + '</b></p>' +
      '<label class="field"><span>הקוד מהמייל</span>' +
      '<input class="input code" id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="' + CODE_LEN + '" pattern="[0-9]*" placeholder="' + '·'.repeat(CODE_LEN) + '" required>' +
      '<div class="hint">לא מגיע? בדקו גם בקידומי מכירות ובספאם.</div></label>' +
      '<div class="err" id="err">' + esc(err || '') + '</div>' +
      '<button class="btn btn-primary" id="goBtn" type="submit">היכנס</button>' +
      '<div class="row-links"><button type="button" class="btn btn-ghost" id="backBtn">החלף מייל</button>' +
      '<button type="button" class="btn btn-ghost" id="resendBtn"' + (state.cooldown > 0 ? ' disabled' : '') + '>' + (state.cooldown > 0 ? 'קוד חדש בעוד ' + state.cooldown : 'שלחו קוד חדש') + '</button></div>' +
      '</form>' + SIGN + '</div>');
    var inp = document.getElementById('code');
    setTimeout(function () { inp.focus(); }, 50);
    inp.addEventListener('input', function () {
      inp.value = inp.value.replace(/\D/g, '').slice(0, CODE_LEN);
      document.getElementById('err').textContent = '';
      if (inp.value.length === CODE_LEN) document.getElementById('codeForm').requestSubmit();
    });
    document.getElementById('backBtn').onclick = function () { renderEmail(); };
    document.getElementById('resendBtn').onclick = function () {
      var b = this;
      sendCode(b, function (e2) { document.getElementById('err').textContent = e2 || ''; if (!e2) toast('נשלחו קוד חדש'); });
    };
    document.getElementById('codeForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (inp.value.length !== CODE_LEN) { document.getElementById('err').textContent = 'הקוד הוא ' + CODE_LEN + ' ספרות.'; return; }
      var b = document.getElementById('goBtn'); b.disabled = true; b.innerHTML = '<span class="spin"></span> נכנס…';
      sb.auth.verifyOtp({ email: state.loginEmail, token: inp.value, type: 'email' }).then(function (r) {
        if (r.error) { b.disabled = false; b.textContent = 'היכנס'; document.getElementById('err').textContent = authError(r.error); inp.select(); }
        // success is handled by onAuthStateChange
      });
    });
  }

  // ---------- load user ----------
  function loadMe(user) {
    return Promise.all([
      sb.from('profiles').select('id,email,full_name').eq('id', user.id).maybeSingle(),
      sb.from('user_roles').select('role,is_primary').eq('user_id', user.id),
      sb.from('branches').select('id,code,name,ownership,sort,config').eq('active', true).order('sort'),
      sb.from('settings').select('key,value').in('key', ['general', 'tasting', 'mystery', 'shortcuts'])
    ]).then(function (res) {
      if (res[0].error || res[1].error || res[2].error) throw (res[0].error || res[1].error || res[2].error);
      var st = {}; (res[3].data || []).forEach(function (x) { st[x.key] = x.value; });
      state.general = st.general || {}; state.tasting = st.tasting || {}; state.mystery = st.mystery || {}; state.shortcuts = st.shortcuts || { list: [] };

      state.me = res[0].data || { id: user.id, email: user.email };
      var roles = res[1].data || [];
      roles.sort(function (a, b) { return (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0); });
      state.roles = roles.map(function (r) { return r.role; });
      state.branches = res[2].data || [];
      A().saveMeta(user.id, { me: state.me, roles: state.roles, branches: state.branches, general: state.general, tasting: state.tasting, mystery: state.mystery, shortcuts: state.shortcuts });
      // "last seen" for the users screen. Not important enough to wait for.
      sb.rpc('touch_seen').then(function () {}, function () {});
    });
  }

  // ---------- shell ----------
  function displayName() { return (state.me && (state.me.full_name || (state.me.email || '').split('@')[0])) || ''; }
  function renderShell() {
    var role = state.roles[0] ? ROLE_NAMES[state.roles[0]] : 'בלי הרשאה עדיין';
    h('<header class="topbar">' +
      '<span class="topmark">' + logoImg('sun', 'JEM\'S') + '</span>' +
      '<button class="who" id="whoBtn" aria-label="החשבון שלי"><b>' + esc(displayName()) + '</b><small>' + esc(role) + '</small></button>' +
      themeBtn() +
      (isAdmin() ? '<button class="icon-btn" id="setBtn" aria-label="הגדרות">⚙️</button>' : '') +
      '</header>' +
      '<main id="main"></main>' +
      '<nav class="nav" aria-label="ניווט ראשי">' +
      navBtn('home', '🏠', 'בית') + (lean() ? '' : navBtn('trends', '📈', 'מגמות')) +
      '<button class="plus" id="newBtn" aria-label="ביקורת חדשה"><span class="fab">＋</span><span class="l">חדשה</span></button>' +
      navBtn('history', '🗂️', 'היסטוריה') + (lean() ? '' : navBtn('me', '👤', 'אני')) +
      '</nav>');
    document.body.classList.toggle('lean', lean());
    document.querySelectorAll('.nav [data-tab]').forEach(function (b) { b.onclick = function () { go(b.dataset.tab); }; });
    document.getElementById('newBtn').onclick = function () { A().openNew(); };
    document.getElementById('whoBtn').onclick = function () { go('me'); };
    var sbtn = document.getElementById('setBtn'); if (sbtn) sbtn.onclick = function () { go('settings'); };
    go(state.tab, state.param);
    A().start();
    if (isAdmin() && window.JEMS_SETTINGS) window.JEMS_SETTINGS.countFeedback();
  }
  function navBtn(id, i, l) { return '<button data-tab="' + id + '"><span class="i">' + i + '</span><span>' + l + '</span></button>'; }
  var navDepth = 0;
  // back arrow on a screen: same as the phone's back button when there is somewhere to go back to
  function back(fallback) { if (navDepth > 0) history.back(); else go(fallback || 'home', null, 'replace'); }
  // mode: undefined = new history entry (Android back returns here), 'replace' = redirect, 'pop' = came from back
  function go(tab, param, mode) {
    if (tab === 'trends' && lean()) tab = 'home';
    state.tab = tab; state.param = param == null ? null : param;
    var hash = '#' + tab + (state.param ? '/' + state.param : '');
    if (location.hash !== hash && mode !== 'pop') {
      if (mode === 'replace' || !location.hash) history.replaceState(null, '', hash); else { history.pushState(null, '', hash); navDepth++; }
    }
    document.body.classList.toggle('in-form', tab === 'audit');
    document.body.classList.remove('in-tasting');
    if (window.JEMS_MYSTERY) window.JEMS_MYSTERY.leave();
    document.querySelectorAll('.nav [data-tab]').forEach(function (b) {
      if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    var m = document.getElementById('main'); if (!m) return;
    window.scrollTo(0, 0);
    var av = A().views;
    if (av[tab]) { av[tab](m, state.param); return; }
    var own = { home: viewHome, trends: viewTrends, history: viewHistory, me: viewMe, settings: viewSettings };
    if (!own[tab] && tab !== 'home') { go('home', null, 'replace'); return; }
    own[tab](m);
  }

  function emptyBox(ico, title, text, btnLabel, btnId) {
    return '<div class="empty"><div class="ico">' + ico + '</div><b>' + title + '</b><p>' + text + '</p>' +
      (btnLabel ? '<button class="btn btn-primary" id="' + btnId + '">' + btnLabel + '</button>' : '') + '</div>';
  }
  function noRoleBox() {
    return emptyBox('🔒', 'עוד אין לכם הרשאות', 'החשבון נפתח, אבל עוד לא שויכו לכם תפקיד וסניף. בקשו מתומר להשלים.', '', '');
  }

  // ---------- views ----------
  function viewHome(m) {
    if (!state.roles.length) { m.innerHTML = '<h2 class="page">שלום ' + esc(displayName()) + '</h2>' + noRoleBox(); return; }
    A().home(m);
  }
  function list(rows) {
    return '<div class="list">' + rows.map(function (a) {
      return '<button class="item tap" data-open="' + a.id + '"><div class="t"><b>' + esc(TYPE_NAMES[a.type] || a.type) + ' · ' + esc(branchName(a.branch_id)) + '</b><small>' + fmtDate(a.started_at) + '</small></div>' +
        A().scorePill(a) + '</button>';
    }).join('') + '</div>';
  }
  function viewTrends(m) {
    m.innerHTML = '<h2 class="page">מגמות</h2>' + (state.roles.length ?
      emptyBox('📈', 'עוד אין מה להציג', 'הגרפים יתמלאו אחרי כמה ביקורות שמורות: ציונים לאורך זמן, השוואת סניפים ומחלקות.', 'התחילו ביקורת', 'emptyNew') : noRoleBox());
    var b = document.getElementById('emptyNew'); if (b) b.onclick = openNew;
  }
  function viewHistory(m) {
    m.innerHTML = '<h2 class="page">היסטוריה</h2><div id="hist"></div>';
    if (!state.roles.length) { document.getElementById('hist').innerHTML = noRoleBox(); return; }
    sb.from('audits').select('id,type,branch_id,started_at,status,coverage,not_representative,result').neq('status', 'draft').order('started_at', { ascending: false }).limit(50).then(function (r) {
      var el = document.getElementById('hist'); if (!el) return;
      var rows = r.data || [];
      el.innerHTML = rows.length ? list(rows) : emptyBox('🗂️', 'ההיסטוריה ריקה', 'כל ביקורת שתסיימו תישמר כאן. אפשר יהיה לסנן לפי סניף, סוג ותאריך.', 'התחילו ביקורת', 'emptyNew');
      A().bindOpen(el);
      var b = document.getElementById('emptyNew'); if (b) b.onclick = openNew;
    });
  }
  function viewMe(m) {
    var br = state.branches.map(function (b) { return b.name; }).join(', ') || 'אין';
    m.innerHTML = '<h2 class="page">החשבון שלי</h2>' +
      '<div class="card"><div class="kv">' +
      '<div>שם: <b>' + esc(state.me.full_name || 'לא הוגדר') + '</b></div>' +
      '<div>מייל: <b class="ltr">' + esc(state.me.email) + '</b></div>' +
      '<div>תפקיד: <b>' + esc(state.roles.map(function (r) { return ROLE_NAMES[r]; }).join(', ') || 'אין עדיין') + '</b></div>' +
      '<div>סניפים: <b>' + esc(br) + '</b></div></div>' +
      (state.me.full_name && !state.editName ? '<button class="btn btn-line" id="editName">✏️ שנו את השם בדוחות</button></div>' :
      '<label class="field"><span>השם שיופיע בדוחות</span><input class="input" id="nameIn" value="' + esc(state.me.full_name || '') + '" placeholder="למשל: תומר בר-לוי" autocomplete="name"></label>' +
      '<button class="btn btn-primary" id="saveName">שמרו שם</button></div>') +
      (state.roles.length ? '<h3 class="sec">כלים</h3><div class="menu"><button class="btn" id="libBtn">🍽️ ספריית מנות</button>' +
        (isAdmin() ? '<button class="btn" id="mlBtn">🕵️ קישורי לקוח סמוי</button><button class="btn" id="setRow">⚙️ הגדרות</button>' : '') +
        '<a class="btn" href="' + (isAdmin() || has('network_manager') || has('exec_viewer') ? 'guide-hq.html' : 'guide.html') + '">📖 מדריך למשתמשים</a>' +
        '<button class="btn" id="fbBtn">💬 משוב לתומר</button></div>' : '') +
      '<h3 class="sec">כללי</h3><div class="menu">' +
      '<button class="btn" id="themeRow">' + (theme() === 'light' ? '🌙 מעבר למצב לילה' : '☀️ מעבר למצב יום') + '</button>' +
      '<button class="btn" id="outBtn">🚪 התנתקות</button></div>' +
      SIGN + '<p class="ver">גרסה ' + esc(C.version) + '</p>';
    document.getElementById('themeRow').onclick = function () { setTheme(theme() === 'light' ? 'dark' : 'light'); viewMe(m); };
    document.getElementById('outBtn').onclick = function () { sb.auth.signOut(); };
    var lb = document.getElementById('libBtn'); if (lb) lb.onclick = function () { go('dishes'); };
    var ml = document.getElementById('mlBtn'); if (ml) ml.onclick = function () { go('mlinks'); };
    var sr = document.getElementById('setRow'); if (sr) sr.onclick = function () { go('settings'); };
    var fb = document.getElementById('fbBtn'); if (fb) fb.onclick = function () { window.JEMS_SETTINGS.feedback({ screen: 'me' }); };
    var en = document.getElementById('editName'); if (en) { en.onclick = function () { state.editName = true; viewMe(m); }; return; }
    document.getElementById('saveName').onclick = function () {
      var v = document.getElementById('nameIn').value.trim(); if (!v) { toast('כתבו שם קודם'); return; }
      var btn = this; btn.disabled = true;
      sb.from('profiles').update({ full_name: v }).eq('id', state.me.id).then(function (r) {
        btn.disabled = false;
        if (r.error) { toast('השמירה לא הצליחה. נסו שוב.'); return; }
        state.me.full_name = v; state.editName = false; toast('השם נשמר'); renderShell();
      });
    };
  }
  function viewSettings(m) {
    if (!isAdmin()) { go('home'); return; }
    m.innerHTML = '<h2 class="page">הגדרות</h2>' +
      '<div class="menu"><button class="btn" id="libBtn2">🍽️ ספריית מנות</button><button class="btn" id="mlBtn2">🕵️ קישורי לקוח סמוי</button></div>' +
      emptyBox('⚙️', 'שאר מסכי ההגדרות ייבנו בשלב 6', 'סניפים, מחלקות וסעיפים, תבנית לקוח סמוי ומשתמשים.', '', '') +
      '<h3 class="sec">סניפים במערכת</h3><div class="list">' +
      state.branches.map(function (b) { return '<div class="item"><div class="t"><b>' + esc(b.name) + '</b><small>' + (b.ownership === 'franchise' ? 'זיכיון' : 'חברה') + '</small></div></div>'; }).join('') + '</div>';
    document.getElementById('libBtn2').onclick = function () { go('dishes'); };
    document.getElementById('mlBtn2').onclick = function () { go('mlinks'); };
  }

  // ---------- new audit sheet ----------
  function allowedTypes() {
    if (isAdmin() || has('auditor')) return ['full', 'quick', 'tasting', 'mystery'];
    var t = [];
    if (has('branch_manager') || has('network_manager')) t.push('full', 'quick', 'tasting');
    if (has('mystery_internal')) t.push('mystery');
    return t;
  }
  function openNew() { A().openNew(); }
  function sheet(inner) {
    closeSheet();
    var s = document.createElement('div'); s.className = 'scrim'; s.id = 'scrim';
    var p = document.createElement('div'); p.className = 'sheet'; p.id = 'sheet'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true');
    p.innerHTML = '<div class="grab"></div>' + inner;
    s.onclick = closeSheet;
    document.body.appendChild(s); document.body.appendChild(p);
    var f = p.querySelector('button'); if (f) f.focus();
  }
  function closeSheet() { ['scrim', 'sheet'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); }); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  // back button: close an open sheet first, otherwise show the previous screen
  window.addEventListener('popstate', function () {
    if (/^#m\//.test(location.hash || '')) return;
    if (!state.me) return;
    if (document.getElementById('sheet')) {
      closeSheet();
      history.pushState(null, '', '#' + state.tab + (state.param ? '/' + state.param : ''));
      return;
    }
    var t = (location.hash || '#home').slice(1).split('/');
    if (navDepth > 0) navDepth--;
    go(t[0] || 'home', t[1] || null, 'pop');
  });

  // ---------- boot ----------
  var booted = null;
  function onSession(session) {
    // guest page of an invite link: no account needed, no app shell
    // all the scripts must be loaded first: the session can arrive before the last one runs
    if (!window.JEMS_MYSTERY || !window.JEMS_TRENDS || !window.JEMS_EXPORT || !window.JEMS_SETTINGS || !window.JEMS_SETTINGS2) { setTimeout(function () { onSession(session); }, 40); return; }
    var gm = /^#m\/([A-Za-z0-9]+)/.exec(location.hash || '');
    if (gm) { window.JEMS_MYSTERY.guest(gm[1]); return; }
    if (!session) { booted = null; state.me = null; state.roles = []; renderEmail(); return; }
    if (booted === session.user.id) return;
    booted = session.user.id;
    var t = (location.hash || '').slice(1).split('/'); if (t[0]) { state.tab = t[0]; state.param = t[1] || null; }
    loadMe(session.user).then(renderShell).catch(function () {
      // offline: use the last profile, roles and branches saved on this phone
      var c = A().loadMeta(session.user.id);
      if (c) { state.me = c.me; state.roles = c.roles; state.branches = c.branches; state.general = c.general || {}; state.tasting = c.tasting || {}; state.mystery = c.mystery || {}; state.shortcuts = c.shortcuts || { list: [] }; renderShell(); return; }
      booted = null;
      h('<div class="login">' + brand() + '<div class="card">' + emptyBox('📡', 'לא הצלחנו לטעון', 'בדקו חיבור לרשת ונסו שוב.', 'נסו שוב', 'retry') + '</div></div>');
      document.getElementById('retry').onclick = function () { onSession(session); };
    });
  }
  window.JEMS = {
    sb: sb, state: state, esc: esc, h: h, toast: toast, sheet: sheet, closeSheet: closeSheet, go: go, back: back,
    branchName: branchName, has: has, isAdmin: isAdmin, lean: lean, displayName: displayName, fmtDate: fmtDate,
    emptyBox: emptyBox, noRoleBox: noRoleBox, list: list, allowedTypes: allowedTypes,
    TYPE_NAMES: TYPE_NAMES, TYPES: TYPES
  };
  sb.auth.onAuthStateChange(function (_ev, session) { setTimeout(function () { onSession(session); }, 0); });

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
