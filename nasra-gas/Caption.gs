// Caption.gs — کپشن کانال جداگانه برای هر نوع برنامه + تعریف قدم‌های فرم هر نوع.
// همه‌چیزِ وابسته به «نوع» (قدم‌های فرم، برچسب‌ها، کپشن، بخش‌های ویرایش پنل) فقط از همین‌جا خوانده می‌شود تا همیشه هماهنگ بمانند.
// فقط بات کپشن می‌سازد و هنگام ارسال parse_mode نمی‌فرستد (متن خام).
// ترتیب قدم‌های فرم و سطرهای کپشن = ترتیب ستون‌های همان بخش در فایل اکسل (نمونه گزارش۲)؛
// بخش‌هایی که فقط در کپشن هستند (ساعت، مدت، مکان، نام عملیات، بازدید) کنار بخش مرتبط یا آخر می‌آیند.

// نسخه فرم (ستون form_v): خالی = گزارش خیلی قدیمی ، 2 = کپشن جداگانه هر نوع (تا نسخه ۷) ، 3 = فرم و اکسل تازه (نسخه ۸)
// پست‌های قدیمی با همان قالب خودشان نمایش و ویرایش می‌شوند.
var FORM_VERSION = '3';

// ---------- قدم ۲: نوع مخاطب ----------
var TARGETS = ['عموم مردم', 'ستاد ناحیه', 'حوزه و پایگاه', 'تجمعات میادین', 'کنش مدرسان'];
// قدم ۳ هر مخاطب: نوع‌های قابل انتخاب (اگر فقط یک نوع باشد خودکار انتخاب می‌شود و قدم «نوع کلاس» ندارد)
var TARGET_TYPES = {
  'عموم مردم': ['حضوری', 'مجازی', 'تولیدات', 'خلاقانه'],
  'ستاد ناحیه': ['توانمندسازی'],
  'حوزه و پایگاه': ['توانمندسازی'],
  'تجمعات میادین': ['حضوری', 'خلاقانه'],
  'کنش مدرسان': ['کنش مدرسان']
};
// «مخاطبین» حضوری / مجازی / خلاقانه = همان انتخاب قدم ۲
var PUBLIC_AUDIENCES = ['عموم مردم', 'تجمعات میادین'];
// مخاطبین توانمندسازی (قدم ۳) — ترتیب را عوض نکنید (دکمه‌ها با شماره کار می‌کنند)؛ اضافه کردن به آخر هر فهرست مشکلی ندارد.
var EMPOWER_AUDIENCES = {
  'ستاد ناحیه': ['مسئول فضای مجازی حوزه', 'گروهان مدرسان', 'گروهان شبکه‌های اجتماعی', 'گروهان تولید محتوا', 'گروهان رصد', 'گروهان فناوری',
    'مسئولین فضای مجازی پایگاه', 'مسئولان هسته های فضای مجازی پایگاه های بعثت', 'ادمین‌های رسانه‌محله'],
  'حوزه و پایگاه': ['اعضای هسته های فضای مجازی پایگاه های بعثت', 'اعضای دسته سایبری پایگاه']
};
// «نوع مخاطب» کپشن و اکسل، جدا برای هر مخاطب: هر دو برگزار کننده ارکان و اعضا دارند
//   ستاد ناحیه ← ارکان: مسئول فضای مجازی حوزه ؛ اعضا: ۸ مخاطب دیگر
//   حوزه و پایگاه ← ارکان: اعضای هسته‌های فضای مجازی پایگاه‌های بعثت ؛ اعضا: اعضای دسته سایبری پایگاه
var EMPOWER_ARKAN = ['مسئول فضای مجازی حوزه', 'اعضای هسته های فضای مجازی پایگاه های بعثت'];
var EMPOWER_ORG_XL = { 'ستاد ناحیه': 'ستاد ناحیه', 'حوزه و پایگاه': 'حوزه' }; // ستون «برگزار کننده» برگه توانمندسازی

// زیرشاخه هر نوع — ترتیب را عوض نکنید (دکمه‌ها با شماره کار می‌کنند)؛ اضافه کردن به آخر فهرست مشکلی ندارد.
// خلاقانه ← بستر انتشار ، تولیدات ← نوع تولید ، کنش مدرسان ← کنش مدرس
var CLASS_SUBS = {
  'توانمندسازی': ['حضوری', 'مجازی'],
  'خلاقانه': ['#صدا_و_سیما', '#شبکه_های_اجتماعی', '#بنر', '#تلویزیون_شهری', '#ایستگاه_سواد_رسانه', '#بروشور'],
  'تولیدات': ['#کلیپ', '#یادداشت', '#پادکست', '#آلبوم', '#اینفوگرافیک', '#موشن_گرافیک', '#پوستر'],
  'کنش مدرسان': ['#تبلیغ', '#پژوهش']
};
// نام نمایشی/اکسلِ زیرشاخه‌هایی که با برداشتن # و _ درست درنمی‌آیند
var SUB_NAMES = { '#صدا_و_سیما': 'صداو سیما (انتشار کلیپ)', '#شبکه_های_اجتماعی': 'شبکه های اجتماعی (توزیع)' };
// «نوع کنش» هر کنش مدرس (در ستون place ذخیره می‌شود) — ترتیب را عوض نکنید
var TEACHER_ACTS = {
  '#تبلیغ': ['تجمع', 'نماز جمعه', 'همایش', 'گفتگو صداو سیما', 'بلاگری', 'سخنرانی مجازی مناسبتی'],
  '#پژوهش': ['جزوه', 'پاورپوینت', 'طرح درس']
};
// بستر برگزاری کلاس مجازی (فقط دکمه) — ستون «نوع کلاس» اکسل: سامانه نسرا ← آفلاین ، بقیه ← آنلاین
var ONLINE_PLATFORMS = ['سامانه نسرا', 'سامانه اسکای روم', 'بل میت'];
var OFFLINE_PLATFORMS = ['سامانه نسرا'];
var PRODUCT_PUBLISH = 'استانی'; // ستون «بستر انتشار» برگه تولیدات (همیشه)
var MAX_VIEWS = 10000000;
var STEP_PARENT = { teacherNew: 'teacher', year: 'date', month: 'date', day: 'date', minute: 'hour' };

// ---------- ابزارها ----------
function subLabel_(sub) { sub = String(sub || ''); return SUB_NAMES[sub] || sub.replace(/^#/, '').replace(/_/g, ' '); }
function tag_(s) { s = String(s || '').trim().replace(/^#/, ''); return s ? '#' + s.replace(/[\s\u200c]+/g, '_') : ''; } // «تجمعات میادین» ← #تجمعات_میادین
function cleanType_(t) { return String(t || '').replace(/^#/, ''); }
function hasSubs_(type) { return !!CLASS_SUBS[type]; }
function validSub_(type, sub) { return !!CLASS_SUBS[type] && CLASS_SUBS[type].indexOf(String(sub || '')) !== -1; }
function isOnlineClass_(type, sub) { return type === 'مجازی' || (type === 'توانمندسازی' && sub === 'مجازی'); }
function formV_(rep) { var v = num_(cellToStr_(rep && rep.form_v)); return v >= 2 ? v : 1; }
function isV2_(rep) { return formV_(rep) >= 2; } // کپشن جداگانه هر نوع (نسخه ۲ و ۳)
function isV3_(rep) { return formV_(rep) >= 3; }   // فرم و اکسل تازه
function onlineClassKind_(platform) { return OFFLINE_PLATFORMS.indexOf(String(platform || '')) !== -1 ? 'آفلاین' : 'آنلاین'; }
// برگزار کننده توانمندسازی از روی مخاطبین: «ستاد ناحیه» / «حوزه و پایگاه» / ''
function empowerOrgOf_(aud) {
  aud = String(aud || '');
  var orgs = Object.keys(EMPOWER_AUDIENCES);
  for (var i = 0; i < orgs.length; i++) if (EMPOWER_AUDIENCES[orgs[i]].indexOf(aud) !== -1) return orgs[i];
  return '';
}
// ارکان / اعضا هر مخاطب توانمندسازی ('' = مخاطب توانمندسازی نیست)
function empowerKindOf_(aud) {
  aud = String(aud || '');
  if (!empowerOrgOf_(aud)) return '';
  return EMPOWER_ARKAN.indexOf(aud) !== -1 ? 'ارکان' : 'اعضا';
}
function allEmpowerAudiences_() { return EMPOWER_AUDIENCES['ستاد ناحیه'].concat(EMPOWER_AUDIENCES['حوزه و پایگاه']); }
// نوع مخاطبِ قدم ۲؛ برای گزارش ذخیره‌شده از روی نوع و مخاطبین (گزارش قدیمی‌ای که معلوم نیست ← '' تا دوباره پرسیده شود)
function targetOf_(d) {
  if (!d) return '';
  var t = String(d.target || '');
  if (TARGETS.indexOf(t) !== -1) return t;
  var type = cleanType_(d.class_type), aud = String(d.audience || '');
  if (type === 'کنش مدرسان') return type;
  if (type === 'توانمندسازی') return empowerOrgOf_(aud);
  return PUBLIC_AUDIENCES.indexOf(aud) !== -1 && TARGET_TYPES[aud].indexOf(type) !== -1 ? aud : '';
}
// گزینه‌های «مخاطبین» هر نوع: توانمندسازی ← فهرست همان برگزار کننده (بدون آن: هر ۱۱ مورد) ؛ حضوری/خلاقانه ← عموم مردم یا تجمعات میادین
function audienceOptions_(d) {
  var type = cleanType_(d && d.class_type);
  if (type === 'توانمندسازی') return EMPOWER_AUDIENCES[String(d.target || '')] || allEmpowerAudiences_();
  return PUBLIC_AUDIENCES.filter(function (a) { return TARGET_TYPES[a].indexOf(type) !== -1; });
}
// مقدار ستون audience (و «مخاطبین» کپشن و اکسل) برای داده‌های فرم
function audienceOf_(d) {
  var t = targetOf_(d);
  if (PUBLIC_AUDIENCES.indexOf(t) !== -1) return t;
  if (EMPOWER_AUDIENCES[t]) return EMPOWER_AUDIENCES[t].indexOf(String(d.audience || '')) !== -1 ? String(d.audience) : '';
  return ''; // کنش مدرسان
}
// گزینه‌های «بستر» این گزارش (فقط کلاس مجازی؛ فقط دکمه)
function platformOptions_(d) { return isOnlineClass_(cleanType_(d && d.class_type), d && d.class_sub) ? ONLINE_PLATFORMS : []; }
function actOptions_(d) { return TEACHER_ACTS[String(d && d.class_sub || '')] || []; }

// ---------- قدم‌های فرم ----------
// قدم‌های بعد از «نوع کلاس/برنامه» برای هر نوع (به ترتیب ستون‌های اکسل)
function typeFlow_(type, sub) {
  if (type === 'مجازی') return ['date', 'duration', 'teacher', 'subject', 'participants', 'platform', 'link'];
  if (type === 'توانمندسازی') return ['aud', 'sub', 'date', 'hour', 'duration', 'subject', 'teacher', 'participants'].concat(sub === 'مجازی' ? ['platform', 'link'] : ['place']);
  if (type === 'خلاقانه') return ['date', 'subject', 'sub', 'views', 'link'];
  if (type === 'تولیدات') return ['teacher', 'subject', 'sub']; // تاریخ = روز ارسال (خودکار)
  if (type === 'کنش مدرسان') return ['date', 'teacher', 'subject', 'sub', 'act'];
  return ['date', 'hour', 'duration', 'teacher', 'subject', 'participants', 'place', 'operation']; // حضوری
}
// قدم‌های نسخه ۲ (تا نسخه ۷) — فقط برای کارت و ویرایش پنلِ پست‌های قدیمی
function typeFlowV2_(type, sub) {
  if (type === 'مجازی') return ['subject', 'teacher', 'date', 'duration', 'participants', 'platform', 'link'];
  if (type === 'توانمندسازی') return ['sub', 'subject', 'teacher', 'date', 'hour', 'duration', 'participants'].concat(sub === 'مجازی' ? ['platform', 'link'] : ['place']);
  if (type === 'خلاقانه') return ['sub', 'subject', 'date', 'views', 'platform', 'link'];
  if (type === 'تولیدات') return ['sub', 'teacher', 'subject'];
  return ['operation', 'subject', 'teacher', 'date', 'hour', 'duration', 'participants', 'place'];
}
function repFlow_(rep) { var t = cleanType_(rep.class_type); return isV3_(rep) ? typeFlow_(t, rep.class_sub) : typeFlowV2_(t, rep.class_sub); }
// قدم‌های فرم همکار: عکس ← نوع مخاطب ← (اگر چند نوع دارد: نوع کلاس) ← قدم‌های همان نوع
function formFlow_(d) {
  var types = TARGET_TYPES[targetOf_(d)], f = ['photos', 'target'];
  if (!types) return f;
  if (types.length > 1) f.push('class');
  return types.indexOf(String(d.class_type || '')) !== -1 ? f.concat(typeFlow_(d.class_type, d.class_sub)) : f;
}
function stepFilled_(d, step) {
  var o;
  switch (step) {
    case 'photos': return (d.photos || []).length > 0;
    case 'target': o = TARGET_TYPES[targetOf_(d)]; return !!o && (o.length > 1 || d.class_type === o[0]);
    case 'class': return (TARGET_TYPES[targetOf_(d)] || []).indexOf(String(d.class_type || '')) !== -1;
    case 'aud': return audienceOptions_(d).indexOf(String(d.audience || '')) !== -1;
    case 'sub': return validSub_(d.class_type, d.class_sub);
    case 'act': return actOptions_(d).indexOf(String(d.place || '')) !== -1;
    case 'operation': return d.operation_name !== undefined && d.operation_name !== null;
    case 'subject': return !!String(d.subject || '').trim();
    case 'teacher': return !!String(d.instructor_name || '').trim();
    case 'date': return num_(d.event_year) > 0 && num_(d.event_month) > 0 && num_(d.event_day) > 0;
    case 'hour': return /^\d\d:\d\d$/.test(String(d.event_time || ''));
    case 'duration': return num_(d.duration_min) > 0;
    case 'participants': case 'views': return num_(d.participants) > 0;
    case 'place': return !!String(d.place || '').trim();
    case 'platform': o = platformOptions_(d); return o.length ? o.indexOf(String(d.place || '')) !== -1 : !!String(d.place || '').trim();
    case 'link': return d.link !== undefined && d.link !== null; // '' یعنی «ندارد»
  }
  return true;
}
function firstMissing_(d) {
  var f = formFlow_(d);
  for (var i = 0; i < f.length; i++) if (!stepFilled_(d, f[i])) return f[i];
  return '';
}
function nextStep_(d, step) {
  var f = formFlow_(d), i = f.indexOf(STEP_PARENT[step] || step);
  return i === -1 || i + 1 >= f.length ? 'preview' : f[i + 1];
}
function prevStep_(d, step) {
  if (step === 'teacherNew') return 'teacher';
  if (step === 'year') return 'date';
  if (step === 'month') return 'year';
  if (step === 'day') return 'month';
  if (step === 'minute') return 'hour';
  var f = formFlow_(d), i = f.indexOf(step);
  if (step === 'preview') return f[f.length - 1];
  return i > 0 ? f[i - 1] : 'photos';
}
// «قدم ۴ از ۱۱» — تا وقتی نوع انتخاب نشده تعداد کل معلوم نیست
function stepNo_(d, step) {
  var f = formFlow_(d), i = f.indexOf(STEP_PARENT[step] || step);
  var k = faNum_(i + 1);
  return d && d.class_type ? 'قدم ' + k + ' از ' + faNum_(f.length) : 'قدم ' + k;
}
function faNum_(n) { return String(n).replace(/\d/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.charAt(+c); }); }
// برچسب هر بخش (دکمه‌های ویرایش همکار و پنل ادمین)
function stepLabel_(type, step) {
  var L = {
    photos: '📎 عکس و فایل‌ها', target: '👥 نوع مخاطب', class: '⭕️ نوع کلاس/برنامه', aud: '🎯 مخاطبین',
    sub: type === 'توانمندسازی' ? '🔀 حضوری یا مجازی' : type === 'تولیدات' ? '🎞 نوع محتوا' : type === 'کنش مدرسان' ? '🎓 کنش مدرس' : '📢 بستر انتشار',
    act: '🔖 نوع کنش', operation: '💢 نام عملیات', subject: type === 'تولیدات' ? '📄 موضوع محتوا' : '📄 موضوع',
    teacher: type === 'تولیدات' ? '👨‍🏫 تولید کننده' : type === 'کنش مدرسان' ? '👨‍🏫 مدرس' : '👨‍🏫 مدرس/سخنران',
    date: type === 'خلاقانه' ? '📆 تاریخ انتشار' : type === 'کنش مدرسان' ? '📆 تاریخ' : '📆 تاریخ برگزاری',
    hour: '⏰ ساعت برگزاری', duration: '⏳ مدت زمان', participants: '🚻 تعداد شرکت‌کنندگان', views: '👁 تعداد بازدید',
    place: '🏫 مکان برگزاری', platform: type === 'خلاقانه' ? '📢 بستر انتشار' : '💻 بستر برگزاری',
    link: type === 'خلاقانه' ? '🔗 لینک پست' : '🔗 لینک برگزاری'
  };
  return L[step] || step;
}
// نام کامل نوع برای پیام‌ها و کارت گزارش: «خلاقانه — بنر»
function classFullLabel_(type, sub) { return cleanType_(type) + (sub ? ' — ' + subLabel_(sub) : ''); }
// متن «مخاطب» کارت پنل: توانمندسازی ← «ستاد ناحیه، اعضا: گروهان مدرسان» ؛ بقیه ← همان مخاطبین
function audienceText_(rep) {
  var aud = String(rep && rep.audience || ''), org = empowerOrgOf_(aud);
  return org ? org + '، ' + empowerKindOf_(aud) + ': ' + aud : aud;
}
// تغییر نوع از پنل ادمین: نوع + زیرشاخه + مخاطبِ سازگار (گزارش نسخه ۲ به قالب تازه می‌رود؛ بخش خالی را ادمین تکمیل می‌کند)
function retypePatch_(rep, type, sub) {
  var old = cleanType_(rep && rep.class_type), aud = String(rep && rep.audience || '');
  if (aud === 'عموم') aud = 'عموم مردم';
  var opts = audienceOptions_({ class_type: type });
  var p = { class_type: type, class_sub: sub || '', form_v: FORM_VERSION,
    audience: opts.indexOf(aud) !== -1 ? aud : (opts.length && opts[0] === 'عموم مردم' ? 'عموم مردم' : '') };
  if (type === 'کنش مدرسان' || old === 'کنش مدرسان') p.place = ''; // «نوع کنش» با مکان/بستر یکی نیست
  return p;
}
// لینک: آدرس اینترنتی یا t.me ؛ خروجی: {link} یا {error}
function parseLinkInput_(raw) {
  var t = toEnDigits_(String(raw || '')).trim();
  if (/^(ندارد|نداره|ندارم|-|—)$/.test(t)) return { link: '' };
  t = t.replace(/\s+/g, '');
  if (!t || t.length > 300) return { error: 'لینک معتبر نیست.' };
  if (!/^(https?:\/\/)?([\w\u0600-\u06FF-]+\.)+[a-z\u0600-\u06FF]{2,}(\/\S*)?$/i.test(t)) return { error: 'لینک معتبر نیست؛ لینک را کامل کپی کنید (مثلاً https://…) یا «ندارد» را بزنید.' };
  return { link: t };
}

// ---------- کپشن‌ها ----------
function capLine_(label, v) {
  v = String(v === undefined || v === null ? '' : v).trim();
  return v.indexOf('\n') !== -1 ? label + ':\n' + v : label + ': ' + v; // متن چندخطی (مثلاً مکان) از خط بعد
}
function capHead_(f) {
  return [
    capLine_('📅 تاریخ درج در کانال', f.publish_jalali),
    '✅ نام استان: #اصفهان',
    '✅ معاونت: #نسرا',
    '🗓 ماه: #' + monthTag_(num_(f.event_year), num_(f.event_month)),
    capLine_('📍 ناحیه برگزار کننده', f.city_hashtag)
  ];
}
// قالب نسخه ۸ (form_v=3) — f: publish_jalali, city_hashtag, class_type, class_sub, operation_name, subject, instructor_name,
//   event_year, event_month, event_day, event_time, duration_min, participants, audience, place, link
function buildCaption_(f) {
  var t = cleanType_(f.class_type), sub = String(f.class_sub || ''), aud = String(f.audience || '');
  var date = formatJalali_(num_(f.event_year), num_(f.event_month), num_(f.event_day));
  var link = f.link ? String(f.link) : 'ندارد', L = capHead_(f);
  var teacher = capLine_('👨‍🏫 مدرس یا سخنران', f.instructor_name), subject = capLine_('📄 موضوع', f.subject);
  var people = capLine_('🚻 تعداد نفرات شرکت کننده', f.participants + ' نفر'), audLine = capLine_('👥 نوع مخاطبین', tag_(aud));
  var when = [capLine_('📆 تاریخ برگزاری', date), capLine_('⏰ ساعت برگزاری', f.event_time)], dur = capLine_('⏳ مدت زمان برگزاری', f.duration_min + ' دقیقه');
  if (t === 'توانمندسازی') {
    var org = empowerOrgOf_(aud), online = sub === 'مجازی';
    L.push(capLine_('⭕️ نوع کلاس/ برنامه', '#توانمندسازی (' + (online ? 'مجازی' : 'حضوری') + ')'), capLine_('🏛 برگزار کننده', tag_(org)),
      capLine_('👥 نوع مخاطب', tag_(empowerKindOf_(aud))), capLine_('🎯 مخاطبین', aud));
    L = L.concat(when, [dur, subject, teacher, people], online ? [capLine_('💻 بستر برگزاری', f.place), capLine_('🔗 لینک برگزاری', link)] : [capLine_('🏫 بستر / مکان برگزاری', f.place)]);
  } else if (t === 'مجازی') {
    L.push(capLine_('⭕️ نوع کلاس', '#مجازی'), audLine, when[0], dur, teacher, subject, people, capLine_('💻 بستر برگزاری', f.place), capLine_('🔗 لینک برگزاری', link));
  } else if (t === 'خلاقانه') {
    L.push(capLine_('⭕️ نوع فعالیت', '#خلاقانه'), audLine, capLine_('📆 تاریخ انتشار', date), subject, capLine_('📢 بستر انتشار', sub),
      capLine_('👁 تعداد بازدید', f.participants), capLine_('🔗 لینک پست', link));
  } else if (t === 'تولیدات') {
    L.push('⭕️ نوع فعالیت: #تولیدات', capLine_('👨‍🏫 تولید کننده', f.instructor_name), capLine_('📄 موضوع محتوا', f.subject), capLine_('🎞 نوع محتوا', sub));
  } else if (t === 'کنش مدرسان') {
    L.push('⭕️ نوع فعالیت: #کنش_مدرسان', capLine_('📆 تاریخ', date), capLine_('👨‍🏫 مدرس', f.instructor_name), subject,
      capLine_('🎓 کنش مدرس', sub), capLine_('🔖 نوع کنش', tag_(f.place)));
  } else { // حضوری (عموم مردم یا تجمعات میادین)
    L.push(capLine_('⭕️ نوع کلاس/ برنامه', '#' + t), audLine);
    L = L.concat(when, [dur, teacher, subject, people, capLine_('🏫 بستر / مکان برگزاری', f.place), capLine_('💢 نام عملیات', f.operation_name || 'ندارد')]);
  }
  return L.join('\n');
}

// قالب نسخه ۲ (form_v=2، تا نسخه ۷) — دست نزنید تا ویرایش پست‌های آن دوره همان شکل بماند
function audienceForV2_(type) {
  type = cleanType_(type);
  return type === 'توانمندسازی' ? 'گردان' : type === 'حضوری' || type === 'مجازی' ? 'عموم' : '';
}
function buildCaptionV2_(f) {
  var t = String(f.class_type || ''), sub = String(f.class_sub || '');
  var date = formatJalali_(num_(f.event_year), num_(f.event_month), num_(f.event_day));
  var L = capHead_(f), link = f.link ? String(f.link) : 'ندارد';
  if (t === 'خلاقانه') {
    L.push(capLine_('⭕️ نوع فعالیت', '#خلاقانه ' + sub), capLine_('📄 موضوع', f.subject), capLine_('📆 تاریخ انتشار', date),
      capLine_('👁 تعداد بازدید', f.participants), capLine_('📢 بستر انتشار', f.place), capLine_('🔗 لینک پست', link));
  } else if (t === 'تولیدات') {
    L.push('⭕️ نوع فعالیت: #تولیدات', capLine_('👨‍🏫 تولید کننده', f.instructor_name), capLine_('📄 موضوع محتوا', f.subject),
      capLine_('🎞 نوع محتوا', sub));
  } else if (isOnlineClass_(t, sub)) {
    L.push(capLine_('⭕️ نوع کلاس', t === 'مجازی' ? '#مجازی' : '#توانمندسازی (مجازی)'), capLine_('📄 موضوع', f.subject),
      capLine_('👨‍🏫 مدرس یا سخنران', f.instructor_name), capLine_('📆 تاریخ برگزاری', date));
    if (t === 'توانمندسازی') L.push(capLine_('⏰ ساعت برگزاری', f.event_time));
    L.push(capLine_('⏳ مدت زمان برگزاری', f.duration_min + ' دقیقه'), capLine_('🚻 تعداد نفرات شرکت کننده', f.participants + ' نفر'),
      capLine_('👥 نوع مخاطبین', '#' + (f.audience || audienceForV2_(t))), capLine_('💻 بستر برگزاری', f.place), capLine_('🔗 لینک برگزاری', link));
  } else {
    L.push(capLine_('⭕️ نوع کلاس/ برنامه', t === 'توانمندسازی' ? '#توانمندسازی (حضوری)' : '#' + t));
    if (t !== 'توانمندسازی') L.push(capLine_('💢 نام عملیات', f.operation_name || 'ندارد'));
    L.push(capLine_('📄 موضوع', f.subject), capLine_('👨‍🏫 مدرس یا سخنران', f.instructor_name), capLine_('📆 تاریخ برگزاری', date),
      capLine_('⏰ ساعت برگزاری', f.event_time), capLine_('⏳ مدت زمان برگزاری', f.duration_min + ' دقیقه'),
      capLine_('🚻 تعداد نفرات شرکت کننده', f.participants + ' نفر'), capLine_('👥 نوع مخاطبین', '#' + (f.audience || audienceForV2_(t))),
      capLine_('🏫 بستر / مکان برگزاری', f.place));
  }
  return L.join('\n');
}

// قالب خیلی قدیمی (form_v خالی) — دست نزنید تا ویرایش پست‌های قدیمی همان شکل بماند
function buildCaptionV1_(f) {
  var lines = [
    'تاریخ درج در کانال :' + f.publish_jalali,
    '⚜️ نام استان : #اصفهان',
    '✅  معاونت : #نسرا',
    '🗓  ماه : #' + monthTag_(num_(f.event_year), num_(f.event_month)),
    '⚜️ ناحیه برگزار کننده : ' + f.city_hashtag,
    'نوع کلاس/ برنامه:  #' + f.class_type,
    '💢 نام عملیات : ' + (f.operation_name || ''),
    '📄 موضوع : ' + f.subject,
    '👨‍🏫مدرس یا سخنران : ' + f.instructor_name,
    'تاریخ برگزاری:' + formatJalali_(num_(f.event_year), num_(f.event_month), num_(f.event_day)),
    '⏰ساعت برگزاری : ' + f.event_time,
    '⏳مدت زمان برگزاری :' + f.duration_min + ' دقیقه',
    '🚻 تعداد نفرات شرکت کننده :' + f.participants + ' نفر',
    '👥 نوع مخاطبین : #' + f.audience,
    '⭕️ بستر / مکان برگزاری : ',
    String(f.place || '')
  ];
  return lines.join('\n');
}

function captionFields_(src, cityHashtag, publishJalali) {
  return {
    publish_jalali: publishJalali, city_hashtag: cityHashtag,
    class_type: src.class_type, class_sub: src.class_sub || '', operation_name: src.operation_name || '',
    subject: src.subject, instructor_name: src.instructor_name,
    event_year: src.event_year, event_month: src.event_month, event_day: src.event_day,
    event_time: src.event_time, duration_min: src.duration_min,
    participants: src.participants, audience: src.audience, place: src.place, link: src.link || ''
  };
}
function captionFromData_(data, cityHashtag, publishJalali) { // فرم همکار (همیشه قالب تازه)
  var f = captionFields_(data, cityHashtag, publishJalali);
  f.audience = audienceOf_(data); // مخاطبین = انتخاب قدم ۲ (یا قدم ۳ توانمندسازی)
  return buildCaption_(f);
}
function captionFromReport_(rep, publishJalali) {
  var city = getCityById_(rep.city_id), f = captionFields_(rep, city ? city.hashtag : '', publishJalali), v = formV_(rep);
  return v >= 3 ? buildCaption_(f) : v === 2 ? buildCaptionV2_(f) : buildCaptionV1_(f);
}
