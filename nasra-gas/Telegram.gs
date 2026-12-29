// Telegram.gs — کلاینت Telegram API (فقط UrlFetchApp)، کیبوردها، doPost/doGet و مسیریاب آپدیت‌ها
// فاز ۲: دستور /admin و همه دکمه‌های «A:» به Admin.gs می‌روند.
// امنیت: doPost فقط وقتی پردازش می‌کند که ?key= برابر GAS_KEY در Script Properties باشد (Worker این کلید را می‌فرستد).

// ---------- تاپیک‌های گروه ادمین‌ها (Topics) ----------
// هر پیامِ ارسالی به گروهی که آپدیت فعلی از تاپیکی از آن آمده، در همان تاپیک می‌رود (پاسخ دکمه‌ها و پیام‌های تاییدی).
// پیام‌های تازه هر بخش (بررسی گزارش‌ها، درخواست عضویت، کلاس آنلاین) با groupThread_ به تاپیک همان بخش می‌روند
// (Settings: topic_review / topic_join / topic_sky ؛ 0 یا خالی = تاپیک اصلی General). تنظیم: در هر تاپیک دستور /topic
var TG_CTX = { chat: '', thread: 0 };
var THREAD_METHODS = { sendMessage: 1, sendPhoto: 1, sendVideo: 1, sendAnimation: 1, sendDocument: 1, sendAudio: 1, sendVoice: 1, sendMediaGroup: 1, copyMessage: 1, forwardMessage: 1 };
var GROUP_TOPICS = [['review', '📝 بررسی گزارش‌ها و یادآوری‌ها'], ['join', '👤 درخواست‌های عضویت'], ['sky', '🖥 درخواست‌های کلاس آنلاین']];
function setTgContext_(msg) {
  TG_CTX = msg && msg.chat && msg.is_topic_message && num_(msg.message_thread_id) ? { chat: String(msg.chat.id), thread: num_(msg.message_thread_id) } : { chat: '', thread: 0 };
}
function groupThread_(kind) { return num_(getSetting_('topic_' + kind)); } // 0 = تاپیک اصلی
// message_thread_id: عدد صریح ← همان (0 = تاپیک اصلی) ؛ نبودنش ← تاپیک آپدیت فعلی اگر همان گروه باشد
function withThread_(method, payload) {
  if (!THREAD_METHODS[method] || !payload || payload.chat_id === undefined) return payload;
  var p = {}, k;
  for (k in payload) if (payload.hasOwnProperty(k)) p[k] = payload[k];
  if (p.message_thread_id === undefined && TG_CTX.thread && String(p.chat_id) === TG_CTX.chat) p.message_thread_id = TG_CTX.thread;
  if (!num_(p.message_thread_id)) delete p.message_thread_id;
  return p;
}

function tgCall_(method, payload, _tried) {
  var token = getProp_('BOT_TOKEN');
  if (!token) throw new Error('BOT_TOKEN در Script Properties تنظیم نشده است');
  payload = withThread_(method, payload);
  bumpFetchCounter_();
  var res;
  try {
    res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
      method: 'post', contentType: 'application/json',
      payload: JSON.stringify(payload || {}), muteHttpExceptions: true
    });
  } catch (e) { // خطای شبکه: یک بار دیگر تلاش کن؛ در شکست دوم null برگردان (نه پرتاب خطا)
    if (!_tried) { Utilities.sleep(1000); return tgCall_(method, payload, true); }
    log_('error', 'telegram:' + method, 'network: ' + (e && e.message), '');
    return null;
  }
  var body = {};
  try { body = JSON.parse(res.getContentText()); } catch (e) { }
  if (res.getResponseCode() === 429 && !_tried) { // محدودیت نرخ تلگرام
    var wait = (body.parameters && body.parameters.retry_after) ? body.parameters.retry_after : 1;
    Utilities.sleep(Math.min(wait, 10) * 1000);
    return tgCall_(method, payload, true);
  }
  if (!body.ok) {
    var desc = String(body.description || res.getResponseCode()), mig = body.parameters && body.parameters.migrate_to_chat_id, q, k;
    if (payload && payload.message_thread_id && /thread|topic/i.test(desc)) { // تاپیک پاک یا بسته شده ← تاپیک اصلی
      log_('warn', 'telegram:' + method, 'topic ' + payload.message_thread_id + ': ' + desc + ' ← تاپیک اصلی', '');
      forgetTopic_(payload.chat_id, payload.message_thread_id);
      q = {}; for (k in payload) if (payload.hasOwnProperty(k)) q[k] = payload[k];
      q.message_thread_id = 0;
      return tgCall_(method, q, _tried);
    }
    if (mig && THREAD_METHODS[method] && payload && String(payload.chat_id) === String(getSettingNum_('review_group_id'))) { // گروه به سوپرگروه ارتقا یافت (مثلاً با روشن کردن Topics) ؛ فقط ارسال تازه، نه ویرایش پیام قدیمی
      migrateReviewGroup_(payload.chat_id, mig);
      q = {}; for (k in payload) if (payload.hasOwnProperty(k)) q[k] = payload[k];
      q.chat_id = mig;
      return tgCall_(method, q, _tried);
    }
    log_('error', 'telegram:' + method, desc, '');
    return null;
  }
  return body.result;
}
// تاپیکی که پاک شده ← آن بخش از این به بعد در تاپیک اصلی
function forgetTopic_(chatId, thread) {
  if (String(chatId) !== String(getSettingNum_('review_group_id'))) return;
  GROUP_TOPICS.forEach(function (t) { if (groupThread_(t[0]) === num_(thread)) setSetting_('topic_' + t[0], 0, 'تاپیک گروه ادمین‌ها برای «' + t[1] + '» (0 = تاپیک اصلی)'); });
}
function migrateReviewGroup_(oldId, newId) {
  if (String(oldId) !== String(getSettingNum_('review_group_id')) || !newId) return;
  setSetting_('review_group_id', newId, 'آیدی گروه بررسی ادمین‌ها');
  log_('warn', 'group-migrated', oldId + ' → ' + newId, '');
}
function bumpFetchCounter_() { // برآورد مصرف روزانه UrlFetch برای /status
  try {
    var day = Utilities.formatDate(new Date(), 'Asia/Tehran', 'yyyy-MM-dd'), key = 'fetch_' + day;
    var n = num_(cache_().get(key)) + 1;
    cache_().put(key, String(n), 21600); // سقف انقضای CacheService شش ساعت است
  } catch (e) { }
}
function fetchCountToday_() {
  try {
    var day = Utilities.formatDate(new Date(), 'Asia/Tehran', 'yyyy-MM-dd');
    return num_(cache_().get('fetch_' + day));
  } catch (e) { return 0; }
}
// thread (اختیاری): تاپیک گروه (groupThread_)؛ بدون آن ← تاپیک آپدیت فعلی (یا بدون تاپیک)
function tgSend_(chatId, text, replyMarkup, thread) {
  var p = { chat_id: chatId, text: text }; // parse_mode فرستاده نمی‌شود: متن خام
  if (replyMarkup) p.reply_markup = replyMarkup;
  if (thread !== undefined) p.message_thread_id = num_(thread);
  return tgCall_('sendMessage', p);
}
function tgEdit_(chatId, messageId, text, replyMarkup) {
  var p = { chat_id: chatId, message_id: messageId, text: text };
  // برای حذف دکمه‌ها null را به کیبورد خالی تبدیل کن (تلگرام null را قابل اعتماد حذف نمی‌کند)
  if (replyMarkup !== undefined) p.reply_markup = (replyMarkup === null ? { inline_keyboard: [] } : replyMarkup);
  return tgCall_('editMessageText', p);
}
function tgEditMarkup_(chatId, messageId, replyMarkup) {
  return tgCall_('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: replyMarkup });
}
function tgDelete_(chatId, messageId) {
  return tgCall_('deleteMessage', { chat_id: chatId, message_id: messageId });
}
function tgAnswerCb_(cbId, text, alert) {
  return tgCall_('answerCallbackQuery', { callback_query_id: cbId, text: text || '', show_alert: !!alert });
}
// ---------- ارسال پیوست‌های گزارش (عکس، ویدیو، فایل، صوت…) ----------
// قانون تلگرام: در یک آلبوم عکس و ویدیو با هم می‌آیند؛ فایل‌ها فقط با فایل؛ صوت‌ها فقط با صوت؛ گیف و پیام صوتی آلبوم نمی‌شوند.
// sendMediaGroup فقط ۲ تا ۱۰ مورد می‌پذیرد؛ گروه تک‌موردی با sendPhoto/sendVideo/… فرستاده می‌شود.
var MEDIA_SEND = { photo: 'sendPhoto', video: 'sendVideo', animation: 'sendAnimation', document: 'sendDocument', audio: 'sendAudio', voice: 'sendVoice' };
function mediaKind_(item) { var k = String((item && item.kind) || ''); return MEDIA_SEND[k] ? k : 'photo'; } // ردیف قدیمی بدون نوع = عکس
// ترتیب پیام‌ها: آلبوم عکس/ویدیو ← آلبوم فایل‌ها ← آلبوم صوت‌ها ← گیف/پیام صوتی تکی. کپشن روی اولین مورد اولین پیام.
function mediaSendPlan_(items) {
  var visual = [], docs = [], audios = [], singles = [], plan = [];
  (items || []).forEach(function (it) {
    var k = mediaKind_(it);
    if (k === 'photo' || k === 'video') visual.push(it);
    else if (k === 'document') docs.push(it);
    else if (k === 'audio') audios.push(it);
    else singles.push(it);
  });
  [visual, docs, audios].forEach(function (g) {
    for (var i = 0; i < g.length; i += 10) {
      var part = g.slice(i, i + 10);
      plan.push(part.length === 1 ? { method: MEDIA_SEND[mediaKind_(part[0])], items: part } : { method: 'sendMediaGroup', items: part });
    }
  });
  singles.forEach(function (it) { plan.push({ method: MEDIA_SEND[mediaKind_(it)], items: [it] }); });
  return plan;
}
// خروجی: آرایه پیام‌های فرستاده‌شده (اولی همان پیام کپشن‌دار است) یا null. اگر وسط کار یکی ناموفق شود،
// پیام‌های فرستاده‌شده پاک می‌شوند تا پست نصفه در کانال/گروه نماند.
function tgSendAlbum_(chatId, items, caption, thread) {
  var plan = mediaSendPlan_(items), out = [];
  if (!plan.length) return null;
  for (var s = 0; s < plan.length; s++) {
    var x = plan[s], cap = s === 0 ? caption : '', res;
    if (x.method === 'sendMediaGroup') {
      var g = { chat_id: chatId, media: x.items.map(function (it, i) {
        var m = { type: mediaKind_(it), media: String(it.file_id) };
        if (i === 0 && cap) m.caption = cap;
        return m;
      }) };
      if (thread !== undefined) g.message_thread_id = num_(thread);
      res = tgCall_('sendMediaGroup', g);
    } else {
      var k = mediaKind_(x.items[0]), p = { chat_id: chatId };
      if (thread !== undefined) p.message_thread_id = num_(thread);
      p[k] = String(x.items[0].file_id);
      if (cap) p.caption = cap;
      var one = tgCall_(x.method, p);
      res = one ? [one] : null;
    }
    if (!res) { out.forEach(function (m) { tgDelete_(chatId, m.message_id); }); return null; }
    out = out.concat(res);
  }
  return out;
}
function tgGetChat_(chatId) { return tgCall_('getChat', { chat_id: chatId }); }

// ---------- کیبوردها ----------
function btn_(text, data) { return { text: text, callback_data: data }; }
function ikb_(rows) { return { inline_keyboard: rows }; }
function paginate_(items, page, per) {
  var total = Math.max(1, Math.ceil(items.length / per));
  page = Math.max(0, Math.min(page, total - 1));
  return { chunk: items.slice(page * per, (page + 1) * per), page: page, total: total };
}
function citiesKb_(prefix, page) {
  var p = paginate_(getCities_(), page || 0, CFG.CITIES_PER_PAGE), rows = [], row = [];
  p.chunk.forEach(function (c) {
    row.push(btn_(c.name, prefix + ':' + c.city_id));
    if (row.length === 2) { rows.push(row); row = []; }
  });
  if (row.length) rows.push(row);
  var nav = [];
  if (p.page > 0) nav.push(btn_('⬅️ قبلی', 'pg:' + prefix + ':' + (p.page - 1)));
  if (p.page < p.total - 1) nav.push(btn_('بعدی ➡️', 'pg:' + prefix + ':' + (p.page + 1)));
  if (nav.length) rows.push(nav);
  rows.push([btn_('❌ انصراف', 'cx')]);
  return ikb_(rows);
}
function contactKb_() {
  return { keyboard: [[{ text: '📱 ارسال شماره من', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true };
}
// منوی پایین طبق «🔐 دسترسی نقش‌ها»: امکانِ بسته‌شده برای نقش همکار، در منویش نمی‌آید
// (تنظیم اولیه: «مسئول فضای مجازی» دکمه «ارسال گزارش» ندارد و همان چیدمان قبلی را می‌بیند)
var MENU_FEATURE = { NEW_REPORT: 'report', SAMPLES: 'samples', MY_REPORTS: 'myreports', MY_TEACHERS: 'teachers', MY_TARGET: 'target', SKYROOM: 'sky', DISTRICTS: 'districts', MEMBERS: 'members' };
function mainMenuKb_(tg) {
  var u = tg ? getUserByTg_(tg) : null;
  var order = (u && !canSubmitReports_(u))
    ? ['DISTRICTS', 'MEMBERS', 'MY_REPORTS', 'MY_TARGET', 'MY_TEACHERS', 'SAMPLES', 'SKYROOM']
    : ['NEW_REPORT', 'SAMPLES', 'MY_REPORTS', 'MY_TEACHERS', 'MY_TARGET', 'SKYROOM', 'DISTRICTS', 'MEMBERS'];
  var keys = order.filter(function (k) { return u ? featureAllowed_(u, MENU_FEATURE[k]) : MANAGER_ONLY_KEYS.indexOf(MENU_FEATURE[k]) === -1; }), rows = [];
  for (var i = 0; i < keys.length; i += 2) rows.push(keys.slice(i, i + 2).map(function (k) { return { text: MENU[k] }; }));
  if (!rows.length) return removeKb_(); // همه امکانات این نقش بسته است
  return { keyboard: rows, resize_keyboard: true };
}
// دکمه منوی پایین (یا دکمه پیام قدیمی) برای امکانی که نقش همکار ندارد ← پیام + منوی به‌روز
function featureBlocked_(chatId, tg, key) {
  var u = getUserByTg_(tg);
  if (!u || !isActiveEmployee_(u) || featureAllowed_(u, key)) return false;
  tgSend_(chatId, noFeatureText_(key), mainMenuKb_(tg));
  return true;
}
function removeKb_() { return { remove_keyboard: true }; }
function backCancelRows_() { return [[btn_('↩️ بازگشت', 'bk'), btn_('❌ انصراف', 'cx')]]; }
function setupBtnKb_(data, text) { return ikb_([[btn_(text || 'بررسی کردم، ادامه', data)]]); }

// ---------- نقطه ورود Web App ----------
function doGet(e) {
  return ContentService.createTextOutput('Nasra bot is running.').setMimeType(ContentService.MimeType.TEXT);
}
function doPost(e) {
  var startedAt = Date.now();
  try {
    var key = e && e.parameter ? e.parameter.key : '';
    if (!key || key !== getProp_('GAS_KEY')) return ContentService.createTextOutput('forbidden');
    var update = JSON.parse(e.postData.contents);
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(25000)) { // قفل گرفته نشد: آپدیت seen نمی‌شود تا ورکر دوباره تلاش کند
      recordUpdateStats_(0, true);
      log_('warn', 'lock-timeout', '', update.update_id);
      return ContentService.createTextOutput('retry');
    }
    try {
      if (seenUpdate_(update.update_id)) return ContentService.createTextOutput('ok'); // تکراری (تلاش مجدد ورکر) — داخل قفل
      log_('info', 'update', Object.keys(update).filter(function (k) { return k !== 'update_id'; }).join(','), update.update_id);
      routeUpdate_(update);
      recordUpdateStats_(Date.now() - startedAt, false);
    } finally { lock.releaseLock(); }
  } catch (err) {
    log_('error', 'doPost', err && err.message, '');
    notifyError_(err, e);
  }
  return ContentService.createTextOutput('ok');
}
function notifyError_(err, e) {
  try {
    superadminTgs_().forEach(function (tg) {
      var rlKey = 'errpm_' + tg; // حداکثر یک پیام خطا در ۵ دقیقه برای هر سوپرادمین
      if (cache_().get(rlKey)) return;
      try { cache_().put(rlKey, '1', 300); } catch (ignored) { }
      tgSend_(tg, '⚠️ خطای بات: ' + String(err && err.message || err).slice(0, 200));
    });
    var update = JSON.parse(e.postData.contents);
    var msg = update.message || (update.callback_query && update.callback_query.message);
    if (msg && msg.chat && msg.chat.type === 'private') tgSend_(msg.chat.id, TXT.GENERIC_ERROR);
  } catch (ignored) { }
}

// ---------- مسیریاب ----------
function cleanText_(s) {
  // حذف نویسه‌های نادیدنیِ جهت‌نما (LRM/RLM و…) که هنگام کپی‌کردن دستورها از متن‌های فارسی می‌چسبند
  // و مقایسه دقیق دستورها (مثل ‎/status‎) را خراب می‌کنند. نیم‌فاصله (ZWNJ) و ZWJ سالم می‌مانند.
  return String(s || '').replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').trim();
}

function routeUpdate_(u) {
  setTgContext_(u.callback_query ? u.callback_query.message : u.message); // پاسخ‌ها در همان تاپیک گروه
  if (u.callback_query) return routeCallback_(u.callback_query);
  if (!u.message) return; // my_chat_member و channel_post در فاز ۱ پردازش نمی‌شوند
  var msg = u.message, chatType = msg.chat && msg.chat.type;
  if (chatType === 'private') return routePrivateMessage_(msg);
  if (chatType === 'group' || chatType === 'supergroup') return routeGroupMessage_(msg);
}

function routePrivateMessage_(msg) {
  var chatId = msg.chat.id, tg = msg.from && msg.from.id;
  if (!tg) return;
  var session = getSession_(chatId, tg);

  // ادمین در حال ثبت «نمونه گزارش»: هر پیام (متن/عکس/آلبوم/فوروارد کانال) جزو نمونه است؛ جز دستورها و دکمه‌های منو
  if (session.state === 'adm:sample') {
    var raw = String(msg.text || '').trim(), isMenu = Object.keys(MENU).some(function (k) { return MENU[k] === raw; });
    if (raw.charAt(0) !== '/' && !isMenu) { handleSampleMsg_(msg, session); return; }
  }
  if (isChannelForward_(msg, session, tg)) { handleChannelForward_(msg); return; }
  if (msg.contact) {
    if (session.state === 'adm:addAdmin') { handleAdminContact_(msg, session); return; } // فاز ۲: افزودن ادمین با مخاطب
    handleContact_(msg); return;
  }

  // رسانه پیام همگانی باید قبل از مسیریاب پیوست گزارش دریافت شود.
  if ((session.state === 'adm:bcText' || session.state === 'adm:bcMedia') && (formMediaOf_(msg) || msg.video_note || msg.sticker)) {
    handleBroadcastMedia_(msg, session); return;
  }

  // پیوست گزارش: عکس، ویدیو، فایل، صوت، پیام صوتی یا گیف (استیکر و ویدیوی دایره‌ای فقط در قدم ۱ پیام راهنما می‌گیرند)
  if (formMediaOf_(msg) || msg.video_note || msg.sticker) {
    if (session.state === 'form:photos') { handleFormMedia_(msg, session); return; }
    if (msg.sticker) return;
    if (String(session.state || '').indexOf('form:') === 0) { if (!msg.media_group_id || !mediaGroupSeen_(msg.media_group_id)) tgSend_(chatId, TXT.MEDIA_WRONG_STEP); return; }
    if (!msg.media_group_id || !mediaGroupSeen_(msg.media_group_id)) tgSend_(chatId, 'برای ارسال گزارش، از دکمه «' + MENU.NEW_REPORT + '» شروع کنید.', mainMenuKb_(tg));
    return;
  }
  if (!msg.text) return;

  var text = cleanText_(msg.text);
  if (text.indexOf('/claim') === 0) { handleClaim_(msg, text.replace('/claim', '').trim()); return; }
  if (text === '/start') { handleStart_(msg); return; }
  if (text === '/status') { handleStatus_(msg); return; }
  if (text === '/admin' || text === '/panel') { handleAdminCommand_(msg); return; } // فاز ۲: پنل مدیریت
  if (text === '/myid') {
    tgSend_(chatId, '🆔 آیدی عددی تلگرام شما: ' + tg + '\n(برای افزودن دستی در برگه‌های Users/Admins از همین عدد استفاده می‌شود.)');
    return;
  }
  if (text === '/reload') { // فقط ادمین: پاک‌کردن کش‌های مرجع
    if (!isAdminTg_(tg)) { tgSend_(chatId, TXT.NO_ACCESS); return; }
    bustCache_();
    tgSend_(chatId, '✅ کش‌ها پاک شدند؛ شهرستان‌ها، تنظیمات، مدرسان، ادمین‌ها و لیست مجاز از برگه‌ها تازه خوانده می‌شوند.');
    return;
  }
  if (text === '/setchannel') { // فقط سوپرادمین: اجازه تغییر کانال پس از پایان راه‌اندازی
    if (!isSuperTg_(tg)) { tgSend_(chatId, TXT.NO_ACCESS); return; }
    var sc = getSession_(chatId, tg);
    sc.state = 'setup:channel'; saveSession_(chatId, tg, sc);
    tgSend_(chatId, 'حالت تغییر کانال فعال شد.\nبات را در کانال جدید ادمین کنید (ارسال+ویرایش+حذف پیام) و یک پست از همان کانال را همین‌جا فوروارد کنید تا جایگزین شود.\nبرای لغو: /cancel');
    return;
  }
  if (text === '/cancel') {
    clearSession_(chatId, tg);
    var u = getUserByTg_(tg);
    tgSend_(chatId, TXT.CANCELLED, isActiveEmployee_(u) || isAdminTg_(tg) ? mainMenuKb_(tg) : removeKb_());
    return;
  }
  if ((session.state.indexOf('sky:') === 0 || session.state.indexOf('bell:') === 0) && Object.keys(MENU).some(function (k) { return MENU[k] === text; })) { // دکمه منو وسط فرم اسکای روم ← فرم رها می‌شود
    clearSession_(chatId, tg); session = getSession_(chatId, tg);
  }
  if (text === MENU.NEW_REPORT || text === MENU.NEW_REPORT_OLD) { menuNewReport_(msg); return; }
  var mk = text === '🖥 اسکای روم' ? 'SKYROOM' : ['SAMPLES', 'MY_REPORTS', 'MY_TEACHERS', 'MY_TARGET', 'SKYROOM', 'DISTRICTS', 'MEMBERS'].filter(function (k) { return MENU[k] === text; })[0];
  if (mk && featureBlocked_(chatId, tg, MENU_FEATURE[mk])) return; // 🔐 این بخش برای نقش همکار بسته است
  if (text === MENU.SAMPLES) { menuSamples_(msg); return; }
  if (text === MENU.MY_REPORTS) { menuMyReports_(msg); return; }
  if (text === MENU.MY_TEACHERS) { menuMyTeachers_(msg); return; }
  if (text === MENU.MY_TARGET) { menuMyTarget_(msg); return; }
  if (text === MENU.SKYROOM || text === '🖥 اسکای روم') { if (denyEmployee_(msg.chat.id, msg.from.id)) { if (text === '🖥 اسکای روم') tgSend_(chatId, 'منوی شما به‌روز شد ✅', mainMenuKb_(tg)); bellMenu_(msg.chat.id); } return; }
  if (text === MENU.DISTRICTS) { menuDistricts_(msg); return; } // 🏛 مدیر
  if (text === MENU.MEMBERS) { menuMembers_(msg); return; } // 👥 مدیر

  if (session.state === 'reg:name') { handleRegName_(msg, session); return; }
  if (session.state === 'role:ask') { tgSend_(chatId, TXT.ROLE_USE_BUTTONS, rolesKb_()); return; }
  if (session.state.indexOf('adm:') === 0) { handleAdminText_(msg, session); return; } // فاز ۲: ورودی‌های پنل
  if (session.state.indexOf('form:') === 0) { handleFormText_(msg, session); return; }
  if (session.state.indexOf('bell:') === 0) { bellText_(msg, session); return; }
  if (session.state.indexOf('sky:') === 0) { handleSkyText_(msg, session); return; } // 🖥 اسکای روم: عنوان دلخواه / کدملی
  fallbackPrivate_(msg);
}

function routeGroupMessage_(msg) {
  if (msg.migrate_to_chat_id) { migrateReviewGroup_(msg.chat.id, msg.migrate_to_chat_id); return; } // گروه به سوپرگروه ارتقا یافت
  var text = cleanText_(msg.text);
  if (text === '/here' || text.indexOf('/here@') === 0) { handleHereGroup_(msg); return; }
  if (text === '/topic' || text.indexOf('/topic@') === 0) { handleTopicCommand_(msg); return; } // 🗂 تاپیک هر بخش
  var tg = msg.from && msg.from.id;
  if (!tg || !text) return;
  var session = getSession_(msg.chat.id, tg);
  if (handleSkyGroupText_(msg, session)) return; // 🖥 اسکای روم: لینک کلاس یا دلیل رد (بعد از دکمه، یا Reply روی درخواست)
  if (session.state === 'review:manual') handleReviewManualText_(msg, session);
}

var CB_FEATURE = { 'bm:': 'sky', 'sm:': 'samples', 'mr:': 'myreports', 'mt:': 'target', 'sk:': 'sky', 'md:': 'districts', 'mm:': 'members' };
function routeCallback_(cb) {
  var data = String(cb.data || '');
  var chatId = cb.message && cb.message.chat && cb.message.chat.id;
  var tg = cb.from && cb.from.id;
  if (!chatId || !tg) { tgAnswerCb_(cb.id); return; }
  var session = getSession_(chatId, tg);

  if (data.indexOf('A:') === 0) return handleAdminCb_(cb, session, data); // فاز ۲: پنل مدیریت
  if (data === 's1' || data === 's2' || data === 'st') return handleSetupCb_(cb, data);
  if (data.indexOf('gt:') === 0) return handleTopicCb_(cb, data); // 🗂 تاپیک هر بخش در گروه ادمین‌ها
  if (data.indexOf('rc:') === 0 || data.indexOf('pg:rc:') === 0) return handleRegCityCb_(cb, session, data);
  if (data.indexOf('ga:') === 0 || data.indexOf('gd:') === 0) return handleRegDecisionCb_(cb, data);
  if (data.indexOf('re:') === 0) return handleResubmitCb_(cb, session, data);
  var fk = cb.message.chat.type === 'private' && data !== 'sk:n' ? CB_FEATURE[data.slice(0, 3)] : '';
  if (fk && featureBlocked_(chatId, tg, fk)) { tgAnswerCb_(cb.id); return; } // 🔐 دکمه پیام قدیمیِ بخشی که برای نقش همکار بسته شده
  if (data.indexOf('sm:') === 0) return handleSampleCb_(cb, data); // نمونه گزارش‌ها
  if (data.indexOf('po:') === 0) return handleRoleCb_(cb, session, data); // نقش همکار (ثبت‌نام یا یک‌باره)
  if (data.indexOf('mr:') === 0) return handleMyReportsCb_(cb, session, data); // 📋 گزارش‌های من
  if (data.indexOf('md:') === 0) return handleDistrictsCb_(cb, session, data); // 🏛 عملکرد نواحی (مدیر)
  if (data.indexOf('mm:') === 0) return handleMembersCb_(cb, session, data); // 👥 اعضای نواحی (مدیر)
  if (data.indexOf('mt:') === 0) return handleTargetCb_(cb, session, data); // 🎯 حدانتظار من (۱ ماهه / ۳ ماهه)
  if (data.indexOf('bm:') === 0) return bellCb_(cb, session, data);
  if (data.indexOf('sk:') === 0) return handleSkyCb_(cb, session, data); // 🖥 اسکای روم (فرم درخواست کلاس + دکمه‌های گروه ادمین‌ها)
  if (/^(ok|rj|mn|rs|rd|rb|rm|sc|rv|ry|rn):/.test(data)) return handleReviewCb_(cb, session, data); // rv/ry/rn: 🔄 تجدید نظر
  if (data.indexOf('rq:') === 0) return handleResendCb_(cb, data);
  if (/^(ue|ud|uy|un):/.test(data)) return handlePendingCb_(cb, session, data); // ✏️ ویرایش / 🗑 حذف گزارش در انتظار (همکار) // 📨 ارسال دوباره گزارش در انتظار (یادآوری گروه)
  return handleFormCb_(cb, session, data); // بقیه کال‌بک‌ها مال فرم گزارش‌اند
}

// برای هر آلبوم فقط یک پیام راهنما (هر عکسِ آلبوم جدا می‌رسد)
function mediaGroupSeen_(g) {
  var key = 'mg_' + g;
  try { if (cache_().get(key)) return true; cache_().put(key, '1', 300); } catch (e) { }
  return false;
}

function isChannelForward_(msg, session, tg) {
  // فقط فورواردِ ادمین (در حال راه‌اندازی/تغییر کانال) «فوروارد کانال برای راه‌اندازی» است؛
  // عکس فورواردشده از کانال برای کارمند در فرم گزارش، عکس عادی فرم است و این‌جا گیر نمی‌کند.
  if (!isAdminTg_(tg)) return false;
  if (msg.photo && !(session && session.state === 'adm:addChannel')) return false; // فوروارد پست عکس‌دار فقط هنگام «افزودن کانال» در پنل
  if (session && String(session.state || '').indexOf('form:') === 0) return false;
  var o = msg.forward_origin;
  if (o && o.type === 'channel' && o.chat) return true;
  return !!(msg.forward_from_chat && msg.forward_from_chat.type === 'channel');
}
function channelFromForward_(msg) {
  var o = msg.forward_origin;
  if (o && o.type === 'channel' && o.chat) return { id: o.chat.id, title: o.chat.title || '' };
  if (msg.forward_from_chat && msg.forward_from_chat.type === 'channel') {
    return { id: msg.forward_from_chat.id, title: msg.forward_from_chat.title || '' };
  }
  return null;
}

// کارمند فعال را برمی‌گرداند؛ وگرنه پیام مناسب می‌دهد و null برمی‌گرداند.
function denyEmployee_(chatId, tg) {
  var u = getUserByTg_(tg);
  if (isActiveEmployee_(u)) { u._city = getCityById_(u.city_id); return u; }
  if (u && u.status === 'disabled') tgSend_(chatId, TXT.USER_DISABLED);
  else if (isHalfRegistered_(u)) resumeRegistration_(chatId, tg, u); // نیمه‌کاره: ادامه ثبت‌نام
  else if (u && u.status === 'pending' && u.phone) tgSend_(chatId, TXT.REG_WAIT);
  else if (u && u.status === 'rejected') tgSend_(chatId, TXT.REG_REJECTED);
  else if (isAdminTg_(tg)) tgSend_(chatId, 'شما ادمین هستید ولی شهرستانی برای حسابتان ثبت نشده است؛ برای تست ثبت گزارش، با یک حساب کارمند آزمایشی وارد شوید یا ثبت‌نام کارمندی را با دکمه «📱 ارسال شماره من» کامل کنید.');
  else tgSend_(chatId, TXT.WELCOME_UNREGISTERED, contactKb_());
  return null;
}
function sendMainMenu_(chatId, tg) {
  var u = getUserByTg_(tg);
  var name = (u && u.full_name) || 'همکار گرامی';
  var city = u ? getCityById_(u.city_id) : null;
  if (isAdminTg_(tg) && !(u && num_(u.city_id) > 0)) {
    tgSend_(chatId, 'سلام ' + name + ' 👋\nشما دسترسی ادمین دارید.\n• پنل مدیریت: /admin\n• وضعیت سیستم: /status\n• لیست مجاز شماره‌ها در گوگل‌شیت، برگه Whitelist است.', mainMenuKb_(tg));
    return;
  }
  if (isActiveEmployee_(u) && !positionOf_(u.position)) { // همکار قدیمیِ بدون نقش: یک بار نقش را انتخاب کند
    askRole_(chatId, tg, 'menu', 'سلام ' + name + ' 👋\n' + TXT.ASK_ROLE);
    return;
  }
  var pos = u ? positionOf_(u.position) : '';
  tgSend_(chatId, 'سلام ' + name + ' 👋\nشهرستان شما: ' + (city ? city.name : '—') + (pos ? '\nنقش: ' + pos : '') +
    (isAdminTg_(tg) ? '\n🛠 پنل مدیریت: /admin' : '') + '\nاز منوی زیر انتخاب کنید:', mainMenuKb_(tg));
}
