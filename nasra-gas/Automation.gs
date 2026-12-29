// Automation.gs — فاز ۳: بکاپ شبانه خودکار، کارهای روزانه (یادآوری ماهانه، هشدار گزارش معطل، خلاصه ماه)،
// صف پیام همگانی، و خروجی اکسل واقعی (.xlsx) ماهانه.
// فاز ۴: دوره گزارش ماهانه ۲۱ تا ۲۰، خواهر/برادر از روی نقش، اکسل شش‌برگه‌ای مثل فایل «نمونه گزارش۲» (نصب: installPhase4).
// نصب یک‌باره: در ویرایشگر تابع installPhase3 را Run کنید (اجازه دسترسی به Google Drive برای بکاپ لازم است).
// تنظیمات قابل تغییر در برگه Settings (اگر نباشند، مقدار پیش‌فرض استفاده می‌شود):
//   backup_keep = 14            تعداد بکاپ‌هایی که نگه داشته می‌شود (قدیمی‌ترها به سطل زباله Drive می‌روند)
//   reminder_enabled = 1        یادآوری ماهانه روشن (0 = خاموش)
//   reminder_days = 15,18       روزهای ماه شمسی که یادآوری به شهرستان‌های بدون گزارش فرستاده می‌شود (دوره هر ماه روز ۲۰ تمام می‌شود)
//   pending_alert_hours = 24    گزارشی که بیش از این ساعت در انتظار بماند، در گروه بررسی یادآوری می‌شود (0 = خاموش)

var AUTO = {
  BACKUP_PREFIX: 'بکاپ بات نسرا ',
  BACKUP_FOLDER_NAME: 'Nasra Bot Backups — بکاپ‌های بات نسرا',
  BACKUP_HOUR: 3,
  DAILY_HOUR: 10,
  BC_PROP: 'BC_JOB',
  BC_MAX_CHARS: 2500,
  BC_HANDLER: 'processBroadcastQueue',
  RUN_BUDGET_MS: 270000, // ۴.۵ دقیقه (سقف هر اجرا ۶ دقیقه)
  DEFAULTS: { backup_keep: '14', reminder_enabled: '1', reminder_days: '15,18', pending_alert_hours: '24' }
};
function autoSetting_(key) { var v = getSetting_(key); return v === null ? AUTO.DEFAULTS[key] : v; }

// ---------- ابزارهای خالص (در runTests تست می‌شوند) ----------
function parseDaysList_(s) {
  var out = [];
  toEnDigits_(s || '').split(/[,،\s]+/).forEach(function (x) {
    var n = parseInt(x, 10);
    if (n >= 1 && n <= 31 && out.indexOf(n) === -1) out.push(n);
  });
  return out.sort(function (a, b) { return a - b; });
}
// شهرستان‌هایی که در دوره گزارش (۲۱ ماه قبل تا ۲۰ این ماه، بر اساس تاریخ برگزاری) هیچ گزارش «در انتظار» یا «تاییدشده» ندارند
// + کارمندان فعالشان (به‌جز «مسئول فضای مجازی» که گزارش نمی‌فرستد)
function reminderTargets_(reports, users, cities, jy, jm) {
  var has = {};
  reports.forEach(function (r) {
    if ((r.status === 'approved' || r.status === 'pending') && inPeriod_(r, jy, jm)) has[num_(r.city_id)] = 1;
  });
  var out = [], total = 0;
  cities.forEach(function (c) {
    var cid = num_(c.city_id);
    if (has[cid]) return;
    var rec = users.filter(function (u) { return isActiveEmployee_(u) && canSubmitReports_(u) && !submitLockedFor_(u) && num_(u.city_id) === cid; })
      .map(function (u) { return num_(u.telegram_id); });
    total += rec.length;
    out.push({ city_id: cid, name: c.name, recipients: rec });
  });
  return { cities: out, totalRecipients: total };
}
// گزارش‌های «در انتظار» که آخرین ارسالشان قبل از cutoff (رشته yyyy-MM-dd HH:mm:ss تهران) است
function overduePending_(reports, cutoffStr) {
  return reports.filter(function (r) {
    return r.status === 'pending' && String(cellToStr_(r.updated_at || r.created_at)) < cutoffStr;
  }).sort(function (a, b) { return num_(a.report_id) - num_(b.report_id); });
}
// گیرندگان پیام همگانی: all = همه کارمندان فعال، city = کارمندان فعال یک شهرستان، admins = ادمین‌های فعال
function broadcastRecipients_(users, admins, aud, cityId) {
  var ids = [];
  function add(x) { x = num_(x); if (x && ids.indexOf(x) === -1) ids.push(x); }
  if (aud === 'admins') admins.forEach(function (a) { if (String(a.is_active) !== '0') add(a.telegram_id); });
  else users.forEach(function (u) {
    if (isActiveEmployee_(u) && (aud === 'all' || (aud === 'city' && num_(u.city_id) === num_(cityId)))) add(u.telegram_id);
  });
  return ids;
}
// ---------- دوره گزارش ماهانه — قانون کلی: «گزارش آبان» = برنامه‌هایی که تاریخ برگزاری‌شان ۲۱ مهر تا ۲۰ آبان است ----------
// (روز ۲۰ هر ماه آخرین روز همان ماه است و از روز ۲۱، برنامه‌ها جزو گزارش ماه بعد حساب می‌شوند؛ مثل فایل نمونه شهریور که از 1405/05/21 شروع می‌شود)
var PERIOD_END_DAY = 20;
function reportPeriodOf_(jy, jm, jd) { // تاریخ برگزاری ← گزارش کدام ماه
  jy = num_(jy); jm = num_(jm); jd = num_(jd);
  if (!jy || jm < 1 || jm > 12 || !jd) return null;
  return jd > PERIOD_END_DAY ? nextJalaliMonth_(jy, jm) : { jy: jy, jm: jm };
}
function reportEventDate_(r) { // تاریخ برگزاری گزارش {jy,jm,jd} یا null
  var y = num_(r.event_year), m = num_(r.event_month), d = num_(r.event_day);
  if (!(y && m && d)) {
    var p = parseJalaliInput_(String(cellToStr_(r.event_jalali) || ''));
    if (p) { y = p.jy; m = p.jm; d = p.jd; }
  }
  return (y && m && d) ? { jy: y, jm: m, jd: d } : null;
}
function reportPeriodOfRow_(r) { var d = reportEventDate_(r); return d ? reportPeriodOf_(d.jy, d.jm, d.jd) : null; }
// jy می‌تواند «بازه دلخواه» هم باشد (پایین‌تر: makeSpan_) ← همه آمارها و اکسل‌ها بدون تغییر روی بازه هم کار می‌کنند
function inPeriod_(r, jy, jm) {
  if (isSpan_(jy)) { var d = reportEventDate_(r), k = d ? dateKey_(d.jy, d.jm, d.jd) : 0; return k >= jy.from && k <= jy.to; }
  var p = reportPeriodOfRow_(r); return !!p && p.jy === num_(jy) && p.jm === num_(jm);
}
function periodRange_(jy, jm) {
  var pv = prevJalaliMonth_(jy, jm);
  return { from: formatJalali_(pv.jy, pv.jm, PERIOD_END_DAY + 1), to: formatJalali_(jy, jm, PERIOD_END_DAY) };
}
function periodName_(jy, jm) { return isSpan_(jy) ? 'بازه دلخواه (' + spanDays_(jy) + ' روز)' : JALALI_MONTHS[jm - 1] + ' ' + jy; }
function periodRangeText_(jy, jm) {
  if (isSpan_(jy)) return 'از ' + keyText_(jy.from) + ' تا ' + keyText_(jy.to);
  var r = periodRange_(jy, jm); return 'از ' + r.from + ' تا ' + r.to;
}

// ---------- بازه دلخواه (پنل ← 📊 آمار ماهانه ← 🗓 بازه دلخواه) ----------
// بازه = { from, to } با کلید ۸ رقمی شمسی yyyymmdd (مثل 14050701)؛ هر دو سر جزو بازه‌اند؛ ملاک = تاریخ برگزاری برنامه.
function dateKey_(jy, jm, jd) { return num_(jy) * 10000 + num_(jm) * 100 + num_(jd); }
function keyToJalali_(k) { k = num_(k); return { jy: Math.floor(k / 10000), jm: Math.floor(k / 100) % 100, jd: k % 100 }; }
function keyText_(k) { var d = keyToJalali_(k); return formatJalali_(d.jy, d.jm, d.jd); }
function validDateKey_(k) {
  if (!/^\d{8}$/.test(String(k))) return 0;
  var d = keyToJalali_(k);
  return d.jy >= 1300 && d.jy <= 1500 && isValidJalali_(d.jy, d.jm, d.jd) ? num_(k) : 0;
}
function makeSpan_(a, b) { a = validDateKey_(a); b = validDateKey_(b); return a && b && a <= b ? { from: a, to: b } : null; }
function isSpan_(x) { return !!x && typeof x === 'object' && x.from > 0 && x.to > 0; }
function spanDays_(sp) { var a = keyToJalali_(sp.from), b = keyToJalali_(sp.to); return j2d_(b.jy, b.jm, b.jd) - j2d_(a.jy, a.jm, a.jd) + 1; }
function todayKey_() { var t = todayJalali_(); return dateKey_(t.jy, t.jm, t.jd); }
function offsetKey_(days) { var d = jalaliOffset_(days); return dateKey_(d.jy, d.jm, d.jd); }
// متن تایپ‌شده ← بازه: «1405/07/01 تا 1405/07/30» (ارقام فارسی، - یا . هم قبول) ؛ یک تاریخ ← از آن روز تا امروز ؛ برعکس ← جابه‌جا
function parseSpanInput_(raw) {
  var s = toEnDigits_(String(raw || '')), re = /(\d{4})\s*[\/\-.\u066B]\s*(\d{1,2})\s*[\/\-.\u066B]\s*(\d{1,2})/g, m, keys = [];
  while ((m = re.exec(s)) && keys.length < 3) keys.push(validDateKey_(dateKey_(m[1], m[2], m[3])));
  if (!keys.length || keys.length > 2 || keys.indexOf(0) !== -1) return null;
  if (keys.length === 1) keys.push(Math.max(keys[0], todayKey_()));
  return makeSpan_(Math.min(keys[0], keys[1]), Math.max(keys[0], keys[1]));
}
function currentPeriod_() { var t = todayJalali_(); return reportPeriodOf_(t.jy, t.jm, t.jd); }

// ---------- خواهر / برادر از روی نقش فرستنده ----------
function positionsByTg_(users) {
  var m = {};
  users.forEach(function (u) { m[num_(u.telegram_id)] = u.position || ''; });
  return m;
}
// نقشِ ثبت‌شده در خود گزارش (لحظه ارسال)؛ برای گزارش‌های قدیمی‌تر، نقش فعلی فرستنده
function reportSide_(r, posByTg) {
  return positionSide_(positionOf_(r.submitter_position) || (posByTg ? posByTg[num_(r.submitter_telegram_id)] : ''));
}
// تاییدشده‌های یک دوره — cityId=0 یعنی همه شهرستان‌ها؛ side: 'a' تجمیعی (همه)، 's' فقط خواهران، 'b' فقط برادران
function excelPick_(reports, posByTg, jy, jm, cityId, side) {
  return reports.filter(function (r) {
    if (r.status !== 'approved' || !inPeriod_(r, jy, jm)) return false;
    if (num_(cityId) && num_(r.city_id) !== num_(cityId)) return false;
    return (side === 's' || side === 'b') ? reportSide_(r, posByTg) === side : true;
  });
}
// کیفیت گزارشات (فرمول نمره ماه) یک شهرستان فقط روی یک بخش — side: 's' خواهران، 'b' برادران، 'a' همه (= نمره ماه شهرستان)
function sideQuality_(reports, posByTg, jy, jm, cityId, side) {
  return scoreOf_(monthScores_(reports, jy, jm, function (r) {
    return num_(r.city_id) === num_(cityId) && (side === 'a' || reportSide_(r, posByTg) === side);
  }), cityId);
}
function qualityShort_(q) { return q.scored ? '⭐️ کیفیت ' + q.score + ' از 5' : '⭐️ بدون امتیاز'; }
function sideCounts_(reports, posByTg, jy, jm, cityId) {
  var c = { s: 0, b: 0, v: 0, p: 0, none: 0, all: 0 };
  excelPick_(reports, posByTg, jy, jm, cityId, 'a').forEach(function (r) {
    var sd = reportSide_(r, posByTg);
    c[sd || 'none']++; c.all++;
  });
  return c;
}

// ---------- خروجی اکسل واقعی (.xlsx) — بدون کتابخانه؛ فایل‌های XML با Utilities.zip بسته می‌شوند ----------
// CSV در ویندوزِ فارسی همه ستون‌ها را در یک سلول می‌ریزد؛ xlsx همه‌جا درست باز می‌شود.
// شش برگه مثل فایل «نمونه گزارش۲» (عنوان و ترتیب ستون‌ها، رنگ سطر عنوان؛ از نسخه ۹ بدون «بستر برگزاری»، نوع کلاس = حضوری یا مجازی)؛ هر گزارش بر اساس «نوع کلاس/برنامه» در برگه خودش می‌رود.
// هر ستون: [عنوان، عرض، فیلد]. فیلد خالی = این اطلاعات در فرم بات پرسیده نمی‌شود و ستون برای پرکردن دستی خالی می‌ماند.
// «لینک مستندات» همه برگه‌ها = لینک پست کانال. فیلدها در excelSheets_ ساخته می‌شوند.
var XL_SHEETS = [
  { type: 'حضوری', name: 'سوادرسانه حضوری', color: 'FF0070C0', cols: [['ردیف', 7, 'n'], ['تاریخ برگزاری', 14, 'date'], ['برگزار کننده', 17, 'city'],
    ['مخاطبین', 17, 'aud'], ['نام سخنران / مدرس', 22, 'teacher'], ['موضوع', 30, 'subject'], ['تعداد نفرات', 12, 'ppl'],
    ['لینک مستندات', 34, 'link'], ['نوع کلاس', 12, 'type']] },
  { type: 'مجازی', name: 'سوادرسانه مجازی (لایو)', color: 'FF00B050', cols: [['ردیف', 7, 'n'], ['تاریخ برگزاری', 14, 'date'], ['برگزار کننده', 17, 'city'],
    ['مخاطبین', 15, 'aud'], ['نام سخنران / مدرس', 22, 'teacher'], ['موضوع', 30, 'subject'], ['تعداد نفرات', 12, 'ppl'],
    ['لینک مستندات', 34, 'link'], ['نوع کلاس', 12, 'type']] },
  { type: 'توانمندسازی', name: 'توانمندسازی گردان', color: 'FF00B0F0', cols: [['ردیف', 7, 'n'], ['تاریخ برگزاری', 14, 'date'], ['ناحیه', 15, 'city'],
    ['برگزار کننده', 14, 'org'], ['نوع مخاطب', 11, 'kind'], ['مخاطبین', 30, 'aud'], ['موضوع', 30, 'subject'], ['نام سخنران / مدرس', 22, 'teacher'],
    ['تعداد نفرات', 12, 'ppl'], ['لینک مستندات', 34, 'link'], ['نوع کلاس', 12, 'sub']] },
  { type: 'خلاقانه', name: 'سواد رسانه خلاقانه', color: 'FF843C0C', cols: [['ردیف', 7, 'n'], ['تاریخ برگزاری', 14, 'date'], ['برگزار کننده', 17, 'city'],
    ['مخاطبین', 16, 'aud'], ['موضوع', 30, 'subject'], ['بستر انتشار', 24, 'cpub'], ['لینک مستندات', 34, 'link']] },
  { type: 'تولیدات', name: 'تولیدات', color: 'FF198381', cols: [['ردیف', 7, 'n'], ['تاریخ برگزاری', 14, 'date'], ['برگزار کننده', 17, 'city'],
    ['نام تولید کننده', 22, 'teacher'], ['موضوع', 30, 'subject'], ['نوع تولید', 15, 'sub'], ['بستر انتشار', 13, 'pub'], ['لینک مستندات', 34, 'link']] },
  { type: 'کنش مدرسان', name: 'کنش مدرسان', color: 'FF7030A0', cols: [['ردیف', 7, 'n'], ['تاریخ برگزاری', 14, 'date'], ['برگزار کننده', 17, 'city'],
    ['نام سخنران / مدرس', 22, 'teacher'], ['موضوع', 30, 'subject'], ['کنش مدرس', 12, 'sub'], ['نوع کنش', 20, 'place'], ['لینک مستندات', 34, 'link']] }
];
var EXCEL_SIDE_FA = { a: 'تجمیعی', s: 'خواهران', b: 'برادران' };
function xmlEsc_(v) {
  return String(v === null || v === undefined ? '' : v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function colLetter_(i) { return String.fromCharCode(65 + i); } // ستون‌های A تا Z
// لینک پست کانال: کانال عمومی ← t.me/نام‌کاربری/شماره ، کانال خصوصی ← t.me/c/شناسه/شماره (فقط برای اعضای کانال باز می‌شود)
function channelPostLink_(channelId, username, msgId) {
  if (!channelId || !msgId) return '';
  if (username) return 'https://t.me/' + String(username).replace(/^@/, '') + '/' + msgId;
  return 'https://t.me/c/' + String(channelId).replace(/^-100/, '') + '/' + msgId;
}
// «مخاطبین» گزارش برای اکسل: فرم تازه ← همان ستون audience ؛ گزارش قدیمی ← «عموم» = عموم مردم (گردان ← خالی)
function excelAudience_(r) {
  var a = String(r.audience || '');
  if (isV3_(r)) return a;
  return a === 'عموم' || a === 'عموم مردم' ? 'عموم مردم' : '';
}
// گزارش‌ها ← شش برگه (به ترتیب تاریخ برگزاری، بعد شهرستان، بعد شماره گزارش)
function excelSheets_(list, cities, channelId, username) {
  var cname = {};
  cities.forEach(function (c) { cname[num_(c.city_id)] = c.name; });
  cname[PROVINCE_CITY_ID] = PROVINCE_CITY.name;
  function dateOf(r) {
    var p = parseJalaliInput_(String(cellToStr_(r.event_jalali) || ''));
    if (!p && num_(r.event_year)) p = { jy: num_(r.event_year), jm: num_(r.event_month), jd: num_(r.event_day) };
    return p ? formatJalali_(p.jy, p.jm, p.jd) : String(cellToStr_(r.event_jalali) || '');
  }
  var sorted = list.slice().sort(function (a, b) {
    return (dateOf(a) < dateOf(b) ? -1 : dateOf(a) > dateOf(b) ? 1 : 0) ||
      String(cname[num_(a.city_id)] || '').localeCompare(String(cname[num_(b.city_id)] || ''), 'fa') ||
      num_(a.report_id) - num_(b.report_id);
  });
  return XL_SHEETS.map(function (def) {
    var rows = sorted.filter(function (r) { return String(r.class_type || '').replace(/^#/, '') === def.type; }).map(function (r, i) {
      var ids = safeJsonArr_(cellToStr_(r.channel_message_ids)), aud = excelAudience_(r), org = empowerOrgOf_(aud);
      var x = {
        n: i + 1, date: dateOf(r), city: cname[num_(r.city_id)] || '', subject: String(r.subject || ''),
        teacher: String(r.instructor_name || ''), ppl: num_(r.participants) || '', aud: aud, type: def.type,
        place: String(r.place || '').replace(/\s*[\r\n]+\s*/g, ' - '), link: channelPostLink_(channelId, username, ids[0]),
        sub: subLabel_(r.class_sub), // حضوری/مجازیِ توانمندسازی ، نوع تولید ، کنش مدرس
        org: EMPOWER_ORG_XL[org] || '', kind: empowerKindOf_(aud), pub: PRODUCT_PUBLISH
      };
      x.cpub = isV3_(r) ? x.sub : (x.sub ? x.sub + (x.place ? ' — ' + x.place : '') : x.place); // خلاقانه: بستر انتشار (گزارش قدیمی: «چاپ بنر — میدان امام»)
      return def.cols.map(function (c) { return c[2] ? x[c[2]] : ''; });
    });
    return { type: def.type, name: def.name, color: def.color, cols: def.cols, rows: rows };
  });
}
// همه فایل‌های داخل بسته xlsx: چند برگه راست‌به‌چپ، سطر عنوان ثابت، ظاهر مثل فایل نمونه (قلم B Titr، عنوان طلایی، کادر نازک)، لینک قابل کلیک
// sh.title (اختیاری): تیتر بزرگ در سطر اول (ادغام روی همه ستون‌ها)؛ سطر عنوان ستون‌ها و داده‌ها یک سطر پایین‌تر می‌روند
// sh.color (اختیاری، مثل FF0070C0): رنگ سطر عنوان ستون‌ها با نوشته سفید (مثل برگه‌های فایل نمونه)؛ بدون آن ← طلایی
function xlsxBook_(sheets) {
  var NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  var RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  var PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
  var CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  var head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  function strCell(ref, v, style) {
    return '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc_(v) + '</t></is></c>';
  }
  var parts = [], overrides = [], wbSheets = [], wbRels = [], used = {}, colors = [];
  sheets.forEach(function (sh) { if (/^[0-9A-F]{8}$/i.test(sh.color || '') && colors.indexOf(sh.color) === -1) colors.push(sh.color); });
  sheets.forEach(function (sh, si) {
    var n = si + 1, links = [], sd = [], top = sh.title ? 1 : 0, lastCol = colLetter_(sh.cols.length - 1);
    var hs = colors.indexOf(sh.color) !== -1 ? 5 + colors.indexOf(sh.color) : 1; // سبک سطر عنوان
    if (top) sd.push('<row r="1" ht="36" customHeight="1">' + sh.cols.map(function (c, i) { return i ? '<c r="' + colLetter_(i) + '1" s="4"/>' : strCell('A1', sh.title, 4); }).join('') + '</row>');
    sd.push('<row r="' + (top + 1) + '" ht="28.5" customHeight="1">' + sh.cols.map(function (c, i) { return strCell(colLetter_(i) + (top + 1), c[0], hs); }).join('') + '</row>');
    sh.rows.forEach(function (row, ri) {
      var rn = ri + 2 + top;
      sd.push('<row r="' + rn + '">' + row.map(function (v, ci) {
        var ref = colLetter_(ci) + rn;
        if (v === '' || v === null || v === undefined) return '<c r="' + ref + '" s="2"/>';
        if (typeof v === 'number') return '<c r="' + ref + '" s="2"><v>' + v + '</v></c>';
        if (/^https?:\/\//.test(v)) { links.push({ ref: ref, url: v }); return strCell(ref, v, 3); }
        return strCell(ref, v, 2);
      }).join('') + '</row>');
    });
    var cols = '<cols>' + sh.cols.map(function (c, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + c[1] + '" customWidth="1"/>'; }).join('') + '</cols>';
    parts.push({ name: 'xl/worksheets/sheet' + n + '.xml', content: head + '<worksheet xmlns="' + NS + '" xmlns:r="' + RNS + '">' +
      '<sheetViews><sheetView rightToLeft="1"' + (n === 1 ? ' tabSelected="1"' : '') + ' workbookViewId="0"><pane ySplit="' + (top + 1) + '" topLeftCell="A' + (top + 2) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="20.25"/>' + cols + '<sheetData>' + sd.join('') + '</sheetData>' +
      (top && sh.cols.length > 1 ? '<mergeCells count="1"><mergeCell ref="A1:' + lastCol + '1"/></mergeCells>' : '') +
      (links.length ? '<hyperlinks>' + links.map(function (l, i) { return '<hyperlink ref="' + l.ref + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</hyperlinks>' : '') +
      '</worksheet>' });
    parts.push({ name: 'xl/worksheets/_rels/sheet' + n + '.xml.rels', content: head + '<Relationships xmlns="' + PR + '">' + links.map(function (l, i) {
      return '<Relationship Id="rId' + (i + 1) + '" Type="' + RNS + '/hyperlink" Target="' + xmlEsc_(l.url) + '" TargetMode="External"/>';
    }).join('') + '</Relationships>' });
    overrides.push('<Override PartName="/xl/worksheets/sheet' + n + '.xml" ContentType="' + CT + 'worksheet+xml"/>');
    var nm = String(sh.name || ('برگه ' + n)).replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 31);
    while (used[nm]) nm = nm.slice(0, 28) + ' ' + n; // نام برگه‌ها باید یکتا باشد
    used[nm] = 1;
    wbSheets.push('<sheet name="' + xmlEsc_(nm) + '" sheetId="' + n + '" r:id="rId' + n + '"/>');
    wbRels.push('<Relationship Id="rId' + n + '" Type="' + RNS + '/worksheet" Target="worksheets/sheet' + n + '.xml"/>');
  });
  var border = '<border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border>';
  var styles = head + '<styleSheet xmlns="' + NS + '">' +
    '<fonts count="6"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
    '<font><sz val="14"/><name val="B Titr"/><charset val="178"/></font>' +
    '<font><sz val="10"/><name val="B Titr"/><charset val="178"/></font>' +
    '<font><u/><sz val="11"/><color rgb="FF0563C1"/><name val="Calibri"/><family val="2"/></font>' +
    '<font><b/><sz val="16"/><name val="B Titr"/><charset val="178"/></font>' +
    '<font><sz val="12"/><color rgb="FFFFFFFF"/><name val="B Titr"/><charset val="178"/></font></fonts>' +
    '<fills count="' + (4 + colors.length) + '"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFFFD966"/><bgColor indexed="64"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor indexed="64"/></patternFill></fill>' +
    colors.map(function (c) { return '<fill><patternFill patternType="solid"><fgColor rgb="' + c.toUpperCase() + '"/><bgColor indexed="64"/></patternFill></fill>'; }).join('') + '</fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' + border + '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="' + (5 + colors.length) + '"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>' +
    '<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>' +
    '<xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
    '<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" readingOrder="2"/></xf>' +
    colors.map(function (c, i) { return '<xf numFmtId="0" fontId="5" fillId="' + (4 + i) + '" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>'; }).join('') + '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  var stylesId = sheets.length + 1;
  return [
    { name: '[Content_Types].xml', content: head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="' + CT + 'sheet.main+xml"/>' + overrides.join('') +
      '<Override PartName="/xl/styles.xml" ContentType="' + CT + 'styles+xml"/></Types>' },
    { name: '_rels/.rels', content: head + '<Relationships xmlns="' + PR + '"><Relationship Id="rId1" Type="' + RNS + '/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', content: head + '<workbook xmlns="' + NS + '" xmlns:r="' + RNS + '"><bookViews><workbookView activeTab="0"/></bookViews>' +
      '<sheets>' + wbSheets.join('') + '</sheets></workbook>' },
    { name: 'xl/_rels/workbook.xml.rels', content: head + '<Relationships xmlns="' + PR + '">' + wbRels.join('') +
      '<Relationship Id="rId' + stylesId + '" Type="' + RNS + '/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/styles.xml', content: styles }
  ].concat(parts);
}

// ---------- ارسال بی‌سروصدا (بدون نوشتن هر خطا در Logs) و ارسال فایل ----------
function tgSendPayloadQuiet_(method, p) {
  var token = getProp_('BOT_TOKEN');
  for (var attempt = 0; attempt < 2; attempt++) {
    bumpFetchCounter_();
    var res, body = {};
    try {
      res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
        method: 'post', contentType: 'application/json', payload: JSON.stringify(p), muteHttpExceptions: true
      });
      body = JSON.parse(res.getContentText());
    } catch (e) { Utilities.sleep(1000); continue; }
    if (body.ok) return true;
    if (res.getResponseCode() === 429) { Utilities.sleep(Math.min(num_(body.parameters && body.parameters.retry_after) || 1, 30) * 1000); continue; }
    return false;
  }
  return false;
}
function tgSendQuiet_(chatId, text, replyMarkup) {
  var p = { chat_id: chatId, text: text }; if (replyMarkup) p.reply_markup = replyMarkup;
  return tgSendPayloadQuiet_('sendMessage', p);
}
function tgSendDocument_(chatId, blob, caption) {
  bumpFetchCounter_();
  try {
    var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + getProp_('BOT_TOKEN') + '/sendDocument', {
      method: 'post', payload: { chat_id: String(chatId), caption: caption || '', document: blob }, muteHttpExceptions: true
    });
    var body = JSON.parse(res.getContentText());
    if (!body.ok) log_('error', 'telegram:sendDocument', body.description || res.getResponseCode(), '');
    return !!body.ok;
  } catch (e) { log_('error', 'telegram:sendDocument', e && e.message, ''); return false; }
}
function safeFileName_(s) { return String(s).replace(/[\\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim(); }
// فایل اکسل یک دوره (یا بازه دلخواه به‌جای jy) — cityId=0 همه شهرستان‌ها (همیشه تجمیعی)؛ side: 'a' تجمیعی، 's' خواهران، 'b' برادران
function sendExcel_(chatId, jy, jm, cityId, side) {
  cityId = num_(cityId);
  side = (cityId && (side === 's' || side === 'b')) ? side : 'a';
  var channelId = getSettingNum_('channel_id'), chat = channelId ? tgGetChat_(channelId) : null;
  var reports = readTable_('Reports'), posByTg = positionsByTg_(readTable_('Users'));
  var city = cityId ? getCityById_(cityId) : null;
  var list = excelPick_(reports, posByTg, jy, jm, cityId, side);
  var sheets = excelSheets_(list, cachedTable_('cities', 'Cities'), channelId, chat && chat.username ? chat.username : '');
  var scope = cityId ? (city ? city.name : 'شهرستان ' + cityId) + ' - ' + EXCEL_SIDE_FA[side] : 'همه شهرستان‌ها';
  var fileTag = isSpan_(jy) ? 'بازه ' + keyText_(jy.from).replace(/\//g, '-') + ' تا ' + keyText_(jy.to).replace(/\//g, '-') : periodName_(jy, jm);
  var fileName = safeFileName_('گزارش ' + fileTag + ' - ' + scope) + '.xlsx';
  var parts = xlsxBook_(sheets);
  var blob = Utilities.zip(parts.map(function (p) { return Utilities.newBlob(p.content, 'application/xml', p.name); }), fileName);
  blob.setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  var placed = 0, per = sheets.map(function (sh) { placed += sh.rows.length; return sh.type + ' ' + sh.rows.length; });
  var note = '';
  if (cityId) {
    var sc = sideCounts_(reports, posByTg, jy, jm, cityId), other = sc.v + sc.none;
    if (side === 'a' && other) note = '\nℹ️ شامل ' + (sc.v ? sc.v + ' گزارش مسئول فضای مجازی' : '') + (sc.v && sc.none ? ' و ' : '') + (sc.none ? sc.none + ' گزارش همکار بدون نقش' : '');
    if (side !== 'a' && other) note = '\nℹ️ ' + other + ' گزارش این شهرستان (مسئول فضای مجازی یا همکار بدون نقش) فقط در فایل «تجمیعی» است.';
  }
  if (placed < list.length) note += '\n⚠️ ' + (list.length - placed) + ' گزارش نوع کلاس نامعتبر داشت و در هیچ برگه‌ای نیامد.';
  return tgSendDocument_(chatId, blob, '📥 گزارش ' + periodName_(jy, jm) + ' — ' + scope +
    '\n🗓 برنامه‌های ' + periodRangeText_(jy, jm) + ' (بر اساس تاریخ برگزاری)' +
    '\nجمع: ' + list.length + ' گزارش تاییدشده — ' + per.join('، ') + note +
    '\n(فایل Excel با ' + faNum_(sheets.length) + ' برگه؛ روی لینک‌ها بزنید تا پست کانال باز شود)');
}

// ---------- خروجی اکسل کاربران هر نقش (پنل ← 👤 کاربران ← 📥 خروجی اکسل) ----------
// تیتر بالای برگه + ردیف / نام ناحیه / نام و نام خانوادگی / شماره تماس — همه ناحیه‌ها (ثابت)، فقط کاربران فعال (approved)
var STAFF_TITLES = ['مسئولین فضای مجازی', 'فرماندهان گردان خواهر', 'مسئولین نسرا خواهران', 'فرماندهان گردان برادر', 'مسئولین نسرا برادران', 'مدیران', 'مدیران رسانه محله استان']; // هم‌ترتیب POSITIONS
var STAFF_COLS = [['ردیف', 7], ['نام ناحیه', 20], ['نام و نام خانوادگی', 34], ['شماره تماس', 26]];
// فهرست ثابت: همه ناحیه‌ها به ترتیب برگه Cities، یک سطر برای هر ناحیه؛ ناحیه بدون مسئول ← نام و شماره خالی.
// اگر ناحیه‌ای بیش از یک نفر با این نقش داشته باشد، نام‌ها و شماره‌ها در همان سطر با «، » کنار هم می‌آیند.
function staffSheet_(users, cities, i) {
  var by = {};
  users.forEach(function (u) {
    if (u.status !== 'approved' || positionOf_(u.position) !== POSITIONS[i]) return;
    (by[num_(u.city_id)] = by[num_(u.city_id)] || []).push(u);
  });
  var missing = [];
  var rows = cities.map(function (c, k) {
    var list = (by[num_(c.city_id)] || []).sort(function (a, b) { return String(a.full_name).localeCompare(String(b.full_name), 'fa'); });
    if (!list.length) missing.push(c.name);
    return [k + 1, c.name,
      list.map(function (u) { return String(u.full_name || ''); }).join('، '),
      list.map(function (u) { return normalizePhone_(u.phone) || String(cellToStr_(u.phone) || ''); }).join('، ')];
  });
  var people = 0;
  Object.keys(by).forEach(function (cid) { if (cities.some(function (c) { return num_(c.city_id) === num_(cid); })) people += by[cid].length; });
  return { name: STAFF_TITLES[i], title: STAFF_TITLES[i], cols: STAFF_COLS, rows: rows, missing: missing, people: people };
}
// code: شماره نقش در POSITIONS یا 'a' = همه نقش‌ها (۵ برگه در یک فایل، به ترتیب نمایش)
function sendStaffExcel_(chatId, code) {
  var users = readTable_('Users'), cities = getCities_();
  var idx = code === 'a' ? DISTRICT_POSITIONS : [num_(code)]; // «مدیر» نقش ناحیه‌ای نیست و در این خروجی نمی‌آید
  var sheets = idx.map(function (i) { return staffSheet_(users, cities, i); });
  var title = code === 'a' ? 'مسئولین همه نقش‌ها' : sheets[0].title;
  var fileName = safeFileName_(title + ' - ' + todayJalaliStr_().replace(/\//g, '-')) + '.xlsx';
  var parts = xlsxBook_(sheets);
  var blob = Utilities.zip(parts.map(function (p) { return Utilities.newBlob(p.content, 'application/xml', p.name); }), fileName);
  blob.setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  var cap = code === 'a'
    ? '📥 ' + title + ' (۵ برگه)\n' + sheets.map(function (s) { return '• ' + s.title + ': ' + s.people + ' نفر' + (s.missing.length ? ' — ' + s.missing.length + ' ناحیه بدون مسئول' : ''); }).join('\n')
    : '📥 ' + title + ': ' + sheets[0].people + ' نفر' + (sheets[0].missing.length ? '\n⚠️ ناحیه‌های بدون ' + title + ' (' + sheets[0].missing.length + '): ' + sheets[0].missing.join('، ') : '\n✅ همه ناحیه‌ها پوشش دارند');
  return tgSendDocument_(chatId, blob, cut_(cap + '\n(همه ' + cities.length + ' ناحیه به ترتیب ثابت؛ ناحیه بدون مسئول = خانه خالی. فقط کاربران فعال)', 1000));
}

// ---------- 📑 کارنامه ناحیه (نظام‌نامه معیارهای ارزیابی و حدانتظارها — مدل ۵۰ برادر + ۵۰ خواهر با سرشکن مازاد) ----------
// حد انتظار هر شاخص = تعداد حوزه‌های بخش × ضریب ماهانه × طول دوره (۱ ماه، ۳ ماه، یا بازه دلخواه = روزها ÷ ۳۰)
// ضرایب ماهانه هر حوزه: حضوری ۳۱ نفر، مجازی ۲۱۷ نفر، خلاقانه ۶۲ نفر/بازدید، تولید محتوا ۳ مورد (Settings ← card_coefs)
// نمره هر بخش از ۵۰: حضوری ۱۸ + مجازی ۱۲ (سبد آموزش با سقف ۳۰ و جبران متقابل؛ مازادش به خلاقانه) + خلاقانه ۷.۵ + تولید ۱۰ + ارسال منظم ۲.۵
// نمره خام بیش از ۵۰ ← مازاد؛ تا اندازه کسری بخش دیگرِ همان ناحیه به آن سرشکن می‌شود. کل ناحیه از ۱۰۰؛ مقیاس نسرا = ۷۰ + ۰.۳ × نمره.
// تعداد حوزه‌ها در برگه Cities ستون‌های hoze_b (برادر) و hoze_s (خواهر)؛ خالی ← مقدار نظام‌نامه (CARD_BRANCHES_SEED).
var CARD_BRANCHES_SEED = { 1: [5, 5], 2: [3, 2], 3: [11, 11], 4: [11, 11], 5: [3, 3], 6: [4, 2], 7: [3, 2], 8: [1, 1], 9: [4, 2], 10: [2, 2],
  11: [3, 2], 12: [5, 4], 13: [2, 1], 14: [1, 1], 15: [2, 2], 16: [2, 1], 17: [4, 3], 18: [5, 4], 19: [5, 3], 20: [2, 2], 21: [2, 1],
  22: [6, 5], 23: [9, 6], 24: [2, 2], 25: [3, 2], 26: [8, 4], 27: [5, 3], 28: [2, 2], 29: [8, 6], 30: [2, 2], 31: [1, 1], 32: [2, 2] };
var CARD_COEFS_DEFAULT = '31,217,62,3';
var CARD_KEYS = ['hoz', 'maj', 'kha', 'tol'];
var CARD_TYPE_KEY = { 'حضوری': 'hoz', 'توانمندسازی': 'hoz', 'مجازی': 'maj', 'خلاقانه': 'kha', 'تولیدات': 'tol' }; // توانمندسازی حضوری ← آموزش حضوری ؛ توانمندسازی مجازی ← آموزش مجازی (cardKey_)
var CARD_LABEL = { hoz: 'آموزش حضوری', maj: 'آموزش مجازی', kha: 'سواد رسانه خلاقانه', tol: 'تولید محتوا' };
var CARD_UNIT = { hoz: 'نفر', maj: 'نفر', kha: 'نفر', tol: 'مورد' };
var CARD_MAX = { hoz: 18, maj: 12, kha: 7.5, tol: 10 };
var CARD_SIDE_FA = { b: 'برادران', s: 'خواهران', a: 'تجمیعی' };
var SEASONS_FA = ['بهار', 'تابستان', 'پاییز', 'زمستان'];
function round1_(x) { return Math.round((Number(x) || 0) * 10) / 10; }
function cardBranches_(city) {
  var d = CARD_BRANCHES_SEED[num_(city && city.city_id)] || [0, 0];
  var b = num_(city && city.hoze_b), s = num_(city && city.hoze_s);
  return { b: b > 0 ? b : d[0], s: s > 0 ? s : d[1] };
}
function cardCoefs_() {
  var a = String(getSetting_('card_coefs') || CARD_COEFS_DEFAULT).split(/[,،\s]+/).map(function (x) { return num_(toEnDigits_(x)); });
  var d = CARD_COEFS_DEFAULT.split(',').map(Number);
  return { hoz: a[0] > 0 ? a[0] : d[0], maj: a[1] > 0 ? a[1] : d[1], kha: a[2] > 0 ? a[2] : d[2], tol: a[3] > 0 ? a[3] : d[3] };
}
function textKey_(s) { var p = parseJalaliInput_(s); return p ? dateKey_(p.jy, p.jm, p.jd) : 0; }
// کد دوره داخل دکمه‌ها ← دوره کارنامه
//   m140508 = گزارش آبان ۱۴۰۵ (۲۱ مهر تا ۲۰ آبان) ؛ q14053 = پاییز ۱۴۰۵ (سه دوره مهر، آبان، آذر) ؛ r1405070114050730 = بازه دلخواه
// sel/jm همان چیزی است که inPeriod_ می‌خواهد؛ mult = ضریب طول دوره؛ periods = دوره‌های ماهانه برای «ارسال منظم گزارش»
function cardPeriod_(code) {
  code = String(code || '');
  var m, y, P = null, t = todayKey_(), i;
  if ((m = /^m(\d{4})(\d{2})$/.exec(code))) {
    y = +m[1]; var mo = +m[2];
    if (y < 1300 || mo < 1 || mo > 12) return null;
    var pr = periodRange_(y, mo);
    P = { kind: 'm', sel: y, jm: mo, mult: 1, periods: [{ jy: y, jm: mo }], from: textKey_(pr.from), to: textKey_(pr.to),
      title: 'گزارش ' + periodName_(y, mo) + ' (۱ ماهه)', multText: '۱ ماه' };
  } else if ((m = /^q(\d{4})([1-4])$/.exec(code))) {
    y = +m[1]; var q = +m[2], per = [];
    if (y < 1300) return null;
    for (i = 0; i < 3; i++) per.push({ jy: y, jm: q * 3 - 2 + i });
    var f = textKey_(periodRange_(y, per[0].jm).from), to = textKey_(periodRange_(y, per[2].jm).to);
    P = { kind: 'q', sel: { from: f, to: to }, jm: 0, mult: 3, periods: per, from: f, to: to, multText: '۳ ماه',
      title: SEASONS_FA[q - 1] + ' ' + y + ' (۳ ماهه: ' + per.map(function (p) { return JALALI_MONTHS[p.jm - 1]; }).join('، ') + ')' };
  } else if ((m = /^r(\d{8})(\d{8})$/.exec(code))) {
    var sp = makeSpan_(m[1], m[2]);
    if (!sp) return null;
    var a = keyToJalali_(sp.from), b = keyToJalali_(sp.to), p0 = reportPeriodOf_(a.jy, a.jm, a.jd), p1 = reportPeriodOf_(b.jy, b.jm, b.jd), list = [];
    for (i = 0; i < 400 && (p0.jy < p1.jy || (p0.jy === p1.jy && p0.jm <= p1.jm)); i++) { list.push(p0); p0 = nextJalaliMonth_(p0.jy, p0.jm); }
    var days = spanDays_(sp);
    P = { kind: 'r', sel: sp, jm: 0, mult: days / 30, periods: list, from: sp.from, to: sp.to,
      title: 'بازه دلخواه (' + days + ' روز)', multText: days + ' روز ÷ ۳۰ = ' + round1_(days / 30) + ' ماه' };
  }
  if (!P || !P.from || P.from > t) return null; // دوره‌ای که هنوز شروع نشده
  P.code = code;
  P.range = 'از ' + keyText_(P.from) + ' تا ' + keyText_(P.to);
  P.ongoing = P.to > t;
  return P;
}
// شاخص کارنامه یک گزارش: hoz / maj / kha / tol ؛ توانمندسازی بر اساس زیرشاخه (مجازی ← آموزش مجازی، بقیه ← آموزش حضوری)
function cardKey_(r) {
  var type = String(r.class_type || '').replace(/^#/, ''), key = CARD_TYPE_KEY[type];
  if (type === 'توانمندسازی' && subLabel_(r.class_sub) === 'مجازی') key = 'maj';
  return key || '';
}
// عملکرد واقعی هر بخش: فقط گزارش‌های تاییدشده همان ناحیه و همان دوره (تاریخ برگزاری)
// گزارش مسئول فضای مجازی یا همکار بدون نقش = «مشترک» ← به نسبت حوزه‌های برادر و خواهر تقسیم می‌شود
function cardActuals_(reports, posByTg, P, city, br) {
  var share = br.b + br.s ? br.b / (br.b + br.s) : 0.5, list = [], shared = 0;
  function blank() { return { hoz: 0, maj: 0, kha: 0, tol: 0, per: {} }; }
  var acc = { b: blank(), s: blank() };
  reports.forEach(function (r) {
    if (r.status !== 'approved' || num_(r.city_id) !== num_(city.city_id) || !inPeriod_(r, P.sel, P.jm)) return;
    var key = cardKey_(r);
    if (!key) return;
    var val = key === 'tol' ? 1 : num_(r.participants), sd = reportSide_(r, posByTg), per = reportPeriodOfRow_(r), pk = per ? per.jy * 100 + per.jm : 0;
    function add(x, f) { acc[x][key] += val * f; if (pk) acc[x].per[pk] = 1; }
    if (sd === 'b' || sd === 's') add(sd, 1); else { add('b', share); add('s', 1 - share); shared++; }
    list.push({ r: r, key: key, val: val, side: sd === 'b' || sd === 's' ? sd : 'x' });
  });
  return { b: acc.b, s: acc.s, list: list, shared: shared, share: share };
}
// نمره مستقل یک بخش از ۵۰ (عیناً فرمول‌های بخش ۵ نظام‌نامه)
function cardSideScore_(branches, a, P, coef) {
  var t = {}, r = {};
  CARD_KEYS.forEach(function (k) { t[k] = branches * coef[k] * P.mult; r[k] = t[k] > 0 ? a[k] / t[k] : 0; });
  var found = P.periods.filter(function (p) { return a.per[p.jy * 100 + p.jm]; }).length, n = P.periods.length;
  var pHoz = 18 * r.hoz, pMaj = 12 * r.maj, rawTrain = pHoz + pMaj, train = Math.min(30, rawTrain), spill = Math.max(0, rawTrain - 30);
  var rawKha = 7.5 * r.kha, kha = Math.min(7.5, rawKha + spill), tol = 10 * Math.min(1, r.tol), rep = 2.5 * (n ? Math.min(1, found / n) : 0);
  var raw = rawTrain + rawKha + tol + rep; // = سهم‌های سقف‌دار + «مازاد شاخص‌ها» (مازاد تولید محتوا منتقل نمی‌شود)
  return { branches: branches, t: t, a: a, r: r, found: found, n: n, pHoz: pHoz, pMaj: pMaj, train: train, rawKha: rawKha, kha: kha,
    spill: kha - Math.min(7.5, rawKha), tol: tol, rep: rep, extra: raw - (train + kha + tol + rep),
    raw: round1_(raw), indep: Math.min(50, round1_(raw)), surplus: Math.max(0, round1_(raw - 50)) };
}
function cardTier_(score100) { return score100 >= 85 ? 'عالی' : score100 >= 50 ? 'متوسط' : 'ضعیف'; }
function cardTierNasra_(score) { return score >= 90 ? 'عالی' : score >= 75 ? 'متوسط' : 'ضعیف'; }
// کارنامه کامل یک ناحیه (هر دو بخش + سرشکن)؛ برای کارنامه برادر/خواهر هم لازم است، چون سرشکن به بخش دیگر بستگی دارد
function cardResult_(reports, posByTg, P, city) {
  var br = cardBranches_(city), coef = cardCoefs_(), act = cardActuals_(reports, posByTg, P, city, br);
  var b = cardSideScore_(br.b, act.b, P, coef), s = cardSideScore_(br.s, act.s, P, coef);
  var b2s = round1_(Math.min(b.surplus, 50 - s.indep)), s2b = round1_(Math.min(s.surplus, 50 - b.indep));
  b.received = s2b; b.given = b2s; s.received = b2s; s.given = s2b;
  b.final = Math.min(50, round1_(b.indep + s2b)); s.final = Math.min(50, round1_(s.indep + b2s));
  var total = Math.min(100, round1_(b.final + s.final)), nasra = round1_(70 + 30 * total / 100);
  return { P: P, city: city, br: br, coef: coef, act: act, b: b, s: s, b2s: b2s, s2b: s2b, total: total, nasra: nasra,
    tier: cardTier_(total), tierNasra: cardTierNasra_(nasra) };
}
function cardNum_(x) { var v = round1_(x); return (v % 1 ? v.toFixed(1) : String(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function cardPct_(r) { return Math.round(r * 100) + '٪'; }
function spillText_(c) {
  if (c.b2s) return c.b2s.toFixed(1) + ' نمره از مازاد فعالیت برادر به خواهر سرشکن شد';
  if (c.s2b) return c.s2b.toFixed(1) + ' نمره از مازاد فعالیت خواهر به برادر سرشکن شد';
  if (c.b.surplus || c.s.surplus) return 'مازاد ' + (c.b.surplus ? 'برادر' : 'خواهر') + ' (' + Math.max(c.b.surplus, c.s.surplus).toFixed(1) + ' نمره) لازم نشد؛ بخش دیگر کامل است';
  return 'بدون سرشکن مازاد';
}
function cardSideLines_(x, name) { // سطرهای شاخص‌های یک بخش
  var L = [];
  CARD_KEYS.forEach(function (k) {
    var pts = k === 'hoz' ? x.pHoz : k === 'maj' ? x.pMaj : k === 'kha' ? Math.min(7.5, x.rawKha) : x.tol;
    L.push('• ' + CARD_LABEL[k] + ': ' + cardNum_(x.a[k]) + ' از ' + cardNum_(x.t[k]) + ' ' + CARD_UNIT[k] + ' — ' + cardPct_(x.r[k]) + ' — ' + cardNum_(pts) + ' از ' + CARD_MAX[k] +
      (k === 'kha' && x.spill > 0.05 ? ' (+' + cardNum_(x.spill) + ' از مازاد آموزش)' : ''));
    if (k === 'maj') L.push('   ↳ سبد آموزش (حضوری + مجازی، جبران متقابل): ' + cardNum_(x.train) + ' از 30');
  });
  L.push('• ارسال منظم گزارش: ' + x.found + ' از ' + x.n + ' دوره ماهانه — ' + cardNum_(x.rep) + ' از 2.5');
  if (x.extra > 0.05) L.push('• مازاد شاخص‌ها (فراتر از سقف‌ها): +' + cardNum_(x.extra));
  L.push('🧮 نمره مستقل ' + name + ': ' + cardNum_(x.indep) + ' از 50' + (x.surplus ? ' (نمره خام ' + cardNum_(x.raw) + '؛ مازاد ' + x.surplus.toFixed(1) + ')' : ''));
  return L;
}
function cardHead_(c, title) {
  var P = c.P;
  return [title, '🗓 ' + P.title, '📅 برنامه‌های ' + P.range + ' (بر اساس تاریخ برگزاری)'].concat(P.ongoing ? ['⏳ این دوره هنوز تمام نشده است؛ حد انتظار برای کل دوره حساب شده است.'] : []);
}
function cardText_(c, side, quality) {
  var L, P = c.P, shared = c.act.shared ? 'ℹ️ ' + c.act.shared + ' گزارش مشترک (مسئول فضای مجازی یا همکار بدون نقش) به نسبت حوزه‌ها تقسیم شد: برادر ' + Math.round(c.act.share * 100) + '٪، خواهر ' + Math.round((1 - c.act.share) * 100) + '٪' : '';
  if (side === 'b' || side === 's') {
    var x = c[side], nm = side === 'b' ? 'برادر' : 'خواهر';
    L = cardHead_(c, '📑 کارنامه ناحیه ' + c.city.name + ' — ' + CARD_SIDE_FA[side]);
    L.push('🏠 حوزه‌های ' + nm + ': ' + x.branches + ' — طول دوره: ' + P.multText, '', '📊 عملکرد از حد انتظار — تحقق — نمره');
    L = L.concat(cardSideLines_(x, nm));
    if (x.received) L.push('↔️ ' + spillText_(c) + ' (' + cardNum_(x.indep) + ' + ' + x.received.toFixed(1) + ')');
    else if (x.given) L.push('↔️ ' + spillText_(c));
    else if (x.surplus) L.push('↔️ ' + spillText_(c));
    L.push('━━━━━━━━', '⭐️ نمره نهایی ' + nm + ': ' + cardNum_(x.final) + ' از 50 (' + Math.round(x.final * 2) + '٪) — سطح: ' + cardTier_(x.final * 2));
  } else {
    L = cardHead_(c, '📑 کارنامه تجمیعی ناحیه ' + c.city.name);
    L.push('🏠 حوزه‌ها: برادر ' + c.br.b + ' + خواهر ' + c.br.s + ' = ' + (c.br.b + c.br.s) + ' — طول دوره: ' + P.multText);
    [['b', '👨 برادران'], ['s', '👩 خواهران']].forEach(function (z) { L.push('', z[1]); L = L.concat(cardSideLines_(c[z[0]], z[0] === 'b' ? 'برادر' : 'خواهر')); });
    L.push('', '↔️ سرشکن: ' + spillText_(c),
      '👨 نمره نهایی برادر: ' + cardNum_(c.b.final) + ' از 50' + (c.b.received ? ' (مستقل ' + cardNum_(c.b.indep) + ' + ' + c.b.received.toFixed(1) + ' از مازاد خواهر)' : ''),
      '👩 نمره نهایی خواهر: ' + cardNum_(c.s.final) + ' از 50' + (c.s.received ? ' (مستقل ' + cardNum_(c.s.indep) + ' + ' + c.s.received.toFixed(1) + ' از مازاد برادر)' : ''),
      '━━━━━━━━', '⭐️ نمره کل ناحیه: ' + cardNum_(c.total) + ' از 100 — سطح: ' + c.tier,
      '🎯 مقیاس نسرا (۷۰ تا ۱۰۰): ' + cardNum_(c.nasra) + ' — سطح در این مقیاس: ' + c.tierNasra);
  }
  if (shared) L.push(shared);
  if (quality) L.push('⭐️ کیفیت گزارشات (امتیاز ۱ تا ۵ ادمین‌ها؛ جدا از نمره کارنامه): ' + (quality.scored ? quality.avg + ' از 5' : 'بدون امتیاز'));
  return L.join('\n');
}
// اکسل کارنامه: برگه ۱ جدول کارنامه، برگه ۲ گزارش‌هایی که در محاسبه آمده‌اند (برای پیگیری عددها)
var CARD_COLS = [['بخش', 12], ['شاخص', 34], ['حد انتظار', 14], ['عملکرد واقعی', 14], ['درصد تحقق', 12], ['نمره', 10], ['سقف نمره', 10]];
var CARD_LIST_COLS = [['ردیف', 7], ['شماره گزارش', 12], ['تاریخ برگزاری', 13], ['نوع برنامه', 14], ['شاخص', 18], ['بخش', 22], ['تعداد (نفر/بازدید/مورد)', 16], ['موضوع', 40]];
function cardSheets_(c, side) {
  var rows = [], sides = side === 'a' ? ['b', 's'] : [side];
  function n1(v) { return round1_(v); }
  sides.forEach(function (sd) {
    var x = c[sd], nm = sd === 'b' ? 'برادر' : 'خواهر';
    rows.push([nm, 'تعداد حوزه‌های ' + nm + ': ' + x.branches + ' (حد انتظار = حوزه × ضریب ماهانه × ' + c.P.multText + ')', '', '', '', '', '']);
    CARD_KEYS.forEach(function (k) {
      var pts = k === 'hoz' ? x.pHoz : k === 'maj' ? x.pMaj : k === 'kha' ? Math.min(7.5, x.rawKha) : x.tol;
      rows.push([nm, CARD_LABEL[k] + ' (' + CARD_UNIT[k] + ')', n1(x.t[k]), n1(x.a[k]), cardPct_(x.r[k]), n1(pts), CARD_MAX[k]]);
      if (k === 'maj') rows.push([nm, 'سبد آموزش (حضوری + مجازی، جبران متقابل)', '', '', '', n1(x.train), 30]);
      if (k === 'kha' && x.spill > 0.05) rows.push([nm, 'سرریز مازاد آموزش به خلاقانه', '', '', '', n1(x.spill), '']);
    });
    rows.push([nm, 'ارسال منظم گزارش (دوره ماهانه)', x.n, x.found, cardPct_(x.n ? Math.min(1, x.found / x.n) : 0), n1(x.rep), 2.5]);
    if (x.extra > 0.05) rows.push([nm, 'مازاد شاخص‌ها (فراتر از سقف‌ها)', '', '', '', n1(x.extra), '']);
    rows.push([nm, 'نمره مستقل', '', '', '', n1(x.indep), 50]);
    if (x.surplus) rows.push([nm, 'مازاد قابل انتقال', '', '', '', x.surplus, '']);
    if (x.given) rows.push([nm, 'مازاد اهدایی به ' + (sd === 'b' ? 'خواهر' : 'برادر'), '', '', '', x.given, '']);
    if (x.received) rows.push([nm, 'مازاد دریافتی از ' + (sd === 'b' ? 'خواهر' : 'برادر'), '', '', '', x.received, '']);
    rows.push([nm, 'نمره نهایی ' + nm, '', '', Math.round(x.final * 2) + '٪', x.final, 50]);
    if (side !== 'a') rows.push([nm, 'سطح', '', '', '', cardTier_(x.final * 2), '']);
  });
  rows.push(['ناحیه', 'وضعیت سرشکن', '', '', '', spillText_(c), '']);
  if (side === 'a') {
    rows.push(['ناحیه', 'نمره کل ناحیه (۰ تا ۱۰۰)', '', '', '', c.total, 100], ['ناحیه', 'سطح', '', '', '', c.tier, ''],
      ['ناحیه', 'مقیاس نسرا (۷۰ تا ۱۰۰)', '', '', '', c.nasra, 100], ['ناحیه', 'سطح در مقیاس نسرا', '', '', '', c.tierNasra, '']);
  }
  var title = 'کارنامه ' + (side === 'a' ? 'تجمیعی ' : '') + 'ناحیه ' + c.city.name + (side === 'a' ? '' : ' — ' + CARD_SIDE_FA[side]) + ' — ' + c.P.title + ' — ' + c.P.range;
  var lst = c.act.list.filter(function (e) { return side === 'a' || e.side === side || e.side === 'x'; }).sort(function (p, q) {
    var dp = reportEventDate_(p.r), dq = reportEventDate_(q.r);
    return (dp ? dateKey_(dp.jy, dp.jm, dp.jd) : 0) - (dq ? dateKey_(dq.jy, dq.jm, dq.jd) : 0) || num_(p.r.report_id) - num_(q.r.report_id);
  }).map(function (e, i) {
    var d = reportEventDate_(e.r), shareTxt = e.side === 'x' ? 'مشترک (برادر ' + Math.round(c.act.share * 100) + '٪ / خواهر ' + Math.round((1 - c.act.share) * 100) + '٪)' : (e.side === 'b' ? 'برادر' : 'خواهر');
    return [i + 1, num_(e.r.report_id), d ? formatJalali_(d.jy, d.jm, d.jd) : '', String(e.r.class_type || '').replace(/^#/, ''), CARD_LABEL[e.key], shareTxt, e.val, String(e.r.subject || '')];
  });
  return [{ name: 'کارنامه', title: title, cols: CARD_COLS, rows: rows },
    { name: 'گزارش‌های محاسبه‌شده', title: 'گزارش‌های تاییدشده‌ای که در این کارنامه حساب شده‌اند (' + lst.length + ')', cols: CARD_LIST_COLS, rows: lst }];
}
function sendCardExcel_(chatId, P, city, side) {
  var c = cardResult_(readTable_('Reports'), positionsByTg_(readTable_('Users')), P, city);
  var sheets = cardSheets_(c, side), parts = xlsxBook_(sheets);
  var tag = P.kind === 'r' ? 'بازه ' + keyText_(P.from).replace(/\//g, '-') + ' تا ' + keyText_(P.to).replace(/\//g, '-') : P.title.replace(/\s*\(.*$/, '');
  var fileName = safeFileName_('کارنامه ' + city.name + ' - ' + CARD_SIDE_FA[side] + ' - ' + tag) + '.xlsx';
  var blob = Utilities.zip(parts.map(function (p) { return Utilities.newBlob(p.content, 'application/xml', p.name); }), fileName);
  blob.setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  var score = side === 'a' ? cardNum_(c.total) + ' از 100 (' + c.tier + ') — مقیاس نسرا ' + cardNum_(c.nasra) : cardNum_(c[side].final) + ' از 50 (' + cardTier_(c[side].final * 2) + ')';
  return tgSendDocument_(chatId, blob, cut_('📑 کارنامه ' + city.name + ' — ' + CARD_SIDE_FA[side] + '\n🗓 ' + P.title + '\n📅 ' + P.range + '\n⭐️ ' + score +
    '\n(برگه ۱: کارنامه؛ برگه ۲: گزارش‌هایی که حساب شده‌اند)', 1000));
}
// تعداد حوزه‌های خالی در Cities ← مقدار نظام‌نامه (installPhase4)؛ عددهای موجود دست نمی‌خورند
function fillCardBranches_() {
  var sh = sheet_('Cities'), rows = readTable_('Cities'), cb = SHEETS.Cities.indexOf('hoze_b') + 1, filled = 0;
  if (!sh || !rows.length || cb < 1) return 0;
  var vals = rows.map(function (c) {
    var d = CARD_BRANCHES_SEED[num_(c.city_id)] || ['', ''];
    var b = String(cellToStr_(c.hoze_b) || '').trim(), s = String(cellToStr_(c.hoze_s) || '').trim();
    if (!b && d[0] !== '') { b = String(d[0]); filled++; }
    if (!s && d[1] !== '') { s = String(d[1]); filled++; }
    return [b, s];
  });
  if (filled) sh.getRange(2, cb, vals.length, 2).setValues(vals);
  return filled;
}

// ---------- 👨‍🏫 مدرسان فعال (پنل ← مدرسان ← 📊 مدرسان فعال ← بازه ← ناحیه) ----------
// بازه = ماه جاری (۲۱ تا ۲۰) و ماه‌های قبل از آن: ۱، ۳، ۶ یا ۱۲ دوره ماهانه ؛ ملاک = تاریخ برگزاری / تولید
// فعالیت = هر گزارش تاییدشده‌ای که این شخص مدرس آن (حضوری، مجازی، توانمندسازی)، تولید کننده آن (تولیدات) یا صاحب کنش آن (کنش مدرسان) است.
// مدرس فعال = جمع فعالیت‌ها در بازه دست‌کم برابر تعداد ماه‌های بازه (۱ ماهه ← ۱ ، ۳ ماهه ← ۳ ، ۶ ماهه ← ۶ ، یک ساله ← ۱۲).
var ACTIVE_SPANS = [1, 3, 6, 12];
var ACTIVE_SPAN_FA = { 1: 'یک ماهه', 3: '۳ ماهه', 6: '۶ ماهه', 12: 'یک ساله' };
var ACTIVE_KIND = { 'حضوری': 'c', 'مجازی': 'c', 'توانمندسازی': 'c', 'تولیدات': 'p', 'کنش مدرسان': 'k' }; // c = کلاس/نشست ، p = تولید محتوا ، k = کنش مدرس
var ACTIVE_COLS = [['ردیف', 7], ['ناحیه', 18], ['نام مدرس / تولید کننده', 28], ['وضعیت', 12], ['جمع فعالیت', 11], ['کلاس / نشست', 11], ['تولید محتوا', 11], ['کنش مدرس', 11]];
var ACTIVE_SUM_COLS = [['ردیف', 7], ['ناحیه', 20], ['تعداد مدرسان', 13], ['مدرسان فعال', 13], ['غیرفعال', 11], ['جمع فعالیت', 12]];
// دوره‌های ماهانه بازه، قدیمی‌ترین اول ؛ آخرین = دوره جاری
function activeSpan_(months) {
  if (ACTIVE_SPANS.indexOf(num_(months)) === -1) return null;
  var cur = currentPeriod_(), list = [cur];
  for (var i = 1; i < months; i++) list.unshift(prevJalaliMonth_(list[0].jy, list[0].jm));
  var a = periodRange_(list[0].jy, list[0].jm).from, b = periodRange_(cur.jy, cur.jm).to;
  return { months: num_(months), periods: list, need: num_(months), from: a, to: b, fa: ACTIVE_SPAN_FA[months],
    range: 'از ' + a + ' تا ' + b, curName: JALALI_MONTHS[cur.jm - 1] };
}
// بازه برترین‌ها: دو بازه اخیر یا یک دوره ماهانه مشخص (۲۱ تا ۲۰)
function topSpan_(token) {
  token = String(token || '');
  if (token === '1' || token === '3') {
    var count = Number(token), today = todayJalali_(), bounds = [], list = [];
    for (var i = count; i >= 0; i--) {
      var y0 = today.jy, m0 = today.jm - i;
      while (m0 < 1) { m0 += 12; y0--; }
      bounds.push(j2d_(y0, m0, Math.min(today.jd, daysInJalaliMonth_(y0, m0))));
    }
    for (var j = 0; j < count; j++) list.push({ jy: 1, jm: j + 1, start: bounds[j] + 1, end: bounds[j + 1] });
    var f = d2j_(bounds[0] + 1), from = formatJalali_(f.jy, f.jm, f.jd), to = formatJalali_(today.jy, today.jm, today.jd);
    return { months: count, periods: list, need: count, from: from, to: to, fa: ACTIVE_SPAN_FA[count] + ' اخیر',
      range: 'از ' + from + ' تا ' + to, rolling: true, isCurrent: false };
  }
  if (!/^m\d{6}$/.test(token)) return null;
  var n = Number(token.slice(1)), y = Math.floor(n / 100), m = n % 100, cur = currentPeriod_();
  if (y < 1300 || m < 1 || m > 12 || n > cur.jy * 100 + cur.jm) return null;
  var range = periodRange_(y, m);
  return { months: 1, periods: [{ jy: y, jm: m }], need: 1, from: range.from, to: range.to,
    fa: JALALI_MONTHS[m - 1] + ' ' + y, range: 'از ' + range.from + ' تا ' + range.to,
    curName: JALALI_MONTHS[cur.jm - 1], isCurrent: y === cur.jy && m === cur.jm, topSelected: true };
}
// ستاد استان در آمار مدرسان جدا از ۳۲ ناحیه نگه داشته می‌شود.
function teacherCities_(includeProvince) {
  var cities = getCities_().slice();
  if (includeProvince || readTable_('Instructors').some(function (t) { return num_(t.city_id) === PROVINCE_CITY_ID; }) ||
      readTable_('Reports').some(function (r) { return num_(r.city_id) === PROVINCE_CITY_ID && r.instructor_name; })) cities.push(PROVINCE_CITY);
  return cities;
}
// نتیجه هر ناحیه: { cityId: [ {key, name, disabled, total, c, p, per:{yyyymm:n}, active} ] }
// همه مدرسان فهرست ناحیه (در فرم فعال) می‌آیند، حتی بدون فعالیت ؛ مدرسِ غیرفعال‌شده یا نامِ خارج از فهرست فقط اگر فعالیتی داشته باشد.
function teacherActivity_(reports, instructors, S) {
  var byId = {}, byNorm = {}, out = {}, idx = {}, pk = {};
  S.periods.forEach(function (p) { pk[p.jy * 100 + p.jm] = 1; });
  instructors.forEach(function (t) {
    byId[num_(t.instructor_id)] = t;
    byNorm[num_(t.city_id) + '|' + String(t.name_norm || normCmp_(t.name))] = t;
  });
  function entry(cid, key, name, disabled) {
    if (!idx[key]) {
      idx[key] = { key: key, cid: cid, name: name, disabled: !!disabled, total: 0, c: 0, p: 0, k: 0, per: {}, active: false, w: 0, ppl: 0, sN: 0, sSum: 0 };
      (out[cid] = out[cid] || []).push(idx[key]);
    }
    return idx[key];
  }
  // صاحب فعالیت گزارش: اول شناسه مدرس (همان ناحیه)، بعد نام یکسان‌شده در همان ناحیه، وگرنه همان نام
  function owner(r) {
    var kind = ACTIVE_KIND[cleanType_(r.class_type)], per = reportPeriodOfRow_(r);
    if (S.rolling) {
      var d = reportEventDate_(r), day = d && j2d_(d.jy, d.jm, d.jd);
      per = S.periods.filter(function (p) { return day >= p.start && day <= p.end; })[0];
    }
    if (S.topSelected && S.isCurrent) { var dt = reportEventDate_(r); if (dt && dateKey_(dt.jy, dt.jm, dt.jd) > todayKey_()) return null; }
    if (!kind || !per || !pk[per.jy * 100 + per.jm]) return null;
    var cid = num_(r.city_id), name = String(r.instructor_name || '').trim(), t = byId[num_(r.instructor_id)];
    if (!t || num_(t.city_id) !== cid) t = name ? byNorm[cid + '|' + normCmp_(name)] : null;
    if (!t && !name) return null;
    return t ? { kind: kind, per: per, cid: num_(t.city_id), key: 'i' + num_(t.instructor_id), name: String(t.name), disabled: String(t.is_active) === '0' }
      : { kind: kind, per: per, cid: cid, key: 'n' + cid + '|' + normCmp_(name), name: name, disabled: false };
  }
  instructors.forEach(function (t) { if (String(t.is_active) !== '0') entry(num_(t.city_id), 'i' + num_(t.instructor_id), String(t.name)); });
  reports.forEach(function (r) {
    if (r.status !== 'approved') return;
    var o = owner(r);
    if (!o) return;
    var e = entry(o.cid, o.key, o.name, o.disabled), pm = o.per.jy * 100 + o.per.jm;
    e.total++; e[o.kind]++; e.per[pm] = (e.per[pm] || 0) + 1;
    e.w += topWeight_(r); // 🏆 مدرسان برتر: واحد وزن‌دار
    if (o.kind === 'c') e.ppl += num_(r.participants);
    if (num_(r.score)) { e.sN++; e.sSum += num_(r.score); }
  });
  // گزارش ردشده امتیازدار فقط در «کیفیت» (میانگین امتیاز) حساب می‌شود — مثل نمره ماهانه ؛ فقط برای کسی که در فهرست هست
  reports.forEach(function (r) {
    if (r.status !== 'rejected' || !num_(r.score)) return;
    var o = owner(r), e = o && idx[o.key];
    if (e) { e.sN++; e.sSum += num_(r.score); }
  });
  Object.keys(out).forEach(function (cid) {
    out[cid].forEach(function (e) { e.active = e.total >= S.need; });
    out[cid].sort(function (a, b) { return (b.active - a.active) || (b.total - a.total) || a.name.localeCompare(b.name, 'fa'); });
  });
  return out;
}
function activeLine_(e, i) {
  var parts = [];
  if (e.c) parts.push(e.c + ' کلاس/نشست');
  if (e.p) parts.push(e.p + ' تولید محتوا');
  if (e.k) parts.push(e.k + ' کنش مدرس');
  return (i + 1) + '. ' + (e.disabled ? '🚫 ' : '') + e.name + ' — ' + (e.total ? e.total + ' فعالیت (' + parts.join('، ') + ')' : 'بدون فعالیت');
}
function activeHead_(S) {
  return ['🗓 بازه ' + S.fa + ': ' + S.range, '✅ معیار: دست‌کم ' + S.need + ' فعالیت (کلاس، نشست، تولید محتوا یا کنش مدرس) در این بازه — فقط گزارش‌های تاییدشده',
    '⏳ ماه جاری (' + S.curName + ') هنوز تمام نشده؛ فعالیت‌هایش تا امروز حساب شده است.'];
}
function activeCityText_(list, cityName, S) {
  list = list || [];
  var act = list.filter(function (e) { return e.active; }), rest = list.filter(function (e) { return !e.active; });
  var L = ['📊 مدرسان فعال — ' + cityName].concat(activeHead_(S), ['']);
  L.push('✅ مدرسان فعال (' + act.length + '):');
  L = L.concat(act.length ? act.map(activeLine_) : ['— هیچ مدرسی به حد فعال نرسیده است.']);
  L.push('', '⚪️ غیرفعال (' + rest.length + '):');
  L = L.concat(rest.length ? rest.map(activeLine_) : ['—']);
  if (list.some(function (e) { return e.disabled; })) L.push('', '🚫 = در فهرست مدرسان غیرفعال شده (در فرم دیده نمی‌شود) ولی در این بازه فعالیت داشته است.');
  var text = L.join('\n');
  return text.length > 3900 ? text.slice(0, 3850) + '\n…\n(فهرست کامل در فایل اکسل)' : text;
}
// اکسل: یک ناحیه ← یک برگه ؛ همه نواحی ← برگه خلاصه نواحی + برگه همه مدرسان. ستون‌های آخر = فعالیت هر ماه بازه
function activeSheets_(res, cities, S, cityId) {
  var cols = ACTIVE_COLS.concat(S.periods.map(function (p) { return [JALALI_MONTHS[p.jm - 1] + ' ' + p.jy, 11]; }));
  var picked = cityId ? cities.filter(function (c) { return num_(c.city_id) === num_(cityId); }) : cities, rows = [], sum = [];
  picked.forEach(function (c, k) {
    var list = res[num_(c.city_id)] || [], act = 0, tot = 0;
    list.forEach(function (e) {
      if (e.active) act++;
      tot += e.total;
      rows.push([rows.length + 1, c.name, e.name, (e.active ? 'فعال' : 'غیرفعال') + (e.disabled ? ' (حذف از فرم)' : ''), e.total, e.c, e.p, e.k]
        .concat(S.periods.map(function (p) { return e.per[p.jy * 100 + p.jm] || 0; })));
    });
    sum.push([k + 1, c.name, list.length, act, list.length - act, tot]);
  });
  var title = 'مدرسان فعال ' + (cityId ? 'ناحیه ' + picked[0].name : 'همه نواحی') + ' — بازه ' + S.fa + ' (' + S.range + ') — معیار: دست‌کم ' + S.need + ' فعالیت';
  var sheet = { name: 'مدرسان', title: title, cols: cols, rows: rows };
  return cityId ? [sheet] : [{ name: 'خلاصه نواحی', title: title, cols: ACTIVE_SUM_COLS, rows: sum }, sheet];
}
function sendActiveExcel_(chatId, months, cityId) {
  var S = activeSpan_(months), cities = teacherCities_(num_(cityId) === PROVINCE_CITY_ID), city = cityId ? getCityById_(cityId) : null;
  if (!S || (cityId && !city)) return null;
  var res = teacherActivity_(readTable_('Reports'), readTable_('Instructors'), S), sheets = activeSheets_(res, cities, S, cityId);
  var fileName = safeFileName_('مدرسان فعال ' + (city ? city.name : 'همه نواحی') + ' - ' + S.fa + ' - تا ' + S.to.replace(/\//g, '-')) + '.xlsx';
  var parts = xlsxBook_(sheets);
  var blob = Utilities.zip(parts.map(function (p) { return Utilities.newBlob(p.content, 'application/xml', p.name); }), fileName);
  blob.setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  var rows = sheets[sheets.length - 1].rows, act = rows.filter(function (r) { return r[3].indexOf('فعال') === 0; }).length;
  return tgSendDocument_(chatId, blob, cut_('📥 مدرسان فعال — ' + (city ? city.name : 'همه نواحی') + '\n🗓 بازه ' + S.fa + ': ' + S.range +
    '\n✅ ' + act + ' فعال از ' + rows.length + ' نفر (معیار: دست‌کم ' + S.need + ' فعالیت)' + (city ? '' : '\n(برگه ۱: خلاصه نواحی؛ برگه ۲: همه مدرسان)'), 1000));
}

// ---------- 🏆 مدرسان برتر (پنل ← مدرسان ← 🏆 مدرسان برتر ← بازه ← استان / ناحیه) ----------
// امتیاز از ۱۰۰ = حجم فعالیت وزن‌دار ۳۰ + کیفیت ۱۰ + اثرگذاری ۴۰ + استمرار ۱۵ + تنوع ۵
//   حجم فعالیت: واحد وزن‌دار ÷ بیشترینِ استان ؛ کیفیت: میانگین امتیاز ۱ تا ۵ (ردشده‌ها هم) ÷ ۵ ؛
//   اثرگذاری: جذر جمع شرکت‌کنندگان کلاس‌ها ÷ بیشترینِ استان ؛ استمرار: ماه‌های دارای فعالیت ÷ ماه‌های بازه ؛ تنوع: نوع‌های فعالیت ÷ ۳
// شرط رتبه: «فعال» در همان بازه + دست‌کم ۲ گزارش امتیازدار ؛ مساوی ← کیفیت بالاتر ← فعالیت بیشتر
var TOP_PARTS = [['vol', 'حجم فعالیت', 30], ['qual', 'کیفیت', 10], ['reach', 'اثرگذاری', 40], ['cons', 'استمرار', 15], ['div', 'تنوع', 5]];
var TOP_MIN_SCORED = 2;
var TOP_PROVINCE_N = 10;
var TOP_HEAVY_PRODUCTS = ['کلیپ', 'پادکست', 'موشن گرافیک'];
var TOP_MEDALS = ['🥇', '🥈', '🥉'];
// ضریب هر گزارش: حضوری ۳ ، مجازی ۲ ، توانمندسازی حضوری ۳ / مجازی ۲ ، کنش پژوهش ۳ / تبلیغ ۲ ، تولید کلیپ/پادکست/موشن ۳ / بقیه ۲
function topWeight_(r) {
  var t = cleanType_(r.class_type), sub = String(r.class_sub || '').replace(/^#/, '').replace(/_/g, ' ').trim();
  if (t === 'حضوری') return 3;
  if (t === 'مجازی') return 2;
  if (t === 'توانمندسازی') return sub === 'مجازی' ? 2 : 3;
  if (t === 'کنش مدرسان') return sub === 'پژوهش' ? 3 : 2;
  if (t === 'تولیدات') return TOP_HEAVY_PRODUCTS.indexOf(sub) !== -1 ? 3 : 2;
  return 0;
}
// خروجی: { ranked: [...] (رتبه استان) ، byCity: {cid: [...]} ، waiting: {cid: [...]} فعالِ بدون رتبه }
function topTeachers_(reports, instructors, cities, S) {
  var res = teacherActivity_(reports, instructors, S), cname = {}, all = [], ranked = [], byCity = {}, waiting = {};
  cities.forEach(function (c) { cname[num_(c.city_id)] = c.name; });
  cname[PROVINCE_CITY_ID] = PROVINCE_CITY.name;
  Object.keys(res).forEach(function (cid) { res[cid].forEach(function (e) { e.city = cname[num_(cid)] || ''; all.push(e); }); });
  all.forEach(function (e) {
    if (!e.active) return;
    if (e.sN < TOP_MIN_SCORED) { (waiting[e.cid] = waiting[e.cid] || []).push(e); return; }
    e.avg = e.sSum / e.sN;
    e.months = S.periods.filter(function (p) { return e.per[p.jy * 100 + p.jm]; }).length;
    e.kinds = (e.c ? 1 : 0) + (e.p ? 1 : 0) + (e.k ? 1 : 0);
    ranked.push(e);
  });
  var maxW = 0, maxR = 0;
  ranked.forEach(function (e) { maxW = Math.max(maxW, e.w); maxR = Math.max(maxR, Math.sqrt(e.ppl)); });
  ranked.forEach(function (e) {
    e.parts = {
      vol: maxW ? TOP_PARTS[0][2] * e.w / maxW : 0, qual: TOP_PARTS[1][2] * e.avg / 5, reach: maxR ? TOP_PARTS[2][2] * Math.sqrt(e.ppl) / maxR : 0,
      cons: TOP_PARTS[3][2] * e.months / S.months, div: TOP_PARTS[4][2] * e.kinds / 3
    };
    e.score = round1_(e.parts.vol + e.parts.qual + e.parts.reach + e.parts.cons + e.parts.div);
  });
  ranked.sort(function (a, b) { return (b.score - a.score) || (b.avg - a.avg) || (b.total - a.total) || a.name.localeCompare(b.name, 'fa'); });
  ranked.forEach(function (e, i) {
    e.rank = i + 1;
    (byCity[e.cid] = byCity[e.cid] || []).push(e);
    e.cityRank = byCity[e.cid].length;
  });
  return { ranked: ranked, byCity: byCity, waiting: waiting };
}
function topHead_(S) {
  return ['🗓 بازه ' + S.fa + ': ' + S.range,
    '📐 امتیاز از ۱۰۰: حجم فعالیت ۳۰ ، کیفیت ۱۰ ، اثرگذاری ۴۰ ، استمرار ۱۵ ، تنوع ۵',
    '✅ شرط رتبه: مدرس فعال این بازه (دست‌کم ' + S.need + ' فعالیت) + دست‌کم ' + TOP_MIN_SCORED + ' گزارش امتیازدار',
    S.isCurrent === false ? '' : '⏳ ماه جاری (' + S.curName + ') هنوز تمام نشده؛ فعالیت‌هایش تا امروز حساب شده است.'].filter(function (x) { return x; });
}
function topBadge_(n) { return TOP_MEDALS[n - 1] || (n + '.'); }
function topLine_(e, rank, withCity, S) {
  return topBadge_(rank) + ' ' + (e.disabled ? '🚫 ' : '') + e.name + (withCity ? ' — ' + e.city : '') + ' — ' + e.score + ' از 100\n' +
    '      ' + e.total + ' فعالیت · ⭐️ ' + round1_(e.avg) + ' · 👥 ' + e.ppl + ' نفر · 📆 ' + e.months + ' از ' + S.months + ' ماه';
}
function topProvinceText_(R, S) {
  var L = ['🏆 مدرسان برتر — استان'].concat(topHead_(S), ['']);
  if (!R.ranked.length) L.push('— هنوز هیچ مدرسی شرایط رتبه‌بندی را ندارد.');
  else {
    L.push('🏅 ' + Math.min(TOP_PROVINCE_N, R.ranked.length) + ' نفر اول از ' + R.ranked.length + ' مدرس رتبه‌دار:');
    R.ranked.slice(0, TOP_PROVINCE_N).forEach(function (e) { L.push(topLine_(e, e.rank, true, S)); });
  }
  var wait = 0;
  Object.keys(R.waiting).forEach(function (cid) { wait += R.waiting[cid].length; });
  if (wait) L.push('', '⚪️ ' + wait + ' مدرس فعال به‌خاطر کمتر از ' + TOP_MIN_SCORED + ' گزارش امتیازدار رتبه نگرفتند.');
  return L.join('\n');
}
function topCityText_(R, cityId, cityName, S) {
  var list = R.byCity[num_(cityId)] || [], wait = R.waiting[num_(cityId)] || [];
  var L = ['🏆 مدرسان برتر — ' + cityName].concat(topHead_(S), ['']);
  if (!list.length) L.push('— در این ناحیه هنوز هیچ مدرسی شرایط رتبه‌بندی را ندارد.');
  list.forEach(function (e) { L.push(topLine_(e, e.cityRank, false, S) + ' · رتبه استان: ' + e.rank); });
  if (wait.length) L.push('', '⚪️ فعال ولی بدون رتبه (کمتر از ' + TOP_MIN_SCORED + ' گزارش امتیازدار):', wait.map(function (e) { return '• ' + e.name + ' — ' + e.total + ' فعالیت، ' + e.sN + ' امتیازدار'; }).join('\n'));
  if (list.some(function (e) { return e.disabled; })) L.push('', '🚫 = در فهرست مدرسان غیرفعال شده (در فرم دیده نمی‌شود) ولی در این بازه فعالیت داشته است.');
  var text = L.join('\n');
  return text.length > 3900 ? text.slice(0, 3850) + '\n…\n(فهرست کامل در فایل اکسل)' : text;
}
var TOP_COLS = [['رتبه استان', 10], ['رتبه ناحیه', 10], ['ناحیه', 18], ['نام مدرس / تولید کننده', 28], ['امتیاز کل (از 100)', 14],
  ['حجم فعالیت (30)', 13], ['کیفیت (10)', 11], ['اثرگذاری (40)', 12], ['استمرار (15)', 12], ['تنوع (5)', 10],
  ['تعداد فعالیت', 11], ['واحد وزن‌دار', 11], ['میانگین امتیاز', 12], ['گزارش امتیازدار', 13], ['شرکت‌کنندگان', 12], ['ماه‌های فعال', 11], ['نوع‌های فعالیت', 12]];
var TOP_SUM_COLS = [['ردیف', 7], ['ناحیه', 20], ['مدرسان رتبه‌دار', 14], ['فعالِ بدون رتبه', 14], ['برترین مدرس ناحیه', 28], ['امتیاز', 10], ['رتبه استان', 11]];
function topSheets_(R, cities, S, cityId) {
  var list = cityId ? (R.byCity[num_(cityId)] || []) : R.ranked;
  var rows = list.map(function (e) {
    return [e.rank, e.cityRank, e.city, e.name + (e.disabled ? ' (حذف از فرم)' : ''), e.score, round1_(e.parts.vol), round1_(e.parts.qual), round1_(e.parts.reach),
      round1_(e.parts.cons), round1_(e.parts.div), e.total, e.w, round1_(e.avg), e.sN, e.ppl, e.months + ' از ' + S.months, e.kinds];
  });
  var city = cityId ? cities.filter(function (c) { return num_(c.city_id) === num_(cityId); })[0] : null;
  var title = 'مدرسان برتر ' + (city ? 'ناحیه ' + city.name : 'استان') + ' — بازه ' + S.fa + ' (' + S.range + ') — امتیاز از ۱۰۰: حجم فعالیت ۳۰، کیفیت ۱۰، اثرگذاری ۴۰، استمرار ۱۵، تنوع ۵';
  var sheet = { name: 'مدرسان برتر', title: title, cols: TOP_COLS, rows: rows };
  if (city) return [sheet];
  var sum = cities.map(function (c, k) {
    var l = R.byCity[num_(c.city_id)] || [], best = l[0];
    return [k + 1, c.name, l.length, (R.waiting[num_(c.city_id)] || []).length, best ? best.name : '', best ? best.score : '', best ? best.rank : ''];
  });
  return [sheet, { name: 'خلاصه نواحی', title: title, cols: TOP_SUM_COLS, rows: sum }];
}
function sendTopExcel_(chatId, months, cityId) {
  var S = topSpan_(months), cities = teacherCities_(num_(cityId) === PROVINCE_CITY_ID), city = cityId ? getCityById_(cityId) : null;
  if (!S || (cityId && !city)) return null;
  var R = topTeachers_(readTable_('Reports'), readTable_('Instructors'), cities, S), sheets = topSheets_(R, cities, S, cityId);
  var fileName = safeFileName_('مدرسان برتر ' + (city ? city.name : 'استان') + ' - ' + S.fa + ' - تا ' + S.to.replace(/\//g, '-')) + '.xlsx';
  var parts = xlsxBook_(sheets);
  var blob = Utilities.zip(parts.map(function (p) { return Utilities.newBlob(p.content, 'application/xml', p.name); }), fileName);
  blob.setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  var n = sheets[0].rows.length, first = n ? sheets[0].rows[0] : null;
  return tgSendDocument_(chatId, blob, cut_('📥 مدرسان برتر — ' + (city ? city.name : 'استان') + '\n🗓 بازه ' + S.fa + ': ' + S.range +
    '\n🏅 ' + n + ' مدرس رتبه‌دار' + (first ? '\n🥇 ' + first[3] + ' — ' + first[4] + ' از 100' : '') + (city ? '' : '\n(برگه ۱: رتبه‌بندی استان؛ برگه ۲: خلاصه نواحی)'), 1000));
}

// ---------- بکاپ ----------
function backupFolder_() {
  var id = getSetting_('backup_folder_id');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  var folder = DriveApp.createFolder(AUTO.BACKUP_FOLDER_NAME);
  setSetting_('backup_folder_id', folder.getId(), 'پوشه بکاپ‌های شبانه در Google Drive — دست نزنید');
  return folder;
}
// یک کپی کامل از فایل شیت در پوشه بکاپ + حذف بکاپ‌های قدیمی‌تر از backup_keep
function runBackup_() {
  var folder = backupFolder_();
  var stamp = todayJalaliStr_().replace(/\//g, '-') + ' ' + Utilities.formatDate(new Date(), 'Asia/Tehran', 'HH-mm');
  var copy = DriveApp.getFileById(ss_().getId()).makeCopy(AUTO.BACKUP_PREFIX + stamp, folder);
  var keep = Math.max(3, num_(autoSetting_('backup_keep')) || 14), files = [], it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.getName().indexOf(AUTO.BACKUP_PREFIX) === 0) files.push(f);
  }
  files.sort(function (a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
  var trashed = 0;
  files.slice(keep).forEach(function (f) { try { f.setTrashed(true); trashed++; } catch (e) { } });
  setSetting_('last_backup_at', todayJalaliStr_() + ' ساعت ' + Utilities.formatDate(new Date(), 'Asia/Tehran', 'HH:mm') + ' ✅', 'آخرین بکاپ موفق');
  return { name: copy.getName(), url: copy.getUrl(), folderUrl: folder.getUrl(), kept: Math.min(files.length, keep), trashed: trashed };
}
// تریگر شبانه (ساعت ۳ بامداد تهران)
function nightlyBackup() {
  var lock = LockService.getScriptLock();
  var locked = lock.tryLock(60000);
  try {
    runBackup_();
  } catch (e) {
    log_('error', 'nightlyBackup', e && e.message, '');
    superadminTgs_().forEach(function (tg) {
      tgSend_(tg, '⚠️ بکاپ شبانه ناموفق بود: ' + String(e && e.message || e).slice(0, 200) + '\nدر ویرایشگر Apps Script یک بار installPhase3 را Run کنید.');
    });
  } finally { if (locked) lock.releaseLock(); }
}

// ---------- تریگرها ----------
function ensureAutomationTriggers_() {
  var have = {};
  ScriptApp.getProjectTriggers().forEach(function (t) { have[t.getHandlerFunction()] = true; });
  if (!have.nightlyBackup) ScriptApp.newTrigger('nightlyBackup').timeBased().atHour(AUTO.BACKUP_HOUR).nearMinute(0).everyDays(1).inTimezone('Asia/Tehran').create();
  if (!have.bellDailyJobs) ScriptApp.newTrigger('bellDailyJobs').timeBased().atHour(7).nearMinute(0).everyDays(1).inTimezone('Asia/Tehran').create();
  if (!have.dailyJobs) ScriptApp.newTrigger('dailyJobs').timeBased().atHour(AUTO.DAILY_HOUR).nearMinute(0).everyDays(1).inTimezone('Asia/Tehran').create();
}
function ensureBackupTrigger_() { ensureAutomationTriggers_(); } // نام قدیمی؛ setup() همین را صدا می‌زند
function triggerStatus_() {
  var have = {};
  try { ScriptApp.getProjectTriggers().forEach(function (t) { have[t.getHandlerFunction()] = true; }); } catch (e) { }
  return { backup: !!have.nightlyBackup, daily: !!have.dailyJobs };
}

// نصب فاز ۳ — یک بار در ویرایشگر Run کنید
function installPhase3() {
  Object.keys(AUTO.DEFAULTS).forEach(function (k) {
    if (getSetting_(k) === null) setSetting_(k, AUTO.DEFAULTS[k], {
      backup_keep: 'تعداد بکاپ‌هایی که نگه داشته می‌شود',
      reminder_enabled: 'یادآوری ماهانه به شهرستان‌های بدون گزارش: 1 روشن، 0 خاموش',
      reminder_days: 'روزهای ماه شمسی برای یادآوری، با ویرگول؛ دوره هر ماه روز ۲۰ تمام می‌شود (مثلاً 15,18)',
      pending_alert_hours: 'هشدار گزارش معطل در گروه بررسی بعد از این چند ساعت (0 = خاموش)'
    }[k]);
  });
  ensureAutomationTriggers_();
  var r = runBackup_();
  bustCache_();
  Logger.log('✅ فاز ۳ نصب شد.');
  Logger.log('اولین بکاپ ساخته شد: ' + r.name);
  Logger.log('پوشه بکاپ‌ها در Google Drive: ' + r.folderUrl);
  Logger.log('تریگرها: بکاپ شبانه ساعت ' + AUTO.BACKUP_HOUR + ' بامداد و کارهای روزانه ساعت ' + AUTO.DAILY_HOUR + ' صبح (به وقت تهران).');
  Logger.log('حالا runTests را Run کنید و بعد Deploy ← Manage deployments ← Edit ← New version ← Deploy.');
}

// نصب فاز ۴ (دوره ۲۱ تا ۲۰، نقش‌ها، اکسل پنج‌برگه‌ای) — یک بار در ویرایشگر Run کنید؛ تکرارش بی‌خطر است.
function installPhase4() {
  if (!checkInstall()) { Logger.log('⛔️ نصب انجام نشد؛ اول فایل‌های بالا را درست کن.'); return; }
  ensureAutomationTriggers_();
  ensureSheets_(); // ستون‌های تازه: Users.position (با فهرست کشویی نقش‌ها) و Reports.submitter_position
  if (String(getSetting_('reminder_days') || '').replace(/\s/g, '') === '20,27') { // پیش‌فرض قدیمی با دوره ۲۱ تا ۲۰ جور نیست
    setSetting_('reminder_days', AUTO.DEFAULTS.reminder_days, 'روزهای ماه شمسی برای یادآوری، با ویرگول؛ دوره هر ماه روز ۲۰ تمام می‌شود (مثلاً 15,18)');
    Logger.log('روزهای یادآوری از 20,27 به ' + AUTO.DEFAULTS.reminder_days + ' تغییر کرد (چون دوره گزارش هر ماه روز ۲۰ تمام می‌شود).');
  }
  var hz = fillCardBranches_(); // کارنامه: تعداد حوزه‌های برادر/خواهر هر ناحیه (برگه Cities)
  if (!getSetting_('card_coefs')) setSetting_('card_coefs', CARD_COEFS_DEFAULT, 'کارنامه: ضریب ماهانه حد انتظار هر حوزه — حضوری، مجازی، خلاقانه، تولید محتوا (با ویرگول)');
  bustCache_();
  var active = readTable_('Users').filter(isActiveEmployee_);
  var noPos = active.filter(function (u) { return !positionOf_(u.position); }).length;
  var cur = currentPeriod_();
  Logger.log('✅ فاز ۴ نصب شد.');
  Logger.log('دوره فعلی: گزارش ' + periodName_(cur.jy, cur.jm) + ' — برنامه‌های ' + periodRangeText_(cur.jy, cur.jm));
  Logger.log('ستون‌های class_sub ، link و form_v (کپشن جداگانه هر نوع) به برگه Reports اضافه شد.');
  Logger.log('ستون kind (نوع پیوست: عکس، ویدیو، فایل، صوت) به برگه ReportPhotos اضافه شد.');
  Logger.log('ستون‌های score ، score_by و notice_msg_id (امتیاز ۱ تا ۵ هر گزارش) به برگه Reports اضافه شد.');
  Logger.log('برگه Samples (نمونه گزارش‌ها) آماده است؛ نمونه‌ها را از پنل /admin ← 📚 نمونه گزارش‌ها ثبت کنید.');
  Logger.log('همکاران فعال: ' + active.length + ' — بدون نقش: ' + noPos + ' (نقش را در برگه Users، ستون position از فهرست کشویی بگذارید، یا در پنل /admin ← کاربران؛ وگرنه بات دفعه بعد که از منو استفاده کنند، یک بار از خودشان می‌پرسد)');
  Logger.log('🖥 اسکای روم: برگه ClassRequests (درخواست‌های کلاس آنلاین و لینک‌های ارسال‌شده) آماده است.');
  Logger.log('📑 کارنامه: ستون‌های hoze_b و hoze_s (تعداد حوزه برادر/خواهر) در برگه Cities' + (hz ? ' — ' + hz + ' خانه خالی با عدد نظام‌نامه پر شد' : ' آماده است') + '؛ ضرایب در Settings ← card_coefs');
  Logger.log('حالا runTests را Run کنید و بعد Deploy ← Manage deployments ← Edit ← New version ← Deploy.');
}

// ---------- کارهای روزانه (تریگر ساعت ۱۰ صبح تهران) ----------
function dailyJobs() {
  var t = todayJalali_(), todayKey = formatJalali_(t.jy, t.jm, t.jd);
  var reports = readTable_('Reports');
  // خلاصه دوره: از روز ۲۱ (اولین اجرای بعد از پایان دوره ۲۱ تا ۲۰) برای همان ماه
  var doReminder = false, doSummary = false, pv = { jy: t.jy, jm: t.jm }, pvKey = pv.jy + '-' + pad2_(pv.jm);
  // نشانه‌گذاری زیر قفل (تا با doPost هم‌زمان در Settings ننویسیم)؛ ارسال‌ها بیرون از قفل
  var lock = LockService.getScriptLock(), locked = lock.tryLock(30000);
  try {
    if (autoSetting_('reminder_enabled') !== '0' && parseDaysList_(autoSetting_('reminder_days')).indexOf(t.jd) !== -1 &&
      getSetting_('last_reminder_jdate') !== todayKey) {
      setSetting_('last_reminder_jdate', todayKey, 'آخرین یادآوری ماهانه — دست نزنید');
      doReminder = true;
    }
    if (t.jd > PERIOD_END_DAY && getSetting_('last_monthly_summary') !== pvKey) {
      setSetting_('last_monthly_summary', pvKey, 'آخرین خلاصه ماهانه ارسال‌شده — دست نزنید');
      doSummary = true;
    }
  } finally { if (locked) lock.releaseLock(); }

  try { pendingAlert_(reports); } catch (e) { log_('error', 'dailyJobs:pending', e && e.message, ''); }
  if (doReminder) { try { sendMonthlyReminder_(reports, t, false); } catch (e) { log_('error', 'dailyJobs:reminder', e && e.message, ''); } }
  if (doSummary) { try { sendMonthlySummary_(reports, pv.jy, pv.jm); } catch (e) { log_('error', 'dailyJobs:summary', e && e.message, ''); } }
}
function pendingAlert_(reports) {
  var hours = num_(autoSetting_('pending_alert_hours')), groupId = getSettingNum_('review_group_id');
  if (!hours || !groupId) return 0;
  var cutoff = Utilities.formatDate(new Date(Date.now() - hours * 3600000), 'Asia/Tehran', 'yyyy-MM-dd HH:mm:ss');
  var list = overduePending_(reports, cutoff);
  if (!list.length) return 0;
  tgSend_(groupId, pendingAlertText_(list, hours), ikb_(list.slice(0, PENDING_ALERT_MAX).map(function (r) { return pendingRowBtns_(r, 'rq:' + r.report_id); })), groupThread_('review'));
  return list.length;
}
var PENDING_ALERT_MAX = 15;
function pendingTitle_(r, n) { return cut_(String(r.subject || '').trim() || String(r.class_type || '').replace(/^#/, '') || 'بدون موضوع', n || 35); } // موضوع؛ اگر خالی بود نوع برنامه
function pendingAlertText_(list, hours) {
  var lines = ['⏰ یادآوری بررسی: ' + list.length + ' گزارش بیش از ' + hours + ' ساعت در انتظار تایید/رد مانده است:'];
  list.slice(0, PENDING_ALERT_MAX).forEach(function (r) {
    var c = getCityById_(r.city_id);
    lines.push('• #' + r.report_id + ' — ' + (c ? c.name : '') + ' — ' + pendingTitle_(r) + (reviewInGroup_(r) ? '' : ' ⚠️ پیامش در این گروه نیست'));
  });
  if (list.length > PENDING_ALERT_MAX) lines.push('… و ' + (list.length - PENDING_ALERT_MAX) + ' مورد دیگر (پنل /admin ← ⏳ در انتظار بررسی)');
  lines.push('', '🔗 = رفتن به پیام همان گزارش در گروه (دکمه‌های تایید/رد زیر آن است)',
    '📨 = اگر پیامش پیدا نمی‌شود: گزارش با دکمه‌های تایید/رد دوباره در پایین همین گروه فرستاده می‌شود');
  return lines.join('\n');
}
// previewOnlyTg: اگر عدد باشد، فقط پیش‌نمایش برای همان ادمین فرستاده می‌شود (هیچ پیامی به کارمندان نمی‌رود)
function sendMonthlyReminder_(reports, t, previewOnlyTg) {
  var per = reportPeriodOf_(t.jy, t.jm, t.jd);
  var target = reminderTargets_(reports, readTable_('Users'), getCities_(), per.jy, per.jm);
  var monthName = JALALI_MONTHS[per.jm - 1], range = periodRangeText_(per.jy, per.jm);
  function textFor(cityName) {
    return '🔔 یادآوری\nهمکار گرامی، تا امروز هیچ گزارشی از شهرستان ' + cityName + ' برای «گزارش ' + monthName + '» (برنامه‌های ' + range + ') ثبت نشده است.\n' +
      'لطفاً گزارش برنامه‌های این دوره را از دکمه «' + MENU.NEW_REPORT + '» بفرستید 🌿';
  }
  var noStaff = target.cities.filter(function (c) { return !c.recipients.length; }).map(function (c) { return c.name; });
  var withStaff = target.cities.filter(function (c) { return c.recipients.length; });
  var summary = '🔔 یادآوری ماهانه (گزارش ' + monthName + ' ' + per.jy + ' — ' + range + ')\n' +
    'شهرستان‌های بدون گزارش: ' + target.cities.length + ' — گیرندگان: ' + target.totalRecipients + ' نفر\n' +
    (withStaff.length ? '• ' + withStaff.map(function (c) { return c.name + ' (' + c.recipients.length + ')'; }).join('، ') + '\n' : '') +
    (noStaff.length ? '⚠️ بدون همکار فعال در بات: ' + noStaff.join('، ') + '\n' : '');
  if (previewOnlyTg) {
    tgSend_(previewOnlyTg, '👁 پیش‌نمایش (هنوز برای کسی ارسال نشده)\n\n' + summary +
      '\nمتن نمونه‌ای که برای هر همکار می‌رود:\n—\n' + textFor(withStaff.length ? withStaff[0].name : '…') + '\n—\n' +
      'ارسال خودکار در روزهای ' + parseDaysList_(autoSetting_('reminder_days')).join(' و ') + ' هر ماه ساعت ' + AUTO.DAILY_HOUR + ' صبح انجام می‌شود.');
    return target;
  }
  if (!target.cities.length) return target;
  var ok = 0, fail = 0;
  withStaff.forEach(function (c) {
    c.recipients.forEach(function (tg) {
      if (tgSendQuiet_(tg, textFor(c.name), mainMenuKb_(tg))) ok++; else fail++;
      Utilities.sleep(40);
    });
  });
  superadminTgs_().forEach(function (tg) {
    tgSend_(tg, summary + 'ارسال موفق: ' + ok + (fail ? ' — ناموفق: ' + fail + ' (بات را بلاک کرده‌اند)' : ''));
  });
  return target;
}
function sendMonthlySummary_(reports, jy, jm) {
  var text = monthStatsText_(reports, jy, jm);
  superadminTgs_().forEach(function (tg) {
    tgSend_(tg, '🗓 خلاصه خودکار — دوره گزارش ' + periodName_(jy, jm) + ' تمام شد\n\n' + text);
    sendExcel_(tg, jy, jm, 0, 'a');
  });
}

// ---------- پیام همگانی (صف + تریگر یک‌باره تا doPost معطل نشود) ----------
// یک پیوست در هر پیام؛ متن بلندتر از سقف کپشن جداگانه و پیش از پیوست ارسال می‌شود.
function broadcastSend_(chatId, job, quiet) {
  var media = job.media, text = '📣 پیام از معاونت نسرا:' + (job.text ? '\n\n' + job.text : ''), kb = quiet ? mainMenuKb_(chatId) : null;
  function send(method, payload) { return quiet ? tgSendPayloadQuiet_(method, payload) : !!tgCall_(method, payload); }
  if (!media) { var tp = { chat_id: chatId, text: text }; if (kb) tp.reply_markup = kb; return { ok: send('sendMessage', tp), partial: false }; }
  var methods = { photo: 'sendPhoto', video: 'sendVideo', document: 'sendDocument', audio: 'sendAudio', voice: 'sendVoice', animation: 'sendAnimation' };
  if (!methods[media.kind] || !media.file_id) return { ok: false, partial: false };
  var separate = text.length > 1024, first = false;
  if (separate) { first = send('sendMessage', { chat_id: chatId, text: text }); if (!first) return { ok: false, partial: false }; }
  var p = { chat_id: chatId }; p[media.kind] = media.file_id;
  if (!separate) p.caption = text;
  if (kb) p.reply_markup = kb;
  var sent = send(methods[media.kind], p);
  return { ok: sent, partial: first && !sent };
}
function broadcastJob_() { var s = getProp_(AUTO.BC_PROP); if (!s) return null; try { return JSON.parse(s); } catch (e) { return null; } }
function enqueueBroadcast_(byTg, text, ids, label, media) {
  var cur = broadcastJob_();
  if (cur && cur.pos < cur.ids.length) return { ok: false, msg: 'یک پیام همگانی هنوز در حال ارسال است (' + cur.pos + ' از ' + cur.ids.length + '). بعد از پایانش دوباره تلاش کنید.' };
  if (!ids.length) return { ok: false, msg: 'هیچ گیرنده فعالی پیدا نشد.' };
  var job = { by: num_(byTg), text: String(text).slice(0, AUTO.BC_MAX_CHARS), ids: ids, pos: 0, ok: 0, fail: 0, label: label, at: nowStr_() };
  if (media) job.media = { kind: media.kind, file_id: media.file_id };
  var serialized = JSON.stringify(job);
  if (unescape(encodeURIComponent(serialized)).length > 9000) return { ok: false, msg: 'پیام یا تعداد گیرندگان برای صف بیش از حد است؛ متن را کوتاه‌تر کنید.' };
  setProp_(AUTO.BC_PROP, serialized);
  try { ScriptApp.newTrigger(AUTO.BC_HANDLER).timeBased().after(5000).create(); }
  catch (e) { PropertiesService.getScriptProperties().deleteProperty(AUTO.BC_PROP); return { ok: false, msg: 'ساخت تریگر ارسال ناموفق بود؛ مجوزهای Apps Script را بررسی کنید.' }; }
  return { ok: true, count: ids.length };
}
function processBroadcastQueue() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === AUTO.BC_HANDLER) ScriptApp.deleteTrigger(t); });
  var job = broadcastJob_();
  if (!job) return;
  var start = Date.now(), sentNow = 0;
  while (job.pos < job.ids.length && (Date.now() - start < AUTO.RUN_BUDGET_MS || sentNow === 0)) { // هر اجرا حداقل یک پیام جلو می‌رود
    sentNow++;
    var delivery = broadcastSend_(job.ids[job.pos], job, true);
    if (delivery.ok) job.ok++; else { job.fail++; if (delivery.partial) job.partial = num_(job.partial) + 1; }
    job.pos++;
    if (job.pos % 20 === 0) setProp_(AUTO.BC_PROP, JSON.stringify(job)); // ذخیره پیشرفت
    Utilities.sleep(40);
  }
  if (job.pos < job.ids.length) { // وقت این اجرا تمام شد؛ ادامه در اجرای بعدی
    setProp_(AUTO.BC_PROP, JSON.stringify(job));
    ScriptApp.newTrigger(AUTO.BC_HANDLER).timeBased().after(10000).create();
    return;
  }
  PropertiesService.getScriptProperties().deleteProperty(AUTO.BC_PROP);
  log_('warn', 'broadcast-done', job.label + ': ok ' + job.ok + ', fail ' + job.fail + ' (by ' + job.by + ')', '');
  tgSend_(job.by, '✅ پیام همگانی (' + job.label + ') ارسال شد.\nموفق: ' + job.ok + ' نفر' +
    (job.fail ? '\nناموفق: ' + job.fail + ' نفر (ممکن است بات را بلاک کرده باشند یا ارسال پیوست ناموفق شده باشد)' : '') +
    (job.partial ? '\n⚠️ از ناموفق‌ها، ' + job.partial + ' نفر فقط متن را دریافت کردند و پیوست نرسید.' : ''));
}
