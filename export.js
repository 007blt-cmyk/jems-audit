/* ביקור סניף · JEM'S · 2.0 · שלב 5ב: מרכז ייצוא, עריכה ומחיקה של ביקורת שמורה. שלב 6א: קיצורי ייצוא, נמענים קבועים של הסניף, משוב */
(function () {
  'use strict';
  var J = window.JEMS, A = window.JEMS_AUDIT, I = A._i, sb = J.sb, S = J.state, esc = J.esc, toast = J.toast;
  var WINDOW = 24 * 36e5;
  function $(id) { return document.getElementById(id); }
  function main() { return $('main'); }
  function T() { return window.JEMS_TASTING; }
  function M() { return window.JEMS_MYSTERY; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function fmt1(x) { return (x == null || isNaN(x)) ? '–' : Number(x).toFixed(1); }

  // ---------- scores and colors, per type ----------
  function scoreOf(a) {
    var r = a.result || {};
    if (a.type === 'tasting') return r.score5 != null ? Number(r.score5) : null;
    if (a.type === 'mystery') return r.score10 != null ? Number(r.score10) : null;
    return r.overall != null ? Number(r.overall) : null;
  }
  function scaleOf(a) { return a.type === 'tasting' ? 5 : 10; }
  function colorsOf(a) {
    var sn = a.dept_snap || {};
    if (a.type === 'tasting') return sn.colors || (S.tasting && S.tasting.colors) || { green: 4, yellow: 3 };
    if (a.type === 'mystery') return sn.colors || (S.mystery && S.mystery.colors) || { green: 8, yellow: 6 };
    return I.rulesOf(a).colors; // full and quick: the rules saved with the audit
  }
  function toneOf(s, c) { if (s == null) return 'none'; return s >= c.green ? 'green' : s >= c.yellow ? 'yellow' : 'red'; }

  // ---------- who may edit and delete ----------
  // Super admin: always. The creator: up to 24 hours after the audit was finished. The database enforces the same rule.
  function canEdit(a) {
    if (!a || a.status === 'draft') return false;
    if (J.isAdmin()) return true;
    if (a.created_by !== I.uid() || !a.finished_at) return false;
    if (J.allowedTypes().indexOf(a.type) < 0) return false;
    return Date.now() - new Date(a.finished_at).getTime() < WINDOW;
  }
  function windowEnd(a) { return new Date(new Date(a.finished_at).getTime() + WINDOW); }
  function whenText(d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ב-' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }

  // ---------- texts ----------
  function title(a) { return "JEM'S · " + (J.TYPE_NAMES[a.type] || '') + ' · ' + J.branchName(a.branch_id) + ' · ' + I.dmy(a.started_at); }
  function sumText(ctx) {
    var a = ctx.a;
    if (a.type === 'tasting') return T()._waText(a, ctx.prev || null);
    if (a.type === 'mystery') return M()._waText(a);
    return A._waText(a);
  }
  function defText(ctx) {
    var list = ctx.defects || [], t = I.today();
    var L = ['🔁 *ג\'מס · ליקויים פתוחים*', '📍 ' + J.branchName(ctx.a.branch_id), '🗓️ נכון ל-' + I.dmy(new Date().toISOString()), ''];
    if (!list.length) L.push('✅ אין ליקויים פתוחים בסניף');
    else {
      var late = list.filter(function (d) { return d.due_date && d.due_date < t; }).length;
      L.push('*' + list.length + ' פתוחים' + (late ? ' · ' + late + ' באיחור' : '') + '*');
      list.forEach(function (d, i) {
        L.push((i + 1) + '. ' + d.text + (d.owner ? ' · ' + d.owner : '') + (d.due_date ? ' · יעד ' + I.dm(d.due_date) : '') + (d.due_date && d.due_date < t ? ' · ⚠️ באיחור' : ''));
      });
    }
    return L.join('\n');
  }
  function loadDefects(ctx) {
    if (ctx.defP) return ctx.defP;
    ctx.defP = sb.from('long_term_defects').select('id,text,owner,due_date').eq('branch_id', ctx.a.branch_id).eq('status', 'open').order('created_at').then(function (r) {
      if (r.error) throw r.error; ctx.defects = r.data || []; return ctx.defects;
    });
    ctx.defP.catch(function () { ctx.defP = null; });
    return ctx.defP;
  }

  // ---------- image card ----------
  // Rows for the card: departments, dishes or stages, each with its own score.
  function cardRows(a) {
    var res = a.result || {}, sn = a.dept_snap || {}, out = [];
    if (a.type === 'tasting') {
      ((a.data || {}).dishes || []).forEach(function (x) { var c = (res.dishes || {})[x.id] || {}; if (c.score != null) out.push({ n: x.name, s: c.score }); });
    } else if (a.type === 'mystery') {
      (sn.stages || []).forEach(function (x) { var y = (res.stages || {})[x.id]; if (y && !y.partial && y.score != null) out.push({ n: x.icon + ' ' + x.name, s: y.score }); });
    } else {
      (sn.depts || []).forEach(function (d) { var x = (res.depts || {})[d.id]; if (x && !x.partial && x.score != null) out.push({ n: (d.icon ? d.icon + ' ' : '') + d.name, s: x.score, crit: x.critFail }); });
    }
    return out;
  }
  var CARD_C = { green: '#6fcf8e', yellow: '#f2c14e', red: '#ff7a6b', none: '#7d6f5b' };
  function loadImg(src) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; }); }
  function fit(ctx, text, max) {
    if (ctx.measureText(text).width <= max) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1);
    return text + '…';
  }
  function renderCard(a) {
    var W = 1080, H = 1350, P = 72;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var c = cv.getContext('2d');
    var F = '"Rubik","Assistant","Segoe UI",system-ui,Arial,sans-serif';
    return loadImg('icons/logo-light-ink.png').then(function (logo) {
      var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#241a10'); g.addColorStop(1, '#120e09');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(240,146,47,.12)'; c.beginPath(); c.arc(W - 40, 80, 380, 0, Math.PI * 2); c.fill();
      c.direction = 'rtl'; c.textAlign = 'right'; c.textBaseline = 'alphabetic';
      if (logo) { var lw = 300, lh = logo.naturalHeight * lw / logo.naturalWidth; c.drawImage(logo, P, P - 10, lw, lh); }
      c.fillStyle = '#e0b45c'; c.font = '700 40px ' + F; c.fillText(J.TYPE_NAMES[a.type] || '', W - P, P + 30);
      c.fillStyle = '#f5ecdd'; c.font = '800 74px ' + F; c.fillText(fit(c, J.branchName(a.branch_id), W - 2 * P - 320), W - P, P + 120);
      var d = a.data || {}, v = d.visit || {};
      var who = a.type === 'mystery' && d.source === 'external' ? 'לקוח סמוי מבחוץ' : (d.auditor || '');
      c.fillStyle = '#b3a48c'; c.font = '500 36px ' + F;
      c.fillText(fit(c, [v.date ? v.date.split('-').reverse().join('/') : I.dmy(a.started_at), d.shift, who].filter(Boolean).join(' · '), W - 2 * P), W - P, P + 180);
      // big score
      var s = scoreOf(a), col = colorsOf(a), tn = toneOf(s, col), sc = scaleOf(a);
      var cy = 470;
      c.strokeStyle = CARD_C[tn]; c.lineWidth = 18;
      c.beginPath(); c.arc(W / 2, cy, 150, 0, Math.PI * 2); c.globalAlpha = .18; c.stroke(); c.globalAlpha = 1;
      if (s != null) { c.beginPath(); c.arc(W / 2, cy, 150, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, s / sc))); c.stroke(); }
      c.textAlign = 'center'; c.direction = 'ltr';
      c.fillStyle = CARD_C[tn]; c.font = '800 120px ' + F; c.fillText(fmt1(s), W / 2, cy + 38);
      c.fillStyle = '#b3a48c'; c.font = '600 34px ' + F; c.fillText('/ ' + sc, W / 2, cy + 92);
      c.direction = 'rtl';
      var tags = [];
      var res = a.result || {};
      if (res.coverage != null) tags.push('נבדק ' + Math.round(res.coverage) + '%');
      if (a.status === 'partial') tags.push('חלקית');
      if (a.not_representative) tags.push('לא מייצגת');
      if (res.mismatches) tags.push('❗ ' + res.mismatches + ' מחירים לא תואמים');
      c.fillStyle = '#f5ecdd'; c.font = '600 34px ' + F; c.fillText(tags.join(' · '), W / 2, cy + 230);
      // rows
      var rows = cardRows(a), y0 = 790, rh = 64, max = Math.min(rows.length, 7);
      c.textAlign = 'right';
      for (var i = 0; i < max; i++) {
        var r = rows[i], y = y0 + i * rh, t2 = toneOf(r.s, col);
        c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(P, y - 46, W - 2 * P, rh - 8);
        c.fillStyle = CARD_C[t2]; c.fillRect(W - P - 8, y - 46, 8, rh - 8);
        c.fillStyle = '#f5ecdd'; c.font = '600 36px ' + F; c.fillText(fit(c, r.n, W - 2 * P - 220), W - P - 30, y);
        c.textAlign = 'left'; c.direction = 'ltr'; c.fillStyle = CARD_C[t2]; c.font = '800 38px ' + F;
        c.fillText(fmt1(r.s) + (r.crit ? ' ⚠' : ''), P + 24, y);
        c.textAlign = 'right'; c.direction = 'rtl';
      }
      if (rows.length > max) { c.fillStyle = '#b3a48c'; c.font = '500 30px ' + F; c.fillText('ועוד ' + (rows.length - max) + ' בדוח המלא', W - P, y0 + max * rh + 4); }
      c.fillStyle = '#7d6f5b'; c.font = '500 28px ' + F; c.textAlign = 'center';
      c.fillText("JEM'S Checker", W / 2, H - 48);
      return new Promise(function (res2, rej) { cv.toBlob(function (b) { b ? res2(b) : rej(new Error('blob')); }, 'image/png'); });
    });
  }
  function fileName(a, ext) { return 'JEMS-' + a.type + '-' + I.dmy(a.started_at).replace(/\//g, '-') + '.' + ext; }

  // ---------- destinations ----------
  function download(blob, name) {
    var u = URL.createObjectURL(blob), l = document.createElement('a');
    l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    toast('⬇️ הקובץ ירד לטלפון');
  }
  function canShareFile(f) { try { return !!(navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { return false; } }
  function shareFile(blob, name, ttl) {
    var f = new File([blob], name, { type: blob.type });
    if (!canShareFile(f)) { download(blob, name); return; }
    navigator.share({ files: [f], title: ttl }).catch(function (e) { if (e && e.name !== 'AbortError') download(blob, name); });
  }
  function shareText(text, ttl) {
    if (!navigator.share) { I.copy(text); return; }
    navigator.share({ title: ttl, text: text }).catch(function (e) { if (e && e.name !== 'AbortError') I.copy(text); });
  }
  // window.open with 'noopener' always returns null, so the old fallback also moved the app itself away (05/12)
  function openUrl(u) { var w = window.open(u, '_blank'); if (w) { try { w.opener = null; } catch (e) {} } else location.href = u; }
  function mailUrl(app, to, subject, body) {
    var e = encodeURIComponent;
    if (app === 'gmail') return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + e(to.join(',')) + '&su=' + e(subject) + '&body=' + e(body);
    if (app === 'outlook') return 'https://outlook.office.com/mail/deeplink/compose?to=' + e(to.join(';')) + '&subject=' + e(subject) + '&body=' + e(body);
    return 'mailto:' + to.map(e).join(',') + '?subject=' + e(subject) + '&body=' + e(body);
  }
  function rcpts() { return I.lsGet(I.key('mail-rcpt'), []); }
  function setRcpts(l) { I.lsSet(I.key('mail-rcpt'), l); }

  // ---------- printable full report ----------
  function doPrint(a) {
    var m = main(); if (!m) return;
    var pa = $('printArea'); if (!pa) { pa = document.createElement('div'); pa.id = 'printArea'; document.body.appendChild(pa); }
    var cl = m.cloneNode(true);
    cl.removeAttribute('id');
    cl.querySelectorAll('button, a.btn, input, #xBar, #xFoot p, .fhead .icon-btn, .grab').forEach(function (x) { x.remove(); });
    cl.querySelectorAll('details').forEach(function (x) { x.setAttribute('open', ''); });
    cl.querySelectorAll('[id]').forEach(function (x) { x.removeAttribute('id'); });
    var now = new Date();
    pa.innerHTML = '<div class="phead"><img src="icons/logo-dark-ink.png" alt="JEM\'S"><div><b>דוח ' + esc(J.TYPE_NAMES[a.type] || '') + '</b><small>הופק ' + whenText(now) + ' · ' + esc(J.displayName()) + '</small></div></div>';
    pa.appendChild(cl);
    var pf = document.createElement('p'); pf.className = 'pfoot'; pf.textContent = "JEM'S Checker"; pa.appendChild(pf);
    var theme = document.documentElement.dataset.theme, oldTitle = document.title;
    document.documentElement.dataset.theme = 'light';
    document.title = title(a).replace(/ · /g, ' - ');
    document.body.classList.add('printing');
    var done = false;
    function restore() {
      if (done) return; done = true;
      document.documentElement.dataset.theme = theme; document.title = oldTitle;
      document.body.classList.remove('printing'); pa.innerHTML = '';
      window.removeEventListener('afterprint', restore);
    }
    window.addEventListener('afterprint', restore);
    // images in the copy must finish loading before the print dialog opens
    var imgs = [].slice.call(pa.querySelectorAll('img'));
    Promise.all(imgs.map(function (i) { return i.complete ? 1 : new Promise(function (r) { i.onload = i.onerror = r; setTimeout(r, 2500); }); })).then(function () {
      setTimeout(function () { window.print(); setTimeout(restore, 1500); }, 60);
    });
  }

  // ---------- the export sheet ----------
  var WHAT = {
    sum: { e: '💬', n: 'סיכום קצר', d: 'טקסט מוכן לוואטסאפ', where: ['wa', 'mail', 'share', 'copy', 'txt'] },
    full: { e: '📄', n: 'דוח מלא', d: 'דף להדפסה, ושמירה כ-PDF', where: ['print'] },
    card: { e: '🖼️', n: 'כרטיס תמונה', d: 'הציון והמחלקות בתמונה אחת', where: ['sharefile', 'png'] },
    defects: { e: '🔁', n: 'ליקויים פתוחים', d: 'הרשימה של הסניף, נכון לעכשיו', where: ['wa', 'mail', 'share', 'copy', 'txt'] }
  };
  var WHERE = {
    wa: { e: '💬', n: 'וואטסאפ' }, mail: { e: '✉️', n: 'מייל' }, share: { e: '📲', n: 'שיתוף', d: 'תפריט השיתוף של הטלפון' },
    copy: { e: '📋', n: 'העתקה' }, txt: { e: '⬇️', n: 'הורדה כקובץ' }, print: { e: '🖨️', n: 'הדפסה או PDF', d: 'בחלון ההדפסה: שמירה כ-PDF' },
    sharefile: { e: '📲', n: 'שיתוף', d: 'וואטסאפ, מייל ועוד' }, png: { e: '⬇️', n: 'הורדה לטלפון' }
  };
  var MAIL_APPS = { gmail: 'Gmail', outlook: 'Outlook', app: 'אפליקציית המייל' };
  function lastKey(a) { return I.key('exp-last-' + a.type); }
  function lastLabel(l) {
    if (!l || !WHAT[l.what] || !WHERE[l.where]) return '';
    return WHAT[l.what].n + ' · ' + (l.where === 'mail' && l.app ? MAIL_APPS[l.app] : WHERE[l.where].n);
  }
  // ---------- export shortcuts (stage 6a): set by the super admin in settings, shared by everyone ----------
  function shortcuts(a) {
    var l = ((S.shortcuts || {}).list) || [];
    return l.filter(function (x) {
      if (!x || !WHAT[x.what] || !WHERE[x.where] || WHAT[x.what].where.indexOf(x.where) < 0) return false;
      if (x.where === 'share' && !navigator.share) return false;
      return !x.types || !x.types.length || x.types.indexOf(a.type) >= 0;
    });
  }
  function runShortcut(ctx, sc) {
    if (sc.where === 'mail') {
      var to = (sc.to || []).filter(Boolean);
      if (!to.length || !sc.app) {
        // no fixed recipients: open the mail sheet with this shortcut's addresses switched on
        var l2 = rcpts(); (sc.to || []).forEach(function (e) { var ex = l2.find(function (r) { return r.e === e; }); if (ex) ex.on = true; else l2.push({ e: e, on: true }); }); setRcpts(l2);
        if (ctx.a && sc.what === 'defects' && !ctx.defects) { loadDefects(ctx).then(function () { mailSheet(ctx, sc.what, defText(ctx)); }, function () { toast('הרשימה לא נטענה. נסו שוב.'); }); return; }
        mailSheet(ctx, sc.what, sc.what === 'sum' ? sumText(ctx) : defText(ctx)); return;
      }
      var go = function () { J.closeSheet(); openMailApp(sc.app, to, ctx, sc.what, sc.what === 'sum' ? sumText(ctx) : defText(ctx)); };
      if (sc.what === 'defects' && !ctx.defects) { loadDefects(ctx).then(go, function () { toast('הרשימה לא נטענה. נסו שוב.'); }); return; }
      go(); return;
    }
    run(ctx, sc.what, sc.where, null);
  }
  function scButtons(a, cls) {
    return shortcuts(a).map(function (x) {
      return '<button class="btn btn-line xsc ' + (cls || '') + '" data-sc="' + esc(x.id) + '"><span>' + esc(x.e || '⚡') + ' ' + esc(x.name) + '</span><small>' + esc(WHAT[x.what].n + ' · ' + (x.where === 'mail' && x.app ? MAIL_APPS[x.app] || 'מייל' : WHERE[x.where].n)) + '</small></button>';
    }).join('');
  }
  function bindSc(root, ctx) {
    root.querySelectorAll('[data-sc]').forEach(function (b) {
      b.onclick = function () { var sc = shortcuts(ctx.a).find(function (x) { return x.id === b.dataset.sc; }); if (sc) runShortcut(ctx, sc); };
    });
  }
  function remember(ctx, what, where, app) { I.lsSet(lastKey(ctx.a), { what: what, where: where, app: app || null }); paintBar(); }

  function textFor(ctx, what) {
    if (what === 'sum') return Promise.resolve(sumText(ctx));
    if (ctx.defects) return Promise.resolve(defText(ctx));
    return loadDefects(ctx).then(function () { return defText(ctx); });
  }
  function cardBlob(ctx) { if (!ctx.cardP) { ctx.cardP = renderCard(ctx.a); ctx.cardP.catch(function () { ctx.cardP = null; }); } return ctx.cardP; }

  // run one export. Returns false when it still needs the user (mail sheet, or data not ready yet).
  function run(ctx, what, where, app) {
    var a = ctx.a;
    if (what === 'full') { J.closeSheet(); remember(ctx, what, where); doPrint(a); return; }
    if (what === 'card') {
      if (!ctx.card) { toast('מכין את התמונה…'); cardBlob(ctx).then(function (b) { ctx.card = b; openSheet(ctx, 'card'); }, function () { toast('התמונה לא נוצרה. נסו שוב.'); }); return; }
      remember(ctx, what, where);
      if (where === 'png') download(ctx.card, fileName(a, 'png')); else shareFile(ctx.card, fileName(a, 'png'), title(a));
      J.closeSheet(); return;
    }
    if (what === 'defects' && !ctx.defects) {
      if (!navigator.onLine) { toast('אין קליטה. רשימת הליקויים נטענת מהענן.'); return; }
      toast('טוען ליקויים…'); loadDefects(ctx).then(function () { openSheet(ctx, what); }, function () { toast('הרשימה לא נטענה. נסו שוב.'); }); return;
    }
    var text = what === 'sum' ? sumText(ctx) : defText(ctx);
    if (where === 'mail') {
      var sel = rcpts().filter(function (r) { return r.on; }).map(function (r) { return r.e; });
      if (app && sel.length) { remember(ctx, what, where, app); J.closeSheet(); openMailApp(app, sel, ctx, what, text); return; }
      mailSheet(ctx, what, text); return;
    }
    remember(ctx, what, where);
    J.closeSheet();
    if (where === 'wa') openUrl('https://wa.me/?text=' + encodeURIComponent(text));
    else if (where === 'share') shareText(text, title(a));
    else if (where === 'copy') I.copy(text);
    else if (where === 'txt') download(new Blob([text], { type: 'text/plain;charset=utf-8' }), fileName(a, 'txt'));
  }
  function openMailApp(app, to, ctx, what, text) {
    var subj = what === 'defects' ? "JEM'S · ליקויים פתוחים · " + J.branchName(ctx.a.branch_id) : title(ctx.a);
    if (app === 'copy') { I.copy(text); return; }
    // WhatsApp bold marks are noise in mail
    openUrl(mailUrl(app, to, subj, text.replace(/\*/g, '').replace(/(^|\s)_|_(\s|$)/g, '$1$2')));
  }

  function openSheet(ctx, what) {
    var l = I.lsGet(lastKey(ctx.a), null), ll = lastLabel(l);
    var w = what && WHAT[what];
    J.sheet('<h3>📤 שיתוף וייצוא</h3>' +
      (ll && !what ? '<button class="btn btn-primary xlast" id="xLast"><span>↻ כמו בפעם הקודמת</span><small>' + esc(ll) + '</small></button>' : '') +
      (!what && shortcuts(ctx.a).length ? '<div class="lbl">⚡ קיצורים</div><div class="xscs">' + scButtons(ctx.a) + '</div>' : '') +
      ((ll || shortcuts(ctx.a).length) && !what ? '<div class="xsep"></div>' : '') +
      '<div class="lbl">מה לשלוח?</div><div class="types xwhat">' + Object.keys(WHAT).map(function (k) {
        var x = WHAT[k];
        return '<button class="type' + (k === what ? ' on' : '') + '" data-what="' + k + '" aria-pressed="' + (k === what) + '"><span class="e">' + x.e + '</span><span class="t"><b>' + x.n + '</b><small>' + x.d + '</small></span></button>';
      }).join('') + '</div>' +
      (w ? '<div class="lbl" id="xWhereL">לאן?</div><div class="xwhere">' + w.where.filter(function (k) {
        return k !== 'share' || !!navigator.share;
      }).map(function (k) {
        var x = WHERE[k];
        return '<button class="btn btn-line" data-where="' + k + '"><span>' + x.e + '</span> <b>' + x.n + '</b>' + (x.d ? '<small>' + x.d + '</small>' : '') + '</button>';
      }).join('') + '</div>' + (what === 'card' ? '<div id="xPrev" class="xprev">' + (ctx.card ? '' : '<span class="spin"></span>') + '</div>' : '') : ''));
    document.querySelectorAll('[data-what]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.what;
        if (k === 'defects' && !ctx.defects) loadDefects(ctx).catch(function () {});
        if (k === 'card') cardBlob(ctx).then(function (bl) { ctx.card = bl; showPrev(ctx); }, function () {});
        openSheet(ctx, k);
        var wl = $('xWhereL'); if (wl) wl.scrollIntoView({ block: 'nearest' });
      };
    });
    document.querySelectorAll('[data-where]').forEach(function (b) { b.onclick = function () { run(ctx, what, b.dataset.where); }; });
    var lb = $('xLast'); if (lb) lb.onclick = function () { run(ctx, l.what, l.where, l.app); };
    var sh = $('sheet'); if (sh) bindSc(sh, ctx);
    if (what === 'card') showPrev(ctx);
  }
  function showPrev(ctx) {
    var el = $('xPrev'); if (!el || !ctx.card) return;
    if (!ctx.cardUrl) ctx.cardUrl = URL.createObjectURL(ctx.card);
    el.innerHTML = '<img src="' + ctx.cardUrl + '" alt="כרטיס תמונה של הביקורת">';
  }

  function mailSheet(ctx, what, text) {
    function fixed() {
      var b = I.branch(ctx.a.branch_id), have = rcpts().map(function (r) { return r.e; });
      return (((b && b.config) || {}).recipients || []).filter(function (r) { return r && r.email && have.indexOf(String(r.email).toLowerCase()) < 0; });
    }
    function draw() {
      var list = rcpts(), fx = fixed();
      J.sheet('<h3>✉️ מייל</h3>' +
        '<div class="lbl">למי?</div>' +
        (fx.length ? '<div class="chips" id="mlF">' + fx.map(function (r, i) { return '<button class="chip" data-fx="' + i + '">＋ ' + esc(r.name || '') + ' <span class="ltr">' + esc(r.email) + '</span></button>'; }).join('') + '</div><p class="muted small">נמענים קבועים של הסניף. לחיצה מוסיפה.</p>' : '') +
        (list.length ? '<div class="chips" id="mlR">' + list.map(function (r, i) {
          return '<span class="rchip' + (r.on ? ' on' : '') + '"><button class="chip' + (r.on ? ' on' : '') + '" data-r="' + i + '" aria-pressed="' + !!r.on + '"><span class="ltr">' + esc(r.e) + '</span></button><button class="rdel" data-rd="' + i + '" aria-label="הסר את ' + esc(r.e) + '">✕</button></span>';
        }).join('') + '</div>' : '<p class="muted small">עוד אין נמענים שמורים. הוסיפו כתובת אחת או יותר, והיא תישמר לפעם הבאה.</p>') +
        '<div class="addr"><input class="input ltr" id="mlIn" type="email" inputmode="email" placeholder="name@gmail.com" aria-label="כתובת מייל להוספה"><button class="btn btn-sm" id="mlAdd">＋ הוספה</button></div>' +
        '<div class="lbl">לפתוח ב…</div><div class="xwhere">' + Object.keys(MAIL_APPS).map(function (k) {
          return '<button class="btn btn-line" data-app="' + k + '"><b>' + MAIL_APPS[k] + '</b></button>';
        }).join('') + '<button class="btn btn-line" data-app="copy"><span>📋</span> <b>העתקה בלבד</b></button></div>' +
        '<button class="btn btn-ghost" id="mlBack">חזרה</button>');
      document.querySelectorAll('[data-fx]').forEach(function (b) { b.onclick = function () { var r = fx[Number(b.dataset.fx)], l2 = rcpts(); l2.push({ e: String(r.email).toLowerCase(), on: true }); setRcpts(l2); draw(); }; });
      document.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { var l2 = rcpts(); l2[b.dataset.r].on = !l2[b.dataset.r].on; setRcpts(l2); draw(); }; });
      document.querySelectorAll('[data-rd]').forEach(function (b) { b.onclick = function () { var l2 = rcpts(); l2.splice(Number(b.dataset.rd), 1); setRcpts(l2); draw(); }; });
      var inp = $('mlIn');
      function add() {
        var v = inp.value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { toast('נראה שחסר משהו בכתובת. למשל: name@gmail.com'); inp.focus(); return false; }
        var l2 = rcpts(); var ex = l2.find(function (r) { return r.e === v; });
        if (ex) ex.on = true; else l2.push({ e: v, on: true });
        setRcpts(l2); draw(); return true;
      }
      $('mlAdd').onclick = add;
      inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } };
      $('mlBack').onclick = function () { openSheet(ctx, what); };
      document.querySelectorAll('[data-app]').forEach(function (b) {
        b.onclick = function () {
          if ($('mlIn').value.trim() && !add()) return;
          var to = rcpts().filter(function (r) { return r.on; }).map(function (r) { return r.e; });
          var app = b.dataset.app;
          if (!to.length && app !== 'copy') { toast('בחרו לפחות נמען אחד, או הוסיפו כתובת'); return; }
          remember(ctx, what, 'mail', app === 'copy' ? null : app);
          J.closeSheet(); openMailApp(app, to, ctx, what, text);
        };
      });
    }
    draw();
  }

  // ---------- edit and delete ----------
  function startEdit(a) {
    if (!canEdit(a)) { toast('חלון העריכה נסגר. עריכה אחרי 24 שעות: רק מנהל-על.'); return; }
    var m = I.local();
    m[a.id] = { row: I.clone(a), rev: 0, dirty: false, edit: { at: new Date().toISOString(), orig_status: a.status } };
    I.setLocal(m);
    J.go('audit', a.id);
  }
  function cancelEdit(a) {
    var m = I.local(); delete m[a.id]; I.setLocal(m); I.syncBadge();
    toast('השינויים בוטלו'); J.go('report', a.id);
  }
  function askDelete(a) {
    var s = scoreOf(a);
    J.sheet('<h3>🗑️ למחוק את הביקורת?</h3>' +
      '<div class="card xdel"><b>' + esc(J.TYPE_NAMES[a.type]) + ' · ' + esc(J.branchName(a.branch_id)) + '</b><small>' + I.dmy(a.started_at) + ' · ציון ' + fmt1(s) + ' · ' + esc((a.data || {}).auditor || '') + '</small></div>' +
      '<p class="muted">היא תיעלם מההיסטוריה ומהמגמות. עותק מלא נשמר ביומן המערכת, ותומר יכול לשחזר אותו.</p>' +
      '<div class="stack"><button class="btn btn-danger" id="yDelA">🗑️ מחיקת הביקורת</button><button class="btn btn-ghost" id="nDelA">ביטול</button></div>');
    $('nDelA').onclick = J.closeSheet;
    $('yDelA').onclick = function () {
      if (!navigator.onLine) { toast('אין קליטה. מחיקה אפשרית רק עם חיבור.'); return; }
      var b = this; b.disabled = true; b.innerHTML = '<span class="spin"></span> מוחק…';
      sb.from('audits').delete().eq('id', a.id).select('id').then(function (r) {
        if (r.error || !r.data || !r.data.length) {
          b.disabled = false; b.textContent = '🗑️ מחיקת הביקורת';
          toast(r.error ? 'המחיקה לא הצליחה. נסו שוב.' : 'אין הרשאה למחוק. אחרי 24 שעות: רק מנהל-על.'); return;
        }
        var m = I.local(); if (m[a.id]) { delete m[a.id]; I.setLocal(m); }
        stale(); J.closeSheet(); toast('הביקורת נמחקה'); J.go('history');
      }, function () { b.disabled = false; b.textContent = '🗑️ מחיקת הביקורת'; toast('המחיקה לא הצליחה. נסו שוב.'); });
    };
  }
  // history and trends keep copies in memory: drop them after a change
  function stale() {
    var TR = window.JEMS_TRENDS; if (!TR) return;
    if (TR._H) { TR._H.rows = []; TR._H.key = null; TR._H.auditors = null; }
    if (TR._T) TR._T.cache = null;
  }

  // ---------- report bar ----------
  var CUR = null;
  function paintBar() {
    var ctx = CUR, el = $('xBar'); if (!ctx || !el) return;
    var a = ctx.a, l = I.lsGet(lastKey(a), null), ll = lastLabel(l);
    var pend = I.editing(a.id), ce = canEdit(a), lean = J.lean && J.lean();
    el.innerHTML = (pend ? '<div class="notice xpend"><b>✏️ יש כאן עריכה שעוד לא נשמרה</b><p class="small muted">מה שמוצג כולל את השינויים. הם יישלחו רק אחרי "סיום ושמירה".</p>' +
        '<div class="row2"><button class="btn btn-sm" id="xCont">המשיכו לערוך</button><button class="btn btn-sm btn-line" id="xCancel">ביטול שינויים</button></div></div>' : '') +
      (lean ? '<div class="stack xbar"><button class="btn btn-primary" id="xWa">📤 שלחו לקבוצה בוואטסאפ</button></div><details class="xmore"><summary>אפשרויות נוספות</summary>' : '') +
      '<div class="stack xbar"><button class="btn ' + (lean ? 'btn-line' : 'btn-primary') + '" id="xOpen">📤 שיתוף וייצוא</button>' +
      (ll ? '<button class="btn btn-line xlast" id="xLastB"><span>↻ כמו בפעם הקודמת</span><small>' + esc(ll) + '</small></button>' : '') + scButtons(a, 'xscb') + '</div>' +
      (ce && !pend ? '<div class="row2 xact"><button class="btn btn-line" id="xEdit">✏️ עריכה</button><button class="btn btn-line xdanger" id="xDel">🗑️ מחיקה</button></div>' : '') +
      (lean ? '</details>' : '');
    var wb = $('xWa'); if (wb) wb.onclick = function () { run(ctx, 'sum', 'wa'); };
    $('xOpen').onclick = function () { openSheet(ctx, null); };
    var lb = $('xLastB'); if (lb) lb.onclick = function () { run(ctx, l.what, l.where, l.app); };
    var eb = $('xEdit'); if (eb) eb.onclick = function () { startEdit(a); };
    var db = $('xDel'); if (db) db.onclick = function () { askDelete(a); };
    var cb = $('xCont'); if (cb) cb.onclick = function () { J.go('audit', a.id); };
    var xc = $('xCancel'); if (xc) xc.onclick = function () { cancelEdit(a); };
    bindSc(el, ctx);
    paintFoot();
  }
  function paintFoot() {
    var ctx = CUR, el = $('xFoot'); if (!ctx || !el) return;
    var a = ctx.a, ed = (a.data || {}).edits || [], h = '';
    if (ed.length) h += '<div class="xedits muted small">' + ed.map(function (e) { return '<div>✏️ נערכה ' + whenText(new Date(e.at)) + (e.by ? ' · ' + esc(e.by) : '') + '</div>'; }).join('') + '</div>';
    if (a.status !== 'draft' && a.finished_at) {
      if (J.isAdmin()) h += '<p class="muted small center">מנהל-על: אפשר לערוך ולמחוק בכל זמן. כל שינוי נרשם ביומן.</p>';
      else if (canEdit(a)) h += '<p class="muted small center">אפשר לערוך ולמחוק עד ' + whenText(windowEnd(a)) + '. אחר כך רק מנהל-על.</p>';
      else h += '<p class="muted small center">צפייה בלבד. עריכה ומחיקה אפשריות 24 שעות מהסיום, ואחר כך רק למנהל-על.</p>';
    }
    if (window.JEMS_SETTINGS) h += '<div class="center"><button class="btn btn-ghost btn-sm" id="xFb">💬 משוב על הדוח</button></div>';
    h += '<p class="sig-r" dir="ltr">JEM\'S Checker</p>';
    el.innerHTML = h;
    var fb = $('xFb'); if (fb) fb.onclick = function () { window.JEMS_SETTINGS.feedback({ audit_id: a.id, screen: 'report' }); };
  }
  function mount(m, a, opt) {
    var same = CUR && CUR.a.id === a.id;
    var ctx = same ? CUR : { a: a };
    ctx.a = a; if (opt && opt.prev) ctx.prev = opt.prev;
    if (!same) { if (CUR && CUR.cardUrl) URL.revokeObjectURL(CUR.cardUrl); CUR = ctx; }
    paintBar();
    // prepare what needs the network now, so the share menu opens on the first tap
    if (navigator.onLine && !ctx.defects && !ctx.defP) loadDefects(ctx).catch(function () {});
    if (!ctx.card && !ctx.cardP) setTimeout(function () { if (CUR === ctx) cardBlob(ctx).then(function (b) { ctx.card = b; }, function () {}); }, 400);
    if (I.takeFinished(a.id)) { stale(); if (!(J.lean && J.lean())) setTimeout(function () { if (CUR === ctx && $('xBar')) openSheet(ctx, null); }, 250); }
  }

  window.JEMS_EXPORT = {
    mount: mount, canEdit: canEdit, WHAT: WHAT, WHERE: WHERE, MAIL_APPS: MAIL_APPS, open: function () { if (CUR) openSheet(CUR, null); },
    // exposed for tests
    _defText: defText, _cardRows: cardRows, _renderCard: renderCard, _mailUrl: mailUrl, _sumText: sumText, _shortcuts: shortcuts
  };
})();
