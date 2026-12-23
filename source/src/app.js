/* =====================================================================
   Halala — app
   ===================================================================== */
(function () {
  'use strict';
  var VERSION = '1.0.0';
  var DAY = 86400000;
  var RULES_VER = 1;
  var AR_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var SH_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var AR_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var PALETTE = ['#E8743B', '#A0673A', '#3FA66A', '#2F74C8', '#8B5CD6', '#D9578F', '#D9A21B', '#1B9AA0', '#D2463F', '#6B7F99', '#8E8A2E', '#33A9D6', '#16805A', '#C08534', '#8E9792'];
  var DEFAULT_CATS = [
    { id: 'food', name: 'Restaurants & Delivery', type: 'expense', icon: '🍔', color: '#E8743B' },
    { id: 'coffee', name: 'Coffee', type: 'expense', icon: '☕', color: '#A0673A' },
    { id: 'grocery', name: 'Groceries', type: 'expense', icon: '🛒', color: '#3FA66A' },
    { id: 'transport', name: 'Fuel & Transport', type: 'expense', icon: '⛽', color: '#2F74C8' },
    { id: 'bills', name: 'Utilities & Phone', type: 'expense', icon: '📱', color: '#8B5CD6' },
    { id: 'subs', name: 'Subscriptions', type: 'expense', icon: '🔁', color: '#D9578F' },
    { id: 'shopping', name: 'Shopping', type: 'expense', icon: '🛍️', color: '#D9A21B' },
    { id: 'health', name: 'Health', type: 'expense', icon: '💊', color: '#1B9AA0' },
    { id: 'fun', name: 'Entertainment', type: 'expense', icon: '🎬', color: '#D2463F' },
    { id: 'housing', name: 'Housing', type: 'expense', icon: '🏠', color: '#6B7F99' },
    { id: 'loans', name: 'Installments', type: 'expense', icon: '🧾', color: '#8E8A2E' },
    { id: 'p2p', name: 'Transfers to people', type: 'expense', icon: '👤', color: '#33A9D6' },
    { id: 'other', name: 'Other', type: 'expense', icon: '📦', color: '#8E9792' },
    { id: 'salary', name: 'Salary', type: 'income', icon: '💼', color: '#16805A' },
    { id: 'bonus', name: 'Bonuses & Commissions', type: 'income', icon: '🏆', color: '#C08534' },
    { id: 'in_tr', name: 'Incoming transfers', type: 'income', icon: '📥', color: '#33A9D6' },
    { id: 'in_other', name: 'Other', type: 'income', icon: '💰', color: '#8E9792' }
  ];
  var TRANSFER_CAT = { id: 'transfer', name: 'Transfer between my accounts', type: 'transfer', icon: '🔄', color: '#8E9792' };
  var LOCKED_CATS = ['other', 'in_other'];

  /* ---------- الحالة ---------- */
  var S = {
    tx: [], cats: [], rules: [], commits: [], seen: new Map(),
    txById: new Map(), catById: new Map(), prep: [], byAmt: new Map(), byRaw: new Map(), pcache: new Map(), salaryDates: null,
    set: { salaryDay: 27, earlySalary: true, expIncome: 0, theme: 'dark', themeV: 2, langV: 1, myNames: '', lastSync: 0, lastBackup: 0, demo: false, demoBudgets: null, rulesVer: 0, hideInstall: false },
    ui: { view: 'home', pOff: 0, f: { period: 'current', cat: 'all', type: 'all', q: '' }, limit: 150, barSel: null, donutSel: null, ruleTab: 'user', ruleQ: '', calM: 0, cmSort: 'date' },
    form: null, persisted: null
  };

  /* ---------- أدوات ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function round2(n) { return Math.round(n * 100) / 100; }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }
  var nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  function money(n, o) {
    o = o || {};
    var s = nf2.format(Math.abs(n || 0)).split('.');
    var sign = '';
    if (o.sign === 'auto') sign = n < 0 ? '−' : '';
    else if (o.sign) sign = o.sign;
    return '<span class="m ' + (o.cls || '') + '"><bdi dir="ltr">' + sign + s[0] + '<small>.' + s[1] + '</small></bdi> <span class="cur">SAR</span></span>';
  }
  function moneyT(n) { return nf2.format(Math.abs(n || 0)) + ' SAR'; }
  function compact(n) {
    n = Math.abs(n);
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
    if (n >= 10000) return Math.round(n / 1000) + 'K';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return nf0.format(n);
  }
  function startOfDay(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function fmtDay(t) {
    var d = new Date(t), today = startOfDay(Date.now()), sd = startOfDay(t);
    if (sd === today) return 'Today';
    if (sd === today - DAY) return 'Yesterday';
    var s = AR_DAYS[d.getDay()] + ', ' + SH_MONTHS[d.getMonth()] + ' ' + d.getDate();
    if (d.getFullYear() !== new Date().getFullYear()) s += ' ' + d.getFullYear();
    return s;
  }
  function fmtTime(t) {
    var d = new Date(t), h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? 'AM' : 'PM';
    h = h % 12 || 12;
    return h + ':' + pad(m) + ' ' + ap;
  }
  function fmtDate(t) { var d = new Date(t); return AR_MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); }
  function fmtDateShort(t) { var d = new Date(t); return SH_MONTHS[d.getMonth()] + ' ' + d.getDate(); }
  function toLocalInput(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fromLocalInput(s) {
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN;
  }
  function isoLocal(t) {
    var d = new Date(t), off = -d.getTimezoneOffset(), s = off >= 0 ? '+' : '-', a = Math.abs(off);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + s + pad(Math.floor(a / 60)) + ':' + pad(a % 60);
  }
  function parseAmt(v) {
    var s = Parser.normDigits(String(v || '')).replace(/[^\d.,]/g, '');
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    else s = s.replace(',', '.');
    var n = parseFloat(s);
    return isNaN(n) ? NaN : n;
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function txCount(n) { return n === 0 ? 'No transactions' : plural(n, 'transaction', 'transactions'); }
  function msgCount(n) { return n === 0 ? 'no messages' : plural(n, 'message', 'messages'); }
  function daysAr(n) { return plural(n, 'day', 'days'); }
  function catOf(id) { return id === 'transfer' ? TRANSFER_CAT : (S.catById.get(id) || S.catById.get('other') || TRANSFER_CAT); }
  function catType(id) { return id === 'transfer' ? 'transfer' : (S.catById.get(id) ? S.catById.get(id).type : null); }
  function sortedCats(type) {
    return S.cats.filter(function (c) { return !type || c.type === type; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function myNames() { return String(S.set.myNames || '').split(/[,،\n]/).map(function (s) { return s.trim(); }).filter(Boolean); }
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function isStandalone() { return navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); }

  /* ---------- الأيقونات ---------- */
  function ic(p, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + p + '</svg>'; }
  var I = {
    home: ic('<path d="M4 10.2 12 4l8 6.2V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>'),
    list: ic('<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.6" cy="6.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.6" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.6" cy="17.5" r="1.1" fill="currentColor" stroke="none"/>'),
    cal: ic('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>'),
    calPlain: ic('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4M8 13.5h2M14 13.5h2M8 17h2"/>'),
    gear: ic('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>'),
    sync: ic('<path d="M19.5 10.5A7.6 7.6 0 0 0 6.2 6.4L4.5 8"/><path d="M4.5 4v4h4"/><path d="M4.5 13.5a7.6 7.6 0 0 0 13.3 4.1l1.7-1.6"/><path d="M19.5 20v-4h-4"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>', ' stroke-width="2.2"'),
    sun: ic('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'),
    moon: ic('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
    chevR: ic('<path d="m9 6 6 6-6 6"/>'),
    chevL: ic('<path d="m15 6-6 6 6 6"/>'),
    image: ic('<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="9.5" r="1.6"/><path d="m4 17 4.5-4.5 3.5 3.5 2.5-2.5 5.5 5"/>'),
    chevD: ic('<path d="m7 10 5 5 5-5"/>'),
    search: ic('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
    check: ic('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
    alert: ic('<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.2M12 17.2v.3"/>'),
    info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.8v.3"/>'),
    trash: ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5h6V7"/>'),
    clip: ic('<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3.5h6v1M9 11h6M9 15h4"/>'),
    file: ic('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
    edit: ic('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
    x: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
    down: ic('<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>'),
    share: ic('<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M6 13v6a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-6"/>'),
    msg: ic('<path d="M4 5.5h16v11H9l-5 4z"/>'),
    tag: ic('<path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.5"/>'),
    grid: ic('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'),
    book: ic('<path d="M5 4.5h9a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h9"/>'),
    shield: ic('<path d="M12 3 5 6v5.5c0 4.5 3 7.5 7 9.5 4-2 7-5 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>'),
    spark: ic('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
    table: ic('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>'),
    user: ic('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>'),
    beaker: ic('<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>'),
    back: ic('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
    wallet: ic('<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16 14.5h2"/>'),
    palette: ic('<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.6-1-2.6 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="7" r="1"/>'),
    up: ic('<path d="M12 20V9M7 13.5l5-5 5 5M5 4h14"/>')
  };

  /* ---------- قاعدة البيانات ---------- */
  var DB = {
    db: null,
    open: function () {
      var self = this;
      return new Promise(function (res, rej) {
        var r;
        try { r = indexedDB.open('flousi', 1); } catch (e) { rej(e); return; }
        r.onupgradeneeded = function () {
          var d = r.result;
          [['tx', 'id'], ['cats', 'id'], ['rules', 'id'], ['commits', 'id'], ['seen', 'h'], ['kv', 'k']].forEach(function (x) {
            if (!d.objectStoreNames.contains(x[0])) d.createObjectStore(x[0], { keyPath: x[1] });
          });
        };
        r.onsuccess = function () { self.db = r.result; self.db.onversionchange = function () { self.db.close(); }; res(); };
        r.onerror = function () { rej(r.error); };
        r.onblocked = function () { rej(new Error('The database is locked by another window')); };
      });
    },
    all: function (store) {
      var self = this;
      return new Promise(function (res, rej) {
        var q = self.db.transaction(store).objectStore(store).getAll();
        q.onsuccess = function () { res(q.result || []); };
        q.onerror = function () { rej(q.error); };
      });
    },
    write: function (ops) {
      var self = this, names = {};
      Object.keys(ops.put || {}).forEach(function (k) { if (ops.put[k].length) names[k] = 1; });
      Object.keys(ops.del || {}).forEach(function (k) { if (ops.del[k].length) names[k] = 1; });
      (ops.clear || []).forEach(function (k) { names[k] = 1; });
      var list = Object.keys(names);
      if (!list.length) return Promise.resolve();
      return new Promise(function (res, rej) {
        var t = self.db.transaction(list, 'readwrite');
        (ops.clear || []).forEach(function (s) { t.objectStore(s).clear(); });
        Object.keys(ops.del || {}).forEach(function (s) { ops.del[s].forEach(function (k) { t.objectStore(s).delete(k); }); });
        Object.keys(ops.put || {}).forEach(function (s) { ops.put[s].forEach(function (v) { t.objectStore(s).put(v); }); });
        t.oncomplete = function () { res(); };
        t.onerror = function () { rej(t.error); };
        t.onabort = function () { rej(t.error || new Error('abort')); };
      });
    }
  };
  function persist(ops) {
    return DB.write(ops).catch(function (e) {
      console.error(e);
      toast('Couldn’t save: ' + (e && e.message ? e.message : e), 'err');
    });
  }
  function saveSettings() { return persist({ put: { kv: [{ k: 'settings', v: S.set }] } }); }

  function seedRules() {
    var have = {};
    S.rules.forEach(function (r) { if (r.sys) have[Parser.norm(r.pat) + '|' + r.cat] = 1; });
    var add = [];
    Parser.DEFAULT_RULES.forEach(function (x, i) {
      if (have[Parser.norm(x[0]) + '|' + x[1]]) return;
      var r = { id: 'b' + i + '_' + Math.random().toString(36).slice(2, 6), pat: x[0], cat: x[1], sys: true, on: true };
      S.rules.push(r); add.push(r);
    });
    S.set.rulesVer = RULES_VER;
    return persist({ put: { rules: add, kv: [{ k: 'settings', v: S.set }] } });
  }
  function loadAll() {
    return Promise.all(['tx', 'cats', 'rules', 'commits', 'seen', 'kv'].map(function (s) { return DB.all(s); })).then(function (r) {
      S.tx = r[0]; S.cats = r[1]; S.rules = r[2]; S.commits = r[3];
      S.seen = new Map(r[4].map(function (x) { return [x.h, x]; }));
      var st = r[5].filter(function (x) { return x.k === 'settings'; })[0];
      if (st) Object.keys(st.v).forEach(function (k) { S.set[k] = st.v[k]; });
      var jobs = [];
      // ترقية: الواجهة صارت بالإنجليزي، نترجم الأسماء الافتراضية المحفوظة
      if ((S.set.langV || 0) < 1) {
        var AR_CAT = { food: 'مطاعم وتوصيل', coffee: 'قهوة', grocery: 'بقالة', transport: 'بنزين ومواصلات', bills: 'فواتير واتصالات', subs: 'اشتراكات', shopping: 'تسوق', health: 'صحة', fun: 'ترفيه', housing: 'سكن', loans: 'أقساط', p2p: 'تحويلات لأشخاص', other: 'أخرى', salary: 'راتب', bonus: 'حوافز وعمولات', in_tr: 'تحويلات واردة', in_other: 'أخرى' };
        var AR_MERCH = { 'سحب نقدي': 'Cash withdrawal', 'تحويل بين حساباتي': 'Transfer between my accounts', 'راتب': 'Salary', 'سداد فاتورة': 'Bill payment', 'إيداع': 'Deposit', 'حوالة واردة': 'Incoming transfer', 'حوالة صادرة': 'Outgoing transfer', 'استرداد': 'Refund' };
        var cc = [], tc = [];
        S.cats.forEach(function (c) { var d = DEFAULT_CATS.filter(function (x) { return x.id === c.id; })[0]; if (d && c.name === AR_CAT[c.id]) { c.name = d.name; cc.push(c); } });
        var AR_BANK = { 'الراجحي': 'Al Rajhi', 'الأهلي': 'SNB', 'الرياض': 'Riyad Bank', 'الإنماء': 'Alinma', 'ساب': 'SAB', 'العربي': 'ANB', 'الفرنسي': 'BSF', 'البلاد': 'Albilad', 'الجزيرة': 'Bank AlJazira' };
        S.tx.forEach(function (t) {
          var ch = false;
          if (AR_MERCH[t.merchant] && !t.mraw) { t.merchant = AR_MERCH[t.merchant]; ch = true; }
          if (AR_BANK[t.bank]) { t.bank = AR_BANK[t.bank]; ch = true; }
          if (ch) tc.push(t);
        });
        S.set.langV = 1;
        jobs.push(persist({ put: { cats: cc, tx: tc, kv: [{ k: 'settings', v: S.set }] } }));
      }
      // ترقية: الثيم الافتراضي صار أسود OLED
      if ((S.set.themeV || 0) < 2) { if (S.set.theme === 'auto') S.set.theme = 'dark'; S.set.themeV = 2; jobs.push(saveSettings()); }
      if (!S.cats.length) {
        S.cats = DEFAULT_CATS.map(function (c, i) { return { id: c.id, name: c.name, type: c.type, icon: c.icon, color: c.color, budget: 0, order: i, sys: true }; });
        jobs.push(persist({ put: { cats: S.cats } }));
      }
      if (!S.rules.length || (S.set.rulesVer || 0) < RULES_VER) jobs.push(seedRules());
      return Promise.all(jobs);
    }).then(reindex);
  }
  function reindex() {
    S.txById = new Map(S.tx.map(function (t) { return [t.id, t]; }));
    S.catById = new Map(S.cats.map(function (c) { return [c.id, c]; }));
    S.prep = Parser.prepareRules(S.rules);
    S.byAmt = new Map(); S.byRaw = new Map();
    S.tx.forEach(indexTx);
    S.salaryDates = null; S.pcache = new Map();
  }
  function indexTx(t) {
    var k = Math.round((t.amount || 0) * 100);
    if (!S.byAmt.has(k)) S.byAmt.set(k, []);
    S.byAmt.get(k).push(t);
    (t.rh || []).forEach(function (h) { if (!S.byRaw.has(h)) S.byRaw.set(h, []); S.byRaw.get(h).push(t); });
  }

  /* ---------- الشهر المالي ---------- */
  function salaryDates() {
    if (!S.salaryDates) {
      S.salaryDates = S.tx.filter(function (t) { return t.status === 'ok' && t.type === 'income' && t.cat === 'salary'; })
        .map(function (t) { return t.date; }).sort(function (a, b) { return a - b; });
    }
    return S.salaryDates;
  }
  function nominalStart(y, m) {
    var dim = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(S.set.salaryDay || 27, dim)).getTime();
  }
  function periodStartFor(y, m) {
    while (m < 0) { m += 12; y--; }
    while (m > 11) { m -= 12; y++; }
    var key = y * 12 + m;
    if (S.pcache.has(key)) return S.pcache.get(key);
    var s = nominalStart(y, m);
    if (S.set.earlySalary) {
      var lo = s - 6 * DAY, sd = salaryDates();
      for (var i = 0; i < sd.length; i++) { if (sd[i] >= lo && sd[i] < s) { s = startOfDay(sd[i]); break; } }
    }
    S.pcache.set(key, s);
    return s;
  }
  function periodByYM(y, m) {
    while (m < 0) { m += 12; y--; }
    while (m > 11) { m -= 12; y++; }
    var start = periodStartFor(y, m), end = periodStartFor(y, m + 1);
    return { y: y, m: m, key: y + '-' + pad(m + 1), start: start, end: end, label: AR_MONTHS[m] + ' ' + y };
  }
  function periodOf(ts) {
    var d = new Date(ts), y = d.getFullYear(), m = d.getMonth();
    if (ts < periodStartFor(y, m)) m--;
    else if (ts >= periodStartFor(y, m + 1)) m++;
    return periodByYM(y, m);
  }
  function periodShift(p, k) { return periodByYM(p.y, p.m + k); }
  function periodFromKey(key) { var a = key.split('-'); return periodByYM(+a[0], +a[1] - 1); }
  function periodRange(p) {
    var a = new Date(p.start), b = new Date(p.end - 1);
    return SH_MONTHS[a.getMonth()] + ' ' + a.getDate() + ' – ' + SH_MONTHS[b.getMonth()] + ' ' + b.getDate();
  }
  function invalidate() { S.salaryDates = null; S.pcache = new Map(); }

  /* ---------- الإحصاءات ---------- */
  function stats(p) {
    var inc = 0, exp = 0, cnt = 0, icnt = 0, byCat = new Map(), byMer = new Map();
    for (var i = 0; i < S.tx.length; i++) {
      var t = S.tx[i];
      if (t.status !== 'ok' || t.date < p.start || t.date >= p.end) continue;
      if (t.type === 'income') { inc += t.amount; icnt++; }
      else if (t.type === 'expense') {
        exp += t.amount; cnt++;
        byCat.set(t.cat, (byCat.get(t.cat) || 0) + t.amount);
        if (t.cat !== 'p2p' && t.merchant && t.merchant !== 'Cash withdrawal' && t.merchant !== 'سحب نقدي') {
          var k = Parser.merchantKey(t.merchant) || t.merchant;
          var e = byMer.get(k) || { name: t.merchant, sum: 0, n: 0, key: k };
          e.sum += t.amount; e.n++;
          byMer.set(k, e);
        }
      }
    }
    return { inc: round2(inc), exp: round2(exp), net: round2(inc - exp), cnt: cnt, icnt: icnt, byCat: byCat, byMer: byMer };
  }
  function dueIn(day, p) {
    var s = new Date(p.start), y = s.getFullYear(), m = s.getMonth();
    var dim = new Date(y, m + 1, 0).getDate();
    var d = new Date(y, m, Math.min(day, dim)).getTime();
    if (d < startOfDay(p.start)) {
      m++;
      dim = new Date(y, m + 1, 0).getDate();
      d = new Date(y, m, Math.min(day, dim)).getTime();
    }
    if (d >= p.end) d = startOfDay(p.end - 1);
    return d;
  }
  function stripAl(n) { return n.replace(/(^| )ال/g, '$1'); }
  function cmMatcher(s) {
    var n = stripAl(Parser.norm(s));
    if (n.replace(/\s/g, '').length < 2) return null;
    if (!/[ء-ي]/.test(n)) {
      var re = new RegExp('(^|[^a-z])' + escRe(n) + '(?=$|[^a-z])');
      return function (x) { return re.test(x); };
    }
    return function (x) { return x.indexOf(n) >= 0; };
  }
  function commitKeys(c) {
    return [c.name].concat(String(c.keys || '').split(/[,،]/)).map(function (s) { return s.trim(); }).filter(Boolean).map(cmMatcher).filter(Boolean);
  }
  function commitStatus(p, now) {
    now = now || Date.now();
    var exps = S.tx.filter(function (t) { return t.status === 'ok' && t.type === 'expense' && t.date >= p.start && t.date < p.end; })
      .sort(function (a, b) { return a.date - b.date; });
    var used = {}, res = {};
    var list = S.commits.filter(function (c) { return c.on !== false; }).map(function (c) { return { c: c, due: dueIn(c.day, p) }; });
    list.forEach(function (it) {
      var man = (it.c.manual || {})[p.key];
      if (man === 'paid' || man === 'unpaid') res[it.c.id] = { c: it.c, due: it.due, paid: man === 'paid', tx: null, manual: true };
    });
    list.forEach(function (it) {
      if (res[it.c.id]) return;
      var keys = commitKeys(it.c);
      if (!keys.length) return;
      for (var i = 0; i < exps.length; i++) {
        var t = exps[i];
        if (used[t.id]) continue;
        var hay = stripAl(Parser.norm((t.merchant || '') + ' ' + (t.note || '')));
        if (keys.some(function (k) { return k(hay); })) { used[t.id] = 1; res[it.c.id] = { c: it.c, due: it.due, paid: true, tx: t, by: 'name' }; return; }
      }
    });
    list.forEach(function (it) {
      if (res[it.c.id]) return;
      var a = it.c.amount, tol = a * 0.05 + 0.005;
      for (var i = 0; i < exps.length; i++) {
        var t = exps[i];
        if (used[t.id]) continue;
        if (Math.abs(t.amount - a) <= tol && (t.cat === it.c.cat || Math.abs(t.date - it.due) <= 7 * DAY)) {
          used[t.id] = 1; res[it.c.id] = { c: it.c, due: it.due, paid: true, tx: t, by: 'amount' }; return;
        }
      }
      res[it.c.id] = { c: it.c, due: it.due, paid: false, tx: null };
    });
    var today = startOfDay(now);
    return list.map(function (it) {
      var r = res[it.c.id];
      r.daysLeft = Math.round((startOfDay(r.due) - today) / DAY);
      r.pkey = p.key;
      return r;
    }).sort(function (a, b) { return a.due - b.due; });
  }
  function upcoming(now) {
    var cur = periodOf(now), nxt = periodShift(cur, 1), today = startOfDay(now);
    return commitStatus(cur, now).concat(commitStatus(nxt, now)).filter(function (r) {
      return !r.paid && r.due <= today + 7 * DAY && (r.due >= cur.start);
    }).sort(function (a, b) { return a.due - b.due; });
  }

  /* ---------- التصنيف ---------- */
  var BUILTIN_SUBS = ['purchase', 'wallet', 'bill', 'debit', 'withdraw', 'refund'];
  function autoCat(t) {
    if (t.type === 'transfer') return 'transfer';
    var builtinOK = !t.sub || BUILTIN_SUBS.indexOf(t.sub) >= 0;
    var opt = { accept: function (rule) { return (!rule.sys || builtinOK) && catType(rule.cat) === t.type; } };
    var r = (t.mraw && t.mraw !== t.merchant ? Parser.matchRule(t.mraw, S.prep, opt) : null) || Parser.matchRule(t.merchant, S.prep, opt);
    if (r) return r.cat;
    if (t.catHint && S.catById.has(t.catHint) && catType(t.catHint) === t.type) return t.catHint;
    return t.type === 'income' ? 'in_other' : 'other';
  }
  // اسم المتجر: إذا اسم التاجر في الرسالة يختلف عن المحل (مثل عبد اللطيف جميل ← دانكن)
  function aliasRule(t) {
    return Parser.matchRule(t.mraw || t.merchant, S.prep, { accept: function (r) { return !r.sys && !!r.name; } });
  }
  function applyAlias(t) {
    var r = aliasRule(t);
    if (!r) return false;
    if (!t.mraw) t.mraw = t.merchant;
    if (t.merchant === r.name) return false;
    t.merchant = r.name;
    return true;
  }
  function aliasCount(pat) {
    var re = Parser.compilePat(pat);
    if (!re) return 0;
    return S.tx.filter(function (x) { return re.test(Parser.norm(x.mraw || x.merchant)); }).length;
  }
  // يحفظ قاعدة اسم متجر ويطبقها على العمليات السابقة
  function saveAlias(pat, name, cat) {
    var rule = S.rules.filter(function (x) { return !x.sys && Parser.norm(x.pat) === Parser.norm(pat); })[0];
    if (rule) { rule.name = name; rule.on = true; if (cat) rule.cat = cat; }
    else { rule = { id: uid('u'), pat: pat.slice(0, 60), name: name.slice(0, 60), cat: cat || '', sys: false, on: true, created: Date.now() }; S.rules.push(rule); }
    reindex();
    var re = Parser.compilePat(pat), changed = [];
    S.tx.forEach(function (x) {
      if (!re || !re.test(Parser.norm(x.mraw || x.merchant))) return;
      if (!x.mraw) x.mraw = x.merchant;
      x.merchant = rule.name;
      if (rule.cat && catType(rule.cat) === x.type) { if (!x.catLocked || x.cat === rule.cat) x.cat = rule.cat; }
      else if (!x.catLocked && x.type !== 'transfer') x.cat = autoCat(x);
      x.updated = Date.now(); changed.push(x);
    });
    reindex();
    persist({ put: { rules: [rule], tx: changed } });
    return changed.length;
  }
  function defaultCat(type) { return type === 'income' ? 'in_other' : type === 'transfer' ? 'transfer' : 'other'; }

  /* ---------- الاستيراد ---------- */
  var MATE_WIN = 10 * 60000;
  function txFromParse(p, e, date, via, demo) {
    var src = e.src === 'WALLET' ? 'WALLET' : 'SMS';
    var t = {
      id: uid('t'), date: date, amount: p.amount != null ? round2(p.amount) : 0, type: p.type || 'expense', cat: '',
      merchant: p.merchant || '', card: p.card || '', balance: p.balance == null ? null : p.balance, bank: p.bank || '',
      src: src, srcs: [src], via: via, raw: e.body, rh: [Parser.rawHash(e.body)], status: p.reasons.length ? 'review' : 'ok',
      reasons: p.reasons.slice(), note: p.note || '', catLocked: false, demo: !!demo, created: Date.now(), updated: Date.now(),
      currency: p.currency || 'SAR', origAmount: p.origAmount == null ? null : p.origAmount, sub: p.sub || null, catHint: p.catHint || null
    };
    applyAlias(t);
    t.cat = autoCat(t);
    return t;
  }
  function findDup(t, pending, win) {
    var h = t.rh[0], pool = (S.byRaw.get(h) || []).concat(pending.filter(function (x) { return x.rh.indexOf(h) >= 0; }));
    for (var i = 0; i < pool.length; i++) if (Math.abs(pool[i].date - t.date) <= (win || MATE_WIN)) return pool[i];
    return null;
  }
  function findMate(t, pending) {
    if (t.type !== 'expense') return null;
    var k = Math.round(t.amount * 100);
    var pool = (S.byAmt.get(k) || []).concat(pending.filter(function (x) { return Math.round(x.amount * 100) === k; }));
    var best = null, bd = Infinity;
    pool.forEach(function (x) {
      if (x.type !== 'expense' || (x.srcs || [x.src]).indexOf(t.src) >= 0) return;
      if ((x.srcs || []).indexOf('MANUAL') >= 0) return;
      var d = Math.abs(x.date - t.date);
      if (d <= MATE_WIN && d < bd) { bd = d; best = x; }
    });
    return best;
  }
  function mergeInto(a, b) {
    a.srcs = (a.srcs || [a.src]).concat((b.srcs || [b.src]).filter(function (s) { return (a.srcs || [a.src]).indexOf(s) < 0; }));
    if ((b.src === 'WALLET' && b.merchant) || !a.merchant) { a.merchant = b.merchant; if (b.mraw) a.mraw = b.mraw; else delete a.mraw; }
    applyAlias(a);
    if (!a.card) a.card = b.card;
    if (a.balance == null) a.balance = b.balance;
    if (!a.bank) a.bank = b.bank;
    if (b.sub && b.sub !== 'wallet') a.sub = b.sub;
    a.date = Math.min(a.date, b.date);
    a.raw = (a.raw ? a.raw + '\n\n' : '') + b.raw;
    a.rh = (a.rh || []).concat(b.rh || []);
    var rs = {};
    (a.reasons || []).concat(b.reasons || []).forEach(function (r) { rs[r] = 1; });
    if (a.merchant) delete rs.no_merchant;
    a.reasons = Object.keys(rs);
    if (a.status === 'review' && !a.reasons.length) a.status = 'ok';
    if (!a.catLocked) a.cat = autoCat(a);
    a.updated = Date.now();
  }
  // يحلل ويستورد قائمة رسائل. dry = معاينة فقط
  function importEntries(entries, opts) {
    opts = opts || {};
    var now = Date.now(), via = opts.via || 'file', demo = !!opts.demo, names = myNames();
    var res = { total: entries.length, added: 0, review: 0, ignored: 0, dup: 0, merged: 0, old: 0, items: [], newTx: [] };
    var pending = [], changed = {}, newSeen = [];
    var prepared = entries.map(function (e, i) {
      var date = e.dateStr ? Parser.parseDate(e.dateStr, now) : null;
      var h = e.dateStr ? Parser.entryHash(e.dateStr, e.body) : null;
      return { e: e, i: i, date: date, h: h };
    }).sort(function (a, b) { return (a.date || now) - (b.date || now); });
    prepared.forEach(function (x) {
      var e = x.e, item = { i: x.i, e: e };
      res.items.push(item);
      if (x.h && S.seen.has(x.h) && !opts.ignoreSeen) { res.old++; item.st = 'old'; return; }
      var p = Parser.parse(e.body, { src: e.src, sender: e.sender, ref: x.date || now, myNames: names });
      item.p = p;
      if (p.kind === 'ignore') {
        res.ignored++; item.st = 'ignored';
        if (x.h) newSeen.push({ h: x.h, at: now, r: 'ignored', demo: demo });
        return;
      }
      var date = x.date || p.date || now;
      var t = txFromParse(p, e, date, via, demo);
      item.t = t;
      var forced = opts.force && opts.force[x.i];
      // رسالة ملصوقة بدون أي تاريخ: نعتبر نفس النص خلال يومين مكرر
      var dup = forced ? null : findDup(t, pending, !x.date && !p.date ? 2 * DAY : MATE_WIN);
      if (dup) {
        res.dup++; item.st = 'dup'; item.other = dup;
        if (x.h) newSeen.push({ h: x.h, at: now, r: 'dup', demo: demo });
        return;
      }
      var mate = forced ? null : findMate(t, pending);
      if (mate) {
        res.merged++; item.st = 'merge'; item.other = mate;
        if (!opts.dry) { mergeInto(mate, t); changed[mate.id] = mate; }
        if (x.h) newSeen.push({ h: x.h, at: now, r: 'merge', demo: demo });
        return;
      }
      pending.push(t);
      if (t.status === 'review') { res.review++; item.st = 'review'; } else { res.added++; item.st = 'new'; }
      if (x.h) newSeen.push({ h: x.h, at: now, r: 'tx', demo: demo });
    });
    if (opts.dry) return Promise.resolve(res);
    pending.forEach(function (t) { S.tx.push(t); });
    newSeen.forEach(function (s) { S.seen.set(s.h, s); });
    var upd = pending.concat(Object.keys(changed).map(function (k) { return changed[k]; }));
    res.newTx = pending;
    reindex();
    return persist({ put: { tx: upd, seen: newSeen } }).then(function () { return res; });
  }

  /* ---------- الواجهة: طبقات ---------- */
  var toastTimer = null;
  function toast(msg, kind) {
    var old = $('.toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = (kind === 'err' ? I.alert : I.check) + '<span>' + esc(msg) + '</span>';
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 260); }, kind === 'err' ? 5000 : 2600);
    if (kind === 'err') haptic();
  }
  var sheetStack = [];
  function openSheet(title, body, opts) {
    opts = opts || {};
    closeSheet(true);
    var layer = $('#layer');
    var scrim = document.createElement('div');
    scrim.className = 'scrim';
    scrim.setAttribute('data-act', 'sheet-close');
    var sh = document.createElement('div');
    sh.className = 'sheet';
    sh.setAttribute('role', 'dialog');
    sh.setAttribute('aria-modal', 'true');
    sh.setAttribute('aria-label', title);
    sh.innerHTML = '<div class="sheet-h"><h3>' + esc(title) + '</h3><button class="ibtn" data-act="sheet-close" aria-label="Close">' + I.x + '</button></div><div class="sheet-b">' + body + '</div>';
    layer.appendChild(scrim);
    layer.appendChild(sh);
    sheetStack = [scrim, sh];
    document.body.style.overflow = 'hidden';
    if (opts.focus) { var f = $(opts.focus, sh); if (f) setTimeout(function () { f.focus(); }, 340); }
    sheetDrag(sh, scrim);
    glWatch(600);
    return sh;
  }
  function closeSheet(silent) {
    var els = sheetStack;
    if (silent || !els.length || reduceMotion()) els.forEach(function (el) { el.remove(); });
    else {
      els.forEach(function (el) { el.classList.add('closing'); el.style.transform = el.classList.contains('sheet') ? el.style.transform : ''; });
      setTimeout(function () { els.forEach(function (el) { el.remove(); }); }, 280);
    }
    sheetStack = [];
    document.body.style.overflow = '';
    if (!silent) S.form = null;
  }
  function dialog(o) {
    return new Promise(function (resolve) {
      var wrap = document.createElement('div');
      wrap.className = 'dlg-wrap';
      var btns = (o.buttons || [{ label: 'OK', value: true, cls: 'pri' }]).map(function (b, i) {
        return '<button class="btn block ' + (b.cls || '') + '" data-v="' + i + '">' + esc(b.label) + '</button>';
      }).join('');
      wrap.innerHTML = '<div class="dlg" role="alertdialog" aria-modal="true"><h3>' + esc(o.title || '') + '</h3>' +
        (o.html || (o.text ? '<p>' + esc(o.text) + '</p>' : '')) + '<div class="btns">' + btns + '</div></div>';
      document.body.appendChild(wrap);
      var first = $('input', wrap) || $('button', wrap);
      if (first) setTimeout(function () { first.focus(); }, 60);
      if (o.onOpen) o.onOpen(wrap);
      wrap.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-v]');
        if (!b) { if (ev.target === wrap && o.cancelable !== false) { closeDlg(wrap); resolve({ value: null }); } return; }
        var btn = o.buttons ? o.buttons[+b.getAttribute('data-v')] : { value: true };
        var data = o.collect ? o.collect(wrap) : null;
        if (btn.validate && !btn.validate(data, wrap)) { shake($('.dlg', wrap)); return; }
        closeDlg(wrap);
        resolve({ value: btn.value, data: data });
      });
    });
  }
  function confirmDlg(title, text, okLabel, danger) {
    return dialog({ title: title, text: text, buttons: [{ label: okLabel || 'Confirm', value: true, cls: danger ? 'dng' : 'pri' }, { label: 'Cancel', value: false }] })
      .then(function (r) { return r.value === true; });
  }

  /* ---------- الحركة: انتقالات وإحساس التطبيقات ---------- */
  function reduceMotion() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  // اهتزاز خفيف على آيفون (iOS 18+): الضغط على مفتاح مخفي يعطي haptic
  var hapEl = null;
  function haptic() {
    try {
      if (navigator.vibrate) { navigator.vibrate(8); return; }
      if (!isIOS) return;
      if (!hapEl) {
        hapEl = document.createElement('label');
        hapEl.setAttribute('aria-hidden', 'true');
        hapEl.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
        hapEl.innerHTML = '<input type="checkbox" switch tabindex="-1">';
        document.body.appendChild(hapEl);
      }
      hapEl.click();
    } catch (e) { /* اختياري */ }
  }
  function closeDlg(wrap) {
    if (reduceMotion()) { wrap.remove(); return; }
    wrap.classList.add('closing');
    setTimeout(function () { wrap.remove(); }, 200);
  }
  function shake(el) {
    if (!el) return;
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    haptic();
  }
  function animateView(kind) {
    if (reduceMotion()) return;
    var v = $('#view'), t = $('#topbar');
    [v, t].forEach(function (el) {
      el.classList.remove('v-fade', 'v-push', 'v-pop', 'enter');
      void el.offsetWidth;
      el.classList.add('v-' + kind);
    });
    v.classList.add('enter');
    countUp();
    clearTimeout(animateView.t);
    animateView.t = setTimeout(function () { [v, t].forEach(function (el) { el.classList.remove('v-fade', 'v-push', 'v-pop', 'enter'); }); }, 900);
  }
  // الأرقام تعد من الصفر عند فتح الصفحة
  function countUp() {
    var els = $$('#view .hero .big bdi, #view .cell .v bdi, #view .cm-sum b');
    var items = els.map(function (el) {
      var m = el.textContent.trim().match(/^([−-]?)([\d,]+)(?:\.(\d+))?(%?)$/);
      if (!m) return null;
      var dec = m[3] ? m[3].length : 0, target = parseFloat(m[2].replace(/,/g, '') + (dec ? '.' + m[3] : ''));
      return { el: el, sign: m[1], dec: dec, pct: m[4], target: target, small: !!el.querySelector('small') };
    }).filter(Boolean);
    if (!items.length) return;
    var t0 = performance.now(), dur = 650;
    var fmt = function (it, v) {
      var parts = v.toFixed(it.dec).split('.');
      var int = Number(parts[0]).toLocaleString('en-US');
      return it.sign + int + (it.dec ? (it.small ? '<small>.' + parts[1] + '</small>' : '.' + parts[1]) : '') + it.pct;
    };
    var step = function (now) {
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      items.forEach(function (it) { if (it.el.isConnected) it.el.innerHTML = fmt(it, it.target * e); });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // سحب النافذة لتحت لإغلاقها
  function sheetDrag(sh, scrim) {
    var body = $('.sheet-b', sh), y0 = 0, dy = 0, t0 = 0, active = false;
    sh.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      var inBody = body.contains(e.target);
      if (inBody && body.scrollTop > 0) return;
      if (e.target.closest('input, textarea, select')) return;
      y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); active = true;
    }, { passive: true });
    sh.addEventListener('touchmove', function (e) {
      if (!active) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0) { sh.style.transform = ''; return; }
      if (body.contains(e.target) && body.scrollTop > 0) { active = false; return; }
      if (e.cancelable) e.preventDefault();
      sh.style.transition = 'none';
      sh.style.transform = 'translateY(' + dy + 'px)';
      scrim.style.opacity = String(Math.max(0, 1 - dy / 400));
    }, { passive: false });
    sh.addEventListener('touchend', function () {
      if (!active) return;
      active = false;
      var v = dy / Math.max(1, Date.now() - t0);
      sh.style.transition = '';
      if (dy > 130 || (dy > 40 && v > 0.6)) {
        sh.style.transform = 'translateY(100%)'; scrim.style.opacity = '0';
        closeSheet();
      } else { sh.style.transform = ''; scrim.style.opacity = ''; }
    });
  }
  // الشريط العلوي الصغير اللي يطلع لما تنزل (زي iOS)
  var MINI_T = { home: 'Halala', tx: 'Transactions', commits: 'Bills', settings: 'Settings', cats: 'Categories & budgets', rules: 'Categorization rules', guide: 'Setup guide' };
  function updateMiniBar() {
    var mb = $('#minibar');
    if (!mb) return;
    var t = MINI_T[S.ui.view] || '';
    if (mb.textContent !== t) mb.textContent = t;
    mb.classList.toggle('on', window.scrollY > 64);
  }
  var mbTick = false;
  window.addEventListener('scroll', function () {
    if (mbTick) return;
    mbTick = true;
    requestAnimationFrame(function () { mbTick = false; updateMiniBar(); });
  }, { passive: true });
  // سحب من طرف الشاشة اليسار للرجوع من الصفحات الفرعية
  (function () {
    var x0 = 0, y0 = 0, on = false;
    document.addEventListener('touchstart', function (e) {
      on = SUB.indexOf(S.ui.view) >= 0 && !sheetStack.length && e.touches[0].clientX < 28;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (!on) return;
      on = false;
      var t = e.changedTouches[0];
      if (t.clientX - x0 > 80 && Math.abs(t.clientY - y0) < 60) location.hash = '#settings';
    }, { passive: true });
  })();

  /* ---------- شريط Liquid Glass تحت (نفس محرك موقع المبيعات) ---------- */
  var GB = null, glT = 0;
  function barIndex() { var v = S.ui.view; return SUB.indexOf(v) >= 0 ? 3 : Math.max(0, TABS.indexOf(v)); }
  function barLook() { var light = !isDark(); return { scheme: light ? 'light' : 'dark', tint: light ? '#0088ff' : '#0091ff' }; }
  function barFresh() {
    var el = $('#gbar');
    if (!el || !window.LiquidBar || typeof BARTABS === 'undefined') return;
    if (!GB) {
      GB = LiquidBar.createTabBar(el, Object.assign({
        tabs: BARTABS, selected: barIndex(), bottom: 'var(--bo)',
        backdrop: function () { return [$('#app')]; },
        onSelect: function (i) {
          var t = TABS[i];
          haptic();
          requestAnimationFrame(function () { setTimeout(function () { if (location.hash !== '#' + t) location.hash = '#' + t; else route(); }, 0); });
        },
        onReselect: function () { window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' }); }
      }, barLook()));
      setTimeout(barBadge, 60);
    } else GB.update(barLook());
  }
  function barGo() { if (GB) GB.update({ selected: barIndex(), position: barIndex() }); }
  // أثناء انتقال الصفحة: الزجاج يعيد النظر للي تحته
  function glWatch(ms) {
    if (!GB) return;
    var end = Date.now() + (ms || 400);
    clearTimeout(glT);
    (function go() { if (!GB) return; GB.refresh(); if (Date.now() < end) glT = setTimeout(go, 40); })();
  }
  // عدد العمليات اللي تنتظر المراجعة فوق تبويب العمليات
  function barBadge() {
    var b = $('#gbadge'), bar = $('#gbar');
    if (!b || !bar) return;
    var rc = S.tx.filter(function (t) { return t.status === 'review'; }).length;
    var tab = bar.querySelectorAll('a, button')[1];
    if (!rc || !tab) { b.hidden = true; return; }
    var r = tab.getBoundingClientRect();
    b.textContent = rc > 99 ? '99+' : rc;
    b.hidden = false;
    b.style.left = Math.round(r.left + r.width / 2 + 8) + 'px';
    b.style.top = Math.round(r.top + 5) + 'px';
  }
  window.addEventListener('resize', function () { setTimeout(barBadge, 80); });
  new MutationObserver(function () { if (GB) GB.update(barLook()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) { var mqL = matchMedia('(prefers-color-scheme: light)'); var onL = function () { if (GB) GB.update(barLook()); }; if (mqL.addEventListener) mqL.addEventListener('change', onL); }

  /* ---------- الثيم ---------- */
  var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function isDark() { return S.set.theme === 'dark' || (S.set.theme === 'auto' && mq && mq.matches); }
  function applyTheme(anim) {
    var root = document.documentElement;
    if (anim && !reduceMotion()) { root.classList.add('theme-anim'); clearTimeout(applyTheme.t); applyTheme.t = setTimeout(function () { root.classList.remove('theme-anim'); }, 450); }
    if (S.set.theme === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', S.set.theme);
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark() ? '#000000' : '#F5F5F7');
    try { localStorage.setItem('flousi-th', S.set.theme); } catch (e) { /* التخزين غير متاح */ }
  }
  if (mq) {
    var onScheme = function () { if (S.set.theme === 'auto') { applyTheme(); render(); } };
    if (mq.addEventListener) mq.addEventListener('change', onScheme); else if (mq.addListener) mq.addListener(onScheme);
  }

  /* ---------- التوجيه ---------- */
  var VIEWS = { home: viewHome, tx: viewTx, commits: viewCommits, settings: viewSettings, cats: viewCats, rules: viewRules, guide: viewGuide };
  var NAV = [['home', 'Home', 'home'], ['tx', 'Transactions', 'list'], ['commits', 'Bills', 'cal'], ['settings', 'Settings', 'gear']];
  var SUB = ['cats', 'rules', 'guide'], TABS = ['home', 'tx', 'commits', 'settings'], scrollMem = {};
  function route() {
    var h = (location.hash || '#home').slice(1);
    var prev = S.ui.view;
    if (sheetStack.length) closeSheet();
    var next = VIEWS[h] ? h : 'home';
    if (prev !== next) scrollMem[prev] = window.scrollY;
    S.ui.view = next;
    render();
    if (prev === next) return;
    var kind = SUB.indexOf(next) >= 0 && SUB.indexOf(prev) < 0 ? 'push' : SUB.indexOf(prev) >= 0 && SUB.indexOf(next) < 0 ? 'pop' : 'fade';
    var y = kind === 'push' ? 0 : (scrollMem[next] || 0);
    window.scrollTo(0, kind === 'fade' && TABS.indexOf(next) >= 0 ? y : kind === 'pop' ? y : 0);
    animateView(kind);
    barGo();
    glWatch(520);
    updateMiniBar();
  }
  function render() {
    var v = S.ui.view;
    $('#topbar').innerHTML = topbar(v);
    $('#view').innerHTML = VIEWS[v]();
    if (v === 'tx') updateTxList();
    barFresh();
    barBadge();
    var fab = $('#fab');
    fab.hidden = ['settings', 'cats', 'rules', 'guide', 'commits'].indexOf(v) >= 0 || (v === 'home' && !S.tx.length && !S.commits.length);
    fab.setAttribute('aria-label', v === 'commits' ? 'Add bill' : 'Add transaction');
  }
  function topbar(v) {
    var themeBtn = '<button class="ibtn" data-act="theme-toggle" aria-label="' + (isDark() ? 'Light mode' : 'Dark mode') + '">' + (isDark() ? I.sun : I.moon) + '</button>';
    var syncBtn = '<button class="sync-btn" data-act="sync">' + I.sync + '<span>Sync</span></button>';
    if (v === 'home') return '<span class="brand">Halala</span>' + themeBtn + syncBtn;
    if (v === 'tx') return '<span class="top-title">Transactions</span><button class="ibtn" data-act="paste" aria-label="Paste messages">' + I.clip + '</button>' + syncBtn;
    if (v === 'commits') return '<span class="top-title">Bills</span><button class="ibtn" data-act="cm-new" aria-label="Add bill">' + I.plus + '</button>';
    if (v === 'settings') return '<span class="top-title">Settings</span>' + themeBtn;
    var titles = { cats: 'Categories & budgets', rules: 'Categorization rules', guide: 'Setup guide' };
    return '<a class="back" href="#settings">' + I.back + '<span>Settings</span></a><span class="top-title" style="margin-inline-start:4px">' + titles[v] + '</span>';
  }

  /* ---------- الرئيسية ---------- */
  function welcome() {
    return '<section class="panel welcome">' +
      '<svg class="art" viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" rx="30" fill="var(--hero)"/><circle cx="60" cy="60" r="32" fill="none" stroke="var(--hero-track)" stroke-width="11"/><circle cx="60" cy="60" r="32" fill="none" stroke="var(--sand)" stroke-width="11" stroke-linecap="round" stroke-dasharray="150 201" transform="rotate(-90 60 60)"/><circle cx="60" cy="60" r="10" fill="var(--hero-ink)"/></svg>' +
      '<h2>Welcome to Halala</h2>' +
      '<p>Reads your bank messages and organizes your spending by pay month. Everything stays on your phone and never leaves it.</p>' +
      '<div class="btns"><button class="btn pri block" data-act="sync">' + I.sync + ' Sync messages file</button>' +
      '<button class="btn block" data-act="demo-load">' + I.spark + ' Try with demo data</button>' +
      '<div class="btns two" style="margin-top:0"><button class="btn" data-act="paste">' + I.clip + ' Paste messages</button><button class="btn" data-act="tx-new">' + I.edit + ' Add manually</button></div>' +
      '<a class="btn ghost block" href="#guide">' + I.book + ' How do I set up Shortcuts?</a></div></section>' + installBanner();
  }
  function installBanner() {
    if (!isIOS || isStandalone() || S.set.hideInstall) return '';
    return '<div class="banner info" style="margin-top:12px">' + I.info + '<span class="bt"><b>Add it to your Home Screen:</b> in Safari, tap Share, then “Add to Home Screen”. Always open it from the icon, because Safari data is separate from the icon’s data.</span><button class="go" data-act="hide-install">OK</button></div>';
  }
  function viewHome() {
    if (!S.tx.length && !S.commits.length) return welcome();
    var now = Date.now(), cur = periodOf(now), p = periodShift(cur, S.ui.pOff), isCur = S.ui.pOff === 0;
    var st = stats(p), cms = commitStatus(p, now);
    var unpaid = cms.filter(function (r) { return !r.paid; });
    var unpaidAmt = round2(unpaid.reduce(function (s, r) { return s + r.c.amount; }, 0));
    var paidTxAmt = cms.filter(function (r) { return r.paid && r.tx; }).reduce(function (s, r) { return s + r.tx.amount; }, 0);
    var totalDays = Math.max(1, Math.round((p.end - p.start) / DAY));
    var elapsed = isCur ? Math.min(totalDays, Math.max(1, Math.ceil((now - p.start) / DAY))) : totalDays;
    var timePct = isCur ? Math.min(1, (now - p.start) / (p.end - p.start)) : 1;
    // قبل نزول الراتب: نستخدم الدخل المتوقع من الإعدادات في الحسبة
    var useExp = isCur && !(st.inc > 0) && S.set.expIncome > 0;
    var incE = useExp ? S.set.expIncome : st.inc;
    var spendPct = incE > 0 ? st.exp / incE : null;
    var daily = st.exp / elapsed;
    // التوقع: الصرف المتغير (بدون الالتزامات) بمعدل يمزج هذا الشهر مع متوسط آخر 3 شهور، ثم نضيف الالتزامات الباقية
    var variable = Math.max(0, st.exp - paidTxAmt);
    var rate = variable / elapsed;
    if (isCur) {
      var hist = histDaily(p);
      if (hist != null) { var w = elapsed / totalDays; rate = w * rate + (1 - w) * hist; }
    }
    var forecast = isCur ? round2(st.exp + rate * (totalDays - elapsed) + unpaidAmt) : st.exp;
    // سرعة الصرف: نقارن الصرف المتغير بالمتاح بعد الالتزامات، مع مرور الشهر
    var cmTotal = cms.reduce(function (s, r) { return s + r.c.amount; }, 0);
    var disc = incE - cmTotal;
    if (disc <= 0) disc = incE;
    var discPct = disc > 0 ? variable / disc : null;
    var reviewN = S.tx.filter(function (t) { return t.status === 'review'; }).length;
    var h = '';

    h += '<div class="period"><button class="pn" data-act="p-prev" aria-label="Previous month">' + I.chevL + '</button>' +
      '<div class="pl"><b>' + (isCur ? 'This month' : esc(p.label)) + '</b><span>' + periodRange(p) + '</span></div>' +
      '<button class="pn" data-act="p-next" aria-label="Next month"' + (isCur ? ' disabled' : '') + '>' + I.chevR + '</button></div>';

    if (reviewN) h += '<button class="banner" data-act="go-review">' + I.alert + '<span class="bt"><b>' + txCount(reviewN) + '</b> ' + 'awaiting' + ' your review</span><span class="go">Review</span></button>';
    h += installBanner();
    h += backupBanner();

    // البطل
    var daysLeft = Math.max(0, Math.ceil((p.end - now) / DAY));
    var cd = '';
    if (isCur) cd = daysLeft === 0 ? '<span class="countdown">Payday today</span>' : '<span class="countdown">Payday in ' + (daysLeft <= 2 ? daysAr(daysLeft) : '<b>' + daysLeft + '</b> ' + daysAr(daysLeft).replace(/^\d+\s/, '')) + '</span>';
    var netS = nf2.format(Math.abs(st.net)).split('.');
    h += '<section class="hero" aria-label="Month summary">' +
      '<div class="hero-top"><div><div class="lbl">Net</div></div>' + cd + '</div>' +
      '<div class="big' + (st.net < 0 ? ' neg-net' : '') + (netS[0].length > 8 ? ' big-s' : '') + '"><bdi dir="ltr">' + (st.net < 0 ? '−' : '') + netS[0] + '<small>.' + netS[1] + '</small></bdi><span class="cur">SAR</span></div>' +
      '<div class="hero-sub"><span>' + (useExp ? 'Expected income' : 'Income') + ' <b>' + nf0.format(incE) + '</b></span><span>Spent <b>' + nf0.format(st.exp) + '</b></span></div>' +
      '<div class="pace">' +
      '<div class="pace-row"><span>' + (isCur ? 'Month elapsed' : 'Month') + '</span><div class="meter"><i style="width:' + Math.round(timePct * 100) + '%"></i></div><b>' + Math.round(timePct * 100) + '%</b></div>' +
      (spendPct != null ? '<div class="pace-row"><span>' + (useExp ? 'Spent of expected' : 'Spent of income') + '</span><div class="meter spend"><i style="width:' + Math.min(100, Math.round(spendPct * 100)) + '%"></i></div><b>' + Math.round(spendPct * 100) + '%</b></div>' : '') +
      '</div>';
    if (spendPct == null) h += '<p class="pace-note">' + I.info + 'No income recorded this month yet.' + (isCur ? ' You can enter your expected income in Settings.' : '') + '</p>';
    else if (useExp && discPct != null && discPct > timePct + 0.08) h += '<p class="pace-note fast">' + I.alert + 'You’re spending faster than the month is passing (based on expected income).</p>';
    else if (useExp) h += '<p class="pace-note">' + I.info + 'Based on your expected income until your salary arrives.</p>';
    else if (!isCur) h += '<p class="pace-note">' + (st.net >= 0 ? I.check + 'You saved ' + Math.round((st.net / st.inc) * 100) + '% of your income this month.' : I.alert + 'You spent more than your income by ' + moneyT(-st.net) + '.') + '</p>';
    else if (discPct != null && discPct > timePct + 0.08) h += '<p class="pace-note fast">' + I.alert + 'Your daily spending is ahead of the month’s pace.</p>';
    else h += '<p class="pace-note">' + I.check + 'Your spending is on a steady pace.</p>';
    h += '</section>';

    // الدفتر
    var savePct = useExp ? Math.round(((incE - forecast) / incE) * 100) : (st.inc > 0 ? Math.round((st.net / st.inc) * 100) : null);
    h += '<section class="ledger" aria-label="Metrics">' +
      cell('Income', moneyCell(st.inc, 'pos'), useExp ? 'Expected ' + nf0.format(incE) : txCount(st.icnt)) +
      cell('Spent', moneyCell(st.exp), txCount(st.cnt)) +
      cell('Bills left', moneyCell(unpaidAmt), cms.length ? (unpaid.length ? unpaid.length + ' of ' + cms.length + ' unpaid' : 'All paid') : 'No bills added') +
      cell(useExp ? 'Expected savings' : 'Savings rate', savePct == null ? '—' : '<bdi dir="ltr">' + savePct + '%</bdi>', savePct == null ? 'No income' : (useExp ? 'of expected income' : 'of this month’s income')) +
      cell('Avg daily spend', moneyCell(daily), 'over ' + daysAr(elapsed)) +
      (isCur ? cell('Month-end forecast', moneyCell(round2(incE - forecast)), 'Expected spend ' + nf0.format(forecast)) : topCatCell(st)) +
      '</section>';

    // يحتاج انتباهك
    var alerts = '';
    budgetsData(st).forEach(function (b) {
      if (b.pct < 0.8) return;
      var crit = b.pct >= 1;
      alerts += '<div class="alert ' + (crit ? 'crit' : 'warn') + '"><span class="ic">' + I.alert + '</span><span class="tx"><b>' + esc(b.c.icon + ' ' + b.c.name) + '</b><span>' +
        (crit ? 'Over budget by ' + moneyT(b.spent - b.c.budget) : 'Reached ' + Math.round(b.pct * 100) + '% of budget') + '</span></span><span class="am">' + Math.round(b.pct * 100) + '%</span></div>';
    });
    if (isCur) upcoming(now).forEach(function (r) {
      var late = r.daysLeft < 0;
      alerts += '<div class="alert ' + (late ? 'crit' : 'due') + '"><span class="ic">' + (late ? I.alert : I.cal) + '</span><span class="tx"><b>' + esc(r.c.name) + '</b><span>' +
        (late ? 'Overdue by ' + daysAr(-r.daysLeft) : r.daysLeft === 0 ? 'Due today' : r.daysLeft === 1 ? 'Due tomorrow' : 'Due in ' + daysAr(r.daysLeft)) + ', ' + fmtDateShort(r.due) + '</span></span><span class="am">' + money(r.c.amount) + '</span></div>';
    });
    if (alerts) h += secH('Needs attention') + '<section class="panel flush alerts">' + alerts + '</section>';

    // الدونات
    h += secH('Where your money went', st.exp ? '<a class="lnk" href="#tx" data-act="go-tx-period">All spending</a>' : '');
    h += '<section class="panel">' + (st.exp ? donut(st) : '<p class="empty">No spending in this period.</p>') + '</section>';

    // الأعمدة
    h += secH('Income vs spending, last 6 months');
    h += '<section class="panel bars">' + barsChart(p) + '</section>';

    // أكثر التجار
    h += secH('Top 5 merchants');
    h += '<section class="panel">' + topMerchants(st) + '</section>';

    // الميزانيات
    var buds = budgetsData(st);
    h += secH('Budgets', '<a class="lnk" href="#cats">' + (buds.length ? 'Edit' : 'Set a budget') + '</a>');
    h += '<section class="panel">' + (buds.length ? buds.map(budgetRow).join('') : '<p class="empty">Set a budget for any category and I’ll alert you at 80%.</p>') + '</section>';

    // آخر العمليات
    var latest = S.tx.slice().sort(function (a, b) { return b.date - a.date; }).slice(0, 6);
    h += secH('Recent transactions', '<a class="lnk" href="#tx">All transactions</a>');
    h += '<section class="panel flush"><ul class="txl">' + latest.map(txRow).join('') + '</ul></section>';
    return h;
  }
  function topCatCell(st) {
    var best = null;
    st.byCat.forEach(function (v, k) { if (!best || v > best.v) best = { k: k, v: v }; });
    if (!best) return cell('Top category', '—', 'No spending');
    var c = catOf(best.k);
    return cell('Top category', moneyCell(best.v), esc(c.icon + ' ' + c.name));
  }
  function histDaily(p) {
    var vals = [];
    for (var k = 1; k <= 3; k++) {
      var q = periodShift(p, -k), st = stats(q);
      if (st.cnt < 5) continue;
      var cm = commitStatus(q).filter(function (r) { return r.paid && r.tx; }).reduce(function (s, r) { return s + r.tx.amount; }, 0);
      vals.push(Math.max(0, st.exp - cm) / Math.max(1, Math.round((q.end - q.start) / DAY)));
    }
    return vals.length ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : null;
  }
  function secH(t, extra) { return '<div class="sec-h"><h2>' + t + '</h2>' + (extra || '') + '</div>'; }
  function cell(k, v, s) { return '<div class="cell"><span class="k">' + k + '</span><span class="v">' + v + '</span><span class="s">' + s + '</span></div>'; }
  function moneyCell(n, cls) {
    var s = nf2.format(Math.abs(n || 0)).split('.');
    return '<bdi dir="ltr" class="' + (cls || '') + '">' + (n < 0 ? '−' : '') + s[0] + '<small>.' + s[1] + '</small></bdi> <span class="cur">SAR</span>';
  }
  function backupBanner() {
    if (S.tx.length < 20 || S.set.demo) return '';
    var last = S.set.lastBackup || 0, days = last ? Math.floor((Date.now() - last) / DAY) : null;
    if (days !== null && days < 30) return '';
    return '<a class="banner info" href="#settings" style="text-decoration:none">' + I.shield + '<span class="bt">' + (days === null ? 'You haven’t backed up yet.' : 'Last backup was ' + daysAr(days) + ' ago.') + ' Back up and save it to Files.</span><span class="go">Settings</span></a>';
  }
  function budgetsData(st) {
    return sortedCats('expense').filter(function (c) { return c.budget > 0; }).map(function (c) {
      var spent = round2(st.byCat.get(c.id) || 0);
      return { c: c, spent: spent, pct: spent / c.budget };
    });
  }
  function budgetRow(b) {
    var cls = b.pct >= 1 ? 'crit' : b.pct >= 0.8 ? 'warn' : '';
    var note = b.pct >= 1 ? I.alert + 'Over budget by ' + moneyT(b.spent - b.c.budget) : b.pct >= 0.8 ? I.alert + 'Near the limit. Left: ' + moneyT(b.c.budget - b.spent) : 'Left: ' + moneyT(b.c.budget - b.spent);
    return '<div class="bud ' + cls + '"><div class="bud-h"><span class="cb" style="--c:' + b.c.color + ';width:32px;height:32px;font-size:16px;border-radius:10px"><span>' + esc(b.c.icon) + '</span></span><span class="nm">' + esc(b.c.name) + '</span>' +
      '<span class="vals">' + nf0.format(b.spent) + ' of ' + nf0.format(b.c.budget) + '</span></div>' +
      '<div class="bmeter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(b.pct * 100) + '" aria-label="' + esc(b.c.name) + '"><i style="width:' + Math.min(100, Math.round(b.pct * 100)) + '%"></i></div>' +
      '<div class="bud-s">' + note + '</div></div>';
  }

  /* ---------- الرسوم ---------- */
  function donut(st) {
    var arr = [];
    st.byCat.forEach(function (v, k) { arr.push({ id: k, v: v }); });
    arr.sort(function (a, b) { return b.v - a.v; });
    var top = arr.slice(0, 5), rest = arr.slice(5);
    var segs = top.map(function (x) { var c = catOf(x.id); return { id: x.id, v: x.v, name: c.name, icon: c.icon, color: c.color }; });
    if (rest.length) segs.push({ id: '__rest', v: rest.reduce(function (s, x) { return s + x.v; }, 0), name: 'Other categories', icon: '', color: isDark() ? '#4A5550' : '#B9C2BD', rest: rest.map(function (x) { return x.id; }) });
    var total = st.exp, r = 58, cx = 75, C = 2 * Math.PI * r, gap = segs.length > 1 ? 2.2 : 0, off = 0;
    var sel = S.ui.donutSel;
    var circles = segs.map(function (s) {
      var len = s.v / total * C, dash = Math.max(0.6, len - gap);
      var el = '<circle class="seg' + (sel === s.id ? ' on' : '') + '" r="' + r + '" cx="' + cx + '" cy="' + cx + '" fill="none" stroke="' + s.color + '" stroke-width="20" stroke-dasharray="' + dash.toFixed(2) + ' ' + (C - dash).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '"/>';
      off += len;
      return el;
    }).join('');
    var selSeg = segs.filter(function (s) { return s.id === sel; })[0];
    var center = selSeg ? '<span>' + esc(selSeg.name) + '</span><b>' + compact(selSeg.v) + '</b><span>' + Math.round(selSeg.v / total * 100) + '%</span>' : '<span>Spent</span><b>' + compact(total) + '</b><span>SAR</span>';
    var legend = segs.map(function (s) {
      return '<li><button data-act="donut-sel" data-id="' + s.id + '" class="' + (sel === s.id ? 'on' : '') + '" aria-pressed="' + (sel === s.id) + '"><i class="dot" style="background:' + s.color + '"></i>' +
        '<span class="nm">' + (s.icon ? esc(s.icon) + ' ' : '') + esc(s.name) + '</span><span class="la">' + money(s.v) + '</span><span class="pc">' + Math.round(s.v / total * 100) + '%</span></button></li>';
    }).join('');
    var aria = 'Spending breakdown: ' + segs.map(function (s) { return s.name + ' ' + Math.round(s.v / total * 100) + '%'; }).join(', ');
    var go = selSeg && selSeg.id !== '__rest' ? '<button class="btn ghost block" data-act="donut-go" data-id="' + selSeg.id + '" style="margin-top:6px">View transactions: ' + esc(selSeg.name) + '</button>' : '';
    return '<div class="donut-wrap"><div class="donut-box' + (sel ? ' has-sel' : '') + '"><svg viewBox="0 0 150 150" role="img" aria-label="' + esc(aria) + '"><g transform="rotate(-90 75 75)">' +
      circles + '</g></svg><div class="donut-c">' + center + '</div></div>' +
      '<ul class="legend">' + legend + '</ul></div>' + go;
  }
  function niceMax(v) {
    if (v <= 0) return 1000;
    var e = Math.pow(10, Math.floor(Math.log10(v))), n = v / e;
    var m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return m * e;
  }
  function barPath(x, y, w, h, r) {
    if (h <= 0.5) return '';
    r = Math.min(r, w / 2, h);
    return 'M' + x + ',' + (y + h) + 'L' + x + ',' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'L' + (x + w - r) + ',' + y + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'L' + (x + w) + ',' + (y + h) + 'Z';
  }
  function barsChart(p) {
    var months = [];
    for (var k = 5; k >= 0; k--) {
      var q = periodShift(p, -k), s = stats(q);
      months.push({ p: q, inc: s.inc, exp: s.exp });
    }
    var max = niceMax(Math.max.apply(null, months.map(function (m) { return Math.max(m.inc, m.exp); })));
    var W = 340, H = 176, top = 10, bottom = 24, yAxis = 38, plotL = yAxis, plotR = W - 4, plotH = H - top - bottom;
    var gw = (plotR - plotL) / 6, bw = Math.min(16, gw * 0.3);
    var sel = S.ui.barSel == null ? 5 : S.ui.barSel;
    var y = function (v) { return top + plotH - (v / max) * plotH; };
    var g = '';
    [0, 0.5, 1].forEach(function (f) {
      var yy = y(max * f);
      g += '<line class="' + (f === 0 ? 'bl' : 'gl') + '" x1="' + plotL + '" x2="' + plotR + '" y1="' + yy + '" y2="' + yy + '"/>';
      g += '<text class="yl" x="2" y="' + (yy + 4) + '" text-anchor="start">' + compact(max * f) + '</text>';
    });
    months.forEach(function (m, i) {
      var cxg = plotL + (i + 0.5) * gw; // oldest on the left
      if (i === sel) g += '<rect class="selbg" x="' + (cxg - gw / 2 + 2) + '" y="' + (top - 4) + '" width="' + (gw - 4) + '" height="' + (plotH + 4) + '" rx="8"/>';
    });
    months.forEach(function (m, i) {
      var cxg = plotL + (i + 0.5) * gw;
      var xi = cxg - 1 - bw, xe = cxg + 1;
      g += '<path class="inc" d="' + barPath(xi, y(m.inc), bw, top + plotH - y(m.inc), 4) + '"/>';
      g += '<path class="exp" d="' + barPath(xe, y(m.exp), bw, top + plotH - y(m.exp), 4) + '"/>';
      g += '<text class="xl' + (i === sel ? ' on' : '') + '" x="' + cxg + '" y="' + (H - 6) + '" text-anchor="middle">' + SH_MONTHS[m.p.m] + '</text>';
      g += '<rect class="hit" data-act="bar-sel" data-i="' + i + '" x="' + (cxg - gw / 2) + '" y="0" width="' + gw + '" height="' + H + '"><title>' + esc(m.p.label + ': income ' + moneyT(m.inc) + ', spent ' + moneyT(m.exp)) + '</title></rect>';
    });
    var sm = months[sel];
    return '<div class="key"><span><i style="background:var(--inc)"></i>Income</span><span><i style="background:var(--exp)"></i>Spent</span></div>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Income vs spending, last 6 months">' + g + '</svg>' +
      '<div class="bar-detail"><span class="bd-t">' + esc(sm.p.label) + '<span style="display:block;font-weight:400;font-size:12.5px;color:var(--ink-3)">' + periodRange(sm.p) + '</span></span>' +
      '<div><span>Income</span><b class="pos">' + nf0.format(sm.inc) + '</b></div><div><span>Spent</span><b>' + nf0.format(sm.exp) + '</b></div>' +
      '<div><span>Net</span><b' + (sm.inc - sm.exp < 0 ? ' style="color:var(--crit-ink)"' : '') + '>' + (sm.inc - sm.exp < 0 ? '−' : '') + nf0.format(Math.abs(sm.inc - sm.exp)) + '</b></div></div>';
  }
  function topMerchants(st) {
    var arr = [];
    st.byMer.forEach(function (v) { arr.push(v); });
    arr.sort(function (a, b) { return b.sum - a.sum; });
    arr = arr.slice(0, 5);
    if (!arr.length) return '<p class="empty">No purchases in this period.</p>';
    var max = arr[0].sum;
    return '<div class="tm">' + arr.map(function (m) {
      var w = Math.max(2, m.sum / max * 100);
      return '<button class="tm-row" data-act="merchant-go" data-q="' + esc(m.name) + '"><span class="tm-head"><span class="tm-name"><bdi>' + esc(m.name) + '</bdi></span><span class="tm-amt">' + money(m.sum) + '</span></span>' +
        '<svg class="tm-bar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="tr" x="0" y="0" width="100" height="6" rx="3"/><rect class="fl" x="' + (100 - w).toFixed(2) + '" y="0" width="' + w.toFixed(2) + '" height="6" rx="3"/></svg>' +
        '<span class="tm-meta">' + txCount(m.n) + '</span></button>';
    }).join('') + '</div>';
  }

  /* ---------- صف عملية ---------- */
  function txRow(t) {
    var c = catOf(t.cat);
    var name = t.merchant || c.name;
    var sign = t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '';
    var cls = t.type === 'income' ? 'pos' : t.type === 'transfer' ? 'dim' : '';
    var tags = '';
    if ((t.srcs || []).indexOf('WALLET') >= 0) tags += '<span class="tag">Wallet</span>';
    if (t.src === 'MANUAL') tags += '<span class="tag">Manual</span>';
    var rev = t.status === 'review';
    var first = rev ? '<span class="rv">' + esc((t.reasons && t.reasons.length ? Parser.REASON_TEXT[t.reasons[0]] : '') || 'Needs review') + '</span>' : '<span>' + esc(c.name) + '</span>';
    return '<li><button class="txr' + (rev ? ' review' : '') + '" data-act="tx-open" data-id="' + t.id + '">' +
      '<span class="cb" style="--c:' + c.color + '"><span>' + esc(c.icon) + '</span></span>' +
      '<span class="mid"><span class="t1"><bdi>' + esc(name) + '</bdi></span><span class="t2">' + first + '<i class="sep"></i><span>' + fmtTime(t.date) + '</span>' + tags + '</span></span>' +
      '<span class="amt">' + money(t.amount, { sign: sign, cls: cls }) + '</span></button></li>';
  }

  /* ---------- صفحة العمليات ---------- */
  function periodOptions() {
    var keys = {}, now = Date.now(), cur = periodOf(now);
    S.tx.forEach(function (t) { keys[periodOf(t.date).key] = 1; });
    delete keys[cur.key];
    var list = Object.keys(keys).sort().reverse();
    var f = S.ui.f.period;
    var o = '<option value="current"' + (f === 'current' ? ' selected' : '') + '>This month</option>';
    o += list.map(function (k) { return '<option value="' + k + '"' + (f === k ? ' selected' : '') + '>' + esc(periodFromKey(k).label) + '</option>'; }).join('');
    o += '<option value="all"' + (f === 'all' ? ' selected' : '') + '>All time</option>';
    return o;
  }
  function catOptions(selected, withAll, type) {
    var o = withAll ? '<option value="all">All categories</option>' : '';
    ['expense', 'income'].forEach(function (tp) {
      if (type && type !== tp) return;
      o += '<optgroup label="' + (tp === 'expense' ? 'Expenses' : 'Income') + '">' + sortedCats(tp).map(function (c) {
        return '<option value="' + c.id + '"' + (selected === c.id ? ' selected' : '') + '>' + esc(c.icon + ' ' + c.name) + '</option>';
      }).join('') + '</optgroup>';
    });
    if (withAll) o += '<option value="transfer"' + (selected === 'transfer' ? ' selected' : '') + '>🔄 Transfer between my accounts</option>';
    return o;
  }
  function viewTx() {
    var f = S.ui.f, rc = S.tx.filter(function (t) { return t.status === 'review'; }).length;
    var chips = [['all', 'All'], ['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer'], ['review', 'Review']].map(function (c) {
      return '<button class="chip' + (f.type === c[0] ? ' on' : '') + '" data-act="f-type" data-v="' + c[0] + '">' + c[1] + (c[0] === 'review' && rc ? '<span class="n">' + rc + '</span>' : '') + '</button>';
    }).join('');
    return '<div class="toolbar"><div class="search">' + I.search + '<input type="search" id="q" placeholder="Search merchant, amount or note" value="' + esc(f.q) + '" enterkeyhint="search" autocomplete="off" aria-label="Search"></div>' +
      '<div class="filters"><select id="f-period" aria-label="Month">' + periodOptions() + '</select><select id="f-cat" aria-label="Category">' + catOptions(f.cat, true) + '</select></div>' +
      '<div class="chips">' + chips + '</div></div><div id="txsum" class="sum-line"></div><div id="txlist"></div>';
  }
  function filteredTx() {
    var f = S.ui.f, q = Parser.fold(f.q.trim()), p = null;
    if (f.type !== 'review' && f.period !== 'all') p = f.period === 'current' ? periodOf(Date.now()) : periodFromKey(f.period);
    var qn = parseAmt(f.q);
    return S.tx.filter(function (t) {
      if (f.type === 'review') { if (t.status !== 'review') return false; }
      else if (f.type !== 'all' && t.type !== f.type) return false;
      if (p && (t.date < p.start || t.date >= p.end)) return false;
      if (f.cat !== 'all' && t.cat !== f.cat) return false;
      if (q) {
        var hay = Parser.fold([t.merchant, t.mraw || '', t.note, catOf(t.cat).name, t.raw, t.card, t.bank, nf2.format(t.amount)].join(' '));
        if (hay.indexOf(q) < 0 && !(qn > 0 && Math.abs(t.amount - qn) < 0.005)) return false;
      }
      return true;
    }).sort(function (a, b) { return b.date - a.date; });
  }
  function updateTxList() {
    var list = filteredTx(), box = $('#txlist'), sum = $('#txsum');
    if (!box) return;
    var exp = 0, inc = 0;
    list.forEach(function (t) { if (t.status !== 'ok') return; if (t.type === 'expense') exp += t.amount; else if (t.type === 'income') inc += t.amount; });
    sum.innerHTML = '<span>' + txCount(list.length) + '</span>' + (exp ? '<span>Spent <b>' + nf2.format(exp) + '</b></span>' : '') + (inc ? '<span>Income <b>' + nf2.format(inc) + '</b></span>' : '');
    if (!list.length) {
      box.innerHTML = '<div class="panel empty">' + (S.tx.length ? 'No transactions match your search or filter.' : 'No transactions yet. Sync your messages file or add a transaction.') + '</div>';
      return;
    }
    var shown = list.slice(0, S.ui.limit), groups = [], cur = null;
    shown.forEach(function (t) {
      var d = startOfDay(t.date);
      if (!cur || cur.d !== d) { cur = { d: d, items: [], exp: 0 }; groups.push(cur); }
      cur.items.push(t);
      if (t.type === 'expense' && t.status === 'ok') cur.exp += t.amount;
    });
    box.innerHTML = groups.map(function (g) {
      return '<div class="day-h"><span>' + fmtDay(g.d) + '</span>' + (g.exp ? '<span>' + money(g.exp, { sign: '−' }) + '</span>' : '') + '</div><div class="daygrp"><ul class="txl">' + g.items.map(txRow).join('') + '</ul></div>';
    }).join('') + (list.length > shown.length ? '<button class="more" data-act="more">Show more (' + (list.length - shown.length) + ')</button>' : '');
  }

  /* ---------- نموذج العملية ---------- */
  function openTxForm(t) {
    var isNew = !t;
    var d = t || { type: 'expense', amount: '', cat: 'other', merchant: '', date: Date.now(), card: '', note: '' };
    S.form = { id: t ? t.id : null, type: d.type, cat: d.cat || defaultCat(d.type) };
    var title = isNew ? 'Add transaction' : t.status === 'review' ? 'Review transaction' : 'Edit transaction';
    var why = '';
    if (t && t.status === 'review') {
      why = '<div class="why">' + I.info + '<span>' + (t.reasons || []).map(function (r) { return Parser.REASON_TEXT[r] || r; }).join(', ') +
        (t.origAmount ? '. Original amount ' + nf2.format(t.origAmount) + ' ' + esc(t.currency) + (t.currency === 'USD' ? ', converted at about 3.75' : '') : '') + '. Fix anything needed, then approve.</span></div>';
    }
    var cm = '';
    if (t && t.type === 'expense') {
      var pr = commitStatus(periodOf(t.date)).filter(function (r) { return r.tx && r.tx.id === t.id; })[0];
      if (pr) cm = '<p class="hint">' + I.check.replace('<svg', '<svg style="display:inline;width:15px;height:15px;vertical-align:-2px"') + ' Counted as a payment for “' + esc(pr.c.name) + '”.</p>';
    }
    var src = '';
    if (t && t.raw) src = '<details class="raw"><summary>Original message' + ((t.srcs || []).length > 1 ? ' (SMS + Wallet)' : '') + '</summary><pre dir="auto">' + esc(t.raw) + '</pre></details>';
    var fromMsg = !!(t && t.raw), origName = t ? (t.mraw || t.merchant || '') : '';
    var curAlias = t ? aliasRule(t) : null, hasAlias = !!curAlias;
    var aliasPat = curAlias ? curAlias.pat : Parser.merchantLabel(origName) || origName;
    S.form.origName = origName; S.form.aliasPat = aliasPat; S.form.hadAlias = hasAlias;
    var meta = '';
    if (t && (t.bank || t.balance != null)) meta = '<p class="hint">' + (t.bank ? 'Bank: ' + esc(t.bank) : '') + (t.balance != null ? (t.bank ? ', ' : '') + 'Balance after: ' + moneyT(t.balance) : '') + '</p>';
    var body = why +
      '<div class="seg" role="radiogroup" aria-label="Type" style="margin-top:6px">' + [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']].map(function (x) {
        return '<button type="button" role="radio" aria-checked="' + (d.type === x[0]) + '" class="' + (d.type === x[0] ? 'on' : '') + '" data-act="f-ttype" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<label class="amt-in"><input id="f-amt" inputmode="decimal" placeholder="0.00" value="' + (d.amount === '' ? '' : esc(String(d.amount))) + '" aria-label="Amount"><span>SAR</span></label>' +
      (fromMsg && origName ? '<div class="field"><span class="flabel">Store name</span><div class="alias-box">' +
        '<div class="al-row"><span class="al-k">If the merchant name is</span><span class="msgname" dir="auto">' + esc(origName) + '</span></div>' +
        '<div class="al-row"><label class="al-k" for="f-merch">Record it as</label><input class="inp" id="f-merch" dir="auto" value="' + esc(d.merchant === origName ? '' : d.merchant) + '" placeholder="Type the store name, e.g. Dunkin" autocomplete="off"></div>' +
        '<p class="hint" style="margin:8px 2px 0">Applies to all its past and future transactions, with the category you pick below.</p></div></div>'
      : '<div class="field"><label for="f-merch">Merchant</label><input class="inp" id="f-merch" dir="auto" value="' + esc(d.merchant) + '" placeholder="e.g. Starbucks" autocomplete="off"></div>') +
      '<div class="field"><span class="flabel">Category</span><div id="f-cats">' + catChips(d.type, S.form.cat) + '</div></div>' +
      '<div class="row2"><div class="field"><label for="f-date">Date & time</label><input class="inp" type="datetime-local" id="f-date" value="' + toLocalInput(d.date) + '"></div>' +
      '<div class="field"><label for="f-card">Last 4 digits</label><input class="inp" id="f-card" inputmode="numeric" maxlength="4" value="' + esc(d.card || '') + '" placeholder="Optional"></div></div>' +
      '<div class="field"><label for="f-note">Note</label><input class="inp" id="f-note" dir="auto" value="' + esc(d.note || '') + '" placeholder="Optional"></div>' +
      meta + cm + src +
      '<div class="btns">' + (t && t.status === 'review' ? '<button class="btn pri block" data-act="tx-save" data-approve="1">' + I.check + ' Approve</button>' : '<button class="btn pri block" data-act="tx-save">' + I.check + ' Save</button>') +
      (t ? '<button class="btn dng block" data-act="tx-del" data-id="' + t.id + '">' + I.trash + (t.status === 'review' ? ' Ignore & delete' : ' Delete transaction') + '</button>' : '') + '</div>';
    openSheet(title, body, { focus: isNew ? '#f-amt' : null });
  }
  function catChips(type, sel) {
    if (type === 'transfer') return '<p class="hint" style="margin:0">Transfers between your accounts don’t count as income or spending.</p>';
    return '<div class="catgrid">' + sortedCats(type).map(function (c) {
      return '<button type="button" class="catopt' + (c.id === sel ? ' on' : '') + '" data-act="f-pick" data-cat="' + c.id + '" aria-pressed="' + (c.id === sel) + '"><span class="e">' + esc(c.icon) + '</span>' + esc(c.name) + '</button>';
    }).join('') + '</div>';
  }
  function saveTxForm(approve) {
    var amt = parseAmt($('#f-amt').value);
    if (!(amt > 0)) { toast('Enter the amount', 'err'); $('#f-amt').focus(); return; }
    var date = fromLocalInput($('#f-date').value);
    if (isNaN(date)) { toast('Invalid date', 'err'); return; }
    var type = S.form.type;
    var cat = type === 'transfer' ? 'transfer' : (catType(S.form.cat) === type ? S.form.cat : defaultCat(type));
    var merchant = $('#f-merch').value.trim().slice(0, 60);
    var card = Parser.normDigits($('#f-card').value).replace(/\D/g, '').slice(-4);
    var note = $('#f-note').value.trim().slice(0, 200);
    var t = S.form.id ? S.txById.get(S.form.id) : null, isNew = !t;
    var catChanged = t && t.cat !== cat && type !== 'transfer';
    var isAliasForm = !!(t && t.raw && S.form.origName);
    var sameAsOrig = Parser.norm(merchant) === Parser.norm(S.form.origName || '');
    var wantAlias = !!(isAliasForm && merchant && !sameAsOrig && (!S.form.hadAlias || merchant !== t.merchant || catChanged));
    var dropAlias = !!(isAliasForm && S.form.hadAlias && (!merchant || sameAsOrig));
    if (isAliasForm && !merchant) merchant = S.form.origName;
    var aliasPat = S.form.aliasPat;
    if (t && t.raw && !t.mraw && merchant !== t.merchant) t.mraw = t.merchant;
    if (!t) {
      t = { id: uid('t'), src: 'MANUAL', srcs: ['MANUAL'], via: 'manual', raw: '', rh: [], status: 'ok', reasons: [], created: Date.now(), demo: false, catLocked: true, currency: 'SAR', origAmount: null, sub: null, balance: null, bank: '' };
      S.tx.push(t);
    }
    t.amount = round2(amt); t.type = type; t.cat = cat; t.merchant = merchant; t.date = date; t.card = card; t.note = note; t.updated = Date.now();
    if (catChanged) t.catLocked = true;
    if (approve) { t.status = 'ok'; t.reasons = []; }
    closeSheet();
    reindex();
    persist({ put: { tx: [t] } });
    render();
    if (dropAlias) {
      var ar = aliasRule(t);
      if (ar) {
        var oldName = ar.name, back = [];
        S.rules = S.rules.filter(function (x) { return x.id !== ar.id; }); persist({ del: { rules: [ar.id] } });
        reindex();
        S.tx.forEach(function (x) {
          if (x.mraw && x.merchant === oldName && !aliasRule(x)) { x.merchant = x.mraw; if (x.type !== 'transfer') { x.catLocked = false; x.cat = autoCat(x); } x.updated = Date.now(); back.push(x); }
        });
        if (back.length) persist({ put: { tx: back } });
        reindex(); render(); toast('Back to its original name'); return;
      }
    }
    if (wantAlias) {
      var n = saveAlias(aliasPat, merchant, type === 'transfer' ? '' : cat);
      render();
      toast('“' + merchant + '” set for all “' + aliasPat + '”' + (n > 1 ? ', updated ' + txCount(n) : ''));
      return;
    }
    toast(isNew ? 'Transaction added' : approve ? 'Transaction approved' : 'Changes saved');
    if (catChanged && merchant) setTimeout(function () { askLearn(t); }, 250);
  }
  function askLearn(t) {
    var c = catOf(t.cat), key = Parser.merchantLabel(t.merchant);
    var count = function (pat) {
      var re = Parser.compilePat(pat);
      if (!re) return 0;
      return S.tx.filter(function (x) { return x.type === c.type && (re.test(Parser.norm(x.merchant)) || (x.mraw && re.test(Parser.norm(x.mraw)))); }).length;
    };
    dialog({
      title: 'Apply to all transactions from this merchant?',
      html: '<p>You changed “<bdi>' + esc(t.merchant) + '</bdi>” to ' + esc(c.icon + ' ' + c.name) + '. I can apply it to past transactions and save it as a rule for new ones.</p>' +
        '<div class="field"><label for="lr-pat">If the merchant name contains</label><input class="inp" id="lr-pat" dir="auto" value="' + esc(key) + '"></div><p class="hint" id="lr-n" style="margin-inline:2px"></p>',
      buttons: [{ label: 'Yes, apply and save the rule', value: 'yes', cls: 'pri', validate: function (d) { return d.pat.trim().length >= 2; } }, { label: 'No, just this one', value: 'no' }],
      collect: function (w) { return { pat: $('#lr-pat', w).value }; },
      onOpen: function (w) {
        var inp = $('#lr-pat', w), out = $('#lr-n', w);
        var upd = function () { out.textContent = 'Matches ' + txCount(count(inp.value)) + ' right now.'; };
        inp.addEventListener('input', upd);
        upd();
      }
    }).then(function (r) {
      if (r.value !== 'yes') return;
      var pat = r.data.pat.trim();
      var rule = S.rules.filter(function (x) { return !x.sys && Parser.norm(x.pat) === Parser.norm(pat); })[0];
      if (rule) { rule.cat = t.cat; rule.on = true; }
      else { rule = { id: uid('u'), pat: pat, cat: t.cat, sys: false, on: true, created: Date.now() }; S.rules.push(rule); }
      var re = Parser.compilePat(pat), changed = [];
      S.tx.forEach(function (x) {
        if (x.type !== c.type || !re || !(re.test(Parser.norm(x.merchant)) || (x.mraw && re.test(Parser.norm(x.mraw)))) || x.cat === t.cat) return;
        x.cat = t.cat; x.catLocked = false; x.updated = Date.now(); changed.push(x);
      });
      reindex();
      persist({ put: { rules: [rule], tx: changed } });
      render();
      toast('Rule saved' + (changed.length ? ' and updated ' + txCount(changed.length) : ''));
    });
  }
  function deleteTx(id) {
    var t = S.txById.get(id);
    if (!t) return;
    var ask = t.status === 'review' ? Promise.resolve(true) : confirmDlg('Delete transaction?', 'This deletes “' + (t.merchant || catOf(t.cat).name) + '” for ' + moneyT(t.amount) + '. This can’t be undone.', 'Delete', true);
    ask.then(function (ok) {
      if (!ok) return;
      S.tx = S.tx.filter(function (x) { return x.id !== id; });
      reindex();
      persist({ del: { tx: [id] } });
      closeSheet();
      render();
      toast('Transaction deleted');
    });
  }

  /* ---------- المزامنة واللصق ---------- */
  function startSync() {
    var inp = $('#f-sync');
    inp.value = '';
    inp.click();
  }
  function readFile(file) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result || '')); };
      r.onerror = function () { rej(r.error); };
      r.readAsText(file, 'utf-8');
    });
  }
  function onSyncFile(file) {
    if (!file) return;
    readFile(file).then(function (text) {
      var entries = Parser.parseBlocks(text);
      if (!entries.length) {
        dialog({ title: 'No messages in the file', text: 'I couldn’t find any messages in the Shortcuts format (### then DATE, SOURCE and SENDER). Make sure you picked bank_sms.txt, or see the setup guide.' });
        return;
      }
      return importEntries(entries, { via: 'file' }).then(function (res) {
        S.set.lastSync = Date.now();
        saveSettings();
        render();
        showImportResult(res, file.name);
      });
    }).catch(function (e) { toast('Couldn’t read the file: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function showImportResult(res, fname) {
    var fresh = res.added + res.review;
    var h = '<p class="hint" style="margin:0 2px 12px">The file <bdi>' + esc(fname || '') + '</bdi> has ' + msgCount(res.total) + '.</p>';
    h += '<div class="result-n"><div><b>' + res.added + '</b><span>New transactions</span></div><div><b>' + res.review + '</b><span>Need review</span></div>' +
      '<div><b>' + res.merged + '</b><span>Merged (SMS + Wallet)</span></div><div><b>' + (res.ignored + res.dup) + '</b><span>Ignored (codes, promos, duplicates)</span></div></div>';
    if (res.old) h += '<p class="hint">Skipped ' + msgCount(res.old) + ' already imported.</p>';
    if (res.newTx.length) {
      h += '<div class="sec-h" style="margin-top:18px"><h2>New</h2></div><div class="panel flush"><ul class="txl">' +
        res.newTx.slice().sort(function (a, b) { return b.date - a.date; }).slice(0, 25).map(txRow).join('') + '</ul></div>';
      if (res.newTx.length > 25) h += '<p class="hint">And ' + (res.newTx.length - 25) + ' more on the Transactions page.</p>';
    } else if (!fresh) h += '<p class="empty">Nothing new. All messages were already imported.</p>';
    h += '<div class="btns">' + (res.review ? '<button class="btn pri block" data-act="go-review">Review ' + txCount(res.review) + '</button>' : '') + '<button class="btn block" data-act="sheet-close">Done</button></div>';
    openSheet('Sync result', h);
  }
  function openPaste() {
    openSheet('Paste messages', '<p class="hint" style="margin:0 2px 10px">Paste one or more messages, with a blank line between each one.</p>' +
      '<textarea id="paste-t" dir="auto" placeholder="Paste bank messages here"></textarea>' +
      '<div class="btns two"><button class="btn" data-act="paste-clip">' + I.clip + ' From clipboard</button><button class="btn pri" data-act="paste-parse">Analyze</button></div><div id="paste-out"></div>');
  }
  var pasteState = null;
  function parsePaste() {
    var text = $('#paste-t').value;
    if (!text.trim()) { toast('Paste a message first', 'err'); return; }
    var entries = Parser.splitPasted(text);
    importEntries(entries, { via: 'paste', dry: true }).then(function (res) {
      pasteState = { entries: entries, res: res };
      var items = res.items.slice().sort(function (a, b) { return a.i - b.i; });
      var lbl = { 'new': ['ok', 'New'], review: ['rev', 'Review'], merge: ['ok', 'Merges with Wallet'], dup: ['ign', 'Duplicate'], ignored: ['ign', 'Skipped'], old: ['ign', 'Imported'] };
      var h = '<div class="sec-h" style="margin-top:18px"><h2>Result</h2></div><div class="panel flush">' + items.map(function (it) {
        var L = lbl[it.st] || ['ign', it.st];
        var can = it.st === 'new' || it.st === 'review' || it.st === 'merge' || it.st === 'dup';
        var checked = it.st === 'new' || it.st === 'review' || it.st === 'merge';
        var t = it.t, p = it.p;
        var head = t ? '<bdi>' + esc(t.merchant || catOf(t.cat).name) + '</bdi>' + money(t.amount) : '<span>' + esc(Parser.IGNORE_TEXT[p && p.why] || 'Message') + '</span>';
        var sub = t ? esc([t.type === 'income' ? 'Income' : t.type === 'transfer' ? 'Transfer' : 'Expense', catOf(t.cat).icon + ' ' + catOf(t.cat).name, fmtDay(t.date) + ' ' + fmtTime(t.date)].join(', ')) : '';
        if (t && t.status === 'review') sub += ', ' + esc(t.reasons.map(function (r) { return Parser.REASON_TEXT[r]; }).join(', '));
        if (it.st === 'dup') sub += ', tick it to add it anyway';
        return '<label class="pv"><input type="checkbox" data-i="' + it.i + '"' + (checked ? ' checked' : '') + (can ? '' : ' disabled') + '><span class="mid"><span class="t1">' + head + '</span>' +
          '<span class="t2"><span class="status-pill ' + L[0] + '">' + L[1] + '</span> ' + sub + '</span><span class="src" dir="auto">' + esc(it.e.body) + '</span></span></label>';
      }).join('') + '</div><div class="btns"><button class="btn pri block" data-act="paste-commit">Add selected</button></div>';
      $('#paste-out').innerHTML = h;
    });
  }
  function commitPaste() {
    if (!pasteState) return;
    var sel = $$('#paste-out input[type=checkbox]').filter(function (c) { return c.checked && !c.disabled; }).map(function (c) { return +c.getAttribute('data-i'); });
    if (!sel.length) { toast('Nothing selected', 'err'); return; }
    var force = {}, byI = {};
    pasteState.res.items.forEach(function (it) { byI[it.i] = it; });
    var entries = sel.map(function (i, k) { if (byI[i].st === 'dup') force[k] = true; return pasteState.entries[i]; });
    importEntries(entries, { via: 'paste', force: force }).then(function (res) {
      pasteState = null;
      closeSheet();
      render();
      toast('Added ' + txCount(res.added + res.review) + (res.merged ? ', merged ' + res.merged : ''));
    });
  }

  /* ---------- الالتزامات ---------- */
  /* ---------- الالتزامات: تقويم الشهر ---------- */
  var WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function calMonth(off) { var n = new Date(); return new Date(n.getFullYear(), n.getMonth() + off, 1); }
  // كل التزام في شهر تقويمي: موعده وحالته (مدفوع ولا لا) من الشهر المالي اللي يقع فيه موعده
  function monthBills(off) {
    var first = calMonth(off), y = first.getFullYear(), m = first.getMonth(), dim = new Date(y, m + 1, 0).getDate();
    var cache = {}, today = startOfDay(Date.now());
    return S.commits.filter(function (c) { return c.on !== false; }).map(function (c) {
      var due = new Date(y, m, Math.min(+c.day || 1, dim)).getTime();
      var p = periodOf(due);
      if (!cache[p.key]) cache[p.key] = commitStatus(p);
      var r = cache[p.key].filter(function (x) { return x.c.id === c.id; })[0] || { paid: false };
      return { c: c, due: due, paid: !!r.paid, tx: r.tx || null, manual: !!r.manual, pkey: p.key, daysLeft: Math.round((due - today) / DAY) };
    }).sort(function (a, b) { return a.due - b.due || b.c.amount - a.c.amount; });
  }
  function billInitial(name) { var m = String(name || '?').trim().match(/[A-Za-z0-9\u0600-\u06FF]/); return m ? m[0].toUpperCase() : '•'; }
  function billIcon(c, size) {
    var sz = size ? '--s:' + size + 'px' : '';
    if (c.img) return '<span class="bi"' + (sz ? ' style="' + sz + '"' : '') + '><img src="' + esc(c.img) + '" alt=""></span>';
    return '<span class="bi gen" style="--c:' + catOf(c.cat).color + (sz ? ';' + sz : '') + '"><b>' + esc(billInitial(c.name)) + '</b></span>';
  }
  function dueLabel(r) {
    var d = new Date(r.due), when = SH_MONTHS[d.getMonth()] + ' ' + d.getDate();
    if (r.daysLeft === 0) return 'Today, ' + when;
    if (r.daysLeft === 1) return 'Tomorrow, ' + when;
    return LONG_DAYS[d.getDay()] + ', ' + when;
  }
  function calHTML(off, bills) {
    var first = calMonth(off), y = first.getFullYear(), m = first.getMonth(), dim = new Date(y, m + 1, 0).getDate();
    var lead = (first.getDay() + 6) % 7, rows = Math.ceil((lead + dim) / 7), prevDim = new Date(y, m, 0).getDate();
    var now = new Date(), isThis = now.getFullYear() === y && now.getMonth() === m;
    var byDay = {};
    bills.forEach(function (r) { var d = new Date(r.due).getDate(); (byDay[d] = byDay[d] || []).push(r); });
    var cells = '';
    for (var i = 0; i < rows * 7; i++) {
      var dn = i - lead + 1;
      if (dn < 1 || dn > dim) { cells += '<span class="cd out">' + (dn < 1 ? prevDim + dn : dn - dim) + '</span>'; continue; }
      var list = byDay[dn], today = isThis && dn === now.getDate();
      if (list) {
        var r = list[0], more = list.length > 1 ? '<span class="cd-more">' + billIcon(list[1].c) + '</span>' : '';
        cells += '<button class="cd has' + (today ? ' today' : '') + (r.paid ? ' paid' : '') + '" data-act="cm-open" data-id="' + r.c.id + '" aria-label="' + esc(r.c.name + ', ' + SH_MONTHS[m] + ' ' + dn + (r.paid ? ', paid' : '')) + '">' +
          more + billIcon(r.c) + '<span class="cd-n">' + (r.paid ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.4l2.3 2.2 4.7-5"/></svg>' : '') + dn + '</span></button>';
      } else cells += '<span class="cd' + (today ? ' today' : '') + '">' + dn + '</span>';
    }
    var rings = '';
    for (var k = 0; k < 13; k++) rings += '<i></i>';
    return '<div class="cal-wrap"><div class="rings" aria-hidden="true">' + rings + '</div><section class="cal" aria-label="' + AR_MONTHS[m] + ' ' + y + '">' +
      '<div class="cal-h"><h3>' + AR_MONTHS[m] + ' <span>' + y + '</span></h3>' +
      '<button class="cal-nav" data-act="cal-m" data-v="-1" aria-label="Previous month">' + I.chevL + '</button><button class="cal-nav" data-act="cal-m" data-v="1" aria-label="Next month">' + I.chevR + '</button></div>' +
      '<div class="cal-g" id="cal-g"><div class="cal-wd">' + WD.map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div><div class="cal-d">' + cells + '</div></div></section></div>';
  }
  function billRow(r, showPaid) {
    var c = r.c, late = !r.paid && r.daysLeft < 0;
    var sub = late ? 'Overdue by ' + daysAr(-r.daysLeft) : dueLabel(r);
    if (showPaid && r.paid) sub = r.tx ? 'Paid ' + fmtDateShort(r.tx.date) : 'Marked paid';
    return '<button class="bill" data-act="cm-open" data-id="' + c.id + '">' + billIcon(c, 40) +
      '<span class="mid"><span class="t1"><bdi>' + esc(c.name) + '</bdi></span><span class="t2' + (late ? ' late' : '') + '">' + sub + '</span></span>' +
      '<span class="end">' + money(c.amount) + (r.paid && showPaid ? '<span class="paid-ck">' + I.check + '</span>' : '') + '</span></button>';
  }
  function sortBills(list) {
    var k = S.ui.cmSort;
    return list.slice().sort(function (a, b) {
      if (k === 'amount') return b.c.amount - a.c.amount;
      if (k === 'name') return String(a.c.name).localeCompare(String(b.c.name));
      return a.due - b.due;
    });
  }
  function billsTotal(off, bills) {
    if (off === 0) {
      var left = 0;
      bills.forEach(function (r) { if (!r.paid) left += r.c.amount; });
      return { v: round2(left), label: left > 0 ? 'Remaining this month' : 'All paid this month' };
    }
    var t = 0;
    bills.forEach(function (r) { t += r.c.amount; });
    var m = calMonth(off);
    return { v: round2(t), label: (off < 0 ? 'Total in ' : 'Due in ') + AR_MONTHS[m.getMonth()] + (m.getFullYear() !== new Date().getFullYear() ? ' ' + m.getFullYear() : '') };
  }
  function bigAmount(v) {
    var s = nf2.format(v).split('.');
    return '<bdi dir="ltr">' + s[0] + '<small>.' + s[1] + '</small></bdi><span class="cur">SAR</span>';
  }
  function billsBody(off) {
    var bills = monthBills(off), tot = billsTotal(off, bills);
    var h = '<div class="bt-total"><div class="bt-v" id="bt-v" data-v="' + tot.v + '">' + bigAmount(tot.v) + '</div><div class="bt-l">' + tot.label + '</div></div>';
    h += calHTML(off, bills);
    var head = '<div class="sec-h bills-h"><h2>' + (off === 0 ? 'Upcoming' : off < 0 ? 'This month' : 'Upcoming') + '</h2>' +
      '<label class="sortpill"><span>' + ({ date: 'By date', amount: 'By amount', name: 'By name' })[S.ui.cmSort] + '</span>' + I.chevD +
      '<select id="cm-sort" aria-label="Sort">' + [['date', 'By date'], ['amount', 'By amount'], ['name', 'By name']].map(function (o) { return '<option value="' + o[0] + '"' + (S.ui.cmSort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>';
    var up = off === 0 ? bills.filter(function (r) { return !r.paid; }) : bills;
    var paid = off === 0 ? bills.filter(function (r) { return r.paid; }) : [];
    if (up.length) h += head + '<section class="panel flush bills">' + sortBills(up).map(function (r) { return billRow(r, off !== 0); }).join('') + '</section>';
    else if (bills.length) h += head + '<p class="empty bills-empty">Nothing left to pay this month.</p>';
    if (paid.length) h += secH('Paid') + '<section class="panel flush bills">' + sortBills(paid).map(function (r) { return billRow(r, true); }).join('') + '</section>';
    return h;
  }
  function viewCommits() {
    if (!S.commits.length) {
      return '<section class="panel welcome"><h2>Your monthly bills</h2><p>Add rent, installments, bills and subscriptions. I match them to your transactions automatically by name or amount (±5%), and remind you a week before they’re due.</p>' +
        '<div class="btns"><button class="btn pri block" data-act="cm-new">' + I.plus + ' Add bill</button></div></section>';
    }
    var h = '<div id="bills-body">' + billsBody(S.ui.calM) + '</div>';
    var off = S.commits.filter(function (c) { return c.on === false; });
    if (off.length) h += secH('Paused') + '<section class="panel flush bills">' + off.map(function (c) {
      return '<button class="bill" data-act="cm-open" data-id="' + c.id + '">' + billIcon(c, 40) + '<span class="mid"><span class="t1"><bdi>' + esc(c.name) + '</bdi></span><span class="t2">Paused</span></span><span class="end">' + money(c.amount) + '</span></button>';
    }).join('') + '</section>';
    h += '<p class="hint">I match each bill against your spending by name or the keywords you set, or by amount (±5%) when it’s in the same category or near its due date.</p>';
    return h;
  }
  // تغيير الشهر: التقويم ينزلق والمبلغ يعد للرقم الجديد
  function calGo(step) {
    var body = $('#bills-body');
    if (!body) return;
    var oldV = +(($('#bt-v') || {}).getAttribute ? $('#bt-v').getAttribute('data-v') : 0) || 0;
    S.ui.calM += step;
    body.innerHTML = billsBody(S.ui.calM);
    var g = $('#cal-g'), v = $('#bt-v'), newV = +v.getAttribute('data-v');
    if (reduceMotion()) return;
    if (g && g.animate) g.animate([{ transform: 'translateX(' + (step > 0 ? 34 : -34) + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.32,.72,0,1)' });
    $$('#bills-body .bills .bill').forEach(function (el, i) { el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 30 * Math.min(i, 8), easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards' }); });
    var t0 = performance.now();
    (function step2(now) {
      var k = Math.min(1, (now - t0) / 420), e = 1 - Math.pow(1 - k, 3);
      if (!v.isConnected) return;
      v.innerHTML = bigAmount(oldV + (newV - oldV) * e);
      if (k < 1) requestAnimationFrame(step2);
    })(t0);
  }
  // سحب التقويم يمين ويسار يغيّر الشهر
  (function () {
    var x0 = 0, y0 = 0, on = false;
    document.addEventListener('touchstart', function (e) { var c = e.target.closest && e.target.closest('.cal'); on = !!c; if (on) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (!on) return;
      on = false;
      var t = e.changedTouches[0], dx = t.clientX - x0;
      if (Math.abs(dx) > 50 && Math.abs(t.clientY - y0) < 40) { haptic(); calGo(dx < 0 ? 1 : -1); }
    }, { passive: true });
  })();
  // صورة أيقونة الالتزام: مربع 120 بكسل من وسط الصورة
  function loadIcon(file) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var n = 120, cv = document.createElement('canvas'), side = Math.min(img.naturalWidth, img.naturalHeight);
      cv.width = n; cv.height = n;
      var ctx = cv.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, n, n);
      URL.revokeObjectURL(url);
      if (!S.form) return;
      S.form.img = cv.toDataURL('image/jpeg', 0.9);
      cmIconPreview();
    };
    img.onerror = function () { URL.revokeObjectURL(url); toast('Couldn’t open that picture', 'err'); };
    img.src = url;
  }
  function cmIconPreview() {
    var box = $('#c-icon');
    if (!box || !S.form) return;
    var nm = ($('#c-name') || {}).value || '?', cat = ($('#c-cat') || {}).value || 'bills';
    box.innerHTML = billIcon({ img: S.form.img, name: nm, cat: cat }, 64);
    var del = $('[data-act="cm-img-del"]'), ch = $('[data-act="cm-img"]');
    if (del) del.hidden = !S.form.img;
    if (ch) ch.innerHTML = I.image + ' ' + (S.form.img ? 'Change icon' : 'Choose icon');
  }
  function openCmForm(c) {
    var isNew = !c;
    c = c || { name: '', amount: '', day: 1, cat: 'bills', keys: '', on: true };
    var dayOpts = '';
    for (var i = 1; i <= 31; i++) dayOpts += '<option value="' + i + '"' + (+c.day === i ? ' selected' : '') + '>' + i + '</option>';
    var status = '';
    S.form = { img: c.img || '' };
    if (!isNew && c.on !== false) {
      var off = S.ui.view === 'commits' ? S.ui.calM : 0;
      var r = monthBills(off).filter(function (x) { return x.c.id === c.id; })[0];
      if (r) {
        var man = (c.manual || {})[r.pkey], mn = AR_MONTHS[new Date(r.due).getMonth()];
        status = '<div class="panel" style="margin-top:14px"><b style="font-size:15px">' + mn + ': ' + (r.paid ? 'Paid ✓' : 'Not paid') + '</b><p class="hint" style="margin:4px 0 10px">' +
          (r.tx ? 'Matched with “' + esc(r.tx.merchant || '') + '” for ' + moneyT(r.tx.amount) + ' on ' + fmtDateShort(r.tx.date) + '.' : r.manual ? 'Marked manually.' : 'Due ' + fmtDate(r.due) + '.') + '</p>' +
          '<div class="btns two" style="margin-top:0">' + (r.paid ? '<button class="btn" data-act="cm-mark" data-v="unpaid" data-k="' + r.pkey + '" data-id="' + c.id + '">Mark unpaid</button>' : '<button class="btn" data-act="cm-mark" data-v="paid" data-k="' + r.pkey + '" data-id="' + c.id + '">Mark paid</button>') +
          (man ? '<button class="btn ghost" data-act="cm-mark" data-v="auto" data-k="' + r.pkey + '" data-id="' + c.id + '">Back to automatic</button>' : '') + '</div></div>';
      }
    }
    var body = '<div class="ic-pick"><span id="c-icon">' + billIcon({ img: c.img, name: c.name || '?', cat: c.cat }, 64) + '</span><div class="ic-btns">' +
      '<button class="btn" data-act="cm-img" type="button">' + I.image + ' ' + (c.img ? 'Change icon' : 'Choose icon') + '</button>' +
      '<button class="btn ghost" data-act="cm-img-del" type="button"' + (c.img ? '' : ' hidden') + '>Remove</button></div></div>' +
      '<p class="hint" style="margin:8px 2px 0">Pick the app’s icon from your photos, like a screenshot of it. It shows on the calendar.</p>' +
      '<div class="field" style="margin-top:14px"><label for="c-name">Name</label><input class="inp" id="c-name" dir="auto" value="' + esc(c.name) + '" placeholder="e.g. Rent, Car loan, Phone bill"></div>' +
      '<div class="row2"><div class="field"><label for="c-amt">Amount</label><input class="inp" id="c-amt" inputmode="decimal" value="' + esc(String(c.amount)) + '" placeholder="0.00"></div>' +
      '<div class="field"><label for="c-day">Due day</label><select id="c-day">' + dayOpts + '</select></div></div>' +
      '<div class="field"><label for="c-cat">Category</label><select id="c-cat">' + catOptions(c.cat, false, 'expense') + '</select></div>' +
      '<div class="field"><label for="c-keys">Match keywords (optional)</label><input class="inp" id="c-keys" dir="auto" value="' + esc(c.keys || '') + '" placeholder="e.g. STC, Abdul Latif Jameel"><p class="hint" style="margin:6px 2px 0">If the merchant name contains any of these words, the bill counts as paid. Separate with commas.</p></div>' +
      '<label class="toggle field"><span>Active</span><input type="checkbox" id="c-on"' + (c.on !== false ? ' checked' : '') + '></label>' + status +
      '<div class="btns"><button class="btn pri block" data-act="cm-save" data-id="' + (c.id || '') + '">' + I.check + ' Save</button>' + (isNew ? '' : '<button class="btn dng block" data-act="cm-del" data-id="' + c.id + '">' + I.trash + ' Delete bill') + '</div>';
    openSheet(isNew ? 'New bill' : 'Edit bill', body, { focus: isNew ? '#c-name' : null });
  }
  function saveCm(id) {
    var name = $('#c-name').value.trim(), amt = parseAmt($('#c-amt').value);
    if (!name) { toast('Enter the bill name', 'err'); return; }
    if (!(amt > 0)) { toast('Enter the amount', 'err'); return; }
    var c = id ? S.commits.filter(function (x) { return x.id === id; })[0] : null;
    if (!c) { c = { id: uid('c'), manual: {}, created: Date.now(), demo: false }; S.commits.push(c); }
    c.img = (S.form && S.form.img) || '';
    c.name = name.slice(0, 50); c.amount = round2(amt); c.day = +$('#c-day').value; c.cat = $('#c-cat').value; c.keys = $('#c-keys').value.trim().slice(0, 200); c.on = $('#c-on').checked;
    persist({ put: { commits: [c] } });
    closeSheet(); render(); toast('Bill saved');
  }
  function markCm(id, v, key) {
    var c = S.commits.filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    key = key || periodOf(Date.now()).key;
    c.manual = c.manual || {};
    if (v === 'auto') delete c.manual[key]; else c.manual[key] = v;
    persist({ put: { commits: [c] } });
    closeSheet(); render(); toast(v === 'paid' ? 'Marked paid' : v === 'unpaid' ? 'Marked unpaid' : 'Back to automatic matching');
  }
  function delCm(id) {
    confirmDlg('Delete bill?', 'Only the bill is deleted. Your transactions stay as they are.', 'Delete', true).then(function (ok) {
      if (!ok) return;
      S.commits = S.commits.filter(function (x) { return x.id !== id; });
      persist({ del: { commits: [id] } });
      closeSheet(); render(); toast('Bill deleted');
    });
  }

  /* ---------- الإعدادات ---------- */
  function item(icon, title, sub, act, extra, cls) {
    var tag = act && act.charAt(0) === '#' ? 'a' : 'button';
    var attr = tag === 'a' ? ' href="' + act + '" style="text-decoration:none;color:inherit"' : (act ? ' data-act="' + act + '"' : '');
    return '<' + tag + ' class="item ' + (cls || '') + '"' + attr + '><span class="ii">' + icon + '</span><span class="it"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span>' + (extra || (act ? I.chevR.replace('<svg', '<svg class="chev"') : '')) + '</' + tag + '>';
  }
  function viewSettings() {
    var last = S.set.lastSync ? fmtDay(S.set.lastSync) + ' ' + fmtTime(S.set.lastSync) : 'Never synced';
    var lb = S.set.lastBackup ? fmtDay(S.set.lastBackup) : 'No backup yet';
    var h = '';
    h += '<div class="gh">Messages</div><div class="group">' +
      item(I.sync, 'Sync messages file', 'Last sync: ' + last, 'sync') +
      item(I.clip, 'Paste messages', 'One or more messages', 'paste') +
      item(I.edit, 'Add a transaction manually', '', 'tx-new') +
      item(I.book, 'Setup guide', 'Shortcuts, GitHub Pages and Home Screen', '#guide') + '</div>';

    h += '<div class="gh">Test a message</div><div class="group"><div class="pad"><textarea id="tester" dir="auto" placeholder="Paste a bank message to see what I extract" style="min-height:96px"></textarea>' +
      '<div class="btns" style="margin-top:10px"><button class="btn pri block" data-act="test-msg">' + I.beaker + ' Analyze message</button></div><div id="tester-out" class="tester-out"></div></div></div>';

    h += '<div class="gh">Pay month</div><div class="group"><div class="pad"><label class="flabel" for="s-day">Payday</label><select id="s-day">';
    for (var i = 1; i <= 31; i++) h += '<option value="' + i + '"' + (S.set.salaryDay === i ? ' selected' : '') + '>' + i + '</option>';
    h += '</select><p class="hint" style="margin:6px 2px 0">Your pay month starts on this day. If a month is shorter, it starts on its last day.</p></div>' +
      '<div class="pad"><label class="flabel" for="s-inc">Expected monthly income</label><input class="inp" id="s-inc" inputmode="decimal" dir="ltr" value="' + (S.set.expIncome > 0 ? S.set.expIncome : '') + '" placeholder="e.g. 12000">' +
      '<p class="hint" style="margin:6px 2px 0">Used for forecasts and percentages before your salary arrives. After it arrives, the actual salary is used. Leave empty if you don’t need it.</p></div>' +
      '<div class="pad"><label class="toggle"><span><b style="font-weight:600">Start the month early if salary comes early</b><span class="hint" style="display:block;margin:2px 0 0">For example, if salary arrives on Thursday before a holiday.</span></span><input type="checkbox" id="s-early"' + (S.set.earlySalary ? ' checked' : '') + '></label></div></div>';

    h += '<div class="gh">Appearance</div><div class="group"><div class="pad"><div class="seg" role="radiogroup" aria-label="Appearance">' + [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Black']].map(function (x) {
      return '<button role="radio" aria-checked="' + (S.set.theme === x[0]) + '" class="' + (S.set.theme === x[0] ? 'on' : '') + '" data-act="theme-set" data-v="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div></div></div>';

    h += '<div class="gh">Categorization</div><div class="group">' +
      item(I.grid, 'Categories & budgets', S.cats.length + ' categories', '#cats') +
      item(I.tag, 'Categorization rules', S.rules.filter(function (r) { return !r.sys; }).length + ' custom, ' + S.rules.filter(function (r) { return r.sys; }).length + ' built-in', '#rules') +
      '<div class="pad"><label class="flabel" for="s-names">My names in transfers</label><input class="inp" id="s-names" dir="auto" value="' + esc(S.set.myNames || '') + '" placeholder="e.g. ALI ALZUHAIR, علي الزهير">' +
      '<p class="hint" style="margin:6px 2px 0">Any transfer in or out under your name counts as a transfer between your accounts, not as income or spending. Separate with commas.</p></div></div>';

    h += '<div class="gh">Data</div><div class="group">' +
      item(I.shield, 'Back up (JSON)', 'Last backup: ' + lb, 'export-json') +
      item(I.up, 'Restore backup', 'From a JSON file', 'import-json') +
      item(I.table, 'Export CSV for Excel', txCount(S.tx.length), 'export-csv') +
      (S.set.demo ? item(I.spark, 'Clear demo data', 'Removes demo data only and keeps yours', 'demo-clear') : item(I.spark, 'Load demo data', 'Realistic bank messages for 6 months', 'demo-load')) +
      item(I.trash, 'Erase all data', 'Transactions, bills and custom rules', 'wipe', '', 'dng') + '</div>';

    h += '<div class="gh">Privacy</div><div class="group"><div class="pad" style="font-size:14px;line-height:1.75;color:var(--ink-2)">' +
      'All your data is stored only on this device, inside the browser. The app doesn’t send or receive any data, and a security lock blocks it from contacting any server. ' +
      'Don’t delete the app icon from your Home Screen, because that erases its data. Back up from time to time.' +
      '<p class="hint" style="margin:10px 0 0">Persistent storage: ' + (S.persisted === true ? 'On' : S.persisted === false ? 'Off (add the app to your Home Screen)' : 'Unknown') + '. Version ' + VERSION + '</p></div></div>';
    return h;
  }
  function testMessage() {
    var v = $('#tester').value, out = $('#tester-out');
    if (!v.trim()) { toast('Paste a message first', 'err'); return; }
    var entries = /^[ \t]*#{3,}[ \t]*$/m.test(v) ? Parser.parseBlocks(v) : [{ dateStr: '', src: 'SMS', sender: '', body: v }];
    var e = entries[0];
    var ref = e.dateStr ? Parser.parseDate(e.dateStr) : Date.now();
    var p = Parser.parse(e.body, { src: e.src, sender: e.sender, ref: ref || Date.now(), myNames: myNames() });
    if (p.kind === 'ignore') {
      out.innerHTML = '<div class="kv"><div class="k">Status</div><div class="v"><span class="status-pill ign">Ignored</span></div><div class="k">Reason</div><div class="v">' + esc(Parser.IGNORE_TEXT[p.why] || p.why) + '</div></div>';
      return;
    }
    var t = txFromParse(p, e, (e.dateStr && ref) || p.date || Date.now(), 'test', false);
    var c = catOf(t.cat);
    var rows = [
      ['Status', p.reasons.length ? '<span class="status-pill rev">Needs review</span>' : '<span class="status-pill ok">Clear</span>'],
      ['Type', esc(t.type === 'income' ? 'Income' : t.type === 'transfer' ? 'Transfer between my accounts (not counted)' : p.type ? 'Expense' : 'Unknown') + (p.kw ? ' <span class="hint">(keyword: ' + esc(p.kw) + ')</span>' : '')],
      ['Amount', p.amount != null ? money(p.amount) + (p.origAmount ? ' <span class="hint">(' + nf2.format(p.origAmount) + ' ' + esc(p.currency) + ')</span>' : '') : '—'],
      ['Merchant', p.merchant ? '<bdi>' + esc(p.merchant) + '</bdi>' : '—'],
      ['Category', esc(c.icon + ' ' + c.name)],
      ['Card', p.card ? '<bdi dir="ltr">•••• ' + esc(p.card) + '</bdi>' : '—'],
      ['Bank', p.bank ? esc(p.bank) : '—'],
      ['Date', p.date ? esc(fmtDate(p.date) + ' ' + (p.dateHasTime ? fmtTime(p.date) : '')) : 'No date in the text (using the time it was added)'],
      ['Balance', p.balance != null ? money(p.balance) : '—']
    ];
    if (p.reasons.length) rows.push(['Why review', esc(p.reasons.map(function (r) { return Parser.REASON_TEXT[r]; }).join(', '))]);
    out.innerHTML = '<div class="kv">' + rows.map(function (r) { return '<div class="k">' + r[0] + '</div><div class="v">' + r[1] + '</div>'; }).join('') + '</div>';
  }

  /* ---------- التصنيفات ---------- */
  function viewCats() {
    var h = '';
    [['expense', 'Expenses'], ['income', 'Income']].forEach(function (g) {
      h += '<div class="gh">' + g[1] + '</div><div class="group">' + sortedCats(g[0]).map(function (c) {
        var sub = g[0] === 'expense' ? (c.budget > 0 ? 'Budget: ' + moneyT(c.budget) : 'No budget') : '';
        return '<button class="item" data-act="cat-open" data-id="' + c.id + '"><span class="cb" style="--c:' + c.color + ';width:36px;height:36px;font-size:18px;border-radius:11px"><span>' + esc(c.icon) + '</span></span><span class="it"><b>' + esc(c.name) + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span>' + I.chevR.replace('<svg', '<svg class="chev"') + '</button>';
      }).join('') + '</div>';
    });
    h += '<div class="btns"><button class="btn block" data-act="cat-new">' + I.plus + ' New category</button></div>';
    h += '<p class="hint">Budgets are monthly, per pay month. I alert you at 80% and it turns red at 100%.</p>';
    return h;
  }
  function openCatForm(c) {
    var isNew = !c;
    c = c || { name: '', icon: '🏷️', color: PALETTE[0], budget: 0, type: 'expense' };
    var sw = PALETTE.map(function (col) { return '<button type="button" class="sw' + (col.toLowerCase() === String(c.color).toLowerCase() ? ' on' : '') + '" style="background:' + col + '" data-act="cat-color" data-v="' + col + '" aria-label="Color"></button>'; }).join('');
    S.form = { catId: c.id || null, color: c.color, ctype: c.type };
    var body = (isNew ? '<div class="seg" style="margin-top:4px">' + [['expense', 'Expense'], ['income', 'Income']].map(function (x) { return '<button type="button" class="' + (c.type === x[0] ? 'on' : '') + '" data-act="cat-type" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' : '') +
      '<div class="row2" style="grid-template-columns:90px 1fr"><div class="field"><label for="k-icon">Icon</label><input class="inp" id="k-icon" value="' + esc(c.icon) + '" maxlength="4" style="text-align:center;font-size:22px"></div>' +
      '<div class="field"><label for="k-name">Name</label><input class="inp" id="k-name" value="' + esc(c.name) + '"></div></div>' +
      '<div class="field"><span class="flabel">Color</span><div class="swatches">' + sw + '</div></div>' +
      '<div class="field" id="k-bud-f"' + (c.type === 'income' ? ' hidden' : '') + '><label for="k-bud">Monthly budget</label><input class="inp" id="k-bud" inputmode="decimal" value="' + (c.budget > 0 ? c.budget : '') + '" placeholder="No budget"></div>' +
      '<div class="btns"><button class="btn pri block" data-act="cat-save">' + I.check + ' Save</button>' +
      (!isNew && LOCKED_CATS.indexOf(c.id) < 0 ? '<button class="btn dng block" data-act="cat-del" data-id="' + c.id + '">' + I.trash + ' Delete category</button>' : '') + '</div>';
    openSheet(isNew ? 'New category' : 'Edit category', body);
  }
  function saveCat() {
    var name = $('#k-name').value.trim();
    if (!name) { toast('Enter the category name', 'err'); return; }
    var c = S.form.catId ? S.catById.get(S.form.catId) : null;
    if (!c) {
      c = { id: uid('k'), type: S.form.ctype || 'expense', order: S.cats.length + 1, sys: false };
      S.cats.push(c);
    }
    c.name = name.slice(0, 30);
    c.icon = $('#k-icon').value.trim() || '🏷️';
    c.color = S.form.color || c.color || PALETTE[0];
    var b = parseAmt($('#k-bud') ? $('#k-bud').value : '');
    c.budget = c.type === 'expense' && b > 0 ? round2(b) : 0;
    reindex();
    persist({ put: { cats: [c] } });
    closeSheet(); render(); toast('Category saved');
  }
  function delCat(id) {
    var c = S.catById.get(id);
    if (!c) return;
    var to = c.type === 'income' ? 'in_other' : 'other';
    var n = S.tx.filter(function (t) { return t.cat === id; }).length;
    confirmDlg('Delete “' + c.name + '”?', (n ? txCount(n) + ' will move to “Other”. ' : '') + 'Its rules will be deleted too.', 'Delete', true).then(function (ok) {
      if (!ok) return;
      var txs = [], rules = [], cms = [];
      S.tx.forEach(function (t) { if (t.cat === id) { t.cat = to; txs.push(t); } });
      var keep = [];
      S.rules = S.rules.filter(function (r) { if (r.cat === id) { if (r.name) { r.cat = ''; keep.push(r); return true; } rules.push(r.id); return false; } return true; });
      if (keep.length) persist({ put: { rules: keep } });
      S.commits.forEach(function (x) { if (x.cat === id) { x.cat = 'other'; cms.push(x); } });
      S.cats = S.cats.filter(function (x) { return x.id !== id; });
      reindex();
      persist({ put: { tx: txs, commits: cms }, del: { cats: [id], rules: rules } });
      closeSheet(); render(); toast('Category deleted');
    });
  }

  /* ---------- القواعد ---------- */
  function ruleListHTML() {
    var tab = S.ui.ruleTab, q = Parser.norm(S.ui.ruleQ || '');
    var list = S.rules.filter(function (r) { return (tab === 'user') === !r.sys; })
      .filter(function (r) { return !q || Parser.norm(r.pat).indexOf(q) >= 0 || Parser.norm(r.name || '').indexOf(q) >= 0 || (r.cat && Parser.norm(catOf(r.cat).name).indexOf(q) >= 0); });
    list.sort(function (a, b) { return (b.created || 0) - (a.created || 0) || String(a.pat).localeCompare(String(b.pat)); });
    if (!list.length) return '<p class="empty">' + (tab === 'user' && !q ? 'You have no custom rules. When you change a transaction’s category, I’ll ask if you want to save it as a rule.' : 'No results.') + '</p>';
    return list.map(ruleRow).join('');
  }
  function viewRules() {
    var tab = S.ui.ruleTab;
    var user = S.rules.filter(function (r) { return !r.sys; }), sys = S.rules.filter(function (r) { return r.sys; });
    var h = '<div class="panel"><b style="font-size:15px">New rule</b><div class="field"><label for="r-pat">If the merchant name contains</label><input class="inp" id="r-pat" dir="auto" placeholder="e.g. KUDU or كودو"></div>' +
      '<div class="field"><label for="r-name">Record it as store (optional)</label><input class="inp" id="r-name" dir="auto" placeholder="e.g. Dunkin"></div>' +
      '<div class="field"><label for="r-cat">Category</label><select id="r-cat"><option value="" selected>Automatic (by store name)</option>' + catOptions('', false) + '</select></div>' +
      '<div class="btns"><button class="btn pri block" data-act="rule-add">' + I.plus + ' Add rule</button></div>' +
      '<p class="hint" style="margin:8px 2px 0">If the merchant name in the message differs from the store (e.g. Abdul Latif Jameel for Dunkin), enter the store name in “Record it as”. Your rules take priority over built-in ones. Put = before a word to match the whole word only, e.g. =Zain.</p></div>';
    h += '<div class="chips" style="margin-top:16px"><button class="chip' + (tab === 'user' ? ' on' : '') + '" data-act="rule-tab" data-v="user">My rules (' + user.length + ')</button><button class="chip' + (tab === 'sys' ? ' on' : '') + '" data-act="rule-tab" data-v="sys">Built-in (' + sys.length + ')</button></div>';
    h += '<div class="search" style="margin-top:10px">' + I.search + '<input type="search" id="rule-q" placeholder="Search rules" value="' + esc(S.ui.ruleQ || '') + '" autocomplete="off" aria-label="Search rules"></div>';
    h += '<div class="panel flush" style="margin-top:10px" id="rule-list">' + ruleListHTML() + '</div>';
    h += '<div class="btns"><button class="btn block" data-act="rules-apply">' + I.sync + ' Apply rules to existing transactions</button>' +
      '<button class="btn ghost block" data-act="rules-reset">Restore built-in rules</button></div>';
    return h;
  }
  function ruleRow(r) {
    var c = r.cat ? catOf(r.cat) : null;
    return '<div class="rule"><span class="rp">' + esc(r.pat) + (r.name ? '<span class="rn" dir="auto">← ' + esc(r.name) + '</span>' : '') + '</span><span class="rc">' + (c ? esc(c.icon + ' ' + c.name) : 'Auto') + '</span>' +
      '<label class="toggle mini-toggle" style="min-height:0"><span class="sr">Enabled</span><input type="checkbox" data-act="rule-on" data-id="' + r.id + '"' + (r.on !== false ? ' checked' : '') + '></label>' +
      '<button class="x" data-act="rule-del" data-id="' + r.id + '" aria-label="Delete rule">' + I.trash + '</button></div>';
  }
  function addRule() {
    var pat = $('#r-pat').value.trim(), cat = $('#r-cat').value, name = $('#r-name').value.trim();
    if (Parser.norm(pat.replace(/^=/, '')).length < 2) { toast('Enter at least 2 characters', 'err'); return; }
    if (!name && !cat) { toast('Choose a category or enter a store name', 'err'); return; }
    S.ui.ruleTab = 'user';
    if (name) { var n = saveAlias(pat, name, cat); render(); toast('Rule added' + (n ? ' and updated ' + txCount(n) : '')); return; }
    var r = { id: uid('u'), pat: pat.slice(0, 60), cat: cat, sys: false, on: true, created: Date.now() };
    S.rules.push(r);
    reindex();
    persist({ put: { rules: [r] } });
    render();
    toast('Rule added. Apply it to existing transactions with the button below.');
  }
  function applyRules() {
    var changed = [];
    S.tx.forEach(function (t) {
      var ch = applyAlias(t);
      if (!t.catLocked && t.type !== 'transfer') { var c = autoCat(t); if (c !== t.cat) { t.cat = c; ch = true; } }
      if (ch) { t.updated = Date.now(); changed.push(t); }
    });
    invalidate();
    persist({ put: { tx: changed } });
    render();
    toast(changed.length ? 'Recategorized ' + txCount(changed.length) : 'All transactions already match the rules');
  }

  /* ---------- الدليل ---------- */
  function viewGuide() {
    return '<div class="panel guide">' +
      '<h3 style="margin-top:0">1) Run it from the Home Screen</h3><ol><li>Open the app link in Safari.</li><li>Tap Share, then “Add to Home Screen”.</li><li>Always open it from the icon. Safari data is separate from the icon’s data.</li></ol>' +
      '<h3>2) The bank_sms.txt format</h3><p class="hint" style="margin:0 0 8px">Each entry starts with a ### line, then three header lines, then the message text:</p>' +
      '<pre class="code">###\nDATE: 2026-10-30T20:15:00+03:00\nSOURCE: SMS\nSENDER: AlRajhiBank\nشراء عبر نقاط البيع\nمبلغ: SAR 18\nلدى: STARBUCKS</pre>' +
      '<p class="hint" style="margin:8px 0 0">For Wallet entries, the last line is: amount | merchant</p>' +
      '<h3>3) Bank SMS automation</h3><ol>' +
      '<li>Open Shortcuts → Automation → + → “Message”.</li>' +
      '<li>Under “Message Contains”, enter <code>SAR</code> and choose “Run Immediately”.</li>' +
      '<li>Add a “Format Date” action on “Current Date” as ISO 8601, with time.</li>' +
      '<li>Add a “Text” action with: <code>###</code>, then <code>DATE: [Formatted Date]</code>, then <code>SOURCE: SMS</code>, then <code>[Message]</code>.</li>' +
      '<li>Add “Append to Text File”, set the path to <code>bank_sms.txt</code> and turn on “Make New Line”.</li>' +
      '<li>Repeat with <code>ريال</code> and <code>ر.س</code> if your bank uses them. Duplicates are fine: the app removes them.</li>' +
      '<li>If you’re asked to allow file access the first time, choose “Always Allow”.</li></ol>' +
      '<h3>4) Apple Pay (Wallet) automation</h3><ol>' +
      '<li>New automation → “Transaction” → choose your cards → “Run Immediately”.</li>' +
      '<li>Same date steps. The text is: <code>###</code>, <code>DATE: …</code>, <code>SOURCE: WALLET</code>, <code>SENDER: [Card]</code>, then a line <code>[Amount] | [Merchant]</code>.</li>' +
      '<li>Same “Append to Text File” on bank_sms.txt.</li></ol>' +
      '<h3>5) Syncing</h3><ul><li>Tap “Sync” and pick bank_sms.txt from “iCloud Drive → Shortcuts”.</li><li>Only new entries are imported, and an SMS is merged with its Wallet entry when the amount matches within 10 minutes.</li><li>Anything unclear goes to “Review”.</li></ul>' +
      '<h3>6) Test first</h3><p style="margin:0;font-size:15px;line-height:1.7">In Settings → “Test a message”, paste any message from your bank to see what gets extracted.</p></div>';
  }

  /* ---------- النسخ الاحتياطي والتصدير ---------- */
  function shareOrDownload(file) {
    var body = '<p class="hint" style="margin:0 2px 14px">File ready: <b>' + esc(file.name) + '</b> (' + Math.max(1, Math.round(file.size / 1024)) + ' KB)</p><div class="btns" style="margin-top:0">' +
      (navigator.canShare && navigator.canShare({ files: [file] }) ? '<button class="btn pri block" data-act="file-share">' + I.share + ' Share or save to Files</button>' : '') +
      '<button class="btn block" data-act="file-down">' + I.down + ' Download</button></div>';
    S.form = { file: file };
    openSheet('Save file', body);
  }
  function doShare() {
    var f = S.form && S.form.file;
    if (!f) return;
    navigator.share({ files: [f], title: f.name }).then(function () { afterExport(f); closeSheet(); }).catch(function (e) { if (e && e.name !== 'AbortError') toast('Couldn’t share the file', 'err'); });
  }
  function doDownload() {
    var f = S.form && S.form.file;
    if (!f) return;
    var url = URL.createObjectURL(f), a = document.createElement('a');
    a.href = url; a.download = f.name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
    afterExport(f); closeSheet();
  }
  function afterExport(f) {
    if (/\.json$/.test(f.name)) { S.set.lastBackup = Date.now(); saveSettings(); }
    toast('File ready');
  }
  function stamp() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function exportJSON() {
    var data = { app: 'flousi', version: 1, exported: new Date().toISOString(), settings: S.set, cats: S.cats, rules: S.rules, commits: S.commits, tx: S.tx, seen: Array.from(S.seen.values()) };
    shareOrDownload(new File([JSON.stringify(data)], 'halala-backup-' + stamp() + '.json', { type: 'application/json' }));
  }
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportCSV() {
    var head = ['Date', 'Time', 'Type', 'Amount', 'Signed amount', 'Category', 'Merchant', 'Name in message', 'Card', 'Bank', 'Source', 'Status', 'Note', 'Message text'];
    var rows = S.tx.slice().sort(function (a, b) { return a.date - b.date; }).map(function (t) {
      var d = new Date(t.date);
      var signed = t.type === 'expense' ? -t.amount : t.type === 'income' ? t.amount : 0;
      return [d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), pad(d.getHours()) + ':' + pad(d.getMinutes()),
        t.type === 'income' ? 'Income' : t.type === 'transfer' ? 'Transfer' : 'Expense', t.amount.toFixed(2), signed.toFixed(2), catOf(t.cat).name, t.merchant, t.mraw || '', t.card, t.bank,
        (t.srcs || [t.src]).join('+'), t.status === 'review' ? 'Review' : 'Approved', t.note, (t.raw || '').replace(/\s*\n\s*/g, ' | ')].map(csvCell).join(',');
    });
    var csv = '﻿' + [head.map(csvCell).join(',')].concat(rows).join('\r\n');
    shareOrDownload(new File([csv], 'halala-' + stamp() + '.csv', { type: 'text/csv' }));
  }
  function importJSON(file) {
    readFile(file).then(function (text) {
      var data;
      try { data = JSON.parse(text); } catch (e) { throw new Error('Not a valid JSON file'); }
      if (!data || data.app !== 'flousi' || !Array.isArray(data.tx)) throw new Error('This isn’t a Halala backup file');
      return dialog({
        title: 'Restore backup',
        text: 'It has ' + txCount(data.tx.length) + ' and ' + (data.commits || []).length + ' bills. Replace your current data or merge?',
        buttons: [{ label: 'Merge', value: 'merge', cls: 'pri' }, { label: 'Replace all', value: 'replace', cls: 'dng' }, { label: 'Cancel', value: null }]
      }).then(function (r) {
        if (!r.value) return;
        var replace = r.value === 'replace';
        var pick = function (cur, inc, key) {
          if (replace) return inc || [];
          var m = new Map(cur.map(function (x) { return [x[key], x]; }));
          (inc || []).forEach(function (x) { if (!m.has(x[key])) m.set(x[key], x); });
          return Array.from(m.values());
        };
        S.tx = pick(S.tx, data.tx, 'id');
        S.cats = pick(S.cats, data.cats, 'id');
        S.rules = pick(S.rules, data.rules, 'id');
        S.commits = pick(S.commits, data.commits, 'id');
        var seen = pick(Array.from(S.seen.values()), data.seen, 'h');
        S.seen = new Map(seen.map(function (x) { return [x.h, x]; }));
        if (replace && data.settings) Object.keys(data.settings).forEach(function (k) { S.set[k] = data.settings[k]; });
        if (!S.cats.length) S.cats = DEFAULT_CATS.map(function (c, i) { return { id: c.id, name: c.name, type: c.type, icon: c.icon, color: c.color, budget: 0, order: i, sys: true }; });
        reindex();
        return persist({ clear: ['tx', 'cats', 'rules', 'commits', 'seen'], put: { tx: S.tx, cats: S.cats, rules: S.rules, commits: S.commits, seen: seen, kv: [{ k: 'settings', v: S.set }] } }).then(function () {
          applyTheme(); render(); toast('Backup restored');
        });
      });
    }).catch(function (e) { toast(e.message || String(e), 'err'); });
  }
  function wipeAll() {
    dialog({
      title: 'Erase all data?',
      html: '<p>Everything will be erased: transactions, bills, categories and custom rules. You can only get it back from a backup.</p><div class="field"><label for="w-c">Type “erase” to confirm</label><input class="inp" id="w-c" autocomplete="off"></div>',
      buttons: [{ label: 'Erase everything', value: true, cls: 'dng', validate: function (d, w) { var ok = d.c.trim().toLowerCase() === 'erase'; if (!ok) $('#w-c', w).focus(); return ok; } }, { label: 'Cancel', value: false }],
      collect: function (w) { return { c: $('#w-c', w).value }; }
    }).then(function (r) {
      if (r.value !== true) return;
      S.tx = []; S.commits = []; S.rules = []; S.seen = new Map();
      S.cats = DEFAULT_CATS.map(function (c, i) { return { id: c.id, name: c.name, type: c.type, icon: c.icon, color: c.color, budget: 0, order: i, sys: true }; });
      var theme = S.set.theme, day = S.set.salaryDay;
      S.set = { themeV: 2, langV: 1, salaryDay: day, earlySalary: true, expIncome: S.set.expIncome || 0, theme: theme, myNames: '', lastSync: 0, lastBackup: 0, demo: false, demoBudgets: null, rulesVer: 0, hideInstall: S.set.hideInstall };
      persist({ clear: ['tx', 'commits', 'rules', 'seen', 'cats'], put: { cats: S.cats } }).then(seedRules).then(function () {
        reindex(); location.hash = '#home'; render(); toast('Data erased');
      });
    });
  }

  /* ---------- البيانات التجريبية ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function demoText(now) {
    var rnd = mulberry32(20261031);
    var R = function (a, b) { return a + rnd() * (b - a); };
    var RI = function (a, b) { return Math.floor(R(a, b + 1)); };
    var pick = function (a) { return a[Math.floor(rnd() * a.length)]; };
    var amt = function (a, b, step) { step = step || 0.25; return Math.round(R(a, b) / step) * step; };
    var F = function (n) { return nf2.format(n); };
    var F0 = function (n) { return n % 1 === 0 ? nf0.format(n) : nf2.format(n); };
    var dd = function (t) { var d = new Date(t); return { y: d.getFullYear(), yy: String(d.getFullYear()).slice(2), M: pad(d.getMonth() + 1), d: pad(d.getDate()), h: pad(d.getHours()), mi: pad(d.getMinutes()) }; };
    var fd = {
      ymd: function (t) { var x = dd(t); return x.y + '-' + x.M + '-' + x.d + ' ' + x.h + ':' + x.mi; },
      dmy2: function (t) { var x = dd(t); return x.d + '-' + x.M + '-' + x.yy + ' ' + x.h + ':' + x.mi; },
      yy2: function (t) { var x = dd(t); return x.yy + '/' + x.M + '/' + x.d + ' ' + x.h + ':' + x.mi; },
      dmy4: function (t) { var x = dd(t); return x.d + '/' + x.M + '/' + x.y + ' ' + x.h + ':' + x.mi; },
      dmyd4: function (t) { var x = dd(t); return x.d + '-' + x.M + '-' + x.y + ' ' + x.h + ':' + x.mi; },
      ymds: function (t) { var x = dd(t); return x.y + '/' + x.M + '/' + x.d + ' ' + x.h + ':' + x.mi; }
    };
    var arDigits = function (s) { return s.replace(/\d/g, function (d) { return String.fromCharCode(0x660 + +d); }).replace(/(\d|[٠-٩])\.(?=[٠-٩])/g, '$1٫').replace(/([٠-٩]),(?=[٠-٩])/g, '$1٬'); };
    var bal = { rajhi: 6400, riyad: 5200, inma: 2900, stc: 640, lim: 14000 };
    var T = {
      rajhiPos: function (a, m, t) { bal.rajhi -= a; return 'شراء عبر نقاط البيع\nبطاقة: 4471;مدى-ابل باي\nمبلغ: SAR ' + F0(a) + '\nلدى: ' + m + '\nفي: ' + fd.dmy2(t); },
      rajhiOnline: function (a, m, t) { bal.rajhi -= a; return 'شراء إنترنت\nبطاقة: 4471;فيزا\nمن: ' + m + '\nمبلغ: SAR ' + F(a) + '\nفي: ' + fd.ymd(t); },
      rajhiSalary: function (a, t) { bal.rajhi += a; return 'إيداع راتب\nمبلغ: SAR ' + F(a) + '\nالى: 9932\nفي: ' + fd.ymd(t); },
      rajhiIn: function (a, who, t, why) { bal.rajhi += a; return 'حوالة محلية واردة\nعبر: سريع\nمبلغ: SAR ' + F0(a) + '\nمن: ' + who + '\nالى: 9932' + (why ? '\nالغرض: ' + why : '') + '\nفي: ' + fd.ymd(t); },
      rajhiOut: function (a, who, t) { bal.rajhi -= a; return 'حوالة محلية صادرة\nعبر: سريع\nمبلغ: SAR ' + F0(a) + '\nالى: ' + who + '\nمن: 9932\nرسوم: SAR 0.58\nفي: ' + fd.ymd(t); },
      rajhiBill: function (a, who, t) { bal.rajhi -= a; return 'سداد فاتورة\nالمفوتر: ' + who + '\nمبلغ: SAR ' + F(a) + '\nمن: 9932\nفي: ' + fd.ymd(t); },
      rajhiAtm: function (a, t) { bal.rajhi -= a; return 'سحب صراف آلي\nبطاقة: 4471;مدى\nمبلغ: SAR ' + F0(a) + '\nمكان السحب: ATM ALRAJHI OLAYA\nفي: ' + fd.ymd(t); },
      rajhiInternal: function (a, t) { bal.rajhi -= a; return 'تحويل بين حساباتك\nمن: 9932\nالى: 5510\nمبلغ: SAR ' + F(a) + '\nفي: ' + fd.ymd(t); },
      snbPos: function (a, m, t) { bal.lim -= a; return 'Purchase (Apple Pay)\nCard: Visa Credit **5590\nAmount: SAR ' + F(a) + '\nAt: ' + m + '\nDate: ' + fd.ymd(t) + '\nAvailable Limit: SAR ' + F(bal.lim); },
      snbOnline: function (a, m, t) { bal.lim -= a; return 'شراء انترنت\nبطاقة ائتمانية: **5590\nمن: ' + m + '\nمبلغ: ' + F(a) + ' SAR\nفي: ' + fd.yy2(t); },
      snbRefund: function (a, m, t) { bal.lim += a; return 'استرداد مبلغ\nبطاقة ائتمانية: **5590\nمن: ' + m + '\nمبلغ: ' + F(a) + ' SAR\nفي: ' + fd.ymd(t); },
      snbPay: function (a, t) { bal.lim = 14000; return 'سداد بطاقة ائتمانية\nبطاقة: **5590\nمبلغ: ' + F(a) + ' SAR\nفي: ' + fd.ymd(t); },
      snbFx: function (a, m, t) { return 'Online Purchase\nCredit Card: **5590\nFrom: ' + m + '\nAmount: USD ' + F(a) + '\nOn: ' + fd.ymd(t); },
      riyadEn: function (a, m, t) { bal.riyad -= a; return 'Purchase of SAR ' + F(a) + ' at ' + m + ' using mada card ending 2207 on ' + fd.dmy4(t) + '. Available balance SAR ' + F(bal.riyad); },
      riyadAr: function (a, m, t) { bal.riyad -= a; return 'تمت عملية شراء بمبلغ ' + F(a) + ' ريال لدى ' + m + ' ببطاقة مدى المنتهية بـ 2207 بتاريخ ' + fd.dmy4(t) + '. الرصيد المتاح ' + F(bal.riyad) + ' ريال'; },
      riyadArD: function (a, m, t) { bal.riyad -= a; return arDigits('شراء بمبلغ ' + F(a) + ' ريال من ' + m + ' بطاقة ****2207 بتاريخ ' + fd.ymds(t)); },
      inmaAr: function (a, m, t) { bal.inma -= a; return 'عملية شراء\nبطاقة مدى: 3318*\nالمبلغ: ' + F(a) + ' ر.س\nالتاجر: ' + m + '\nالتاريخ: ' + fd.ymd(t) + '\nالرصيد: ' + F(bal.inma) + ' ر.س'; },
      inmaEn: function (a, m, t) { bal.inma -= a; return 'Purchase: SAR ' + F(a) + ' at ' + m + ', card **3318, ' + fd.dmyd4(t) + '. Balance: SAR ' + F(bal.inma); },
      stcAr: function (a, m, t) { bal.stc -= a; return 'شراء بمبلغ ' + F(a) + ' ر.س من ' + m + ' باستخدام البطاقة ****9911 في ' + fd.dmyd4(t) + '. رصيدك: ' + F(bal.stc) + ' ر.س'; },
      stcEn: function (a, m, t) { bal.stc -= a; return 'Purchase of ' + F(a) + ' SAR at ' + m + ' with card ending 9911 on ' + fd.ymd(t) + '. Balance: ' + F(bal.stc) + ' SAR'; },
      stcIn: function (a, who) { bal.stc += a; return 'تم إيداع ' + F(a) + ' ر.س في محفظتك من ' + who + '. رصيدك: ' + F(bal.stc) + ' ر.س'; }
    };
    var L = [];
    var add = function (t, src, sender, body) { if (t <= now && t > 0) L.push({ t: t, src: src, sender: sender, body: body }); };
    var walletName = { STARBUCKS: 'Starbucks', KUDU: 'Kudu', ALBAIK: 'ALBAIK', 'BARNS COFFEE': 'Barns', 'HALF MILLION': 'Half Million', 'DR CAFE COFFEE': 'Dr.Cafe', HERFY: 'Herfy', SHAWARMER: 'Shawarmer', 'ALDREES 4512': 'Aldrees', 'SASCO 113': 'SASCO', 'PANDA RETAIL CO': 'Panda', 'AL OTHAIM MARKETS': 'Othaim Markets', 'MUVI CINEMAS': 'Muvi Cinemas', 'NAHDI MEDICAL CO': 'Nahdi', 'DUNKIN 0231': 'Dunkin' };
    var pos = function (t, a, m) {
      var body = T.rajhiPos(a, m, t);
      if (rnd() < 0.6) add(t - RI(15, 150) * 1000, 'WALLET', 'Al Rajhi mada', (rnd() < 0.5 ? 'SAR ' + F(a) : F(a) + ' ر.س.') + ' | ' + (walletName[m] || m));
      add(t, 'SMS', 'AlRajhiBank', body);
    };
    var coffee = ['STARBUCKS', 'BARNS COFFEE', 'HALF MILLION', 'DR CAFE COFFEE', 'DUNKIN 0231'];
    var food = ['KUDU', 'ALBAIK', 'HERFY', 'SHAWARMER'];
    var grocery = [['PANDA RETAIL CO', 'riyadEn'], ['أسواق التميمي', 'riyadAr'], ['DANUBE', 'inmaAr'], ['AL OTHAIM MARKETS', 'pos'], ['LULU HYPERMARKET', 'inmaEn'], ['بنده', 'riyadArD']];
    var shopOnline = ['NOON.COM', 'AMAZON.SA', 'SHEIN', 'NAMSHI'];
    var shopPos = ['JARIR BOOKSTORE', 'CENTREPOINT', 'IKEA', 'EXTRA STORES'];
    var people = ['نورة السبيعي', 'فهد الشهري', 'عبدالله القحطاني', 'أم محمد'];
    var timeAt = function (dayStart, h0, h1) { return dayStart + Math.round(R(h0, h1) * 3600000); };
    var base = new Date(now);
    for (var k = 6; k >= 0; k--) {
      var y = base.getFullYear(), m = base.getMonth() - k;
      var sal = new Date(y, m, 27, 6, 4), wd = sal.getDay();
      if (wd === 5) sal.setDate(26); else if (wd === 6) sal.setDate(25);
      var nx = new Date(y, m + 1, 27, 6, 4), wd2 = nx.getDay();
      if (wd2 === 5) nx.setDate(26); else if (wd2 === 6) nx.setDate(25);
      var ps = sal.getTime(), pe = Math.min(nx.getTime(), now);
      if (ps > now) break;
      add(ps, 'SMS', 'AlRajhiBank', T.rajhiSalary(11800, ps));
      var ds = startOfDay(ps);
      var dom = function (day, h) {
        var a = new Date(ps), yy = a.getFullYear(), mm = a.getMonth();
        var c = new Date(yy, mm, Math.min(day, new Date(yy, mm + 1, 0).getDate()), h, RI(0, 59));
        if (c.getTime() < ds) c = new Date(yy, mm + 1, Math.min(day, new Date(yy, mm + 2, 0).getDate()), h, RI(0, 59));
        return c.getTime();
      };
      // الثابتة
      add(dom(1, 10), 'SMS', 'AlRajhiBank', T.rajhiBill(2500, 'منصة إيجار', dom(1, 10)));
      add(dom(5, 11), 'SMS', 'AlRajhiBank', T.rajhiBill(1450, 'عبداللطيف جميل للتمويل', dom(5, 11)));
      var gymT = dom(3, 19); add(gymT, 'SMS', 'AlRajhiBank', T.rajhiPos(299, 'FITNESS TIME', gymT));
      var stcA = amt(238, 276, 0.05); add(dom(15, 17), 'SMS', 'AlRajhiBank', T.rajhiBill(stcA, 'STC', dom(15, 17)));
      var elec = new Date(ps).getMonth(), elecA = [5, 6, 7, 8].indexOf(elec) >= 0 ? amt(390, 520) : amt(160, 260);
      add(dom(20, 20), 'SMS', 'AlRajhiBank', T.rajhiBill(elecA, 'الشركة السعودية للكهرباء', dom(20, 20)));
      add(dom(24, 3), 'SMS', 'SNB-AlAhli', T.snbOnline(56.99, 'NETFLIX.COM', dom(24, 3)));
      add(dom(10, 4), 'SMS', 'STC Bank', T.stcAr(29.99, 'SHAHID', dom(10, 4)));
      add(dom(12, 9), 'SMS', 'AlRajhiBank', T.rajhiOnline(14.99, 'APPLE.COM/BILL', dom(12, 9)));
      add(ps + DAY * 2 + 3600000 * 4, 'SMS', 'AlRajhiBank', T.rajhiInternal(amt(1500, 2500, 100), ps + DAY * 2 + 3600000 * 4));
      add(ps + DAY * 3 + 3600000 * 5, 'SMS', 'SNB-AlAhli', T.snbPay(amt(1600, 2600, 50), ps + DAY * 3 + 3600000 * 5));
      if (rnd() < 0.75) { var bt = ps + DAY * RI(9, 13) + 3600000 * 13; add(bt, 'SMS', 'AlRajhiBank', T.rajhiIn(amt(800, 2200, 50), 'CONNECT SERVICES CO', bt, 'حوافز')); }
      if (rnd() < 0.6) { var tb = ps + DAY * RI(12, 16) + 3600000 * 2; add(tb, 'SMS', 'SNB-AlAhli', T.snbOnline(amt(160, 320), 'TABBY', tb)); }
      // اليومية
      for (var day = ds; day < pe; day += DAY) {
        var wk = new Date(day).getDay(), weekend = wk === 5 || wk === 6, t;
        if (rnd() < 0.55) {
          t = timeAt(day, 7.5, 17);
          var cf = pick(coffee), ca = amt(12, 32);
          if (rnd() < 0.35) add(t, 'SMS', 'STC Bank', rnd() < 0.5 ? T.stcAr(ca, cf, t) : T.stcEn(ca, cf, t)); else pos(t, ca, cf);
        }
        if (rnd() < (weekend ? 0.7 : 0.42)) {
          t = timeAt(day, 12, 23.5);
          if (rnd() < 0.5) {
            var app = pick(['HUNGERSTATION', 'JAHEZ', 'MRSOOL', 'THE CHEFZ']), fa = amt(38, 140);
            if (rnd() < 0.5) add(t, 'SMS', 'SNB-AlAhli', T.snbPos(fa, app, t)); else add(t, 'SMS', 'AlRajhiBank', T.rajhiOnline(fa, app, t));
          } else pos(t, amt(22, 85), pick(food));
        }
        if (rnd() < 0.17) {
          t = timeAt(day, 16, 22.5);
          var g = pick(grocery), ga = amt(60, 420);
          if (g[1] === 'pos') pos(t, ga, g[0]); else add(t, 'SMS', g[1].indexOf('riyad') === 0 ? 'RiyadBank' : 'alinma', T[g[1]](ga, g[0], t));
        }
        if (rnd() < 0.14) { t = timeAt(day, 7, 22); pos(t, amt(60, 110), pick(['ALDREES 4512', 'SASCO 113', 'PETROMIN EXPRESS'])); }
        if (rnd() < 0.08) { t = timeAt(day, 8, 23); add(t, 'SMS', 'SNB-AlAhli', T.snbPos(amt(18, 64), pick(['UBER *TRIP', 'CAREEM']), t)); }
        if (rnd() < 0.1) {
          t = timeAt(day, 10, 23);
          if (rnd() < 0.55) add(t, 'SMS', 'SNB-AlAhli', T.snbOnline(amt(49, 560), pick(shopOnline), t)); else pos(t, amt(45, 780), pick(shopPos));
        }
        if (rnd() < 0.05) { t = timeAt(day, 10, 22); if (rnd() < 0.5) pos(t, amt(25, 160), 'NAHDI MEDICAL CO'); else add(t, 'SMS', 'RiyadBank', T.riyadAr(amt(25, 160), 'صيدليات الدواء', t)); }
        if (rnd() < (weekend ? 0.12 : 0.03)) { t = timeAt(day, 17, 23); if (rnd() < 0.5) pos(t, amt(60, 210), 'MUVI CINEMAS'); else add(t, 'SMS', 'SNB-AlAhli', T.snbOnline(amt(80, 260), 'WEBOOK.COM', t)); }
        if (rnd() < 0.05) { t = timeAt(day, 9, 22); add(t, 'SMS', 'AlRajhiBank', T.rajhiOut(amt(100, 600, 50), pick(people), t)); }
        if (rnd() < 0.03) { t = timeAt(day, 9, 21); if (rnd() < 0.5) add(t, 'SMS', 'AlRajhiBank', T.rajhiIn(amt(150, 500, 50), pick(people), t)); else add(t, 'SMS', 'STC Bank', T.stcIn(amt(100, 400, 50), pick(people))); }
        if (rnd() < 0.025) { t = timeAt(day, 10, 23); add(t, 'SMS', 'AlRajhiBank', T.rajhiAtm(amt(200, 500, 100), t)); }
        if (rnd() < 0.02) { t = timeAt(day, 10, 20); add(t, 'SMS', 'SNB-AlAhli', T.snbRefund(amt(49, 220), pick(['AMAZON.SA', 'NOON.COM']), t)); }
        if (rnd() < 0.07) { t = timeAt(day, 9, 23); add(t, 'SMS', 'AlRajhiBank', 'رمز التحقق: ' + RI(100000, 999999) + '\nلعملية شراء عبر الإنترنت من ' + pick(shopOnline) + ' بمبلغ ' + F(amt(49, 400)) + ' SAR\nلا تشارك الرمز مع أي شخص'); }
        if (rnd() < 0.04) {
          t = timeAt(day, 11, 20);
          add(t, 'SMS', pick(['AlRajhiBank', 'SNB-AlAhli']), pick(['استمتع بخصم 25% على مشترياتك من نون باستخدام بطاقة الراجحي فيزا. العرض ساري حتى نهاية الشهر. للتفاصيل: alrajhibank.com.sa',
            'احصل على تمويل شخصي حتى 500,000 ريال بقسط شهري يبدأ من 1,500 ريال. قدم الآن عبر التطبيق', 'Enjoy 10% cashback on dining with your SNB credit card. Limited time offer. T&Cs apply']));
        }
      }
    }
    // عمليات للمراجعة وأخرى تتجاهل، قريبة من اليوم
    var near = function (h) { return Math.max(now - h * 3600000, startOfDay(now) - 3 * DAY); };
    add(near(20), 'SMS', 'AlRajhiBank', 'تم خصم مبلغ 150.00 SAR من حسابك');
    add(near(44), 'SMS', 'SNB-AlAhli', T.snbFx(20, 'STEAMGAMES.COM', near(44)));
    add(near(6), 'SMS', 'alinma', 'عملية بمبلغ 75 SAR على حسابك 9932');
    add(near(30), 'SMS', 'AlRajhiBank', 'تم رفض عملية شراء بمبلغ 230 SAR لدى EXTRA لعدم كفاية الرصيد');
    add(near(52), 'SMS', 'AlRajhiBank', 'تم تسجيل الدخول إلى تطبيق الراجحي من جهاز جديد. إذا لم تكن أنت اتصل بنا على 920003344');
    var wOnly = near(9); add(wOnly, 'WALLET', 'Al Rajhi mada', 'SAR 17.00 | Starbucks');
    L.sort(function (a, b) { return a.t - b.t; });
    return L.map(function (b) { return '###\nDATE: ' + isoLocal(b.t) + '\nSOURCE: ' + b.src + '\nSENDER: ' + b.sender + '\n' + b.body; }).join('\n');
  }
  function loadDemo() {
    var now = Date.now();
    var text = demoText(now);
    var entries = Parser.parseBlocks(text);
    return importEntries(entries, { via: 'demo', demo: true }).then(function (res) {
      var cms = [
        ['Rent', 2500, 1, 'housing', 'إيجار'], ['Car loan', 1450, 5, 'loans', 'عبداللطيف جميل'], ['Phone bill', 260, 15, 'bills', 'STC'],
        ['Electricity', 300, 20, 'bills', 'كهرباء'], ['Gym', 299, 3, 'health', 'FITNESS TIME'], ['Shahid', 29.99, 10, 'subs', 'SHAHID, شاهد'], ['Netflix', 56.99, 24, 'subs', 'NETFLIX']
      ].map(function (x) { return { id: uid('c'), name: x[0], amount: x[1], day: x[2], cat: x[3], keys: x[4], on: true, manual: {}, demo: true, created: Date.now() }; });
      S.commits = S.commits.concat(cms);
      var budgets = { food: 1200, coffee: 350, grocery: 1800, transport: 600, shopping: 1000, fun: 500 }, prev = {}, cats = [];
      Object.keys(budgets).forEach(function (id) {
        var c = S.catById.get(id);
        if (c && !(c.budget > 0)) { prev[id] = c.budget || 0; c.budget = budgets[id]; cats.push(c); }
      });
      S.set.demo = true; S.set.demoBudgets = prev;
      reindex();
      return persist({ put: { commits: cms, cats: cats, kv: [{ k: 'settings', v: S.set }] } }).then(function () {
        S.ui.pOff = 0;
        location.hash = '#home';
        render();
        toast('Added ' + txCount(res.added + res.review) + ' (demo)');
      });
    });
  }
  function clearDemo() {
    confirmDlg('Clear demo data?', 'Only demo transactions and bills are removed. Your real data stays.', 'Clear', true).then(function (ok) {
      if (!ok) return;
      var txIds = S.tx.filter(function (t) { return t.demo; }).map(function (t) { return t.id; });
      var cmIds = S.commits.filter(function (c) { return c.demo; }).map(function (c) { return c.id; });
      var seenIds = Array.from(S.seen.values()).filter(function (s) { return s.demo; }).map(function (s) { return s.h; });
      S.tx = S.tx.filter(function (t) { return !t.demo; });
      S.commits = S.commits.filter(function (c) { return !c.demo; });
      seenIds.forEach(function (h) { S.seen.delete(h); });
      var cats = [];
      Object.keys(S.set.demoBudgets || {}).forEach(function (id) { var c = S.catById.get(id); if (c) { c.budget = S.set.demoBudgets[id]; cats.push(c); } });
      S.set.demo = false; S.set.demoBudgets = null;
      reindex();
      persist({ del: { tx: txIds, commits: cmIds, seen: seenIds }, put: { cats: cats, kv: [{ k: 'settings', v: S.set }] } }).then(function () { render(); toast('Demo data cleared'); });
    });
  }

  /* ---------- الأحداث ---------- */
  var ACT = {
    'sheet-close': function () { closeSheet(); },
    'theme-toggle': function () { S.set.theme = isDark() ? 'light' : 'dark'; applyTheme(true); saveSettings(); render(); },
    'theme-set': function (el) { S.set.theme = el.getAttribute('data-v'); applyTheme(true); saveSettings(); render(); },
    sync: function () { closeSheet(); startSync(); },
    paste: openPaste,
    'paste-clip': function () {
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then(function (t) { $('#paste-t').value = t; if (t.trim()) parsePaste(); }).catch(function () { toast('Allow clipboard access, or paste manually', 'err'); });
      } else toast('Paste manually into the box', 'err');
    },
    'paste-parse': parsePaste,
    'paste-commit': commitPaste,
    'tx-new': function () { openTxForm(null); },
    'tx-open': function (el) { var t = S.txById.get(el.getAttribute('data-id')); if (t) openTxForm(t); },
    'tx-save': function (el) { saveTxForm(el.getAttribute('data-approve') === '1'); },
    'tx-del': function (el) { deleteTx(el.getAttribute('data-id')); },
    'f-ttype': function (el) {
      var v = el.getAttribute('data-v');
      S.form.type = v;
      if (catType(S.form.cat) !== v) S.form.cat = defaultCat(v);
      $$('[data-act="f-ttype"]').forEach(function (b) { var on = b.getAttribute('data-v') === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
      $('#f-cats').innerHTML = catChips(v, S.form.cat);
    },
    'f-pick': function (el) {
      S.form.cat = el.getAttribute('data-cat');
      $$('.catopt').forEach(function (b) { var on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    },
    fab: function () {
      if (S.ui.view === 'commits') { openCmForm(null); return; }
      openSheet('Add', '<div class="group">' + item(I.sync, 'Sync messages file', 'bank_sms.txt from Shortcuts', 'sync') + item(I.clip, 'Paste messages', 'One or more messages', 'paste') +
        item(I.edit, 'Add manually', 'Cash or anything without a message', 'tx-new') + item(I.cal, 'Monthly bill', 'Rent, loan, bill, subscription', 'cm-new') + '</div>');
    },
    'p-prev': function () { S.ui.pOff--; S.ui.barSel = null; S.ui.donutSel = null; render(); },
    'p-next': function () { if (S.ui.pOff < 0) { S.ui.pOff++; S.ui.barSel = null; S.ui.donutSel = null; render(); } },
    'go-review': function () { closeSheet(); S.ui.f = { period: 'current', cat: 'all', type: 'review', q: '' }; S.ui.limit = 150; location.hash = '#tx'; route(); },
    'go-tx-period': function (el, ev) {
      ev.preventDefault();
      var p = periodShift(periodOf(Date.now()), S.ui.pOff);
      S.ui.f = { period: S.ui.pOff === 0 ? 'current' : p.key, cat: 'all', type: 'expense', q: '' };
      location.hash = '#tx';
    },
    'donut-sel': function (el) { var id = el.getAttribute('data-id'); S.ui.donutSel = S.ui.donutSel === id ? null : id; render(); },
    'donut-go': function (el) {
      var p = periodShift(periodOf(Date.now()), S.ui.pOff);
      S.ui.f = { period: S.ui.pOff === 0 ? 'current' : p.key, cat: el.getAttribute('data-id'), type: 'all', q: '' };
      S.ui.donutSel = null;
      location.hash = '#tx';
    },
    'bar-sel': function (el) { S.ui.barSel = +el.getAttribute('data-i'); render(); },
    'merchant-go': function (el) {
      var p = periodShift(periodOf(Date.now()), S.ui.pOff);
      S.ui.f = { period: S.ui.pOff === 0 ? 'current' : p.key, cat: 'all', type: 'all', q: el.getAttribute('data-q') };
      location.hash = '#tx';
    },
    'f-type': function (el) { S.ui.f.type = el.getAttribute('data-v'); S.ui.limit = 150; $$('[data-act="f-type"]').forEach(function (b) { b.classList.toggle('on', b === el); }); updateTxList(); },
    more: function () { S.ui.limit += 200; updateTxList(); },
    'cm-new': function () { openCmForm(null); },
    'cm-open': function (el) { var c = S.commits.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (c) openCmForm(c); },
    'cm-save': function (el) { saveCm(el.getAttribute('data-id')); },
    'cm-del': function (el) { delCm(el.getAttribute('data-id')); },
    'cm-mark': function (el) { markCm(el.getAttribute('data-id'), el.getAttribute('data-v'), el.getAttribute('data-k')); },
    'cal-m': function (el) { calGo(+el.getAttribute('data-v')); },
    'cm-img': function () { $('#f-icon').value = ''; $('#f-icon').click(); },
    'cm-img-del': function () { if (S.form) S.form.img = ''; cmIconPreview(); },
    'test-msg': testMessage,
    'cat-open': function (el) { var c = S.catById.get(el.getAttribute('data-id')); if (c) openCatForm(c); },
    'cat-new': function () { openCatForm(null); },
    'cat-save': saveCat,
    'cat-del': function (el) { delCat(el.getAttribute('data-id')); },
    'cat-color': function (el) { S.form.color = el.getAttribute('data-v'); $$('.sw').forEach(function (b) { b.classList.toggle('on', b === el); }); },
    'cat-type': function (el) {
      S.form.ctype = el.getAttribute('data-v');
      $$('[data-act="cat-type"]').forEach(function (b) { b.classList.toggle('on', b === el); });
      $('#k-bud-f').hidden = S.form.ctype === 'income';
    },
    'rule-add': addRule,
    'rule-tab': function (el) { S.ui.ruleTab = el.getAttribute('data-v'); render(); },
    'rule-del': function (el) {
      var id = el.getAttribute('data-id');
      S.rules = S.rules.filter(function (r) { return r.id !== id; });
      reindex(); persist({ del: { rules: [id] } }); render(); toast('Rule deleted');
    },
    'rules-apply': applyRules,
    'rules-reset': function () {
      confirmDlg('Restore built-in rules?', 'Built-in rules go back to their original state. Your custom rules aren’t affected.', 'Restore').then(function (ok) {
        if (!ok) return;
        var del = S.rules.filter(function (r) { return r.sys; }).map(function (r) { return r.id; });
        S.rules = S.rules.filter(function (r) { return !r.sys; });
        persist({ del: { rules: del } }).then(seedRules).then(function () { reindex(); render(); toast('Built-in rules restored'); });
      });
    },
    'export-json': exportJSON,
    'import-json': function () { var i = $('#f-backup'); i.value = ''; i.click(); },
    'export-csv': exportCSV,
    'file-share': doShare,
    'file-down': doDownload,
    'demo-load': function () { loadDemo(); },
    'demo-clear': clearDemo,
    wipe: wipeAll,
    'hide-install': function () { S.set.hideInstall = true; saveSettings(); render(); }
  };
  document.addEventListener('click', function (ev) {
    var hp = ev.target.closest && ev.target.closest('.btn.pri, .seg button, .chip, .catopt, .nav a, .fab, .sync-btn, [data-act="theme-toggle"], .pn, .legend button, [data-act="bar-sel"]');
    if (hp) haptic();
    var navA = ev.target.closest && ev.target.closest('.nav a');
    if (navA && navA.getAttribute('href') === '#' + S.ui.view) { ev.preventDefault(); window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' }); return; }
    var el = ev.target.closest('[data-act]');
    if (!el) return;
    var a = el.getAttribute('data-act');
    if (a === 'rule-on') return;
    if (ACT[a]) {
      if (el.tagName === 'BUTTON' || el.tagName === 'rect' || el.classList.contains('scrim')) ev.preventDefault();
      ACT[a](el, ev);
    }
  });
  document.addEventListener('input', function (ev) {
    var id = ev.target.id;
    if (id === 'c-name' && S.form && !S.form.img) cmIconPreview();
    if (id === 'q') { S.ui.f.q = ev.target.value; S.ui.limit = 150; updateTxList(); }
    else if (id === 'rule-q') { S.ui.ruleQ = ev.target.value; var rl = $('#rule-list'); if (rl) rl.innerHTML = ruleListHTML(); }
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target, id = t.id;
    if (hapEl && hapEl.contains(t)) return;
    if (t.type === 'checkbox') haptic();
    if (id === 'f-period') { S.ui.f.period = t.value; S.ui.limit = 150; updateTxList(); }
    else if (id === 'f-cat') { S.ui.f.cat = t.value; S.ui.limit = 150; updateTxList(); }
    else if (id === 'f-sync') onSyncFile(t.files && t.files[0]);
    else if (id === 'cm-sort') { S.ui.cmSort = t.value; var bb = $('#bills-body'); if (bb) bb.innerHTML = billsBody(S.ui.calM); }
    else if (id === 'c-cat' && S.form && !S.form.img) cmIconPreview();
    else if (id === 'f-icon') { if (t.files && t.files[0]) loadIcon(t.files[0]); }
    else if (id === 'f-backup') { if (t.files && t.files[0]) importJSON(t.files[0]); }
    else if (id === 's-day') { S.set.salaryDay = +t.value; invalidate(); saveSettings(); toast('Pay month now starts on day ' + t.value); }
    else if (id === 's-inc') {
      var ei = parseAmt(t.value); S.set.expIncome = ei > 0 ? ei : 0; saveSettings();
      t.value = S.set.expIncome || '';
      toast(S.set.expIncome ? 'Expected income saved: ' + nf0.format(S.set.expIncome) + ' SAR' : 'Expected income removed');
    }
    else if (id === 's-early') { S.set.earlySalary = t.checked; invalidate(); saveSettings(); }
    else if (id === 's-names') {
      S.set.myNames = t.value.trim(); saveSettings();
      toast('Names saved. They apply to new messages');
    }
    else if (t.getAttribute && t.getAttribute('data-act') === 'rule-on') {
      var r = S.rules.filter(function (x) { return x.id === t.getAttribute('data-id'); })[0];
      if (r) { r.on = t.checked; reindex(); persist({ put: { rules: [r] } }); }
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { var d = $('.dlg-wrap'); if (d) { d.click(); return; } if (sheetStack.length) closeSheet(); }
  });
  window.addEventListener('hashchange', route);

  /* ---------- التشغيل ---------- */
  function injectManifest() {
    if (isIOS) return;
    try {
      var base = location.href.split('#')[0].split('?')[0], scope = base.replace(/[^\/]*$/, '');
      var icon = $('link[rel="apple-touch-icon"]').href;
      var m = { name: 'Halala', short_name: 'Halala', lang: 'en', dir: 'ltr', start_url: base, scope: scope, display: 'standalone', background_color: '#000000', theme_color: '#000000', icons: [{ src: icon, sizes: '180x180', type: 'image/png' }] };
      var l = document.createElement('link');
      l.rel = 'manifest';
      l.href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/manifest+json' }));
      document.head.appendChild(l);
    } catch (e) { /* اختياري */ }
  }
  function boot() {
    try { var lt = localStorage.getItem('flousi-th'); if (lt === 'light' || lt === 'dark' || lt === 'auto') S.set.theme = lt; } catch (e) { /* */ }
    applyTheme();
    DB.open().then(loadAll).then(function () {
      applyTheme();
      route();
      animateView('fade');
      updateMiniBar();
      if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
        navigator.serviceWorker.register('sw.js').catch(function () { /* يشتغل بدون */ });
      }
      injectManifest();
      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persisted().then(function (p) { return p || navigator.storage.persist(); }).then(function (p) { S.persisted = !!p; }).catch(function () { /* */ });
      }
    }).catch(function (e) {
      console.error(e);
      $('#view').innerHTML = '<div class="panel empty" style="margin-top:20px">Couldn’t open storage in this browser: ' + esc(e && e.message ? e.message : String(e)) + '<br>If you’re in Private Browsing, open it in a normal window.</div>';
    });
  }
  window.__flousi = { S: S, importEntries: importEntries, periodOf: periodOf, stats: stats, commitStatus: commitStatus };
  boot();
})();
