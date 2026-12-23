/* =====================================================================
   محلل رسائل البنوك السعودية — دوال صافية بدون واجهة
   ===================================================================== */
var Parser = (function () {
  'use strict';
  var DAY = 86400000;

  /* ---------- تطبيع النص ---------- */
  function normDigits(s) {
    return String(s == null ? '' : s)
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x6F0); })
      .replace(/٫/g, '.')
      .replace(/٬/g, ',');
  }
  function clean(s) {
    return normDigits(s)
      .replace(/[​-‏‪-‮⁦-⁩؜﻿]/g, '')
      .replace(/[    ]/g, ' ')
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .trim();
  }
  function fold(s) {
    return clean(s).toLowerCase()
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[آأإٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/ڤ/g, 'ف')
      .replace(/پ/g, 'ب')
      .replace(/چ/g, 'ج')
      .replace(/گ/g, 'ك');
  }
  // اسم التاجر بصيغة موحدة للمطابقة: حروف فقط
  function norm(s) {
    return fold(s).replace(/[^a-zء-ي]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }

  /* ---------- مطابقة الكلمات المفتاحية ---------- */
  var AR = 'ء-ي';
  function mkList(arr) {
    return arr.map(function (k) {
      var mode = 'sub';
      if (k.charAt(0) === '~') { mode = 'raw'; k = k.slice(1); }
      else if (k.charAt(0) === '=') { mode = 'word'; k = k.slice(1); }
      var f = fold(k);
      var latin = /[a-z]/.test(f) && !new RegExp('[' + AR + ']').test(f);
      var re = null;
      if (mode === 'raw') re = null;
      else if (latin) re = new RegExp('(^|[^a-z0-9])' + esc(f) + '(?=$|[^a-z0-9])');
      else if (mode === 'word') re = new RegExp('(^|[^' + AR + '])(?:ال|و|ب|ل)?' + esc(f) + '(?=$|[^' + AR + '])');
      return { f: f, re: re };
    });
  }
  function has(tf, list) {
    for (var i = 0; i < list.length; i++) {
      var k = list[i];
      if (k.re ? k.re.test(tf) : tf.indexOf(k.f) >= 0) return k.f;
    }
    return null;
  }

  var K = {
    otp: mkList(['رمز التحقق', 'رمز تحقق', 'رمز التفعيل', 'رمز الدخول', 'رمز التأكيد', 'رمز الأمان', 'الرمز السري المؤقت', 'رمز سري مؤقت',
      'كلمة المرور المؤقتة', 'كلمة المرور لمرة واحدة', 'كلمة مرور لمرة واحدة', 'رمز لمرة واحدة', 'كود التحقق', 'كود التفعيل',
      'otp', 'one time password', 'one-time password', 'verification code', 'activation code', 'authentication code', 'security code', 'passcode']),
    noShare: mkList(['لا تشارك', 'لاتشارك', 'لا تعطي', 'لا تفصح', 'do not share', "don't share", 'never share']),
    declined: mkList(['مرفوضة', 'مرفوض', 'تم رفض', 'رفض العملية', '=رفضت', 'لم تنجح', 'غير ناجحة', '=فشلت', 'فشل العملية', 'فشل الدفع',
      'رصيد غير كاف', 'رصيدك غير كاف', 'عدم كفاية', 'declined', 'rejected', 'unsuccessful', 'not successful', 'insufficient', 'failed']),
    promo: mkList(['=عرض', '=العرض', '=عروض', '=العروض', '=بعرض', 'استمتع', '=احصل', 'احصلوا', 'سارع', 'لفترة محدودة', '=فرصة', '=اربح', 'مسابقة',
      'بدون رسوم', 'تمويل شخصي', 'تمويل عقاري', '=قرض', 'اشترك الآن', 'زوروا', 'تابعونا', 'إلغاء الاشتراك', 'نقاط المكافآت', 'حمّل التطبيق',
      'offer', 'offers', 'promo', 'promotion', 'limited time', 'enjoy', 'apply now', 'win', 'discount', 'unsubscribe', '~http', '~www.', '~%']),
    internal: mkList(['بين حساباتك', 'بين حساباتي', 'بين الحسابات الخاصة', 'حساباتك الخاصة', 'لحسابك الآخر', 'إلى حسابك الآخر', 'الى حسابك الاخر',
      'سداد بطاقة ائتمانية', 'سداد البطاقة الائتمانية', 'سداد بطاقتك الائتمانية', 'سداد مستحقات البطاقة', 'تسديد البطاقة', 'تسديد بطاقة',
      'سداد البطاقة', 'تغذية بطاقة', 'تغذية البطاقة', 'شحن بطاقة', 'own account', 'own accounts', 'between your accounts', 'between accounts',
      'credit card payment', 'card repayment', 'card payment received', 'payment to your credit card']),
    refund: mkList(['استرداد', 'استرجاع', 'مسترد', 'مرتجع', 'عكس عملية', 'عكس قيد', 'عكس مبلغ', 'refund', 'refunded', 'reversal', 'reversed', 'chargeback']),
    salary: mkList(['=راتب', '=رواتب', '=راتبك', '=الرواتب', 'salary', 'payroll', 'wages']),
    bonus: mkList(['حوافز', '=حافز', 'مكافأة', 'مكافآت', 'مكافاة', 'بونص', 'عمولة مبيعات', '=عمولات', 'bonus', 'incentive', 'incentives', 'commission', 'commissions']),
    incoming: mkList(['حوالة واردة', 'واردة', 'تحويل وارد', 'وارد من', 'استلام حوالة', 'استلمت', 'تم استلام', 'وصلتك', 'incoming', 'received',
      'transfer received', 'inward', 'credited to your', 'has been credited', 'you have received']),
    outgoing: mkList(['حوالة صادرة', 'صادرة', 'تحويل صادر', 'تحويل الى', 'تحويل إلى', 'حوالة الى', 'حوالة إلى', 'تحويل لـ', 'outgoing',
      'transfer to', 'transferred to', 'sent to', 'remittance', 'send money']),
    purchase: mkList(['شراء', 'مشتريات', 'نقاط البيع', 'نقطة بيع', 'نقاط بيع', 'pos', 'purchase', 'purchases', 'e-commerce', 'ecommerce',
      'online purchase', 'apple pay', 'ابل باي', 'مدى أثير', 'contactless', 'spent', 'paid at', 'payment at', 'دفع لدى', 'دفعت', 'اشتراك']),
    withdraw: mkList(['=سحب', 'سحب نقدي', 'صراف', 'atm', 'withdrawal', 'withdrawn', 'cash withdrawal']),
    bill: mkList(['سداد فاتورة', '=سداد', 'فاتورة', 'فواتير', 'المفوتر', 'مفوتر', 'فوترة', 'sadad', 'bill payment', 'bill', 'payment', 'مدفوعات', 'دفع فاتورة']),
    debit: mkList(['تم خصم', 'خصم مبلغ', 'خصم من', '=مدين', 'debited', 'debit transaction', 'debit alert', 'charged', 'deducted']),
    deposit: mkList(['إيداع', 'ايداع', '=أودع', '=دائن', 'deposit', 'deposited', 'credited', 'credit alert', 'credit transaction', 'cash deposit', 'cashback', 'كاش باك'])
  };

  /* ---------- البنوك ---------- */
  var BANKS = [
    ['Al Rajhi', /rajhi|راجحي/i, /rajhi|الراجحي|مصرف الراجحي/i],
    ['SNB', /snb|ahli|اهلي|أهلي|ncb/i, /\bsnb\b|البنك الأهلي|البنك الاهلي|al ?ahli/i],
    ['Riyad Bank', /riyad|الرياض/i, /riyad ?bank|بنك الرياض/i],
    ['Alinma', /inma|انماء|إنماء/i, /alinma|مصرف الإنماء|مصرف الانماء|بنك الإنماء/i],
    ['STC Bank', /stc ?bank|stcbank|stc ?pay|stcpay/i, /stc ?bank|stc ?pay/i],
    ['SAB', /\bsabb?\b|^ساب$/i, /\bsabb?\b|بنك ساب|البنك السعودي البريطاني/i],
    ['ANB', /\banb\b|arab national|العربي/i, /\banb\b|البنك العربي الوطني/i],
    ['BSF', /\bbsf\b|fransi|الفرنسي/i, /\bbsf\b|البنك السعودي الفرنسي|banque saudi fransi/i],
    ['Albilad', /bilad|البلاد/i, /albilad|بنك البلاد/i],
    ['Bank AlJazira', /jazira|الجزيرة/i, /aljazira|بنك الجزيرة/i],
    ['D360', /d360/i, /d360/i],
    ['urpay', /urpay/i, /urpay/i],
    ['tiqmo', /tiqmo/i, /tiqmo/i]
  ];
  function detectBank(sender, text) {
    var i, s = clean(sender || '');
    if (s) for (i = 0; i < BANKS.length; i++) if (BANKS[i][1].test(s)) return BANKS[i][0];
    var t = clean(text || '');
    for (i = 0; i < BANKS.length; i++) if (BANKS[i][2].test(t)) return BANKS[i][0];
    return s && s.length <= 24 ? s : '';
  }

  /* ---------- المبالغ ---------- */
  var CURS = [
    ['SAR', 'sar|s\\.r\\.?|sr|ر\\.\\s?س\\.?|ر\\s?س(?![ء-ي])|ريال(?:ات|اً|ا)?(?:\\s?سعودي)?|﷼|⃁'],
    ['USD', 'usd|us\\$|\\$|دولار(?:\\s?امريكي|\\s?أمريكي)?'],
    ['EUR', 'eur|€|يورو'],
    ['GBP', 'gbp|£|جنيه\\s?استرليني'],
    ['AED', 'aed|د\\.\\s?إ\\.?|درهم(?:\\s?اماراتي)?'],
    ['KWD', 'kwd|د\\.\\s?ك\\.?|دينار\\s?كويتي'],
    ['BHD', 'bhd'], ['QAR', 'qar'], ['OMR', 'omr'], ['EGP', 'egp|ج\\.\\s?م\\.?'], ['JOD', 'jod'], ['TRY', 'try'],
    ['INR', 'inr|₹'], ['CNY', 'cny'], ['JPY', 'jpy|¥']
  ];
  var CUR_ALL = CURS.map(function (c) { return c[1]; }).join('|');
  var CUR_ONE = CURS.map(function (c) { return [c[0], new RegExp('^(?:' + c[1] + ')$', 'i')]; });
  var NUM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:[.,]\\d{1,3})?)';
  var RE_CUR_NUM = new RegExp('(' + CUR_ALL + ')\\s*[:：]?\\s*' + NUM, 'gi');
  var RE_NUM_CUR = new RegExp(NUM + '\\s*(' + CUR_ALL + ')', 'gi');
  var RE_LBL_NUM = /(?:مبلغ|المبلغ|بمبلغ|بقيم[ةه]|القيم[ةه]|قيم[ةه]|amount|amt|value|total)\s*[:：]?\s*(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d{1,3})?)/gi;
  var RE_LIMIT = /(الحد|حد\s|limit)/i;
  var RE_BAL = /(رصيد|الرصيد|المتبقي|المتاح|balance|\bbal\b|available|\bavl\b)/i;
  var RE_FEE = /(رسوم|رسم\s|\bfees?\b|\bvat\b|ضريب|عمول|charges)/i;
  var RE_AMTLBL = /(مبلغ|بمبلغ|بقيم|قيم[ةه]|amount|\bamt\b|value|\bof\s*$|purchase\s*$|شراء\s*$|\bبـ?\s*$|for\s*$)/i;
  var FX = { USD: 3.75 };

  function curCode(tok) {
    var t = tok.trim();
    for (var i = 0; i < CUR_ONE.length; i++) if (CUR_ONE[i][1].test(t)) return CUR_ONE[i][0];
    return 'SAR';
  }
  function parseNum(s) {
    s = String(s).replace(/\s/g, '');
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return parseFloat(s.replace(/,/g, ''));
    if (/^\d+,\d{1,2}$/.test(s)) return parseFloat(s.replace(',', '.'));
    var v = parseFloat(s.replace(/,/g, ''));
    return isNaN(v) ? null : v;
  }
  function preText(t, start) {
    var ls = t.lastIndexOf('\n', start - 1) + 1;
    var pre = t.slice(Math.max(ls, start - 34), start);
    // نقص النص بعد آخر فاصل جملة
    var cut = Math.max(pre.lastIndexOf('،'), pre.lastIndexOf('؛'), pre.lastIndexOf(';'), pre.lastIndexOf('|'), pre.lastIndexOf('. '));
    if (cut >= 0) pre = pre.slice(cut + 1);
    return pre;
  }
  function isLatinLetter(c) { return !!c && /[a-z]/i.test(c); }

  function findAmounts(t) {
    var out = [], m;
    function push(start, end, numStr, curTok, kind) {
      for (var i = 0; i < out.length; i++) {
        if (start < out[i].end && end > out[i].start) return; // تداخل
      }
      var v = parseNum(numStr);
      if (v == null || v <= 0) return;
      out.push({ start: start, end: end, value: v, cur: curTok ? curCode(curTok) : 'SAR', hasCur: !!curTok, kind: kind });
    }
    RE_CUR_NUM.lastIndex = 0;
    while ((m = RE_CUR_NUM.exec(t))) {
      var tok = m[1];
      if (/^[a-z]/i.test(tok) && isLatinLetter(t.charAt(m.index - 1))) continue;
      push(m.index, m.index + m[0].length, m[2], tok, 'cn');
    }
    RE_NUM_CUR.lastIndex = 0;
    while ((m = RE_NUM_CUR.exec(t))) {
      var before = t.charAt(m.index - 1);
      if (/[*•xX\d]/.test(before)) continue; // جزء من رقم بطاقة
      var tok2 = m[2];
      if (/[a-z]$/i.test(tok2) && isLatinLetter(t.charAt(m.index + m[0].length))) continue;
      push(m.index, m.index + m[0].length, m[1], tok2, 'nc');
    }
    if (!out.length) {
      RE_LBL_NUM.lastIndex = 0;
      while ((m = RE_LBL_NUM.exec(t))) {
        var numStart = m.index + m[0].length - m[1].length;
        var after = t.slice(m.index + m[0].length, m.index + m[0].length + 2);
        if (/^[\/\-:]\d/.test(after)) continue; // تاريخ أو وقت
        push(numStart, m.index + m[0].length, m[1], null, 'lbl');
      }
    }
    out.sort(function (a, b) { return a.start - b.start; });
    out.forEach(function (a) {
      var pre = preText(t, a.start);
      a.pre = pre;
      a.role = RE_LIMIT.test(pre) ? 'limit' : RE_BAL.test(pre) ? 'balance' : RE_FEE.test(pre) ? 'fee' : 'main';
      a.labeled = a.kind === 'lbl' || RE_AMTLBL.test(pre);
    });
    return out;
  }
  function pickAmount(list) {
    var mains = list.filter(function (a) { return a.role === 'main'; });
    var bal = list.filter(function (a) { return a.role === 'balance' && (a.cur === 'SAR'); })[0] || null;
    if (!mains.length) return { main: null, balance: bal, multi: false };
    var pick = mains.filter(function (a) { return a.cur === 'SAR' && a.labeled; })[0] ||
      mains.filter(function (a) { return a.cur === 'SAR' && a.hasCur; })[0] ||
      mains.filter(function (a) { return a.labeled; })[0] || mains[0];
    var multi = false;
    if (!pick.labeled) {
      var vals = {};
      mains.forEach(function (a) { if (a.cur === pick.cur) vals[a.value] = 1; });
      multi = Object.keys(vals).length > 1;
    }
    return { main: pick, balance: bal, multi: multi };
  }

  /* ---------- البطاقة ---------- */
  function extractCard(t) {
    var m;
    m = t.match(/(?:\*{1,}|[xX•●]{2,})\s?(\d{4})(?![\d\/\-.:])/);
    if (m) return m[1];
    m = t.match(/(^|[^\d])(\d{4})\s?\*{1,}/);
    if (m) return m[2];
    m = t.match(/(?:card|بطاق[ةه]|البطاق[ةه]|ending(?:\s+(?:with|in))?|المنتهي[ةه]\s*ب?ـ?|منتهي[ةه]\s*ب?ـ?)\s*[^\d\n]{0,20}?(\d{4})(?![\d\/\-.:])/i);
    if (m) return m[1];
    m = t.match(/(?:حساب|الحساب|حسابك|account|acc|a\/c|من|الى|إلى|to|from)\s*[:\-]?\s*(?:رقم\s*)?\**\s?(\d{4})(?![\d\/\-.:,])/i);
    if (m) return m[1];
    return '';
  }

  /* ---------- التاريخ ---------- */
  var MONTHS = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
    aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
  };
  [['يناير', 1], ['فبراير', 2], ['مارس', 3], ['أبريل', 4], ['ابريل', 4], ['إبريل', 4], ['مايو', 5], ['يونيو', 6], ['يونيه', 6], ['يوليو', 7], ['يوليه', 7],
    ['أغسطس', 8], ['سبتمبر', 9], ['أكتوبر', 10], ['نوفمبر', 11], ['ديسمبر', 12], ['كانون الثاني', 1], ['شباط', 2], ['آذار', 3], ['نيسان', 4],
    ['أيار', 5], ['حزيران', 6], ['تموز', 7], ['آب', 8], ['أيلول', 9], ['تشرين الأول', 10], ['تشرين الثاني', 11], ['كانون الأول', 12]
  ].forEach(function (p) { MONTHS[fold(p[0])] = p[1]; });
  var HMONTHS = {};
  [['محرم', 1], ['صفر', 2], ['ربيع الأول', 3], ['ربيع الآخر', 4], ['ربيع الثاني', 4], ['جمادى الأولى', 5], ['جمادى الأول', 5], ['جمادى الآخرة', 6],
    ['جمادى الثانية', 6], ['جمادى الآخر', 6], ['رجب', 7], ['شعبان', 8], ['رمضان', 9], ['شوال', 10], ['ذو القعدة', 11], ['ذي القعدة', 11],
    ['ذو الحجة', 12], ['ذي الحجة', 12]].forEach(function (p) { HMONTHS[fold(p[0])] = p[1]; });
  var MON_ALT = Object.keys(MONTHS).sort(function (a, b) { return b.length - a.length; }).map(esc).join('|');
  var HMON_ALT = Object.keys(HMONTHS).sort(function (a, b) { return b.length - a.length; }).map(esc).join('|');
  var RE_TIME = /(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(am|pm|a\.m\.|p\.m\.|ص|م|صباحا|مساء|مساءا)(?![ء-يa-z]))?/i;
  var RE_YMD = /(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/;
  var RE_DMY4 = /(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/;
  var RE_XY2 = /(^|[^\d])(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2})(?![\d:])/;
  var RE_DMONY = new RegExp('(\\d{1,2})\\s*(' + MON_ALT + ')\\.?[\\s,،]*(\\d{4})', 'i');
  var RE_MONDY = new RegExp('(' + MON_ALT + ')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})', 'i');
  var RE_HIJRI = new RegExp('(\\d{1,2})\\s*(' + HMON_ALT + ')[\\s,،]*(\\d{4})', 'i');

  function hijriToGreg(hy, hm, hd) {
    try {
      var fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' });
      var approx = Date.UTC(622, 6, 19) + Math.round(((hy - 1) * 354.36707 + (hm - 1) * 29.530589 + (hd - 1)) * DAY);
      for (var i = 0; i <= 70; i++) {
        for (var s = -1; s <= 1; s += 2) {
          var t = approx + s * i * DAY, y = 0, mo = 0, d = 0;
          fmt.formatToParts(new Date(t)).forEach(function (p) {
            if (p.type === 'year') y = parseInt(p.value, 10);
            else if (p.type === 'month') mo = parseInt(p.value, 10);
            else if (p.type === 'day') d = parseInt(p.value, 10);
          });
          if (y === hy && mo === hm && d === hd) {
            var g = new Date(t);
            return [g.getUTCFullYear(), g.getUTCMonth() + 1, g.getUTCDate()];
          }
          if (i === 0) break;
        }
      }
    } catch (e) { /* المتصفح لا يدعم التقويم */ }
    return null;
  }
  function validYMD(y, m, d) { return y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31; }
  function mk(y, m, d, tm) {
    var h = 0, mi = 0, se = 0;
    if (tm) { h = tm[0]; mi = tm[1]; se = tm[2]; }
    return new Date(y, m - 1, d, h, mi, se).getTime();
  }
  function readTime(s) {
    var m = s.match(RE_TIME);
    if (!m) return null;
    var h = +m[1], mi = +m[2], se = m[3] ? +m[3] : 0, ap = (m[4] || '').toLowerCase();
    if (h > 23 || mi > 59) return null;
    var pm = /^(pm|p\.m\.|م|مساء|مساءا)$/.test(ap), am = /^(am|a\.m\.|ص|صباحا)$/.test(ap);
    if (pm && h < 12) h += 12;
    if (am && h === 12) h = 0;
    return [h, mi, se];
  }
  // يبحث عن تاريخ داخل نص حر — يرجع {t, hasTime} أو null
  function findDate(s, ref) {
    ref = ref || Date.now();
    var f = fold(s), m, ymd = null, rest = f;
    if ((m = f.match(RE_HIJRI))) {
      var g = hijriToGreg(+m[3], HMONTHS[m[2]], +m[1]);
      if (g) { ymd = g; rest = f.slice(m.index + m[0].length); }
    }
    if (!ymd && (m = f.match(RE_YMD))) {
      var Y = +m[1], M = +m[2], D = +m[3];
      if (Y >= 1350 && Y <= 1500) { var g2 = hijriToGreg(Y, M, D); if (g2) ymd = g2; }
      else if (validYMD(Y, M, D)) ymd = [Y, M, D];
      if (ymd) rest = f.slice(m.index + m[0].length);
    }
    if (!ymd && (m = f.match(RE_DMY4))) {
      var a = +m[1], b = +m[2], y4 = +m[3];
      if (y4 >= 1350 && y4 <= 1500) { var g3 = hijriToGreg(y4, b, a); if (g3) ymd = g3; }
      else if (b > 12 && a <= 12) ymd = [y4, a, b];
      else if (validYMD(y4, b, a)) ymd = [y4, b, a];
      if (ymd) rest = f.slice(m.index + m[0].length);
    }
    if (!ymd && (m = f.match(RE_DMONY))) {
      if (validYMD(+m[3], MONTHS[m[2]], +m[1])) { ymd = [+m[3], MONTHS[m[2]], +m[1]]; rest = f.slice(m.index + m[0].length); }
    }
    if (!ymd && (m = f.match(RE_MONDY))) {
      if (validYMD(+m[3], MONTHS[m[1]], +m[2])) { ymd = [+m[3], MONTHS[m[1]], +m[2]]; rest = f.slice(m.index + m[0].length); }
    }
    if (!ymd && (m = f.match(RE_XY2))) {
      var p = +m[2], q = +m[3], r = +m[4];
      var cands = [];
      if (validYMD(2000 + p, q, r)) cands.push([2000 + p, q, r]); // YY-MM-DD
      if (validYMD(2000 + r, q, p)) cands.push([2000 + r, q, p]); // DD-MM-YY
      var best = null, bestDiff = Infinity;
      cands.forEach(function (c) {
        var t = mk(c[0], c[1], c[2]);
        if (t > ref + DAY) return;
        var diff = Math.abs(ref - t);
        if (diff < bestDiff) { bestDiff = diff; best = c; }
      });
      if (best) { ymd = best; rest = f.slice(m.index + m[0].length); }
    }
    var tm = readTime(rest) || (ymd ? null : readTime(f));
    if (!tm && ymd) tm = readTime(f);
    if (ymd) return { t: mk(ymd[0], ymd[1], ymd[2], tm), hasTime: !!tm };
    if (tm) {
      var d0 = new Date(ref);
      var t0 = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), tm[0], tm[1], tm[2]).getTime();
      if (t0 > ref + 10 * 60000) t0 -= DAY;
      return { t: t0, hasTime: true, timeOnly: true };
    }
    return null;
  }
  // تاريخ سطر DATE في ملف الاختصارات
  function parseDate(s, ref) {
    s = clean(s);
    if (!s) return null;
    if (/^\d{10}$/.test(s)) return +s * 1000;
    if (/^\d{13}$/.test(s)) return +s;
    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?(?:[.,]\d+)?\s*(z|[+\-]\d{2}:?\d{2})?$/i);
    if (m) {
      var Y = +m[1], M = +m[2], D = +m[3], h = +m[4], mi = +m[5], se = m[6] ? +m[6] : 0, tz = m[7];
      if (Y >= 1350 && Y <= 1500) {
        var g = hijriToGreg(Y, M, D);
        if (g) return new Date(g[0], g[1] - 1, g[2], h, mi, se).getTime();
      }
      if (tz) {
        var off = 0;
        if (tz.toLowerCase() !== 'z') {
          var sign = tz.charAt(0) === '-' ? -1 : 1, digits = tz.replace(/[^\d]/g, '');
          off = sign * (parseInt(digits.slice(0, 2), 10) * 60 + parseInt(digits.slice(2, 4) || '0', 10));
        }
        return Date.UTC(Y, M - 1, D, h, mi, se) - off * 60000;
      }
      return new Date(Y, M - 1, D, h, mi, se).getTime();
    }
    var r = findDate(s, ref);
    return r ? r.t : null;
  }

  /* ---------- التاجر أو الجهة ---------- */
  var LBL = {
    merchant: ['لدى', 'لدي', 'عند', 'التاجر', 'اسم التاجر', 'المتجر', 'نقطة البيع', 'merchant', 'merchant name', 'at', 'store'],
    from: ['من', 'المرسل', 'المحول', 'اسم المرسل', 'from', 'sender', 'by'],
    to: ['الى', 'إلى', 'إلي', 'الي', 'المستفيد', 'اسم المستفيد', 'المحول له', 'المحول إليه', 'to', 'beneficiary', 'recipient'],
    biller: ['المفوتر', 'اسم المفوتر', 'فوترة', 'الفوترة', 'الجهة', 'الخدمة', 'لصالح', 'biller', 'bill', 'service'],
    atm: ['مكان السحب', 'موقع الصراف', 'الصراف', 'الموقع', 'atm', 'location']
  };
  function lineLabelRe(labels) {
    var alt = labels.slice().sort(function (a, b) { return b.length - a.length; }).map(esc).join('|');
    return new RegExp('^\\s*(?:' + alt + ')\\s*[:：]\\s*(.+)$', 'gim');
  }
  var LRE = {};
  Object.keys(LBL).forEach(function (k) { LRE[k] = lineLabelRe(LBL[k]); });
  var STOP_AR = '(?:ب?بطاق[ةه]|ب?البطاق[ةه]|باستخدام|بواسط[ةه]|عبر|في\\s|بتاريخ|تاريخ|بمبلغ|بقيم[ةه]|المنتهي[ةه]|رصيد|الرصيد|رصيدك|المتاح|رقم|من\\s+حساب|لحساب|على\\s+حساب|وقت|الساع[ةه])';
  var STOP_EN = '(?:by|using|with|on|via|card|from\\s+(?:your|a\\/c|acc)|available|avl|balance|bal|ref|ending|at\\s+\\d)';
  var RE_INL_AR = new RegExp('(?:^|\\s)(لدى|لدي|عند|من|الى|إلى|لصالح)\\s+(.+?)(?=\\s+' + STOP_AR + '|\\s*[,،؛;]|\\.\\s|\\.?\\s*$|\\n)', 'g');
  var RE_INL_EN = new RegExp('(?:^|\\s)(at|from|to|for)\\s+(.+?)(?=\\s+' + STOP_EN + '\\b|\\s*[,;\\n]|\\.\\s|\\.?\\s*$)', 'gi');
  var BAD_START = /^(?:حساب|حسابك|حسابكم|الحساب|بطاق|البطاق|رقم|خلال|قبل|your|you|acc|account|a\/c|card|the account|رصيد|الرصيد|تاريخ|محفظتك|sar|sr|ر\.?\s?س|ريال)/i;

  function cleanMerchant(v) {
    if (!v) return '';
    v = String(v).replace(/\s+/g, ' ').trim();
    v = v.replace(/^[:\-–—]+\s*/, '');
    v = v.split(new RegExp('\\s+(?:ب?بطاق[ةه]|باستخدام|بواسط[ةه]|بتاريخ|بمبلغ|بقيم[ةه]|المنتهي[ةه]|الرصيد|رصيدك|on\\s+\\d|using\\b|via\\b|card\\b|balance\\b|avl\\b|available\\b)', 'i'))[0];
    v = v.replace(/\s+(?:في|on|at)\s+[\d\/\-:. ]+$/i, '');
    v = v.replace(/\s*\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}.*$/, '');
    v = v.replace(/[.,،؛;:]+$/, '').trim();
    if (!v || v.length < 2) return '';
    if (/^[\d\s*xX•#.\-\/:+]+$/.test(v)) return '';
    if (BAD_START.test(v)) return '';
    if (/^(?:sar|sr|usd)?\s*\d/i.test(v) && /\d{2,}/.test(v) && !/[a-zء-ي]{3,}/i.test(v)) return '';
    if (v.length > 48) v = v.slice(0, 48).trim();
    return v;
  }
  function fromLines(t, key) {
    var re = LRE[key], m;
    re.lastIndex = 0;
    while ((m = re.exec(t))) {
      var v = cleanMerchant(m[1]);
      if (v) return v;
    }
    return '';
  }
  function scanInline(re, t, words, lower) {
    var m;
    re.lastIndex = 0;
    while ((m = re.exec(t))) {
      var label = lower ? m[1].toLowerCase() : m[1];
      var ok = words.indexOf(label) >= 0;
      var v = ok ? cleanMerchant(m[2]) : '';
      if (v) return v;
      // نكمل البحث من بعد كلمة الوسم، عشان ما يضيع وسم داخل القيمة المرفوضة
      re.lastIndex = m.index + m[0].indexOf(m[1]) + m[1].length;
    }
    return '';
  }
  function inline(t, words) {
    return scanInline(RE_INL_AR, t, words, false) || scanInline(RE_INL_EN, t, words, true);
  }
  function extractMerchant(t, sub) {
    var v = '';
    switch (sub) {
      case 'outgoing':
        v = fromLines(t, 'to') || inline(t, ['الى', 'إلى', 'لصالح', 'to']);
        break;
      case 'incoming': case 'salary': case 'deposit':
        v = fromLines(t, 'from') || inline(t, ['من', 'from', 'by']);
        break;
      case 'bill':
        v = fromLines(t, 'biller') || fromLines(t, 'merchant') || fromLines(t, 'to') || inline(t, ['لصالح', 'لدى', 'عند', 'الى', 'إلى', 'to', 'for', 'at']);
        break;
      case 'withdraw':
        v = fromLines(t, 'atm');
        break;
      case 'internal':
        v = '';
        break;
      default:
        v = fromLines(t, 'merchant') || fromLines(t, 'from') || inline(t, ['لدى', 'لدي', 'عند', 'من', 'لصالح', 'at', 'from', 'for']);
    }
    return v;
  }

  /* ---------- القواعد والتصنيف ---------- */
  var DEFAULT_RULES = [
    // مطاعم وتوصيل
    ['هنقرستيشن', 'food'], ['هنقر ستيشن', 'food'], ['HUNGERSTATION', 'food'], ['HUNGER STATION', 'food'], ['جاهز', 'food'], ['JAHEZ', 'food'],
    ['مرسول', 'food'], ['MRSOOL', 'food'], ['تويو', 'food'], ['TOYOU', 'food'], ['THE CHEFZ', 'food'], ['CHEFZ', 'food'], ['ذا شفز', 'food'],
    ['KEETA', 'food'], ['كيتا', 'food'], ['CAREEM FOOD', 'food'], ['CAREEM NOW', 'food'], ['البيك', 'food'], ['ALBAIK', 'food'], ['AL BAIK', 'food'],
    ['كودو', 'food'], ['KUDU', 'food'], ['ماكدونالدز', 'food'], ['MCDONALDS', 'food'], ['MCDONALD', 'food'], ['KFC', 'food'], ['كنتاكي', 'food'],
    ['BURGER KING', 'food'], ['برجر كنج', 'food'], ['هرفي', 'food'], ['HERFY', 'food'], ['HARDEES', 'food'], ['هارديز', 'food'], ['SHAWARMER', 'food'],
    ['شاورمر', 'food'], ['MAESTRO PIZZA', 'food'], ['مايسترو', 'food'], ['DOMINOS', 'food'], ['دومينوز', 'food'], ['PIZZA HUT', 'food'], ['بيتزا هت', 'food'],
    ['PAPA JOHNS', 'food'], ['SUBWAY', 'food'], ['صب واي', 'food'], ['الطازج', 'food'], ['ALTAZAJ', 'food'], ['AL TAZAJ', 'food'], ['الرومانسية', 'food'],
    ['ROMANSIAH', 'food'], ['FIVE GUYS', 'food'], ['SHAKE SHACK', 'food'], ['قرية نجد', 'food'], ['NAJD VILLAGE', 'food'], ['ايس كريم', 'food'],
    ['BASKIN', 'food'], ['باسكن', 'food'], ['مطعم', 'food'], ['مطاعم', 'food'], ['RESTAURANT', 'food'], ['BURGER', 'food'], ['برجر', 'food'],
    ['PIZZA', 'food'], ['بيتزا', 'food'], ['SHAWARMA', 'food'], ['شاورما', 'food'], ['بوفية', 'food'], ['GRILL', 'food'], ['مشويات', 'food'], ['مندي', 'food'],
    // قهوة
    ['STARBUCKS', 'coffee'], ['ستاربكس', 'coffee'], ['DUNKIN', 'coffee'], ['دانكن', 'coffee'], ['TIM HORTONS', 'coffee'], ['تيم هورتنز', 'coffee'],
    ['BARNS', 'coffee'], ['بارنز', 'coffee'], ['DR CAFE', 'coffee'], ['دكتور كيف', 'coffee'], ['د كيف', 'coffee'], ['HALF MILLION', 'coffee'],
    ['نص مليون', 'coffee'], ['COSTA', 'coffee'], ['كوستا', 'coffee'], ['ARABICA', 'coffee'], ['OVERDOSE', 'coffee'], ['اوفر دوز', 'coffee'],
    ['BREW', 'coffee'], ['CAFE', 'coffee'], ['CAFFE', 'coffee'], ['COFFEE', 'coffee'], ['كافيه', 'coffee'], ['كوفي', 'coffee'], ['قهوة', 'coffee'],
    ['ROASTERY', 'coffee'], ['ROASTERS', 'coffee'], ['محمصة', 'coffee'], ['KYAN', 'coffee'],
    // بقالة
    ['PANDA', 'grocery'], ['بنده', 'grocery'], ['TAMIMI', 'grocery'], ['التميمي', 'grocery'], ['DANUBE', 'grocery'], ['الدانوب', 'grocery'],
    ['OTHAIM', 'grocery'], ['العثيم', 'grocery'], ['CARREFOUR', 'grocery'], ['كارفور', 'grocery'], ['LULU', 'grocery'], ['لولو', 'grocery'],
    ['NESTO', 'grocery'], ['نستو', 'grocery'], ['FARM SUPERSTORES', 'grocery'], ['اسواق المزرعة', 'grocery'], ['MANUEL', 'grocery'], ['مانويل', 'grocery'],
    ['BINDAWOOD', 'grocery'], ['بن داود', 'grocery'], ['NINJA', 'grocery'], ['نينجا', 'grocery'], ['NANA', 'grocery'], ['نعناع', 'grocery'],
    ['SUPERMARKET', 'grocery'], ['SUPER MARKET', 'grocery'], ['HYPERMARKET', 'grocery'], ['MINI MARKET', 'grocery'], ['سوبرماركت', 'grocery'],
    ['سوبر ماركت', 'grocery'], ['هايبر', 'grocery'], ['تموينات', 'grocery'], ['بقالة', 'grocery'], ['مخبز', 'grocery'], ['BAKERY', 'grocery'], ['ميني ماركت', 'grocery'],
    // بنزين ومواصلات
    ['ALDREES', 'transport'], ['AL DREES', 'transport'], ['الدريس', 'transport'], ['SASCO', 'transport'], ['ساسكو', 'transport'], ['=نفط', 'transport'],
    ['NAFT', 'transport'], ['PETROMIN', 'transport'], ['بترومين', 'transport'], ['محطة', 'transport'], ['بنزين', 'transport'], ['وقود', 'transport'],
    ['FUEL', 'transport'], ['PETROL', 'transport'], ['GAS STATION', 'transport'], ['UBER', 'transport'], ['اوبر', 'transport'], ['CAREEM', 'transport'],
    ['=كريم', 'transport'], ['BOLT', 'transport'], ['بولت', 'transport'], ['JEENY', 'transport'], ['جيني', 'transport'], ['RIYADH METRO', 'transport'],
    ['مترو', 'transport'], ['SAPTCO', 'transport'], ['سابتكو', 'transport'], ['PARKING', 'transport'], ['مواقف', 'transport'], ['SAUDIA', 'transport'],
    ['الخطوط السعودية', 'transport'], ['FLYNAS', 'transport'], ['طيران ناس', 'transport'], ['FLYADEAL', 'transport'], ['طيران اديل', 'transport'],
    ['=يلو', 'transport'], ['YELO', 'transport'], ['THEEB', 'transport'], ['ايجار سيارات', 'transport'], ['تأجير سيارات', 'transport'], ['قطار', 'transport'],
    ['RAILWAY', 'transport'], ['غسيل سيارات', 'transport'], ['CAR WASH', 'transport'],
    // فواتير واتصالات
    ['STC', 'bills'], ['اس تي سي', 'bills'], ['MOBILY', 'bills'], ['موبايلي', 'bills'], ['ZAIN', 'bills'], ['=زين', 'bills'], ['SALAM MOBILE', 'bills'],
    ['سلام موبايل', 'bills'], ['VIRGIN MOBILE', 'bills'], ['فيرجن موبايل', 'bills'], ['LEBARA', 'bills'], ['ليبارا', 'bills'], ['SAUDI ELECTRICITY', 'bills'],
    ['ELECTRICITY', 'bills'], ['الكهرباء', 'bills'], ['كهرباء', 'bills'], ['SEC', 'bills'], ['NATIONAL WATER', 'bills'], ['NWC', 'bills'],
    ['المياه الوطنية', 'bills'], ['ابشر', 'bills'], ['ABSHER', 'bills'], ['وزارة الداخلية', 'bills'], ['المرور', 'bills'], ['مخالفات', 'bills'],
    ['ناجز', 'bills'], ['NAJIZ', 'bills'], ['بلدي', 'bills'], ['BALADY', 'bills'], ['فاتورة', 'bills'], ['INTERNET', 'bills'], ['انترنت', 'bills'],
    // اشتراكات
    ['NETFLIX', 'subs'], ['نتفليكس', 'subs'], ['SHAHID', 'subs'], ['شاهد', 'subs'], ['SPOTIFY', 'subs'], ['سبوتيفاي', 'subs'], ['ANGHAMI', 'subs'],
    ['انغامي', 'subs'], ['APPLE.COM', 'subs'], ['APPLE COM BILL', 'subs'], ['ITUNES', 'subs'], ['APPLE SERVICES', 'subs'], ['ICLOUD', 'subs'],
    ['GOOGLE', 'subs'], ['YOUTUBE', 'subs'], ['OSN', 'subs'], ['STARZPLAY', 'subs'], ['STARZ', 'subs'], ['DISNEY', 'subs'], ['PRIME VIDEO', 'subs'],
    ['PRIMEVIDEO', 'subs'], ['AMAZON PRIME', 'subs'], ['AMZN PRIME', 'subs'], ['MICROSOFT', 'subs'], ['MSFT', 'subs'], ['GAME PASS', 'subs'],
    ['OPENAI', 'subs'], ['CHATGPT', 'subs'], ['ANTHROPIC', 'subs'], ['CLAUDE', 'subs'], ['ADOBE', 'subs'], ['CANVA', 'subs'], ['DROPBOX', 'subs'],
    ['WATCHIT', 'subs'], ['SNAPCHAT', 'subs'], ['LINKEDIN', 'subs'], ['اشتراك', 'subs'],
    // تسوق
    ['NOON', 'shopping'], ['=نون', 'shopping'], ['AMAZON', 'shopping'], ['AMZN', 'shopping'], ['امازون', 'shopping'], ['SHEIN', 'shopping'],
    ['شي ان', 'shopping'], ['NAMSHI', 'shopping'], ['نمشي', 'shopping'], ['JARIR', 'shopping'], ['جرير', 'shopping'], ['EXTRA', 'shopping'],
    ['اكسترا', 'shopping'], ['IKEA', 'shopping'], ['ايكيا', 'shopping'], ['CENTREPOINT', 'shopping'], ['CENTERPOINT', 'shopping'], ['سنتربوينت', 'shopping'],
    ['MAX FASHION', 'shopping'], ['H&M', 'shopping'], ['ZARA', 'shopping'], ['زارا', 'shopping'], ['ALIEXPRESS', 'shopping'], ['TEMU', 'shopping'],
    ['تيمو', 'shopping'], ['SACO', 'shopping'], ['ساكو', 'shopping'], ['VIRGIN MEGASTORE', 'shopping'], ['TRENDYOL', 'shopping'], ['SIXTH STREET', 'shopping'],
    ['OUNASS', 'shopping'], ['NICE ONE', 'shopping'], ['نايس ون', 'shopping'], ['GOLDEN SCENT', 'shopping'], ['ABDUL SAMAD', 'shopping'],
    ['عبدالصمد القرشي', 'shopping'], ['ARABIAN OUD', 'shopping'], ['العربية للعود', 'shopping'], ['SALLA', 'shopping'], ['ADIDAS', 'shopping'],
    ['NIKE', 'shopping'], ['APPLE STORE', 'shopping'], ['SAMSUNG', 'shopping'], ['متجر', 'shopping'],
    // صحة
    ['NAHDI', 'health'], ['النهدي', 'health'], ['ALDAWAA', 'health'], ['AL DAWAA', 'health'], ['الدواء', 'health'], ['WHITES', 'health'], ['وايتس', 'health'],
    ['PHARMACY', 'health'], ['PHARMA', 'health'], ['صيدلية', 'health'], ['صيدليات', 'health'], ['HOSPITAL', 'health'], ['مستشفى', 'health'],
    ['CLINIC', 'health'], ['عيادة', 'health'], ['عيادات', 'health'], ['MEDICAL', 'health'], ['طبي', 'health'], ['DENTAL', 'health'], ['اسنان', 'health'],
    ['HABIB', 'health'], ['الحبيب', 'health'], ['MOUWASAT', 'health'], ['المواساة', 'health'], ['DALLAH HOSPITAL', 'health'], ['مستشفى دله', 'health'],
    ['FITNESS TIME', 'health'], ['وقت اللياقة', 'health'], ['FITNESS', 'health'], ['GYM', 'health'], ['=جيم', 'health'], ['MAGRABI', 'health'],
    ['مغربي', 'health'], ['OPTIC', 'health'], ['نظارات', 'health'], ['مختبر', 'health'],
    // ترفيه
    ['MUVI', 'fun'], ['موفي', 'fun'], ['VOX', 'fun'], ['فوكس', 'fun'], ['AMC', 'fun'], ['CINEMA', 'fun'], ['سينما', 'fun'], ['EMPIRE', 'fun'],
    ['WEBOOK', 'fun'], ['ويبوك', 'fun'], ['BOULEVARD', 'fun'], ['بوليفارد', 'fun'], ['RIYADH SEASON', 'fun'], ['موسم الرياض', 'fun'],
    ['PLAYSTATION', 'fun'], ['PSN', 'fun'], ['STEAM', 'fun'], ['STEAMGAMES', 'fun'], ['STEAMPOWERED', 'fun'], ['XBOX', 'fun'], ['NINTENDO', 'fun'],
    ['SNOW CITY', 'fun'], ['سنو سيتي', 'fun'], ['SPARKYS', 'fun'], ['سباركيز', 'fun'], ['BOWLING', 'fun'], ['بولينج', 'fun'], ['TICKET', 'fun'],
    ['تذاكر', 'fun'], ['ملاهي', 'fun'], ['الحكير', 'fun'],
    // سكن
    ['EJAR', 'housing'], ['ايجار', 'housing'], ['=RENT', 'housing'], ['عقار', 'housing'], ['عقارات', 'housing'], ['صيانة', 'housing'],
    ['MAINTENANCE', 'housing'], ['ACE HARDWARE', 'housing'], ['HOME CENTRE', 'housing'], ['هوم سنتر', 'housing'], ['اثاث', 'housing'], ['FURNITURE', 'housing'],
    // أقساط
    ['TABBY', 'loans'], ['تابي', 'loans'], ['TAMARA', 'loans'], ['تمارا', 'loans'], ['MISPAY', 'loans'], ['مس باي', 'loans'], ['EMKAN', 'loans'],
    ['امكان', 'loans'], ['=قسط', 'loans'], ['اقساط', 'loans'], ['INSTALLMENT', 'loans'], ['INSTALMENT', 'loans'], ['تمويل', 'loans'],
    ['FINANCE', 'loans'], ['عبداللطيف جميل', 'loans'], ['ABDUL LATIF JAMEEL', 'loans'], ['NAYIFAT', 'loans'], ['نايفات', 'loans']
  ];

  function compilePat(p) {
    var whole = false;
    p = String(p || '').trim();
    if (p.charAt(0) === '=') { whole = true; p = p.slice(1); }
    var n = norm(p);
    if (!n) return null;
    var latin = !new RegExp('[' + AR + ']').test(n);
    if (latin) return new RegExp('(^|[^a-z])' + esc(n) + '(?=$|[^a-z])');
    if (whole || n.replace(/\s/g, '').length <= 3) {
      return new RegExp('(^|[^' + AR + ']|ال)' + esc(n) + '(?=$|[^' + AR + '])');
    }
    return { test: function (s) { return s.indexOf(n) >= 0; } };
  }
  // يرتب القواعد: المخصصة أولاً، ثم الأطول
  function prepareRules(rules) {
    return rules.filter(function (r) { return r && r.on !== false && r.pat; }).map(function (r) {
      return { r: r, re: compilePat(r.pat), len: norm(String(r.pat).replace(/^=/, '')).length };
    }).filter(function (x) { return x.re; }).sort(function (a, b) {
      var ua = a.r.sys ? 1 : 0, ub = b.r.sys ? 1 : 0;
      if (ua !== ub) return ua - ub;
      return b.len - a.len;
    });
  }
  function matchRule(merchant, prepared, opts) {
    var n = norm(merchant || '');
    if (!n) return null;
    for (var i = 0; i < prepared.length; i++) {
      var x = prepared[i];
      if (opts && opts.userOnly && x.r.sys) continue;
      if (opts && opts.accept && !opts.accept(x.r)) continue;
      if (x.re.test(n)) return x.r;
    }
    return null;
  }
  var KEY_STOP = ['al', 'el', 'riyadh', 'jeddah', 'jiddah', 'dammam', 'khobar', 'makkah', 'mecca', 'madinah', 'medina', 'taif', 'abha', 'tabuk', 'ksa',
    'sa', 'sau', 'saudi', 'arabia', 'co', 'company', 'llc', 'ltd', 'est', 'branch', 'br', 'trading', 'the', 'and', 'for', 'of', 'com',
    'شركه', 'مؤسسه', 'فرع', 'الرياض', 'جده', 'الدمام', 'الخبر', 'مكه', 'المدينه', 'للتجاره', 'التجاريه', 'المحدوده', 'السعوديه'];
  // يشيل المدينة والفرع وكلمات مثل CO من أطراف الاسم فقط، عشان يبقى النص متصل ويطابق
  function keyTokens(m) {
    var toks = clean(m).split(/[^A-Za-zء-ٰٟ-ۓ]+/).map(function (w) { return { o: w, n: norm(w) }; })
      .filter(function (x) { return x.n; });
    var stop = function (x) { return x.n.length < 2 || KEY_STOP.indexOf(x.n) >= 0; };
    var a = 0, b = toks.length;
    while (a < b && stop(toks[a])) a++;
    while (b > a && stop(toks[b - 1])) b--;
    return a < b ? toks.slice(a, b) : toks;
  }
  function merchantKey(m) { return keyTokens(m).map(function (x) { return x.n; }).join(' '); }
  function merchantLabel(m) { return keyTokens(m).map(function (x) { return x.o; }).join(' '); }

  /* ---------- رسائل Wallet ---------- */
  function parseWallet(t, opts) {
    var parts = /[|｜]/.test(t) ? t.split(/\s*[|｜]\s*/) : t.split(/\s*\n\s*/);
    var amtPart = parts[0] || '', merchPart = parts.slice(1).join(' ').trim();
    if (!/\d/.test(amtPart) && /\d/.test(merchPart)) { var tmp = amtPart; amtPart = merchPart; merchPart = tmp; }
    var am = pickAmount(findAmounts(amtPart));
    var amount = am.main ? am.main.value : null, cur = am.main ? am.main.cur : 'SAR';
    if (amount == null) {
      var bare = amtPart.match(/-?\s?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d{1,3})?)/);
      if (bare) amount = parseNum(bare[1]);
    }
    var reasons = [];
    var res = {
      kind: 'tx', type: 'expense', sub: 'wallet', kw: 'Apple Pay', amount: amount, currency: cur, origAmount: null, merchant: cleanMerchant(merchPart) || merchPart.slice(0, 48),
      card: extractCard(opts.sender || ''), balance: null, bank: detectBank(opts.sender, ''), date: null, catHint: 'other', reasons: reasons, wallet: true
    };
    if (amount == null) reasons.push('no_amount');
    if (cur !== 'SAR' && amount != null) {
      res.origAmount = amount;
      if (FX[cur]) res.amount = Math.round(amount * FX[cur] * 100) / 100;
      reasons.push('fx');
    }
    if (!res.merchant) reasons.push('no_merchant');
    return res;
  }

  /* ---------- التحليل الرئيسي ---------- */
  function looksLikeWallet(t) {
    return /^[^|\n]{1,40}\|[^|\n]{1,80}$/.test(t) && /\d/.test(t) && t.length < 120;
  }
  function parse(body, opts) {
    opts = opts || {};
    var ref = opts.ref || Date.now();
    var src = String(opts.src || 'SMS').toUpperCase();
    var t = clean(body);
    if (!t) return { kind: 'ignore', why: 'empty' };
    if (src === 'WALLET' || looksLikeWallet(t)) {
      var w = parseWallet(t, opts);
      applyMyNames(w, opts.myNames);
      return w;
    }
    var tf = fold(t);

    if (has(tf, K.otp) || (has(tf, K.noShare) && /(^|\D)\d{4,8}(\D|$)/.test(t))) return { kind: 'ignore', why: 'otp' };
    if (has(tf, K.declined)) return { kind: 'ignore', why: 'declined' };

    var amts = findAmounts(t);
    var am = pickAmount(amts);
    var F = {};
    ['internal', 'refund', 'salary', 'bonus', 'incoming', 'outgoing', 'purchase', 'withdraw', 'bill', 'debit', 'deposit'].forEach(function (k) {
      F[k] = has(tf, K[k]);
    });
    var type = null, sub = null, kw = null, catHint = null;
    if (F.internal) { type = 'transfer'; sub = 'internal'; kw = F.internal; catHint = 'transfer'; }
    else if (F.refund) { type = 'income'; sub = 'refund'; kw = F.refund; catHint = 'in_other'; }
    else if (F.outgoing) { type = 'expense'; sub = 'outgoing'; kw = F.outgoing; catHint = 'p2p'; }
    else if (F.incoming) { type = 'income'; sub = 'incoming'; kw = F.incoming; catHint = F.salary ? 'salary' : F.bonus ? 'bonus' : 'in_tr'; }
    else if (F.purchase) { type = 'expense'; sub = 'purchase'; kw = F.purchase; catHint = 'other'; }
    else if (F.withdraw) { type = 'expense'; sub = 'withdraw'; kw = F.withdraw; catHint = 'other'; }
    else if (F.salary) { type = 'income'; sub = 'salary'; kw = F.salary; catHint = 'salary'; }
    else if (F.deposit) { type = 'income'; sub = 'deposit'; kw = F.deposit; catHint = F.bonus ? 'bonus' : 'in_other'; }
    else if (F.bill) { type = 'expense'; sub = 'bill'; kw = F.bill; catHint = 'bills'; }
    else if (F.debit) { type = 'expense'; sub = 'debit'; kw = F.debit; catHint = 'other'; }

    var card = extractCard(t);
    var textDate = findDate(t, ref);
    var amount = am.main ? am.main.value : null;
    var cur = am.main ? am.main.cur : 'SAR';
    var strongTx = amount != null && !!type && (!!card || !!am.balance || !!textDate || (am.main && am.main.labeled));

    if (has(tf, K.promo) && !strongTx) return { kind: 'ignore', why: 'promo' };
    if (amount == null && !type) return { kind: 'ignore', why: 'info' };

    var reasons = [];
    var res = {
      kind: 'tx', type: type, sub: sub, kw: kw, amount: amount, currency: cur, origAmount: null, merchant: '', card: card,
      balance: am.balance ? am.balance.value : null, bank: detectBank(opts.sender, t), date: textDate ? textDate.t : null,
      dateHasTime: textDate ? textDate.hasTime : false, catHint: catHint, reasons: reasons
    };
    if (amount == null) reasons.push('no_amount');
    if (!type) reasons.push('no_type');
    if (am.multi) reasons.push('multi');
    if (cur !== 'SAR' && amount != null) {
      res.origAmount = amount;
      if (FX[cur]) res.amount = Math.round(amount * FX[cur] * 100) / 100;
      reasons.push('fx');
    }
    res.merchant = type ? extractMerchant(t, sub) : extractMerchant(t, 'purchase');
    if (!res.merchant) {
      if (sub === 'withdraw') res.merchant = 'Cash withdrawal';
      else if (sub === 'internal') res.merchant = 'Transfer between my accounts';
      else if (sub === 'salary') res.merchant = 'Salary';
      else if (sub === 'bill') res.merchant = 'Bill payment';
      else if (sub === 'deposit') res.merchant = 'Deposit';
      else if (sub === 'incoming') res.merchant = 'Incoming transfer';
      else if (sub === 'outgoing') res.merchant = 'Outgoing transfer';
      else if (sub === 'refund') res.merchant = 'Refund';
      else if (sub === 'purchase' || sub === 'debit') reasons.push('no_merchant');
    } else if (sub === 'withdraw') {
      res.note = res.merchant;
      res.merchant = 'Cash withdrawal';
    } else if (sub === 'deposit' && !/atm|صراف/i.test(res.merchant) && res.catHint === 'in_other') {
      res.catHint = 'in_tr'; // إيداع من شخص = تحويل وارد
    }
    applyMyNames(res, opts.myNames);
    return res;
  }
  // تحويل لحساب باسمي في بنك ثاني = تحويل داخلي
  function applyMyNames(res, names) {
    if (!names || !names.length || !res || res.kind !== 'tx' || !res.merchant) return;
    if (['incoming', 'outgoing', 'deposit'].indexOf(res.sub) < 0) return;
    var n = norm(res.merchant);
    for (var i = 0; i < names.length; i++) {
      var p = norm(names[i]);
      if (p && p.length >= 3 && n.indexOf(p) >= 0) {
        res.type = 'transfer'; res.sub = 'internal'; res.catHint = 'transfer'; res.kw = 'اسمي';
        return;
      }
    }
  }

  /* ---------- ملف الاختصارات ---------- */
  function normalizeSrc(s) {
    s = String(s || '').trim();
    if (/wallet|محفظ|apple ?pay|ابل باي|أبل باي/i.test(s)) return 'WALLET';
    return 'SMS';
  }
  function parseBlocks(text) {
    var t = String(text || '').replace(/\r\n?/g, '\n').replace(/^﻿/, '');
    var parts = t.split(/^[ \t]*#{3,}[ \t]*$/m), out = [];
    // لو نسيت ### في الاختصار: نقسم عند كل سطر DATE
    if (parts.length === 1 && (t.match(/^\s*DATE\s*[:：]/gim) || []).length > 1) parts = t.split(/\n(?=\s*DATE\s*[:：])/i);
    for (var p = 0; p < parts.length; p++) {
      var lines = parts[p].split('\n'), i = 0, hdr = {};
      while (i < lines.length && !lines[i].trim()) i++;
      for (; i < lines.length; i++) {
        var m = lines[i].match(/^\s*(DATE|SOURCE|SENDER|التاريخ|المصدر|المرسل)\s*[:：]\s*(.*)$/i);
        if (!m) break;
        var key = /date|التاريخ/i.test(m[1]) ? 'date' : /source|المصدر/i.test(m[1]) ? 'source' : 'sender';
        hdr[key] = m[2].trim();
      }
      var body = lines.slice(i).join('\n').trim();
      if (!body) continue;
      out.push({ dateStr: hdr.date || '', src: normalizeSrc(hdr.source), sender: hdr.sender || '', body: body });
    }
    return out;
  }
  // نص ملصوق: رسالة أو عدة رسائل
  function splitPasted(text) {
    var t = String(text || '').replace(/\r\n?/g, '\n');
    if (/^[ \t]*#{3,}[ \t]*$/m.test(t)) return parseBlocks(t);
    var chunks = t.split(/\n[ \t]*(?:-{3,}|_{3,}|={3,})?[ \t]*\n+/).map(function (c) { return c.trim(); }).filter(Boolean);
    // دمج الأجزاء المقطوعة: جزء بلا مبلغ + جزء بلا نوع
    var merged = [];
    for (var i = 0; i < chunks.length; i++) {
      var c = chunks[i];
      var cAmt = pickAmount(findAmounts(clean(c))).main;
      if (!cAmt && i + 1 < chunks.length) {
        var nf = fold(chunks[i + 1]);
        var nType = ['internal', 'refund', 'outgoing', 'incoming', 'purchase', 'withdraw', 'salary', 'deposit', 'bill', 'debit'].some(function (k) { return has(nf, K[k]); });
        var cType = ['internal', 'refund', 'outgoing', 'incoming', 'purchase', 'withdraw', 'salary', 'deposit', 'bill', 'debit'].some(function (k) { return has(fold(c), K[k]); });
        if (cType && !nType) { chunks[i + 1] = c + '\n' + chunks[i + 1]; continue; }
      }
      merged.push(c);
    }
    return merged.map(function (c) { return { dateStr: '', src: looksLikeWallet(clean(c)) ? 'WALLET' : 'SMS', sender: '', body: c }; });
  }

  /* ---------- hash ---------- */
  function hash(str, seed) {
    var h1 = 0xdeadbeef ^ (seed || 0), h2 = 0x41c6ce57 ^ (seed || 0);
    for (var i = 0, ch; i < str.length; i++) {
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
    h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
    h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  function entryHash(dateStr, body) { return hash(clean(dateStr) + '\n' + clean(body)); }
  function rawHash(body) { return hash(fold(body)); }

  var REASON_TEXT = {
    no_amount: 'Amount not found', no_type: 'Unknown transaction type', no_merchant: 'Merchant not found',
    fx: 'Foreign currency amount', multi: 'More than one amount in the message'
  };
  var IGNORE_TEXT = { otp: 'Verification code', declined: 'Declined transaction', promo: 'Promo or ad message', info: 'Notice without an amount', empty: 'Empty text' };

  return {
    normDigits: normDigits, clean: clean, fold: fold, norm: norm, parse: parse, parseDate: parseDate, findDate: findDate,
    parseBlocks: parseBlocks, splitPasted: splitPasted, hash: hash, entryHash: entryHash, rawHash: rawHash, detectBank: detectBank,
    findAmounts: findAmounts, extractCard: extractCard, merchantKey: merchantKey, merchantLabel: merchantLabel, prepareRules: prepareRules, matchRule: matchRule,
    compilePat: compilePat, DEFAULT_RULES: DEFAULT_RULES, REASON_TEXT: REASON_TEXT, IGNORE_TEXT: IGNORE_TEXT, hijriToGreg: hijriToGreg
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Parser;
