// Admin.gs — فاز ۲: پنل مدیریت داخل بات (فقط ادمین‌ها، فقط در چت خصوصی) با دستور /admin
// بخش‌ها: گزارش‌های در انتظار، منتشرشده‌ها (ویرایش کپشن / حذف از کانال)، جستجوی گزارش با شماره،
// آمار ماهانه شهرستان‌ها، کاربران (فعال/غیرفعال و تغییر شهرستان)، مدرسان (افزودن/تغییر نام/غیرفعال)
// و ادمین‌ها (فقط سوپرادمین: افزودن/حذف دسترسی).
// فاز ۳ (همراه Automation.gs): پیام همگانی و «بکاپ و کارهای خودکار» (فقط سوپرادمین) + فایل اکسل ماهانه (همه ادمین‌ها).
// فاز ۴: آمار و اکسل بر اساس دوره ۲۱ تا ۲۰؛ اکسل شش‌برگه‌ای (هر بخش یک برگه) برای یک شهرستان (خواهر/برادر/تجمیعی) یا همه؛ تعیین نقش کاربر.
// آمار و اکسل «بازه دلخواه» (از تاریخ … تا تاریخ …): دکمه 🗓 بازه دلخواه در آمار ماهانه و در انتخاب ماه فایل اکسل.
// 📑 صدور کارنامه (آمار ماهانه ← صدور کارنامه): ۳ ماهه / بازه دلخواه / یک ماه ← ناحیه ← خواهر / برادر / تجمیعی (فرمول‌ها در Automation.gs).
// همه کال‌بک‌های پنل با «A:» شروع می‌شوند (کوتاه‌تر از ۶۴ بایت). حالت‌های ورود متن با «adm:» در Sessions.

var ADM_PER_PAGE = 8;

var USER_STATUS_FA = { pending: 'در انتظار تایید', approved: 'فعال ✅', rejected: 'ردشده ❌', disabled: 'غیرفعال ⛔️' };

// [کد فیلد، برچسب دکمه، نوع ورودی]
var REPORT_EDIT_FIELDS = [
  ['subject', '📄 موضوع', 'text'], ['operation', '💢 نام عملیات', 'text'],
  ['teacher', '👨‍🏫 مدرس/سخنران', 'text'], ['date', '🗓 تاریخ برگزاری', 'text'],
  ['time', '⏰ ساعت برگزاری', 'text'], ['participants', '🚻 تعداد نفرات', 'text'],
  ['place', '⭕️ مکان برگزاری', 'text'], ['class', 'نوع کلاس/برنامه', 'btn'],
  ['audience', '👥 نوع مخاطبین', 'btn'], ['duration', '⏳ مدت زمان', 'btn']
];
var REPORT_EDIT_PROMPTS = {
  subject: 'موضوع جدید را بنویسید:',
  operation: 'نام عملیات جدید را بنویسید.\n(برای خالی‌کردن «نام عملیات» فقط یک خط تیره - بفرستید)',
  teacher: 'نام و نام خانوادگی مدرس/سخنران را بنویسید:\n⚠️ بدون عنوان، لقب، مسئولیت، درجه یا رتبه.\n✅ درست: حامد کمال\n❌ غلط: دکتر کمال، آقای کمال، دکتر حامد کمال',
  date: 'تاریخ برگزاری را به شکل 1405/07/23 بنویسید (تاریخ آینده پذیرفته نمی‌شود):',
  time: 'ساعت برگزاری را به شکل 21:00 بنویسید:',
  participants: 'تعداد شرکت‌کنندگان را با عدد بنویسید (۱ تا ۵۰۰۰):',
  place: 'بستر / مکان برگزاری جدید را بنویسید:',
  views: 'تعداد بازدید را با عدد بنویسید:',
  platform: 'بستر برگزاری / انتشار جدید را بنویسید:', // فقط گزارش قدیمی؛ کلاس مجازیِ فرم تازه ← دکمه
  link: 'لینک جدید را بفرستید (برای «ندارد» فقط یک خط تیره - بفرستید):'
};
// بخش‌های قابل ویرایش هر گزارش در پنل: گزارش خیلی قدیمی ← همان فهرست قبلی ؛ بقیه ← دقیقاً بخش‌های کپشن همان نوع و همان نسخه
// (حضوری و خلاقانهِ فرم تازه: «🎯 مخاطبین» = عموم مردم / تجمعات میادین)
var STEP_TO_EDIT_FIELD = { class: 'class', sub: 'sub', aud: 'aud', act: 'act', operation: 'operation', subject: 'subject', teacher: 'teacher', date: 'date',
  hour: 'time', duration: 'duration', participants: 'participants', views: 'views', audience: 'audience', place: 'place',
  platform: 'platform', link: 'link' };
var EDIT_BTN_FIELDS = { class: 1, sub: 1, aud: 1, act: 1, audience: 1, duration: 1 };
function reportEditFields_(rep) {
  if (!isV2_(rep)) return REPORT_EDIT_FIELDS;
  var type = cleanType_(rep.class_type), flow = repFlow_(rep), steps = provinceMediaReport_(rep) ? [] : ['class'];
  if (!provinceMediaReport_(rep) && isV3_(rep) && flow.indexOf('aud') === -1 && audienceOptions_({ class_type: type }).length > 1) steps.push('aud');
  return steps.concat(flow).map(function (st) {
    var f = STEP_TO_EDIT_FIELD[st];
    return [f, stepLabel_(type, st), EDIT_BTN_FIELDS[f] ? 'btn' : 'text'];
  });
}

// ---------- ابزارهای خالص (در runTests تست می‌شوند) ----------
function parseJalaliInput_(raw) {
  var s = toEnDigits_(raw).trim().replace(/[\-.\s\u066B\u060C]+/g, '/').replace(/\/+/g, '/');
  var m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(s);
  if (!m) return null;
  var jy = parseInt(m[1], 10), jm = parseInt(m[2], 10), jd = parseInt(m[3], 10);
  if (jy < 1300 || jy > 1500 || !isValidJalali_(jy, jm, jd)) return null;
  return { jy: jy, jm: jm, jd: jd };
}
function parseTimeInput_(raw) {
  var s = toEnDigits_(raw).trim().replace(/[.\u066B\uFF1A]/g, ':');
  var m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return null;
  var h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
  if (h > 23 || mi > 59) return null;
  return pad2_(h) + ':' + pad2_(mi);
}
// آمار تاییدشده‌های دوره گزارش یک ماه (۲۱ ماه قبل تا ۲۰ همان ماه، بر اساس تاریخ برگزاری) برای هر شهرستان
function monthStats_(reports, cities, jy, jm) {
  var by = {};
  cities.forEach(function (c) { by[num_(c.city_id)] = { name: c.name, count: 0, people: 0 }; });
  var total = 0, people = 0, views = 0;
  reports.forEach(function (r) {
    if (r.status !== 'approved' || !inPeriod_(r, jy, jm)) return;
    var b = by[num_(r.city_id)];
    if (!b) return;
    b.count++; total++;
    if (isV2_(r) && r.class_type === 'خلاقانه') { views += num_(r.participants); return; } // «تعداد بازدید» شرکت‌کننده حساب نمی‌شود
    b.people += num_(r.participants); people += num_(r.participants);
  });
  var sc = monthScores_(reports, jy, jm);
  var rows = Object.keys(by).map(function (k) { var o = by[k], x = scoreOf_(sc, k); o.score = x.score; o.avg = x.avg; o.cover = x.cover; o.scored = x.scored; return o; });
  var active = rows.filter(function (r) { return r.count > 0; }) // رتبه: نمره ماهانه، بعد تعداد گزارش
    .sort(function (a, b) { return b.score - a.score || b.count - a.count || b.people - a.people; });
  var zero = rows.filter(function (r) { return r.count === 0; }).map(function (r) { return r.name; });
  return { rows: active, zero: zero, total: total, people: people, views: views };
}
// ⭐️ نمره ماهانه هر شهرستان (۰ تا ۵) = میانگین امتیاز گزارش‌های دوره × (تعداد بخش‌های کارشده ÷ ۵)
// • میانگین: همه گزارش‌های امتیازدار همان دوره (تاییدشده یا ردشده؛ حذف‌شده و در انتظار حساب نمی‌شوند)
// • بخش کارشده: از هر کدام از ۵ نوع CFG.SCORE_TYPES (حضوری، مجازی، توانمندسازی، خلاقانه، تولیدات) دست‌کم یک گزارش تاییدشده — کنش مدرسان جزو نمره نیست
// نمره ۵ یعنی: در هر ۵ بخش کار شده و همه گزارش‌ها امتیاز ۵ گرفته‌اند.
// keep (اختیاری): فقط گزارش‌هایی که keep(r) برایشان درست است — مثلاً «کیفیت گزارشات» برادران/خواهران در «گزارش‌های من»
function monthScores_(reports, jy, jm, keep) {
  var by = {};
  function b(cid) { return by[cid] || (by[cid] = { sum: 0, n: 0, types: {} }); }
  reports.forEach(function (r) {
    if ((r.status !== 'approved' && r.status !== 'rejected') || !inPeriod_(r, jy, jm)) return;
    if (keep && !keep(r)) return;
    var x = b(num_(r.city_id)), s = num_(r.score);
    if (s >= 1 && s <= 5) { x.sum += s; x.n++; }
    var t = String(r.class_type || '').replace(/^#/, '');
    if (r.status === 'approved' && CFG.SCORE_TYPES.indexOf(t) !== -1) x.types[t] = 1;
  });
  var out = {};
  Object.keys(by).forEach(function (cid) {
    var x = by[cid], cover = Object.keys(x.types).length, avg = x.n ? x.sum / x.n : 0;
    out[cid] = { avg: Math.round(avg * 10) / 10, scored: x.n, cover: cover, score: Math.round(avg * cover / CFG.SCORE_TYPES.length * 10) / 10 };
  });
  return out;
}
function scoreOf_(scores, cityId) { return scores[num_(cityId)] || { avg: 0, scored: 0, cover: 0, score: 0 }; }

function prevJalaliMonth_(jy, jm) { return jm === 1 ? { jy: jy - 1, jm: 12 } : { jy: jy, jm: jm - 1 }; }
function nextJalaliMonth_(jy, jm) { return jm === 12 ? { jy: jy + 1, jm: 1 } : { jy: jy, jm: jm + 1 }; }
function cut_(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

// ---------- ورود به پنل ----------
function handleAdminCommand_(msg) {
  var chatId = msg.chat.id, tg = msg.from.id;
  if (!isAdminTg_(tg)) { tgSend_(chatId, TXT.NO_ACCESS); return; }
  var s = getSession_(chatId, tg);
  if (String(s.state || '').indexOf('adm:') === 0) clearSession_(chatId, tg);
  showAdminPanel_(chatId, tg, 0);
}
function adminPanelText_() {
  var t = currentPeriod_(), reports = readTable_('Reports'), pending = 0, month = 0;
  reports.forEach(function (r) {
    if (r.status === 'pending') pending++;
    if (r.status === 'approved' && inPeriod_(r, t.jy, t.jm)) month++;
  });
  return '🛠 پنل مدیریت بات نسرا\n' +
    '• گزارش‌های در انتظار بررسی: ' + pending + '\n' +
    '• تاییدشده‌های گزارش ' + periodName_(t.jy, t.jm) + ' (' + periodRangeText_(t.jy, t.jm) + '): ' + month + '\n\n' +
    'یک بخش را انتخاب کنید:';
}
function adminPanelKb_(tg) {
  var t = currentPeriod_();
  var rows = [
    [btn_('⏳ در انتظار بررسی', 'A:p'), btn_('📢 منتشرشده‌ها', 'A:rl')],
    [btn_('🔎 گزارش با شماره', 'A:rf'), btn_('📊 آمار ماهانه', 'A:s:' + t.jy + ':' + t.jm)],
    [btn_('👤 کاربران', 'A:u'), btn_('👨‍🏫 مدرسان', 'A:t:0')],
    [btn_('📚 نمونه گزارش‌ها', 'A:e')]
  ];
  if (isSuperTg_(tg)) {
    rows.push([btn_('📣 پیام همگانی', 'A:b'), btn_('💾 بکاپ و خودکارها', 'A:k')]);
    rows.push([btn_('🛡 ادمین‌ها', 'A:a'), btn_('📡 کانال‌ها', 'A:c')]);
    rows.push([btn_('🔐 دسترسی نقش‌ها', 'A:q')]);
  }
  rows.push([btn_('✖️ بستن پنل', 'A:x')]);
  return ikb_(rows);
}
function showAdminPanel_(chatId, tg, editId) { panelOut_(chatId, editId, adminPanelText_(), adminPanelKb_(tg)); }
function panelOut_(chatId, editId, text, kb) {
  var res = null;
  if (editId) res = tgEdit_(chatId, editId, text, kb);
  if (!res) res = tgSend_(chatId, text, kb);
  return res;
}
function homeRow_() { return [btn_('🏠 پنل اصلی', 'A:m')]; }

// ---------- مسیریاب دکمه‌های پنل ----------
function handleAdminCb_(cb, s, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id, mid = cb.message.message_id;
  if (!isAdminTg_(tg)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  if (!cb.message.chat || cb.message.chat.type !== 'private') { tgAnswerCb_(cb.id, 'پنل مدیریت فقط در چت خصوصی بات کار می‌کند.', true); return; }
  // هر کلیک روی پنل، حالت «منتظر متن» قبلی را لغو می‌کند؛ اگر لازم باشد، خود دکمه حالت تازه می‌سازد
  var prev = { state: String(s.state || ''), data: s.data || {} }; // برای «ارسال» پیام همگانی که پیش‌نویسش در حالت قبلی است
  if (prev.state.indexOf('adm:') === 0) { s.state = ''; s.data = {}; saveSession_(chatId, tg, s); }
  var parts = data.split(':'), p = parts[1], a = parts[2], b = parts[3], c = parts[4];

  if (p === 'm') { tgAnswerCb_(cb.id); showAdminPanel_(chatId, tg, mid); return; }
  if (p === 'x') { tgAnswerCb_(cb.id); tgEdit_(chatId, mid, 'پنل مدیریت بسته شد. برای باز کردن دوباره: /admin', null); return; }

  // گزارش‌ها
  if (p === 'p') { tgAnswerCb_(cb.id); showPendingList_(chatId, mid); return; }
  if (p === 'rl') { tgAnswerCb_(cb.id); showPublishedList_(chatId, mid); return; }
  if (p === 'rf') {
    s.state = 'adm:findReport'; s.data = {}; saveSession_(chatId, tg, s);
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '🔎 شماره گزارش را بنویسید و بفرستید.\n(شماره گزارش در پیام «گزارش جدید برای بررسی» در گروه بررسی نوشته شده است)', ikb_([homeRow_()]));
    return;
  }
  if (p === 'r') { tgAnswerCb_(cb.id); showReportCard_(chatId, num_(a), mid); return; }
  if (p === 'rq') { // 📨 ارسال دوباره گزارش در انتظار به پایین گروه بررسی
    var rq = resendForReview_(num_(a));
    tgAnswerCb_(cb.id, rq.ok ? '📨 گزارش #' + a + ' دوباره در گروه بررسی فرستاده شد.' : rq.msg, !rq.ok);
    if (rq.ok) showReportCard_(chatId, num_(a), mid);
    return;
  }
  if (p === 're') {
    var rep = getReport_(num_(a));
    if (!rep || rep.status !== 'approved') { tgAnswerCb_(cb.id, 'فقط گزارش «تایید‌شده» را می‌توان ویرایش کرد.', true); return; }
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '✏️ ویرایش کپشن گزارش ' + a + ' در کانال\nکدام بخش عوض شود؟\n(عکس‌ها و فایل‌ها قابل تغییر نیستند؛ برای عوض‌کردن آن‌ها، گزارش را حذف کنید تا کارمند دوباره ثبت کند)', reportEditKb_(num_(a)));
    return;
  }
  if (p === 'rx') { tgAnswerCb_(cb.id); startReportFieldEdit_(chatId, tg, s, num_(a), b, mid); return; }
  if (p === 'rv' && b === 'class') { // گزارش تازه: نوعی که زیرشاخه دارد، اول زیرشاخه‌اش انتخاب شود
    var rp0 = getReport_(num_(a)), nt0 = CFG.CLASS_TYPES[num_(c)];
    if (rp0 && isV2_(rp0) && nt0 && hasSubs_(nt0)) {
      tgAnswerCb_(cb.id);
      var srows = [], srow = [];
      CLASS_SUBS[nt0].forEach(function (x, i) { srow.push(btn_(subLabel_(x), 'A:rw:' + a + ':' + num_(c) + ':' + i)); if (srow.length === 2) { srows.push(srow); srow = []; } });
      if (srow.length) srows.push(srow);
      srows.push([btn_('↩️ بازگشت', 'A:re:' + a)]);
      panelOut_(chatId, mid, '«' + nt0 + '» — کدام بخش؟', ikb_(srows));
      return;
    }
  }
  if (p === 'rw') { // تغییر نوع + زیرشاخه با هم
    var nt1 = CFG.CLASS_TYPES[num_(b)], sb1 = nt1 && CLASS_SUBS[nt1] ? CLASS_SUBS[nt1][num_(c)] : null, rp1 = getReport_(num_(a));
    if (!sb1 || !rp1 || rp1.status !== 'approved') { tgAnswerCb_(cb.id, 'گزینه نامعتبر است.', true); return; }
    tgAnswerCb_(cb.id, 'در حال ویرایش پست کانال…');
    var res1 = applyReportEdit_(num_(a), retypePatch_(rp1, nt1, sb1)); // مخاطبِ سازگار همراه نوع
    tgSend_(chatId, res1.ok ? '✅ کپشن پست کانال به‌روز شد.' + (res1.warn ? '\n⚠️ ' + res1.warn : '') + '\nاگر بخشی از کپشن تازه خالی مانده، از «✏️ ویرایش کپشن» تکمیلش کنید.' : '⚠️ ' + res1.msg);
    showReportCard_(chatId, num_(a), 0);
    return;
  }
  if (p === 'rv') {
    var patch = reportPatchFor_(getReport_(num_(a)), b, num_(c), tg);
    if (patch.error) { tgAnswerCb_(cb.id, patch.error, true); return; }
    tgAnswerCb_(cb.id, 'در حال ویرایش پست کانال…');
    var res = applyReportEdit_(num_(a), patch.patch);
    tgSend_(chatId, res.ok ? '✅ کپشن پست کانال به‌روز شد.' + (res.warn ? '\n⚠️ ' + res.warn : '') : '⚠️ ' + res.msg);
    showReportCard_(chatId, num_(a), 0);
    return;
  }
  if (p === 'rd') {
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '🗑 حذف گزارش ' + a + ' از کانال؟\nپست (همه عکس‌ها و فایل‌ها) از کانال پاک می‌شود، وضعیت گزارش «حذف‌شده» می‌شود و به کارمند اطلاع داده می‌شود.\nاین کار برگشت ندارد.',
      ikb_([[btn_('✅ بله، حذف کن', 'A:rD:' + a)], [btn_('↩️ نه، برگرد', 'A:r:' + a)]]));
    return;
  }
  if (p === 'rz') { // 🔄 تجدید نظر از کارت گزارش (برای گزارش‌هایی که پیامشان در گروه بالا رفته یا قبل از این امکان تصمیم گرفته شده‌اند)
    var rz = getReport_(num_(a));
    if (!rz || (rz.status !== 'approved' && rz.status !== 'rejected')) { tgAnswerCb_(cb.id, 'این گزارش تاییدشده یا ردشده نیست.', true); return; }
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '🔄 تجدید نظر گزارش ' + a + ' (' + STATUS_FA[rz.status] + ')؟\n' + reconsiderAskText_(rz) +
      '\nگزارش دوباره در پایین گروه بررسی فرستاده می‌شود و همکار پیام «در حال بازبینی دوباره» می‌گیرد.',
      ikb_([[btn_('✅ بله، تجدید نظر', 'A:rZ:' + a)], [btn_('↩️ نه، برگرد', 'A:r:' + a)]]));
    return;
  }
  if (p === 'rZ') {
    var rv = reconsiderReport_(num_(a), tg, fullNameOf_(cb.from), true);
    if (!rv.ok) { tgAnswerCb_(cb.id, rv.msg, true); return; }
    tgAnswerCb_(cb.id, 'انجام شد');
    panelOut_(chatId, mid, '🔄 گزارش ' + a + ' دوباره «در انتظار بررسی» است' + (rv.sent ? ' و در پایین گروه بررسی فرستاده شد؛ همان‌جا تایید یا رد کنید.' : '؛ ولی ارسال به گروه بررسی ناموفق بود — از کارت گزارش «📨 ارسال دوباره» را بزنید.') +
      (rv.warn ? '\n⚠️ ' + rv.warn : ''), ikb_([[btn_('↩️ کارت گزارش', 'A:r:' + a)], homeRow_()]));
    return;
  }
  if (p === 'rD') {
    var del = deletePublishedReport_(num_(a), tg);
    if (!del.ok) { tgAnswerCb_(cb.id, del.msg, true); return; }
    tgAnswerCb_(cb.id, 'حذف شد');
    var note = del.failed ? '\n⚠️ ' + del.failed + ' پیام از ' + del.total + ' پیام را بات نتوانست از کانال پاک کند (معمولاً پست‌های قدیمی‌تر از ۴۸ ساعت یا نبود اجازه «حذف پیام»)؛ لطفاً آن‌ها را دستی از کانال پاک کنید.' : '';
    panelOut_(chatId, mid, '🗑 گزارش ' + a + ' از کانال حذف شد و به کارمند اطلاع داده شد.' + note, ikb_([[btn_('📢 منتشرشده‌ها', 'A:rl')], homeRow_()]));
    return;
  }

  // آمار + فایل اکسل ماه
  if (p === 's') { tgAnswerCb_(cb.id); showMonthStats_(chatId, num_(a), num_(b), mid); return; }
  if (/^(sr|sa|sd|se|sf|sR|gr|ga|gd|ge|gf|gR)$/.test(p)) { handleSpanCb_(cb, s, p, a, b, chatId, tg, mid); return; }
  if (/^(g|gq|gm|gc|gs|gk|gx)$/.test(p)) { handleCardCb_(cb, p, parts, chatId, mid); return; }
  if (/^(sx|xm|xs|xc|xg|xa|xf)$/.test(p)) { handleExcelCb_(cb, parts, chatId, mid); return; }

  // فاز ۳: پیام همگانی و بکاپ/خودکارها (فقط سوپرادمین)
  if (/^(b|ba|bm|bc|bC|bp|bs|k|kb|kr|kt)$/.test(p)) {
    if (!isSuperTg_(tg)) { tgAnswerCb_(cb.id, 'این بخش فقط برای سوپرادمین است.', true); return; }
    handlePhase3Cb_(cb, s, prev, p, a, chatId, tg, mid);
    return;
  }

  // 🔐 دسترسی نقش‌ها + 🔒 بستن موقت ارسال گزارش (فقط سوپرادمین)
  if (/^(q|ql|qt|qa|qo|qu|qU|qc|qd|qm|qp|qr|qf|qz|qn|qS|qx)$/.test(p)) {
    if (!isSuperTg_(tg)) { tgAnswerCb_(cb.id, 'این بخش فقط برای سوپرادمین است.', true); return; }
    handleAccessCb_(cb, s, p, a, b, chatId, tg, mid);
    return;
  }

  // نمونه گزارش‌ها (همه ادمین‌ها)
  if (/^(e|et|ep|er|es|ed|eD)$/.test(p)) { handleSamplesAdminCb_(cb, s, prev, p, a, chatId, tg, mid); return; }

  // کانال‌های انتشار همزمان (فقط سوپرادمین)
  if (/^(c|ca|cr|cR)$/.test(p)) {
    if (!isSuperTg_(tg)) { tgAnswerCb_(cb.id, 'این بخش فقط برای سوپرادمین است.', true); return; }
    handleChannelsCb_(cb, s, p, a, chatId, tg, mid);
    return;
  }

  // کاربران: ۱) جستجو با شماره ۲) ناحیه ← نقش ← فهرست کاربران
  if (p === 'u') {
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '👤 کاربران — یکی را انتخاب کنید:', ikb_([[btn_('📱 جستجو با شماره', 'A:uf')], [btn_('🏙 انتخاب ناحیه', 'A:un')], [btn_('📥 خروجی اکسل', 'A:ux')], homeRow_()]));
    return;
  }
  if (p === 'ux') {
    tgAnswerCb_(cb.id);
    var sc0 = {};
    readTable_('Users').forEach(function (u) { var pi = POSITIONS.indexOf(positionOf_(u.position)); if (u.status === 'approved' && pi !== -1) sc0[pi] = (sc0[pi] || 0) + 1; });
    var xrows = positionButtons_('A:uX:', function (i) { return STAFF_TITLES[i] + ' (' + (sc0[i] || 0) + ')'; }, DISTRICT_POSITIONS); // مدیر نقش ناحیه‌ای نیست
    xrows.push([btn_('📚 همه نقش‌ها (۵ برگه در یک فایل)', 'A:uX:a')], usersBackRow_());
    panelOut_(chatId, mid, '📥 خروجی اکسل کاربران — کدام نقش؟\n(عدد داخل پرانتز = کاربران فعال)\nستون‌ها: ردیف / نام ناحیه / نام و نام خانوادگی / شماره تماس', ikb_(xrows));
    return;
  }
  if (p === 'uX') {
    if (a !== 'a' && !(/^\d$/.test(String(a)) && DISTRICT_POSITIONS.indexOf(num_(a)) !== -1)) { tgAnswerCb_(cb.id, 'نقش پیدا نشد.', true); return; }
    tgAnswerCb_(cb.id, 'در حال ساخت فایل…');
    if (!sendStaffExcel_(chatId, a)) tgSend_(chatId, '⚠️ ارسال فایل ناموفق بود؛ چند دقیقه دیگر دوباره امتحان کنید.');
    return;
  }
  if (p === 'uf') {
    s.state = 'adm:findUser'; s.data = {}; saveSession_(chatId, tg, s);
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '📱 جستجو با شماره\nشماره موبایل را بفرستید (مثل 09123456789).\n(بخشی از نام یا آیدی عددی تلگرام هم پذیرفته می‌شود.)', ikb_([usersBackRow_()]));
    return;
  }
  if (p === 'un') {
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '🏙 ناحیه را انتخاب کنید:\n(عدد داخل پرانتز = کاربران فعال آن ناحیه)',
      adminCitiesKb_('A:uR:', 'A:un:', 0, [[btn_('🏛 ستاد استان', 'A:uR:' + PROVINCE_CITY_ID)], usersBackRow_()], null, activeUsersByCity_(), 100));
    return;
  }
  if (p === 'uR') { tgAnswerCb_(cb.id); showCityRoles_(chatId, num_(a), mid); return; }
  if (p === 'uP') { tgAnswerCb_(cb.id); showCityRoleUsers_(chatId, num_(a), b, mid); return; }
  if (p === 'uc') { tgAnswerCb_(cb.id); showUserCard_(chatId, num_(a), mid); return; }
  if (p === 'ut') { toggleUser_(cb, chatId, num_(a), mid); return; }
  if (p === 'uy') {
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '🏙 شهرستان جدید این کاربر را انتخاب کنید:', adminCitiesKb_('A:us:' + a + ':', 'A:uy:' + a + ':', num_(b), [[btn_('↩️ بازگشت', 'A:uc:' + a)]], null));
    return;
  }
  if (p === 'us') { setUserCity_(cb, chatId, num_(a), num_(b), mid); return; }
  if (p === 'uq') {
    tgAnswerCb_(cb.id);
    var prow = positionButtons_('A:uQ:' + a + ':');
    prow.push([btn_('🚫 بدون نقش', 'A:uQ:' + a + ':x')], [btn_('↩️ بازگشت', 'A:uc:' + a)]);
    panelOut_(chatId, mid, '🎖 نقش این همکار در شهرستان را انتخاب کنید:\n(خواهر/برادر بودن گزارش‌هایش در فایل اکسل از همین نقش تعیین می‌شود؛ گزارش‌های قبلی‌اش با همان نقشی که موقع ارسال داشت می‌مانند)', ikb_(prow));
    return;
  }
  if (p === 'uQ') { setUserPosition_(cb, chatId, num_(a), b, mid); return; }

  // مدرسان: سه دکمه «📊 مدرسان فعال»، «🏆 مدرسان برتر» و «🏙 انتخاب ناحیه» (مدیریت: افزودن، تغییر نام، غیرفعال‌کردن)
  if (p === 't') { tgAnswerCb_(cb.id); panelOut_(chatId, mid, TEACHERS_MENU_TEXT, teachersMenuKb_()); return; }
  if (p === 'tv' || p === 'tw' || p === 'tx' || p === 'ty') { handleActiveTeachersCb_(cb, chatId, mid, p, a, b); return; }
  if (p === 'tb' || p === 'tf' || p === 'tp' || p === 'tn' || p === 'tq' || p === 'tz') { handleTopTeachersCb_(cb, chatId, mid, p, a, b); return; } // 🏆 مدرسان برتر
  if (p === 'tl') {
    tgAnswerCb_(cb.id);
    var counts = {};
    cachedTable_('instructors', 'Instructors').forEach(function (r) {
      if (String(r.is_active) !== '0') counts[num_(r.city_id)] = (counts[num_(r.city_id)] || 0) + 1;
    });
    panelOut_(chatId, mid, '👨‍🏫 مدیریت مدرسان\nشهرستان را انتخاب کنید (عدد داخل پرانتز = مدرسانی که در فرم دیده می‌شوند):',
      adminCitiesKb_('A:tc:', 'A:tl:', num_(a), [[btn_('🏛 ستاد استان (' + (counts[PROVINCE_CITY_ID] || 0) + ')', 'A:tc:' + PROVINCE_CITY_ID + ':0')], [btn_('↩️ مدرسان', 'A:t'), btn_('🏠 پنل اصلی', 'A:m')]], function (cid) { return ':0'; }, counts));
    return;
  }
  if (p === 'tc') { tgAnswerCb_(cb.id); showCityInstructors_(chatId, num_(a), num_(b), mid); return; }
  if (p === 'ti') { tgAnswerCb_(cb.id); showInstructorCard_(chatId, num_(a), mid); return; }
  if (p === 'tr') {
    var ins = getInstructorAny_(num_(a));
    if (!ins) { tgAnswerCb_(cb.id, 'مدرس پیدا نشد.', true); return; }
    s.state = 'adm:tRename'; s.data = { iid: num_(a) }; saveSession_(chatId, tg, s);
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '✏️ نام فعلی: ' + ins.name + '\nنام جدید مدرس را بنویسید:\n(نام در گزارش‌های قبلی عوض نمی‌شود؛ فقط از این به بعد)\n\n' + TXT.TEACHER_NAME_RULE, ikb_([[btn_('↩️ انصراف', 'A:ti:' + a)]]));
    return;
  }
  if (p === 'tt') { toggleInstructor_(cb, chatId, num_(a), mid); return; }
  if (p === 'ta') {
    s.state = 'adm:tAdd'; s.data = { cityId: num_(a) }; saveSession_(chatId, tg, s);
    tgAnswerCb_(cb.id);
    var cty = getCityById_(num_(a));
    panelOut_(chatId, mid, '➕ افزودن مدرس به شهرستان ' + (cty ? cty.name : '') + '\nنام و نام خانوادگی مدرس را بنویسید:\n\n' + TXT.TEACHER_NAME_RULE, ikb_([[btn_('↩️ انصراف', 'A:tc:' + a + ':0')]]));
    return;
  }

  // ادمین‌ها (فقط سوپرادمین)
  if (p === 'a' || p === 'aa' || p === 'ax' || p === 'aX') {
    if (!isSuperTg_(tg)) { tgAnswerCb_(cb.id, 'این بخش فقط برای سوپرادمین است.', true); return; }
    if (p === 'a') { tgAnswerCb_(cb.id); showAdminsList_(chatId, tg, mid); return; }
    if (p === 'aa') {
      s.state = 'adm:addAdmin'; s.data = {}; saveSession_(chatId, tg, s);
      tgAnswerCb_(cb.id);
      panelOut_(chatId, mid, '➕ افزودن ادمین جدید\n\nیکی از این دو راه:\n۱) آن شخص در همین بات /myid بزند و «آیدی عددی» را به شما بدهد؛ همان عدد را این‌جا بفرستید.\n۲) یا از 📎 ← Contact، مخاطب تلگرامی او را همین‌جا بفرستید.',
        ikb_([[btn_('↩️ انصراف', 'A:a')]]));
      return;
    }
    if (p === 'ax') {
      tgAnswerCb_(cb.id);
      var ad = findAdminRow_(num_(a));
      panelOut_(chatId, mid, '🚫 دسترسی ادمینِ «' + (ad ? ad.full_name : a) + '» برداشته شود؟', ikb_([[btn_('✅ بله، بردار', 'A:aX:' + a)], [btn_('↩️ نه', 'A:a')]]));
      return;
    }
    var rm = removeAdmin_(num_(a), tg);
    tgAnswerCb_(cb.id, rm.ok ? 'دسترسی برداشته شد' : rm.msg, !rm.ok);
    showAdminsList_(chatId, tg, mid);
    return;
  }
  tgAnswerCb_(cb.id);
}

// ---------- متن‌های ورودی در حالت‌های پنل ----------
function handleAdminText_(msg, s) {
  var chatId = msg.chat.id, tg = msg.from.id, text = cleanText_(msg.text);
  if (!isAdminTg_(tg)) { clearSession_(chatId, tg); tgSend_(chatId, TXT.NO_ACCESS); return; }
  var st = s.state, d = s.data || {};

  if (st === 'adm:findReport') {
    var rid = parseIntFa_(text.replace(/^#/, ''));
    if (!rid || !getReport_(rid)) { tgSend_(chatId, 'گزارشی با این شماره پیدا نشد. شماره را دوباره بنویسید یا /admin بزنید.'); return; }
    showReportCard_(chatId, rid, 0);
    return; // حالت می‌ماند تا بتوان شماره بعدی را هم فرستاد
  }
  if (st === 'adm:repField') {
    var rep = getReport_(num_(d.rid));
    var patch = reportPatchFor_(rep, d.field, text, tg);
    if (patch.error) { tgSend_(chatId, '⚠️ ' + patch.error + '\nدوباره بنویسید یا /admin بزنید.'); return; }
    clearSession_(chatId, tg);
    var res = applyReportEdit_(num_(d.rid), patch.patch);
    tgSend_(chatId, res.ok ? '✅ کپشن پست کانال به‌روز شد.' + (res.warn ? '\n⚠️ ' + res.warn : '') : '⚠️ ' + res.msg);
    showReportCard_(chatId, num_(d.rid), 0);
    return;
  }
  if (st === 'adm:span') {
    var sp = parseSpanInput_(text), cardMode = d.mode === 'g', P = sp && cardMode ? cardPeriod_('r' + sp.from + sp.to) : null;
    if (!sp || (cardMode && !P)) {
      tgSend_(chatId, '⚠️ تاریخ‌ها را نفهمیدم' + (sp ? ' (بازه هنوز شروع نشده است)' : '') + '. مثل این بنویسید:\n1405/07/01 تا 1405/07/30\n(سال چهاررقمی، ماه و روز درست)',
        ikb_([[btn_('🗓 بازه دلخواه', cardMode ? 'A:gr' : 'A:sr'), btn_('🏠 پنل اصلی', 'A:m')]]));
      return; // حالت می‌ماند تا دوباره بنویسد
    }
    clearSession_(chatId, tg);
    if (cardMode) showCardCities_(chatId, P, 0, 0); else showSpanStats_(chatId, sp, 0);
    return;
  }
  if (st === 'adm:findUser') {
    var hits = findUsers_(text);
    if (!hits.list.length) { tgSend_(chatId, 'کاربری پیدا نشد. شماره را دوباره بفرستید یا از «🏙 انتخاب ناحیه» پیدا کنید.', ikb_([usersBackRow_()])); return; }
    var rows = hits.list.map(function (u) { return [userBtn_(u, true)]; });
    rows.push(usersBackRow_());
    tgSend_(chatId, '👤 ' + hits.total + ' کاربر پیدا شد' + (hits.total > hits.list.length ? ' (' + hits.list.length + ' مورد اول نمایش داده شد؛ دقیق‌تر جستجو کنید)' : '') + ':', ikb_(rows));
    return; // حالت می‌ماند برای جستجوی بعدی
  }
  if (st === 'adm:tRename') {
    var r1 = renameInstructor_(num_(d.iid), text);
    if (!r1.ok) { tgSend_(chatId, '⚠️ ' + r1.msg + '\nدوباره بنویسید یا /admin بزنید.'); return; }
    clearSession_(chatId, tg);
    tgSend_(chatId, '✅ نام مدرس تغییر کرد.');
    showInstructorCard_(chatId, num_(d.iid), 0);
    return;
  }
  if (st === 'adm:tAdd') {
    var r2 = addInstructorAdmin_(num_(d.cityId), text, tg);
    if (!r2.ok) { tgSend_(chatId, '⚠️ ' + r2.msg + '\nدوباره بنویسید یا /admin بزنید.'); return; }
    clearSession_(chatId, tg);
    tgSend_(chatId, '✅ ' + r2.msg);
    showCityInstructors_(chatId, num_(d.cityId), 0, 0);
    return;
  }
  if (st === 'adm:bcText') {
    if (!isSuperTg_(tg)) { clearSession_(chatId, tg); tgSend_(chatId, TXT.NO_ACCESS); return; }
    var body = String(msg.text || '').trim();
    if (!body) { tgSend_(chatId, 'متن پیام خالی است؛ دوباره بنویسید.'); return; }
    if (body.length > AUTO.BC_MAX_CHARS) { tgSend_(chatId, '⚠️ حداکثر ' + AUTO.BC_MAX_CHARS + ' حرف مجاز است. متن را کوتاه‌تر کنید.'); return; }
    d.text = body; s.state = 'adm:bcMedia'; s.data = d; saveSession_(chatId, tg, s);
    tgSend_(chatId, '📎 در صورت نیاز یک عکس، ویدئو، فایل، صوت یا ویس بدون کپشن بفرستید؛ یا برای پیام متنی «بدون پیوست» را بزنید.', ikb_([[btn_('➡️ بدون پیوست', 'A:bp')], [btn_('❌ انصراف', 'A:m')]]));
    return;
  }
  if (st === 'adm:bcMedia') { tgSend_(chatId, 'لطفاً یک پیوست بدون کپشن بفرستید یا «بدون پیوست» را بزنید. برای شروع دوباره /admin را بزنید.'); return; }
  if (st === 'adm:lockMsg') { // ✍️ پیام بستن ارسال گزارش
    if (!isSuperTg_(tg)) { clearSession_(chatId, tg); tgSend_(chatId, TXT.NO_ACCESS); return; }
    var lm = String(msg.text || '').trim(), L0 = submitLock_();
    if (!L0) { clearSession_(chatId, tg); tgSend_(chatId, 'ارسال گزارش الان بسته نیست؛ اول نقش‌ها را ببندید.'); showLockPanel_(chatId, 0); return; }
    if (lm.length > 300) { tgSend_(chatId, '⚠️ متن ' + lm.length + ' حرف است؛ حداکثر ۳۰۰ حرف. کوتاه‌ترش کنید و دوباره بفرستید.'); return; }
    clearSession_(chatId, tg);
    L0.msg = lm === '-' || lm === '−' ? '' : lm;
    saveSubmitLock_(L0, tg, L0.msg ? 'msg' : 'msg-clear');
    tgSend_(chatId, L0.msg ? '✅ پیام ذخیره شد.' : '✅ پیام حذف شد (متن پیش‌فرض نشان داده می‌شود).');
    showLockPanel_(chatId, 0);
    return;
  }
  if (st === 'adm:addChannel') {
    if (!isSuperTg_(tg)) { clearSession_(chatId, tg); tgSend_(chatId, TXT.NO_ACCESS); return; }
    var ref = parseChannelRef_(text);
    if (!ref) { tgSend_(chatId, '⚠️ آیدی کانال را مثل ‎@channel_name‎ یا لینک ‎t.me/channel_name‎ بفرستید، یا یک پست متنی از کانال را فوروارد کنید. (انصراف: /admin)'); return; }
    var ch = tgGetChat_(ref);
    if (!ch || ch.type !== 'channel') { tgSend_(chatId, '⚠️ کانالی با «' + ref + '» پیدا نشد یا بات عضو آن نیست. بات را در کانال ادمین کنید و دوباره بفرستید. (انصراف: /admin)'); return; }
    addExtraChannel_(chatId, tg, ch.id, ch.title || ref);
    return;
  }
  if (st === 'adm:addAdmin') {
    if (!isSuperTg_(tg)) { clearSession_(chatId, tg); tgSend_(chatId, TXT.NO_ACCESS); return; }
    var digits = toEnDigits_(text).trim();
    if (!/^\d{5,15}$/.test(digits)) { tgSend_(chatId, '⚠️ فقط «آیدی عددی» (همان عددی که /myid نشان می‌دهد) را بفرستید، یا مخاطب تلگرامی را از 📎 ارسال کنید.'); return; }
    finishAddAdmin_(chatId, tg, num_(digits), '');
    return;
  }
  clearSession_(chatId, tg);
  showAdminPanel_(chatId, tg, 0);
}
// مخاطب فرستاده‌شده در حالت افزودن ادمین
function handleAdminContact_(msg, s) {
  var chatId = msg.chat.id, tg = msg.from.id, c = msg.contact;
  if (!isSuperTg_(tg)) { clearSession_(chatId, tg); tgSend_(chatId, TXT.NO_ACCESS); return; }
  if (!c.user_id) { tgSend_(chatId, '⚠️ این مخاطب حساب تلگرام ندارد (یا تلگرام آیدی‌اش را نداد). راه دیگر: خود آن شخص در بات /myid بزند و عدد را برایتان بفرستد.'); return; }
  finishAddAdmin_(chatId, tg, num_(c.user_id), normalizeName_(((c.first_name || '') + ' ' + (c.last_name || '')).trim()));
}
function finishAddAdmin_(chatId, tg, newTg, nameHint) {
  var r = addAdmin_(newTg, nameHint, true);
  if (!r.ok) { tgSend_(chatId, '⚠️ ' + r.msg); return; }
  clearSession_(chatId, tg);
  tgSend_(chatId, '✅ «' + r.name + '» ادمین شد.\n' +
    (r.notified ? 'به خودش هم خبر دادم.' : 'نتوانستم به خودش پیام بدهم (هنوز بات را استارت نکرده)؛ بگویید یک بار /start بزند.') +
    '\n⚠️ یادتان باشد او را عضو گروه بررسی «ادمین‌ها» هم بکنید تا گزارش‌ها را ببیند.');
  showAdminsList_(chatId, tg, 0);
}

// ---------- گزارش‌ها ----------
function showPendingList_(chatId, mid) {
  var list = readTable_('Reports').filter(function (r) { return r.status === 'pending'; })
    .sort(function (a, b) { return num_(a.report_id) - num_(b.report_id); });
  var lines = ['⏳ گزارش‌های در انتظار بررسی: ' + list.length];
  var rows = [];
  list.slice(0, 15).forEach(function (r) {
    var cty = getCityById_(r.city_id);
    lines.push('• #' + r.report_id + ' — ' + (cty ? cty.name : '') + ' — ' + pendingTitle_(r, 30) + ' — آخرین ارسال: ' + String(cellToStr_(r.updated_at)).slice(0, 16) + (reviewInGroup_(r) ? '' : ' ⚠️ پیامش در گروه نیست'));
    rows.push([btn_('#' + r.report_id + ' · ' + (cty ? cty.name : '') + ' · ' + pendingTitle_(r, 20), 'A:r:' + r.report_id)]);
  });
  if (list.length > 15) lines.push('… و ' + (list.length - 15) + ' مورد دیگر');
  if (list.length) lines.push('\nتایید/رد با دکمه‌های همان پیام در گروه بررسی انجام می‌شود. روی هر گزارش بزنید: «🔗 برو به پیام» یا اگر پیدا نمی‌شود «📨 ارسال دوباره» به پایین گروه.');
  else lines.push('\nهمه گزارش‌ها بررسی شده‌اند 👌');
  rows.push(homeRow_());
  panelOut_(chatId, mid, lines.join('\n'), ikb_(rows));
}
function showPublishedList_(chatId, mid) {
  var list = readTable_('Reports').filter(function (r) { return r.status === 'approved'; })
    .sort(function (a, b) { return num_(b.report_id) - num_(a.report_id); }).slice(0, ADM_PER_PAGE);
  var rows = list.map(function (r) {
    var cty = getCityById_(r.city_id);
    return [btn_('#' + r.report_id + ' · ' + (cty ? cty.name : '') + ' · ' + cut_(r.subject, 22), 'A:r:' + r.report_id)];
  });
  rows.push([btn_('🔎 گزارش با شماره', 'A:rf')]);
  rows.push(homeRow_());
  panelOut_(chatId, mid, list.length ? '📢 آخرین گزارش‌های منتشرشده در کانال — برای ویرایش یا حذف یکی را انتخاب کنید:' : 'هنوز گزارشی منتشر نشده است.', ikb_(rows));
}
function reportCardText_(rep) {
  var cty = getCityById_(rep.city_id);
  var lines = [
    (STATUS_EMOJI[rep.status] || '') + ' گزارش شماره ' + rep.report_id + ' — ' + (STATUS_FA[rep.status] || rep.status),
    'کارمند: ' + rep.employee_name,
    'شهرستان: ' + (cty ? cty.name : '—'),
  ].concat(reportSummaryLines_(rep), ['دفعات ارسال مجدد: ' + num_(rep.resubmit_count)]);
  if (rep.status === 'approved') lines.push('تاریخ درج در کانال: ' + String(cellToStr_(rep.publish_jalali)));
  if (rep.status === 'approved' || rep.status === 'rejected') lines.push('⭐️ امتیاز: ' + (num_(rep.score) ? num_(rep.score) + ' از 5' : 'هنوز ثبت نشده (از پیام همین گزارش در گروه بررسی)'));
  if (rep.status === 'pending') lines.push('\nتصمیم درباره این گزارش در گروه بررسی گرفته می‌شود.' +
    (reviewInGroup_(rep) ? '' : '\n⚠️ پیام بررسی این گزارش در گروه فعلی نیست؛ «📨 ارسال دوباره» را بزنید.'));
  return lines.join('\n');
}
// خلاصه گزارش برای کارت پنل — فقط بخش‌های همان نوع
function reportSummaryLines_(rep) {
  if (!isV2_(rep)) return [
    'نوع: ' + rep.class_type + ' — مخاطب: ' + rep.audience,
    'موضوع: ' + rep.subject,
    'مدرس: ' + rep.instructor_name,
    'برگزاری: ' + String(cellToStr_(rep.event_jalali)) + ' ساعت ' + String(cellToStr_(rep.event_time)) + ' — ' + rep.duration_min + ' دقیقه',
    'تعداد: ' + rep.participants + ' نفر'
  ];
  var type = cleanType_(rep.class_type), flow = repFlow_(rep), aud = isV3_(rep) ? audienceText_(rep) : String(rep.audience || audienceForV2_(type));
  var out = ['نوع: ' + classFullLabel_(type, rep.class_sub) + (aud ? ' — مخاطب: ' + aud : '')];
  function lbl(st) { return stepLabel_(type, st).replace(/^\S+\s/, ''); } // بدون ایموجی
  flow.forEach(function (st) {
    var v = { operation: rep.operation_name || 'ندارد', subject: rep.subject, teacher: rep.instructor_name,
      date: String(cellToStr_(rep.event_jalali)), hour: String(cellToStr_(rep.event_time)), duration: rep.duration_min + ' دقیقه',
      participants: rep.participants + ' نفر', views: rep.participants, audience: rep.audience, place: rep.place, platform: rep.place,
      act: rep.place, link: rep.link || 'ندارد' }[st];
    if (v !== undefined) out.push(lbl(st) + ': ' + String(v).replace(/\s*[\r\n]+\s*/g, ' - '));
  });
  if (flow.indexOf('date') === -1) out.push('تاریخ (روز ارسال): ' + String(cellToStr_(rep.event_jalali)));
  return out;
}
function reportCardKb_(rep) {
  var rows = [];
  if (rep.status === 'pending') rows.push(pendingRowBtns_(rep, 'A:rq:' + rep.report_id), [btn_('⏳ در انتظار بررسی', 'A:p')]);
  if (rep.status === 'approved') {
    rows.push([btn_('✏️ ویرایش کپشن در کانال', 'A:re:' + rep.report_id)]);
    rows.push([btn_('🗑 حذف از کانال', 'A:rd:' + rep.report_id)]);
  }
  if (rep.status === 'approved' || rep.status === 'rejected') rows.push([btn_('🔄 تجدید نظر (برگشت به بررسی)', 'A:rz:' + rep.report_id)]);
  rows.push([btn_('📢 منتشرشده‌ها', 'A:rl'), btn_('🏠 پنل اصلی', 'A:m')]);
  return ikb_(rows);
}
function showReportCard_(chatId, rid, mid) {
  var rep = getReport_(rid);
  if (!rep) { panelOut_(chatId, mid, 'گزارش ' + rid + ' پیدا نشد.', ikb_([homeRow_()])); return; }
  panelOut_(chatId, mid, reportCardText_(rep), reportCardKb_(rep));
}
function reportEditKb_(rid) {
  var rows = [], row = [], rep = getReport_(rid);
  reportEditFields_(rep || {}).forEach(function (f) {
    row.push(btn_(f[1], 'A:rx:' + rid + ':' + f[0]));
    if (row.length === 2) { rows.push(row); row = []; }
  });
  if (row.length) rows.push(row);
  rows.push([btn_('↩️ بازگشت به گزارش', 'A:r:' + rid)]);
  return ikb_(rows);
}
function fieldOptions_(field, rep) {
  rep = rep || {};
  if (field === 'sub') return (CLASS_SUBS[cleanType_(rep.class_type)] || []).map(subLabel_);
  if (field === 'class') return CFG.CLASS_TYPES;
  if (field === 'audience') return CFG.AUDIENCES;
  if (field === 'aud') return audienceOptions_({ class_type: rep.class_type }); // بدون «برگزار کننده» ← هر ۱۱ مخاطب توانمندسازی
  if (field === 'act') return actOptions_(rep);
  if (field === 'duration') return CFG.DURATIONS_MIN.map(function (x) { return x + ' دقیقه'; });
  return null;
}
function fieldOptionsKb_(rid, field) {
  var opts = fieldOptions_(field, getReport_(rid)) || [], rows = [], row = [];
  opts.forEach(function (o, i) {
    row.push(btn_(o, 'A:rv:' + rid + ':' + field + ':' + i));
    if (row.length === 3) { rows.push(row); row = []; }
  });
  if (row.length) rows.push(row);
  rows.push([btn_('↩️ بازگشت', 'A:re:' + rid)]);
  return ikb_(rows);
}
function startReportFieldEdit_(chatId, tg, s, rid, field, mid) {
  var rep = getReport_(rid);
  if (!rep || rep.status !== 'approved') { panelOut_(chatId, mid, 'فقط گزارش «تایید‌شده» را می‌توان ویرایش کرد.', ikb_([homeRow_()])); return; }
  var allowed = reportEditFields_(rep).some(function (f) { return f[0] === field; });
  if (!allowed) { panelOut_(chatId, mid, 'این بخش در کپشن این نوع گزارش نیست.', reportEditKb_(rid)); return; }
  if (fieldOptions_(field, rep)) {
    panelOut_(chatId, mid, 'مقدار جدید را انتخاب کنید:', fieldOptionsKb_(rid, field));
    return;
  }
  if (!REPORT_EDIT_PROMPTS[field]) { showReportCard_(chatId, rid, mid); return; }
  s.state = 'adm:repField'; s.data = { rid: rid, field: field }; saveSession_(chatId, tg, s);
  panelOut_(chatId, mid, '✏️ گزارش ' + rid + '\n' + REPORT_EDIT_PROMPTS[field], ikb_([[btn_('↩️ انصراف', 'A:re:' + rid)]]));
}
// ورودی ادمین را به تغییرات ستون‌های Reports تبدیل می‌کند: {patch} یا {error}
function reportPatchFor_(rep, field, raw, adminTg) {
  if (!rep || rep.status !== 'approved') return { error: 'این گزارش دیگر در وضعیت «تایید‌شده» نیست.' };
  var t = typeof raw === 'string' ? raw.trim() : raw, opts;
  if (field === 'class' || field === 'audience' || field === 'duration') {
    opts = field === 'class' ? CFG.CLASS_TYPES : field === 'audience' ? CFG.AUDIENCES : CFG.DURATIONS_MIN;
    var v = opts[num_(raw)];
    if (v === undefined) return { error: 'گزینه نامعتبر است.' };
    if (field === 'class') return { patch: isV2_(rep) ? retypePatch_(rep, v, '') : { class_type: v } }; // نوع‌های زیرشاخه‌دار از مسیر A:rw
    if (field === 'audience') return { patch: { audience: v } };
    return { patch: { duration_min: v } };
  }
  if (field === 'aud' || field === 'act') { // گزینه‌ای (دکمه)
    var ov = (fieldOptions_(field, rep) || [])[num_(raw)];
    if (ov === undefined) return { error: 'گزینه نامعتبر است.' };
    return { patch: field === 'aud' ? { audience: ov } : { place: ov } }; // نوع کنش در ستون place
  }
  if (field === 'sub') {
    var so = CLASS_SUBS[String(rep.class_type || '')] || [], sv = so[num_(raw)];
    return sv === undefined ? { error: 'گزینه نامعتبر است.' } : { patch: { class_sub: sv } };
  }
  if (field === 'views') {
    var nv = parseIntFa_(t);
    if (nv === null || nv < 1 || nv > MAX_VIEWS) return { error: 'عدد معتبر نیست؛ تعداد بازدید را با عدد بنویسید.' };
    return { patch: { participants: nv } };
  }
  if (field === 'platform') return t ? { patch: { place: t } } : { error: 'بستر نمی‌تواند خالی باشد.' };
  if (field === 'link') { var lk = parseLinkInput_(t); return lk.error ? { error: lk.error } : { patch: { link: lk.link } }; }
  if (field === 'subject') return t ? { patch: { subject: t } } : { error: 'موضوع نمی‌تواند خالی باشد.' };
  if (field === 'place') return t ? { patch: { place: t } } : { error: 'مکان نمی‌تواند خالی باشد.' };
  if (field === 'operation') return { patch: { operation_name: (t === '-' || t === '—' || t === 'ندارد') ? '' : t } };
  if (field === 'participants') {
    var n = parseIntFa_(t);
    if (n === null || n < CFG.MIN_PARTICIPANTS || n > CFG.MAX_PARTICIPANTS) return { error: 'عدد معتبر نیست؛ تعداد را بین ۱ تا ۵۰۰۰ بنویسید.' };
    return { patch: { participants: n } };
  }
  if (field === 'time') {
    var tm = parseTimeInput_(t);
    return tm ? { patch: { event_time: tm } } : { error: 'ساعت را به شکل 21:00 بنویسید (۰۰ تا ۲۳).' };
  }
  if (field === 'date') {
    var j = parseJalaliInput_(t);
    if (!j) return { error: 'تاریخ معتبر نیست؛ به شکل 1405/07/23 بنویسید.' };
    if (isFutureJalali_(j.jy, j.jm, j.jd)) return { error: TXT.DATE_FUTURE };
    return { patch: {
      event_jalali: formatJalali_(j.jy, j.jm, j.jd), event_gregorian: jalaliToGregStr_(j.jy, j.jm, j.jd),
      event_year: j.jy, event_month: j.jm, event_day: j.jd
    } };
  }
  if (field === 'teacher') {
    var name = normalizeName_(t), issue = instructorNameIssue_(name);
    if (issue) return { error: issue + '\n' + TXT.TEACHER_NAME_RULE };
    var ins = getOrCreateInstructor_(rep.city_id, name, adminTg); // مدرس در فهرست همان شهرستان هم ثبت/پیدا می‌شود
    return { patch: { instructor_id: ins.instructor_id, instructor_name: ins.name } };
  }
  return { error: 'بخش نامعتبر.' };
}
// کپشن جدید را با «تاریخ درج» اصلی می‌سازد، پست کانال را ویرایش و ردیف را به‌روز می‌کند
function applyReportEdit_(rid, patch) {
  var rep = getReport_(rid);
  if (!rep || rep.status !== 'approved') return { ok: false, msg: 'این گزارش دیگر در وضعیت «تایید‌شده» نیست.' };
  var ids = safeJsonArr_(cellToStr_(rep.channel_message_ids)), channelId = getSettingNum_('channel_id');
  if (!ids.length || !channelId) return { ok: false, msg: 'شناسه پست کانالِ این گزارش پیدا نشد.' };
  var merged = {};
  Object.keys(rep).forEach(function (k) { merged[k] = rep[k]; });
  Object.keys(patch).forEach(function (k) { merged[k] = patch[k]; });
  var caption = captionFromReport_(merged, String(cellToStr_(rep.publish_jalali))), bad = [];
  if (caption.length > CFG.CAPTION_LIMIT) return { ok: false, msg: 'کپشن جدید از حد مجاز ' + CFG.CAPTION_LIMIT + ' حرف بلندتر می‌شود؛ متن را کوتاه‌تر کنید.' };
  if (caption !== String(rep.published_caption || '')) {
    var res = tgCall_('editMessageCaption', { chat_id: channelId, message_id: num_(ids[0]), caption: caption });
    if (!res) return { ok: false, msg: 'ویرایش پست در کانال ناموفق بود. مطمئن شوید بات در کانال ادمین است و اجازه «ویرایش پیام» دارد.' };
    var extra = extraChannelMsgs_(rep);
    Object.keys(extra).forEach(function (cid) {
      var mids = safeJsonArr_(JSON.stringify(extra[cid]));
      if (mids.length && !tgCall_('editMessageCaption', { chat_id: num_(cid), message_id: num_(mids[0]), caption: caption })) bad.push('«' + extraChannelTitle_(cid) + '»');
    });
  }
  var full = {};
  Object.keys(patch).forEach(function (k) { full[k] = patch[k]; });
  full.published_caption = caption;
  updateReport_(rid, full);
  return { ok: true, caption: caption, warn: bad.length ? 'کپشن در ' + bad.join('، ') + ' ویرایش نشد (بات آن‌جا اجازه «ویرایش پیام» ندارد).' : '' };
}
function deletePublishedReport_(rid, adminTg) {
  var rep = getReport_(rid);
  if (!rep || rep.status !== 'approved') return { ok: false, msg: 'این گزارش در وضعیت «تایید‌شده» نیست.' };
  var del = deleteChannelPosts_(rep), failed = del.failed, total = del.total; // کانال اصلی + کانال‌های اضافه (Review.gs)
  updateReport_(rid, { status: 'deleted' });
  log_('warn', 'admin-delete', 'report ' + rid + ' by ' + adminTg + (failed ? ' (not deleted from channel: ' + failed + ')' : ''), '');
  tgSend_(rep.submitter_telegram_id, '🗑 گزارش شما با موضوع «' + rep.subject + '» توسط ادمین از کانال حذف شد.\nبرای پیگیری با ادمین در تماس باشید.');
  return { ok: true, failed: failed, total: total };
}

// ---------- آمار ----------
// jy می‌تواند «بازه دلخواه» باشد (Automation.gs ← makeSpan_)؛ آن‌وقت همه اعداد و نمره روی همان بازه حساب می‌شوند
function monthStatsText_(reports, jy, jm) {
  var st = monthStats_(reports, getCities_(), jy, jm), province = monthStats_(reports, [PROVINCE_CITY], jy, jm), span = isSpan_(jy);
  st.total += province.total; st.people += province.people; st.views += province.views;
  var pending = reports.filter(function (r) { return r.status === 'pending'; }).length;
  var sides = sideCounts_(reports, positionsByTg_(readTable_('Users')), jy, jm, 0);
  var lines = ['📊 گزارش ' + periodName_(jy, jm) + ' — تاییدشده‌ها',
    '🗓 برنامه‌های ' + periodRangeText_(jy, jm) + ' (بر اساس تاریخ برگزاری)',
    'جمع: ' + st.total + ' گزارش — ' + st.people + ' نفر شرکت‌کننده' + (st.views ? ' — ' + st.views + ' بازدید (خلاقانه)' : ''),
    'خواهران: ' + sides.s + ' — برادران: ' + sides.b + ' — فضای مجازی: ' + sides.v + (sides.p ? ' — ستاد استان: ' + sides.p : '') + (sides.none ? ' — بدون نقش: ' + sides.none : ''), ''];
  st.rows.forEach(function (r, i) {
    lines.push((i === 0 ? '🏆 ' : (i + 1) + ') ') + r.name + ': ⭐️ ' + r.score + ' از 5 — ' + r.count + ' گزارش (' + r.people + ' نفر)' +
      ' — ' + r.cover + ' بخش از 5' + (r.scored ? '، میانگین امتیاز ' + r.avg : '، بدون امتیاز'));
  });
  if (province.total) lines.push('', '🏛 ستاد استان: ' + province.total + ' گزارش — ' + province.people + ' نفر (جدا از رتبه‌بندی نواحی)');
  if (st.rows.length) lines.push('', '⭐️ نمره ' + (span ? 'بازه' : 'ماه') + ' = میانگین امتیاز گزارش‌ها × (بخش‌های کارشده ÷ 5)');
  var noScore = reports.filter(function (r) { return (r.status === 'approved' || r.status === 'rejected') && inPeriod_(r, jy, jm) && !num_(r.score); }).length;
  if (noScore) lines.push('⚠️ گزارش‌های این ' + (span ? 'بازه' : 'دوره') + ' که هنوز امتیاز نگرفته‌اند: ' + noScore + ' (در نمره حساب نمی‌شوند؛ از دکمه‌های ۱ تا ۵ زیر همان گزارش در گروه بررسی)');
  if (st.zero.length) lines.push('', '⚪️ بدون گزارش (' + st.zero.length + ' شهرستان): ' + st.zero.join('، '));
  lines.push('', '⏳ در انتظار بررسی (همه ماه‌ها): ' + pending);
  return lines.join('\n');
}
function showMonthStats_(chatId, jy, jm, mid) {
  var t = currentPeriod_();
  if (!jy || jm < 1 || jm > 12) { jy = t.jy; jm = t.jm; }
  var text = monthStatsText_(readTable_('Reports'), jy, jm);
  var pv = prevJalaliMonth_(jy, jm), nx = nextJalaliMonth_(jy, jm), nav = [btn_('⬅️ ' + JALALI_MONTHS[pv.jm - 1], 'A:s:' + pv.jy + ':' + pv.jm)];
  if (nx.jy < t.jy || (nx.jy === t.jy && nx.jm <= t.jm)) nav.push(btn_(JALALI_MONTHS[nx.jm - 1] + ' ➡️', 'A:s:' + nx.jy + ':' + nx.jm));
  panelOut_(chatId, mid, text, ikb_([nav, [btn_('🗓 بازه دلخواه', 'A:sr'), btn_('📥 فایل اکسل', 'A:xm:0')], [btn_('📑 صدور کارنامه', 'A:g')], homeRow_()]));
}

// ---------- آمار بازه دلخواه ----------
// sr منو (گزینه‌های آماده + تایپ دو تاریخ) ← sa ماه شروع ← sd روز شروع ← se ماه پایان ← sf روز پایان ← sR آمار بازه
// همه تاریخ‌ها داخل خود دکمه‌اند (کلید ۸ رقمی) ← بدون نیاز به حافظه جلسه؛ طولانی‌ترین: A:sf:14050701:140508
var SPAN_MONTHS_BACK = 24;
function showSpanStats_(chatId, sp, mid) {
  var cur = currentPeriod_(), ft = sp.from + ':' + sp.to;
  panelOut_(chatId, mid, monthStatsText_(readTable_('Reports'), sp), ikb_([[btn_('📥 فایل اکسل این بازه', 'A:xs:' + ft)],
    [btn_('🗓 بازه دیگر', 'A:sr'), btn_('📊 آمار ماهانه', 'A:s:' + cur.jy + ':' + cur.jm)], homeRow_()]));
}
// mode: 's' = آمار بازه دلخواه ، 'g' = کارنامه بازه دلخواه (همان تقویم، دکمه‌ها با A:g… و مقصد آخر: انتخاب ناحیه)
function spanMenuText_(mode) {
  return (mode === 'g' ? '📑 کارنامه — بازه دلخواه\nحد انتظار به نسبت روزها حساب می‌شود (حد انتظار ماهانه × روزهای بازه ÷ ۳۰).' :
    '🗓 آمار بازه دلخواه\nآمار و فایل اکسل برای هر بازه‌ای که بخواهید') + ' (بر اساس تاریخ برگزاری برنامه‌ها؛ روز اول و آخر هم حساب می‌شوند).\n\n' +
    '• یکی از گزینه‌های آماده را بزنید،\n• یا «📅 انتخاب از تقویم»،\n• یا دو تاریخ را همین‌جا بنویسید و بفرستید؛ مثلاً:\n1405/07/01 تا 1405/07/30\n(فقط یک تاریخ = از آن روز تا امروز)';
}
function spanMenuKb_(mode) {
  mode = mode === 'g' ? 'g' : 's';
  var t = todayKey_(), cur = currentPeriod_(), p2 = prevJalaliMonth_(cur.jy, cur.jm), p3 = prevJalaliMonth_(p2.jy, p2.jm), r3 = periodRange_(p3.jy, p3.jm);
  var from3 = parseJalaliInput_(r3.from), yStart = dateKey_(keyToJalali_(t).jy, 1, 1), R = 'A:' + mode + 'R:';
  var rows = [[btn_('📆 ۷ روز اخیر', R + offsetKey_(-6) + ':' + t), btn_('📆 ۳۰ روز اخیر', R + offsetKey_(-29) + ':' + t)]];
  if (mode === 's') rows.push([btn_('🗓 سه دوره اخیر (' + JALALI_MONTHS[p3.jm - 1] + ' تا ' + JALALI_MONTHS[cur.jm - 1] + ')', R + dateKey_(from3.jy, from3.jm, from3.jd) + ':' + t)]);
  rows.push([btn_('🗓 از اول سال ' + keyToJalali_(t).jy + ' تا امروز', R + yStart + ':' + t)], [btn_('📅 انتخاب از تقویم', 'A:' + mode + 'a')],
    mode === 'g' ? [btn_('↩️ صدور کارنامه', 'A:g'), btn_('🏠 پنل اصلی', 'A:m')] : [btn_('↩️ آمار ماهانه', 'A:s:' + cur.jy + ':' + cur.jm), btn_('🏠 پنل اصلی', 'A:m')]);
  return ikb_(rows);
}
// «140508» ← {jy,jm} اگر معتبر و آینده نباشد
function spanMonthArg_(v) {
  if (!/^\d{6}$/.test(String(v))) return null;
  var y = Math.floor(num_(v) / 100), m = num_(v) % 100, t = todayJalali_();
  if (y < 1300 || m < 1 || m > 12 || y * 100 + m > t.jy * 100 + t.jm) return null;
  return { jy: y, jm: m };
}
// دکمه ماه‌ها از ماه جاری به عقب تا ماه stop (یا حداکثر SPAN_MONTHS_BACK ماه)؛ سه‌تا در هر ردیف
function spanMonthRows_(prefix, stop) {
  var t = todayJalali_(), y = t.jy, m = t.jm, rows = [], row = [], pv;
  for (var i = 0; i < SPAN_MONTHS_BACK; i++) {
    row.push(btn_(JALALI_MONTHS[m - 1] + ' ' + y, prefix + (y * 100 + m)));
    if (row.length === 3) { rows.push(row); row = []; }
    if (stop && y === stop.jy && m === stop.jm) break;
    pv = prevJalaliMonth_(y, m); y = pv.jy; m = pv.jm;
  }
  if (row.length) rows.push(row);
  return rows;
}
// دکمه روزهای یک ماه، از minD تا آخر ماه (و نه بعد از امروز)؛ هفت‌تا در هر ردیف
function spanDayRows_(jy, jm, minD, prefix) {
  var t = todayJalali_(), max = daysInJalaliMonth_(jy, jm), rows = [], row = [];
  if (jy === t.jy && jm === t.jm) max = Math.min(max, t.jd);
  for (var d = Math.max(1, minD || 1); d <= max; d++) {
    row.push(btn_(String(d), prefix + dateKey_(jy, jm, d)));
    if (row.length === 7) { rows.push(row); row = []; }
  }
  if (row.length) rows.push(row);
  return rows;
}
function handleSpanCb_(cb, s, p, a, b, chatId, tg, mid) {
  var mode = p.charAt(0), q = p.charAt(1), A = 'A:' + mode; // A:s… آمار ، A:g… کارنامه
  var back = mode === 'g' ? 'A:gr' : 'A:sr';
  var bad = function () { tgAnswerCb_(cb.id, 'تاریخ نامعتبر است؛ دوباره از «🗓 بازه دلخواه» انتخاب کنید.', true); };
  if (q === 'r') {
    s.state = 'adm:span'; s.data = { mode: mode }; saveSession_(chatId, tg, s); // تایپ دو تاریخ هم پذیرفته می‌شود
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, spanMenuText_(mode), spanMenuKb_(mode));
    return;
  }
  if (q === 'a') {
    tgAnswerCb_(cb.id);
    var ra = spanMonthRows_(A + 'd:', null);
    ra.push([btn_('↩️ بازگشت', back), btn_('🏠 پنل اصلی', 'A:m')]);
    panelOut_(chatId, mid, '📅 شروع بازه — ماه را انتخاب کنید:', ikb_(ra));
    return;
  }
  if (q === 'd') {
    var ms = spanMonthArg_(a);
    if (!ms) { bad(); return; }
    tgAnswerCb_(cb.id);
    var rd = spanDayRows_(ms.jy, ms.jm, 1, A + 'e:');
    rd.push([btn_('↩️ ماه دیگر', A + 'a'), btn_('🏠 پنل اصلی', 'A:m')]);
    panelOut_(chatId, mid, '📅 شروع بازه — ' + JALALI_MONTHS[ms.jm - 1] + ' ' + ms.jy + '\nروز را انتخاب کنید:', ikb_(rd));
    return;
  }
  if (q === 'e') {
    var f = validDateKey_(a), fj = keyToJalali_(f), tk = todayKey_();
    if (!f || f > tk) { bad(); return; }
    tgAnswerCb_(cb.id);
    var re = [[btn_('✅ تا امروز (' + keyText_(tk) + ')', A + 'R:' + f + ':' + tk)], [btn_('✅ فقط همین یک روز', A + 'R:' + f + ':' + f)]]
      .concat(spanMonthRows_(A + 'f:' + f + ':', fj));
    re.push([btn_('↩️ تغییر شروع', A + 'd:' + (fj.jy * 100 + fj.jm)), btn_('🏠 پنل اصلی', 'A:m')]);
    panelOut_(chatId, mid, '✅ شروع بازه: ' + keyText_(f) + '\n📅 پایان بازه — ماه را انتخاب کنید:', ikb_(re));
    return;
  }
  if (q === 'f') {
    var f2 = validDateKey_(a), f2j = keyToJalali_(f2), me = spanMonthArg_(b);
    if (!f2 || !me || me.jy * 100 + me.jm < f2j.jy * 100 + f2j.jm) { bad(); return; }
    tgAnswerCb_(cb.id);
    var same = me.jy === f2j.jy && me.jm === f2j.jm;
    var rf = spanDayRows_(me.jy, me.jm, same ? f2j.jd : 1, A + 'R:' + f2 + ':');
    rf.push([btn_('↩️ ماه دیگر', A + 'e:' + f2), btn_('🏠 پنل اصلی', 'A:m')]);
    panelOut_(chatId, mid, '✅ شروع بازه: ' + keyText_(f2) + '\n📅 پایان بازه — ' + JALALI_MONTHS[me.jm - 1] + ' ' + me.jy + '\nروز را انتخاب کنید:', ikb_(rf));
    return;
  }
  if (q === 'R') {
    var sp = makeSpan_(a, b), P = sp && mode === 'g' ? cardPeriod_('r' + sp.from + sp.to) : null;
    if (!sp || (mode === 'g' && !P)) { bad(); return; }
    tgAnswerCb_(cb.id);
    if (mode === 'g') showCardCities_(chatId, P, 0, mid); else showSpanStats_(chatId, sp, mid);
    return;
  }
  tgAnswerCb_(cb.id);
}

// ---------- 📑 صدور کارنامه (آمار ماهانه ← صدور کارنامه) ----------
// g منو ← gq فصل‌ها (۳ ماهه) / gr… بازه دلخواه / gm ماه‌ها ← gc ناحیه ← gs خواهر/برادر/تجمیعی ← gk کارنامه ← gx فایل اکسل
// کد دوره داخل دکمه‌هاست (Automation.gs ← cardPeriod_)؛ طولانی‌ترین: A:gx:r1405070114050730:32:a (۲۷ بایت)
function cardMenuKb_() {
  var cur = currentPeriod_();
  return ikb_([[btn_('📅 ۳ ماهه (فصلی)', 'A:gq:0')], [btn_('🗓 بازه دلخواه', 'A:gr')], [btn_('🗓 انتخاب ماه', 'A:gm:0')],
    [btn_('↩️ آمار ماهانه', 'A:s:' + cur.jy + ':' + cur.jm), btn_('🏠 پنل اصلی', 'A:m')]]);
}
// فصل = سه دوره ماهانه پشت سر هم (بهار = فروردین، اردیبهشت، خرداد — از ۲۱ اسفند تا ۲۰ خرداد)
function cardSeasonKb_(page) {
  var cur = currentPeriod_(), y = cur.jy, q = Math.ceil(cur.jm / 3), rows = [], row = [], i;
  page = Math.max(0, Math.min(num_(page), 2));
  for (i = 0; i < page * 8; i++) { if (--q < 1) { q = 4; y--; } }
  for (i = 0; i < 8; i++) {
    row.push(btn_(SEASONS_FA[q - 1] + ' ' + y + (y === cur.jy && q === Math.ceil(cur.jm / 3) ? ' (جاری)' : ''), 'A:gc:q' + y + q + ':0'));
    if (row.length === 2) { rows.push(row); row = []; }
    if (--q < 1) { q = 4; y--; }
  }
  var nav = [];
  if (page < 2) nav.push(btn_('⬅️ فصل‌های قدیمی‌تر', 'A:gq:' + (page + 1)));
  if (page > 0) nav.push(btn_('فصل‌های جدیدتر ➡️', 'A:gq:' + (page - 1)));
  if (nav.length) rows.push(nav);
  rows.push([btn_('↩️ صدور کارنامه', 'A:g'), btn_('🏠 پنل اصلی', 'A:m')]);
  return ikb_(rows);
}
function cardMonthKb_(page) {
  var cur = currentPeriod_(), y = cur.jy, m = cur.jm, i, pv, rows = [], row = [];
  page = Math.max(0, Math.min(num_(page), 5));
  for (i = 0; i < page * 12; i++) { pv = prevJalaliMonth_(y, m); y = pv.jy; m = pv.jm; }
  for (i = 0; i < 12; i++) {
    row.push(btn_(periodName_(y, m), 'A:gc:m' + y + pad2_(m) + ':0'));
    if (row.length === 3) { rows.push(row); row = []; }
    pv = prevJalaliMonth_(y, m); y = pv.jy; m = pv.jm;
  }
  var nav = [];
  if (page < 5) nav.push(btn_('⬅️ ماه‌های قدیمی‌تر', 'A:gm:' + (page + 1)));
  if (page > 0) nav.push(btn_('ماه‌های جدیدتر ➡️', 'A:gm:' + (page - 1)));
  if (nav.length) rows.push(nav);
  rows.push([btn_('↩️ صدور کارنامه', 'A:g'), btn_('🏠 پنل اصلی', 'A:m')]);
  return ikb_(rows);
}
function showCardCities_(chatId, P, page, mid) {
  var counts = {};
  readTable_('Reports').forEach(function (r) { if (r.status === 'approved' && inPeriod_(r, P.sel, P.jm)) counts[num_(r.city_id)] = (counts[num_(r.city_id)] || 0) + 1; });
  panelOut_(chatId, mid, '📑 کارنامه — ' + P.title + '\n📅 برنامه‌های ' + P.range + (P.ongoing ? '\n⏳ این دوره هنوز تمام نشده است.' : '') +
    '\n\nناحیه را انتخاب کنید:\n(عدد داخل پرانتز = گزارش‌های تاییدشده این دوره)',
    adminCitiesKb_('A:gs:' + P.code + ':', 'A:gc:' + P.code + ':', page, [[btn_('↩️ دوره دیگر', 'A:g'), btn_('🏠 پنل اصلی', 'A:m')]], null, counts, 100));
}
function handleCardCb_(cb, p, parts, chatId, mid) {
  if (p === 'g') {
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '📑 صدور کارنامه\nبر اساس نظام‌نامه معیارهای ارزیابی و حدانتظارها (۵۰ نمره برادر + ۵۰ نمره خواهر، با سرشکن مازاد).\n\nدوره ارزیابی را انتخاب کنید:', cardMenuKb_());
    return;
  }
  if (p === 'gq') { tgAnswerCb_(cb.id); panelOut_(chatId, mid, '📅 کارنامه ۳ ماهه — کدام فصل؟\n(هر فصل = سه دوره ماهانه؛ مثلاً پاییز = گزارش مهر، آبان و آذر، یعنی برنامه‌های ۲۱ شهریور تا ۲۰ آذر)', cardSeasonKb_(parts[2])); return; }
  if (p === 'gm') { tgAnswerCb_(cb.id); panelOut_(chatId, mid, '🗓 کارنامه ۱ ماهه — کدام ماه؟\n(گزارش هر ماه = برنامه‌های ۲۱ ماه قبل تا ۲۰ همان ماه)', cardMonthKb_(parts[2])); return; }
  var P = cardPeriod_(parts[2]);
  if (!P) { tgAnswerCb_(cb.id, 'دوره نامعتبر است (یا هنوز شروع نشده)؛ دوباره از «📑 صدور کارنامه» انتخاب کنید.', true); return; }
  if (p === 'gc') { tgAnswerCb_(cb.id); showCardCities_(chatId, P, num_(parts[3]), mid); return; }
  var city = getCityById_(num_(parts[3]));
  if (!city) { tgAnswerCb_(cb.id, 'ناحیه پیدا نشد.', true); return; }
  var pc = P.code + ':' + city.city_id;
  if (p === 'gs') {
    tgAnswerCb_(cb.id);
    var c0 = cardResult_(readTable_('Reports'), positionsByTg_(readTable_('Users')), P, city);
    panelOut_(chatId, mid, '📑 کارنامه ناحیه ' + city.name + '\n🗓 ' + P.title + '\n📅 برنامه‌های ' + P.range +
      '\n🏠 حوزه‌ها: برادر ' + c0.br.b + '، خواهر ' + c0.br.s + '\n\n👨 برادر: ' + cardNum_(c0.b.final) + ' از 50 — 👩 خواهر: ' + cardNum_(c0.s.final) + ' از 50\n⭐️ نمره کل: ' + cardNum_(c0.total) + ' از 100 (' + c0.tier + ')\n\nکدام کارنامه؟',
      ikb_([[btn_('👩 خواهر', 'A:gk:' + pc + ':s'), btn_('👨 برادر', 'A:gk:' + pc + ':b'), btn_('👥 تجمیعی', 'A:gk:' + pc + ':a')],
        [btn_('↩️ ناحیه دیگر', 'A:gc:' + P.code + ':0'), btn_('🏠 پنل اصلی', 'A:m')]]));
    return;
  }
  var side = parts[4];
  if (!/^[bsa]$/.test(String(side))) { tgAnswerCb_(cb.id, 'بخش نامعتبر است.', true); return; }
  if (p === 'gk') {
    tgAnswerCb_(cb.id);
    var reps = readTable_('Reports'), pos = positionsByTg_(readTable_('Users')), c = cardResult_(reps, pos, P, city);
    var others = ['s', 'b', 'a'].filter(function (x) { return x !== side; }).map(function (x) { return btn_((x === 's' ? '👩 ' : x === 'b' ? '👨 ' : '👥 ') + CARD_SIDE_FA[x], 'A:gk:' + pc + ':' + x); });
    panelOut_(chatId, mid, cut_(cardText_(c, side, sideQuality_(reps, pos, P.sel, P.jm, city.city_id, side)), 4000),
      ikb_([[btn_('📥 فایل اکسل این کارنامه', 'A:gx:' + pc + ':' + side)], others, [btn_('↩️ ناحیه دیگر', 'A:gc:' + P.code + ':0'), btn_('🏠 پنل اصلی', 'A:m')]]));
    return;
  }
  if (p === 'gx') {
    tgAnswerCb_(cb.id, 'در حال ساخت فایل…');
    if (!sendCardExcel_(chatId, P, city, side)) tgSend_(chatId, '⚠️ ارسال فایل ناموفق بود؛ چند دقیقه دیگر دوباره امتحان کنید.');
    return;
  }
  tgAnswerCb_(cb.id);
}

// ---------- کاربران ----------
function findUsers_(q) {
  var digits = toEnDigits_(q).replace(/[\s\-()+]/g, ''), phone = normalizePhone_(q), nq = normCmp_(q);
  var isNum = /^\d+$/.test(digits);
  var hits = readTable_('Users').filter(function (u) {
    if (phone && normalizePhone_(u.phone) === phone) return true;
    if (isNum && digits.length >= 5 && String(u.telegram_id) === digits) return true;
    return !isNum && nq.length >= 2 && normCmp_(u.full_name).indexOf(nq) !== -1;
  });
  return { total: hits.length, list: hits.slice(0, ADM_PER_PAGE) };
}
// ---------- کاربران بر اساس ناحیه و نقش ----------
function usersBackRow_() { return [btn_('↩️ کاربران', 'A:u'), btn_('🏠 پنل اصلی', 'A:m')]; }
function userBtn_(u, withCity) {
  var cty = withCity ? getCityById_(u.city_id) : null;
  return btn_(cut_(u.full_name || 'بدون نام', 22) + (withCity ? ' · ' + (cty ? cty.name : '—') : '') + ' · ' + (USER_STATUS_FA[u.status] || u.status), 'A:uc:' + u.user_id);
}
function activeUsersByCity_() {
  var m = {};
  readTable_('Users').forEach(function (u) { if (u.status === 'approved') m[num_(u.city_id)] = (m[num_(u.city_id)] || 0) + 1; });
  return m;
}
// کاربران یک ناحیه (به‌جز ردشده‌ها)؛ code: شماره نقش در POSITIONS یا 'x' = بدون نقش
function cityUsers_(cityId, code) {
  return readTable_('Users').filter(function (u) {
    if (num_(u.city_id) !== num_(cityId) || u.status === 'rejected') return false;
    if (code === undefined) return true;
    var pos = positionOf_(u.position);
    return code === 'x' ? !pos : pos === POSITIONS[num_(code)];
  });
}
function showCityRoles_(chatId, cityId, mid) {
  var cty = getCityById_(cityId);
  if (!cty) { panelOut_(chatId, mid, 'ناحیه پیدا نشد.', ikb_([usersBackRow_()])); return; }
  var all = cityUsers_(cityId), rows = [];
  function n(code) { return all.filter(function (u) { var p = positionOf_(u.position); return code === 'x' ? !p : p === POSITIONS[code]; }).length; }
  rows = positionButtons_('A:uP:' + cityId + ':', function (i) { return POSITIONS[i] + ' (' + n(i) + ')'; });
  if (n('x')) rows.push([btn_('❔ بدون نقش (' + n('x') + ')', 'A:uP:' + cityId + ':x')]);
  rows.push([btn_('↩️ ناحیه دیگر', 'A:un'), btn_('🏠 پنل اصلی', 'A:m')]);
  panelOut_(chatId, mid, '🏙 ' + cty.name + ' — ' + all.length + ' کاربر\nنقش را انتخاب کنید:\n(عدد داخل پرانتز = تعداد کاربران آن نقش؛ ردشده‌ها شمرده نمی‌شوند)', ikb_(rows));
}
function showCityRoleUsers_(chatId, cityId, code, mid) {
  var cty = getCityById_(cityId), ok = code === 'x' || /^\d$/.test(String(code)) && POSITIONS[num_(code)];
  if (!cty || !ok) { panelOut_(chatId, mid, 'ناحیه یا نقش پیدا نشد.', ikb_([usersBackRow_()])); return; }
  var title = code === 'x' ? 'بدون نقش' : POSITIONS[num_(code)];
  var order = { approved: 0, pending: 1, disabled: 2 };
  var list = cityUsers_(cityId, code).sort(function (a, b) {
    return (order[a.status] || 0) - (order[b.status] || 0) || String(a.full_name).localeCompare(String(b.full_name), 'fa');
  });
  var rows = list.slice(0, 40).map(function (u) { return [userBtn_(u, false)]; });
  rows.push([btn_('↩️ نقش دیگر', 'A:uR:' + cityId), btn_('🏙 ناحیه دیگر', 'A:un')], homeRow_());
  panelOut_(chatId, mid, '🏙 ' + cty.name + ' — ' + title + '\n' +
    (list.length ? list.length + ' کاربر' + (list.length > 40 ? ' (۴۰ مورد اول)' : '') + ' — برای دیدن کارت و تغییر نقش/شهرستان، روی نام بزنید:'
      : 'هیچ کاربری با این نقش در این ناحیه ثبت نشده است.'), ikb_(rows));
}
function showUserCard_(chatId, uid, mid) {
  var u = getUserById_(uid);
  if (!u) { panelOut_(chatId, mid, 'کاربر پیدا نشد.', ikb_([homeRow_()])); return; }
  var cty = getCityById_(u.city_id), mine = readTable_('Reports').filter(function (r) { return num_(r.submitter_telegram_id) === num_(u.telegram_id); });
  function cnt(st) { return mine.filter(function (r) { return r.status === st; }).length; }
  var text = '👤 ' + (u.full_name || 'بدون نام') +
    '\nشهرستان: ' + (cty ? cty.name : '— (تعیین نشده)') +
    '\nنقش: ' + (positionOf_(u.position) || '— تعیین نشده') +
    '\nشماره: ' + (u.phone || '—') +
    '\nآیدی تلگرام: ' + u.telegram_id +
    '\nوضعیت: ' + (USER_STATUS_FA[u.status] || u.status) +
    (isAdminTg_(u.telegram_id) ? '\nادمین: بله 🛡' : '') +
    '\nگزارش‌ها: تاییدشده ' + cnt('approved') + ' — در انتظار ' + cnt('pending') + ' — ردشده ' + cnt('rejected') + ' — حذف‌شده ' + cnt('deleted') +
    '\nعضویت از: ' + String(cellToStr_(u.created_at)).slice(0, 10);
  var rows = [];
  if (u.status === 'approved') rows.push([btn_('⛔️ غیرفعال‌کردن', 'A:ut:' + uid)]);
  else rows.push([btn_(u.status === 'disabled' ? '✅ فعال‌سازی دوباره' : '✅ تایید و فعال‌سازی', 'A:ut:' + uid)]);
  rows.push([btn_('🏙 تغییر شهرستان', 'A:uy:' + uid + ':0'), btn_('🎖 تعیین نقش', 'A:uq:' + uid)]);
  if (cty) rows.push([btn_('🏙 کاربران ' + cut_(cty.name, 18), 'A:uR:' + cty.city_id)]);
  rows.push([btn_('↩️ کاربران', 'A:u'), btn_('🏠 پنل اصلی', 'A:m')]);
  panelOut_(chatId, mid, text, ikb_(rows));
}
function toggleUser_(cb, chatId, uid, mid) {
  var u = getUserById_(uid);
  if (!u) { tgAnswerCb_(cb.id, 'کاربر پیدا نشد.', true); return; }
  if (u.status === 'approved') {
    updateUser_(uid, u.telegram_id, { status: 'disabled' });
    tgAnswerCb_(cb.id, 'کاربر غیرفعال شد؛ دیگر نمی‌تواند گزارش ثبت کند.', true);
  } else {
    if (!(num_(u.city_id) > 0)) { tgAnswerCb_(cb.id, 'اول با «🏙 تغییر شهرستان» شهرستان این کاربر را تعیین کنید.', true); return; }
    updateUser_(uid, u.telegram_id, { status: 'approved' });
    var cty = getCityById_(u.city_id);
    tgSend_(u.telegram_id, '✅ حساب شما توسط ادمین فعال شد.\nنام: ' + u.full_name + '\nشهرستان: ' + (cty ? cty.name : '') + '\nاز منوی زیر انتخاب کنید:', mainMenuKb_(u.telegram_id));
    tgAnswerCb_(cb.id, 'کاربر فعال شد و به او اطلاع داده شد.', true);
  }
  showUserCard_(chatId, uid, mid);
}
function setUserCity_(cb, chatId, uid, cityId, mid) {
  var u = getUserById_(uid), cty = getCityById_(cityId);
  if (!u || !cty) { tgAnswerCb_(cb.id, 'کاربر یا شهرستان پیدا نشد.', true); return; }
  updateUser_(uid, u.telegram_id, { city_id: cityId });
  var us = getSession_(num_(u.telegram_id), num_(u.telegram_id));
  if (us.state) clearSession_(num_(u.telegram_id), num_(u.telegram_id)); // فرم نیمه‌کاره با شهرستان قبلی ادامه پیدا نکند
  if (u.status === 'approved') tgSend_(u.telegram_id, 'ℹ️ شهرستان حساب شما توسط ادمین به «' + cty.name + '» تغییر کرد.', mainMenuKb_(u.telegram_id));
  tgAnswerCb_(cb.id, 'شهرستان به ' + cty.name + ' تغییر کرد.');
  showUserCard_(chatId, uid, mid);
}
function setUserPosition_(cb, chatId, uid, code, mid) {
  var u = getUserById_(uid), pos = code === 'x' ? '' : (/^\d$/.test(String(code)) ? POSITIONS[num_(code)] : null);
  if (!u || pos === null || pos === undefined) { tgAnswerCb_(cb.id, 'کاربر یا نقش پیدا نشد.', true); return; }
  var same = positionOf_(u.position) === pos;
  if (pos !== POSITIONS[PROVINCE_MEDIA_POS] && num_(u.city_id) === PROVINCE_CITY_ID) { tgAnswerCb_(cb.id, 'ابتدا با تغییر شهرستان، ناحیه جدید کاربر را مشخص کنید.', true); return; }
  var patch = { position: pos };
  if (pos === POSITIONS[PROVINCE_MEDIA_POS]) patch.city_id = PROVINCE_CITY_ID;
  updateUser_(uid, u.telegram_id, patch);
  if (!same) clearSession_(num_(u.telegram_id), num_(u.telegram_id));
  if (!same && u.status === 'approved') { // اطلاع به همکار + منوی تازه (مسئول فضای مجازی دکمه ارسال گزارش ندارد)
    var ut = num_(u.telegram_id);
    tgSend_(ut, pos ? 'ℹ️ نقش شما توسط ادمین به «' + pos + '» تغییر کرد.' + (positionSide_(pos) === 'v' ? '\n' + TXT.NO_REPORT_ROLE : positionSide_(pos) === 'm' ? '\n' + TXT.MANAGER_ROLE : '')
      : 'ℹ️ نقش شما توسط ادمین برداشته شد؛ دفعه بعد که از منو استفاده کنید، دوباره پرسیده می‌شود.', mainMenuKb_(ut));
  }
  tgAnswerCb_(cb.id, pos ? 'نقش: ' + pos : 'نقش برداشته شد');
  showUserCard_(chatId, uid, mid);
}
// کیبورد شهرستان‌ها برای پنل: pickPrefix + city_id (+ پسوند اختیاری)، navPrefix + page
// perPage (اختیاری): مثلاً 100 یعنی همه ناحیه‌ها در یک صفحه
function adminCitiesKb_(pickPrefix, navPrefix, page, tailRows, suffixFn, counts, perPage) {
  var p = paginate_(getCities_(), page || 0, perPage || CFG.CITIES_PER_PAGE), rows = [], row = [];
  p.chunk.forEach(function (c) {
    var label = c.name + (counts ? ' (' + (counts[num_(c.city_id)] || 0) + ')' : '');
    row.push(btn_(label, pickPrefix + c.city_id + (suffixFn ? suffixFn(c.city_id) : '')));
    if (row.length === 2) { rows.push(row); row = []; }
  });
  if (row.length) rows.push(row);
  var nav = [];
  if (p.page > 0) nav.push(btn_('⬅️ قبلی', navPrefix + (p.page - 1)));
  if (p.page < p.total - 1) nav.push(btn_('بعدی ➡️', navPrefix + (p.page + 1)));
  if (nav.length) rows.push(nav);
  return ikb_(rows.concat(tailRows || []));
}

// ---------- مدرسان ----------
var TEACHERS_MENU_TEXT = '👨‍🏫 مدرسان\n• 📊 مدرسان فعال: چه کسانی در بازه یک ماهه، ۳ ماهه، ۶ ماهه یا یک ساله به حد فعال رسیده‌اند (کلاس، نشست، تولید محتوا یا کنش مدرس)\n• 🏆 مدرسان برتر: رتبه‌بندی مدرسان با امتیاز از ۱۰۰ (حجم فعالیت، کیفیت، اثرگذاری، استمرار و تنوع)\n• 🏙 انتخاب ناحیه: افزودن، تغییر نام یا غیرفعال‌کردن مدرسان';
function teachersMenuKb_() {
  return ikb_([[btn_('📊 مدرسان فعال', 'A:tv')], [btn_('🏆 مدرسان برتر', 'A:tb')], [btn_('🏙 انتخاب ناحیه', 'A:tl:0')], homeRow_()]);
}
// 📊 مدرسان فعال: A:tv بازه ← A:tw:m ناحیه‌ها ← A:tx:m:cid فهرست ناحیه ← A:ty:m:cid اکسل (cid=0 همه نواحی)
function activeSpanKb_() {
  var rows = [ACTIVE_SPANS.slice(0, 2), ACTIVE_SPANS.slice(2)].map(function (r) { return r.map(function (m) { return btn_(ACTIVE_SPAN_FA[m], 'A:tw:' + m); }); });
  return ikb_(rows.concat([[btn_('↩️ مدرسان', 'A:t'), btn_('🏠 پنل اصلی', 'A:m')]]));
}
function handleActiveTeachersCb_(cb, chatId, mid, p, a, b) {
  if (p === 'tv') {
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '📊 مدرسان فعال\nبازه را انتخاب کنید (بازه تا پایان ماه جاری است؛ هر ماه = ۲۱ ماه قبل تا ۲۰ همان ماه):\n' +
      '✅ مدرس فعال = دست‌کم به تعداد ماه‌های بازه فعالیت (کلاس، نشست، تولید محتوا یا کنش مدرس)؛ مثلاً ۳ ماهه ← دست‌کم ۳ فعالیت.', activeSpanKb_());
    return;
  }
  var S = activeSpan_(a), cityId = num_(b), city = cityId ? getCityById_(cityId) : null;
  if (!S || ((p === 'tx' || cityId) && !city)) { tgAnswerCb_(cb.id, 'این دکمه دیگر فعال نیست.', true); return; }
  if (p === 'ty') {
    tgAnswerCb_(cb.id, 'در حال ساخت فایل اکسل…');
    if (!sendActiveExcel_(chatId, S.months, cityId)) tgSend_(chatId, '⚠️ ارسال فایل اکسل ناموفق بود؛ دوباره امتحان کنید.');
    return;
  }
  tgAnswerCb_(cb.id);
  var res = teacherActivity_(readTable_('Reports'), readTable_('Instructors'), S);
  if (p === 'tx') {
    panelOut_(chatId, mid, activeCityText_(res[cityId], city.name, S), ikb_([
      [btn_('📥 فایل اکسل این ناحیه', 'A:ty:' + S.months + ':' + cityId)],
      [btn_('↩️ نواحی', 'A:tw:' + S.months), btn_('🏠 پنل اصلی', 'A:m')]]));
    return;
  }
  var counts = {}, act = 0, all = 0; // A:tw ← فهرست ناحیه‌ها با تعداد مدرسان فعال
  teacherCities_().forEach(function (c) {
    var list = res[num_(c.city_id)] || [], n = list.filter(function (e) { return e.active; }).length;
    counts[num_(c.city_id)] = n; act += n; all += list.length;
  });
  var provinceRows = res[PROVINCE_CITY_ID] ? [[btn_('🏛 ستاد استان (' + (counts[PROVINCE_CITY_ID] || 0) + ')', 'A:tx:' + S.months + ':' + PROVINCE_CITY_ID)]] : [];
  panelOut_(chatId, mid, ['📊 مدرسان فعال — همه نواحی'].concat(activeHead_(S), ['', '👥 جمع: ' + act + ' مدرس فعال از ' + all + ' نفر', 'ناحیه را انتخاب کنید (عدد داخل پرانتز = مدرسان فعال):']).join('\n'),
    adminCitiesKb_('A:tx:' + S.months + ':', 'A:tw:' + S.months + ':', 0, provinceRows.concat([[btn_('📥 فایل اکسل همه نواحی', 'A:ty:' + S.months + ':0')],
      [btn_('↩️ بازه دیگر', 'A:tv'), btn_('🏠 پنل اصلی', 'A:m')]]), null, counts, 40));
}
// 🏆 مدرسان برتر: A:tb بازه ← A:tp:m برترین‌های استان ← A:tn:m ناحیه‌ها ← A:tq:m:cid رتبه‌بندی ناحیه ← A:tz:m:cid اکسل (cid=0 استان)
function topSpanKb_() {
  return ikb_([[btn_('یک ماهه', 'A:tp:1'), btn_('۳ ماهه', 'A:tp:3')],
    [btn_('🗓 انتخاب ماه', 'A:tf:0')], [btn_('↩️ مدرسان', 'A:t'), btn_('🏠 پنل اصلی', 'A:m')]]);
}
function topMonthKb_(year) {
  var cur = currentPeriod_(), y = Number(year) || cur.jy, rows = [], row = [];
  for (var m = 1; m <= 12; m++) {
    if (y * 100 + m > cur.jy * 100 + cur.jm) break;
    row.push(btn_(JALALI_MONTHS[m - 1], 'A:tp:m' + y + pad2_(m)));
    if (row.length === 3) { rows.push(row); row = []; }
  }
  if (row.length) rows.push(row);
  var nav = [];
  if (y > 1300) nav.push(btn_('⬅️ سال قبل', 'A:tf:' + (y - 1)));
  if (y < cur.jy) nav.push(btn_('سال بعد ➡️', 'A:tf:' + (y + 1)));
  if (nav.length) rows.push(nav);
  rows.push([btn_('↩️ بازه دیگر', 'A:tb'), btn_('🏠 پنل اصلی', 'A:m')]);
  return ikb_(rows);
}
function handleTopTeachersCb_(cb, chatId, mid, p, a, b) {
  if (p === 'tb') {
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '🏆 مدرسان برتر\nبازه را انتخاب کنید: یک ماهه و ۳ ماهه تا امروز محاسبه می‌شوند؛ در انتخاب ماه، دوره ۲۱ تا ۲۰ ملاک است.\n\n' +
      '📐 امتیاز هر مدرس از ۱۰۰:\n• 📚 حجم فعالیت ۳۰ (حضوری، توانمندسازی حضوری، پژوهش و کلیپ/پادکست/موشن ۳ واحد؛ بقیه ۲ واحد)\n' +
      '• ⭐️ کیفیت ۱۰ (میانگین امتیاز ۱ تا ۵ گزارش‌ها، ردشده‌ها هم)\n• 👥 اثرگذاری ۴۰ (شرکت‌کنندگان کلاس‌ها)\n• 📆 استمرار ۱۵ (چند ماه از بازه فعالیت داشته)\n• 🎨 تنوع ۵ (کلاس، تولید محتوا، کنش مدرس)\n\n' +
      '✅ شرط رتبه: مدرس فعال همان بازه + دست‌کم ' + TOP_MIN_SCORED + ' گزارش امتیازدار.', topSpanKb_());
    return;
  }
  if (p === 'tf') {
    var cur = currentPeriod_(), year = Number(a) || cur.jy;
    if (!/^\d+$/.test(String(a)) || year < 1300 || year > cur.jy) { tgAnswerCb_(cb.id, 'این دکمه دیگر فعال نیست.', true); return; }
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '🗓 انتخاب ماه — سال ' + year + '\nماه موردنظر را انتخاب کنید (هر دوره از ۲۱ ماه قبل تا ۲۰ همان ماه است):', topMonthKb_(year));
    return;
  }
  var S = topSpan_(a), cityId = p === 'tn' ? 0 : num_(b), city = cityId ? getCityById_(cityId) : null;
  if (!S || ((p === 'tq' || cityId) && !city)) { tgAnswerCb_(cb.id, 'این دکمه دیگر فعال نیست.', true); return; }
  if (p === 'tz') {
    tgAnswerCb_(cb.id, 'در حال ساخت فایل اکسل…');
    if (!sendTopExcel_(chatId, a, cityId)) tgSend_(chatId, '⚠️ ارسال فایل اکسل ناموفق بود؛ دوباره امتحان کنید.');
    return;
  }
  tgAnswerCb_(cb.id);
  var R = topTeachers_(readTable_('Reports'), readTable_('Instructors'), teacherCities_(), S), m = a;
  if (p === 'tp') {
    panelOut_(chatId, mid, topProvinceText_(R, S), ikb_([[btn_('🏙 برترین‌های هر ناحیه', 'A:tn:' + m)], [btn_('📥 فایل اکسل استان', 'A:tz:' + m + ':0')],
      [btn_('↩️ بازه دیگر', 'A:tb'), btn_('🏠 پنل اصلی', 'A:m')]]));
    return;
  }
  if (p === 'tq') {
    panelOut_(chatId, mid, topCityText_(R, cityId, city.name, S), ikb_([[btn_('📥 فایل اکسل این ناحیه', 'A:tz:' + m + ':' + cityId)],
      [btn_('↩️ نواحی', 'A:tn:' + m), btn_('🏆 برترین‌های استان', 'A:tp:' + m)], [btn_('🏠 پنل اصلی', 'A:m')]]));
    return;
  }
  var counts = {}; // A:tn ← ناحیه‌ها با تعداد مدرسان رتبه‌دار
  Object.keys(R.byCity).forEach(function (cid) { counts[num_(cid)] = R.byCity[cid].length; });
  var provinceRows = (R.byCity[PROVINCE_CITY_ID] || R.waiting[PROVINCE_CITY_ID]) ? [[btn_('🏛 ستاد استان (' + (counts[PROVINCE_CITY_ID] || 0) + ')', 'A:tq:' + m + ':' + PROVINCE_CITY_ID)]] : [];
  panelOut_(chatId, mid, ['🏙 مدرسان برتر هر ناحیه'].concat(topHead_(S), ['', 'ناحیه را انتخاب کنید (عدد داخل پرانتز = مدرسان رتبه‌دار):']).join('\n'),
    adminCitiesKb_('A:tq:' + m + ':', 'A:tn:' + m + ':', 0, provinceRows.concat([[btn_('🏆 برترین‌های استان', 'A:tp:' + m)], [btn_('↩️ بازه دیگر', 'A:tb'), btn_('🏠 پنل اصلی', 'A:m')]]), null, counts, 40));
}
function getInstructorAny_(iid) {
  return findOne_('Instructors', function (r) { return num_(r.instructor_id) === num_(iid); });
}
function showCityInstructors_(chatId, cityId, page, mid) {
  var cty = getCityById_(cityId);
  var all = readTable_('Instructors').filter(function (r) { return num_(r.city_id) === num_(cityId); })
    .sort(function (a, b) {
      var ia = String(a.is_active) === '0' ? 1 : 0, ib = String(b.is_active) === '0' ? 1 : 0;
      return ia - ib || String(a.name).localeCompare(String(b.name), 'fa');
    });
  var pg = paginate_(all, page, ADM_PER_PAGE);
  var rows = pg.chunk.map(function (r) {
    return [btn_((String(r.is_active) === '0' ? '🚫 ' : '') + r.name, 'A:ti:' + r.instructor_id)];
  });
  var nav = [];
  if (pg.page > 0) nav.push(btn_('⬅️ قبلی', 'A:tc:' + cityId + ':' + (pg.page - 1)));
  if (pg.page < pg.total - 1) nav.push(btn_('بعدی ➡️', 'A:tc:' + cityId + ':' + (pg.page + 1)));
  if (nav.length) rows.push(nav);
  rows.push([btn_('➕ افزودن مدرس', 'A:ta:' + cityId)]);
  rows.push([btn_('↩️ شهرستان‌ها', 'A:tl:0'), btn_('🏠 پنل اصلی', 'A:m')]);
  var activeN = all.filter(function (r) { return String(r.is_active) !== '0'; }).length;
  panelOut_(chatId, mid, '👨‍🏫 مدرسان ' + (cty ? cty.name : '') + ': ' + activeN + ' نفر در فرم' +
    (all.length > activeN ? '، ' + (all.length - activeN) + ' غیرفعال‌شده (🚫)' : '') +
    (all.length ? '\nبرای تغییر نام یا غیرفعال‌کردن، روی مدرس بزنید:' : '\nهنوز مدرسی ثبت نشده است.'), ikb_(rows));
}
function showInstructorCard_(chatId, iid, mid) {
  var ins = getInstructorAny_(iid);
  if (!ins) { panelOut_(chatId, mid, 'مدرس پیدا نشد.', ikb_([homeRow_()])); return; }
  var cty = getCityById_(ins.city_id), active = String(ins.is_active) !== '0';
  var used = readTable_('Reports').filter(function (r) { return num_(r.instructor_id) === num_(iid) && r.status === 'approved'; }).length;
  panelOut_(chatId, mid, '👨‍🏫 ' + ins.name + '\nشهرستان: ' + (cty ? cty.name : '') +
    '\nوضعیت: ' + (active ? 'فعال ✅ (در فرم کارمندان دیده می‌شود)' : 'غیرفعال 🚫 (در فرم دیده نمی‌شود)') +
    '\nگزارش‌های تاییدشده با این مدرس: ' + used,
    ikb_([
      [btn_('✏️ تغییر نام', 'A:tr:' + iid), btn_(active ? '🚫 غیرفعال‌کردن' : '✅ فعال‌کردن', 'A:tt:' + iid)],
      [btn_('↩️ مدرسان ' + (cty ? cty.name : ''), 'A:tc:' + ins.city_id + ':0'), btn_('🏠 پنل اصلی', 'A:m')]
    ]));
}
function toggleInstructor_(cb, chatId, iid, mid) {
  var ins = getInstructorAny_(iid);
  if (!ins) { tgAnswerCb_(cb.id, 'مدرس پیدا نشد.', true); return; }
  var active = String(ins.is_active) !== '0';
  if (!active) { // فعال‌سازی: نباید هم‌نام فعال دیگری در همان شهرستان باشد
    var clash = listInstructors_(ins.city_id).filter(function (r) { return String(r.name_norm) === String(ins.name_norm) && num_(r.instructor_id) !== num_(iid); })[0];
    if (clash) { tgAnswerCb_(cb.id, 'مدرس فعالی با همین نام در این شهرستان هست.', true); return; }
  }
  updateRow_('Instructors', ins._row, { is_active: active ? '0' : '1' });
  bustCache_();
  tgAnswerCb_(cb.id, active ? 'غیرفعال شد' : 'فعال شد');
  showInstructorCard_(chatId, iid, mid);
}
function renameInstructor_(iid, raw) {
  var ins = getInstructorAny_(iid);
  if (!ins) return { ok: false, msg: 'مدرس پیدا نشد.' };
  var name = normalizeName_(raw), norm = normCmp_(name), issue = instructorNameIssue_(name);
  if (issue) return { ok: false, msg: issue + '\n' + TXT.TEACHER_NAME_RULE };
  var clash = readTable_('Instructors').filter(function (r) {
    return num_(r.city_id) === num_(ins.city_id) && String(r.name_norm) === norm && num_(r.instructor_id) !== num_(iid);
  })[0];
  if (clash) return { ok: false, msg: 'مدرس دیگری با همین نام در این شهرستان ثبت شده است' + (String(clash.is_active) === '0' ? ' (غیرفعال؛ می‌توانید همان را فعال کنید).' : '.') };
  updateRow_('Instructors', ins._row, { name: name, name_norm: norm });
  bustCache_();
  return { ok: true };
}
function addInstructorAdmin_(cityId, raw, adminTg) {
  if (!getCityById_(cityId)) return { ok: false, msg: 'شهرستان پیدا نشد.' };
  var name = normalizeName_(raw), norm = normCmp_(name), issue = instructorNameIssue_(name);
  if (issue) return { ok: false, msg: issue + '\n' + TXT.TEACHER_NAME_RULE };
  var same = readTable_('Instructors').filter(function (r) { return num_(r.city_id) === num_(cityId) && String(r.name_norm) === norm; })[0];
  if (same && String(same.is_active) !== '0') return { ok: false, msg: 'این مدرس از قبل در فهرست هست.' };
  if (same) { updateRow_('Instructors', same._row, { is_active: '1' }); bustCache_(); return { ok: true, msg: 'مدرس «' + same.name + '» دوباره فعال شد.' }; }
  var ins = getOrCreateInstructor_(cityId, name, adminTg);
  return { ok: true, msg: 'مدرس «' + ins.name + '» اضافه شد.' };
}

// ---------- ادمین‌ها ----------
function findAdminRow_(tg) {
  return findOne_('Admins', function (r) { return num_(r.telegram_id) === num_(tg); });
}
function showAdminsList_(chatId, viewerTg, mid) {
  var list = readTable_('Admins');
  var lines = ['🛡 ادمین‌های بات:'], rows = [];
  list.forEach(function (a) {
    var active = String(a.is_active) !== '0';
    lines.push((active ? '• ' : '• (غیرفعال) ') + (a.full_name || '—') + ' — ' + (a.role === 'superadmin' ? 'سوپرادمین 👑' : 'ادمین') + ' — ' + a.telegram_id);
    if (active && a.role !== 'superadmin' && num_(a.telegram_id) !== num_(viewerTg)) {
      rows.push([btn_('🚫 برداشتن دسترسی ' + cut_(a.full_name || a.telegram_id, 20), 'A:ax:' + a.telegram_id)]);
    }
  });
  rows.push([btn_('➕ افزودن ادمین', 'A:aa')]);
  rows.push(homeRow_());
  panelOut_(chatId, mid, lines.join('\n') + '\n\nادمین‌ها گزارش‌ها را در گروه بررسی تایید/رد می‌کنند و به این پنل دسترسی دارند (به‌جز همین بخش ادمین‌ها).', ikb_(rows));
}
function addAdmin_(newTg, nameHint, notify) {
  if (!(num_(newTg) > 0)) return { ok: false, msg: 'آیدی نامعتبر است.' };
  var row = findAdminRow_(newTg);
  if (row && String(row.is_active) !== '0') return { ok: false, msg: 'این شخص از قبل ادمین است.' };
  var u = getUserByTg_(newTg);
  var name = nameHint || (u && u.full_name) || (row && row.full_name) || ('ادمین ' + newTg);
  if (row) updateRow_('Admins', row._row, { is_active: '1', full_name: name, role: row.role === 'superadmin' ? 'superadmin' : 'admin' });
  else appendRow_('Admins', { telegram_id: newTg, full_name: name, role: 'admin', is_active: '1', added_at: nowStr_() });
  bustCache_();
  var notified = false;
  if (notify) notified = !!tgSend_(newTg, '🛡 شما به‌عنوان ادمین بات گزارش‌گیری نسرا اضافه شدید.\n• پنل مدیریت: /admin\n• برای تایید/رد گزارش‌ها باید عضو گروه بررسی ادمین‌ها هم باشید.', mainMenuKb_(newTg));
  return { ok: true, name: name, notified: notified };
}
function removeAdmin_(targetTg, byTg) {
  var row = findAdminRow_(targetTg);
  if (!row || String(row.is_active) === '0') return { ok: false, msg: 'این شخص ادمین فعال نیست.' };
  if (row.role === 'superadmin') return { ok: false, msg: 'دسترسی سوپرادمین از داخل بات برداشته نمی‌شود (فقط از برگه Admins).' };
  if (num_(targetTg) === num_(byTg)) return { ok: false, msg: 'نمی‌توانید دسترسی خودتان را بردارید.' };
  updateRow_('Admins', row._row, { is_active: '0' });
  bustCache_();
  return { ok: true };
}

// پیش‌نمایش دقیق ارسال پیش از تأیید؛ در صورت شکست رسانه، پیش‌نویس باقی می‌ماند.
function broadcastPreview_(chatId, tg, s, d) {
  var ids = broadcastRecipients_(readTable_('Users'), readTable_('Admins'), d.aud, d.cityId);
  tgSend_(chatId, '👁 پیش‌نمایش پیام همگانی — گیرندگان: ' + d.label + ' (' + ids.length + ' نفر)');
  var result = broadcastSend_(chatId, { text: d.text || '', media: d.media || null }, false);
  if (!result.ok) {
    s.state = d.media && !d.text ? 'adm:bcText' : 'adm:bcMedia'; s.data = d; saveSession_(chatId, tg, s);
    tgSend_(chatId, '⚠️ نمایش پیش‌نمایش ناموفق بود؛ پیوست را دوباره بفرستید یا از /admin دوباره شروع کنید. هیچ پیام همگانی ارسال نشده است.'); return;
  }
  s.state = 'adm:bcReady'; s.data = d; saveSession_(chatId, tg, s);
  tgSend_(chatId, 'آیا پیام بالا برای ' + ids.length + ' نفر ارسال شود؟', ikb_([[btn_('✅ ارسال برای ' + ids.length + ' نفر', 'A:bs')], [btn_('✏️ شروع دوباره', 'A:b'), btn_('❌ انصراف', 'A:m')]]));
}
function handleBroadcastMedia_(msg, s) {
  var chatId = msg.chat.id, tg = msg.from.id, d = s.data || {};
  if (!isSuperTg_(tg)) { clearSession_(chatId, tg); tgSend_(chatId, TXT.NO_ACCESS); return; }
  if (msg.media_group_id) { if (!mediaGroupSeen_(msg.media_group_id)) tgSend_(chatId, '⚠️ آلبوم پشتیبانی نمی‌شود؛ فقط یک پیوست را جداگانه بفرستید.'); return; }
  var item = formMediaOf_(msg);
  if (!item || !item.file_id || item.file_id.length > 1024) { tgSend_(chatId, '⚠️ این نوع پیوست پشتیبانی نمی‌شود. عکس، ویدئو، فایل، صوت یا ویس بفرستید.'); return; }
  var caption = String(msg.caption || '').trim();
  if (s.state === 'adm:bcMedia' && caption) { tgSend_(chatId, 'متن قبلاً ثبت شده است؛ لطفاً پیوست را بدون کپشن بفرستید.'); return; }
  if (caption.length > AUTO.BC_MAX_CHARS) { tgSend_(chatId, '⚠️ متن بیش از حد طولانی است.'); return; }
  if (s.state === 'adm:bcText') d.text = caption;
  d.media = { kind: item.kind, file_id: item.file_id };
  broadcastPreview_(chatId, tg, s, d);
}

// ---------- فاز ۳: پیام همگانی و بکاپ/خودکارها (فقط سوپرادمین) ----------
function handlePhase3Cb_(cb, s, prev, p, a, chatId, tg, mid) {
  if (p === 'b') { // انتخاب گیرندگان
    tgAnswerCb_(cb.id);
    var users = readTable_('Users'), admins = readTable_('Admins'), job = broadcastJob_();
    var nAll = broadcastRecipients_(users, admins, 'all').length, nAdm = broadcastRecipients_(users, admins, 'admins').length;
    panelOut_(chatId, mid, '📣 پیام همگانی\nمتن با یک پیوست اختیاری (عکس، ویدئو، فایل، صوت یا ویس) و با عنوان «📣 پیام از معاونت نسرا» برای هر نفر جداگانه در چت خصوصی بات فرستاده می‌شود.' +
      (job ? '\n\n⏳ یک پیام همگانی در حال ارسال است: ' + job.pos + ' از ' + job.ids.length : '') + '\n\nگیرندگان را انتخاب کنید:',
      ikb_([[btn_('👥 همه همکاران فعال (' + nAll + ')', 'A:ba')], [btn_('🏙 همکاران یک شهرستان', 'A:bc:0')],
        [btn_('🛡 فقط ادمین‌ها (' + nAdm + ')', 'A:bm')], homeRow_()]));
    return;
  }
  if (p === 'bc') {
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '🏙 پیام برای همکاران کدام شهرستان؟', adminCitiesKb_('A:bC:', 'A:bc:', num_(a), [[btn_('↩️ بازگشت', 'A:b')]], null));
    return;
  }
  if (p === 'ba' || p === 'bm' || p === 'bC') {
    var aud = p === 'ba' ? 'all' : p === 'bm' ? 'admins' : 'city', cty = p === 'bC' ? getCityById_(num_(a)) : null;
    if (p === 'bC' && !cty) { tgAnswerCb_(cb.id, 'شهرستان پیدا نشد.', true); return; }
    var label = aud === 'all' ? 'همه همکاران فعال' : aud === 'admins' ? 'ادمین‌ها' : 'همکاران ' + cty.name;
    s.state = 'adm:bcText'; s.data = { aud: aud, cityId: cty ? num_(cty.city_id) : 0, label: label };
    saveSession_(chatId, tg, s);
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '✍️ گیرندگان: ' + label + '\nمتن را بفرستید و بعد یک پیوست اختیاری اضافه کنید؛ یا یک پیوست با متن در کپشن بفرستید. حداکثر متن ' + AUTO.BC_MAX_CHARS + ' حرف. هر بار فقط یک پیوست (نه آلبوم). قبل از ارسال، پیش‌نمایش می‌بینید.',
      ikb_([[btn_('↩️ انصراف', 'A:b')]]));
    return;
  }
  if (p === 'bp') { // پیام فقط متنی؛ تأیید نهایی هنوز انجام نشده است
    if (prev.state !== 'adm:bcMedia' || !prev.data.text) { tgAnswerCb_(cb.id, 'این پیش‌نویس دیگر فعال نیست.', true); return; }
    tgAnswerCb_(cb.id); broadcastPreview_(chatId, tg, s, prev.data); return;
  }
  if (p === 'bs') { // ارسال نهایی — پیش‌نویس در حالت قبلی (adm:bcReady) است؛ کلیک دوم چیزی نمی‌فرستد
    if (prev.state !== 'adm:bcReady' || (!prev.data.text && !prev.data.media)) { tgAnswerCb_(cb.id, 'این پیش‌نمایش دیگر معتبر نیست؛ از «📣 پیام همگانی» دوباره شروع کنید.', true); return; }
    var ids = broadcastRecipients_(readTable_('Users'), readTable_('Admins'), prev.data.aud, prev.data.cityId);
    var q = enqueueBroadcast_(tg, prev.data.text || '', ids, prev.data.label, prev.data.media);
    if (!q.ok) { s.state = prev.state; s.data = prev.data; saveSession_(chatId, tg, s); tgAnswerCb_(cb.id, q.msg, true); return; }
    tgAnswerCb_(cb.id, 'در صف ارسال قرار گرفت');
    panelOut_(chatId, mid, '✅ پیام همگانی برای ' + q.count + ' نفر در صف ارسال قرار گرفت.\nارسال تا ۱–۲ دقیقه دیگر شروع می‌شود و پایانش را همین‌جا خبر می‌دهم.', ikb_([homeRow_()]));
    return;
  }
  if (p === 'k') { tgAnswerCb_(cb.id); showAutomation_(chatId, mid); return; }
  if (p === 'kb') {
    tgAnswerCb_(cb.id, 'در حال گرفتن بکاپ… (چند ثانیه)');
    try {
      var r = runBackup_();
      tgSend_(chatId, '✅ بکاپ گرفته شد: ' + r.name + '\nپوشه بکاپ‌ها: ' + r.folderUrl + (r.trashed ? '\n(' + r.trashed + ' بکاپ قدیمی به سطل زباله Drive رفت)' : ''));
    } catch (e) {
      log_('error', 'manual-backup', e && e.message, '');
      tgSend_(chatId, '⚠️ بکاپ ناموفق بود: ' + String(e && e.message || e).slice(0, 200) + '\nاحتمالاً اجازه Google Drive داده نشده؛ در ویرایشگر تابع installPhase3 را یک بار Run کنید.');
    }
    showAutomation_(chatId, 0);
    return;
  }
  if (p === 'kr') {
    tgAnswerCb_(cb.id);
    sendMonthlyReminder_(readTable_('Reports'), todayJalali_(), tg);
    return;
  }
  if (p === 'kt') {
    var on = autoSetting_('reminder_enabled') !== '0';
    setSetting_('reminder_enabled', on ? '0' : '1', 'یادآوری ماهانه به شهرستان‌های بدون گزارش: 1 روشن، 0 خاموش');
    tgAnswerCb_(cb.id, on ? 'یادآوری ماهانه خاموش شد' : 'یادآوری ماهانه روشن شد');
    showAutomation_(chatId, mid);
  }
}
function showAutomation_(chatId, mid) {
  var trg = triggerStatus_(), folderId = getSetting_('backup_folder_id'), job = broadcastJob_();
  var remOn = autoSetting_('reminder_enabled') !== '0', hours = num_(autoSetting_('pending_alert_hours'));
  var text = '💾 بکاپ و کارهای خودکار\n' +
    '• آخرین بکاپ: ' + (getSetting_('last_backup_at') || '— هنوز گرفته نشده') + '\n' +
    (folderId ? '• پوشه بکاپ‌ها: https://drive.google.com/drive/folders/' + folderId + '\n' : '') +
    '• نگه‌داری: آخرین ' + (num_(autoSetting_('backup_keep')) || 14) + ' بکاپ\n' +
    '• بکاپ شبانه (ساعت ' + AUTO.BACKUP_HOUR + ' بامداد): ' + (trg.backup ? 'فعال ✅' : 'غیرفعال ❌') + '\n' +
    '• کارهای روزانه (ساعت ' + AUTO.DAILY_HOUR + ' صبح): ' + (trg.daily ? 'فعال ✅' : 'غیرفعال ❌ — در ویرایشگر installPhase3 را Run کنید') + '\n' +
    '• یادآوری به شهرستان‌های بدون گزارش: ' + (remOn ? 'روشن ✅ — روزهای ' + parseDaysList_(autoSetting_('reminder_days')).join(' و ') + ' هر ماه' : 'خاموش ⏸') + '\n' +
    '• هشدار گزارش معطل در گروه بررسی: ' + (hours ? 'بعد از ' + hours + ' ساعت ✅' : 'خاموش ⏸') + '\n' +
    '• خلاصه و فایل اکسل هر دوره: روز ' + (PERIOD_END_DAY + 1) + ' هر ماه (پایان دوره ۲۱ تا ۲۰) برای سوپرادمین' +
    (job ? '\n• ⏳ پیام همگانی در حال ارسال: ' + job.pos + ' از ' + job.ids.length : '') +
    '\n\n(روزها و ساعت‌ها را می‌توانید در برگه Settings عوض کنید: reminder_days ، pending_alert_hours ، backup_keep)';
  panelOut_(chatId, mid, text, ikb_([
    [btn_('💾 بکاپ همین الان', 'A:kb')],
    [btn_('👁 پیش‌نمایش یادآوری (فقط برای من)', 'A:kr')],
    [btn_(remOn ? '⏸ خاموش‌کردن یادآوری ماهانه' : '▶️ روشن‌کردن یادآوری ماهانه', 'A:kt')],
    homeRow_()
  ]));
}

// ---------- فایل اکسل: انتخاب ماه ← یک شهرستان / همه شهرستان‌ها ← (برای یک شهرستان) خواهر / برادر / تجمیعی ----------
// «1405:8» ← ماه (دوره ۲۱ تا ۲۰) ؛ «14050701:14050730» ← بازه دلخواه { span }
function validPeriodArgs_(y, m) {
  if (/^\d{8}$/.test(String(y))) { var sp = makeSpan_(y, m); return sp ? { span: sp } : null; }
  y = num_(y); m = num_(m); return (y >= 1300 && y <= 1500 && m >= 1 && m <= 12) ? { jy: y, jm: m } : null;
}
function excelMonthPickerKb_(page) {
  var cur = currentPeriod_(), y = cur.jy, m = cur.jm, i, pv, rows = [], row = [];
  page = Math.max(0, Math.min(num_(page), 5));
  for (i = 0; i < page * 12; i++) { pv = prevJalaliMonth_(y, m); y = pv.jy; m = pv.jm; }
  for (i = 0; i < 12; i++) {
    row.push(btn_(periodName_(y, m), 'A:xs:' + y + ':' + m));
    if (row.length === 3) { rows.push(row); row = []; }
    pv = prevJalaliMonth_(y, m); y = pv.jy; m = pv.jm;
  }
  var nav = [];
  if (page < 5) nav.push(btn_('⬅️ ماه‌های قدیمی‌تر', 'A:xm:' + (page + 1)));
  if (page > 0) nav.push(btn_('ماه‌های جدیدتر ➡️', 'A:xm:' + (page - 1)));
  if (nav.length) rows.push(nav);
  rows.push([btn_('🗓 بازه دلخواه', 'A:sr')]);
  rows.push([btn_('📊 آمار ماهانه', 'A:s:' + cur.jy + ':' + cur.jm), btn_('🏠 پنل اصلی', 'A:m')]);
  return ikb_(rows);
}
function handleExcelCb_(cb, parts, chatId, mid) {
  var p = parts[1];
  if (p === 'xm') {
    tgAnswerCb_(cb.id);
    var cur = currentPeriod_();
    panelOut_(chatId, mid, '📥 فایل اکسل\nگزارش کدام ماه؟\n(گزارش هر ماه = برنامه‌هایی که تاریخ برگزاری‌شان از ۲۱ ماه قبل تا ۲۰ همان ماه است؛ دوره فعلی: ' +
      periodName_(cur.jy, cur.jm) + ' — ' + periodRangeText_(cur.jy, cur.jm) + ')', excelMonthPickerKb_(parts[2]));
    return;
  }
  var per = validPeriodArgs_(parts[2], parts[3]);
  if (!per) { tgAnswerCb_(cb.id, 'ماه یا بازه نامعتبر است.', true); return; }
  // y: سال دوره یا خود «بازه» (همه توابع آمار/اکسل هر دو را می‌فهمند)؛ ym: همان دو بخش داخل دکمه‌ها
  var y = per.span || per.jy, m = per.span ? 0 : per.jm, ym = per.span ? per.span.from + ':' + per.span.to : y + ':' + m, title = 'گزارش ' + periodName_(y, m), range = '🗓 برنامه‌های ' + periodRangeText_(y, m);
  if (p === 'xs' || p === 'sx') { // sx: دکمه قدیمی «فایل اکسل همین ماه»
    tgAnswerCb_(cb.id);
    var n = excelPick_(readTable_('Reports'), null, y, m, 0, 'a').length;
    panelOut_(chatId, mid, '📥 فایل اکسل — ' + title + '\n' + range + '\nتاییدشده‌ها در همه شهرستان‌ها: ' + n + ' گزارش\n\nفایل برای کدام شهرستان؟',
      ikb_([[btn_('🏙 یک شهرستان', 'A:xc:' + ym + ':0'), btn_('🗂 همه شهرستان‌ها', 'A:xa:' + ym)],
        [per.span ? btn_('↩️ آمار این بازه', 'A:sR:' + ym) : btn_('↩️ انتخاب ماه دیگر', 'A:xm:0'), btn_('🏠 پنل اصلی', 'A:m')]]));
    return;
  }
  if (p === 'xc') {
    tgAnswerCb_(cb.id);
    var counts = {};
    excelPick_(readTable_('Reports'), null, y, m, 0, 'a').forEach(function (r) { counts[num_(r.city_id)] = (counts[num_(r.city_id)] || 0) + 1; });
    panelOut_(chatId, mid, '🏙 ' + title + ' — کدام شهرستان؟\n(عدد داخل پرانتز = گزارش‌های تاییدشده این دوره)',
      adminCitiesKb_('A:xg:' + ym + ':', 'A:xc:' + ym + ':', num_(parts[4]), [[btn_('🏛 ستاد استان (' + (counts[PROVINCE_CITY_ID] || 0) + ')', 'A:xf:' + ym + ':' + PROVINCE_CITY_ID + ':a')], [btn_('↩️ بازگشت', 'A:xs:' + ym)]], null, counts));
    return;
  }
  if (p === 'xg') {
    var cty = getCityById_(num_(parts[4]));
    if (!cty) { tgAnswerCb_(cb.id, 'شهرستان پیدا نشد.', true); return; }
    tgAnswerCb_(cb.id);
    var xr = readTable_('Reports'), xp = positionsByTg_(readTable_('Users')), cym = ym + ':' + cty.city_id;
    var sc = sideCounts_(xr, xp, y, m, cty.city_id);
    function q(sd) { return ' — ' + qualityShort_(sideQuality_(xr, xp, y, m, cty.city_id, sd)); } // کیفیت گزارشات هر بخش (همان فرمول نمره ماه)
    var other = sc.v || sc.none ? '\n   (شامل ' + (sc.v ? sc.v + ' گزارش مسئول فضای مجازی' : '') + (sc.v && sc.none ? ' و ' : '') + (sc.none ? sc.none + ' گزارش همکار بدون نقش' : '') + ')' : '';
    panelOut_(chatId, mid, '🏙 ' + cty.name + ' — ' + title + '\n' + range + '\n\n• خواهران: ' + sc.s + ' گزارش' + q('s') + '\n• برادران: ' + sc.b + ' گزارش' + q('b') +
      '\n• تجمیعی (همه): ' + sc.all + ' گزارش' + q('a') + other + '\n\nکدام فایل؟',
      ikb_([[btn_('خواهر', 'A:xf:' + cym + ':s'), btn_('برادر', 'A:xf:' + cym + ':b'), btn_('تجمیعی', 'A:xf:' + cym + ':a')],
        [btn_('↩️ شهرستان دیگر', 'A:xc:' + ym + ':0'), btn_('🏠 پنل اصلی', 'A:m')]]));
    return;
  }
  if (p === 'xa' || p === 'xf') {
    var cid = p === 'xf' ? num_(parts[4]) : 0;
    if (p === 'xf' && !getCityById_(cid)) { tgAnswerCb_(cb.id, 'شهرستان پیدا نشد.', true); return; }
    tgAnswerCb_(cb.id, 'در حال ساخت فایل…');
    if (!sendExcel_(chatId, y, m, cid, p === 'xf' ? parts[5] : 'a')) tgSend_(chatId, '⚠️ ارسال فایل ناموفق بود؛ چند دقیقه دیگر دوباره امتحان کنید.');
    return;
  }
  tgAnswerCb_(cb.id);
}

// ---------- کانال‌های اضافه (انتشار همزمان) — فقط سوپرادمین ----------
// کانال اصلی همان channel_id است (لینک‌های فایل اکسل به آن است)؛ کانال‌های اضافه در Settings کلید extra_channels به‌صورت JSON.
function extraChannels_() {
  var main = num_(getSettingNum_('channel_id'));
  try {
    var a = JSON.parse(getSetting_('extra_channels') || '[]');
    return Array.isArray(a) ? a.filter(function (c) { return c && num_(c.id) && num_(c.id) !== main; }) : [];
  } catch (e) { return []; }
}
function saveExtraChannels_(list) {
  setSetting_('extra_channels', JSON.stringify(list.map(function (c) { return { id: num_(c.id), title: String(c.title || '') }; })),
    'کانال‌های اضافه برای انتشار همزمان — از پنل /admin ← 📡 کانال‌ها تغییر دهید');
}
// «@name» یا «t.me/name» یا «https://t.me/name/123» یا آیدی عددی ‎-100…‎ ← چیزی که getChat می‌فهمد؛ نامعتبر ← null
function parseChannelRef_(raw) {
  var s = toEnDigits_(cleanText_(raw)).trim();
  var m = /^-100\d{5,}$/.exec(s);
  if (m) return num_(s);
  m = /^(?:https?:\/\/)?(?:www\.)?(?:t|telegram)\.me\/(?:s\/)?([A-Za-z][A-Za-z0-9_]{3,31})(?:[\/?#].*)?$/i.exec(s) || /^@?([A-Za-z][A-Za-z0-9_]{3,31})$/.exec(s);
  if (!m || /^(c|joinchat|\+)$/i.test(m[1])) return null;
  return '@' + m[1];
}
// آزمایش ارسال/ویرایش/حذف و افزودن به فهرست
function addExtraChannel_(chatId, tg, id, title) {
  id = num_(id);
  if (!id) { tgSend_(chatId, '⚠️ کانال پیدا نشد.'); return; }
  if (id === num_(getSettingNum_('channel_id'))) { tgSend_(chatId, 'ℹ️ این همان کانال اصلی است؛ گزارش‌ها همین الان هم آن‌جا منتشر می‌شوند.'); return; }
  var list = extraChannels_();
  if (list.some(function (c) { return num_(c.id) === id; })) { clearSession_(chatId, tg); tgSend_(chatId, 'ℹ️ کانال «' + title + '» از قبل در فهرست است.'); showChannels_(chatId, 0); return; }
  var m = tgSend_(id, '🤖 پیام آزمایشی بات نسرا (چند ثانیه دیگر حذف می‌شود)');
  if (!m) {
    tgSend_(chatId, '❌ بات نتوانست در «' + title + '» پیام بفرستد.\nدر کانال ← Administrators ← بات را ادمین کنید و اجازه «ارسال پیام» (Post Messages)، «ویرایش پیام» و «حذف پیام» را روشن کنید؛ بعد دوباره امتحان کنید.');
    return;
  }
  var edited = tgEdit_(id, m.message_id, '🤖 پیام آزمایشی بات نسرا ✅ (چند ثانیه دیگر حذف می‌شود)', null), deleted = tgDelete_(id, m.message_id);
  list.push({ id: id, title: title || String(id) });
  saveExtraChannels_(list);
  clearSession_(chatId, tg);
  tgSend_(chatId, '✅ کانال «' + (title || id) + '» اضافه شد. از این به بعد هر گزارش تاییدشده همزمان در این کانال هم منتشر می‌شود.' +
    (edited ? '' : '\n⚠️ بات اجازه «ویرایش پیام» در این کانال را ندارد؛ ویرایش کپشن از پنل آن‌جا اعمال نمی‌شود.') +
    (deleted ? '' : '\n⚠️ بات اجازه «حذف پیام» در این کانال را ندارد؛ پیام آزمایشی را دستی پاک کنید و این اجازه را روشن کنید.') +
    '\n(گزارش‌هایی که قبلاً منتشر شده‌اند، در کانال تازه فرستاده نمی‌شوند.)');
  showChannels_(chatId, 0);
}
function showChannels_(chatId, mid) {
  var main = getSettingNum_('channel_id'), list = extraChannels_();
  var lines = ['📡 کانال‌های انتشار', '• کانال اصلی: «' + (getSetting_('channel_title') || main || '—') + '» (لینک‌های فایل اکسل به همین کانال است)'];
  if (list.length) list.forEach(function (c, i) { lines.push('• کانال اضافه ' + (i + 1) + ': «' + (c.title || c.id) + '»'); });
  else lines.push('• کانال اضافه: — هنوز ندارید');
  lines.push('', 'هر گزارش تاییدشده همزمان در همه این کانال‌ها منتشر می‌شود؛ ویرایش کپشن و حذف از پنل هم در همه اعمال می‌شود.');
  var rows = list.map(function (c) { return [btn_('🗑 برداشتن «' + cut_(c.title || c.id, 24) + '»', 'A:cr:' + c.id)]; });
  rows.push([btn_('➕ افزودن کانال', 'A:ca')], homeRow_());
  panelOut_(chatId, mid, lines.join('\n'), ikb_(rows));
}
function handleChannelsCb_(cb, s, p, a, chatId, tg, mid) {
  if (p === 'c') { tgAnswerCb_(cb.id); showChannels_(chatId, mid); return; }
  if (p === 'ca') {
    s.state = 'adm:addChannel'; s.data = {}; saveSession_(chatId, tg, s);
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '➕ افزودن کانال برای انتشار همزمان\n\n۱) بات باید در کانال جدید «ادمین» باشد با اجازه‌های ارسال، ویرایش و حذف پیام.\n۲) بعد یکی از این دو کار را بکنید:\n• آیدی کانال را بفرستید؛ مثل ‎@channel_name‎ یا لینک ‎t.me/channel_name‎\n• یا اگر کانال خصوصی است: یک پست «متنی» (بدون عکس) از همان کانال را این‌جا فوروارد کنید.',
      ikb_([[btn_('↩️ انصراف', 'A:c')]]));
    return;
  }
  if (p === 'cr') {
    var c = extraChannels_().filter(function (x) { return String(x.id) === String(a); })[0];
    if (!c) { tgAnswerCb_(cb.id, 'این کانال در فهرست نیست.', true); showChannels_(chatId, mid); return; }
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '🗑 کانال «' + (c.title || c.id) + '» از انتشار همزمان برداشته شود؟\nپست‌های قبلی در آن کانال می‌مانند (و ویرایش/حذفشان از پنل همچنان کار می‌کند)؛ فقط گزارش‌های تازه دیگر آن‌جا فرستاده نمی‌شوند.',
      ikb_([[btn_('✅ بله، بردار', 'A:cR:' + c.id)], [btn_('↩️ نه', 'A:c')]]));
    return;
  }
  if (p === 'cR') {
    var rest = extraChannels_().filter(function (x) { return String(x.id) !== String(a); });
    saveExtraChannels_(rest);
    tgAnswerCb_(cb.id, 'برداشته شد');
    showChannels_(chatId, mid);
  }
}
// پیام‌های این گزارش در کانال‌های اضافه: {"‎-100…‎": [message_id, …]}
function extraChannelMsgs_(rep) {
  try { var o = JSON.parse(cellToStr_(rep && rep.extra_channel_msgs) || '{}'); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (e) { return {}; }
}
function extraChannelTitle_(id) {
  var c = extraChannels_().filter(function (x) { return String(x.id) === String(id); })[0];
  return c ? (c.title || String(id)) : String(id);
}

// ---------- نمونه گزارش‌ها (پست آموزشی برای هر نوع برنامه) ----------
// ادمین از پنل ← 📚 نمونه گزارش‌ها پست را می‌فرستد یا از کانال فوروارد می‌کند؛ خودِ محتوا (شناسه فایل عکس/ویدیو + کپشن و قالب‌بندی)
// در برگه Samples ذخیره می‌شود تا با پاک‌شدن پست کانال یا چت ادمین از بین نرود. همکار از منوی «📚 نمونه گزارش‌ها» همان را می‌گیرد.
var SAMPLE_MAX_ITEMS = 10;
var SAMPLE_GROUPABLE = { photo: 1, video: 1, document: 1, audio: 1 };
function cleanEntities_(arr) { // ایموجی‌های اختصاصی (پریمیوم) را بات نمی‌تواند بفرستد
  return (arr || []).filter(function (e) { return e && e.type !== 'custom_emoji'; });
}
// یک پیام تلگرام ← یک مورد نمونه (یا null اگر نوعش پشتیبانی نشود)
function sampleItemFromMsg_(msg) {
  var g = msg.media_group_id ? String(msg.media_group_id) : '', c = msg.caption || '', e = cleanEntities_(msg.caption_entities);
  function media(k, f) { return { k: k, f: f, c: c, e: e, g: g, m: msg.message_id }; }
  if (msg.photo && msg.photo.length) return media('photo', msg.photo[msg.photo.length - 1].file_id);
  if (msg.video) return media('video', msg.video.file_id);
  if (msg.animation) return media('animation', msg.animation.file_id); // قبل از document (گیف هر دو را دارد)
  if (msg.document) return media('document', msg.document.file_id);
  if (msg.audio) return media('audio', msg.audio.file_id);
  if (msg.voice) return media('voice', msg.voice.file_id);
  if (msg.text) return { k: 'text', t: msg.text, e: cleanEntities_(msg.entities), m: msg.message_id };
  return null;
}
// موردها ← فهرست فراخوانی‌های تلگرام (آلبوم‌ها دوباره آلبوم می‌شوند)
function sampleSendPlan_(items) {
  var plan = [], i = 0;
  function withCap(p, it, capKey) { if (it.c) { p[capKey || 'caption'] = it.c; if (it.e && it.e.length) p.caption_entities = it.e; } return p; }
  while (i < items.length) {
    var it = items[i];
    if (it.g && SAMPLE_GROUPABLE[it.k]) {
      var grp = [it], j = i + 1;
      while (j < items.length && items[j].g === it.g && SAMPLE_GROUPABLE[items[j].k]) grp.push(items[j++]);
      if (grp.length > 1) {
        plan.push({ method: 'sendMediaGroup', p: { media: grp.slice(0, 10).map(function (x) { return withCap({ type: x.k, media: x.f }, x); }) } });
        i = j; continue;
      }
    }
    if (it.k === 'text') { var tp = { text: it.t }; if (it.e && it.e.length) tp.entities = it.e; plan.push({ method: 'sendMessage', p: tp }); }
    else {
      var m = { photo: 'sendPhoto', video: 'sendVideo', animation: 'sendAnimation', document: 'sendDocument', audio: 'sendAudio', voice: 'sendVoice' }[it.k];
      if (m) { var mp = {}; mp[it.k] = it.f; plan.push({ method: m, p: withCap(mp, it) }); }
    }
    i++;
  }
  return plan;
}
function sendSampleItems_(chatId, items) {
  var ok = 0, plan = sampleSendPlan_(items);
  plan.forEach(function (x) { x.p.chat_id = chatId; if (tgCall_(x.method, x.p)) ok++; });
  return { ok: ok, total: plan.length };
}
function getSample_(i) {
  var type = CFG.CLASS_TYPES[num_(i)];
  if (!type) return null;
  var row = readTable_('Samples').filter(function (r) { return String(r.class_type) === type; })[0];
  var items = row ? safeJsonArr_(cellToStr_(row.items_json)) : [];
  return { type: type, items: items, row: row || null };
}
function saveSample_(i, items, tg) {
  var type = CFG.CLASS_TYPES[num_(i)];
  if (!sheet_('Samples')) ensureSheets_(); // اگر installPhase4 هنوز اجرا نشده
  var json = items.length ? JSON.stringify(items) : '';
  if (json.length > 45000) return { ok: false, msg: 'این نمونه خیلی بزرگ است (متن‌های طولانی زیاد)؛ با مورد کمتری دوباره ثبت کنید.' };
  var row = getSample_(i).row, data = { class_type: type, items_json: json, updated_by: tg, updated_at: nowStr_() };
  if (row) updateRow_('Samples', row._row, data); else appendRow_('Samples', data);
  return { ok: true };
}
// --- سمت همکار ---
function samplesMenuKb_() {
  var rows = [], row = [];
  CFG.CLASS_TYPES.forEach(function (t, i) { row.push(btn_(t, 'sm:' + i)); if (row.length === 2) { rows.push(row); row = []; } });
  if (row.length) rows.push(row);
  return ikb_(rows);
}
function menuSamples_(msg) {
  var chatId = msg.chat.id, tg = msg.from.id;
  if (!isAdminTg_(tg) && !denyEmployee_(chatId, tg)) return;
  tgSend_(chatId, '📚 نمونه گزارش‌ها\nنوع برنامه را انتخاب کنید تا یک نمونه گزارش درست (پست آموزشی) برایتان فرستاده شود:', samplesMenuKb_());
}
function handleSampleCb_(cb, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id;
  if (!isAdminTg_(tg) && !isActiveEmployee_(getUserByTg_(tg))) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  var smp = getSample_(data.split(':')[1]);
  if (!smp) { tgAnswerCb_(cb.id); return; }
  if (!smp.items.length) { tgAnswerCb_(cb.id, 'نمونه «' + smp.type + '» هنوز توسط ادمین ثبت نشده است.', true); return; }
  tgAnswerCb_(cb.id, 'نمونه «' + smp.type + '»');
  tgSend_(chatId, '📚 نمونه گزارش «' + smp.type + '» 👇');
  sendSampleItems_(chatId, smp.items);
}
// --- سمت ادمین (پنل) ---
function showSamplesAdmin_(chatId, mid) {
  var lines = ['📚 نمونه گزارش‌ها (پست آموزشی برای همکاران)', 'همکاران از منوی «📚 نمونه گزارش‌ها» نوع برنامه را انتخاب می‌کنند و همین پست برایشان فرستاده می‌شود.', ''];
  var rows = [], row = [];
  CFG.CLASS_TYPES.forEach(function (t, i) {
    var n = getSample_(i).items.length;
    lines.push('• ' + t + ': ' + (n ? '✅ ثبت شده (' + n + ' مورد)' : '⚪️ هنوز ثبت نشده'));
    row.push(btn_((n ? '✅ ' : '⚪️ ') + t, 'A:et:' + i));
    if (row.length === 2) { rows.push(row); row = []; }
  });
  if (row.length) rows.push(row);
  rows.push(homeRow_());
  panelOut_(chatId, mid, lines.join('\n'), ikb_(rows));
}
function showSampleCard_(chatId, i, mid) {
  var smp = getSample_(i);
  if (!smp) { showSamplesAdmin_(chatId, mid); return; }
  var n = smp.items.length, rows = [[btn_(n ? '✏️ جایگزینی نمونه' : '✏️ ثبت نمونه', 'A:er:' + i)]];
  if (n) rows.push([btn_('👁 پیش‌نمایش', 'A:ep:' + i), btn_('🗑 حذف نمونه', 'A:ed:' + i)]);
  rows.push([btn_('↩️ بازگشت', 'A:e')]);
  panelOut_(chatId, mid, '📚 نمونه «' + smp.type + '»\n' + (n ? '✅ ثبت شده — ' + n + ' مورد' + (smp.row && smp.row.updated_at ? '\nآخرین تغییر: ' + String(cellToStr_(smp.row.updated_at)).slice(0, 16) : '') : '⚪️ هنوز ثبت نشده؛ همکاران با زدن این گزینه پیام «هنوز ثبت نشده» می‌بینند.'), ikb_(rows));
}
function handleSamplesAdminCb_(cb, s, prev, p, a, chatId, tg, mid) {
  if (p === 'e') { tgAnswerCb_(cb.id); showSamplesAdmin_(chatId, mid); return; }
  if (p === 'es') { // ذخیره — موردها در حالت قبلی (adm:sample) هستند
    var d = prev.data || {};
    if (prev.state !== 'adm:sample' || !(d.items && d.items.length)) { tgAnswerCb_(cb.id, 'چیزی برای ذخیره نیست؛ از «📚 نمونه گزارش‌ها» دوباره شروع کنید.', true); return; }
    d.items.sort(function (x, y) { return (num_(x.m) || 0) - (num_(y.m) || 0); }); // عکس‌های آلبوم ممکن است نامرتب برسند
    var sv = saveSample_(d.i, d.items, tg);
    if (!sv.ok) { tgAnswerCb_(cb.id, sv.msg, true); return; }
    tgAnswerCb_(cb.id, 'ذخیره شد');
    tgSend_(chatId, '✅ نمونه «' + CFG.CLASS_TYPES[num_(d.i)] + '» ذخیره شد. همکاران دقیقاً این را می‌بینند 👇');
    sendSampleItems_(chatId, d.items);
    showSampleCard_(chatId, d.i, 0);
    return;
  }
  var i = num_(a), type = CFG.CLASS_TYPES[i];
  if (!type || !/^\d+$/.test(String(a))) { tgAnswerCb_(cb.id, 'نوع نامعتبر.', true); return; }
  if (p === 'et') { tgAnswerCb_(cb.id); showSampleCard_(chatId, i, mid); return; }
  if (p === 'ep') {
    var smp = getSample_(i);
    if (!smp.items.length) { tgAnswerCb_(cb.id, 'هنوز نمونه‌ای ثبت نشده.', true); return; }
    tgAnswerCb_(cb.id);
    sendSampleItems_(chatId, smp.items);
    showSampleCard_(chatId, i, 0);
    return;
  }
  if (p === 'er') {
    s.state = 'adm:sample'; s.data = { i: i, items: [], lastG: '' }; saveSession_(chatId, tg, s);
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '✏️ ثبت نمونه «' + type + '»\nپست آموزشی را همین‌جا بفرستید یا از کانال فوروارد کنید:\n• متن، عکس، آلبوم، ویدیو، گیف یا فایل — با همان کپشن و قالب‌بندی (پررنگ، لینک و…)\n• می‌توانید چند پیام پشت سر هم بفرستید (حداکثر ' + SAMPLE_MAX_ITEMS + ' مورد)\nدر پایان «✅ ذخیره» را بزنید. نمونه قبلی تا وقتی ذخیره نکنید عوض نمی‌شود.',
      ikb_([[btn_('❌ انصراف', 'A:et:' + i)]]));
    return;
  }
  if (p === 'ed') {
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '🗑 نمونه «' + type + '» حذف شود؟', ikb_([[btn_('✅ بله، حذف کن', 'A:eD:' + i)], [btn_('↩️ نه', 'A:et:' + i)]]));
    return;
  }
  if (p === 'eD') {
    if (getSample_(i).row) saveSample_(i, [], tg);
    tgAnswerCb_(cb.id, 'حذف شد');
    showSampleCard_(chatId, i, mid);
  }
}
// هر پیامی که ادمین در حالت adm:sample بفرستد (متن، عکس، آلبوم، فوروارد کانال…)
function handleSampleMsg_(msg, s) {
  var chatId = msg.chat.id, tg = msg.from.id, d = s.data || {};
  if (!isAdminTg_(tg)) { clearSession_(chatId, tg); return; }
  var item = sampleItemFromMsg_(msg);
  if (!item) { tgSend_(chatId, '⚠️ این نوع پیام پشتیبانی نمی‌شود؛ متن، عکس، ویدیو، گیف، فایل یا صدا بفرستید.'); return; }
  d.items = d.items || [];
  if (d.items.length >= SAMPLE_MAX_ITEMS) { tgSend_(chatId, '⚠️ حداکثر ' + SAMPLE_MAX_ITEMS + ' مورد؛ «✅ ذخیره» را بزنید.', ikb_([[btn_('✅ ذخیره', 'A:es')]])); return; }
  d.items.push(item);
  var sameAlbum = item.g && item.g === d.lastG; // برای هر عکسِ یک آلبوم جدا پیام «دریافت شد» نفرست
  d.lastG = item.g || '';
  s.data = d; saveSession_(chatId, tg, s);
  if (!sameAlbum) tgSend_(chatId, '📥 دریافت شد. پیام بعدی را بفرستید یا ذخیره کنید:',
    ikb_([[btn_('✅ ذخیره', 'A:es'), btn_('❌ انصراف', 'A:et:' + num_(d.i))]]));
}

// ---------- 🔐 دسترسی نقش‌ها (فقط سوپرادمین) ----------
// A:q خانه ؛ A:ql بستن/باز کردن ارسال (A:qt:i نقش ، A:qa همه بسته ، A:qo همه باز ، A:qu زمان ← A:qU:0|t ، A:qc تقویم ← A:qd:روز ، A:qm پیام)
// A:qp نقش‌ها ← A:qr:i امکانات ← A:qf:i:j باز/بسته ، A:qz:i تنظیم اولیه ؛ A:qn اطلاع به همکاران ← A:qS:a|l ؛ A:qx بی‌اثر (خانه خالی تقویم)
function saveSubmitLock_(L, byTg, what) {
  if (!L || !L.roles || !L.roles.length) deleteSetting_('submit_lock');
  else {
    L.by = num_(byTg); L.at = nowStr_();
    setSetting_('submit_lock', JSON.stringify({ roles: L.roles, until: num_(L.until), msg: L.msg || '', by: L.by, at: L.at }), '🔒 بستن موقت ارسال گزارش — فقط از پنل ← 🔐 دسترسی نقش‌ها تغییر دهید');
  }
  log_('warn', 'submit-lock', what + ' → ' + lockStatusLine_(L && L.roles && L.roles.length ? L : null) + ' (by ' + byTg + ')', '');
}
function saveRolePerms_(m, byTg, what) {
  setSetting_('role_perms', JSON.stringify(m), '🔐 امکانات بسته هر نقش — فقط از پنل ← 🔐 دسترسی نقش‌ها تغییر دهید');
  log_('warn', 'role-perms', what + ' (by ' + byTg + ')', '');
}
function deniedKeys_(i) { return permKeysFor_(i).filter(function (k) { return roleDenied_(i, k); }); } // امکاناتِ قابل تغییرِ بسته
function deniedText_(i) {
  var d = deniedKeys_(i);
  return d.length ? d.map(function (k) { return PERM_LABELS[PERM_KEYS.indexOf(k)]; }).filter(String).join('، ') : 'همه باز';
}
function accessBackRow_() { return [btn_('↩️ دسترسی نقش‌ها', 'A:q'), btn_('🏠 پنل اصلی', 'A:m')]; }
function showAccessHome_(chatId, mid) {
  var lines = POSITION_ORDER.map(function (i) { return '• ' + POSITIONS[i] + ': ' + (deniedText_(i) === 'همه باز' ? 'همه امکانات باز ✅' : '⛔️ ' + deniedText_(i)); });
  panelOut_(chatId, mid, '🔐 دسترسی نقش‌ها\n\n🔒 ارسال گزارش: ' + lockStatusLine_() + '\n\n⚙️ امکانات بسته هر نقش:\n' + lines.join('\n'),
    ikb_([[btn_('🔒 باز و بسته کردن ارسال گزارش', 'A:ql')], [btn_('⚙️ دسترسی‌های هر نقش', 'A:qp')], [btn_('📣 اطلاع به همکاران', 'A:qn')], [homeRow_()[0]]]));
}
function showLockPanel_(chatId, mid) {
  var L = submitLock_(), rows = [];
  POSITION_ORDER.forEach(function (i) {
    if (roleDenied_(i, 'report')) rows.push([btn_('➖ ' + POSITIONS[i] + ' (ارسال گزارش ندارد)', 'A:qt:' + i)]);
    else rows.push([btn_((L && L.roles.indexOf(i) !== -1 ? '⛔️ ' : '✅ ') + POSITIONS[i], 'A:qt:' + i)]);
  });
  rows.push([btn_('⛔️ بستن برای همه', 'A:qa'), btn_('✅ باز کردن برای همه', 'A:qo')]);
  if (L) rows.push([btn_('⏱ زمان باز شدن', 'A:qu'), btn_('✍️ پیام به همکاران', 'A:qm')]);
  rows.push([btn_('📣 اطلاع به همکاران', 'A:qn')], accessBackRow_());
  panelOut_(chatId, mid, '🔒 باز و بسته کردن ارسال گزارش\n\nوضعیت: ' + lockStatusLine_(L) +
    (L ? '\n✍️ پیام به همکاران: ' + (L.msg ? '«' + L.msg + '»' : '(متن پیش‌فرض)') : '') +
    '\n\nروی هر نقش بزنید تا ارسال گزارش تازه برایش بسته (⛔️) یا باز (✅) شود.' +
    (L && !num_(L.until) ? '\nبرای باز شدن خودکار، «⏱ زمان باز شدن» را بزنید.' : '') +
    '\n\nℹ️ گزارش‌های فرستاده‌شده مثل همیشه بررسی می‌شوند. اصلاح گزارش ردشده و ویرایش گزارش در انتظار بررسی همیشه آزاد است. بعد از هر تغییر، با «📣 اطلاع به همکاران» خبر بدهید.', ikb_(rows));
}
function showRolePerms_(chatId, mid, i) {
  var rows = permKeysFor_(i).map(function (k) { var j = PERM_KEYS.indexOf(k); return [btn_((roleDenied_(i, k) ? '⛔️ ' : '✅ ') + PERM_LABELS[j], 'A:qf:' + i + ':' + j)]; });
  rows.push([btn_('♻️ تنظیم اولیه این نقش', 'A:qz:' + i)], [btn_('↩️ نقش‌ها', 'A:qp'), btn_('🏠 پنل اصلی', 'A:m')]);
  panelOut_(chatId, mid, '⚙️ دسترسی‌های «' + POSITIONS[i] + '»\nروی هر مورد بزنید تا باز (✅) یا بسته (⛔️) شود. مورد بسته از منوی این نقش برداشته می‌شود.' +
    (positionSide_(POSITIONS[i]) === 'v' && !roleDenied_(i, 'report') ? '\n\nℹ️ گزارش‌های این نقش در آمار و کارنامه فقط در «👥 تجمیعی» شمرده می‌شوند (نه برادران یا خواهران).' : '') +
    '\n\nمنوی همکاران با اولین پیام بعدی بات به‌روز می‌شود؛ برای به‌روز شدن همه، «📣 اطلاع به همکاران» را بزنید.', ikb_(rows));
}
function accessNotifyText_() {
  var L = submitLock_(), t = '🔐 اطلاعیه ارسال گزارش\n\n';
  if (L) {
    t += (lockCoversAll_(L) ? '🔒 ارسال گزارش تازه فعلاً بسته است.' : '🔒 ارسال گزارش تازه برای این نقش‌ها فعلاً بسته است:\n' + L.roles.map(function (i) { return '• ' + POSITIONS[i]; }).join('\n')) + '\n' +
      (L.msg ? L.msg + '\n' : '') + (num_(L.until) ? '⏱ باز شدن خودکار: ' + lockUntilText_(L) : '⏱ زمان باز شدن بعداً اعلام می‌شود.') +
      '\nاصلاح گزارش ردشده و ویرایش گزارش در انتظار بررسی آزاد است.';
  } else t += '✅ ارسال گزارش باز است؛ می‌توانید گزارش‌هایتان را بفرستید.';
  return t + '\n\nمنوی پایین ربات شما هم به‌روز شد 👇';
}
function lockRecipients_(onlyLocked) {
  var L = submitLock_();
  return broadcastRecipients_(readTable_('Users'), [], 'all').filter(function (id) {
    return !onlyLocked || !!(L && submitLockedFor_(getUserByTg_(id), L));
  });
}
function handleAccessCb_(cb, s, p, a, b, chatId, tg, mid) {
  if (p === 'qx') { tgAnswerCb_(cb.id); return; }
  if (p === 'q') { tgAnswerCb_(cb.id); showAccessHome_(chatId, mid); return; }
  if (p === 'ql') { tgAnswerCb_(cb.id); showLockPanel_(chatId, mid); return; }
  var L = submitLock_() || { roles: [], until: 0, msg: '' };
  if (p === 'qt') {
    var i = num_(a);
    if (!/^\d$/.test(String(a)) || !POSITIONS[i]) { tgAnswerCb_(cb.id, 'نقش پیدا نشد.', true); return; }
    if (roleDenied_(i, 'report')) { tgAnswerCb_(cb.id, 'این نقش در «⚙️ دسترسی‌های هر نقش» اصلاً ارسال گزارش ندارد.', true); return; }
    var k = L.roles.indexOf(i);
    if (k === -1) L.roles.push(i); else L.roles.splice(k, 1);
    saveSubmitLock_(L, tg, (k === -1 ? 'close ' : 'open ') + POSITIONS[i]);
    tgAnswerCb_(cb.id, (k === -1 ? '⛔️ بسته شد: ' : '✅ باز شد: ') + POSITIONS[i]);
    showLockPanel_(chatId, mid);
    return;
  }
  if (p === 'qa' || p === 'qo') {
    L.roles = p === 'qa' ? reportRoles_() : [];
    if (p === 'qo') { L.until = 0; L.msg = ''; }
    saveSubmitLock_(L, tg, p === 'qa' ? 'close all' : 'open all');
    tgAnswerCb_(cb.id, p === 'qa' ? '⛔️ ارسال گزارش برای همه بسته شد' : '✅ ارسال گزارش برای همه باز شد');
    showLockPanel_(chatId, mid);
    return;
  }
  if (/^(qu|qU|qc|qd|qm)$/.test(p) && !L.roles.length) { tgAnswerCb_(cb.id, 'ارسال گزارش الان بسته نیست؛ اول نقش‌ها را ببندید.', true); showLockPanel_(chatId, mid); return; }
  if (p === 'qu') {
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '⏱ ارسال گزارش کی خودکار باز شود؟\nالان: ' + (num_(L.until) ? lockUntilText_(L) : 'تا اطلاع ثانوی'),
      ikb_([[btn_('♾ تا اطلاع ثانوی', 'A:qU:0')], [btn_('🌙 تا پایان امروز (فردا باز شود)', 'A:qU:t')], [btn_('📅 انتخاب روز باز شدن از تقویم', 'A:qc')], [btn_('↩️ بازگشت', 'A:ql')]]));
    return;
  }
  if (p === 'qU' || p === 'qd') {
    var until = p === 'qd' ? num_(a) : a === 't' ? offsetKey_(1) : 0;
    if (p === 'qd' && (!validDateKey_(until) || until <= todayKey_())) { tgAnswerCb_(cb.id, 'روز باید از فردا به بعد باشد.', true); return; }
    L.until = until;
    saveSubmitLock_(L, tg, 'until ' + (until || 'none'));
    tgAnswerCb_(cb.id, until ? '⏱ باز شدن خودکار: ' + faNum_(keyText_(until)) : '♾ تا اطلاع ثانوی');
    showLockPanel_(chatId, mid);
    return;
  }
  if (p === 'qc') {
    var min = offsetKey_(1), max = offsetKey_(365), cur = a ? dateKey_(a, b, 1) : (num_(L.until) || min);
    var cm = keyToJalali_(Math.max(Math.floor(cur / 100) * 100 + 1, Math.floor(min / 100) * 100 + 1));
    var rows = skyCalendarRows_(cm.jy, cm.jm, min, max, 'A:qd:', 'A:qc:').map(function (r) {
      return r.map(function (x) { return x.callback_data === 'sk:n' ? btn_(x.text, 'A:qx') : x; });
    });
    rows.push([btn_('↩️ بازگشت', 'A:qu')]);
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '📅 ارسال گزارش از چه روزی دوباره باز شود؟\n(از ساعت ۰۰:۰۰ همان روز)', ikb_(rows));
    return;
  }
  if (p === 'qm') {
    s.state = 'adm:lockMsg'; s.data = {}; saveSession_(chatId, tg, s);
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '✍️ پیامی که همکاران هنگام زدن «📝 ارسال گزارش» می‌بینند را بنویسید (حداکثر ۳۰۰ حرف).\nمثلاً: ارسال گزارش برای جمع‌بندی ماهانه بسته است.\n\nبرای حذف پیام فعلی فقط یک خط تیره - بفرستید.' +
      (L.msg ? '\n\nپیام فعلی: «' + L.msg + '»' : ''), ikb_([[btn_('↩️ انصراف', 'A:ql')]]));
    return;
  }
  if (p === 'qp') {
    tgAnswerCb_(cb.id);
    var prow = positionButtons_('A:qr:', function (i) { var d = deniedKeys_(i).length; return POSITIONS[i] + (d ? ' (⛔️ ' + d + ' بسته)' : ' (همه باز)'); });
    prow.push(accessBackRow_());
    panelOut_(chatId, mid, '⚙️ دسترسی‌های هر نقش — کدام نقش؟', ikb_(prow));
    return;
  }
  if (p === 'qr' || p === 'qf' || p === 'qz') {
    var ri = num_(a);
    if (!/^\d$/.test(String(a)) || !POSITIONS[ri]) { tgAnswerCb_(cb.id, 'نقش پیدا نشد.', true); return; }
    if (p === 'qr') { tgAnswerCb_(cb.id); showRolePerms_(chatId, mid, ri); return; }
    var m = JSON.parse(JSON.stringify(rolePermsMap_())), cur0 = m[String(ri)] || [];
    if (p === 'qz') {
      m[String(ri)] = (PERM_DEFAULT_DENY[String(ri)] || []).slice();
      saveRolePerms_(m, tg, 'reset ' + POSITIONS[ri]);
      tgAnswerCb_(cb.id, '♻️ تنظیم اولیه برگشت');
    } else {
      var key = PERM_KEYS[num_(b)];
      if (!key || permKeysFor_(ri).indexOf(key) === -1) { tgAnswerCb_(cb.id, 'این گزینه برای این نقش قابل تغییر نیست.', true); return; }
      var at = cur0.indexOf(key);
      if (at === -1) cur0.push(key); else cur0.splice(at, 1);
      m[String(ri)] = cur0;
      saveRolePerms_(m, tg, (at === -1 ? 'deny ' : 'allow ') + key + ' for ' + POSITIONS[ri]);
      tgAnswerCb_(cb.id, (at === -1 ? '⛔️ بسته شد: ' : '✅ باز شد: ') + PERM_LABELS[num_(b)]);
    }
    showRolePerms_(chatId, mid, ri);
    return;
  }
  if (p === 'qn') {
    var Ln = submitLock_(), nAll = lockRecipients_(false).length, nrows = [[btn_('👥 همه همکاران فعال (' + nAll + ' نفر)', 'A:qS:a')]];
    if (Ln && !lockCoversAll_(Ln)) nrows.push([btn_('🎯 فقط نقش‌های بسته (' + lockRecipients_(true).length + ' نفر)', 'A:qS:l')]);
    nrows.push(accessBackRow_());
    tgAnswerCb_(cb.id);
    panelOut_(chatId, mid, '📣 اطلاع به همکاران — این پیام فرستاده می‌شود و منوی پایین هر نفر هم به‌روز می‌شود:\n—\n📣 پیام از معاونت نسرا:\n\n' + accessNotifyText_() + '\n—\nبرای چه کسانی؟', ikb_(nrows));
    return;
  }
  if (p === 'qS') {
    var ids = lockRecipients_(a === 'l');
    var q = enqueueBroadcast_(tg, accessNotifyText_(), ids, a === 'l' ? 'اطلاعیه ارسال گزارش — نقش‌های بسته' : 'اطلاعیه ارسال گزارش — همه همکاران');
    if (!q.ok) { tgAnswerCb_(cb.id, q.msg, true); return; }
    tgAnswerCb_(cb.id, 'در صف ارسال قرار گرفت');
    panelOut_(chatId, mid, '✅ اطلاعیه برای ' + q.count + ' نفر در صف ارسال قرار گرفت.\nارسال تا ۱–۲ دقیقه دیگر شروع می‌شود و پایانش را همین‌جا خبر می‌دهم.', ikb_([accessBackRow_()[0], homeRow_()[0]]));
    return;
  }
  tgAnswerCb_(cb.id);
}
