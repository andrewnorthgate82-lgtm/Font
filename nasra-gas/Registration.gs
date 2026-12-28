// Registration.gs — ‎/start‎، ثبت‌نام (شماره ← شهرستان ← نام ← نقش) + لیست مجاز + تایید دستی ادمین،
// نقش همکار (یک بار)، منوی اصلی کارمند و «📋 گزارش‌های من» (عملکرد ماهانه برادران/خواهران ناحیه)

// ---------- ثبت‌نام نیمه‌کاره ----------
// نیمه‌کاره = شماره دارد ولی شهرستان ندارد، یا شهرستان و نام دارد ولی نقش ندارد و درخواستش هنوز برای ادمین‌ها نرفته
function isHalfRegistered_(u) {
  if (!(u && u.status === 'pending' && u.phone)) return false;
  if (!(num_(u.city_id) > 0)) return true;
  return !positionOf_(u.position) && !String(u.reg_group_message_id || '');
}
function resumeRegistration_(chatId, tg, user) {
  if (num_(user.city_id) > 0) { // فقط قدم نقش مانده است
    askRole_(chatId, tg, 'reg', 'ثبت‌نام شما نیمه‌کاره مانده بود؛ از همان‌جا ادامه می‌دهیم 🙂\n' + TXT.ASK_ROLE_REG);
    return;
  }
  var s = getSession_(chatId, tg);
  s.state = 'reg:city';
  s.data = { phone: normalizePhone_(user.phone) || String(user.phone || ''), cityPage: 0 };
  saveSession_(chatId, tg, s);
  tgSend_(chatId, 'ثبت‌نام شما نیمه‌کاره مانده بود؛ از همان‌جا ادامه می‌دهیم 🙂\n' + TXT.ASK_CITY, citiesKb_('rc', 0));
}

function handleStart_(msg) {
  var chatId = msg.chat.id, tg = msg.from.id;
  clearSession_(chatId, tg);
  if (!hasSuperadmin_()) { tgSend_(chatId, TXT.SETUP_NO_SUPERADMIN); return; }
  var u = getUserByTg_(tg);
  if (u && u.status === 'disabled') { tgSend_(chatId, TXT.USER_DISABLED); return; }
  if (isActiveEmployee_(u) || isAdminTg_(tg)) { sendMainMenu_(chatId, tg); return; }
  if (isHalfRegistered_(u)) { resumeRegistration_(chatId, tg, u); return; }
  if (u && u.status === 'pending' && u.phone) { tgSend_(chatId, TXT.REG_WAIT); return; }
  tgSend_(chatId, TXT.WELCOME_UNREGISTERED, contactKb_());
}

function handleContact_(msg) {
  var chatId = msg.chat.id, tg = msg.from.id, c = msg.contact;
  // حتماً شماره باید متعلق به خود فرستنده باشد
  if (!c.user_id || num_(c.user_id) !== num_(tg)) { tgSend_(chatId, TXT.CONTACT_NOT_YOURS, contactKb_()); return; }
  var phone = normalizePhone_(c.phone_number);
  if (!phone) { tgSend_(chatId, TXT.PHONE_INVALID, contactKb_()); return; }
  var existing = getUserByTg_(tg);
  if (existing && existing.status === 'disabled') { // غیرفعال: حتی با لیست مجاز هم هیچ تغییری نکن
    tgSend_(chatId, TXT.USER_DISABLED);
    return;
  }
  var owner = getUserByPhone_(phone);
  if (owner && num_(owner.telegram_id) !== num_(tg)) { tgSend_(chatId, TXT.PHONE_USED_BY_OTHER); return; }

  var user = existing || ensureUser_(tg, fullNameOf_(msg.from));
  // ردشدهٔ قبلی هرگز خودکار (بدون بررسی ادمین) برنمی‌گردد؛ فقط مسیر تایید دستی:
  var allowed = (user.status === 'rejected') ? null : findWhitelist_(phone);
  if (allowed) { // لیست مجاز: تایید فوری؛ فقط نقش پرسیده می‌شود (اگر از قبل نداشت)
    updateUser_(user.user_id, tg, {
      phone: phone, full_name: allowed.full_name || user.full_name,
      city_id: allowed.city_id, status: 'approved'
    });
    var city = getCityById_(allowed.city_id), fresh = getUserByTg_(tg);
    var done = '✅ ثبت‌نام شما کامل شد!\nنام: ' + (allowed.full_name || user.full_name) + '\nشهرستان: ' + (city ? city.name : '');
    if (!positionOf_(fresh && fresh.position)) { tgSend_(chatId, done, removeKb_()); askRole_(chatId, tg, 'menu', TXT.ASK_ROLE_REG); return; }
    tgSend_(chatId, done + '\nنقش: ' + positionOf_(fresh.position) + '\n\nاز منوی زیر انتخاب کنید:', mainMenuKb_(tg));
    return;
  }
  // مسیر تایید دستی: شهرستان ← نام ← نقش ← ارسال به گروه ادمین‌ها
  updateUser_(user.user_id, tg, { phone: phone, status: 'pending' });
  var s = getSession_(chatId, tg);
  s.state = 'reg:city'; s.data = { phone: phone, cityPage: 0 };
  saveSession_(chatId, tg, s);
  tgSend_(chatId, TXT.ASK_CITY, citiesKb_('rc', 0));
}

function handleRegCityCb_(cb, session, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id;
  var u = getUserByTg_(tg);
  if (u && u.status === 'disabled') { tgAnswerCb_(cb.id, TXT.USER_DISABLED, true); return; }
  if (u && u.status === 'approved') { tgAnswerCb_(cb.id, 'شما قبلاً ثبت‌نام و تایید شده‌اید. از منوی اصلی استفاده کنید.', true); return; }
  if (session.state !== 'reg:city') { // دکمهٔ قدیمی یا نشستِ تمام‌شده
    tgAnswerCb_(cb.id, 'این دکمه دیگر فعال نیست. برای ادامهٔ ثبت‌نام ‎/start‎ را بزنید.', true);
    return;
  }
  if (data.indexOf('pg:rc:') === 0) {
    var page = num_(data.split(':')[2]);
    session.data.cityPage = page; saveSession_(chatId, tg, session);
    tgAnswerCb_(cb.id);
    tgEditMarkup_(chatId, cb.message.message_id, citiesKb_('rc', page));
    return;
  }
  var cityId = num_(data.split(':')[1]);
  session.data.city_id = cityId;
  session.state = 'reg:name';
  saveSession_(chatId, tg, session);
  tgAnswerCb_(cb.id);
  tgSend_(chatId, TXT.ASK_NAME);
}

function handleRegName_(msg, session) {
  var chatId = msg.chat.id, tg = msg.from.id;
  var user = getUserByTg_(tg);
  if (!user) { // رکورد کاربر پاک شده/پیدا نشد: بی‌خطا از اول شروع کن
    clearSession_(chatId, tg);
    tgSend_(chatId, 'اطلاعات ثبت‌نام قبلی پیدا نشد؛ از اول شروع می‌کنیم.');
    tgSend_(chatId, TXT.WELCOME_UNREGISTERED, contactKb_());
    return;
  }
  if (user.status === 'disabled') { tgSend_(chatId, TXT.USER_DISABLED); return; }
  var name = normalizeName_(msg.text);
  if (name.length < 3) { tgSend_(chatId, 'نام و نام‌خانوادگی را کامل بنویسید:'); return; }
  updateUser_(user.user_id, tg, { full_name: name, city_id: num_(session.data.city_id), status: 'pending', reg_group_message_id: '' });
  askRole_(chatId, tg, 'reg', TXT.ASK_ROLE_REG); // قدم آخر ثبت‌نام
}

// درخواست کامل (شهرستان + نام + نقش) ← گروه بررسی (شماره فقط برای ادمین‌ها دیده می‌شود، در Logs نمی‌نویسیم)
function submitRegistration_(chatId, tg) {
  var fresh = getUserByTg_(tg), city = getCityById_(fresh.city_id);
  tgSend_(chatId, TXT.REG_SENT, removeKb_());
  var text = '👤 درخواست ثبت‌نام جدید\nنام: ' + fresh.full_name +
    '\nشهرستان: ' + (city ? city.name : '') +
    '\nنقش: ' + (positionOf_(fresh.position) || '—') +
    '\nشماره: ' + fresh.phone + // عمداً فقط در همین پیام ادمین‌ها؛ در برگه Logs ثبت نمی‌شود
    '\nآیدی تلگرام: ' + fresh.telegram_id;
  var kb = ikb_([[btn_('✅ تایید ثبت‌نام', 'ga:' + fresh.user_id), btn_('❌ رد ثبت‌نام', 'gd:' + fresh.user_id)]]);
  var groupId = getSettingNum_('review_group_id'), sent = null;
  if (groupId) sent = tgSend_(groupId, text, kb, groupThread_('join')); // 🗂 تاپیک درخواست‌های عضویت
  if (sent) updateUser_(fresh.user_id, tg, { reg_group_message_id: sent.message_id });
  else {
    updateUser_(fresh.user_id, tg, { reg_group_message_id: 'pm' }); // گروه تنظیم نشده: به سوپرادمین‌ها (درخواست رفته است)
    superadminTgs_().forEach(function (a) { tgSend_(a, text, kb); });
  }
}

function handleRegDecisionCb_(cb, data) {
  var tg = cb.from.id;
  if (!isAdminTg_(tg)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  var approve = data.indexOf('ga:') === 0;
  var user = getUserById_(num_(data.split(':')[1]));
  if (!user) { tgAnswerCb_(cb.id, 'کاربر یافت نشد.', true); return; }
  if (user.status !== 'pending') { tgAnswerCb_(cb.id, 'قبلاً درباره این درخواست تصمیم گرفته شده است.', true); return; }
  updateUser_(user.user_id, user.telegram_id, { status: approve ? 'approved' : 'rejected' });
  var verdict = approve ? '✅ ثبت‌نام تایید شد' : '❌ ثبت‌نام رد شد';
  tgAnswerCb_(cb.id, verdict);
  tgEdit_(cb.message.chat.id, cb.message.message_id,
    (cb.message.text || '') + '\n\n' + verdict + ' — توسط ' + fullNameOf_(cb.from), { inline_keyboard: [] });
  if (!approve) { tgSend_(user.telegram_id, TXT.REG_REJECTED); return; }
  var city = getCityById_(user.city_id), pos = positionOf_(user.position), ut = num_(user.telegram_id);
  var text = '🎉 ثبت‌نام شما تایید شد!\nنام: ' + user.full_name + '\nشهرستان: ' + (city ? city.name : '');
  if (!pos) { tgSend_(ut, text, removeKb_()); askRole_(ut, ut, 'menu', TXT.ASK_ROLE); return; } // درخواست‌های قدیمیِ بدون نقش
  tgSend_(ut, text + '\nنقش: ' + pos + '\n' + (canSubmitReports_(user) ? 'از منوی زیر انتخاب کنید:' : noReportRoleText_(user)), mainMenuKb_(ut));
}

// ---------- نقش همکار (فقط یک بار؛ تغییرِ بعدی فقط با ادمین) ----------
// next: 'reg' ثبت‌نام ← ارسال درخواست به ادمین‌ها ، 'menu' منوی اصلی ، 'report' شروع فرم گزارش ، 'my' گزارش‌های من ، 'target' حدانتظار من
function rolesKb_() { return ikb_(positionButtons_('po:', null, SELF_POSITIONS)); } // «مدیر» را فقط ادمین می‌دهد
function askRole_(chatId, tg, next, text) {
  var s = getSession_(chatId, tg);
  s.state = 'role:ask'; s.data = { next: next };
  saveSession_(chatId, tg, s);
  tgSend_(chatId, (text || TXT.ASK_ROLE) + '\n\nℹ️ با انتخاب «مدیر رسانه محله استان»، ناحیه شما خودکار «ستاد استان» ثبت می‌شود.', rolesKb_());
}
function handleRoleCb_(cb, s, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id, mid = cb.message.message_id;
  var pos = /^po:\d$/.test(data) && SELF_POSITIONS.indexOf(num_(data.split(':')[1])) !== -1 ? POSITIONS[num_(data.split(':')[1])] : null;
  var u = getUserByTg_(tg), next = s.data && s.data.next;
  var okState = s.state === 'role:ask' && u && (next === 'reg' ? u.status === 'pending' : isActiveEmployee_(u));
  if (!pos || !okState) { tgAnswerCb_(cb.id, 'این دکمه دیگر فعال نیست؛ ‎/start‎ را بزنید.', true); return; }
  if (num_(u.city_id) === PROVINCE_CITY_ID && pos !== POSITIONS[PROVINCE_MEDIA_POS]) { tgAnswerCb_(cb.id, 'برای نقش ناحیه‌ای، ابتدا ادمین باید ناحیه شما را مشخص کند.', true); return; }
  if (next === 'reg' || !positionOf_(u.position)) {
    var patch = { position: pos };
    if (pos === POSITIONS[PROVINCE_MEDIA_POS]) patch.city_id = PROVINCE_CITY_ID;
    updateUser_(u.user_id, tg, patch);
  } // اگر ادمین در این فاصله نقش گذاشته، همان می‌ماند
  var fresh = getUserByTg_(tg);
  clearSession_(chatId, tg);
  tgAnswerCb_(cb.id, 'ثبت شد');
  tgEdit_(chatId, mid, '🎖 نقش شما: ' + (positionOf_(fresh.position) || pos) + ' ✅', null);
  if (next === 'reg') { submitRegistration_(chatId, tg); return; }
  if (next === 'report') { startReport_(chatId, tg, fresh); return; }
  var fkey = next === 'my' ? 'myreports' : next === 'target' ? 'target' : '';
  if (fkey && !featureAllowed_(fresh, fkey)) { tgSend_(chatId, noFeatureText_(fkey), mainMenuKb_(tg)); return; } // 🔐 این بخش برای نقش تازه بسته است
  if (next === 'my') { tgSend_(chatId, 'منوی شما به‌روز شد 👇', mainMenuKb_(tg)); showMyMonths_(chatId, tg, 0); return; }
  if (next === 'target') { tgSend_(chatId, 'منوی شما به‌روز شد 👇', mainMenuKb_(tg)); tgSend_(chatId, TARGET_ASK, targetKb_(0)); return; }
  sendMainMenu_(chatId, tg);
}
function sendNoReportRole_(chatId, tg) { tgSend_(chatId, noReportRoleText_(getUserByTg_(tg)), mainMenuKb_(tg)); }

// ---------- منوی اصلی کارمند ----------
function menuNewReport_(msg) {
  var u = denyEmployee_(msg.chat.id, msg.from.id);
  if (!u) return;
  startReport_(msg.chat.id, msg.from.id, u); // نقش ندارد ← پرسیده می‌شود ؛ مسئول فضای مجازی ← پیام «ارسال گزارش ندارد»
}
function menuMyTeachers_(msg) {
  var u = denyEmployee_(msg.chat.id, msg.from.id);
  if (!u) return;
  var rows = listInstructors_(u.city_id);
  if (!rows.length) {
    tgSend_(msg.chat.id, 'هنوز مدرسی برای شهرستان شما ثبت نشده است. هنگام ثبت گزارش می‌توانید مدرس جدید اضافه کنید.');
    return;
  }
  var city = getCityById_(u.city_id);
  tgSend_(msg.chat.id, '👨‍🏫 مدرسان شهرستان ' + (city ? city.name : '') + ':\n' +
    rows.map(function (t) { return '• ' + t.name; }).join('\n'));
}

// ---------- 📋 گزارش‌های من: ماه ← (مسئول فضای مجازی: برادران / خواهران / تجمیعی) ← عملکرد + کیفیت گزارشات ----------
// برادران = گزارش‌های «فرمانده گردان برادر» و «مسئول نسرا برادر» همان ناحیه؛ خواهران همین‌طور؛ تجمیعی = هر چهار نقش.
// نقشِ ثبت‌شده در خود گزارش (لحظه ارسال) ملاک است؛ مثل فایل اکسل خواهر/برادر. عددها فقط از گزارش‌های تاییدشده‌اند.
// کیفیت گزارشات = همان فرمول نمره ماه (Admin.gs ← monthScores_) ولی فقط روی گزارش‌های همین بخش.
var MY_MONTHS = 6;
var MY_SIDES = ['b', 's', 'a'];
var SIDE_FA = { b: 'برادران', s: 'خواهران', a: 'تجمیعی' };
var SIDE_BTN = { b: '👨 برادران', s: '👩 خواهران', a: '👥 تجمیعی' };
var SIDE_ROLES_FA = { b: 'فرمانده گردان برادر و مسئول نسرا برادر', s: 'فرمانده گردان خواهر و مسئول نسرا خواهر', a: 'فرمانده گردان و مسئول نسرا (برادر و خواهر)' };
// سطرهای «بخش تولیدات» و «کنش مدرسان» از Caption.gs (CLASS_SUBS) خوانده می‌شود؛ نوع محتوای قدیمی (اسلاید، صفحه word…) ← «سایر»

function menuMyReports_(msg) {
  var u = denyEmployee_(msg.chat.id, msg.from.id);
  if (!u) return;
  if (!positionOf_(u.position)) { askRole_(msg.chat.id, msg.from.id, 'my'); return; }
  showMyMonths_(msg.chat.id, msg.from.id, 0);
}
function myMonthsKb_() {
  var t = currentPeriod_(), list = [], m = { jy: t.jy, jm: t.jm };
  for (var i = 0; i < MY_MONTHS; i++) { list.push(btn_(periodName_(m.jy, m.jm), 'mr:' + m.jy + ':' + m.jm)); m = prevJalaliMonth_(m.jy, m.jm); }
  var rows = [];
  for (var j = 0; j < list.length; j += 2) rows.push(list.slice(j, j + 2));
  return ikb_(rows);
}
function showMyMonths_(chatId, tg, mid) {
  var text = '📋 گزارش‌های من\nماه گزارش را انتخاب کنید:\n(هر ماه = برنامه‌های ۲۱ ماه قبل تا ۲۰ همان ماه)';
  if (mid && tgEdit_(chatId, mid, text, myMonthsKb_())) return;
  tgSend_(chatId, text, myMonthsKb_());
}
// دکمه‌های بخش‌ها برای مسئول فضای مجازی
function sideBtn_(jy, jm, x) { return btn_(SIDE_BTN[x], 'mr:' + jy + ':' + jm + ':' + x); }
function mySidesRow_(jy, jm, except) { // زیر گزارش: بخش‌های دیگر (بخشِ در حال نمایش حذف می‌شود)
  return MY_SIDES.filter(function (x) { return x !== except; }).map(function (x) { return sideBtn_(jy, jm, x); });
}
function handleMyReportsCb_(cb, s, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id, mid = cb.message.message_id;
  var u = getUserByTg_(tg);
  if (!isActiveEmployee_(u)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  var mySide = positionSide_(u.position);
  if (!mySide) { tgAnswerCb_(cb.id); askRole_(chatId, tg, 'my'); return; }
  var parts = data.split(':');
  if (parts[1] === 'm') { tgAnswerCb_(cb.id); showMyMonths_(chatId, tg, mid); return; }
  var jy = num_(parts[1]), jm = num_(parts[2]), t = currentPeriod_();
  if (!(jy >= 1400 && jm >= 1 && jm <= 12) || jy * 12 + jm > t.jy * 12 + t.jm) { tgAnswerCb_(cb.id, 'این دکمه دیگر فعال نیست.', true); return; }
  var pick = mySide === 'v' || mySide === 'm';
  var side = mySide === 'p' ? 'a' : (pick ? parts[3] : mySide); // فقط مسئول فضای مجازی (و مدیر) بخش را انتخاب می‌کند؛ بقیه فقط بخش خودشان
  var back = [btn_('↩️ ماه دیگر', 'mr:m')];
  tgAnswerCb_(cb.id);
  if (MY_SIDES.indexOf(side) === -1) {
    tgEdit_(chatId, mid, '📋 گزارش ' + periodName_(jy, jm) + '\nعملکرد کدام بخش را می‌خواهید؟\n(تجمیعی = برادران و خواهران با هم)',
      ikb_([[sideBtn_(jy, jm, 'b'), sideBtn_(jy, jm, 's')], [sideBtn_(jy, jm, 'a')], back]));
    return;
  }
  var city = getCityById_(u.city_id);
  var text = myReportText_(readTable_('Reports'), positionsByTg_(readTable_('Users')), u.city_id, city ? city.name : '', jy, jm, side);
  tgEdit_(chatId, mid, text, ikb_(pick ? [mySidesRow_(jy, jm, side), back] : [back]));
}

// ---------- 🏛 عملکرد نواحی و 👥 اعضای نواحی (فقط نقش «مدیر» — نظارتی، همه ۳۲ ناحیه) ----------
// md:c ناحیه‌ها ← md:cid ماه‌ها ← md:cid:jy:jm بخش ← md:cid:jy:jm:b|s|a همان گزارش «📋 گزارش‌های من» برای آن ناحیه
// mm:c ناحیه‌ها (با تعداد اعضای فعال) ← mm:cid اعضای ناحیه به تفکیک نقش (نام + شماره تماس)
function managerCitiesKb_(prefix, counts) {
  var rows = [], row = [];
  getCities_().forEach(function (c) {
    row.push(btn_(c.name + (counts ? ' (' + (counts[num_(c.city_id)] || 0) + ')' : ''), prefix + c.city_id));
    if (row.length === 2) { rows.push(row); row = []; }
  });
  if (row.length) rows.push(row);
  return ikb_(rows);
}
function managerGate_(cb, key) { // همکار فعال با نقش مدیر و این امکان باز ← کاربر ؛ وگرنه پیام و null
  var u = getUserByTg_(cb.from.id);
  if (!isActiveEmployee_(u) || !featureAllowed_(u, key)) {
    tgAnswerCb_(cb.id, 'این بخش فقط برای نقش «مدیر» است.', true);
    if (isActiveEmployee_(u)) tgSend_(cb.message.chat.id, noFeatureText_(key), mainMenuKb_(cb.from.id));
    return null;
  }
  return u;
}
var DISTRICTS_ASK = '🏛 عملکرد نواحی\nناحیه را انتخاب کنید:';
function menuDistricts_(msg) {
  if (!denyEmployee_(msg.chat.id, msg.from.id)) return;
  tgSend_(msg.chat.id, DISTRICTS_ASK, managerCitiesKb_('md:'));
}
function districtMonthsKb_(cid) {
  var t = currentPeriod_(), list = [], m = { jy: t.jy, jm: t.jm };
  for (var i = 0; i < MY_MONTHS; i++) { list.push(btn_(periodName_(m.jy, m.jm), 'md:' + cid + ':' + m.jy + ':' + m.jm)); m = prevJalaliMonth_(m.jy, m.jm); }
  var rows = [];
  for (var j = 0; j < list.length; j += 2) rows.push(list.slice(j, j + 2));
  rows.push([btn_('🏙 ناحیه دیگر', 'md:c')]);
  return ikb_(rows);
}
function handleDistrictsCb_(cb, s, data) {
  var chatId = cb.message.chat.id, mid = cb.message.message_id;
  if (!managerGate_(cb, 'districts')) return;
  var parts = data.split(':');
  if (parts[1] === 'c') { tgAnswerCb_(cb.id); if (!tgEdit_(chatId, mid, DISTRICTS_ASK, managerCitiesKb_('md:'))) tgSend_(chatId, DISTRICTS_ASK, managerCitiesKb_('md:')); return; }
  var cid = num_(parts[1]), city = getCityById_(cid);
  if (!city) { tgAnswerCb_(cb.id, 'ناحیه پیدا نشد.', true); return; }
  tgAnswerCb_(cb.id);
  if (parts.length === 2) {
    tgEdit_(chatId, mid, '🏛 عملکرد ناحیه ' + city.name + '\nماه گزارش را انتخاب کنید:\n(هر ماه = برنامه‌های ۲۱ ماه قبل تا ۲۰ همان ماه)', districtMonthsKb_(cid));
    return;
  }
  var jy = num_(parts[2]), jm = num_(parts[3]), t = currentPeriod_(), side = parts[4];
  if (!(jy >= 1400 && jm >= 1 && jm <= 12) || jy * 12 + jm > t.jy * 12 + t.jm) { tgEdit_(chatId, mid, 'این دکمه دیگر فعال نیست.', ikb_([[btn_('🏙 ناحیه‌ها', 'md:c')]])); return; }
  var P = 'md:' + cid + ':' + jy + ':' + jm + ':';
  var nav = [btn_('↩️ ماه دیگر', 'md:' + cid), btn_('🏙 ناحیه دیگر', 'md:c')];
  if (MY_SIDES.indexOf(side) === -1) {
    tgEdit_(chatId, mid, '🏛 ' + city.name + ' — گزارش ' + periodName_(jy, jm) + '\nعملکرد کدام بخش را می‌خواهید؟\n(تجمیعی = برادران و خواهران با هم)',
      ikb_([[btn_(SIDE_BTN.b, P + 'b'), btn_(SIDE_BTN.s, P + 's')], [btn_(SIDE_BTN.a, P + 'a')], nav]));
    return;
  }
  var text = myReportText_(readTable_('Reports'), positionsByTg_(readTable_('Users')), cid, city.name, jy, jm, side);
  tgEdit_(chatId, mid, text, ikb_([MY_SIDES.filter(function (x) { return x !== side; }).map(function (x) { return btn_(SIDE_BTN[x], P + x); }), nav]));
}
var MEMBERS_ASK = '👥 اعضای نواحی\nناحیه را انتخاب کنید:\n(عدد داخل پرانتز = همکاران فعال)';
function memberCounts_() {
  var n = {};
  readTable_('Users').forEach(function (u) { if (isActiveEmployee_(u)) n[num_(u.city_id)] = (n[num_(u.city_id)] || 0) + 1; });
  return n;
}
function menuMembers_(msg) {
  if (!denyEmployee_(msg.chat.id, msg.from.id)) return;
  tgSend_(msg.chat.id, MEMBERS_ASK, managerCitiesKb_('mm:', memberCounts_()));
}
// اعضای فعال یک ناحیه به ترتیب نمایش نقش‌ها؛ بدون نقش در آخر
function districtMembersText_(users, city) {
  var list = users.filter(function (u) { return isActiveEmployee_(u) && num_(u.city_id) === num_(city.city_id); });
  var L = ['👥 اعضای ناحیه ' + city.name + ' (' + list.length + ' نفر فعال)'];
  function line(u) { var ph = normalizePhone_(u.phone) || String(cellToStr_(u.phone) || ''); return '• ' + (u.full_name || '—') + (ph ? ' — ' + ph : ''); }
  function byName(a, b) { return String(a.full_name).localeCompare(String(b.full_name), 'fa'); }
  POSITION_ORDER.concat([-1]).forEach(function (i) {
    var g = list.filter(function (u) { return posIndex_(u) === i; }).sort(byName);
    if (i === -1 && !g.length) return;
    L.push('', '🎖 ' + (i === -1 ? 'بدون نقش' : POSITIONS[i]) + ' (' + g.length + ')');
    if (!g.length) L.push('—');
    g.forEach(function (u) { L.push(line(u)); });
  });
  return L.join('\n');
}
function handleMembersCb_(cb, s, data) {
  var chatId = cb.message.chat.id, mid = cb.message.message_id;
  if (!managerGate_(cb, 'members')) return;
  var a = data.split(':')[1];
  tgAnswerCb_(cb.id);
  if (a === 'c') { if (!tgEdit_(chatId, mid, MEMBERS_ASK, managerCitiesKb_('mm:', memberCounts_()))) tgSend_(chatId, MEMBERS_ASK, managerCitiesKb_('mm:', memberCounts_())); return; }
  var city = getCityById_(num_(a));
  if (!city) { tgEdit_(chatId, mid, 'ناحیه پیدا نشد.', ikb_([[btn_('🏙 ناحیه‌ها', 'mm:c')]])); return; }
  tgEdit_(chatId, mid, cut_(districtMembersText_(readTable_('Users'), city), 4000), ikb_([[btn_('🏙 ناحیه دیگر', 'mm:c'), btn_('🏛 عملکرد این ناحیه', 'md:' + city.city_id)]]));
}
// آیا گزارشی با این بخش (b/s/v/'') در بخش انتخاب‌شده می‌آید؟ تجمیعی = برادران + خواهران
function inMySide_(reportSide, side) { return side === 'a' ? (reportSide === 'b' || reportSide === 's') : reportSide === side; }
// آمار یک ناحیه، یک دوره، یک بخش + کیفیت گزارشات همان بخش
function sideReportStats_(reports, posByTg, cityId, jy, jm, side) {
  var st = { 'حضوری': { n: 0, p: 0 }, 'مجازی': { n: 0, p: 0 }, 'توانمندسازی': { n: 0, p: 0 }, 'خلاقانه': { n: 0, p: 0 }, products: {}, acts: {}, pending: 0, unscored: 0 };
  function mine(r) { var rs = reportSide_(r, posByTg); return num_(r.city_id) === num_(cityId) && (num_(cityId) === PROVINCE_CITY_ID && side === 'a' ? rs === 'p' : inMySide_(rs, side)); }
  reports.forEach(function (r) {
    if (!mine(r) || !inPeriod_(r, jy, jm)) return;
    if (r.status === 'pending') { st.pending++; return; }
    if (r.status !== 'approved' && r.status !== 'rejected') return;
    if (!(num_(r.score) >= 1)) st.unscored++;
    if (r.status !== 'approved') return; // ردشده فقط در میانگین کیفیت حساب می‌شود
    var type = String(r.class_type || '').replace(/^#/, '');
    if (type === 'تولیدات' || type === 'کنش مدرسان') {
      var bag = type === 'تولیدات' ? st.products : st.acts, key = validSub_(type, r.class_sub) ? String(r.class_sub) : 'other';
      bag[key] = (bag[key] || 0) + 1;
      return;
    }
    if (!st[type]) return;
    st[type].n++; st[type].p += num_(r.participants); // خلاقانه: تعداد بازدید/نفرات
  });
  st.quality = scoreOf_(monthScores_(reports, jy, jm, mine), cityId);
  return st;
}
function myReportText_(reports, posByTg, cityId, cityName, jy, jm, side) {
  var st = sideReportStats_(reports, posByTg, cityId, jy, jm, side), q = st.quality;
  function cls(title, x) { return [title, 'تعداد کلاس برگزار شده: ' + x.n, 'تعداد نفرات آموزش داده شده: ' + x.p, '']; }
  var L = [
    '📋 گزارش عملکرد ' + periodName_(jy, jm) + ' — ' + SIDE_FA[side],
    '📍 ناحیه: ' + cityName,
    '👥 گزارش‌های ' + (num_(cityId) === PROVINCE_CITY_ID ? POSITIONS[PROVINCE_MEDIA_POS] : SIDE_ROLES_FA[side]),
    '🗓 برنامه‌های ' + periodRangeText_(jy, jm) + ' — فقط گزارش‌های تاییدشده',
    ''
  ].concat(
    cls('🏫 سواد رسانه عمومی:', st['حضوری']),
    cls('💻 کلاس‌های مجازی:', st['مجازی']),
    cls('💪 توانمندسازی گردان:', st['توانمندسازی']),
    ['🎨 سواد رسانه خلاقانه:', 'تعداد نفرات آموزش داده شده: ' + st['خلاقانه'].p, ''],
    ['🎞 بخش تولیدات:'],
    CLASS_SUBS['تولیدات'].map(function (x) { return subLabel_(x) + ': ' + (st.products[x] || 0); })
  );
  if (st.products.other) L.push('سایر: ' + st.products.other);
  L.push('', '🎓 کنش مدرسان:');
  CLASS_SUBS['کنش مدرسان'].forEach(function (x) { L.push(subLabel_(x) + ': ' + (st.acts[x] || 0)); });
  L.push('');
  if (q.scored) {
    L.push('⭐️ کیفیت گزارشات: ' + q.score + ' از 5',
      '(میانگین امتیاز ' + q.avg + ' × ' + q.cover + ' بخش کارشده از ' + CFG.SCORE_TYPES.length + ' ÷ ' + CFG.SCORE_TYPES.length + ' — ردشده‌ها هم در میانگین هستند)');
  } else L.push('⭐️ کیفیت گزارشات: هنوز هیچ گزارشی امتیاز نگرفته است');
  if (st.unscored && q.scored) L.push('⚠️ ' + st.unscored + ' گزارش هنوز امتیاز نگرفته (در کیفیت حساب نشده)');
  if (st.pending) L.push('⏳ در انتظار بررسی (هنوز حساب نشده): ' + st.pending);
  return L.join('\n');
}

// ---------- 🎯 حدانتظار من: دو دکمه «۱ ماهه» و «۳ ماهه» ← حد انتظار هر بخش برای همان بازه ----------
// عددها همان حد انتظار کارنامه است (Automation.gs): تعداد حوزه‌های بخش × ضریب ماهانه × تعداد ماه.
// برادر/خواهر از نقش همکار ؛ مسئول فضای مجازی هر دو بخش ناحیه را می‌بیند. دکمه‌ها: mt:1 و mt:3
var TARGET_ICON = { hoz: '🏫', maj: '💻', kha: '🎨', tol: '🎞' };
var TARGET_HINT = { hoz: 'کلاس‌ها و نشست‌های حضوری + توانمندسازی حضوری', maj: 'کلاس‌های سامانه نسرا + اسکای روم',
  kha: 'خلاقانه — تعداد بازدید / مخاطب', tol: 'تولیدات شامل پوستر، اینفوگرافیک، کلیپ، پاورپوینت و...' };
var TARGET_MONTHS = [1, 3];
var TARGET_FA = { 1: '۱ ماهه', 3: '۳ ماهه' };
var TARGET_ASK = '🎯 حدانتظار من\nبازه را انتخاب کنید:';
function menuMyTarget_(msg) {
  var u = denyEmployee_(msg.chat.id, msg.from.id);
  if (!u) return;
  if (!positionOf_(u.position)) { askRole_(msg.chat.id, msg.from.id, 'target'); return; }
  tgSend_(msg.chat.id, TARGET_ASK, targetKb_(0));
}
// دکمه‌های بازه؛ بازه‌ای که نمایش داده شده تیک می‌خورد
function targetKb_(months) {
  return ikb_([TARGET_MONTHS.map(function (m) { return btn_((m === months ? '✅ ' : '') + TARGET_FA[m], 'mt:' + m); })]);
}
function handleTargetCb_(cb, s, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id, mid = cb.message.message_id, u = getUserByTg_(tg);
  if (!isActiveEmployee_(u)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  var months = num_(data.split(':')[1]);
  if (TARGET_MONTHS.indexOf(months) === -1) { tgAnswerCb_(cb.id, 'این دکمه دیگر فعال نیست.', true); return; }
  if (!positionOf_(u.position)) { tgAnswerCb_(cb.id); askRole_(chatId, tg, 'target'); return; }
  var text = myTargetText_(u, months);
  if (String(cb.message.text || '') === text) { tgAnswerCb_(cb.id, 'حدانتظار ' + TARGET_FA[months] + ' همین است 👆'); return; } // همان بازه دوباره زده شد
  tgAnswerCb_(cb.id);
  if (!tgEdit_(chatId, mid, text, targetKb_(months))) tgSend_(chatId, text, targetKb_(months));
}
function myTargetText_(u, months) {
  var city = getCityById_(u.city_id) || { city_id: u.city_id, name: '' };
  return targetText_(city, positionSide_(u.position), cardBranches_(city), cardCoefs_(), months);
}
// متن خالص (در runTests تست می‌شود). side: b / s / v ؛ months: 1 یا 3
function targetText_(city, side, br, coef, months) {
  var sides = side === 'b' || side === 's' ? [side] : ['b', 's'];
  var L = ['🎯 حدانتظار من — ' + (sides.length === 1 ? CARD_SIDE_FA[side] : 'برادران و خواهران ناحیه'), '📍 ناحیه: ' + city.name];
  sides.forEach(function (sd) {
    var nm = sd === 'b' ? 'برادر' : 'خواهر', n = br[sd];
    L.push('');
    if (sides.length > 1) L.push(sd === 'b' ? '👨 برادران' : '👩 خواهران');
    L.push('🏠 تعداد حوزه‌های ' + nm + ': ' + n);
    if (!(n > 0)) { L.push('⚠️ برای این بخش حوزه‌ای ثبت نشده است؛ به ادمین بگویید.'); return; }
    CARD_KEYS.forEach(function (k) {
      L.push(TARGET_ICON[k] + ' ' + CARD_LABEL[k] + ': (' + TARGET_HINT[k] + ')',
        '   ' + TARGET_FA[months] + ': ' + cardNum_(n * coef[k] * months) + ' ' + CARD_UNIT[k]);
    });
    L.push('📨 ارسال منظم: هر ماه دست‌کم یک گزارش تاییدشده در هر بخش');
  });
  L.push('━━━━━━━━', '✅ فقط گزارش‌های تاییدشده حساب می‌شوند. عملکرد خود را از «' + MENU.MY_REPORTS + '» ببینید.');
  return L.join('\n');
}

function fallbackPrivate_(msg) {
  var chatId = msg.chat.id, tg = msg.from.id, u = getUserByTg_(tg);
  if (isActiveEmployee_(u) || isAdminTg_(tg)) { tgSend_(chatId, 'از منوی پایین انتخاب کنید:', mainMenuKb_(tg)); return; }
  if (u && u.status === 'disabled') { tgSend_(chatId, TXT.USER_DISABLED); return; }
  if (isHalfRegistered_(u)) { resumeRegistration_(chatId, tg, u); return; }
  if (u && u.status === 'pending' && u.phone) { tgSend_(chatId, TXT.REG_WAIT); return; }
  if (/^\+?[\d\s\-()۰-۹٠-٩]{7,}$/.test(msg.text.trim())) tgSend_(chatId, TXT.SEND_PHONE_BY_BUTTON, contactKb_());
  else tgSend_(chatId, TXT.WELCOME_UNREGISTERED, contactKb_());
}
function fullNameOf_(from) {
  if (!from) return '';
  return normalizeName_(((from.first_name || '') + ' ' + (from.last_name || '')).trim());
}
