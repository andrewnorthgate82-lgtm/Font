// Setup.gs — راه‌اندازی یک‌باره (setup)، توابع وبهوک، و جادوگر راه‌اندازی داخل بات (/claim ، /here ، کانال، تست، /status)

var HEADER_NOTES = {
  Settings: { key: 'نام تنظیم — دست نزنید', value: 'مقدار تنظیم (کد راه‌اندازی و آیدی گروه/کانال این‌جاست)', note: 'توضیح — اگر ردیف debug با مقدار 1 بسازید، لاگ‌های info هم در Logs نوشته می‌شوند' },
  Cities: { city_id: 'شماره شهرستان — دست نزنید', name: 'نام نمایشی شهرستان', hashtag: 'هشتگ کانال؛ با # شروع شود، بدون فاصله و پرانتز', is_active: '۱ یعنی فعال، ۰ یعنی غیرفعال', hoze_b: 'کارنامه: تعداد حوزه‌های برادر این ناحیه (حد انتظار = حوزه × ضریب)؛ خالی = عدد نظام‌نامه', hoze_s: 'کارنامه: تعداد حوزه‌های خواهر این ناحیه؛ خالی = عدد نظام‌نامه' },
  Users: { telegram_id: 'آیدی عددی تلگرام', phone: 'شماره موبایل تأییدشده', full_name: 'نام و نام‌خانوادگی', city_id: 'شماره شهرستان', status: 'pending یعنی در انتظار تایید، approved تاییدشده، rejected ردشده، disabled غیرفعال', position: 'نقش در شهرستان — همکار هنگام ثبت‌نام انتخاب می‌کند (تغییر: فهرست کشویی یا پنل /admin)؛ خواهر/برادر اکسل و «گزارش‌های من» از همین ستون است؛ مسئول فضای مجازی دکمه ارسال گزارش ندارد' },
  Whitelist: { phone: 'شماره موبایل همکار (مثل 09123456789) — همین‌جا در شیت بچسبانید', full_name: 'نام و نام‌خانوادگی', city_name: 'نام شهرستان دقیقاً مثل برگه Cities', city_id: 'اختیاری: اگر خالی باشد بات با city_name پیدا می‌کند' },
  Admins: { telegram_id: 'آیدی عددی ادمین', role: 'superadmin یا admin', is_active: '۱ یعنی فعال' },
  Instructors: { city_id: 'شماره شهرستان', name: 'نام مدرس/سخنران', name_norm: 'فرم نرمال نام برای جلوگیری از تکراری — دست نزنید' },
  Reports: { status: 'pending/approved/rejected/deleted', event_jalali: 'تاریخ برگزاری شمسی', publish_jalali: 'تاریخ درج در کانال (لحظه تایید)', resubmit_count: 'تعداد ارسال مجدد بعد از رد', submitter_position: 'نقش فرستنده در لحظه ارسال گزارش', class_sub: 'زیرشاخه: حضوری/مجازیِ توانمندسازی، بستر انتشار خلاقانه، نوع تولید، کنش مدرس (تبلیغ/پژوهش)', link: 'لینک برگزاری (مجازی) یا لینک پست (خلاقانه)؛ خالی = ندارد', form_v: '3 = فرم و اکسل نسخه ۸؛ 2 = کپشن جداگانه هر نوع (قبل از نسخه ۸)؛ خالی = گزارش خیلی قدیمی — دست نزنید', participants: 'تعداد شرکت‌کننده؛ در خلاقانه = تعداد بازدید', place: 'مکان برگزاری؛ در مجازی = بستر برگزاری؛ در کنش مدرسان = نوع کنش', audience: 'مخاطبین: عموم مردم / تجمعات میادین / یکی از مخاطبین توانمندسازی (ارکان یا اعضا)', score: 'امتیاز گزارش از ۱ تا ۵ (گروه ادمین‌ها بعد از تایید یا رد)؛ خالی = هنوز امتیاز نگرفته', score_by: 'آیدی ادمینی که امتیاز داد', notice_msg_id: 'شماره پیام وضعیت در چت همکار: «در انتظار» (دکمه‌های ویرایش/حذف) یا «تایید/رد» (امتیاز در همان پیام) — دست نزنید' },
  ReportPhotos: { file_id: 'شناسه فایل در تلگرام — دست نزنید', kind: 'نوع پیوست: photo عکس، video ویدیو، document فایل، audio صوت، voice پیام صوتی، animation گیف؛ خالی = عکس (گزارش‌های قدیمی) — دست نزنید' },
  Sessions: { state: 'قدم فعلی فرم کاربر — دست نزنید', data_json: 'داده‌های فرم نیمه‌کاره — دست نزنید' },
  Samples: { class_type: 'نوع برنامه — دست نزنید', items_json: 'محتوای نمونه (از پنل /admin ← 📚 نمونه گزارش‌ها ثبت می‌شود) — دست نزنید' },
  ClassRequests: { status: 'pending = منتظر لینک، sent = لینک فرستاده شد، rejected = رد شد', manager_codes: 'کدملی مدیران (با ویرگول)', group_msg_id: 'شماره پیام درخواست در گروه ادمین‌ها — دست نزنید', ctrl_msg_id: 'شماره پیام دکمه‌ها در گروه — دست نزنید' },
  Logs: { event: 'فقط هشدار و خطا این‌جا ثبت می‌شود؛ آمار آپدیت‌ها در کش و در ‪/status‬ است' }
};

function setup() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) setProp_('SPREADSHEET_ID', active.getId()); // از این به بعد ss_() با openById باز می‌کند
  ensureSheets_();
  seedCitiesIfEmpty_();
  var props = PropertiesService.getScriptProperties();
  var made = [];
  if (!props.getProperty('GAS_KEY')) { props.setProperty('GAS_KEY', randomSecret_()); made.push('GAS_KEY'); }
  if (!props.getProperty('TG_SECRET')) { props.setProperty('TG_SECRET', randomSecret_()); made.push('TG_SECRET'); }
  var code = ensureSetupCode_();
  ensureBackupTrigger_(); // تریگرهای بکاپ شبانه و کارهای روزانه (Automation.gs)
  bustCache_();
  Logger.log('✅ setup تمام شد. (SPREADSHEET_ID در Script Properties ذخیره شد)');
  Logger.log('این سه مقدار را الآن کپی کنید و در Cloudflare Worker (Settings ← Variables and Secrets) به‌صورت Secret بگذارید:');
  Logger.log('GAS_KEY = ' + props.getProperty('GAS_KEY') + (made.indexOf('GAS_KEY') === -1 ? '  (از قبل ساخته شده بود)' : ''));
  Logger.log('TG_SECRET = ' + props.getProperty('TG_SECRET') + (made.indexOf('TG_SECRET') === -1 ? '  (از قبل ساخته شده بود)' : ''));
  Logger.log('GAS_URL = آدرس /exec وب‌اپ (بعد از Deploy کپی می‌شود)');
  if (code) Logger.log('کد راه‌اندازی (همچنین در برگه Settings ذخیره شد) — در بات بنویسید:  /claim ' + code);
  if (!props.getProperty('BOT_TOKEN')) Logger.log('⚠️ هنوز BOT_TOKEN را در Script Properties نگذاشته‌اید.');
  if (!props.getProperty('WORKER_URL')) Logger.log('⚠️ هنوز WORKER_URL را در Script Properties نگذاشته‌اید.');
}

function ensureSheets_() {
  var book = ss_();
  Object.keys(SHEETS).forEach(function (name) {
    var sh = book.getSheetByName(name);
    if (!sh) sh = book.insertSheet(name);
    var headers = SHEETS[name];
    var first = sh.getRange(1, 1, 1, headers.length).getValues()[0];
    var needs = headers.some(function (h, i) { return String(first[i]) !== h; });
    if (needs) sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    // همه ستون‌ها (حتی برگه‌های از قبل ساخته‌شده) «متن ساده» تا ساعت 21:00، تاریخ 1405/07/23،
    // کلید نشست 123:456، شمارهٔ با صفر اول و رشته‌های شروع‌شده با = به زمان/تاریخ/عدد/فرمول تبدیل نشوند.
    sh.getRange(1, 1, sh.getMaxRows(), headers.length).setNumberFormat('@');
    sh.setFrozenRows(1);
    try { sh.setRightToLeft(true); } catch (e) { }
    var notes = HEADER_NOTES[name] || {};
    headers.forEach(function (h, i) { if (notes[h]) sh.getRange(1, i + 1).setNote(notes[h]); });
  });
  applyValidations_();
  var def = book.getSheetByName('Sheet1'); // برگهٔ پیش‌فرض خالی را پاک کن اگر هست و خالی است
  if (def && def.getLastRow() === 0) book.deleteSheet(def);
}
function applyValidations_() {
  function listRule(sheetName, col, values) {
    var sh = sheet_(sheetName);
    if (!sh) return;
    var rule = SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(true).build();
    sh.getRange(2, col, 2000, 1).setDataValidation(rule);
  }
  // ستون‌ها بر اساس ترتیب هدرهای SHEETS
  listRule('Users', 7, ['pending', 'approved', 'rejected', 'disabled']);       // status
  listRule('Users', 6, ['superadmin', 'admin', 'employee']);                    // role
  listRule('Admins', 3, ['superadmin', 'admin']);                               // role
  listRule('Reports', 7, ['draft', 'pending', 'approved', 'rejected', 'deleted']); // status
  listRule('Cities', 4, ['1', '0']);                                            // is_active
  listRule('Users', SHEETS.Users.indexOf('position') + 1, POSITION_ORDER.map(function (i) { return POSITIONS[i]; })); // نقش در شهرستان (به ترتیب نمایش)
}
function seedCitiesIfEmpty_() {
  if (readTable_('Cities').length) return;
  var rows = CITIES_SEED.map(function (c) { var h = CARD_BRANCHES_SEED[c[0]] || ['', '']; return [String(c[0]), c[1], c[2], '1', String(h[0]), String(h[1])]; });
  sheet_('Cities').getRange(2, 1, rows.length, 6).setValues(rows); // نوشتن دسته‌ای
}
function randomSecret_() {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', out = '';
  for (var i = 0; i < 32; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}
function ensureSetupCode_() {
  if (hasSuperadmin_()) return null;
  var existing = getSetting_('setup_code');
  if (existing) return existing;
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = '';
  for (var i = 0; i < 8; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
  setSetting_('setup_code', code, 'کد راه‌اندازی یک‌بارمصرف — در بات بنویسید: ‎/claim‎ کد. پس از استفاده خودکار حذف می‌شود');
  return code;
}
// ensureBackupTrigger_ و nightlyBackup از فاز ۳ در فایل Automation.gs هستند.

// ---------- وبهوک: فقط از مسیر Worker ثبت می‌شود، هرگز مستقیم به /exec ----------
function setWebhook() {
  var worker = getProp_('WORKER_URL'), secret = getProp_('TG_SECRET');
  if (!worker) throw new Error('WORKER_URL در Script Properties نیست');
  var res = tgCall_('setWebhook', {
    url: worker, secret_token: secret, drop_pending_updates: true,
    allowed_updates: ['message', 'callback_query', 'my_chat_member', 'channel_post']
  });
  Logger.log('setWebhook result: ' + JSON.stringify(res));
  Logger.log('حالا تابع checkWebhook را اجرا کنید؛ نتیجه سالم یعنی pending_update_count برابر 0 و بدون last_error_message.');
}
function checkWebhook() {
  var info = tgCall_('getWebhookInfo', {});
  Logger.log(JSON.stringify(info, null, 2));
  if (info) {
    Logger.log('url = ' + info.url);
    Logger.log('pending_update_count = ' + info.pending_update_count + '  (سالم: 0)');
    Logger.log('last_error_message = ' + (info.last_error_message || '(ندارد — سالم است)'));
  }
}
function deleteWebhook() {
  Logger.log(JSON.stringify(tgCall_('deleteWebhook', { drop_pending_updates: true })));
}

// ---------- جادوگر راه‌اندازی داخل بات ----------
function handleClaim_(msg, code) {
  var chatId = msg.chat.id, tg = msg.from.id;
  if (hasSuperadmin_()) { tgSend_(chatId, TXT.CLAIM_ALREADY); return; }
  var saved = getSetting_('setup_code');
  if (!code || !saved || code.trim() !== saved) { tgSend_(chatId, TXT.CLAIM_BAD); return; }
  var user = ensureUser_(tg, fullNameOf_(msg.from));
  updateUser_(user.user_id, tg, { status: 'approved' });
  appendRow_('Admins', { telegram_id: tg, full_name: user.full_name || fullNameOf_(msg.from), role: 'superadmin', is_active: 1, added_at: nowStr_() });
  deleteSetting_('setup_code'); // کد فقط یک‌بار
  bustCache_();
  log_('warn', 'claim', 'superadmin registered tg=' + tg, '');
  tgSend_(chatId, TXT.CLAIM_OK);
  tgSend_(chatId, TXT.SETUP_STEP1, setupBtnKb_('s1'));
}
function handleHereGroup_(msg) {
  var tg = msg.from.id;
  if (!isAdminTg_(tg)) { tgSend_(msg.chat.id, TXT.NO_ACCESS); return; }
  setSetting_('review_group_id', msg.chat.id, 'آیدی گروه بررسی ادمین‌ها');
  tgSend_(msg.chat.id, TXT.GROUP_SAVED);
  tgSend_(tg, TXT.SETUP_STEP2, setupBtnKb_('s2')); // قدم بعدی در خصوصی (اگر بات را استارت نکرده باشند، دکمه «بررسی کردم، ادامه» در خصوصی کار می‌کند)
}
// ---------- 🗂 تاپیک هر بخش در گروه ادمین‌ها ----------
// در گروهِ دارای Topics، داخل هر تاپیک دستور /topic را بفرستید و بخشی را که باید آن‌جا بیاید انتخاب کنید.
// /topic در تاپیک اصلی (General) ← آن بخش به تاپیک اصلی برمی‌گردد.
function topicName_(thread) { return num_(thread) ? 'تاپیک #' + num_(thread) : 'تاپیک اصلی'; }
function topicsStatusText_() {
  return GROUP_TOPICS.map(function (t) { return '• ' + t[1] + ' ← ' + topicName_(groupThread_(t[0])); }).join('\n');
}
function topicKb_() {
  return ikb_(GROUP_TOPICS.map(function (t) { return [btn_(t[1], 'gt:' + t[0])]; }));
}
function handleTopicCommand_(msg) {
  var chatId = msg.chat.id, tg = msg.from && msg.from.id;
  if (!isAdminTg_(tg)) { tgSend_(chatId, TXT.NO_ACCESS); return; }
  if (String(chatId) !== String(getSettingNum_('review_group_id'))) { tgSend_(chatId, '⚠️ این گروه، گروه بررسی ثبت‌شده نیست. اول در همین گروه /here بفرستید.'); return; }
  var here = msg.is_topic_message ? num_(msg.message_thread_id) : 0;
  tgSend_(chatId, '🗂 کدام بخش در «' + topicName_(here) + '» (همین‌جا) بیاید؟\n\nوضعیت فعلی:\n' + topicsStatusText_() +
    (msg.chat.is_forum ? '' : '\n\nℹ️ Topics این گروه روشن نیست؛ همه بخش‌ها در خود گروه می‌آیند.'), topicKb_());
}
function handleTopicCb_(cb, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id, kind = data.slice(3);
  var t = GROUP_TOPICS.filter(function (x) { return x[0] === kind; })[0];
  if (!isAdminTg_(tg)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  if (!t || String(chatId) !== String(getSettingNum_('review_group_id'))) { tgAnswerCb_(cb.id, 'این دکمه دیگر فعال نیست.', true); return; }
  var here = cb.message.is_topic_message ? num_(cb.message.message_thread_id) : 0;
  setSetting_('topic_' + kind, here, 'تاپیک گروه ادمین‌ها برای «' + t[1] + '» (0 = تاپیک اصلی)');
  log_('info', 'topic', kind + '=' + here, '');
  tgAnswerCb_(cb.id, '✅ ' + t[1] + ' ← ' + topicName_(here));
  tgEdit_(chatId, cb.message.message_id, '✅ از این به بعد «' + t[1] + '» در ' + (here ? 'همین تاپیک' : 'تاپیک اصلی') + ' می‌آید.\n\nوضعیت فعلی:\n' + topicsStatusText_() +
    '\n\nبرای بخش دیگر، دکمه‌اش را بزنید یا در تاپیک دیگری /topic بفرستید.', topicKb_());
}

function handleChannelForward_(msg) {
  var chatId = msg.chat.id, tg = msg.from.id;
  if (!isAdminTg_(tg)) return; // فقط ادمین در حال راه‌اندازی
  var session = getSession_(chatId, tg);
  if (session.state === 'adm:addChannel') { // پنل ← 📡 کانال‌ها ← افزودن کانال (انتشار همزمان)
    var ext = channelFromForward_(msg);
    if (!ext || !isSuperTg_(tg)) { tgSend_(chatId, TXT.CHANNEL_FORWARD_BAD); return; }
    addExtraChannel_(chatId, tg, ext.id, ext.title);
    return;
  }
  var inSetup = getSetting_('setup_done') !== '1';           // هنوز راه‌اندازی اولیه تمام نشده
  var explicitChange = session.state === 'setup:channel';    // دستور صریح /setchannel (فقط سوپرادمین)
  if (!inSetup && !explicitChange) {
    tgSend_(chatId, 'ℹ️ کانال قبلاً تنظیم شده و بدون دستور تغییر نمی‌کند.\nاگر سوپرادمین هستید و می‌خواهید کانال را عوض کنید، اول بنویسید:\n/setchannel\nبعد یک پست از کانال جدید فوروارد کنید.');
    return;
  }
  var found = channelFromForward_(msg);
  if (!found) {
    if (!getSettingNum_('channel_id') || explicitChange) tgSend_(chatId, TXT.CHANNEL_FORWARD_BAD);
    return;
  }
  setSetting_('channel_id', found.id, 'آیدی کانال انتشار');
  setSetting_('channel_title', found.title, 'نام کانال انتشار');
  tgSend_(chatId, '✅ کانال «' + (found.title || 'کانال') + '» ذخیره شد.');
  if (explicitChange) {
    clearSession_(chatId, tg);
    tgSend_(chatId, 'از این به بعد گزارش‌های تاییدشده در همین کانال منتشر می‌شوند.', mainMenuKb_(tg));
    return;
  }
  tgSend_(chatId, TXT.SETUP_STEP3, setupBtnKb_('st', '✅ تست کامل راه‌اندازی'));
}
function testSendDelete_(chatId, label, fixHint) {
  var m = tgSend_(chatId, '🤖 پیام آزمایشی راه‌اندازی بات نسرا (حذف می‌شود)');
  if (!m) return '❌ ' + label + ': بات نتوانست پیام بفرستد. راه‌حل: ' + fixHint;
  if (!tgDelete_(chatId, m.message_id)) {
    return '⚠️ ' + label + ': پیام ارسال شد ولی حذف نشد؛ اجازه «حذف پیام» را به بات بدهید (پیام آزمایشی را دستی حذف کنید).';
  }
  return '✅ ' + label + ': ارسال و حذف پیام آزمایشی موفق بود.';
}
function handleSetupCb_(cb, data) {
  var tg = cb.from.id, chatId = cb.message.chat.id;
  if (!isAdminTg_(tg)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  if (data === 's1') {
    if (getSettingNum_('review_group_id')) { tgAnswerCb_(cb.id, 'گروه بررسی ذخیره شده است ✅'); tgSend_(chatId, TXT.SETUP_STEP2, setupBtnKb_('s2')); }
    else tgAnswerCb_(cb.id, 'هنوز گروه ذخیره نشده: بات را به گروه بررسی اضافه و ادمین کنید و در همان گروه /here بفرستید.', true);
    return;
  }
  if (data === 's2') {
    if (getSettingNum_('channel_id')) { tgAnswerCb_(cb.id, 'کانال ذخیره شده است ✅'); tgSend_(chatId, TXT.SETUP_STEP3, setupBtnKb_('st', '✅ تست کامل راه‌اندازی')); }
    else tgAnswerCb_(cb.id, 'هنوز کانال ذخیره نشده: بات را در کانال ادمین کنید و یک پست کانال را اینجا فوروارد کنید.', true);
    return;
  }
  if (data === 'st') {
    tgAnswerCb_(cb.id, 'در حال تست…');
    var groupId = getSettingNum_('review_group_id'), channelId = getSettingNum_('channel_id');
    var lines = ['نتیجه تست راه‌اندازی:'], ok = true, r;
    if (groupId) {
      r = testSendDelete_(groupId, 'گروه بررسی', 'بات را به گروه اضافه کنید، ادمین گروهش کنید و دوباره در گروه /here بفرستید.');
      lines.push(r); ok = ok && r.indexOf('✅') === 0;
    } else { lines.push('❌ گروه بررسی ثبت نشده است؛ بات را به گروه اضافه و ادمین کنید و در گروه /here بفرستید.'); ok = false; }
    if (channelId) {
      r = testSendDelete_(channelId, 'کانال انتشار', 'در کانال، بات را از بخش مدیران (Administrators) ادمین کنید و اجازه‌های ارسال، ویرایش و حذف پیام را روشن کنید؛ بعد یک پست کانال را دوباره اینجا فوروارد کنید.');
      lines.push(r); ok = ok && r.indexOf('✅') === 0;
    } else { lines.push('❌ کانال ثبت نشده است؛ بات را در کانال ادمین کنید و یک پست کانال را اینجا فوروارد کنید.'); ok = false; }
    tgSend_(chatId, lines.join('\n'));
    if (ok) { setSetting_('setup_done', '1', 'راه‌اندازی کامل شده است'); tgSend_(chatId, TXT.SETUP_DONE, mainMenuKb_(chatId)); }
  }
}
function handleStatus_(msg) {
  var tg = msg.from.id;
  if (!isAdminTg_(tg)) { tgSend_(msg.chat.id, TXT.NO_ACCESS); return; }
  var groupId = getSettingNum_('review_group_id'), channelId = getSettingNum_('channel_id');
  function probe(id) {
    if (!id) return 'ثبت نشده ❌';
    var c = tgGetChat_(id);
    return c ? 'متصل ✅ «' + (c.title || '') + '»' : 'ثبت شده ولی در دسترس نیست ⚠️ (بات باید در گروه/کانال عضو و ادمین بماند)';
  }
  var approved = readTable_('Users').filter(function (u) { return u.status === 'approved'; }).length;
  var st = getExecStats24h_();
  tgSend_(msg.chat.id,
    '📊 وضعیت سیستم\n' +
    '• سوپرادمین ثبت شده: ' + (hasSuperadmin_() ? 'بله ✅' : 'خیر ❌ (حالت راه‌اندازی)') + '\n' +
    '• گروه بررسی: ' + probe(groupId) + '\n' +
    '• کانال انتشار: ' + probe(channelId) + '\n' +
    extraChannels_().map(function (c) { return '• کانال اضافه: ' + probe(num_(c.id)) + '\n'; }).join('') +
    '• شهرستان‌های فعال: ' + getCities_().length + '\n' +
    '• کاربران تاییدشده: ' + approved + '\n' +
    '• گزارش‌های در انتظار بررسی: ' + countReports_('pending') + '\n' +
    '• گزارش‌های تاییدشده: ' + countReports_('approved') + '\n' +
    '• آپدیت‌های پردازش‌شده امروز: ' + st.updatesToday + '\n' +
    '• زمان اجرای آپدیت (۲۴ ساعت اخیر): میانگین ' + st.avgSec + ' ثانیه — بیشترین ' + st.maxSec + ' ثانیه (سقف هر اجرا ۶ دقیقه)\n' +
    '• تایم‌اوت قفل در ۲۴ ساعت اخیر: ' + st.lockTimeouts + ' (ورکر خودش دوباره تلاش می‌کند)\n' +
    '• برآورد تماس‌های امروز به تلگرام (سقف رایگان گوگل حدود ۲۰٬۰۰۰ در روز): ' + fetchCountToday_() + '\n' +
    '• آخرین بکاپ: ' + (getSetting_('last_backup_at') || '— هنوز گرفته نشده (در ویرایشگر یک بار installPhase3 را Run کنید)') + '\n' +
    '• بکاپ شبانه و کارهای روزانه: ' + (triggerStatus_().backup && triggerStatus_().daily ? 'فعال ✅' : 'کامل نصب نشده ⚠️ (installPhase3)') + '\n' +
    '• 🔒 ارسال گزارش: ' + lockStatusLine_() + '\n' +
    '• 🗂 تاپیک‌های گروه ادمین‌ها (تنظیم: /topic در هر تاپیک):\n' + topicsStatusText_().replace(/^• /gm, '   ') + '\n' +
    liveVersionText_() + '\n' +
    'برای سلامت وبهوک در ویرایشگر Apps Script تابع checkWebhook را Run کنید.');
}
// نسخه کدی که بات «واقعاً» با آن کار می‌کند (Deploy شده). checkInstall در ویرایشگر کد ذخیره‌شده را می‌سنجد؛
// این سطر در /status همان بررسی را روی نسخه منتشرشده انجام می‌دهد ← اگر فایل‌ها را چسبانده‌اید ولی New version نزده‌اید، این‌جا معلوم می‌شود.
var CODE_VERSION = 'نسخه ۱۶ — پیام همگانی با پیوست';
function liveVersionText_() {
  var p = installProblems_();
  return '• نسخه کد در حال اجرا: ' + CODE_VERSION + '\n' + (p.length
    ? '• ⚠️ نسخه منتشرشده کامل نیست (' + p.length + ' مورد):\n' + p.slice(0, 4).join('\n') + '\nفایل(ها) را کامل بچسبانید و Deploy ← Manage deployments ← ✏️ ← New version ← Deploy بزنید.'
    : '• همه ' + INSTALL_MARKERS.length + ' فایل نسخه منتشرشده کامل و تازه‌اند ✅');
}

// ---------- بررسی نصب: کدام فایل جا افتاده، ناقص چسبانده شده یا هنوز نسخه قدیمی است ----------
// فقط از typeof استفاده می‌کند تا حتی وقتی فایلی کلاً نیست، خودش خطا ندهد. Run ← checkInstall
var INSTALL_MARKERS = [
  ['BellMeet', ['bellCb_', 'bellText_', 'bellFree_', 'bellSubmit_', 'bellDailyJobs']],
  ['Config', ['getProp_', 'normalizeName_', 'instructorNameIssue_', 'SUBJECT_SUGGESTIONS', 'canSubmitReports_', 'positionButtons_', 'TXT', 'CFG', 'SHEETS', 'MENU', 'featureAllowed_', 'submitLockedFor_', 'lockStatusLine_', 'PERM_KEYS', 'isManager_', 'permKeysFor_', 'DISTRICT_POSITIONS']],
  ['Caption', ['buildCaption_', 'buildCaptionV2_', 'buildCaptionV1_', 'typeFlow_', 'typeFlowV2_', 'CLASS_SUBS', 'TARGET_TYPES', 'EMPOWER_AUDIENCES', 'EMPOWER_ARKAN', 'empowerKindOf_', 'TEACHER_ACTS', 'audienceOptions_', 'audienceOf_', 'retypePatch_', 'targetOf_', 'empowerOrgOf_']],
  ['Db', ['ss_', 'readTable_', 'appendRow_', 'getSession_', 'getReportMedia_']],
  ['Jalali', ['monthTag_', 'todayJalali_']],
  ['Telegram', ['doPost', 'tgCall_', 'mainMenuKb_', 'routeCallback_', 'mediaSendPlan_', 'featureBlocked_', 'setTgContext_', 'withThread_', 'groupThread_', 'migrateReviewGroup_', 'forgetTopic_', 'GROUP_TOPICS']], // مسیر rq: (ارسال دوباره) را runTests نمی‌بیند؛ حتماً نسخه تازه بچسبانید
  ['Registration', ['menuMyReports_', 'menuMyTeachers_', 'handleRoleCb_', 'myReportText_', 'mySidesRow_', 'menuMyTarget_', 'targetText_', 'handleTargetCb_', 'handleDistrictsCb_', 'handleMembersCb_', 'districtMembersText_']],
  ['ReportForm', ['startReport_', 'showStep_', 'resetTypeFields_', 'handleFormMedia_', 'targetRows_', 'handlePendingCb_', 'formDataFromReport_', 'withdrawReviewMsgs_']],
  ['Review', ['publishReport_', 'sendReportToReview_', 'scoreKb_', 'resendForReview_', 'decidedKb_', 'reconsiderReport_', 'deleteChannelPosts_', 'stripPendingBtns_', 'staleReviewMsg_']],
  ['Admin', ['handleBroadcastMedia_', 'broadcastPreview_', 'handleAdminCb_', 'reportEditFields_', 'handleSampleCb_', 'extraChannels_', 'monthScores_', 'showCityRoles_', 'handleSpanCb_', 'handleCardCb_', 'teachersMenuKb_', 'handleActiveTeachersCb_', 'handleTopTeachersCb_', 'topMonthKb_', 'handleAccessCb_', 'showLockPanel_', 'accessNotifyText_']],
  ['Automation', ['broadcastSend_', 'tgSendPayloadQuiet_', 'installPhase4', 'excelSheets_', 'excelAudience_', 'dailyJobs', 'nightlyBackup', 'sideQuality_', 'sendStaffExcel_', 'makeSpan_', 'cardResult_', 'cardKey_', 'teacherActivity_', 'sendActiveExcel_', 'topTeachers_', 'topWeight_', 'sendTopExcel_', 'topSpan_']],
  ['Setup', ['setup', 'ensureSheets_', 'setWebhook', 'liveVersionText_', 'handleTopicCommand_', 'handleTopicCb_', 'topicsStatusText_']],
  ['Skyroom', ['menuSkyroom_', 'handleSkyCb_', 'handleSkyText_', 'handleSkyGroupText_', 'skyRequestText_', 'nationalCodeValid_', 'SKY_ADMIN_ID']],
  ['Tests', ['runTests']]
];
// تغییرهایی که تابع تازه‌ای نساخته‌اند (فقط داخل تابع یا ثابت قبلی‌اند): [فایل، نام تابع/ثابت، تکه‌ای که در نسخه تازه هست]
var INSTALL_CONTENT = [
  ['Tests', 'runTests', 'پشتیبانی پیوست پیام همگانی'], ['Automation', 'broadcastSend_', 'sendVoice'], ['Automation', 'processBroadcastQueue', 'broadcastSend_'], ['Admin', 'handleBroadcastMedia_', 'media_group_id'], ['Telegram', 'routePrivateMessage_', 'handleBroadcastMedia_'],
  ['Tests', 'runTests', 'فرم بدون عنوان'], ['BellMeet', 'bellShow_', 'bm:today'], ['BellMeet', 'bellSubmit_', 'کلاس جدید امروز'], ['Telegram', 'routePrivateMessage_', 'منوی شما به‌روز شد'],
  ['Config', 'MENU', 'درخواست کلاس'], ['Config', 'SHEETS', 'duration_minutes'], ['Telegram', 'routeCallback_', 'bellCb_'], ['Automation', 'ensureAutomationTriggers_', 'bellDailyJobs'], ['BellMeet', 'bellSubmit_', 'bellFree_'],
  ['Config', 'MENU', 'MY_TARGET'], ['Config', 'TXT', 'ASK_TARGET'], ['Config', 'MENU', 'SKYROOM'], ['Config', 'SHEETS', 'ClassRequests'],
  ['Caption', 'formFlow_', 'target'],
  ['Telegram', 'routeCallback_', "'mt:'"], ['Telegram', 'mainMenuKb_', 'MY_TARGET'],
  ['Telegram', 'routeCallback_', "'sk:'"], ['Telegram', 'mainMenuKb_', 'SKYROOM'], ['Telegram', 'routePrivateMessage_', 'handleSkyText_'], ['Telegram', 'routeGroupMessage_', 'handleSkyGroupText_'],
  ['Telegram', 'routeCallback_', '|rv|ry|rn'], ['Admin', 'reportCardKb_', 'A:rz:'], ['Admin', 'deletePublishedReport_', 'deleteChannelPosts_'], ['Config', 'CFG', 'اسکای روم قابل قبول'],
  ['Admin', 'reportSummaryLines_', 'audienceText_'], ['Admin', 'reportPatchFor_', 'retypePatch_'], ['Admin', 'monthScores_', 'SCORE_TYPES'],
  ['ReportForm', 'handleFormCb_', "'au'"], ['ReportForm', 'showStep_', 'actOptions_'], ['ReportForm', 'submitReport_', 'audienceOf_'],
  ['Config', 'CFG', 'کنش مدرسان'], ['Config', 'TXT', 'ASK_EMPOWER_AUD'], ['Registration', 'sideReportStats_', 'acts'], ['Automation', 'xlsxBook_', 'sh.color'], ['Automation', 'teacherActivity_', 'k: 0'],
  ['Automation', 'cardActuals_', 'cardKey_('],
  ['ReportForm', 'submitReport_', 'pendingKb_'], ['ReportForm', 'startReport_', 'submitLockedFor_'], ['ReportForm', 'handleFormCb_', 'submitLockedFor_'],
  ['Telegram', 'mainMenuKb_', 'featureAllowed_'], ['Telegram', 'routeCallback_', 'CB_FEATURE'], ['Admin', 'adminPanelKb_', 'A:q'], ['Admin', 'handleAdminText_', 'adm:lockMsg'],
  ['Registration', 'sendNoReportRole_', 'noReportRoleText_'], ['Automation', 'reminderTargets_', 'submitLockedFor_'], ['Setup', 'handleStatus_', 'lockStatusLine_'], ['Telegram', 'routeCallback_', 'handlePendingCb_'], ['Review', 'handleReviewCb_', 'stripPendingBtns_'],
  ['Telegram', 'routeCallback_', 'handleDistrictsCb_'], ['Telegram', 'mainMenuKb_', 'DISTRICTS'], ['Registration', 'rolesKb_', 'SELF_POSITIONS'],
  ['Admin', 'setUserPosition_', 'MANAGER_ROLE'], ['Automation', 'sendStaffExcel_', 'DISTRICT_POSITIONS'],
  ['Caption', 'buildCaption_', "'💢 نام عملیات', f.operation_name || 'ندارد')]);"], ['ReportForm', 'submitReport_', "place: has('act')"], ['Automation', 'excelSheets_', 'EMPOWER_ORG_XL'],
  ['Review', 'sendReportToReview_', "groupThread_('review')"], ['Registration', 'submitRegistration_', "groupThread_('join')"], ['Skyroom', 'submitSkyRequest_', "groupThread_('sky')"],
  ['Automation', 'pendingAlert_', "groupThread_('review')"], ['Telegram', 'routeGroupMessage_', '/topic'], ['Telegram', 'routeCallback_', "'gt:'"], ['Setup', 'handleStatus_', 'topicsStatusText_'], ['Automation', 'teacherActivity_', 'e.sSum'], ['Admin', 'handleAdminCb_', 'handleTopTeachersCb_'], ['Admin', 'teachersMenuKb_', 'A:tb'],
  ['Admin', 'handleTopTeachersCb_', 'حجم فعالیت ۳۰'], ['Automation', 'TOP_PARTS', '[\"reach\",\"اثرگذاری\",40]'], ['Automation', 'topTeachers_', 'TOP_PARTS[2][2]'], ['Tests', 'runTests', 'حجم ۳۰، کیفیت ۱۰، اثرگذاری ۴۰'], ['Admin', 'topSpanKb_', 'A:tf:0'], ['Admin', 'handleAdminCb_', "p === 'tf'"], ['Automation', 'teacherActivity_', 'S.rolling'], ['Automation', 'sendTopExcel_', 'topSpan_'], ['Config', 'isProvinceMedia_', 'PROVINCE_MEDIA_POS'], ['Config', 'PROVINCE_CITY', 'ستاد استان'], ['Db', 'getCityById_', 'PROVINCE_CITY_ID'], ['Registration', 'handleRoleCb_', 'PROVINCE_CITY_ID'], ['Caption', 'formFlow_', 'provinceMediaReport_'], ['Caption', 'buildCaption_', 'provinceMediaReport_'], ['ReportForm', 'startReport_', 'PROVINCE_CITY_ID'], ['ReportForm', 'handleFormCb_', 'provinceMediaReport_'], ['Admin', 'monthStatsText_', 'PROVINCE_CITY'], ['Automation', 'excelSheets_', 'PROVINCE_CITY_ID'], ['Tests', 'runTests', '۴۴)']
];
function installProblems_() {
  var g = (typeof globalThis !== 'undefined') ? globalThis : (function () { return this; })();
  var out = [], bad = {};
  INSTALL_MARKERS.forEach(function (m) {
    var miss = m[1].filter(function (n) { return typeof g[n] === 'undefined'; });
    if (miss.length) { bad[m[0]] = 1; out.push('❌ فایل ' + m[0] + (miss.length === m[1].length ? ' پیدا نشد (یا کامل جا افتاده)' : ' ناقص یا نسخه قدیمی است') + ' — نبود: ' + miss.join('، ')); }
  });
  INSTALL_CONTENT.forEach(function (c) {
    if (bad[c[0]]) return; // همین فایل بالاتر گزارش شده
    var v = g[c[1]], src = '';
    try { src = typeof v === 'function' ? String(v) : JSON.stringify(v) || ''; } catch (e) { src = ''; }
    if (src.indexOf(c[2]) === -1) { bad[c[0]] = 1; out.push('❌ فایل ' + c[0] + ' نسخه قدیمی است (' + c[1] + ' هنوز تغییر تازه را ندارد) — نسخه کامل تازه را بچسبان.'); }
  });
  return out;
}
function checkInstall() {
  var p = installProblems_();
  if (!p.length) { Logger.log('✅ همه ' + INSTALL_MARKERS.length + ' فایل کامل و نسخه تازه‌اند.'); return true; }
  Logger.log(p.join('\n'));
  Logger.log('راه حل: فایل(های) بالا را باز کن ← Ctrl+A ← Delete ← نسخه کامل را بچسبان ← 💾 ← دوباره Run.\n' +
    'نکته: فایل باید از نوع Script باشد (کنار نامش .gs)، نه HTML؛ و اسمش دقیقاً همین باشد.');
  return false;
}
