// Skyroom.gs — منوی همکاران «🖥 اسکای روم»: 📝 درخواست کلاس آنلاین و 📘 آموزش مدیریت کلاس
// مسیر درخواست: عنوان ← تاریخ شروع (تقویم، دست‌کم ۴ روز بعد) ← تاریخ پایان ← ساعت ← دقیقه ← کدملی مدیران ← پیش‌نمایش ← ارسال
// بعد از ارسال: متن درخواست (عیناً قالب ثابت) در گروه ادمین‌ها + پیام کنترل با «🔗 ارسال لینک کلاس» و «❌ رد درخواست».
// ادمین لینک را می‌فرستد (بعد از دکمه، یا Reply روی پیام درخواست) ← بات لینک را برای همان همکار می‌فرستد و در برگه ClassRequests ثبت می‌کند.
// دکمه‌ها: sk:… (همه زیر ۶۴ بایت). حالت‌ها: sky:title / sky:codes (چت خصوصی) و sky:link / sky:reject (گروه ادمین‌ها).

var SKY_ADMIN_ID = '@Mhsh1371'; // آیدی ثابت انتهای درخواست — تغییر نمی‌کند
var SKY_MIN_DAYS = 4;           // زودترین شروع کلاس: چهار روز بعد از امروز
var SKY_MAX_CODES = 5;          // حداکثر تعداد کدملی مدیران
var SKY_MAX_PENDING = 3;        // حداکثر درخواست‌های بی‌پاسخ هر همکار
var SKY_STEPS = ['title', 'start', 'end', 'hour', 'minute', 'codes', 'preview'];
var SKY_ENDS = { d: ['۱ روز', 0, 0], w: ['۱ هفته', 7, 0], m: ['۱ ماه', 0, 1], q: ['۳ ماه', 0, 3] }; // [برچسب، روز، ماه]
var SKY_WEEK = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
var SKY_MENU_TEXT = '🖥 اسکای روم\nکلاس آنلاین در سامانه نسرا:\n• 📝 درخواست کلاس: عنوان، تاریخ، ساعت و کدملی مدیران را وارد کنید تا ادمین‌ها کلاس را بسازند و لینک برایتان فرستاده شود.\n• 📘 آموزش مدیریت کلاس: ورود به کلاس به‌عنوان مدیر.';
var SKY_GUIDE_DEFAULT = '📘 آموزش مدیریت کلاس\n\n' +
  '🔗 لینکی که در اختیار شما قرار داده می‌شود برای ارائه به شرکت‌کنندگان و فراگیران است.\n\n' +
  '👤 برای مدیریت کلاس:\n' +
  '۱. با کدملی مدیر وارد سامانه https://lms.nasraa.ir/ شوید.\n' +
  '۲. از بخش «دوره من» ← «جلسات آنلاین»، نام کلاس را پیدا کنید.\n' +
  '۳. روی نام کلاس بزنید تا به‌عنوان مدیر وارد کلاس شوید.\n\n' +
  '💡 نکته: برای مدیریت کلاس بهتر است از لپ‌تاپ یا رایانه استفاده کنید. اگر با تلفن همراه وارد می‌شوید، گوشی را افقی نگه دارید تا بتوانید دسترسی‌ها را برای دیگر اعضا فعال یا غیرفعال کنید.';

// متن آموزش: اگر در Settings کلید skyroom_guide پر باشد همان (قابل تغییر بدون کد)، وگرنه متن پیش‌فرض
function skyGuideText_() { return String(getSetting_('skyroom_guide') || SKY_GUIDE_DEFAULT); }
function skyMenuKb_() { return ikb_([[btn_('📝 درخواست کلاس', 'sk:r')], [btn_('📘 آموزش مدیریت کلاس', 'sk:g')]]); }
function menuSkyroom_(msg) {
  if (!denyEmployee_(msg.chat.id, msg.from.id)) return;
  tgSend_(msg.chat.id, SKY_MENU_TEXT, skyMenuKb_());
}

// ---------- تاریخ ----------
function skyKey_(d) { return dateKey_(d.jy, d.jm, d.jd); }
function skyAddDays_(k, n) { var d = keyToJalali_(k); return skyKey_(d2j_(j2d_(d.jy, d.jm, d.jd) + n)); }
function skyAddMonths_(k, n) {
  var d = keyToJalali_(k), m = d.jm - 1 + n, y = d.jy + Math.floor(m / 12);
  m = m - Math.floor(m / 12) * 12 + 1;
  return dateKey_(y, m, Math.min(d.jd, daysInJalaliMonth_(y, m)));
}
function skyEndOf_(start, code) { var e = SKY_ENDS[code]; return e ? skyAddMonths_(skyAddDays_(start, e[1]), e[2]) : 0; }
function skyMinStart_() { return offsetKey_(SKY_MIN_DAYS); }
function skyDateFa_(k) { return faNum_(keyText_(k)); } // ۱۴۰۵/۰۸/۲۹ (مثل قالب)
// ماهی که تقویم نشان می‌دهد: ماهِ رفته‌شده با دکمه‌ها ← ماهِ تاریخ انتخاب‌شده ← ماهِ زودترین تاریخ (هیچ‌وقت قبل از ماه زودترین تاریخ)
function skyCalMonth_(cal, picked, min) {
  var m = Math.floor(min / 100), c = cal || picked || min;
  return Math.floor(c / 100) >= m ? c : min;
}
function skyWeekCol_(jy, jm, jd) { return (j2d_(jy, jm, jd) + 2) % 7; } // شنبه = ۰ … جمعه = ۶

// تقویم یک ماه (شنبه تا جمعه): روزهای قبل از min یا بعد از max «·» هستند. pick: پیشوند انتخاب روز ، nav: پیشوند رفتن به ماه
function skyCalendarRows_(jy, jm, min, max, pick, nav) {
  var rows = [], first = dateKey_(jy, jm, 1), last = dateKey_(jy, jm, daysInJalaliMonth_(jy, jm));
  var prev = jm === 1 ? [jy - 1, 12] : [jy, jm - 1], next = jm === 12 ? [jy + 1, 1] : [jy, jm + 1];
  rows.push([first > min ? btn_('« ماه قبل', nav + prev[0] + ':' + prev[1]) : btn_('·', 'sk:n'),
    btn_(JALALI_MONTHS[jm - 1] + ' ' + faNum_(jy), 'sk:n'),
    last < max ? btn_('ماه بعد »', nav + next[0] + ':' + next[1]) : btn_('·', 'sk:n')]);
  rows.push(SKY_WEEK.map(function (w) { return btn_(w, 'sk:n'); }));
  var row = [], i;
  for (i = 0; i < skyWeekCol_(jy, jm, 1); i++) row.push(btn_('·', 'sk:n'));
  for (i = 1; i <= daysInJalaliMonth_(jy, jm); i++) {
    var k = dateKey_(jy, jm, i);
    row.push(k < min || k > max ? btn_('·', 'sk:n') : btn_(faNum_(i), pick + k));
    if (row.length === 7) { rows.push(row); row = []; }
  }
  if (row.length) { while (row.length < 7) row.push(btn_('·', 'sk:n')); rows.push(row); }
  return rows.filter(function (r, i) { return i < 2 || r.some(function (b) { return b.callback_data !== 'sk:n'; }); }); // هفته‌ای که هیچ روز قابل انتخابی ندارد نمی‌آید
}

// ---------- کدملی ----------
function nationalCodeValid_(c) {
  if (!/^\d{10}$/.test(c) || /^(\d)\1{9}$/.test(c)) return false;
  var s = 0;
  for (var i = 0; i < 9; i++) s += Number(c.charAt(i)) * (10 - i);
  var r = s % 11, chk = Number(c.charAt(9));
  return r < 2 ? chk === r : chk === 11 - r;
}
// متن تایپ‌شده ← { ok: [کدهای درست], bad: [نادرست] } ؛ ارقام فارسی و جداکننده‌های فاصله، ویرگول، خط تیره و خط جدید قبول
function parseNationalCodes_(raw) {
  var parts = toEnDigits_(String(raw || '')).split(/[\s,،;؛\-_.\/]+/).filter(String), out = { ok: [], bad: [] };
  parts.forEach(function (p) {
    if (/^\d{8,9}$/.test(p)) p = ('00' + p).slice(-10); // صفرهای اول که در بعضی صفحه‌کلیدها حذف می‌شوند
    (nationalCodeValid_(p) ? out.ok : out.bad).push(p);
  });
  return out;
}
// کدهای درخواست‌های قبلی همین همکار (برای انتخاب سریع) — جدیدترین اول
function skyPrevCodes_(tg) {
  var seen = {}, out = [];
  readTable_('ClassRequests').filter(function (r) { return num_(r.telegram_id) === num_(tg); }).reverse().forEach(function (r) {
    String(r.manager_codes || '').split(/[,\s]+/).forEach(function (c) { if (nationalCodeValid_(c) && !seen[c]) { seen[c] = 1; out.push(c); } });
  });
  return out.slice(0, 8);
}

// ---------- متن درخواست (قالب ثابت) ----------
function skyDateRange_(k) { return k.start === k.end ? skyDateFa_(k.start) : skyDateFa_(k.start) + ' لغایت ' + skyDateFa_(k.end); }
function skyRequestText_(k) {
  return 'درخواست کلاس آنلاين\n' +
    '👨🏻‍💻عنوان کلاس: ' + k.title + '\n' +
    '📅تاریخ برگزاری: ' + skyDateRange_(k) + '\n' +
    '⌚️ساعت برگزاری: ' + k.time + '\n' +
    '👤کدملی مدیران:\n' + k.codes.join('\n') + '\n\n' + SKY_ADMIN_ID;
}

// ---------- قدم‌های فرم ----------
function skyPrevStep_(step) { var i = SKY_STEPS.indexOf(step); return i > 0 ? SKY_STEPS[i - 1] : ''; }
function skyNavRow_() { return [btn_('↩️ بازگشت', 'sk:b'), btn_('❌ انصراف', 'sk:x')]; }
function skySummary_(k) {
  var L = [];
  if (k.title) L.push('👨🏻‍💻 عنوان: ' + k.title);
  if (k.start) L.push('📅 شروع: ' + skyDateFa_(k.start) + (k.end ? ' — پایان: ' + skyDateFa_(k.end) : ''));
  if (k.time) L.push('⌚️ ساعت: ' + k.time);
  return L.length ? L.join('\n') + '\n\n' : '';
}
function showSkyStep_(chatId, tg, s, step, editId) {
  var k = s.data.k, text = '', rows = [], min, d, i;
  s.state = 'sky:' + step;
  if (step === 'title') {
    text = '📝 درخواست کلاس آنلاین — ۱ از ۵\n👨🏻‍💻 عنوان کلاس را انتخاب کنید یا عنوان دلخواه را بنویسید و بفرستید:';
    rows = SUBJECT_SUGGESTIONS.map(function (t, idx) { return [btn_(t, 'sk:t:' + idx)]; });
    rows.push([btn_('❌ انصراف', 'sk:x')]);
  } else if (step === 'start') {
    min = skyMinStart_(); d = keyToJalali_(skyCalMonth_(k.cal, k.start, min));
    text = skySummary_(k) + '۲ از ۵ — 📅 تاریخ شروع کلاس را از تقویم انتخاب کنید.\n(زودترین تاریخ: ' + skyDateFa_(min) + ' — دست‌کم ' + faNum_(SKY_MIN_DAYS) + ' روز بعد از امروز)';
    rows = skyCalendarRows_(d.jy, d.jm, min, skyAddMonths_(min, 12), 'sk:s:', 'sk:c:s:').concat([skyNavRow_()]);
  } else if (step === 'end') {
    text = skySummary_(k) + '۳ از ۵ — 📅 پایان کلاس را انتخاب کنید:';
    rows = [['d', 'w'], ['m', 'q']].map(function (pair) {
      return pair.map(function (c) { var e = skyEndOf_(k.start, c); return btn_(SKY_ENDS[c][0] + (c === 'd' ? ' (همان روز)' : ' ← ' + skyDateFa_(e)), 'sk:e:' + c); });
    });
    rows.push([btn_('📅 انتخاب تاریخ', 'sk:E')], skyNavRow_());
  } else if (step === 'endCal') {
    d = keyToJalali_(skyCalMonth_(k.cal, k.end, k.start));
    text = skySummary_(k) + '۳ از ۵ — 📅 تاریخ پایان کلاس را از تقویم انتخاب کنید (از ' + skyDateFa_(k.start) + ' به بعد):';
    rows = skyCalendarRows_(d.jy, d.jm, k.start, skyAddMonths_(k.start, 12), 'sk:f:', 'sk:c:e:').concat([skyNavRow_()]);
  } else if (step === 'hour') {
    text = skySummary_(k) + '۴ از ۵ — ⌚️ ساعت شروع کلاس را انتخاب کنید:';
    var rh = [];
    for (i = 0; i < 24; i++) { rh.push(btn_(pad2_(i), 'sk:h:' + pad2_(i))); if (rh.length === 6) { rows.push(rh); rh = []; } }
    rows.push(skyNavRow_());
  } else if (step === 'minute') {
    text = skySummary_(k) + '⌚️ دقیقه را انتخاب کنید (ساعت ' + k.hour + '):';
    rows = [CFG.MINUTES.map(function (m) { return btn_(k.hour + ':' + m, 'sk:m:' + m); }), skyNavRow_()];
  } else if (step === 'codes') {
    var known = (k.known || []).slice(), sel = k.codes || [];
    sel.forEach(function (c) { if (known.indexOf(c) === -1) known.push(c); });
    text = skySummary_(k) + '۵ از ۵ — 👤 کدملی مدیر(ان) کلاس\n' +
      (known.length ? '• روی کدهای قبلی بزنید تا انتخاب شوند، یا ' : '• ') + 'کدملی ۱۰ رقمی را بنویسید و بفرستید (چند کد را با فاصله یا در چند خط).\n' +
      '• حداکثر ' + faNum_(SKY_MAX_CODES) + ' کد.\n\nانتخاب‌شده: ' + (sel.length ? sel.join('، ') : '—');
    rows = known.map(function (c) { return [btn_((sel.indexOf(c) !== -1 ? '✅ ' : '▫️ ') + c, 'sk:k:' + c)]; });
    if (sel.length) rows.push([btn_('➡️ ادامه (' + faNum_(sel.length) + ' کد)', 'sk:K')]);
    rows.push(skyNavRow_());
  } else if (step === 'preview') {
    text = '👀 پیش‌نمایش درخواست (همین متن برای ادمین‌ها فرستاده می‌شود):\n━━━━━━━━\n' + skyRequestText_(k) + '\n━━━━━━━━\nارسال شود؟';
    rows = [[btn_('✅ ارسال درخواست', 'sk:S')], skyNavRow_()];
  }
  var kb = ikb_(rows), res = null;
  if (editId) res = tgEdit_(chatId, editId, text, kb);
  if (!res) tgSend_(chatId, text, kb);
  saveSession_(chatId, tg, s);
}
function startSkyRequest_(chatId, tg, s, editId) {
  var pending = readTable_('ClassRequests').filter(function (r) { return num_(r.telegram_id) === num_(tg) && r.status === 'pending'; }).length;
  if (pending >= SKY_MAX_PENDING) { tgSend_(chatId, '⏳ شما ' + faNum_(pending) + ' درخواست کلاس بی‌پاسخ دارید. لطفاً تا رسیدن لینک یا پاسخ ادمین‌ها صبر کنید.'); return; }
  s.data = { k: { codes: [], known: skyPrevCodes_(tg) } };
  showSkyStep_(chatId, tg, s, 'title', editId);
}

// ---------- دکمه‌های sk: ----------
function handleSkyCb_(cb, s, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id, mid = cb.message.message_id, p = data.split(':'), op = p[1];
  if (op === 'n') { tgAnswerCb_(cb.id); return; }
  if (cb.message.chat.type === 'private') { tgAnswerCb_(cb.id, 'این فرم قدیمی است؛ از منوی درخواست کلاس استفاده کنید.', true); bellMenu_(chatId); return; }
  if (op === 'L' || op === 'R') { handleSkyAdminCb_(cb, s, op, num_(p[2])); return; }
  if (cb.message.chat.type !== 'private') { tgAnswerCb_(cb.id); return; }
  if (op === 'g') { // آموزش: از منو ← همان پیام ؛ از پیام لینک ← پیام تازه
    tgAnswerCb_(cb.id);
    if (p[2] === 'new') tgSend_(chatId, skyGuideText_());
    else if (!tgEdit_(chatId, mid, skyGuideText_(), ikb_([[btn_('↩️ اسکای روم', 'sk:M')]]))) tgSend_(chatId, skyGuideText_());
    return;
  }
  var u = getUserByTg_(tg);
  if (!isActiveEmployee_(u)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  if (op === 'M') { tgAnswerCb_(cb.id); tgEdit_(chatId, mid, SKY_MENU_TEXT, skyMenuKb_()); return; }
  if (op === 'r') {
    if (String(s.state || '').indexOf('form:') === 0) { tgAnswerCb_(cb.id, 'یک گزارش نیمه‌تمام دارید؛ اول آن را ارسال کنید یا با /cancel لغو کنید.', true); return; }
    tgAnswerCb_(cb.id); startSkyRequest_(chatId, tg, s, mid); return;
  }
  var k = s.data && s.data.k, step = String(s.state || '').replace('sky:', '');
  if (!k || String(s.state || '').indexOf('sky:') !== 0) { tgAnswerCb_(cb.id, 'این فرم دیگر فعال نیست؛ از «' + MENU.SKYROOM + '» دوباره شروع کنید.', true); return; }
  if (op === 'x') {
    clearSession_(chatId, tg); tgAnswerCb_(cb.id, 'لغو شد');
    tgEdit_(chatId, mid, '❌ درخواست کلاس لغو شد.', null);
    return;
  }
  if (op === 'b') {
    var back = step === 'endCal' ? 'end' : skyPrevStep_(step);
    tgAnswerCb_(cb.id);
    if (back) showSkyStep_(chatId, tg, s, back, mid);
    return;
  }
  var go = '', key = num_(p[2]);
  if (op === 't' && step === 'title' && SUBJECT_SUGGESTIONS[key]) { k.title = SUBJECT_SUGGESTIONS[key]; go = 'start'; }
  else if (op === 'c') { // رفتن به ماه دیگر تقویم
    var cy = num_(p[3]), cm = num_(p[4]);
    if (cm >= 1 && cm <= 12 && cy > 1300 && step === (p[2] === 'e' ? 'endCal' : 'start')) { k.cal = dateKey_(cy, cm, 1); go = p[2] === 'e' ? 'endCal' : 'start'; }
  } else if (op === 's' && step === 'start') {
    if (!validDateKey_(key) || key < skyMinStart_()) { tgAnswerCb_(cb.id, 'زودترین تاریخ شروع ' + skyDateFa_(skyMinStart_()) + ' است.', true); return; }
    k.start = key; k.end = 0; k.cal = 0; go = 'end';
  } else if (op === 'e' && step === 'end' && SKY_ENDS[p[2]] && k.start) { k.end = skyEndOf_(k.start, p[2]); go = 'hour'; }
  else if (op === 'E' && step === 'end') { k.cal = 0; go = 'endCal'; }
  else if (op === 'f' && step === 'endCal') {
    if (!validDateKey_(key) || key < k.start) { tgAnswerCb_(cb.id, 'پایان کلاس نمی‌تواند قبل از شروع باشد.', true); return; }
    k.end = key; k.cal = 0; go = 'hour';
  } else if (op === 'h' && step === 'hour' && /^\d\d$/.test(p[2]) && num_(p[2]) < 24) { k.hour = p[2]; go = 'minute'; }
  else if (op === 'm' && step === 'minute' && CFG.MINUTES.indexOf(p[2]) !== -1 && k.hour) { k.time = k.hour + ':' + p[2]; go = 'codes'; }
  else if (op === 'k' && step === 'codes' && nationalCodeValid_(p[2])) {
    var at = k.codes.indexOf(p[2]);
    if (at !== -1) k.codes.splice(at, 1);
    else if (k.codes.length >= SKY_MAX_CODES) { tgAnswerCb_(cb.id, 'حداکثر ' + SKY_MAX_CODES + ' کدملی.', true); return; }
    else k.codes.push(p[2]);
    go = 'codes';
  } else if (op === 'K' && step === 'codes' && k.codes.length) go = 'preview';
  else if (op === 'S' && step === 'preview') { submitSkyRequest_(cb, s, u); return; }
  if (!go) { tgAnswerCb_(cb.id, 'این دکمه مربوط به قدم دیگری است.', false); return; }
  tgAnswerCb_(cb.id);
  showSkyStep_(chatId, tg, s, go, mid);
}

// متن تایپ‌شده در فرم: عنوان دلخواه یا کدملی
function handleSkyText_(msg, s) {
  var chatId = msg.chat.id, tg = msg.from.id, k = s.data && s.data.k, step = String(s.state || '').replace('sky:', '');
  var raw = String(msg.text || '').replace(/\s+/g, ' ').trim();
  if (!isActiveEmployee_(getUserByTg_(tg)) || !k) { clearSession_(chatId, tg); fallbackPrivate_(msg); return; }
  if (step === 'title') {
    if (raw.length < 3 || raw.length > 100) { tgSend_(chatId, '⚠️ عنوان کلاس باید بین ۳ تا ۱۰۰ حرف باشد. دوباره بنویسید:'); return; }
    k.title = raw;
    showSkyStep_(chatId, tg, s, 'start', 0);
  } else if (step === 'codes') {
    var r = parseNationalCodes_(msg.text), added = 0;
    r.ok.forEach(function (c) { if (k.codes.indexOf(c) === -1 && k.codes.length < SKY_MAX_CODES) { k.codes.push(c); added++; } });
    if (r.bad.length) tgSend_(chatId, '⚠️ این کدملی درست نیست: ' + r.bad.join('، ') + '\nکدملی باید ۱۰ رقم باشد (رقم آخر کد کنترلی است)؛ دوباره بررسی کنید.');
    else if (!added) tgSend_(chatId, r.ok.length ? 'این کد قبلاً انتخاب شده یا به سقف ' + faNum_(SKY_MAX_CODES) + ' کد رسیده‌اید.' : '⚠️ کدملی ۱۰ رقمی را بفرستید.');
    showSkyStep_(chatId, tg, s, 'codes', 0);
  } else {
    tgSend_(chatId, 'لطفاً در این قدم از دکمه‌ها استفاده کنید 🙏');
  }
}

function submitSkyRequest_(cb, s, u) {
  var chatId = cb.message.chat.id, tg = cb.from.id, mid = cb.message.message_id, k = s.data.k;
  if (!k.title || !k.start || !k.end || !k.time || !k.codes.length) { tgAnswerCb_(cb.id, 'فرم کامل نیست.', true); return; }
  if (k.start < skyMinStart_()) { tgAnswerCb_(cb.id, 'تاریخ شروع دیگر مجاز نیست (زودترین: ' + skyDateFa_(skyMinStart_()) + '). دوباره انتخاب کنید.', true); showSkyStep_(chatId, tg, s, 'start', mid); return; }
  var groupId = getSettingNum_('review_group_id');
  if (!groupId) { tgAnswerCb_(cb.id, 'گروه ادمین‌ها هنوز تنظیم نشده است؛ به ادمین خبر دهید.', true); return; }
  skySheetReady_();
  var rid = nextId_('class_request_counter'), text = skyRequestText_(k), city = getCityById_(u.city_id);
  var thread = groupThread_('sky'), main = tgSend_(groupId, text, null, thread); // 🗂 تاپیک درخواست‌های کلاس آنلاین
  if (!main) { tgAnswerCb_(cb.id, 'ارسال به گروه ادمین‌ها ناموفق بود؛ چند دقیقه بعد دوباره «ارسال درخواست» را بزنید.', true); return; }
  var row = { request_id: rid, telegram_id: String(tg), employee_name: u.full_name, city_id: u.city_id, title: k.title,
    start_jalali: keyText_(k.start), end_jalali: keyText_(k.end), class_time: k.time, manager_codes: k.codes.join(','),
    status: 'pending', group_chat_id: String(groupId), group_msg_id: String(main.message_id), ctrl_msg_id: '', link: '',
    handled_by: '', handled_at: '', note: '', created_at: nowStr_() };
  var ctrl = tgCall_('sendMessage', { chat_id: groupId, message_thread_id: thread, text: skyCtrlText_(row, city, cb.from), reply_markup: skyCtrlKb_(rid, false),
    reply_parameters: { message_id: main.message_id, allow_sending_without_reply: true } });
  row.ctrl_msg_id = ctrl ? String(ctrl.message_id) : '';
  appendRow_('ClassRequests', row);
  clearSession_(chatId, tg);
  tgAnswerCb_(cb.id, 'ارسال شد ✅');
  tgEdit_(chatId, mid, '✅ درخواست کلاس شما (شماره ' + rid + ') برای ادمین‌ها ارسال شد.\n━━━━━━━━\n' + text + '\n━━━━━━━━\n' +
    '🔗 بعد از ساخت کلاس، لینک همین‌جا برایتان فرستاده می‌شود.', ikb_([[btn_('📘 آموزش مدیریت کلاس', 'sk:g:new')]]));
}
function skySheetReady_() { // اگر installPhase4 هنوز اجرا نشده، فقط همین برگه را بساز
  if (sheet_('ClassRequests')) return;
  var sh = ss_().insertSheet('ClassRequests'), h = SHEETS.ClassRequests;
  sh.getRange(1, 1, 1, h.length).setValues([h]);
  sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@');
  sh.setFrozenRows(1);
  try { sh.setRightToLeft(true); } catch (e) { }
}

// ---------- گروه ادمین‌ها ----------
function skyCtrlText_(r, city, from) {
  var uname = from && from.username ? '\n🆔 تلگرام: @' + from.username : '';
  return '🖥 درخواست کلاس اسکای روم — شماره ' + r.request_id + '\n👤 درخواست‌کننده: ' + r.employee_name +
    '\n📍 ناحیه: ' + (city ? city.name : '') + uname +
    '\n\nبعد از ساخت کلاس، «🔗 ارسال لینک کلاس» را بزنید و لینک را بفرستید (یا روی پیام درخواست Reply کنید و لینک را بفرستید). بات لینک را برای همین همکار می‌فرستد.';
}
function skyCtrlKb_(rid, sent) {
  return ikb_([[btn_(sent ? '🔗 اصلاح / ارسال دوباره لینک' : '🔗 ارسال لینک کلاس', 'sk:L:' + rid), btn_('❌ رد درخواست', 'sk:R:' + rid)]]);
}
function getClassRequest_(rid) { return findOne_('ClassRequests', function (r) { return num_(r.request_id) === num_(rid); }); }
function handleSkyAdminCb_(cb, s, op, rid) {
  var chatId = cb.message.chat.id, tg = cb.from.id;
  if (!isAdminTg_(tg)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  var r = rid && sheet_('ClassRequests') ? getClassRequest_(rid) : null;
  if (!r) { tgAnswerCb_(cb.id, 'این درخواست پیدا نشد.', true); return; }
  s.state = op === 'L' ? 'sky:link' : 'sky:reject';
  s.data = { rid: rid };
  saveSession_(chatId, tg, s);
  tgAnswerCb_(cb.id);
  tgSend_(chatId, op === 'L'
    ? '🔗 لینک کلاس درخواست ' + rid + ' («' + r.title + '» — ' + r.employee_name + ') را در پیام بعدی بفرستید.\nبرای لغو: «لغو»'
    : '❌ دلیل رد درخواست ' + rid + ' («' + r.title + '» — ' + r.employee_name + ') را در پیام بعدی بنویسید؛ برای همکار فرستاده می‌شود.\nبرای لغو: «لغو»');
}
// پیام متنی در گروه: true یعنی مال اسکای روم بود
function handleSkyGroupText_(msg, s) {
  var tg = msg.from.id, chatId = msg.chat.id, text = cleanText_(msg.text), mode = '', rid = 0;
  if (s.state === 'sky:link' || s.state === 'sky:reject') { mode = s.state === 'sky:link' ? 'link' : 'reject'; rid = num_(s.data && s.data.rid); }
  else if (msg.reply_to_message && sheet_('ClassRequests')) { // Reply روی پیام درخواست یا پیام کنترل، با لینک
    var mid = String(msg.reply_to_message.message_id);
    var hit = readTable_('ClassRequests').filter(function (r) { return String(r.group_chat_id) === String(chatId) && (String(r.group_msg_id) === mid || String(r.ctrl_msg_id) === mid); })[0];
    if (!hit || !skyFindLink_(text)) return false;
    mode = 'link'; rid = num_(hit.request_id);
  } else return false;
  if (!isAdminTg_(tg)) return true;
  if (/^(لغو|\/cancel)(@\w+)?$/.test(text)) { clearSession_(chatId, tg); tgSend_(chatId, 'لغو شد.'); return true; }
  var r = getClassRequest_(rid);
  if (!r) { clearSession_(chatId, tg); tgSend_(chatId, 'این درخواست پیدا نشد.'); return true; }
  if (mode === 'link') {
    var link = skyFindLink_(text);
    if (!link) { tgSend_(chatId, '⚠️ لینک معتبر نیست؛ لینک کامل کلاس (https://…) را بفرستید یا «لغو» بنویسید.'); return true; }
    clearSession_(chatId, tg);
    skySendLink_(r, link, msg.from, chatId);
  } else {
    if (text.length < 2) { tgSend_(chatId, 'دلیل را بنویسید یا «لغو».'); return true; }
    clearSession_(chatId, tg);
    skyReject_(r, text.slice(0, 500), msg.from, chatId);
  }
  return true;
}
function skyFindLink_(text) {
  var m = toEnDigits_(String(text || '')).match(/https?:\/\/[^\s<>"']+/i);
  if (m) return m[0].length <= 300 ? m[0] : '';
  var p = parseLinkInput_(text);
  return p.error || !p.link ? '' : (/^https?:\/\//i.test(p.link) ? p.link : 'https://' + p.link);
}
function skySendLink_(r, link, from, groupId) {
  if (/^https?:\/\/online\.bellmeet\.com\/w\/1797164634777821\/esfehan[123](?:[/?#]|$)/i.test(link) || r.status === 'reserved' || r.status === 'cancelled') { tgSend_(groupId, '⚠️ لینک‌های بل‌میت فقط با رزرو خودکار اختصاص می‌یابند.'); return false; }
  var again = r.status === 'sent', who = fullNameOf_(from);
  var text = (again ? '🔄 لینک اصلاح‌شده کلاس شما\n' : '✅ کلاس آنلاین شما ساخته شد\n') +
    '👨🏻‍💻عنوان کلاس: ' + r.title + '\n📅تاریخ برگزاری: ' + skyDateRange_({ start: num_(String(r.start_jalali).replace(/\//g, '')), end: num_(String(r.end_jalali).replace(/\//g, '')) }) +
    '\n⌚️ساعت برگزاری: ' + r.class_time + '\n\n🔗 لینک کلاس (برای شرکت‌کنندگان و فراگیران):\n' + link +
    '\n\n👤 برای ورود به‌عنوان مدیر، «📘 آموزش مدیریت کلاس» را بزنید.';
  var sent = tgSend_(num_(r.telegram_id), text, ikb_([[btn_('📘 آموزش مدیریت کلاس', 'sk:g:new')]]));
  if (!sent) { tgSend_(groupId, '⚠️ لینک درخواست ' + r.request_id + ' به ' + r.employee_name + ' نرسید (شاید بات را بسته است). لینک را مستقیم برایش بفرستید.', null, groupThread_('sky')); return false; }
  updateRow_('ClassRequests', r._row, { status: 'sent', link: link, handled_by: who, handled_at: nowStr_() });
  if (num_(r.ctrl_msg_id)) {
    tgEdit_(groupId, num_(r.ctrl_msg_id), '🖥 درخواست کلاس اسکای روم — شماره ' + r.request_id + '\n👤 ' + r.employee_name + ' — «' + r.title + '»\n\n✅ لینک ارسال شد — ' + who + ' — ' + todayJalaliStr_() + '\n🔗 ' + link, skyCtrlKb_(r.request_id, true));
  }
  tgSend_(groupId, '✅ لینک کلاس درخواست ' + r.request_id + ' برای ' + r.employee_name + ' فرستاده شد.', null, groupThread_('sky'));
  return true;
}
function skyReject_(r, reason, from, groupId) {
  if (r.status === 'reserved' || r.status === 'cancelled') return;
  var who = fullNameOf_(from);
  tgSend_(num_(r.telegram_id), '❌ درخواست کلاس شما (شماره ' + r.request_id + ' — «' + r.title + '») انجام نشد.\n📝 توضیح ادمین: ' + reason +
    '\n\nدر صورت نیاز از «' + MENU.SKYROOM + '» درخواست تازه بفرستید.');
  updateRow_('ClassRequests', r._row, { status: 'rejected', note: reason, handled_by: who, handled_at: nowStr_() });
  if (num_(r.ctrl_msg_id)) {
    tgEdit_(groupId, num_(r.ctrl_msg_id), '🖥 درخواست کلاس اسکای روم — شماره ' + r.request_id + '\n👤 ' + r.employee_name + ' — «' + r.title + '»\n\n❌ رد شد — ' + who + ' — ' + todayJalaliStr_() + '\n📝 ' + reason, skyCtrlKb_(r.request_id, false));
  }
  tgSend_(groupId, '❌ درخواست ' + r.request_id + ' رد شد و دلیل برای ' + r.employee_name + ' فرستاده شد.', null, groupThread_('sky'));
}
