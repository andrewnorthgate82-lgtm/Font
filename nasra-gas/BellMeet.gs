// رزرو سه اتاق بل‌میت. تمام تغییرهای رزرو از doPost و زیر ScriptLock انجام می‌شود.
var BELL_LINKS = ['https://online.bellmeet.com/w/1797164634777821/esfehan1?lang=fa', 'https://online.bellmeet.com/w/1797164634777821/esfehan2?lang=fa', 'https://online.bellmeet.com/w/1797164634777821/esfehan3?lang=fa'];
var BELL_STEPS = ['date', 'hour', 'minute', 'duration', 'teacher', 'preview'];
function bellMenu_(chat) {
  tgSend_(chat, '🖥 درخواست کلاس\nبرای هر جلسه یک درخواست ثبت کنید. لینک اتاق آزاد پس از ثبت ارسال می‌شود.', ikb_([[btn_('📝 درخواست جدید', 'bm:r')], [btn_('📋 کلاس‌های من و لغو', 'bm:list')]]));
}
function bellAbs_(date, time) {
  var d = keyToJalali_(date), a = String(time).match(/^(\d\d):(\d\d)$/);
  if (!validDateKey_(date) || !a || +a[1] > 23 || +a[2] > 59) return 0;
  return j2d_(d.jy, d.jm, d.jd) * 1440 + (+a[1]) * 60 + (+a[2]);
}
function bellNow_() { return bellAbs_(todayKey_(), Utilities.formatDate(new Date(), 'Asia/Tehran', 'HH:mm')); }
function bellDate_(s) { return num_(String(s || '').replace(/\//g, '')); }
function bellFree_(date, time, duration, rows) {
  var start = bellAbs_(date, time), end = start + duration;
  if (!start || [60, 120, 240].indexOf(duration) < 0) return -1;
  var busy = [false, false, false];
  rows.forEach(function (r) {
    if (r.status !== 'reserved') return;
    var room = BELL_LINKS.indexOf(String(r.link)), st = bellAbs_(bellDate_(r.start_jalali), r.class_time), len = num_(r.duration_minutes);
    // رکورد معیوب را نادیده نمی‌گیریم؛ تا اصلاح، هیچ اتاقی تخصیص نده.
    if (room < 0 || !st || [60, 120, 240].indexOf(len) < 0) { busy = [true, true, true]; return; }
    if (start < st + len && st < end) busy[room] = true;
  });
  return busy.indexOf(false);
}
function bellTimeEnd_(time, mins) {
  var a = time.split(':'), v = (+a[0]) * 60 + (+a[1]) + mins;
  return pad2_(Math.floor(v / 60) % 24) + ':' + pad2_(v % 60) + (v >= 1440 ? ' (روز بعد)' : '');
}
function bellDetails_(r) {
  return (r.title ? '📚 ' + r.title + '\n' : '') + '👨‍🏫 استاد: ' + r.teacher_name + '\n📅 تاریخ: ' + skyDateFa_(bellDate_(r.start_jalali)) + '\n🕒 ساعت: ' + r.class_time + ' تا ' + bellTimeEnd_(String(r.class_time), num_(r.duration_minutes)) + '\n🔗 ' + r.link;
}
function bellShow_(chat, tg, s, step, mid) {
  var k = s.data.bell, rows = [], text = '', d, min, i;
  s.state = 'bell:' + step;
  var nav = [btn_('↩️ بازگشت', 'bm:b'), btn_('❌ انصراف', 'bm:x')];
  if (step === 'date') {
    text = 'تاریخ برگزاری را انتخاب کنید:';
    rows = [[btn_('امروز', 'bm:today'), btn_('فردا', 'bm:tomorrow')], [btn_('📅 انتخاب از تقویم', 'bm:calendar')], [btn_('❌ انصراف', 'bm:x')]];
  }
  if (step === 'calendar') {
    min = todayKey_(); d = keyToJalali_(skyCalMonth_(k.cal, k.date, min));
    text = 'تاریخ برگزاری را از تقویم انتخاب کنید:';
    rows = skyCalendarRows_(d.jy, d.jm, min, skyAddMonths_(min, 12), 'bm:d:', 'bm:c:').concat([nav]);
  }
  if (step === 'hour') { text = 'ساعت شروع را انتخاب کنید:'; var h = []; for (i = 0; i < 24; i++) { h.push(btn_(pad2_(i), 'bm:h:' + pad2_(i))); if (h.length === 6) { rows.push(h); h = []; } } rows.push(nav); }
  if (step === 'minute') { text = 'دقیقه شروع را انتخاب کنید:'; rows = [CFG.MINUTES.map(function (m) { return btn_(k.hour + ':' + m, 'bm:m:' + m); }), nav]; }
  if (step === 'duration') { text = 'مدت کلاس را انتخاب کنید:'; rows = [[btn_('۱ ساعت', 'bm:u:60'), btn_('۲ ساعت', 'bm:u:120'), btn_('نیم‌روز (۴ ساعت)', 'bm:u:240')], nav]; }
  if (step === 'teacher') { text = 'نام و نام خانوادگی استاد را بنویسید:'; rows = [nav]; }
  if (step === 'preview') { text = 'پیش‌نمایش درخواست\nاستاد: ' + k.teacher + '\nتاریخ: ' + skyDateFa_(k.date) + '\nساعت: ' + k.time + ' تا ' + bellTimeEnd_(k.time, k.duration) + '\n\nاتاق آزاد هنگام تأیید بررسی می‌شود.'; rows = [[btn_('✅ ثبت و دریافت لینک', 'bm:send')], nav]; }
  var kb = ikb_(rows); if (!mid || !tgEdit_(chat, mid, text, kb)) tgSend_(chat, text, kb);
  saveSession_(chat, tg, s);
}
function bellMyList_(chat, tg, mid) {
  var now = bellAbs_(todayKey_(), Utilities.formatDate(new Date(), 'Asia/Tehran', 'HH:mm'));
  var rows = readTable_('ClassRequests').filter(function (r) { return r.status === 'reserved' && num_(r.telegram_id) === num_(tg) && bellAbs_(bellDate_(r.start_jalali), r.class_time) > now; });
  rows.sort(function (a,b) { return bellAbs_(bellDate_(a.start_jalali), a.class_time) - bellAbs_(bellDate_(b.start_jalali), b.class_time); });
  if (!rows.length) { tgSend_(chat, 'کلاس رزروشده آینده‌ای ندارید.'); return; }
  rows.slice(0, 30).forEach(function (r) { tgSend_(chat, 'کلاس شماره ' + r.request_id + '\n' + bellDetails_(r), ikb_([[btn_('❌ لغو این رزرو', 'bm:cancel:' + r.request_id)]])); });
  if (rows.length > 30) tgSend_(chat, '۳۰ کلاس نزدیک‌تر نمایش داده شد.');
}
function bellCb_(cb, s, data) {
  var chat = cb.message.chat.id, tg = cb.from.id, mid = cb.message.message_id, p = data.split(':'), op = p[1];
  if (cb.message.chat.type !== 'private' || !isActiveEmployee_(getUserByTg_(tg))) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  if (op === 'list') { tgAnswerCb_(cb.id); bellMyList_(chat, tg, mid); return; }
  if (op === 'cancel' || op === 'confirm') {
    var r = getClassRequest_(num_(p[2]));
    if (!r || r.status !== 'reserved' || num_(r.telegram_id) !== num_(tg)) { tgAnswerCb_(cb.id, 'رزرو فعال متعلق به شما پیدا نشد.', true); return; }
    var start = bellAbs_(bellDate_(r.start_jalali), r.class_time), now = bellAbs_(todayKey_(), Utilities.formatDate(new Date(), 'Asia/Tehran', 'HH:mm'));
    if (start <= now) { tgAnswerCb_(cb.id, 'لغو فقط پیش از شروع کلاس ممکن است.', true); return; }
    if (op === 'cancel') { tgAnswerCb_(cb.id); tgSend_(chat, 'آیا کلاس شماره ' + r.request_id + ' لغو شود؟', ikb_([[btn_('بله، لغو شود', 'bm:confirm:' + r.request_id)]])); return; }
    updateRow_('ClassRequests', r._row, { status: 'cancelled', handled_at: nowStr_() });
    tgAnswerCb_(cb.id, 'رزرو لغو شد'); tgEdit_(chat, mid, '✅ رزرو شماره ' + r.request_id + ' لغو و اتاق آزاد شد.', null);
    var gid = getSettingNum_('review_group_id'); if (gid) tgSend_(gid, '❌ کلاس لغوشده شماره ' + r.request_id + '\n' + bellDetails_(r), null, groupThread_('sky'));
    return;
  }
  if (op === 'r') { if (String(s.state || '').indexOf('form:') === 0) { tgAnswerCb_(cb.id, 'ابتدا گزارش نیمه‌تمام را تکمیل یا لغو کنید.', true); return; } s.data = { bell: {} }; tgAnswerCb_(cb.id); bellShow_(chat, tg, s, 'date', mid); return; }
  var k = s.data && s.data.bell, step = String(s.state || '').replace('bell:', '');
  if (!k || String(s.state || '').indexOf('bell:') !== 0) { tgAnswerCb_(cb.id, 'این فرم دیگر فعال نیست.', true); return; }
  if (op === 'x') { clearSession_(chat, tg); tgAnswerCb_(cb.id, 'انصراف'); tgEdit_(chat, mid, 'درخواست لغو شد.', null); return; }
  if (op === 'b') { var ix = BELL_STEPS.indexOf(step); tgAnswerCb_(cb.id); if (step === 'calendar') bellShow_(chat, tg, s, 'date', mid); else if (ix > 0) bellShow_(chat, tg, s, BELL_STEPS[ix - 1], mid); return; }
  var go = '', key = num_(p[2]);
  if (op === 'calendar' && step === 'date') { k.cal = 0; go = 'calendar'; }
  else if ((op === 'today' || op === 'tomorrow') && step === 'date') { k.date = op === 'today' ? todayKey_() : skyAddDays_(todayKey_(), 1); go = 'hour'; }
  else if (op === 'c' && step === 'calendar') { var y = num_(p[2]), m = num_(p[3]); if (m >= 1 && m <= 12 && y > 1300) { k.cal = dateKey_(y,m,1); go = 'calendar'; } }
  else if (op === 'd' && (step === 'calendar' || step === 'date') && validDateKey_(key) && key >= todayKey_() && key <= skyAddMonths_(todayKey_(), 12)) { k.date = key; go = 'hour'; }
  else if (op === 'h' && step === 'hour' && /^\d\d$/.test(p[2]) && key < 24) { k.hour = p[2]; go = 'minute'; }
  else if (op === 'm' && step === 'minute' && CFG.MINUTES.indexOf(p[2]) !== -1) { k.time = k.hour + ':' + p[2]; if (bellAbs_(k.date, k.time) <= bellNow_()) { tgAnswerCb_(cb.id, 'ساعت شروع باید بعد از زمان فعلی باشد.', true); bellShow_(chat, tg, s, 'hour', mid); return; } go = 'duration'; }
  else if (op === 'u' && step === 'duration' && [60,120,240].indexOf(key) !== -1) { k.duration = key; go = 'teacher'; }
  else if (op === 'send' && step === 'preview') { bellSubmit_(cb, s); return; }
  if (!go) { tgAnswerCb_(cb.id, 'این انتخاب معتبر نیست.', true); return; }
  tgAnswerCb_(cb.id); bellShow_(chat, tg, s, go, mid);
}
function bellText_(msg, s) {
  var k = s.data && s.data.bell, step = String(s.state || '').replace('bell:', ''), text = String(msg.text || '').replace(/\s+/g, ' ').trim();
  if (!k || !isActiveEmployee_(getUserByTg_(msg.from.id))) { clearSession_(msg.chat.id, msg.from.id); return; }
  if (step === 'title') { bellShow_(msg.chat.id, msg.from.id, s, 'date', 0); return; } // فرم نیمه‌تمام نسخه قبل
  if (step !== 'teacher') { tgSend_(msg.chat.id, 'لطفاً از دکمه‌ها استفاده کنید.'); return; }
  if (text.length < 3 || text.length > 100) { tgSend_(msg.chat.id, 'متن باید بین ۳ تا ۱۰۰ نویسه باشد.'); return; }
  k.teacher = text;
  bellShow_(msg.chat.id, msg.from.id, s, 'preview', 0);
}
function bellSubmit_(cb, s) {
  var k = s.data.bell, tg = cb.from.id, chat = cb.message.chat.id, mid = cb.message.message_id, u = getUserByTg_(tg);
  if (!k.teacher || !validDateKey_(k.date) || k.date < todayKey_() || k.date > skyAddMonths_(todayKey_(), 12) || !bellAbs_(k.date, k.time) || [60,120,240].indexOf(k.duration) < 0) { tgAnswerCb_(cb.id, 'اطلاعات فرم معتبر نیست؛ دوباره شروع کنید.', true); return; }
  if (bellAbs_(k.date, k.time) <= bellNow_()) { tgAnswerCb_(cb.id, 'زمان شروع گذشته است؛ تاریخ و ساعت دیگری انتخاب کنید.', true); bellShow_(chat, tg, s, 'date', mid); return; }
  var gid = getSettingNum_('review_group_id'); if (!gid) { tgAnswerCb_(cb.id, 'گروه ادمین‌ها تنظیم نشده است.', true); return; }
  var room = bellFree_(k.date, k.time, k.duration, readTable_('ClassRequests'));
  if (room < 0) { tgAnswerCb_(cb.id, 'در این بازه اتاق آزاد نیست؛ زمان دیگری انتخاب کنید.', true); bellShow_(chat, tg, s, 'date', mid); return; }
  var id = nextId_('class_request_counter'), r = { request_id: id, telegram_id: String(tg), employee_name: u.full_name, city_id: u.city_id, title: '', teacher_name: k.teacher, duration_minutes: k.duration, start_jalali: keyText_(k.date), end_jalali: keyText_(k.date), class_time: k.time, status: 'reserved', link: BELL_LINKS[room], created_at: nowStr_() };
  appendRow_('ClassRequests', r); SpreadsheetApp.flush();
  clearSession_(chat, tg); tgAnswerCb_(cb.id, 'رزرو شد ✅');
  var details = '✅ رزرو شماره ' + id + '\n' + bellDetails_(r);
  var sent = tgSend_(chat, details, ikb_([[btn_('❌ لغو این رزرو', 'bm:cancel:' + id)]]));
  if (!sent) tgSend_(gid, '⚠️ پیام رزرو شماره ' + id + ' به کاربر نرسید؛ رزرو همچنان فعال است.\n' + details, null, groupThread_('sky'));
  if (k.date === todayKey_()) {
    var notice = tgSend_(gid, '🆕 کلاس جدید امروز — شماره ' + id + '\n👤 درخواست‌کننده: ' + u.full_name + '\n' + bellDetails_(r) + '\n\nادمین در ساعت کلاس وارد اتاق شود و دسترسی استاد را بدهد.', null, groupThread_('sky'));
    if (!notice) tgSend_(chat, '⚠️ رزرو شما ثبت شده، ولی اطلاع‌رسانی به گروه ادمین‌ها ناموفق بود؛ لطفاً فوراً به ادمین اطلاع دهید.');
  }
  tgEdit_(chat, mid, '✅ رزرو شماره ' + id + ' ثبت شد. از «کلاس‌های من و لغو» نیز به لینک دسترسی دارید.', null);
}
// زمان‌بندی تقریبی Apps Script در بازه ساعت ۷ تا ۸ تهران؛ در صورت خطا نیاز به بررسی دارد.
function bellDailyJobs() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return;
  try {
    var day = todayKey_(), stamp = String(day), gid = getSettingNum_('review_group_id');
    if (!gid || getSetting_('bell_daily_sent') === stamp) return;
    var startDay = bellAbs_(day, '00:00');
    var rows = readTable_('ClassRequests').filter(function (r) { var st = bellAbs_(bellDate_(r.start_jalali), r.class_time); return r.status === 'reserved' && st && st < startDay + 1440 && st + num_(r.duration_minutes) > startDay; });
    rows.sort(function(a,b) { return String(a.class_time).localeCompare(String(b.class_time)); });
    var chunks = [], text = '📅 برنامه کلاس‌های امروز — ' + skyDateFa_(day) + '\n';
    if (!rows.length) text += '\nامروز کلاسی ثبت نشده است.';
    rows.forEach(function(r) { var part = '\n\n#' + r.request_id + ' — ' + r.employee_name + '\n' + bellDetails_(r); if (text.length + part.length > 3500) { chunks.push(text); text = '📅 ادامه برنامه امروز'; } text += part; });
    chunks.push(text + '\n\nادمین در زمان کلاس وارد اتاق شود و دسترسی استاد را بدهد.');
    for (var i = 0; i < chunks.length; i++) if (!tgSend_(gid, chunks[i], null, groupThread_('sky'))) return;
    setSetting_('bell_daily_sent', stamp, 'آخرین برنامه روزانه بل‌میت');
  } catch (e) { log_('error', 'bellDailyJobs', e && e.message, ''); } finally { lock.releaseLock(); }
}
