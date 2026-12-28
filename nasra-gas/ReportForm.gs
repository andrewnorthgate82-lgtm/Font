// ReportForm.gs — فرم ثبت گزارش (قدم‌ها برای هر نوع برنامه جداست؛ تعریفشان در Caption.gs) + پیش‌نمایش + ویرایش + اصلاحیه پس از رد
// در هر قدم «↩️ بازگشت» و «❌ انصراف» هست. قدم‌های دکمه‌ای پیام قبلی را ویرایش می‌کنند تا مصرف سهمیه کم شود.
// حالت ویرایش (از پیش‌نمایش یا اصلاحیه): بعد از هر قدم فقط بخش‌های ناقص پرسیده می‌شود و بعد پیش‌نمایش.

var FORM_SUBSTEPS = { year: 1, month: 1, day: 1, minute: 1, teacherNew: 1 };

function startReport_(chatId, tg, user) {
  if (!positionOf_(user && user.position)) { askRole_(chatId, tg, 'report'); return; } // همکار قدیمیِ بدون نقش: یک بار
  if (!canSubmitReports_(user)) { sendNoReportRole_(chatId, tg); return; } // نقشی که ارسال گزارش ندارد (🔐 دسترسی نقش‌ها)
  if ((isProvinceMedia_(user)) !== (num_(user.city_id) === PROVINCE_CITY_ID)) { tgSend_(chatId, '⚠️ نقش و ناحیه حساب شما با هم سازگار نیستند؛ از ادمین بخواهید ناحیه و نقش را اصلاح کند.'); return; }
  var lock = submitLockedFor_(user);
  if (lock) { tgSend_(chatId, submitLockText_(lock), mainMenuKb_(tg)); return; } // 🔒 ارسال گزارش موقتاً بسته است
  var s = getSession_(chatId, tg);
  s.state = 'form:photos';
  s.data = { photos: [], replacePhotos: false, editing: false, rid: 0, tp: 0 };
  if (isProvinceMedia_(user)) { s.data.class_type = 'توانمندسازی'; s.data.audience = 'مدیران رسانه‌محله در نواحی'; s.data.target = 'ستاد استان'; }
  saveSession_(chatId, tg, s);
  showStep_(chatId, tg, s, 'photos', 0);
}

function photosKb_(n) {
  var rows = [[btn_('✅ پایان ارسال (' + n + ')', 'pd')]];
  if (n > 0) rows.push([btn_('🗑 پاک کردن همه و ارسال دوباره', 'pz')]);
  rows.push([btn_('❌ انصراف', 'cx')]);
  return ikb_(rows);
}
// ---------- پیوست‌های قدم ۱ (عکس، ویدیو، فایل، صوت…) ----------
var MEDIA_NAMES = { photo: 'عکس', video: 'ویدیو', document: 'فایل', audio: 'صوت', voice: 'پیام صوتی', animation: 'گیف' };
var MEDIA_ORDER = ['photo', 'video', 'document', 'audio', 'voice', 'animation'];
// یک پیام تلگرام ← یک پیوست یا null (گیف قبل از document چون پیام گیف هر دو را دارد)
function formMediaOf_(msg) {
  function m(k, o) { return o && o.file_id ? { kind: k, file_id: String(o.file_id), file_unique_id: String(o.file_unique_id || '') } : null; }
  if (msg.photo && msg.photo.length) return m('photo', msg.photo[msg.photo.length - 1]);
  if (msg.video) return m('video', msg.video);
  if (msg.animation) return m('animation', msg.animation);
  if (msg.document) return m('document', msg.document);
  if (msg.audio) return m('audio', msg.audio);
  if (msg.voice) return m('voice', msg.voice);
  return null;
}
// «۳ عکس، ۱ ویدیو، ۲ فایل»
function mediaSummary_(items) {
  var c = {};
  (items || []).forEach(function (it) { var k = mediaKind_(it); c[k] = (c[k] || 0) + 1; });
  return MEDIA_ORDER.filter(function (k) { return c[k]; }).map(function (k) { return faNum_(c[k]) + ' ' + MEDIA_NAMES[k]; }).join('، ');
}
function mediaStatusText_(items) {
  return '📎 تا حالا دریافت شد: ' + mediaSummary_(items) + '\n(حداکثر ' + faNum_(CFG.MAX_MEDIA) + ' مورد، از جمله حداکثر ' + faNum_(CFG.MAX_PHOTOS) +
    ' عکس)\nمورد بعدی را بفرستید یا «✅ پایان ارسال» را بزنید.';
}
function stepOf_(session) { return String(session.state || '').replace('form:', ''); }


// بخش‌هایی که به «نوع» بستگی دارند؛ با عوض شدن نوع پاک می‌شوند تا دوباره (و درست) پرسیده شوند
// (گزینه‌های مخاطبین و نوع کنش در Caption.gs: audienceOptions_ ، actOptions_)
function resetTypeFields_(d) {
  ['class_sub', 'operation_name', 'event_year', 'event_month', 'event_day', 'event_time', 'hour', 'duration_min',
    'participants', 'audience', 'place', 'link', 'tmpY', 'tmpM'].forEach(function (k) { delete d[k]; });
}
// تولیدات قدم تاریخ ندارد: تاریخ = روز ارسال (برای دوره گزارش، ماه کپشن و فایل اکسل)
// «مخاطبین» حضوری/مجازی/تولیدات/خلاقانه = انتخاب قدم ۲ ؛ توانمندسازی = انتخاب قدم ۳ ؛ کنش مدرسان ← خالی
function fillAutoFields_(d) {
  if (d.class_type && (PUBLIC_AUDIENCES.indexOf(targetOf_(d)) !== -1 || targetOf_(d) === 'کنش مدرسان')) d.audience = audienceOf_(d);
  if (d.class_type && formFlow_(d).indexOf('date') === -1 && !(num_(d.event_year) > 0)) {
    var t = todayJalali_();
    d.event_year = t.jy; d.event_month = t.jm; d.event_day = t.jd;
  }
}
// قدم ۲: عموم مردم / ستاد ناحیه / حوزه و پایگاه / تجمعات میادین / کنش مدرسان
function targetRows_() { return rowsOf_(TARGETS, 'ag:', 2); }
function rowsOf_(labels, prefix, perRow) {
  var rows = [], row = [];
  labels.forEach(function (l, i) { row.push(btn_(l, prefix + i)); if (row.length === perRow) { rows.push(row); row = []; } });
  if (row.length) rows.push(row);
  return rows;
}

function showStep_(chatId, tg, s, step, editId) {
  var u = getUserByTg_(tg), d = s.data, type = d.class_type, text = '', rows = null, i;
  s.state = 'form:' + step;
  if (step === 'photos') {
    var n = (d.photos || []).length;
    text = n === 0 ? (provinceMediaReport_(d) ? '📷 تصویر یا تصاویر برنامه را بفرستید (حداکثر ' + faNum_(CFG.MAX_PHOTOS) + ' عکس). سپس «✅ پایان ارسال» را بزنید.' : TXT.FORM_START) : mediaStatusText_(d.photos);
    var sent = tgSend_(chatId, text, photosKb_(n));
    if (sent) d.photosMsg = sent.message_id;
    saveSession_(chatId, tg, s);
    return;
  }
  if (step === 'target') {
    text = TXT.ASK_TARGET; rows = targetRows_();
  } else if (step === 'class') {
    var tg2 = targetOf_(d);
    text = (tg2 === 'تجمعات میادین' ? 'مخاطب: ' + tag_(tg2) + '\n' : '') + TXT.ASK_CLASS; rows = rowsOf_(TARGET_TYPES[tg2] || [], 'cu:', 2);
  } else if (step === 'aud') {
    text = TXT.ASK_EMPOWER_AUD; rows = audienceOptions_(d).map(function (a, idx) { return [btn_(a, 'au:' + idx)]; });
  } else if (step === 'sub') {
    var subs = (CLASS_SUBS[type] || []).map(subLabel_);
    text = type === 'توانمندسازی' ? TXT.ASK_SUB_EMPOWER : type === 'تولیدات' ? TXT.ASK_SUB_PRODUCT : type === 'کنش مدرسان' ? TXT.ASK_SUB_ACT : TXT.ASK_SUB_CREATIVE;
    rows = rowsOf_(subs, 'sb:', 2);
  } else if (step === 'act') {
    text = 'کنش مدرس: ' + d.class_sub + '\n' + TXT.ASK_ACT; rows = rowsOf_(actOptions_(d), 'ak:', 2);
  } else if (step === 'operation') {
    text = TXT.ASK_OPERATION; rows = [[btn_('ندارد', 'op0')]];
  } else if (step === 'subject') {
    text = provinceMediaReport_(d) ? 'موضوع برنامه را بنویسید و بفرستید:' : (type === 'تولیدات' ? TXT.ASK_SUBJECT_PRODUCT : TXT.ASK_SUBJECT);
    rows = provinceMediaReport_(d) ? [] : SUBJECT_SUGGESTIONS.map(function (sj, idx) { return [btn_(sj, 'sj:' + idx)]; });
  } else if (step === 'teacher') {
    text = type === 'تولیدات' ? TXT.ASK_PRODUCER : TXT.ASK_TEACHER;
    var p = paginate_(listInstructors_(u.city_id), d.tp || 0, CFG.TEACHERS_PER_PAGE);
    rows = p.chunk.map(function (t) { return [btn_(t.name, 'te:' + t.instructor_id)]; });
    rows.push([btn_(type === 'تولیدات' ? '➕ تولید کننده جدید' : '➕ مدرس جدید', 'tn')]);
    var nav = [];
    if (p.page > 0) nav.push(btn_('⬅️ قبلی', 'tp:' + (p.page - 1)));
    if (p.page < p.total - 1) nav.push(btn_('بعدی ➡️', 'tp:' + (p.page + 1)));
    if (nav.length) rows.push(nav);
  } else if (step === 'teacherNew') {
    text = type === 'تولیدات' ? TXT.ASK_PRODUCER_NEW : TXT.ASK_TEACHER_NEW; rows = [];
  } else if (step === 'date') {
    text = type === 'خلاقانه' ? TXT.ASK_DATE_PUBLISH : type === 'کنش مدرسان' ? TXT.ASK_DATE_ACT : TXT.ASK_DATE;
    rows = [[btn_('امروز', 'dq:0'), btn_('دیروز', 'dq:-1'), btn_('۲ روز پیش', 'dq:-2')], [btn_('📅 تاریخ دیگر', 'dc')]];
  } else if (step === 'year') {
    text = TXT.ASK_YEAR; rows = []; var r3 = [], cur = todayJalali_().jy;
    for (i = cur; i > cur - 5; i--) { r3.push(btn_(String(i), 'dy:' + i)); if (r3.length === 3) { rows.push(r3); r3 = []; } }
    if (r3.length) rows.push(r3);
  } else if (step === 'month') {
    text = TXT.ASK_MONTH; rows = []; var rm = [];
    JALALI_MONTHS.forEach(function (m, idx) { rm.push(btn_(m, 'dm:' + (idx + 1))); if (rm.length === 3) { rows.push(rm); rm = []; } });
    if (rm.length) rows.push(rm);
  } else if (step === 'day') {
    text = TXT.ASK_DAY; rows = []; var rd = [], nd = daysInJalaliMonth_(d.tmpY, d.tmpM);
    for (i = 1; i <= nd; i++) { rd.push(btn_(String(i), 'dd:' + i)); if (rd.length === 7) { rows.push(rd); rd = []; } }
    if (rd.length) rows.push(rd);
  } else if (step === 'hour') {
    text = TXT.ASK_HOUR; rows = []; var rh = [];
    for (i = 0; i < 24; i++) { rh.push(btn_(pad2_(i), 'th:' + pad2_(i))); if (rh.length === 6) { rows.push(rh); rh = []; } }
    if (rh.length) rows.push(rh);
  } else if (step === 'minute') {
    text = TXT.ASK_MIN;
    rows = [CFG.MINUTES.map(function (m) { return btn_(m, 'tm:' + m); })];
  } else if (step === 'participants') {
    text = TXT.ASK_PARTICIPANTS; rows = [];
  } else if (step === 'views') {
    text = TXT.ASK_VIEWS; rows = [];
  } else if (step === 'link') {
    text = type === 'خلاقانه' ? TXT.ASK_LINK_CREATIVE : TXT.ASK_LINK_ONLINE; rows = [[btn_('ندارد', 'lk0')]];
  }
  if (!FORM_SUBSTEPS[step]) text = stepNo_(d, step) + ' — ' + text;
  rows = (rows || []).concat(backCancelRows_());
  var kb = ikb_(rows), res = null;
  if (editId) res = tgEdit_(chatId, editId, text, kb);
  if (!res) { res = tgSend_(chatId, text, kb); if (res) d.lastMsg = res.message_id; }
  saveSession_(chatId, tg, s);
}

// بعد از کامل شدن یک قدم: حالت عادی ← قدم بعدیِ همین نوع ؛ حالت ویرایش ← اولین بخش ناقص یا پیش‌نمایش
function goNext_(chatId, tg, s, doneStep, editId) {
  var d = s.data, nx;
  if (d.editing) {
    nx = firstMissing_(d);
    if (nx) { saveSession_(chatId, tg, s); showStep_(chatId, tg, s, nx, editId); return; }
    d.editing = false; saveSession_(chatId, tg, s);
    showPreview_(chatId, tg, s);
    return;
  }
  nx = nextStep_(d, doneStep);
  if (nx === 'preview') nx = firstMissing_(d) || 'preview';
  if (nx === 'preview') showPreview_(chatId, tg, s);
  else showStep_(chatId, tg, s, nx, editId);
}

function showPreview_(chatId, tg, s) {
  var u = getUserByTg_(tg), city = getCityById_(u.city_id), d = s.data;
  fillAutoFields_(d);
  var miss = firstMissing_(d);
  if (miss) {
    d.editing = true; saveSession_(chatId, tg, s);
    tgSend_(chatId, '⚠️ بخش «' + stepLabel_(d.class_type, miss) + '» هنوز کامل نشده است:');
    showStep_(chatId, tg, s, miss, 0);
    return;
  }
  s.state = 'form:preview'; saveSession_(chatId, tg, s);
  var caption = captionFromData_(d, city ? city.hashtag : '', todayJalaliStr_()); // پیش‌نمایش: تاریخ درج = امروز
  if (caption.length > CFG.CAPTION_LIMIT) {
    tgSend_(chatId, '⚠️ متن کپشن از حد مجاز تلگرام (' + CFG.CAPTION_LIMIT + ' حرف) بلندتر شده است (' +
      caption.length + ' حرف).\nلطفاً «موضوع» یا «مکان» را کوتاه‌تر کنید.', editFieldsKb_(d));
    return;
  }
  tgSendAlbum_(chatId, d.photos, caption);
  tgSend_(chatId, TXT.PREVIEW_TITLE, ikb_([
    [btn_('✅ ارسال برای بررسی', 'ps')],
    [btn_('✏️ ویرایش', 'pe'), btn_('❌ انصراف', 'cx')]
  ]));
}
function editFieldsKb_(d) {
  var rows = [], row = [];
  formFlow_(d).forEach(function (st) {
    row.push(btn_(stepLabel_(d.class_type, st), 'ef:' + st));
    if (row.length === 2) { rows.push(row); row = []; }
  });
  if (row.length) rows.push(row);
  rows.push([btn_('↩️ بازگشت به پیش‌نمایش', 'pw')]);
  rows.push([btn_('❌ انصراف', 'cx')]);
  return ikb_(rows);
}

// ---------- پیوست‌ها (تکی یا آلبوم؛ شمارنده با ویرایش همان پیام بالا می‌رود) ----------
// d.photos نام قدیمی را نگه داشته ولی هر نوع پیوست را دارد: {kind, file_id, file_unique_id}
function handleFormMedia_(msg, s) {
  var chatId = msg.chat.id, tg = msg.from.id, d = s.data, g = msg.media_group_id ? String(msg.media_group_id) : '';
  function once(flag) { // برای هر آلبوم یک هشدار، نه برای تک‌تک موردهایش
    if (!g) return true;
    if (d[flag] === g) return false;
    d[flag] = g; return true;
  }
  var it = formMediaOf_(msg);
  if (provinceMediaReport_(d) && it && it.kind !== 'photo') { tgSend_(chatId, 'لطفاً تصویر را به‌صورت عکس ارسال کنید.'); return; }
  if (!it) {
    if (once('warnG')) { tgSend_(chatId, TXT.MEDIA_UNSUPPORTED, photosKb_((d.photos || []).length)); saveSession_(chatId, tg, s); }
    return;
  }
  d.photos = d.photos || [];
  if (d.replacePhotos) { // در ویرایش: قبلی‌ها فقط با رسیدن اولین پیوست جدید کنار می‌روند
    d.photos = [];
    d.replacePhotos = false;
  }
  if (d.photos.some(function (x) { return it.file_unique_id && x.file_unique_id === it.file_unique_id; })) {
    if (once('dupG')) tgSend_(chatId, 'ℹ️ این مورد قبلاً دریافت شده بود و دوباره اضافه نشد.');
    saveSession_(chatId, tg, s);
    return;
  }
  var nPhotos = d.photos.filter(function (x) { return mediaKind_(x) === 'photo'; }).length;
  if (d.photos.length >= CFG.MAX_MEDIA || (it.kind === 'photo' && nPhotos >= CFG.MAX_PHOTOS)) {
    if (once('limitG')) {
      tgSend_(chatId, d.photos.length >= CFG.MAX_MEDIA ? '⚠️ حداکثر ' + faNum_(CFG.MAX_MEDIA) + ' مورد مجاز است؛ موارد اضافه پذیرفته نشدند.'
        : '⚠️ حداکثر ' + faNum_(CFG.MAX_PHOTOS) + ' عکس مجاز است؛ عکس‌های اضافه پذیرفته نشدند.', photosKb_(d.photos.length));
    }
    saveSession_(chatId, tg, s);
    return;
  }
  d.photos.push(it);
  if (it.kind === 'document' && /^image\//i.test(String(msg.document.mime_type || '')) && once('imgG')) tgSend_(chatId, TXT.IMAGE_AS_FILE);
  var n = d.photos.length, text = mediaStatusText_(d.photos), done = false;
  if (d.photosMsg) done = !!tgEdit_(chatId, d.photosMsg, text, photosKb_(n));
  if (!done) { var sent = tgSend_(chatId, text, photosKb_(n)); if (sent) d.photosMsg = sent.message_id; }
  saveSession_(chatId, tg, s);
}

// ---------- قدم‌های متنی ----------
// فرمی که پیش از نسخه ۹ نیمه‌کاره مانده و روی قدمِ حذف‌شده (مدت/مکان/بستر) است ← ادامه از قدم بعدیِ لازم
var RETIRED_STEPS = { duration: 1, place: 1, platform: 1 };
function resumeRetiredStep_(chatId, tg, s) {
  if (!RETIRED_STEPS[stepOf_(s)]) return false;
  var nx = firstMissing_(s.data || {});
  if (nx) showStep_(chatId, tg, s, nx, 0);
  else { s.data.editing = false; saveSession_(chatId, tg, s); showPreview_(chatId, tg, s); }
  return true;
}

function handleFormText_(msg, s) {
  var chatId = msg.chat.id, tg = msg.from.id, step = stepOf_(s), d = s.data;
  var u = getUserByTg_(tg), raw = String(msg.text || '').trim(), n;
  if (!isActiveEmployee_(u)) { denyEmployee_(chatId, tg); return; }
  if (resumeRetiredStep_(chatId, tg, s)) return;
  if (step === 'operation') {
    d.operation_name = raw; saveSession_(chatId, tg, s);
    goNext_(chatId, tg, s, 'operation', 0);
  } else if (step === 'subject') {
    if (!raw) { tgSend_(chatId, TXT.ASK_SUBJECT); return; }
    d.subject = raw; saveSession_(chatId, tg, s);
    goNext_(chatId, tg, s, 'subject', 0);
  } else if (step === 'teacherNew') {
    var name = normalizeName_(raw), issue = instructorNameIssue_(name);
    if (issue) { tgSend_(chatId, '⚠️ ' + issue + '\n\n' + TXT.TEACHER_NAME_RULE + '\n\nدوباره بنویسید:'); return; }
    var t = getOrCreateInstructor_(u.city_id, name, tg);
    d.instructor_id = t.instructor_id; d.instructor_name = t.name;
    saveSession_(chatId, tg, s);
    goNext_(chatId, tg, s, 'teacher', 0);
  } else if (step === 'participants') {
    n = parseIntFa_(raw);
    if (n === null || n < CFG.MIN_PARTICIPANTS || n > CFG.MAX_PARTICIPANTS) { tgSend_(chatId, TXT.PARTICIPANTS_BAD); return; }
    d.participants = n; saveSession_(chatId, tg, s);
    goNext_(chatId, tg, s, 'participants', 0);
  } else if (step === 'views') {
    n = parseIntFa_(raw);
    if (n === null || n < 1 || n > MAX_VIEWS) { tgSend_(chatId, TXT.VIEWS_BAD); return; }
    d.participants = n; saveSession_(chatId, tg, s);
    goNext_(chatId, tg, s, 'views', 0);
  } else if (step === 'link') {
    var lk = parseLinkInput_(raw);
    if (lk.error) { tgSend_(chatId, '⚠️ ' + lk.error, ikb_([[btn_('ندارد', 'lk0')]])); return; }
    d.link = lk.link; saveSession_(chatId, tg, s);
    goNext_(chatId, tg, s, 'link', 0);
  } else if (step === 'photos') {
    tgSend_(chatId, provinceMediaReport_(d) ? 'تصویر را به‌صورت عکس بفرستید یا روی «✅ پایان ارسال» بزنید.' : 'عکس، ویدیو یا فایل را بفرستید یا روی «✅ پایان ارسال» بزنید.');
  } else { // قدم‌های دکمه‌ای: نوع مخاطب، نوع، مخاطبین، زیرشاخه، نوع کنش، مدرس، تاریخ، ساعت، پیش‌نمایش
    tgSend_(chatId, 'لطفاً در این قدم از دکمه‌ها استفاده کنید 🙏');
  }
}

// ---------- دکمه‌های فرم ----------
function handleFormCb_(cb, s, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id, mid = cb.message.message_id;
  var u = getUserByTg_(tg);

  if (data === 'cx') {
    if (!String(s.state || '')) { // دکمه پیام قدیمی: فرم قبلاً ارسال یا بسته شده ← کاری انجام نمی‌شود، دکمه‌ها برداشته می‌شوند
      tgAnswerCb_(cb.id, 'این پیام قدیمی است؛ این فرم قبلاً ارسال یا بسته شده است. گزارش‌های ارسال‌شده را از «' + MENU.MY_REPORTS + '» ببینید.', true);
      tgEditMarkup_(chatId, mid, { inline_keyboard: [] });
      return;
    }
    var wasEdit = !!(s.data && s.data.pendingEdit), editRid = wasEdit ? num_(s.data.rid) : 0;
    clearSession_(chatId, tg); tgAnswerCb_(cb.id, 'لغو شد');
    if (wasEdit) tgSend_(chatId, '↩️ ویرایش لغو شد؛ نسخه قبلی گزارش شماره ' + editRid + ' همچنان در انتظار بررسی است.');
    if (isActiveEmployee_(u) || isAdminTg_(tg)) sendMainMenu_(chatId, tg);
    else tgSend_(chatId, TXT.CANCELLED);
    return;
  }
  if (!isActiveEmployee_(u)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  var step = stepOf_(s), parts = data.split(':'), p = parts[0], v = parts[1], d = s.data || {};
  function stale() { tgAnswerCb_(cb.id, 'این دکمه دیگر فعال نیست.', true); }

  if (String(s.state || '').indexOf('form:') !== 0) { stale(); tgEditMarkup_(chatId, mid, { inline_keyboard: [] }); return; }
  if (RETIRED_STEPS[step]) { tgAnswerCb_(cb.id, 'این قدم از فرم برداشته شد؛ ادامه فرم 👇'); resumeRetiredStep_(chatId, tg, s); return; } // دکمه فرمِ تمام‌شده یا لغوشده ← دکمه‌ها برداشته می‌شوند

  if (data === 'bk') {
    tgAnswerCb_(cb.id);
    if (d.editing && !FORM_SUBSTEPS[step] && !firstMissing_(d)) {
      d.editing = false; saveSession_(chatId, tg, s);
      showPreview_(chatId, tg, s);
    } else showStep_(chatId, tg, s, prevStep_(d, step), mid);
    return;
  }
  if (data === 'pd') {
    if (step !== 'photos') { stale(); return; }
    if (!(d.photos || []).length) { tgAnswerCb_(cb.id, TXT.PHOTO_NEED_ONE, true); return; }
    d.replacePhotos = false; // در ویرایش، اگر چیز تازه‌ای نفرستاد قبلی‌ها می‌مانند
    tgAnswerCb_(cb.id); goNext_(chatId, tg, s, 'photos', 0); return;
  }
  if (data === 'pz') { // پاک کردن همه پیوست‌های قدم ۱ و ارسال دوباره
    if (step !== 'photos') { stale(); return; }
    d.photos = []; d.replacePhotos = false;
    tgAnswerCb_(cb.id, 'پاک شد؛ دوباره بفرستید.');
    if (tgEdit_(chatId, mid, TXT.FORM_START, photosKb_(0))) d.photosMsg = mid;
    else { var zs = tgSend_(chatId, TXT.FORM_START, photosKb_(0)); if (zs) d.photosMsg = zs.message_id; }
    saveSession_(chatId, tg, s);
    return;
  }
  function pick(list) { return /^\d+$/.test(String(v)) ? list[num_(v)] : undefined; }
  if (p === 'ag') { // نوع مخاطب ← نوع‌های قدم ۳ (ستاد ناحیه / حوزه و پایگاه ← توانمندسازی خودکار ، کنش مدرسان ← خودکار)
    var ag = pick(TARGETS);
    if (step !== 'target' || !ag) { stale(); return; }
    var types = TARGET_TYPES[ag];
    if (ag !== targetOf_(d)) { // مخاطب عوض شد: نوعِ ناسازگار و بخش‌های وابسته‌اش دوباره پرسیده می‌شوند؛ بقیه حفظ می‌شود
      if (types.indexOf(String(d.class_type || '')) === -1) { resetTypeFields_(d); delete d.class_type; }
      else if (EMPOWER_AUDIENCES[ag] && EMPOWER_AUDIENCES[ag].indexOf(String(d.audience || '')) === -1) delete d.audience;
    }
    d.target = ag;
    if (types.length === 1) d.class_type = types[0];
    saveSession_(chatId, tg, s); tgAnswerCb_(cb.id, types.length === 1 ? 'نوع کلاس: ' + tag_(types[0]) : ag);
    goNext_(chatId, tg, s, 'target', mid); return;
  }
  if (p === 'cu') { // نوع کلاس (عموم مردم: ۴ نوع ، تجمعات میادین: حضوری / خلاقانه)
    var tl = TARGET_TYPES[targetOf_(d)] || [], nt = pick(tl);
    if (step !== 'class' || !nt || tl.length < 2) { stale(); return; }
    if (nt !== d.class_type) resetTypeFields_(d); // نوع عوض شد: بخش‌های وابسته به نوع دوباره پرسیده می‌شوند
    d.class_type = nt; saveSession_(chatId, tg, s); tgAnswerCb_(cb.id);
    goNext_(chatId, tg, s, 'class', mid); return;
  }
  if (p === 'au') { // مخاطبین توانمندسازی
    var au = pick(audienceOptions_(d));
    if (step !== 'aud' || !au) { stale(); return; }
    d.audience = au; saveSession_(chatId, tg, s); tgAnswerCb_(cb.id, cut_(au, 150));
    goNext_(chatId, tg, s, 'aud', mid); return;
  }
  if (p === 'sb') {
    var sub = pick(CLASS_SUBS[d.class_type] || []);
    if (step !== 'sub' || !sub) { stale(); return; }
    if (sub !== d.class_sub && (d.class_type === 'توانمندسازی' || d.class_type === 'کنش مدرسان')) { delete d.place; delete d.link; } // حضوری ↔ مجازی ، تبلیغ ↔ پژوهش
    d.class_sub = sub; saveSession_(chatId, tg, s); tgAnswerCb_(cb.id, subLabel_(sub));
    goNext_(chatId, tg, s, 'sub', mid); return;
  }
  if (p === 'ak') { // نوع کنش (در ستون place)
    var ak = pick(actOptions_(d));
    if (step !== 'act' || !ak) { stale(); return; }
    d.place = ak; saveSession_(chatId, tg, s); tgAnswerCb_(cb.id, ak);
    goNext_(chatId, tg, s, 'act', mid); return;
  }
  if (data === 'op0') {
    if (step !== 'operation') { stale(); return; }
    d.operation_name = ''; saveSession_(chatId, tg, s); tgAnswerCb_(cb.id); goNext_(chatId, tg, s, 'operation', mid); return;
  }
  if (p === 'sj') { // پیشنهاد موضوع
    var subj = /^\d+$/.test(String(v)) ? SUBJECT_SUGGESTIONS[num_(v)] : null;
    if (step !== 'subject' || !subj || provinceMediaReport_(d)) { stale(); return; }
    d.subject = subj; saveSession_(chatId, tg, s); tgAnswerCb_(cb.id, subj);
    goNext_(chatId, tg, s, 'subject', mid); return;
  }
  if (p === 'tp') { if (step !== 'teacher') { stale(); return; } d.tp = num_(v); saveSession_(chatId, tg, s); tgAnswerCb_(cb.id); showStep_(chatId, tg, s, 'teacher', mid); return; }
  if (data === 'tn') { if (step !== 'teacher') { stale(); return; } tgAnswerCb_(cb.id); showStep_(chatId, tg, s, 'teacherNew', mid); return; }
  if (p === 'te') {
    if (step !== 'teacher') { stale(); return; }
    var t = getInstructorInCity_(num_(v), u.city_id); // فقط شهرستان خود کارمند
    if (!t) { tgAnswerCb_(cb.id, 'این نام در فهرست شهرستان شما یافت نشد.', true); return; }
    d.instructor_id = t.instructor_id; d.instructor_name = t.name;
    saveSession_(chatId, tg, s); tgAnswerCb_(cb.id); goNext_(chatId, tg, s, 'teacher', mid); return;
  }
  if (data === 'dc') { if (step !== 'date') { stale(); return; } tgAnswerCb_(cb.id); showStep_(chatId, tg, s, 'year', mid); return; }
  if (p === 'dq') {
    if (step !== 'date') { stale(); return; }
    var dq = jalaliOffset_(Math.max(-2, Math.min(0, num_(v))));
    d.event_year = dq.jy; d.event_month = dq.jm; d.event_day = dq.jd;
    saveSession_(chatId, tg, s); tgAnswerCb_(cb.id); goNext_(chatId, tg, s, 'date', mid); return;
  }
  if (p === 'dy') { if (step !== 'year') { stale(); return; } d.tmpY = num_(v); saveSession_(chatId, tg, s); tgAnswerCb_(cb.id); showStep_(chatId, tg, s, 'month', mid); return; }
  if (p === 'dm') { if (step !== 'month') { stale(); return; } d.tmpM = num_(v); saveSession_(chatId, tg, s); tgAnswerCb_(cb.id); showStep_(chatId, tg, s, 'day', mid); return; }
  if (p === 'dd') {
    if (step !== 'day') { stale(); return; }
    if (isFutureJalali_(d.tmpY, d.tmpM, num_(v))) {
      tgAnswerCb_(cb.id, TXT.DATE_FUTURE, true);
      showStep_(chatId, tg, s, 'date', mid); return;
    }
    d.event_year = d.tmpY; d.event_month = d.tmpM; d.event_day = num_(v);
    saveSession_(chatId, tg, s); tgAnswerCb_(cb.id); goNext_(chatId, tg, s, 'date', mid); return;
  }
  if (p === 'th') { if (step !== 'hour') { stale(); return; } d.hour = v; saveSession_(chatId, tg, s); tgAnswerCb_(cb.id); showStep_(chatId, tg, s, 'minute', mid); return; }
  if (p === 'tm') {
    if (step !== 'minute') { stale(); return; }
    d.event_time = (d.hour || '00') + ':' + v;
    saveSession_(chatId, tg, s); tgAnswerCb_(cb.id); goNext_(chatId, tg, s, 'hour', mid); return;
  }
  if (data === 'lk0') {
    if (step !== 'link') { stale(); return; }
    d.link = ''; saveSession_(chatId, tg, s); tgAnswerCb_(cb.id); goNext_(chatId, tg, s, 'link', mid); return;
  }
  if (data === 'pe') { tgAnswerCb_(cb.id); tgSend_(chatId, TXT.EDIT_ASK, editFieldsKb_(d)); return; }
  if (data === 'pw') { tgAnswerCb_(cb.id); showPreview_(chatId, tg, s); return; }
  if (p === 'ef') {
    if (formFlow_(d).indexOf(v) === -1) { stale(); return; } // بخشی که در این نوع نیست
    d.editing = true;
    if (v === 'photos') { d.replacePhotos = true; tgAnswerCb_(cb.id, 'عکس/فایل‌های جدید را بفرستید؛ با رسیدن اولین مورد جدید، همه قبلی‌ها کنار می‌روند. اگر پشیمان شدید «✅ پایان ارسال» را بزنید تا قبلی‌ها بمانند.'); }
    else tgAnswerCb_(cb.id);
    saveSession_(chatId, tg, s);
    showStep_(chatId, tg, s, v, 0);
    return;
  }
  if (data === 'ps') {
    if (step !== 'preview') { stale(); return; }
    if (!canSubmitReports_(u)) { clearSession_(chatId, tg); tgAnswerCb_(cb.id); sendNoReportRole_(chatId, tg); return; }
    if (isProvinceMedia_(u) !== provinceMediaReport_(d) || (isProvinceMedia_(u) && num_(u.city_id) !== PROVINCE_CITY_ID)) { clearSession_(chatId, tg); tgAnswerCb_(cb.id, 'نقش یا ناحیه تغییر کرده؛ فرم تازه باز کنید.', true); return; } // نقش یا دسترسی در این فاصله عوض شده
    var lock = !num_(s.data.rid) && submitLockedFor_(u); // فقط گزارش تازه؛ اصلاح ردشده و ویرایش در انتظار آزاد است
    if (lock) { // فرم پاک نمی‌شود؛ بعد از باز شدن، همین «✅ ارسال برای بررسی» دوباره زده شود
      tgAnswerCb_(cb.id, 'ارسال گزارش فعلاً بسته است؛ فرم شما ذخیره ماند.', true);
      tgSend_(chatId, submitLockText_(lock) + '\n\n📝 فرم شما پاک نشد؛ بعد از باز شدن، روی همان پیش‌نمایش «✅ ارسال برای بررسی» را بزنید.');
      return;
    }
    submitReport_(cb, s, u); return;
  }
  tgAnswerCb_(cb.id);
}

function submitReport_(cb, s, u) {
  var chatId = cb.message.chat.id, tg = cb.from.id, d = s.data;
  if (!submitAllowed_(tg)) {
    tgAnswerCb_(cb.id, '⚠️ خیلی تند! در هر دقیقه حداکثر ' + CFG.MAX_REPORTS_PER_MINUTE + ' گزارش می‌توانید برای بررسی بفرستید. کمی صبر کنید.', true);
    return;
  }
  fillAutoFields_(d);
  if (firstMissing_(d)) { tgAnswerCb_(cb.id); showPreview_(chatId, tg, s); return; }
  var city = getCityById_(u.city_id);
  var caption = captionFromData_(d, city ? city.hashtag : '', todayJalaliStr_());
  if (caption.length > CFG.CAPTION_LIMIT) { tgAnswerCb_(cb.id, 'کپشن بلندتر از حد مجاز است؛ موضوع یا مکان را کوتاه کنید.', true); return; }
  tgAnswerCb_(cb.id, 'در حال ارسال برای بررسی…');
  var flow = formFlow_(d);
  function has(x) { return flow.indexOf(x) !== -1; }
  var rep = { // فقط بخش‌های همین نوع ذخیره می‌شوند (بقیه خالی)
    submitter_telegram_id: tg, employee_name: u.full_name, city_id: u.city_id,
    instructor_id: has('teacher') ? d.instructor_id || '' : '', instructor_name: has('teacher') ? d.instructor_name || '' : '',
    status: 'pending', class_type: d.class_type, class_sub: has('sub') ? d.class_sub : '',
    operation_name: has('operation') ? d.operation_name || '' : '',
    subject: d.subject,
    event_jalali: formatJalali_(d.event_year, d.event_month, d.event_day),
    event_gregorian: jalaliToGregStr_(d.event_year, d.event_month, d.event_day),
    event_year: d.event_year, event_month: d.event_month, event_day: d.event_day,
    event_time: has('hour') ? d.event_time : '', duration_min: '', // از نسخه ۹ مدت، مکان و بستر پرسیده نمی‌شود
    participants: has('participants') || has('views') ? d.participants : '',
    audience: audienceOf_(d), place: has('act') ? d.place : '', // ستون place فقط «نوع کنش» کنش مدرسان
    link: has('link') ? d.link || '' : '', form_v: FORM_VERSION,
    publish_jalali: '', published_caption: '', channel_message_ids: '[]',
    review_chat_id: '', review_album_ids: '[]', review_info_id: '',
    decided_by: '', decided_at: '', resubmit_count: 0, score: '', score_by: '', notice_msg_id: '', // ارسال مجدد ← امتیاز قبلی پاک می‌شود
    submitter_position: positionOf_(u.position) // نقش فرستنده در همین لحظه (برای خواهر/برادر فایل اکسل)
  };
  var rid, old = null;
  if (d.rid) { // ارسال مجدد گزارش ردشده (شمارنده +۱) یا ویرایش گزارشِ هنوز بررسی‌نشده — همان ردیف
    old = getReport_(d.rid);
    var mine = old && num_(old.submitter_telegram_id) === num_(tg) && num_(old.city_id) === num_(u.city_id);
    if (!mine || (d.pendingEdit ? !pendingEditable_(old) : old.status !== 'rejected')) {
      tgSend_(chatId, d.pendingEdit ? '⚠️ ادمین در این فاصله درباره این گزارش تصمیم گرفت (یا حذف شد)؛ ویرایش ثبت نشد.' : '⚠️ این گزارش دیگر قابل ارسال مجدد نیست.');
      clearSession_(chatId, tg); return;
    }
    rep.resubmit_count = num_(old.resubmit_count) + (d.pendingEdit ? 0 : 1);
    rep.created_at = old.created_at;
    updateReport_(d.rid, rep);
    setReportPhotos_(d.rid, d.photos);
    rid = d.rid;
    if (d.pendingEdit) { // پیام‌های نسخه قبلی از گروه بررسی برداشته می‌شوند تا روی نسخه کهنه تصمیم گرفته نشود
      withdrawReviewMsgs_(old, '✏️ همکار این گزارش را ویرایش کرد؛ نسخه تازه پایین‌تر در گروه است.');
      if (num_(old.notice_msg_id)) tgEditMarkup_(chatId, num_(old.notice_msg_id), { inline_keyboard: [] });
    }
  } else rid = createReport_(rep, d.photos);

  var sent = sendReportToReview_(getReport_(rid), d.pendingEdit ? '✏️ نسخه ویرایش‌شده توسط همکار' : '');
  clearSession_(chatId, tg);
  // همان پیام پیش‌نمایش ← «در انتظار بررسی» + ✏️ ویرایش / 🗑 حذف (تا وقتی ادمین تصمیم نگرفته)
  if (tgEdit_(chatId, cb.message.message_id, pendingMsgText_(rid, d.subject), pendingKb_(rid))) updateReport_(rid, { notice_msg_id: cb.message.message_id });
  tgSend_(chatId, TXT.REPORT_SENT, mainMenuKb_(tg));
  if (!sent) superadminTgs_().forEach(function (a) {
    tgSend_(a, '⚠️ گروه بررسی هنوز تنظیم نشده و یک گزارش در انتظار مانده است. بات را به گروه بررسی اضافه کنید و در گروه /here بفرستید.');
  });
}

// اصلاح و ارسال مجدد — فرم با داده‌های قبلی باز می‌شود (نه از صفر). گزارش قدیمی (پیش از نسخه ۸) با فرم تازه
// باز می‌شود و فقط بخش‌های تازه یا ناسازگارش (مثلاً نوع مخاطب، بستر یا زیرشاخه) پرسیده می‌شود.
function handleResubmitCb_(cb, session, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id;
  var u = getUserByTg_(tg);
  if (!isActiveEmployee_(u)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  var rid = num_(data.split(':')[1]);
  var r = getReport_(rid);
  if (!r || num_(r.submitter_telegram_id) !== num_(tg) || num_(r.city_id) !== num_(u.city_id)) {
    tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return;
  }
  if (!canSubmitReports_(u)) { tgAnswerCb_(cb.id); sendNoReportRole_(chatId, tg); return; }
  if (r.status !== 'rejected') { tgAnswerCb_(cb.id, 'این گزارش در وضعیت ردشده نیست و قابل اصلاح نمی‌باشد.', true); return; }
  var s = getSession_(chatId, tg);
  s.data = formDataFromReport_(r);
  s.state = 'form:preview';
  saveSession_(chatId, tg, s);
  tgAnswerCb_(cb.id);
  tgSend_(chatId, 'اطلاعات قبلی گزارش بازیابی شد؛ پیش‌نمایش را ببینید و با «✏️ ویرایش» اصلاح کنید:');
  showPreview_(chatId, tg, s);
}
// داده‌های فرم از ردیف گزارش (اصلاح و ارسال مجدد / ویرایش گزارش در انتظار)
function formDataFromReport_(r) {
  var rid = num_(r.report_id), v2 = isV2_(r), data = {
    photos: getReportMedia_(rid),
    editing: false, rid: rid, tp: 0,
    class_type: String(r.class_type || '').replace(/^#/, ''), operation_name: String(r.operation_name || ''), subject: String(r.subject || ''),
    instructor_id: r.instructor_id, instructor_name: String(r.instructor_name || ''),
    event_year: num_(r.event_year), event_month: num_(r.event_month), event_day: num_(r.event_day),
    event_time: String(cellToStr_(r.event_time) || ''), hour: String(cellToStr_(r.event_time) || '00:00').split(':')[0],
    duration_min: num_(r.duration_min), participants: num_(r.participants),
    audience: String(r.audience || ''), place: String(r.place || '')
  };
  if (r.class_sub) data.class_sub = String(r.class_sub);
  if (v2) data.link = String(r.link || ''); // گزارش خیلی قدیمی لینک نداشت ← پرسیده می‌شود
  if (!isV3_(r)) { // گزارش پیش از نسخه ۸: «عموم» یا نوعی که فقط یک مخاطب دارد ← «عموم مردم» ؛ بقیه (مثل «گردان») ← نوع مخاطب دوباره پرسیده می‌شود
    var ao = audienceOptions_(data);
    if (data.audience === 'عموم' || (ao.length === 1 && ao[0] === 'عموم مردم')) data.audience = 'عموم مردم';
  }
  data.target = targetOf_(data);
  if (!data.target) delete data.target;
  return data;
}

// ---------- گزارش ارسال‌شده و هنوز بررسی‌نشده: ✏️ ویرایش / 🗑 حذف (همکار) ----------
// دکمه‌ها زیر همان پیام پیش‌نمایش می‌آیند و تا وقتی ادمین تایید یا رد نکرده کار می‌کنند؛ بعد از تصمیم ادمین برداشته می‌شوند.
// ue:rid ویرایش ← فرم با داده‌های قبلی (تا ارسال دوباره، نسخه قبلی در انتظار می‌ماند) ؛ ud:rid ← پرسش ← uy:rid حذف / un:rid انصراف
function pendingEditable_(r) { return !!r && r.status === 'pending' && String(r.decided_by || '') === ''; }
function pendingMsgText_(rid, subject) {
  return '📨 گزارش شماره ' + rid + ' — در انتظار بررسی ادمین' + (subject ? '\nموضوع: ' + subject : '') +
    '\n\nتا وقتی ادمین تصمیم نگرفته، می‌توانید گزارش را ویرایش یا حذف کنید:';
}
function pendingKb_(rid) { return ikb_([[btn_('✏️ ویرایش گزارش', 'ue:' + rid), btn_('🗑 حذف گزارش', 'ud:' + rid)]]); }
// پیام‌های بررسی این گزارش در گروه: آلبوم و پیام دکمه‌ها پاک می‌شوند؛ اگر پیام دکمه‌ها پاک نشد، بی‌دکمه با note
function withdrawReviewMsgs_(r, note) {
  var g = num_(r.review_chat_id), info = num_(r.review_info_id);
  if (!g) return;
  safeJsonArr_(cellToStr_(r.review_album_ids)).forEach(function (id) { tgDelete_(g, num_(id)); });
  if (info && !tgDelete_(g, info)) tgEdit_(g, info, reviewHeader_(r) + '\n\n' + note, null);
}
function handlePendingCb_(cb, s, data) {
  var chatId = cb.message.chat.id, tg = cb.from.id, mid = cb.message.message_id, u = getUserByTg_(tg);
  var p = data.split(':')[0], rid = num_(data.split(':')[1]), r = getReport_(rid);
  if (!isActiveEmployee_(u) || !r || num_(r.submitter_telegram_id) !== num_(tg)) { tgAnswerCb_(cb.id, TXT.NO_ACCESS, true); return; }
  if (!pendingEditable_(r)) {
    tgAnswerCb_(cb.id, r.status === 'approved' ? 'این گزارش تایید و منتشر شده و دیگر قابل ویرایش یا حذف نیست.'
      : r.status === 'rejected' ? 'این گزارش رد شده است؛ از دکمه «✏️ اصلاح و ارسال مجدد» در پیام رد استفاده کنید.'
      : r.status === 'deleted' ? 'این گزارش حذف شده است.' : 'ادمین در حال تصمیم‌گیری درباره این گزارش است.', true);
    tgEditMarkup_(chatId, mid, { inline_keyboard: [] });
    return;
  }
  if (p === 'ud') {
    tgAnswerCb_(cb.id);
    tgEdit_(chatId, mid, '🗑 گزارش شماره ' + rid + ' (موضوع: ' + r.subject + ') کاملاً حذف شود؟\nاز گروه بررسی هم برداشته می‌شود و برگشت ندارد.',
      ikb_([[btn_('🗑 بله، حذف شود', 'uy:' + rid), btn_('↩️ نه، برگرد', 'un:' + rid)]]));
    return;
  }
  if (p === 'un') { tgAnswerCb_(cb.id); tgEdit_(chatId, mid, pendingMsgText_(rid, r.subject), pendingKb_(rid)); return; }
  if (p === 'uy') {
    updateReport_(rid, { status: 'deleted', notice_msg_id: '' });
    withdrawReviewMsgs_(r, '🗑 همکار این گزارش را پیش از بررسی حذف کرد.');
    log_('warn', 'user-delete', 'report ' + rid + ' by ' + tg, '');
    if (s.data && num_(s.data.rid) === rid && String(s.state || '').indexOf('form:') === 0) clearSession_(chatId, tg); // ویرایشِ نیمه‌کاره همین گزارش
    tgAnswerCb_(cb.id, 'حذف شد');
    tgEdit_(chatId, mid, '🗑 گزارش شماره ' + rid + ' (موضوع: ' + r.subject + ') حذف شد.', null);
    return;
  }
  // ue: ویرایش
  if (String(s.state || '').indexOf('form:') === 0 && num_(s.data && s.data.rid) !== rid) {
    tgAnswerCb_(cb.id, 'یک فرم گزارش نیمه‌تمام دارید؛ اول آن را ارسال کنید یا با /cancel لغو کنید.', true); return;
  }
  if (!canSubmitReports_(u)) { tgAnswerCb_(cb.id); sendNoReportRole_(chatId, tg); return; }
  s.data = formDataFromReport_(r);
  s.data.pendingEdit = true;
  s.state = 'form:preview';
  saveSession_(chatId, tg, s);
  tgAnswerCb_(cb.id);
  tgSend_(chatId, '✏️ ویرایش گزارش شماره ' + rid + '\nبا «✏️ ویرایش» هر بخش را اصلاح کنید و بعد «✅ ارسال برای بررسی» را بزنید.\nتا آن موقع نسخه قبلی در انتظار بررسی می‌ماند؛ «❌ انصراف» یعنی همان نسخه قبلی بماند.');
  showPreview_(chatId, tg, s);
}
