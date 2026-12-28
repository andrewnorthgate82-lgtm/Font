// Config.gs — تنظیمات ثابت، اسکیمای برگه‌ها، بذر شهرستان‌ها، متن‌های فارسی و ابزار نرمال‌سازی
// هیچ رازی (توکن، کلیدها) این‌جا نیست؛ آن‌ها در Script Properties هستند.

var CFG = {
  CLASS_TYPES: ['حضوری', 'مجازی', 'توانمندسازی', 'خلاقانه', 'تولیدات', 'کنش مدرسان'], // هر نوع یک برگه اکسل و یک نمونه گزارش — ترتیب را عوض نکنید
  SCORE_TYPES: ['حضوری', 'مجازی', 'توانمندسازی', 'خلاقانه', 'تولیدات'], // بخش‌های «نمره ماهانه / کیفیت گزارشات» (کنش مدرسان جزو آن نیست)
  AUDIENCES: ['عموم', 'گردان'], // فقط ویرایش پنلِ گزارش‌های خیلی قدیمی (فرم تازه: TARGETS در Caption.gs)
  DURATIONS_MIN: [30, 60, 90, 120, 180], // فقط ویرایش پنلِ گزارش‌های قبل از نسخه ۹ (فرم دیگر مدت را نمی‌پرسد)
  MINUTES: ['00', '15', '30', '45'],
  MAX_PHOTOS: 5,
  MAX_MEDIA: 10, // کل پیوست‌های یک گزارش (عکس + ویدیو + فایل + صوت)؛ سقف آلبوم تلگرام هم ۱۰ است
  MIN_PARTICIPANTS: 1,
  MAX_PARTICIPANTS: 5000,
  CAPTION_LIMIT: 1024,
  REJECT_REASONS: [ // دلیل‌های آماده «❌ رد (انتخاب دلیل)» — متن عیناً برای همکار فرستاده می‌شود؛ «➕ افزودن توضیح دستی» هم هست
    'نبود بنر و نماد نسرا در کلاس',
    'دست‌کاری/فتوشاپ نماد نسرا',
    'تعداد نفرات ثبت‌شده با نفرات حاضر در تصویر تطابق ندارد',
    'کلاس مجازی فقط در بستر اسکای روم قابل قبول است',
    'گزارش تکراری است',
    'تصاویر ارسالی نیازمند اصلاح و بازنگری است',
    'تصاویر گزارش گویای برگزاری کلاس سواد رسانه‌ای نمی‌باشد'
  ],
  MAX_REPORTS_PER_MINUTE: 3,
  CITIES_PER_PAGE: 10,
  TEACHERS_PER_PAGE: 10,
  CACHE_SECONDS: 300
};

var STATUS_FA = {
  draft: 'پیش‌نویس', pending: 'در انتظار بررسی', approved: 'تایید‌شده',
  rejected: 'ردشده', deleted: 'حذف‌شده'
};
var STATUS_EMOJI = { draft: '📝', pending: '⏳', approved: '✅', rejected: '❌', deleted: '🗑' };

// اسکیمای یازده برگه — هدرها ثابت‌اند؛ ترتیب ستون‌ها را در Sheet عوض نکنید.
var SHEETS = {
  Settings: ['key', 'value', 'note'],
  Cities: ['city_id', 'name', 'hashtag', 'is_active', 'hoze_b', 'hoze_s'], // hoze_b/hoze_s: تعداد حوزه برادر/خواهر (کارنامه)
  Users: ['user_id', 'telegram_id', 'phone', 'full_name', 'city_id', 'role', 'status', 'reg_group_message_id', 'created_at', 'updated_at', 'position'],
  Whitelist: ['phone', 'full_name', 'city_name', 'city_id'],
  Admins: ['telegram_id', 'full_name', 'role', 'is_active', 'added_at'],
  Instructors: ['instructor_id', 'city_id', 'name', 'name_norm', 'is_active', 'created_by', 'created_at'],
  Reports: ['report_id', 'submitter_telegram_id', 'employee_name', 'city_id', 'instructor_id', 'instructor_name',
    'status', 'class_type', 'operation_name', 'subject', 'event_jalali', 'event_gregorian', 'event_year',
    'event_month', 'event_day', 'event_time', 'duration_min', 'participants', 'audience', 'place',
    'publish_jalali', 'published_caption', 'channel_message_ids', 'review_chat_id', 'review_album_ids',
    'review_info_id', 'decided_by', 'decided_at', 'resubmit_count', 'created_at', 'updated_at', 'submitter_position', 'extra_channel_msgs',
    'class_sub', 'link', 'form_v', 'score', 'score_by', 'notice_msg_id'], // score: امتیاز ۱ تا ۵ گروه ادمین‌ها — class_sub: زیرشاخه (حضوری/مجازی توانمندسازی، بخش خلاقانه، نوع محتوای تولیدات) — form_v=2: کپشن جداگانه هر نوع
  ReportPhotos: ['report_id', 'sort', 'file_id', 'file_unique_id', 'kind'],
  RejectHistory: ['report_id', 'admin_telegram_id', 'reasons_json', 'manual_text', 'created_at'],
  Sessions: ['key', 'chat_id', 'user_id', 'state', 'data_json', 'updated_at'],
  Logs: ['ts', 'level', 'event', 'detail', 'update_id'],
  Samples: ['class_type', 'items_json', 'updated_by', 'updated_at'], // نمونه گزارش‌ها (پست آموزشی هر نوع برنامه) — از پنل پر می‌شود
  ClassRequests: ['request_id', 'telegram_id', 'employee_name', 'city_id', 'title', 'start_jalali', 'end_jalali', 'class_time', 'manager_codes',
    'status', 'group_chat_id', 'group_msg_id', 'ctrl_msg_id', 'link', 'handled_by', 'handled_at', 'note', 'created_at', 'teacher_name', 'duration_minutes'] // 🖥 اسکای روم: درخواست کلاس — status: pending / sent / rejected
};

// دکمه‌های منوی اصلی همکاران (برچسب قدیمی هم پذیرفته می‌شود تا کیبوردهای قدیمی کار کنند)
var MENU = {
  NEW_REPORT: '📝 ارسال گزارش', NEW_REPORT_OLD: '📝 ثبت گزارش جدید', SAMPLES: '📚 نمونه گزارش‌ها',
  MY_REPORTS: '📋 گزارش‌های من', MY_TEACHERS: '👨‍🏫 مدرسان من', MY_TARGET: '🎯 حدانتظار من',
  SKYROOM: '🖥 درخواست کلاس', DISTRICTS: '🏛 عملکرد نواحی', MEMBERS: '👥 اعضای نواحی'
};

// پیشنهادهای قدم ۴ (موضوع برنامه) — همکار می‌تواند موضوع دیگری هم بنویسد. ترتیب را عوض نکنید (دکمه‌ها با شماره کار می‌کنند)؛ اضافه کردن به آخر فهرست مشکلی ندارد.
var SUBJECT_SUGGESTIONS = ['سواد رسانه عمومی', 'توانمندسازی گردان سایبری', 'جنگ شناختی', 'آموزش اینستاگرام', 'آموزش توییتر', 'آموزش نرم افزارهای موبایلی'];
// نقش همکاران در هر شهرستان (ستون position برگه Users) — هنگام ثبت‌نام انتخاب می‌شود؛ تغییرِ بعدی فقط با ادمین.
// «خواهر/برادر» (فایل اکسل و «📋 گزارش‌های من») از همین نقش تعیین می‌شود. «مسئول فضای مجازی» گزارش نمی‌فرستد و
// در «گزارش‌های من» عملکرد برادران، خواهران یا تجمیعی ناحیه را می‌بیند. ترتیب را عوض نکنید (دکمه‌ها با شماره کار می‌کنند).
// «مدیر» (شماره ۵) نقش نظارتی استانی است: گزارش نمی‌فرستد، عملکرد و اعضای همه نواحی را می‌بیند و فقط ادمین آن را می‌دهد (در ثبت‌نام نیست).
var POSITIONS = ['مسئول فضای مجازی', 'فرمانده گردان خواهر', 'مسئول نسرا خواهر', 'فرمانده گردان برادر', 'مسئول نسرا برادر', 'مدیر', 'مدیر رسانه محله استان'];
var MANAGER_POS = 5;
var PROVINCE_MEDIA_POS = 6;
var PROVINCE_CITY_ID = 1000000;
var PROVINCE_CITY = { city_id: 1000000, name: 'ستاد استان', hashtag: '#ستاد_استان', is_active: '1' };
var SELF_POSITIONS = [0, 3, 4, 1, 2, 6];
function isProvinceMedia_(u) { return posIndex_(u) === PROVINCE_MEDIA_POS; }
// ترتیب نمایش دکمه‌های نقش (شماره‌های POSITIONS): فضای مجازی، فرمانده گردان برادر، نسرا برادر، فرمانده گردان خواهر، نسرا خواهر، مدیر
var POSITION_ORDER = [0, 3, 4, 1, 2, 5, 6];
// نقش‌های ناحیه (ثبت‌نام و انتخاب نقش توسط خود همکار، خروجی اکسل کاربران هر ناحیه) — بدون «مدیر»
var DISTRICT_POSITIONS = [0, 3, 4, 1, 2];
function positionButtons_(prefix, labelFn, order) { // یک دکمه در هر ردیف: prefix + شماره نقش ؛ order پیش‌فرض: همه نقش‌ها
  return (order || POSITION_ORDER).map(function (i) { return [btn_(labelFn ? labelFn(i) : POSITIONS[i], prefix + i)]; });
}
function isManager_(u) { return posIndex_(u) === MANAGER_POS; }
function positionOf_(raw) { // متن نقش ← همان نام استاندارد (با تحمل نیم‌فاصله/فاصله/ی و ک عربی) یا ''
  var n = normCmp_(raw);
  if (!n) return '';
  for (var i = 0; i < POSITIONS.length; i++) if (normCmp_(POSITIONS[i]) === n) return POSITIONS[i];
  return '';
}
// ارسال گزارش طبق «🔐 دسترسی نقش‌ها» (تنظیم اولیه: «مسئول فضای مجازی» گزارش نمی‌فرستد)؛ همکار قدیمیِ بدون نقش، اولین بار که از منو استفاده کند نقشش پرسیده می‌شود
function canSubmitReports_(u) { return featureAllowed_(u, 'report'); }

// ---------- 🔐 دسترسی نقش‌ها (پنل ← 🔐 دسترسی نقش‌ها — فقط سوپرادمین) ----------
// امکانات منوی همکاران. ترتیب را عوض نکنید (دکمه‌های پنل با شماره کار می‌کنند).
var PERM_KEYS = ['report', 'samples', 'myreports', 'teachers', 'target', 'sky', 'districts', 'members'];
var PERM_LABELS = ['📝 ارسال گزارش', '📚 نمونه گزارش‌ها', '📋 گزارش‌های من', '👨‍🏫 مدرسان من', '🎯 حدانتظار من', '🖥 درخواست کلاس', '🏛 عملکرد نواحی', '👥 اعضای نواحی'];
// امکاناتی که فقط «مدیر» دارد (برای نقش‌های دیگر نه در منو می‌آید نه در پنل دسترسی) ؛ «مدیر» هیچ‌وقت گزارش نمی‌فرستد
var MANAGER_ONLY_KEYS = ['districts', 'members'];
var MANAGER_NEVER_KEYS = ['report'];
function permKeysFor_(posIdx) { // امکاناتی که در پنل «⚙️ دسترسی‌های هر نقش» برای این نقش قابل تغییرند
  return PERM_KEYS.filter(function (k) { return posIdx === MANAGER_POS ? MANAGER_NEVER_KEYS.indexOf(k) === -1 : MANAGER_ONLY_KEYS.indexOf(k) === -1; });
}
// تنظیم اولیه: امکاناتِ بسته هر نقش (کلید = شماره نقش در POSITIONS) — همان قانون قبلی + مدیر فقط عملکرد/اعضای نواحی و نمونه گزارش‌ها
var PERM_DEFAULT_DENY = { '0': ['report'], '5': ['report', 'myreports', 'teachers', 'target', 'sky'], '6': ['target'] };
var ROLE_PERMS_OVERRIDE = null; // فقط runTests (تا تنظیم واقعی ادمین روی تست اثر نگذارد)
// Settings.role_perms = {"شماره نقش": ["امکانِ بسته", …]} ؛ نبودِ آن یعنی تنظیم اولیه
function rolePermsMap_() {
  if (ROLE_PERMS_OVERRIDE) return ROLE_PERMS_OVERRIDE;
  var raw = getSetting_('role_perms'), m = null;
  if (raw) { try { m = JSON.parse(raw); } catch (e) { m = null; } }
  if (!(m && typeof m === 'object')) return PERM_DEFAULT_DENY;
  Object.keys(PERM_DEFAULT_DENY).forEach(function (k) { if (!(k in m)) m[k] = PERM_DEFAULT_DENY[k].slice(); }); // نقشِ تازه (مثل مدیر) که هنوز تنظیم نشده ← تنظیم اولیه
  return m;
}
function roleDenied_(posIdx, key) {
  if (posIdx === MANAGER_POS ? MANAGER_NEVER_KEYS.indexOf(key) !== -1 : MANAGER_ONLY_KEYS.indexOf(key) !== -1) return true;
  var d = rolePermsMap_()[String(posIdx)];
  return !!(d && d.indexOf(key) !== -1);
}
function posIndex_(u) { return POSITIONS.indexOf(positionOf_(u && u.position)); }
// بدون نقش ← آزاد (نقشش هنگام استفاده پرسیده می‌شود) ؛ ادمینِ بدون ردیف کاربر هم آزاد
function featureAllowed_(u, key) { var i = posIndex_(u); return i === -1 ? MANAGER_ONLY_KEYS.indexOf(key) === -1 : !roleDenied_(i, key); }
function noFeatureText_(key) { return '⛔️ بخش «' + PERM_LABELS[PERM_KEYS.indexOf(key)] + '» برای نقش شما فعال نیست.\nمنوی شما به‌روز شد 👇'; }
// پیام «ارسال گزارش برای نقش شما نیست» — برای فضای مجازی همان متن قبلی
function noReportRoleText_(u) {
  var pos = positionOf_(u && u.position);
  if (positionSide_(pos) === 'v' && featureAllowed_(u, 'myreports')) return TXT.NO_REPORT_ROLE;
  if (positionSide_(pos) === 'm') return TXT.MANAGER_ROLE;
  return 'ℹ️ ارسال گزارش برای نقش شما' + (pos ? ' («' + pos + '»)' : '') + ' فعال نیست.' +
    (featureAllowed_(u, 'myreports') ? '\nعملکرد ناحیه را از «' + MENU.MY_REPORTS + '» ببینید.' : '');
}

// ---------- 🔒 بستن موقت ارسال گزارش (Settings.submit_lock) ----------
// {roles: [شماره نقش‌های بسته], until: کلید روزِ باز شدن خودکار (مثل 14050925، ساعت ۰۰:۰۰) یا 0 = تا اطلاع ثانوی, msg, by, at}
// فقط «گزارش تازه» را می‌بندد؛ اصلاح گزارش ردشده و ویرایش گزارش در انتظار آزاد است. با رسیدن until خودبه‌خود باز است.
function submitLockRaw_() {
  var raw = getSetting_('submit_lock'), L = null;
  if (raw) { try { L = JSON.parse(raw); } catch (e) { L = null; } }
  return L && L.roles && L.roles.length ? L : null;
}
function submitLock_() { // قفلِ در حال اجرا یا null (زمانش گذشته = باز)
  var L = submitLockRaw_();
  return L && !(num_(L.until) && todayKey_() >= num_(L.until)) ? L : null;
}
function reportRoles_() { // نقش‌هایی که اصلاً اجازه ارسال گزارش دارند
  var out = [];
  for (var i = 0; i < POSITIONS.length; i++) if (!roleDenied_(i, 'report')) out.push(i);
  return out;
}
function lockCoversAll_(L) { return reportRoles_().every(function (i) { return L.roles.indexOf(i) !== -1; }); }
// قفلِ مربوط به این همکار یا null — همکارِ بدون نقش فقط وقتی «همه» بسته است
function submitLockedFor_(u, L) {
  if (L === undefined) L = submitLock_();
  if (!L) return null;
  var i = posIndex_(u);
  return (i === -1 ? lockCoversAll_(L) : L.roles.indexOf(i) !== -1) ? L : null;
}
function lockUntilText_(L) { return num_(L.until) ? faNum_(keyText_(L.until)) + ' (ساعت ۰۰:۰۰)' : ''; }
function lockStatusLine_(L) { // یک سطر وضعیت برای پنل و /status
  if (L === undefined) L = submitLock_();
  if (!L) return '✅ باز برای همه نقش‌ها';
  var who = lockCoversAll_(L) ? 'همه نقش‌ها' : L.roles.length + ' نقش (' + L.roles.map(function (i) { return POSITIONS[i]; }).join('، ') + ')';
  return '⛔️ بسته برای ' + who + (num_(L.until) ? ' — باز شدن خودکار: ' + lockUntilText_(L) : ' — تا اطلاع ثانوی');
}
function submitLockText_(L) {
  return '🔒 ارسال گزارش تازه فعلاً بسته است.\n' + (L.msg ? L.msg + '\n' : '') +
    (num_(L.until) ? '⏱ باز شدن خودکار: ' + lockUntilText_(L) : '⏱ زمان باز شدن بعداً اعلام می‌شود.') +
    '\n\nگزارش‌های قبلی شما مثل همیشه بررسی می‌شوند. اصلاح گزارش ردشده و ویرایش گزارش در انتظار بررسی آزاد است.';
}
function positionSide_(raw) { // 's' خواهر ، 'b' برادر ، 'v' فضای مجازی ، 'm' مدیر ، '' بدون نقش
  var p = positionOf_(raw);
  if (!p) return '';
  if (p === POSITIONS[MANAGER_POS]) return 'm';
  if (p === POSITIONS[PROVINCE_MEDIA_POS]) return 'p';
  return p.indexOf('خواهر') !== -1 ? 's' : p.indexOf('برادر') !== -1 ? 'b' : 'v';
}

// ۳۲ شهرستان — هشتگ‌ها عیناً همین‌طور (بدون حذف «و» و بدون تغییر زیرخط)
var CITIES_SEED = [
  [1, 'آران و بیدگل', '#آران_و_بیدگل'], [2, 'امام حسین(ع)', '#امام_حسین'],
  [3, 'امام رضا(ع)', '#امام_رضا'], [4, 'امام صادق(ع)', '#امام_صادق'],
  [5, 'امام علی(ع)', '#امام_علی'], [6, 'اردستان', '#اردستان'],
  [7, 'برخوار', '#برخوار'], [8, 'بویین و میاندشت', '#بویین_و_میاندشت'],
  [9, 'تیران و کرون', '#تیران_و_کرون'], [10, 'جرقویه', '#جرقویه'],
  [11, 'چادگان', '#چادگان'], [12, 'خمینی شهر', '#خمینی_شهر'],
  [13, 'خوانسار', '#خوانسار'], [14, 'خور و بیابانک', '#خور_و_بیابانک'],
  [15, 'درچه', '#درچه'], [16, 'دهاقان', '#دهاقان'],
  [17, 'سمیرم', '#سمیرم'], [18, 'شاهین شهر', '#شاهین_شهر'],
  [19, 'شهرضا', '#شهرضا'], [20, 'فریدن', '#فریدن'],
  [21, 'فریدون شهر', '#فریدون_شهر'], [22, 'فلاورجان', '#فلاورجان'],
  [23, 'کاشان', '#کاشان'], [24, 'کوهپایه', '#کوهپایه'],
  [25, 'گلپایگان', '#گلپایگان'], [26, 'لنجان', '#لنجان'],
  [27, 'مبارکه', '#مبارکه'], [28, 'نایین', '#نایین'],
  [29, 'نجف آباد', '#نجف_آباد'], [30, 'نطنز', '#نطنز'],
  [31, 'ورزنه', '#ورزنه'], [32, 'هرند', '#هرند']
];

var TXT = {
  WELCOME_UNREGISTERED: 'سلام 👋\nبه بات گزارش‌گیری معاونت نسرا (استان اصفهان) خوش آمدید.\n\nبرای ثبت‌نام و شناسایی، دکمه «📱 ارسال شماره من» را بزنید.\nشماره شما فقط برای شناسایی همکاران است و فقط ادمین‌ها آن را می‌بینند.',
  SETUP_NO_SUPERADMIN: '🔧 بات در حالت راه‌اندازی است و هنوز مدیر اصلی (سوپرادمین) ثبت نشده است.\nاگر کد راه‌اندازی را دارید (برگه Settings در گوگل‌شیت یا Execution log)، این‌طور بنویسید:\n/claim کد',
  CLAIM_OK: '🎉 تبریک! شما سوپرادمین (مدیر اصلی) بات شدید.\n\nحالا قدم‌به‌قدم راه‌اندازی را کامل می‌کنیم. قدم ۱ از ۳:',
  CLAIM_BAD: '❌ کد راه‌اندازی درست نیست یا قبلاً استفاده شده است.',
  CLAIM_ALREADY: 'ℹ️ سوپرادمین قبلاً ثبت شده است و کد راه‌اندازی دیگر کار نمی‌کند.',
  SETUP_STEP1: '📌 قدم ۱: گروه بررسی ادمین‌ها\n\n۱) یک گروه تلگرامی برای بررسی گزارش‌ها بسازید (یا از گروه آماده استفاده کنید).\n۲) این بات را به آن گروه اضافه کنید و بات را «ادمین گروه» کنید.\n۳) در همان گروه بنویسید و ارسال کنید:\n/here\n\nبات خودش آیدی گروه را ذخیره می‌کند.',
  SETUP_STEP2: '📌 قدم ۲: کانال انتشار\n\n۱) کانال انتشار گزارش‌ها را بسازید (یا کانال آماده).\n۲) بات را در کانال «ادمین» کنید با اجازه‌های: ارسال پیام، ویرایش پیام و حذف پیام.\n۳) یک پست از همان کانال را همین‌جا برای من «فوروارد» کنید.\n\nبات آیدی کانال را از پیام فورواردشده می‌خواند.',
  SETUP_STEP3: '📌 قدم ۳: تست کامل راه‌اندازی\n\nدکمه زیر را بزنید؛ بات یک پیام آزمایشی به گروه و کانال می‌فرستد و حذف می‌کند و نتیجه را به شما می‌گوید.',
  SETUP_DONE: '✅ راه‌اندازی کامل شد! بات آماده کار است.\n\nقدم‌های بعدی:\n۱) در گوگل‌شیت، برگه Whitelist را با شماره و نام و شهرستان همکاران پر کنید.\n۲) از چند همکار آزمایشی بخواهید /start بزنند و یک گزارش تستی ثبت کنند.\n۳) وضعیت را هر وقت خواستید با /status ببینید.',
  GROUP_SAVED: '✅ گروه بررسی ذخیره شد. حالا به چت خصوصی بات برگردید و قدم بعدی را انجام دهید.',
  CHANNEL_FORWARD_BAD: '⚠️ از این پیام نتوانستم کانال را تشخیص بدهم.\nلطفاً دقیقاً یک «پست کانال» را فوروارد کنید (نه پیام کاربر یا گروه).',
  SEND_PHONE_BY_BUTTON: '⚠️ شماره را نمی‌توانید تایپ کنید.\nلطفاً دکمه «📱 ارسال شماره من» پایین صفحه را بزنید تا شماره تلگرام خودتان ارسال شود.',
  CONTACT_NOT_YOURS: '❌ این شماره متعلق به حساب تلگرام شما نیست و پذیرفته نمی‌شود.\nلطفاً با دکمه «📱 ارسال شماره من» شماره خودتان را ارسال کنید.',
  PHONE_INVALID: '❌ شماره دریافت‌شده معتبر نیست. لطفاً دوباره با دکمه «📱 ارسال شماره من» تلاش کنید.',
  PHONE_USED_BY_OTHER: '❌ این شماره قبلاً با یک حساب تلگرام دیگر ثبت شده است.\nاگر مشکلی هست با ادمین در تماس باشید.',
  ASK_CITY: 'شماره شما در لیست مجاز نبود؛ مشکلی نیست 🙂\nلطفاً شهرستان خود را انتخاب کنید:',
  ASK_NAME: 'نام و نام‌خانوادگی خود را بنویسید (مثلاً: محمد احمدی):',
  ASK_ROLE_REG: '🎖 آخرین قدم: نقش خود را در شهرستان انتخاب کنید:',
  ASK_ROLE: '🎖 نقش خود را در شهرستان انتخاب کنید:\n(فقط همین یک بار پرسیده می‌شود؛ برای تغییرِ بعدی به ادمین بگویید.)',
  ROLE_USE_BUTTONS: 'لطفاً نقش خود را با یکی از دکمه‌های زیر انتخاب کنید:',
  MANAGER_ROLE: 'ℹ️ نقش شما «مدیر» است؛ این نقش نظارتی است و ارسال گزارش ندارد.\n• 🏛 عملکرد نواحی: گزارش هر ناحیه به تفکیک ماه (برادران / خواهران / تجمیعی)\n• 👥 اعضای نواحی: همکاران هر ناحیه',
  NO_REPORT_ROLE: 'ℹ️ نقش شما «مسئول فضای مجازی» است و ارسال گزارش برای این نقش نیست.\nعملکرد برادران و خواهران ناحیه را از «📋 گزارش‌های من» ببینید.',
  REG_SENT: '✅ درخواست ثبت‌نام شما ارسال شد.\nپس از تایید ادمین، به شما پیام می‌دهم و منوی اصلی باز می‌شود. لطفاً صبور باشید 🙏',
  REG_WAIT: '⏳ درخواست ثبت‌نام شما هنوز در انتظار تایید ادمین است. پس از تایید به شما اطلاع می‌دهم.',
  REG_REJECTED: '❌ متأسفانه درخواست ثبت‌نام شما رد شد.\nاگر فکر می‌کنید اشتباهی شده، با ادمین صحبت کنید و دوباره /start را بزنید.',
  USER_DISABLED: '⛔️ حساب شما غیرفعال شده است. برای پیگیری با ادمین در تماس باشید.',
  NO_ACCESS: '⛔️ شما به این بخش دسترسی ندارید.',
  GENERIC_ERROR: '⚠️ یک خطای غیرمنتظره رخ داد. لطفاً چند دقیقه دیگر دوباره تلاش کنید؛ اگر تکرار شد به ادمین اطلاع دهید.',
  CANCELLED: 'لغو شد. از منوی اصلی انتخاب کنید:',
  FORM_START: '📝 ارسال گزارش\n\nقدم ۱ — عکس، ویدیو یا فایل 📎\n۱ تا ۵ عکس از برنامه را بفرستید (تکی یا آلبوم). حتماً بنر نماد نسرا به همراه موضوع و تاریخ در تصاویر باشد.\n🎞 برای «تولیدات»، «خلاقانه» و «کنش مدرسان» به‌جای عکس یا همراه آن می‌توانید ویدیو (کلیپ، موشن گرافیک)، فایل (ورد، پاورپوینت، PDF و…) یا صوت هم بفرستید؛ روی هم حداکثر ۱۰ مورد.\n\nوقتی تمام شد دکمه «✅ پایان ارسال» را بزنید.',
  PHOTO_NEED_ONE: '⚠️ حداقل یک عکس، ویدیو یا فایل لازم است.',
  MEDIA_UNSUPPORTED: '⚠️ این نوع پیام پذیرفته نمی‌شود (مثل استیکر یا ویدیوی دایره‌ای).\nعکس، ویدیو، فایل (ورد، پاورپوینت، PDF…) یا صوت بفرستید.',
  IMAGE_AS_FILE: 'ℹ️ این تصویر به‌صورت «فایل» رسید و در کانال هم به شکل فایل (نه عکس) نمایش داده می‌شود.\nاگر می‌خواهید مثل عکس دیده شود: «🗑 پاک کردن همه و ارسال دوباره» را بزنید و هنگام ارسال، گزینه فشرده‌سازی (Compress) را روشن بگذارید.',
  MEDIA_WRONG_STEP: '⚠️ عکس و فایل فقط در قدم ۱ گرفته می‌شود.\nبرای عوض کردن عکس‌ها و فایل‌ها، در پیش‌نمایش «✏️ ویرایش» و بعد «📎 عکس و فایل‌ها» را بزنید.',
  ASK_TARGET: 'نوع مخاطب را انتخاب کنید:\n• عموم مردم ← حضوری، مجازی، تولیدات یا خلاقانه\n• ستاد ناحیه / حوزه و پایگاه ← کلاس توانمندسازی\n• تجمعات میادین ← حضوری یا خلاقانه\n• کنش مدرسان ← تبلیغ یا پژوهش',
  ASK_CLASS: 'نوع کلاس/برنامه را انتخاب کنید:',
  ASK_EMPOWER_AUD: 'نوع کلاس: #توانمندسازی\nمخاطبین کلاس را انتخاب کنید:',
  ASK_ACT: 'نوع کنش را انتخاب کنید:',
  ASK_DATE_ACT: 'تاریخ کنش (برگزاری یا تهیه):',
  ASK_OPERATION: 'نام عملیات را بنویسید؛ اگر ندارد دکمه «ندارد» را بزنید:',
  ASK_SUBJECT: 'موضوع برنامه را از پیشنهادهای زیر انتخاب کنید؛\nاگر موضوع دیگری است، خودتان بنویسید و بفرستید:',
  ASK_TEACHER: 'مدرس یا سخنران را انتخاب کنید (اجباری). اگر در لیست نیست «➕ مدرس جدید»:',
  ASK_PRODUCER: 'تولید کننده محتوا را از فهرست انتخاب کنید (اجباری). اگر در لیست نیست «➕ تولید کننده جدید»:',
  ASK_PRODUCER_NEW: '➕ تولید کننده جدید\nنام و نام خانوادگی تولید کننده را بنویسید:\n' + '⚠️ بدون عنوان، لقب، مسئولیت، درجه یا رتبه.\n✅ درست: حامد کمال\n❌ غلط: دکتر کمال، آقای کمال، دکتر حامد کمال',
  ASK_SUBJECT_PRODUCT: 'موضوع محتوا را از پیشنهادهای زیر انتخاب کنید؛\nاگر موضوع دیگری است، خودتان بنویسید و بفرستید:',
  ASK_SUB_EMPOWER: 'کلاس توانمندسازی حضوری برگزار شد یا مجازی؟',
  ASK_SUB_CREATIVE: 'بستر انتشار فعالیت خلاقانه را انتخاب کنید:',
  ASK_SUB_PRODUCT: 'نوع محتوا را انتخاب کنید:',
  ASK_SUB_ACT: 'کنش مدرس را انتخاب کنید:',
  ASK_VIEWS: 'تعداد بازدید را با عدد بنویسید (اگر دقیق نمی‌دانید، تقریبی؛ برای بنر، تلویزیون شهری، بروشور و ایستگاه: تعداد تقریبی مخاطبان):',
  VIEWS_BAD: '⚠️ عدد معتبر نیست. تعداد بازدید را با عدد بنویسید (مثلاً 1200):',
  ASK_LINK_ONLINE: 'لینک برگزاری را بفرستید (مثلاً لینک اتاق اسکای روم)؛ اگر ندارد «ندارد» را بزنید:',
  ASK_LINK_CREATIVE: 'لینک پست را بفرستید؛ اگر ندارد (مثلاً بنر یا بروشور) «ندارد» را بزنید:',
  ASK_DATE_PUBLISH: 'تاریخ انتشار:',
  ASK_TEACHER_NEW: '➕ مدرس جدید\nنام و نام خانوادگی مدرس را بنویسید:\n' + '⚠️ بدون عنوان، لقب، مسئولیت، درجه یا رتبه.\n✅ درست: حامد کمال\n❌ غلط: دکتر کمال، آقای کمال، دکتر حامد کمال',
  TEACHER_NAME_RULE: '⚠️ فقط نام و نام خانوادگی؛ بدون عنوان، لقب، مسئولیت، درجه یا رتبه.\n✅ درست: حامد کمال\n❌ غلط: دکتر کمال، آقای کمال، دکتر حامد کمال',
  ASK_DATE: 'تاریخ برگزاری:',
  ASK_YEAR: 'سال برگزاری (شمسی) را انتخاب کنید:',
  ASK_MONTH: 'ماه برگزاری را انتخاب کنید:',
  ASK_DAY: 'روز برگزاری را انتخاب کنید:',
  DATE_FUTURE: '⚠️ تاریخ برگزاری نمی‌تواند در آینده باشد.',
  ASK_HOUR: 'ساعت برگزاری را انتخاب کنید (۰۰ تا ۲۳):',
  ASK_MIN: 'دقیقه را انتخاب کنید:',
  ASK_PARTICIPANTS: 'تعداد شرکت‌کنندگان را با عدد بنویسید (۱ تا ۵۰۰۰):',
  PARTICIPANTS_BAD: '⚠️ عدد معتبر نیست. تعداد شرکت‌کنندگان را بین ۱ تا ۵۰۰۰ با عدد بنویسید:',
  PREVIEW_TITLE: '👀 پیش‌نمایش گزارش — اگر درست است «ارسال برای بررسی»، وگرنه «✏️ ویرایش»:',
  EDIT_ASK: 'کدام بخش را می‌خواهید ویرایش کنید؟',
  REPORT_SENT: '✅ گزارش ثبت شد و برای بررسی ارسال شد. نتیجه را همین‌جا به شما اعلام می‌کنم.',
  DECIDED_ALREADY: 'قبلاً درباره این گزارش تصمیم گرفته شده است.',
  REJECT_ASK: 'دلیل‌های رد را انتخاب کنید (چندانتخابی) و بعد «ثبت رد» را بزنید:',
  REJECT_MANUAL: '✉️ متن دلیل رد را در همین گروه بنویسید و ارسال کنید (پیام بعدی شما به‌عنوان دلیل ثبت می‌شود):',
  REJECT_NONE: 'حداقل یک دلیل انتخاب کنید یا توضیح دستی بنویسید.'
};

function getProp_(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}
function setProp_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, String(value));
}

// ---------- نرمال‌سازی ارقام، شماره، نام ----------
function toEnDigits_(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); })
    .replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); });
}
function normalizePhone_(raw) {
  if (raw === null || raw === undefined) return null;
  var s = toEnDigits_(raw).trim().replace(/[\s\-()]+/g, '');
  if (s.indexOf('+98') === 0) s = '0' + s.slice(3);
  else if (s.indexOf('0098') === 0) s = '0' + s.slice(4);
  else if (s.indexOf('98') === 0 && s.length === 12) s = '0' + s.slice(2);
  else if (s.indexOf('9') === 0 && s.length === 10) s = '0' + s;
  return /^09\d{9}$/.test(s) ? s : null;
}
function normalizeName_(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه').replace(/ؤ/g, 'و')
    .replace(/[ \t]+/g, ' ').trim();
}
// نام مدرس: فقط «نام و نام خانوادگی» (مثلاً حامد کمال)؛ بدون عنوان/لقب/مسئولیت/درجه/رتبه. خروجی: '' یعنی درست، وگرنه علت.
// «سید» عمداً در فهرست نیست (معمولاً جزء نام شناسنامه‌ای است).
var NAME_TITLES = ['دکتر', 'دکترای', 'مهندس', 'استاد', 'پروفسور', 'اقای', 'اقا', 'جناب', 'جنابعالی', 'خانم', 'سرکار', 'حاج', 'حاجی', 'حاجیه',
  'حجتالاسلام', 'حجهالاسلام', 'والمسلمین', 'ایتالله', 'ایهالله', 'شیخ', 'سردار', 'سرتیپ', 'سرلشکر', 'سرهنگ', 'سرگرد', 'سروان', 'ستوان',
  'سرباز', 'پاسدار', 'برادر', 'خواهر', 'مسئول', 'مسوول', 'فرمانده', 'رئیس', 'رییس', 'مدیر', 'معاون', 'کارشناس', 'مربی', 'مدرس', 'دبیر',
  'دانشجو', 'طلبه', 'dr', 'eng', 'mr', 'mrs', 'ms', 'prof'];
function instructorNameIssue_(raw) {
  var name = normalizeName_(raw);
  if (/[0-9۰-۹٠-٩]/.test(name)) return 'نام مدرس نباید عدد داشته باشد.';
  if (/[()\[\]{}:;؛،,.\/\\«»"!؟?@#_*+=|<>]/.test(name)) return 'فقط نام و نام خانوادگی را بنویسید؛ بدون توضیح، پرانتز یا علامت.';
  var tokens = name.split(/\s+/).filter(String);
  function key(t) { return String(t).replace(/[\u200c\u200d\u064B-\u0652\u0670]/g, '').replace(/[آأإ]/g, 'ا').replace(/ئ/g, 'ی').toLowerCase(); }
  var titles = NAME_TITLES.map(key);
  for (var i = 0; i < tokens.length; i++) {
    var one = key(tokens[i]), two = i + 1 < tokens.length ? one + key(tokens[i + 1]) : '';
    if (titles.indexOf(one) !== -1) return '«' + tokens[i] + '» عنوان/لقب است؛ فقط نام و نام خانوادگی را بنویسید.';
    if (two && titles.indexOf(two) !== -1) return '«' + tokens[i] + ' ' + tokens[i + 1] + '» عنوان/لقب است؛ فقط نام و نام خانوادگی را بنویسید.';
  }
  if (tokens.length < 2) return 'نام و نام خانوادگی هر دو لازم است (مثلاً «حامد کمال»).';
  if (name.length > 40 || tokens.length > 5) return 'نام مدرس خیلی بلند است؛ فقط نام و نام خانوادگی.';
  return '';
}
function normCmp_(raw) {
  return normalizeName_(raw).replace(/‌/g, ' ').replace(/\s+/g, ' ').toLowerCase();
}
function parseIntFa_(raw) {
  var s = toEnDigits_(raw).trim().replace(/[,\u066C]/g, '');
  return /^\d+$/.test(s) ? parseInt(s, 10) : null;
}
function validHashtag_(tag) {
  if (!tag) return false;
  tag = String(tag).trim();
  if (tag.charAt(0) !== '#' || tag.length < 2) return false;
  if (tag.indexOf('#', 1) !== -1) return false;
  return !/[\s()]/.test(tag);
}
