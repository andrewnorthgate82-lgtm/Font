// Tests.gs — تست‌های پذیرش فاز ۱ تا ۴. در ویرایشگر Apps Script تابع runTests را Run کنید؛
// در Execution log باید خروجی «44 passed» را ببینید (در صورت شکست، علت هر مورد نوشته می‌شود).
// تست‌های ۱۲ تا ۱۶ مال پنل مدیریت فاز ۲ (Admin.gs)، ۱۷ تا ۲۰ مال خودکارهای فاز ۳ و ۲۱ تا ۲۳ مال فاز ۴ (دوره ۲۱ تا ۲۰، نقش‌ها، اکسل) هستند؛
// هیچ‌کدام پیامی به تلگرام نمی‌فرستند و به Google Drive دست نمی‌زنند.
// نکته: پس از هر به‌روزرسانی کد، یک بار setup()‎ را هم Run کنید (بی‌خطر و تکراری است) تا فرمت متنی ستون‌ها اعمال شود.

function runTests() {
  if (typeof checkInstall === 'function' && !checkInstall()) return; // اول ببین همه فایل‌ها کامل‌اند
  var passed = 0, total = 0, failed = [];
  function check(name, fn) {
    total++;
    try { fn(); passed++; Logger.log('✅ ' + name); }
    catch (e) { failed.push(name + ': ' + (e && e.message)); Logger.log('❌ ' + name + ' → ' + (e && e.message)); }
  }
  function eq(a, b, what) { if (a !== b) throw new Error(what + ' — got: ' + a + ' want: ' + b); }
  function ok(v, what) { if (!v) throw new Error(what); }
  ROLE_PERMS_OVERRIDE = PERM_DEFAULT_DENY; // تنظیم «🔐 دسترسی نقش‌ها» ادمین روی تست‌ها اثر نگذارد

  check('۱) قالب دقیق کپشن قدیمی (گزارش‌های پیش از کپشن‌های جداگانه)', function () {
    var got = buildCaptionV1_({
      publish_jalali: '1405/07/25', city_hashtag: '#نجف_آباد', class_type: 'حضوری',
      operation_name: '', subject: 'آموزش سواد رسانه', instructor_name: 'محمد احمدی',
      event_year: 1405, event_month: 7, event_day: 23, event_time: '21:00',
      duration_min: 90, participants: 35, audience: 'عموم', place: 'مسجد جامع نجف آباد'
    });
    var want = [
      'تاریخ درج در کانال :1405/07/25', '⚜️ نام استان : #اصفهان', '✅  معاونت : #نسرا',
      '🗓  ماه : #مهر1405', '⚜️ ناحیه برگزار کننده : #نجف_آباد', 'نوع کلاس/ برنامه:  #حضوری',
      '💢 نام عملیات : ', '📄 موضوع : آموزش سواد رسانه', '👨‍🏫مدرس یا سخنران : محمد احمدی',
      'تاریخ برگزاری:1405/07/23', '⏰ساعت برگزاری : 21:00', '⏳مدت زمان برگزاری :90 دقیقه',
      '🚻 تعداد نفرات شرکت کننده :35 نفر', '👥 نوع مخاطبین : #عموم',
      '⭕️ بستر / مکان برگزاری : ', 'مسجد جامع نجف آباد'
    ].join('\n');
    eq(got, want, 'کپشن کاراکتربه‌کاراکتر');
    ok(got.length <= CFG.CAPTION_LIMIT, 'طول کپشن نمونه از ۱۰۲۴ کمتر است');
  });

  check('۲) نرمال‌سازی شماره تلفن', function () {
    eq(normalizePhone_('+989123456789'), '09123456789', '+98');
    eq(normalizePhone_('00989123456789'), '09123456789', '0098');
    eq(normalizePhone_('989123456789'), '09123456789', '98…');
    eq(normalizePhone_('9123456789'), '09123456789', 'بدون صفر');
    eq(normalizePhone_('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789', 'ارقام فارسی');
    eq(normalizePhone_('12345'), null, 'کوتاه نامعتبر');
    eq(parseIntFa_('۳۵'), 35, 'عدد فارسی');
    ok(validHashtag_('#آران_و_بیدگل'), 'هشتگ معتبر');
    ok(!validHashtag_('#امام حسین'), 'هشتگ با فاصله نامعتبر');
  });

  check('۳) تقویم شمسی و کبیسه اسفند (تاریخ‌های مرجع)', function () {
    var g = jalaliToGregorian_(1403, 1, 1);
    eq(g.gy + '/' + g.gm + '/' + g.gd, '2024/3/20', 'اول فروردین ۱۴۰۳');
    var g2 = jalaliToGregorian_(1403, 12, 30);
    eq(g2.gy + '/' + g2.gm + '/' + g2.gd, '2025/3/20', '۳۰ اسفند ۱۴۰۳ (کبیسه) ↔ 2025-03-20');
    var g3 = jalaliToGregorian_(1405, 8, 2);
    eq(g3.gy + '/' + g3.gm + '/' + g3.gd, '2026/10/24', '۲ آبان ۱۴۰۵ ↔ 2026-10-24');
    var j = gregorianToJalali_(2026, 10, 24);
    eq(j.jy + '/' + j.jm + '/' + j.jd, '1405/8/2', 'برعکس: 2026-10-24 ← شمسی');
    var j2 = gregorianToJalali_(2025, 3, 20);
    eq(j2.jy + '/' + j2.jm + '/' + j2.jd, '1403/12/30', 'برعکس: 2025-03-20 ← ۳۰ اسفند');
    eq(formatJalali_(1405, 7, 23), '1405/07/23', 'قالب تاریخ');
    eq(monthTag_(1405, 7), 'مهر1405', 'هشتگ ماه');
    eq(daysInJalaliMonth_(1403, 12), 30, 'اسفند ۱۴۰۳ کبیسه');
    eq(daysInJalaliMonth_(1404, 12), 29, 'اسفند ۱۴۰۴ غیرکبیسه');
    ok(isFutureJalali_(1499, 1, 1), 'آینده تشخیص داده می‌شود');
  });

  check('۴) دقیقاً ۳۲ شهرستان با هشتگ‌های درست', function () {
    var cities = sheet_('Cities') ? getCities_() : [];
    if (!cities.length) { // قبل از setup فقط خود بذر را بررسی کن
      eq(CITIES_SEED.length, 32, 'تعداد بذر');
      return;
    }
    eq(cities.length, 32, 'تعداد شهرستان‌های برگه Cities');
    CITIES_SEED.forEach(function (c) {
      var found = getCityById_(c[0]);
      ok(found, 'شهرستان ' + c[1]);
      eq(found.name, c[1], 'نام ' + c[1]);
      eq(found.hashtag, c[2], 'هشتگ ' + c[1]);
      ok(validHashtag_(c[2]), 'اعتبار ' + c[2]);
    });
  });

  check('۵) خواندن لیست مجاز (Whitelist)', function () {
    var fakeRows = [
      { phone: '9123456789', full_name: 'علی رضایی', city_name: 'کاشان', city_id: '' },
      { phone: 'بد', full_name: 'x', city_name: 'کاشان', city_id: '' }
    ];
    var cities = CITIES_SEED.map(function (c) { return { city_id: c[0], name: c[1], hashtag: c[2] }; });
    eq(resolveWhitelistRow_(fakeRows[0], cities), 23, 'کاشان = ۲۳');
    eq(normalizePhone_(fakeRows[0].phone), '09123456789', 'شماره بدون صفر در شیت درست می‌شود');
    eq(normalizePhone_(fakeRows[1].phone), null, 'شماره بد رد می‌شود');
    // مسیر واقعی: اگر شماره نمونه در برگه Whitelist باشد، findWhitelist_ همان را برمی‌گرداند
    var real = readTable_('Whitelist');
    if (real.length) {
      var p = normalizePhone_(real[0].phone);
      if (p) ok(!!findWhitelist_(p), 'اولین شماره واقعی برگه Whitelist خوانده می‌شود');
    }
  });

  check('۶) نرمال‌سازی نام مدرس و جلوگیری از تکراری (منطق)', function () {
    eq(normCmp_('محمد احمدي'), normCmp_('محمد  احمدی'), 'ي و فاصله اضافه یکی می‌شود');
    eq(normalizeName_('علي كريمي'), 'علی کریمی', 'ي→ی و ك→ک');
  });

  check('۷) قفل اولین تصمیم + هشدار تکراری + ارسال مجدد با شمارنده', function () {
    var uid = 999000111, cityId = 23, rid = 0;
    try {
      rid = createReport_({
        submitter_telegram_id: uid, employee_name: 'کاربر تست', city_id: cityId,
        instructor_id: '', instructor_name: 'مدرس تست', status: 'pending',
        class_type: 'حضوری', operation_name: '', subject: 'موضوع تست پذیرش',
        event_jalali: '1405/07/23', event_gregorian: jalaliToGregStr_(1405, 7, 23),
        event_year: 1405, event_month: 7, event_day: 23, event_time: '21:00',
        duration_min: 60, participants: 20, audience: 'عموم', place: 'مسجد',
        publish_jalali: '', published_caption: '', channel_message_ids: '[]',
        review_chat_id: '', review_album_ids: '[]', review_info_id: '',
        decided_by: '', decided_at: '', resubmit_count: 0
      }, [{ file_id: 'TESTFILE', file_unique_id: 'TESTUNIQUE' }]);
      var hints = duplicateHints_(cityId, '1405/07/23', '21:00', 'موضوع تست پذیرش', ['TESTUNIQUE'], 0);
      ok(hints.length > 0, 'هشدار تکراری باید بیاید');
      ok(tryLockDecision_(rid, 111, 'rejected'), 'اولین ادمین قفل می‌کند');
      ok(!tryLockDecision_(rid, 222, 'approved'), 'دومین ادمین دیگر نمی‌تواند تصمیم بگیرد');
      var before = getReport_(rid);
      updateReport_(rid, { status: 'pending', decided_by: '', decided_at: '', resubmit_count: num_(before.resubmit_count) + 1 });
      var after = getReport_(rid);
      eq(after.status, 'pending', 'بعد از اصلاحیه دوباره pending');
      eq(num_(after.resubmit_count), 1, 'شمارنده ارسال مجدد = ۱');
    } finally {
      if (rid) { // پاک‌سازی ردیف‌های تست
        var sh = sheet_('Reports'), r = getReport_(rid);
        if (r) sh.deleteRow(r._row);
        setReportPhotos_(rid, []);
      }
    }
  });

  check('۸) یک عکس با sendPhoto و ۲+ عکس با sendMediaGroup', function () {
    function methods(items) { return mediaSendPlan_(items).map(function (x) { return x.method; }).join(','); }
    eq(methods([{ file_id: 'a' }]), 'sendPhoto', 'تک‌عکس (ردیف قدیمی بدون نوع)');
    eq(methods([{ file_id: 'a' }, { file_id: 'b' }]), 'sendMediaGroup', 'دو عکس');
    eq(methods([1, 2, 3, 4, 5].map(function (i) { return { file_id: 'p' + i, kind: 'photo' }; })), 'sendMediaGroup', 'پنج عکس');
  });

  check('۹) ساعت، تاریخ شمسی، کلید نشست و شماره در Sheet «رشته» می‌مانند', function () {
    var keys = ['_test_time', '_test_date', '_test_sess', '_test_phone', '_test_formula'];
    var vals = ['21:00', '1405/07/23', '123:456', '09123456789', '=1+1'];
    var sh = sheet_('Settings');
    try {
      keys.forEach(function (k, i) { setSetting_(k, vals[i], 'ردیف موقت تست'); });
      SpreadsheetApp.flush();
      keys.forEach(function (k, i) {
        var row = findOne_('Settings', function (r) { return String(r.key) === k; });
        ok(row, 'ردیف ' + k);
        var raw = sh.getRange(row._row, 2).getValue(); // مقدار خام سلول
        eq(typeof raw, 'string', 'نوعِ ' + vals[i] + ' باید رشته باشد (اگر نشد setup را یک بار Run کنید)');
        eq(String(raw), vals[i], 'مقدارِ ' + k);
        // کلید نشست دقیقاً با همین فرم خوانده شود:
        if (k === '_test_sess') eq(sessKey_(123, 456), '123:456', 'قالب کلید نشست');
      });
    } finally {
      keys.forEach(function (k) {
        var row = findOne_('Settings', function (r) { return String(r.key) === k; });
        if (row) sh.deleteRow(row._row);
      });
      try { cache_().remove('settingsMap'); } catch (e) { }
    }
  });

  check('۱۰) حذف تکراری update_id (مخزن seen زیر قفلِ doPost)', function () {
    var id = 987650000 + Math.floor(Math.random() * 100000);
    ok(seenUpdate_(id) === false, 'دفعه اول نباید seen باشد');
    ok(seenUpdate_(id) === true, 'دفعه دوم (تلاش مجدد ورکر) باید تکراری شناخته شود');
  });

  check('۱۱) کاربر disabled عبور نمی‌کند، rejected خودکار نمی‌شود، pending بدون شهرستان ادامه پیدا می‌کند', function () {
    var tgDis = 999000333, tgRej = 999000334, tgHalf = 999000444;
    function fakeContactMsg(tg, phoneIntl) {
      return {
        chat: { id: tg, type: 'private' }, from: { id: tg, first_name: 'تست' },
        contact: { user_id: tg, phone_number: phoneIntl }
      };
    }
    function deleteTestUser(tg) {
      var u = getUserById_(getUserByTg_(tg) ? getUserByTg_(tg).user_id : 0);
      if (u) sheet_('Users').deleteRow(u._row);
      try { cache_().remove('user_' + tg); } catch (e) { }
      var s = getSession_(tg, tg);
      if (s._row) sheet_('Sessions').deleteRow(s._row);
      try { cache_().remove('sess_' + sessKey_(tg, tg)); } catch (e) { }
    }
    var wlRows = [], tempAdminRow = 0;
    try {
      // این تست به وجود سوپرادمین وابسته نباشد (اگر هنوز ‎/claim‎ نشده، موقتاً بساز و بعد پاک کن):
      if (!hasSuperadmin_()) {
        tempAdminRow = appendRow_('Admins', { telegram_id: 999000999, full_name: 'سوپرادمین موقت تست', role: 'superadmin', is_active: 1, added_at: nowStr_() });
        bustCache_();
      }
      // کاربر disabled با شمارهٔ حاضر در Whitelist: هیچ تغییری نباید بگیرد
      var du = ensureUser_(tgDis, 'تست غیرفعال');
      updateUser_(du.user_id, tgDis, { status: 'disabled' });
      wlRows.push(appendRow_('Whitelist', { phone: '09120003333', full_name: 'تست غیرفعال', city_name: 'کاشان', city_id: '' }));
      wlRows.push(appendRow_('Whitelist', { phone: '09120003334', full_name: 'تست ردشده', city_name: 'کاشان', city_id: '' }));
      bustCache_();
      handleContact_(fakeContactMsg(tgDis, '+989120003333'));
      var du2 = getUserByTg_(tgDis);
      eq(du2.status, 'disabled', 'disabled با کانتکت هم disabled می‌ماند');
      ok(!(num_(du2.city_id) > 0), 'disabled شهرستان نمی‌گیرد');
      // کاربر rejected: با این‌که در Whitelist هست، خودکار approved نمی‌شود
      var ru = ensureUser_(tgRej, 'تست ردشده');
      updateUser_(ru.user_id, tgRej, { status: 'rejected' });
      handleContact_(fakeContactMsg(tgRej, '+989120003334'));
      var ru2 = getUserByTg_(tgRej);
      ok(ru2.status !== 'approved', 'rejected تایید خودکار نمی‌شود');
      eq(getSession_(tgRej, tgRej).state, 'reg:city', 'rejected به مسیر دستی برمی‌گردد');
      // کاربر نیمه‌کاره (pending + شماره + بدون شهرستان): /start ادامهٔ ثبت‌نام را می‌آورد
      var hu = ensureUser_(tgHalf, 'تست نیمه‌کاره');
      updateUser_(hu.user_id, tgHalf, { phone: '09120004444', status: 'pending', city_id: '' });
      handleStart_({ chat: { id: tgHalf, type: 'private' }, from: { id: tgHalf, first_name: 'تست' }, text: '/start' });
      eq(getSession_(tgHalf, tgHalf).state, 'reg:city', 'نیمه‌کاره از قدم انتخاب شهرستان ادامه می‌یابد');
    } finally {
      if (tempAdminRow) sheet_('Admins').deleteRow(tempAdminRow);
      deleteTestUser(tgDis); deleteTestUser(tgRej); deleteTestUser(tgHalf);
      wlRows.sort(function (a, b) { return b - a; }).forEach(function (r) { sheet_('Whitelist').deleteRow(r); });
      bustCache_();
    }
  });

  check('۱۲) پنل: خواندن تاریخ و ساعتِ تایپ‌شده توسط ادمین', function () {
    var j = parseJalaliInput_('۱۴۰۵/۷/۲۳');
    ok(j && j.jy === 1405 && j.jm === 7 && j.jd === 23, 'تاریخ با ارقام فارسی و بدون صفر');
    ok(parseJalaliInput_('1405-07-23') !== null, 'خط تیره به‌جای اسلش');
    eq(parseJalaliInput_('1405/12/30'), null, '۳۰ اسفند ۱۴۰۵ (غیرکبیسه) نامعتبر');
    ok(parseJalaliInput_('1403/12/30') !== null, '۳۰ اسفند ۱۴۰۳ (کبیسه) معتبر');
    eq(parseJalaliInput_('1405/13/01'), null, 'ماه ۱۳ نامعتبر');
    eq(parseJalaliInput_('امروز'), null, 'متن نامعتبر');
    eq(parseTimeInput_('21:00'), '21:00', 'ساعت عادی');
    eq(parseTimeInput_('۹:۰۵'), '09:05', 'ارقام فارسی + صفر اول');
    eq(parseTimeInput_('24:00'), null, 'ساعت ۲۴ نامعتبر');
    eq(parseTimeInput_('21:60'), null, 'دقیقه ۶۰ نامعتبر');
  });

  check('۱۳) پنل: آمار ماهانه فقط تاییدشده‌های دوره همان ماه (۲۱ تا ۲۰) را می‌شمارد', function () {
    var cities = [{ city_id: 1, name: 'الف' }, { city_id: 2, name: 'ب' }, { city_id: 3, name: 'ج' }];
    var reps = [
      { status: 'approved', city_id: 2, event_year: 1405, event_month: 8, event_day: 5, participants: 30 },
      { status: 'approved', city_id: 2, event_year: 1405, event_month: 7, event_day: 25, participants: 10 },
      { status: 'approved', city_id: 1, event_year: 1405, event_month: 8, event_day: 20, participants: 5 },
      { status: 'deleted', city_id: 1, event_year: 1405, event_month: 8, event_day: 10, participants: 99 },
      { status: 'pending', city_id: 3, event_year: 1405, event_month: 8, event_day: 10, participants: 99 },
      { status: 'approved', city_id: 3, event_year: 1405, event_month: 7, event_day: 20, participants: 99 },
      { status: 'approved', city_id: 3, event_year: 1405, event_month: 8, event_day: 21, participants: 99 }
    ];
    var st = monthStats_(reps, cities, 1405, 8);
    eq(st.total, 3, 'جمع گزارش‌های دوره آبان (۲۵ مهر حساب است، ۲۰ مهر و ۲۱ آبان نه)');
    eq(st.people, 45, 'جمع نفرات');
    eq(st.rows[0].name, 'ب', 'رتبه اول');
    eq(st.rows[0].count, 2, 'تعداد رتبه اول');
    eq(st.zero.join(','), 'ج', 'شهرستان بدون گزارش');
    var pv = prevJalaliMonth_(1405, 1);
    eq(pv.jy + '/' + pv.jm, '1404/12', 'ماه قبل از فروردین');
  });

  check('۱۴) پنل: همه callback_dataها حداکثر ۶۴ بایت', function () {
    function bytes(x) { return unescape(encodeURIComponent(x)).length; }
    var datas = [];
    function collect(kb) { kb.inline_keyboard.forEach(function (row) { row.forEach(function (b) { datas.push(b.callback_data); }); }); }
    var bigRid = 999999999;
    collect(reportEditKb_(bigRid));
    ['class', 'audience', 'duration'].forEach(function (f) { collect(fieldOptionsKb_(bigRid, f)); });
    collect(reportCardKb_({ report_id: bigRid, status: 'approved' }));
    collect(adminCitiesKb_('A:us:' + bigRid + ':', 'A:uy:' + bigRid + ':', 3, [], null));
    collect(adminCitiesKb_('A:tc:', 'A:tl:', 0, [], function () { return ':99'; }, {}));
    collect(teachersMenuKb_()); collect(activeSpanKb_());
    datas.push('A:aX:9999999999999', 'A:s:1405:12', 'A:tc:32:99', 'A:ti:' + bigRid, 'A:tx:12:32', 'A:ty:12:32', 'A:tw:12');
    ok(datas.length > 20, 'نمونه کافی');
    datas.forEach(function (d) {
      ok(d.indexOf('A:') === 0, 'پیشوند A: ← ' + d);
      ok(bytes(d) <= 64, 'طول ' + d);
    });
  });

  check('۱۵) پنل: ویرایش کپشن منتشرشده تاریخ درج را نگه می‌دارد و ورودی بد را رد می‌کند', function () {
    var rep = {
      report_id: 1, status: 'approved', city_id: 29, class_type: 'حضوری', operation_name: '',
      subject: 'آموزش سواد رسانه', instructor_name: 'محمد احمدی', event_year: 1405, event_month: 7,
      event_day: 23, event_time: '21:00', duration_min: 90, participants: 35, audience: 'عموم',
      place: 'مسجد جامع', publish_jalali: '1405/07/25'
    };
    var p1 = reportPatchFor_(rep, 'date', '1405/06/10', 0);
    ok(p1.patch && p1.patch.event_month === 6 && p1.patch.event_jalali === '1405/06/10', 'پچ تاریخ');
    var merged = {};
    Object.keys(rep).forEach(function (k) { merged[k] = rep[k]; });
    Object.keys(p1.patch).forEach(function (k) { merged[k] = p1.patch[k]; });
    var cap = captionFromReport_(merged, rep.publish_jalali);
    ok(cap.indexOf('تاریخ درج در کانال :1405/07/25') === 0, 'تاریخ درج اصلی حفظ می‌شود');
    ok(cap.indexOf('🗓  ماه : #شهریور1405') !== -1, 'هشتگ ماه با تاریخ جدید عوض می‌شود');
    ok(cap.indexOf('تاریخ برگزاری:1405/06/10') !== -1, 'تاریخ برگزاری جدید');
    eq(reportPatchFor_(rep, 'time', '۲۰:۳۰', 0).patch.event_time, '20:30', 'پچ ساعت');
    eq(reportPatchFor_(rep, 'participants', '۱۲۰', 0).patch.participants, 120, 'پچ تعداد');
    eq(reportPatchFor_(rep, 'operation', '-', 0).patch.operation_name, '', 'خالی‌کردن نام عملیات');
    eq(reportPatchFor_(rep, 'duration', 1, 0).patch.duration_min, CFG.DURATIONS_MIN[1], 'پچ مدت دکمه‌ای');
    ok(reportPatchFor_(rep, 'participants', '0', 0).error, 'تعداد صفر رد می‌شود');
    ok(reportPatchFor_(rep, 'date', '1499/01/01', 0).error, 'تاریخ آینده رد می‌شود');
    ok(reportPatchFor_(rep, 'subject', '   ', 0).error, 'موضوع خالی رد می‌شود');
    ok(reportPatchFor_({ status: 'pending' }, 'subject', 'x', 0).error, 'گزارش غیرتاییدشده ویرایش نمی‌شود');
  });

  check('۱۶) پنل: افزودن و برداشتن ادمین (بدون پیام تلگرام) + محافظت از سوپرادمین', function () {
    var t = 999000777;
    try {
      ok(!isAdminTg_(t), 'قبل از افزودن ادمین نیست');
      var r = addAdmin_(t, 'ادمین تست', false);
      ok(r.ok, 'افزودن موفق');
      ok(isAdminTg_(t), 'بعد از افزودن ادمین است');
      ok(!isSuperTg_(t), 'نقش admin است نه superadmin');
      ok(!addAdmin_(t, 'ادمین تست', false).ok, 'افزودن تکراری رد می‌شود');
      ok(!removeAdmin_(t, t).ok, 'کسی دسترسی خودش را برنمی‌دارد');
      ok(removeAdmin_(t, 1).ok, 'برداشتن دسترسی موفق');
      ok(!isAdminTg_(t), 'بعد از برداشتن ادمین نیست');
      ok(addAdmin_(t, 'ادمین تست', false).ok, 'فعال‌سازی دوباره همان ردیف');
      eq(readTable_('Admins').filter(function (a) { return num_(a.telegram_id) === t; }).length, 1, 'ردیف تکراری ساخته نمی‌شود');
      appendRow_('Admins', { telegram_id: 999000778, full_name: 'سوپر تست', role: 'superadmin', is_active: 1, added_at: nowStr_() });
      bustCache_();
      ok(!removeAdmin_(999000778, t).ok, 'سوپرادمین از داخل بات برداشته نمی‌شود');
    } finally {
      var rows = readTable_('Admins').filter(function (a) { return num_(a.telegram_id) === t || num_(a.telegram_id) === 999000778; })
        .map(function (a) { return a._row; }).sort(function (a, b) { return b - a; });
      rows.forEach(function (rr) { sheet_('Admins').deleteRow(rr); });
      bustCache_();
    }
  });

  check('۱۷) فایل اکسل: شش برگه مثل «نمونه گزارش۲»، هر گزارش در برگه نوع خودش، فقط دوره ۲۱ تا ۲۰', function () {
    var cities = [{ city_id: 23, name: 'کاشان' }, { city_id: 29, name: 'نجف آباد' }];
    var base = { status: 'approved', instructor_name: 'ن', duration_min: 90, participants: 35, place: 'مسجد', channel_message_ids: '[]', form_v: '3', audience: 'عموم مردم' };
    function R(o) { var r = {}; Object.keys(base).forEach(function (k) { r[k] = base[k]; }); Object.keys(o).forEach(function (k) { r[k] = o[k]; }); return r; }
    function D(y, m, d) { return { event_jalali: y + '/' + (m < 10 ? '0' : '') + m + '/' + (d < 10 ? '0' : '') + d, event_year: y, event_month: m, event_day: d }; }
    function RD(o, y, m, d) { var r = R(o), x = D(y, m, d); Object.keys(x).forEach(function (k) { r[k] = x[k]; }); return r; }
    var reps = [
      RD({ report_id: 7, city_id: 29, class_type: 'حضوری', subject: 'موضوع <مهم> & "ویژه"', participants: '20', audience: 'تجمعات میادین', channel_message_ids: '[51,52]' }, 1405, 8, 3),
      RD({ report_id: 5, city_id: 23, class_type: 'حضوری', subject: '=1+1', channel_message_ids: '[40]' }, 1405, 7, 21),
      RD({ report_id: 9, city_id: 23, class_type: 'تولیدات', class_sub: '#موشن_گرافیک', subject: 'کلیپ', instructor_name: 'تولیدکننده', participants: '', place: '', channel_message_ids: '[60]' }, 1405, 8, 10),
      RD({ report_id: 10, city_id: 23, class_type: 'مجازی', subject: 'لایو', place: 'سامانه نسرا' }, 1405, 8, 20),
      RD({ report_id: 12, city_id: 29, class_type: 'توانمندسازی', class_sub: 'مجازی', audience: 'گروهان رصد', subject: 'رصد', place: 'سامانه اسکای روم' }, 1405, 8, 2),
      RD({ report_id: 13, city_id: 29, class_type: 'خلاقانه', class_sub: '#صدا_و_سیما', audience: 'تجمعات میادین', subject: 'کلیپ', participants: 900, place: '' }, 1405, 8, 4),
      RD({ report_id: 14, city_id: 23, class_type: 'کنش مدرسان', class_sub: '#تبلیغ', audience: '', place: 'نماز جمعه', subject: 'خطبه' }, 1405, 8, 6),
      RD({ report_id: 6, status: 'deleted', city_id: 23, class_type: 'حضوری' }, 1405, 8, 5),
      RD({ report_id: 8, city_id: 23, class_type: 'حضوری' }, 1405, 7, 20),
      RD({ report_id: 11, city_id: 23, class_type: 'حضوری' }, 1405, 8, 21)
    ];
    var pick = excelPick_(reps, {}, 1405, 8, 0, 'a');
    eq(pick.map(function (r) { return r.report_id; }).sort().join(','), '10,12,13,14,5,7,9', 'فقط تاییدشده‌های ۲۱ مهر تا ۲۰ آبان');
    var sheets = excelSheets_(pick, cities, -1001234567890, '');
    eq(sheets.map(function (s) { return s.name; }).join('|'), 'سوادرسانه حضوری|سوادرسانه مجازی (لایو)|توانمندسازی گردان|سواد رسانه خلاقانه|تولیدات|کنش مدرسان', 'نام و ترتیب برگه‌ها');
    eq(sheets.map(function (s) { return s.rows.length; }).join(','), '2,1,1,1,1,1', 'هر گزارش در برگه نوع خودش');
    function heads(i) { return sheets[i].cols.map(function (c) { return c[0]; }).join('|'); }
    eq(heads(0), 'ردیف|تاریخ برگزاری|برگزار کننده|مخاطبین|نام سخنران / مدرس|موضوع|تعداد نفرات|لینک مستندات|نوع کلاس', 'ستون‌های برگه حضوری');
    eq(heads(1), 'ردیف|تاریخ برگزاری|برگزار کننده|مخاطبین|نام سخنران / مدرس|موضوع|تعداد نفرات|لینک مستندات|نوع کلاس', 'ستون‌های برگه مجازی (بدون بستر برگزاری)');
    eq(heads(2), 'ردیف|تاریخ برگزاری|ناحیه|برگزار کننده|نوع مخاطب|مخاطبین|موضوع|نام سخنران / مدرس|تعداد نفرات|لینک مستندات|نوع کلاس', 'ستون‌های برگه توانمندسازی');
    eq(heads(3), 'ردیف|تاریخ برگزاری|برگزار کننده|مخاطبین|موضوع|بستر انتشار|لینک مستندات', 'ستون‌های برگه خلاقانه');
    eq(heads(4), 'ردیف|تاریخ برگزاری|برگزار کننده|نام تولید کننده|موضوع|نوع تولید|بستر انتشار|لینک مستندات', 'ستون‌های برگه تولیدات');
    eq(heads(5), 'ردیف|تاریخ برگزاری|برگزار کننده|نام سخنران / مدرس|موضوع|کنش مدرس|نوع کنش|لینک مستندات', 'ستون‌های برگه کنش مدرسان');
    eq(sheets[0].rows[0].join('|'), '1|1405/07/21|کاشان|عموم مردم|ن|=1+1|35|https://t.me/c/1234567890/40|حضوری', 'ردیف اول به ترتیب تاریخ');
    eq(sheets[0].rows[1].slice(2, 4).join('|') + '|' + typeof sheets[0].rows[1][6], 'نجف آباد|تجمعات میادین|number', 'مخاطبین تجمعات میادین؛ تعداد «عدد» است (قابل جمع در اکسل)');
    eq(sheets[1].rows[0].join('|'), '1|1405/08/20|کاشان|عموم مردم|ن|لایو|35||مجازی', 'مجازی: نوع کلاس = مجازی، بدون پست = بدون لینک');
    eq(sheets[2].rows[0].join('|'), '1|1405/08/02|نجف آباد|ستاد ناحیه|اعضا|گروهان رصد|رصد|ن|35||مجازی', 'توانمندسازی: برگزار کننده، نوع مخاطب، مخاطبین، نوع کلاس');
    eq(sheets[3].rows[0].join('|'), '1|1405/08/04|نجف آباد|تجمعات میادین|کلیپ|صداو سیما (انتشار کلیپ)|', 'خلاقانه: بستر انتشار با نام اکسل');
    eq(sheets[4].rows[0].join('|'), '1|1405/08/10|کاشان|تولیدکننده|کلیپ|موشن گرافیک|استانی|https://t.me/c/1234567890/60', 'تولیدات: بستر انتشار همیشه استانی');
    eq(sheets[5].rows[0].join('|'), '1|1405/08/06|کاشان|ن|خطبه|تبلیغ|نماز جمعه|', 'کنش مدرسان');
    var old = excelSheets_([R({ report_id: 1, city_id: 23, class_type: 'مجازی', form_v: '2', audience: 'عموم', place: 'اسکای روم', event_jalali: '1405/08/01' }),
      R({ report_id: 2, city_id: 23, class_type: 'خلاقانه', form_v: '2', audience: '', class_sub: '#چاپ_بنر', place: 'میدان', event_jalali: '1405/08/01' }),
      R({ report_id: 3, city_id: 23, class_type: 'توانمندسازی', form_v: '2', audience: 'گردان', class_sub: 'حضوری', event_jalali: '1405/08/01' })], cities, 0, '');
    eq(old[1].rows[0][3] + '|' + old[1].rows[0][8] + '|' + old[3].rows[0][5] + '|' + old[2].rows[0].slice(3, 6).join(','), 'عموم مردم|مجازی|چاپ بنر — میدان|,,', 'گزارش قدیمی: عموم ← عموم مردم، بستر قدیمی خلاقانه، گردان ← خالی');
    eq(channelPostLink_(-1001234567890, '@nasra_isf', 51), 'https://t.me/nasra_isf/51', 'لینک کانال عمومی');
    var parts = xlsxBook_(sheets), byName = {};
    parts.forEach(function (p) { byName[p.name] = p.content; });
    ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml',
      'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet6.xml', 'xl/worksheets/_rels/sheet5.xml.rels'].forEach(function (n) { ok(byName[n], 'بخش ' + n); });
    eq((byName['xl/workbook.xml'].match(/<sheet /g) || []).length, 6, 'شش برگه در فایل');
    var sh = byName['xl/worksheets/sheet1.xml'];
    ok(sh.indexOf('rightToLeft="1"') !== -1, 'برگه راست‌به‌چپ');
    ok(sh.indexOf('موضوع &lt;مهم&gt; &amp; &quot;ویژه&quot;') !== -1, 'نویسه‌های ویژه XML فرار داده می‌شوند');
    ok(parts.every(function (p) { return p.content.indexOf('<f>') === -1; }), 'هیچ فرمولی در فایل نیست (=1+1 متن می‌ماند)');
    ok(sh.indexOf('<c r="G2" s="2"><v>35</v></c>') !== -1, 'عدد در سلول عددی');
    eq((sh.match(/<hyperlink /g) || []).length, 2, 'دو لینک قابل کلیک در برگه حضوری');
    ok(byName['xl/worksheets/_rels/sheet5.xml.rels'].indexOf('TargetMode="External"') !== -1, 'لینک بیرونی در برگه تولیدات');
    ok(sh.indexOf('<c r="A1" s="5" t="inlineStr">') !== -1 && byName['xl/worksheets/sheet6.xml'].indexOf('<c r="A1" s="10" t="inlineStr">') !== -1, 'سطر عنوان هر برگه رنگ خودش');
    ok(byName['xl/styles.xml'].indexOf('FF7030A0') !== -1 && byName['xl/styles.xml'].indexOf('<cellXfs count="11">') !== -1 && byName['xl/styles.xml'].indexOf('<fills count="10">') !== -1, 'رنگ‌های فایل نمونه در styles');
    ok(xlsxBook_([{ name: 'x', cols: [['a', 5]], rows: [] }]).filter(function (p) { return p.name === 'xl/styles.xml'; })[0].content.indexOf('<cellXfs count="5">') !== -1, 'برگه بی‌رنگ ← همان سبک طلایی');
    ok(byName['xl/styles.xml'].indexOf('B Titr') !== -1, 'قلم فایل نمونه');
  });

  check('۱۸) یادآوری فقط برای شهرستان‌های بدون گزارش در دوره (۲۱ تا ۲۰) و فقط کارمندان فعال', function () {
    var cities = [{ city_id: 1, name: 'الف' }, { city_id: 2, name: 'ب' }, { city_id: 3, name: 'ج' }, { city_id: 4, name: 'د' }];
    var users = [
      { telegram_id: 11, city_id: 1, status: 'approved' }, { telegram_id: 12, city_id: 1, status: 'disabled' },
      { telegram_id: 21, city_id: 2, status: 'approved' }, { telegram_id: 31, city_id: 3, status: 'approved' },
      { telegram_id: 32, city_id: 3, status: 'pending' }
    ];
    var reps = [
      { status: 'approved', city_id: 2, event_year: 1405, event_month: 8, event_day: 5 },
      { status: 'pending', city_id: 4, event_year: 1405, event_month: 7, event_day: 28 },
      { status: 'rejected', city_id: 1, event_year: 1405, event_month: 8, event_day: 5 },
      { status: 'approved', city_id: 3, event_year: 1405, event_month: 7, event_day: 15 }
    ];
    var t = reminderTargets_(reps, users, cities, 1405, 8);
    eq(t.cities.map(function (c) { return c.name; }).join(','), 'الف,ج', 'شهرستان‌های بدون گزارش دوره آبان (۲۸ مهر جزو آبان است؛ ردشده و ۱۵ مهر حساب نیست)');
    eq(t.cities[0].recipients.join(','), '11', 'غیرفعال یادآوری نمی‌گیرد');
    eq(t.cities[1].recipients.join(','), '31', 'در انتظار تایید ثبت‌نام یادآوری نمی‌گیرد');
    eq(t.totalRecipients, 2, 'جمع گیرندگان');
  });

  check('۱۹) فاز ۳: روزهای یادآوری و گزارش‌های معطل', function () {
    eq(parseDaysList_('۲۰، 27, x, 40, 20').join(','), '20,27', 'خواندن روزها با ارقام فارسی و حذف نامعتبر/تکراری');
    eq(parseDaysList_('').length, 0, 'خالی');
    var reps = [
      { report_id: 3, status: 'pending', updated_at: '2026-10-20 09:00:00' },
      { report_id: 1, status: 'pending', updated_at: '2026-10-19 08:00:00' },
      { report_id: 2, status: 'pending', updated_at: '2026-10-25 10:00:00' },
      { report_id: 4, status: 'approved', updated_at: '2026-10-01 10:00:00' }
    ];
    eq(overduePending_(reps, '2026-10-24 10:00:00').map(function (r) { return r.report_id; }).join(','), '1,3', 'فقط در انتظارهای قدیمی، به ترتیب شماره');
  });

  check('۲۰) فاز ۳: گیرندگان پیام همگانی + طول callback دکمه‌های جدید + جاشدن صف', function () {
    var users = [
      { telegram_id: 11, city_id: 1, status: 'approved' }, { telegram_id: 12, city_id: 2, status: 'approved' },
      { telegram_id: 13, city_id: 2, status: 'disabled' }, { telegram_id: 14, city_id: 0, status: 'approved' },
      { telegram_id: 11, city_id: 1, status: 'approved' }
    ];
    var admins = [{ telegram_id: 90, is_active: 1 }, { telegram_id: 91, is_active: '0' }];
    eq(broadcastRecipients_(users, admins, 'all').join(','), '11,12', 'همه فعال‌ها، بدون تکرار و بدون بی‌شهرستان');
    eq(broadcastRecipients_(users, admins, 'city', 2).join(','), '12', 'یک شهرستان');
    eq(broadcastRecipients_(users, admins, 'admins').join(','), '90', 'فقط ادمین‌های فعال');
    ['A:b', 'A:ba', 'A:bm', 'A:bc:3', 'A:bC:32', 'A:bp', 'A:bs', 'A:k', 'A:kb', 'A:kr', 'A:kt'].forEach(function (d) {
      ok(unescape(encodeURIComponent(d)).length <= 64, 'طول ' + d);
    });
    var ids = [], i, text = '';
    for (i = 0; i < 200; i++) ids.push(7000000000 + i);
    for (i = 0; i < AUTO.BC_MAX_CHARS; i++) text += 'س';
    var job = JSON.stringify({ by: 7000000000, text: text, ids: ids, pos: 199, ok: 199, fail: 0, label: 'همکاران فریدون شهر', at: '2026-10-26 10:00:00' });
    ok(unescape(encodeURIComponent(job)).length < 9 * 1024, 'صف پیام همگانی (۲۰۰ نفر، طولانی‌ترین متن) در سقف ۹KB هر Script Property جا می‌شود');
    ok(typeof broadcastSend_ === 'function' && typeof handleBroadcastMedia_ === 'function', 'پشتیبانی پیوست پیام همگانی');
    ok(String(broadcastSend_).indexOf('sendVoice') >= 0 && String(broadcastSend_).indexOf('sendDocument') >= 0, 'ارسال ویس و فایل');
    ok(String(handleBroadcastMedia_).indexOf('media_group_id') >= 0, 'آلبوم ناخواسته رد می‌شود');
  });

  check('۲۱) دوره گزارش هر ماه: ۲۱ ماه قبل تا ۲۰ همان ماه (همه ۱۲ ماه، عبور از سال، اسفند کبیسه)', function () {
    function P(y, m, d) { var p = reportPeriodOf_(y, m, d); return p.jy + '/' + p.jm; }
    eq(P(1405, 7, 20), '1405/7', '۲۰ مهر ← گزارش مهر');
    eq(P(1405, 7, 21), '1405/8', '۲۱ مهر ← گزارش آبان');
    eq(P(1405, 8, 20), '1405/8', '۲۰ آبان ← گزارش آبان');
    eq(P(1405, 12, 21), '1406/1', '۲۱ اسفند ← گزارش فروردین سال بعد');
    eq(P(1403, 12, 30), '1404/1', '۳۰ اسفند کبیسه ← گزارش فروردین');
    eq(P(1406, 1, 20), '1406/1', '۲۰ فروردین ← گزارش فروردین');
    var r = periodRange_(1406, 1);
    eq(r.from + '→' + r.to, '1405/12/21→1406/01/20', 'گزارش فروردین: ۲۱ اسفند تا ۲۰ فروردین');
    for (var m = 1; m <= 12; m++) {
      var g = periodRange_(1405, m), pv = prevJalaliMonth_(1405, m);
      eq(g.from, formatJalali_(pv.jy, pv.jm, 21), 'شروع گزارش ' + JALALI_MONTHS[m - 1]);
      eq(g.to, formatJalali_(1405, m, 20), 'پایان گزارش ' + JALALI_MONTHS[m - 1]);
    }
    eq(periodRangeText_(1405, 8), 'از 1405/07/21 تا 1405/08/20', 'متن بازه آبان');
    var row = reportPeriodOfRow_({ event_jalali: '1405/08/25' });
    eq(row.jy + '/' + row.jm, '1405/9', 'گزارش بدون ستون‌های عددی: از تاریخ متنی خوانده می‌شود');
    var t = todayJalali_(), cp = currentPeriod_(), want = reportPeriodOf_(t.jy, t.jm, t.jd);
    eq(cp.jy + '/' + cp.jm, want.jy + '/' + want.jm, 'دوره امروز');
  });

  check('۲۲) نقش‌ها: خواهر/برادر از روی نقش فرستنده؛ فضای مجازی و بدون نقش فقط در تجمیعی', function () {
    eq(POSITIONS.length, 7, 'هفت نقش');
    eq(positionOf_(' مسئول  نسرا   خواهر '), 'مسئول نسرا خواهر', 'تحمل فاصله اضافه');
    eq(positionOf_('مسئول‌فضاي مجازي'), 'مسئول فضای مجازی', 'تحمل نیم‌فاصله و ی عربی');
    eq(positionOf_('معاون'), '', 'نقش ناشناخته');
    eq(POSITIONS.map(positionSide_).join(','), 'v,s,s,b,b,m,p', 'سمت هر نقش');
    eq(rolesKb_().inline_keyboard.map(function (r) { return r[0].text; }).join('،'), 'مسئول فضای مجازی،فرمانده گردان برادر،مسئول نسرا برادر،فرمانده گردان خواهر،مسئول نسرا خواهر،مدیر رسانه محله استان', 'ترتیب نمایش نقش‌ها (ثبت‌نام)');
    var users = [
      { telegram_id: 1, position: 'فرمانده گردان خواهر' }, { telegram_id: 2, position: 'مسئول نسرا برادر' },
      { telegram_id: 3, position: 'مسئول فضای مجازی' }, { telegram_id: 4, position: '' }, { telegram_id: 5, position: 'مسئول نسرا خواهر' }
    ];
    function R(id, tg, city, pos) { return { report_id: id, status: 'approved', submitter_telegram_id: tg, city_id: city, submitter_position: pos || '', event_year: 1405, event_month: 8, event_day: 1 }; }
    var reps = [R(1, 1, 5), R(2, 2, 5), R(3, 3, 5), R(4, 4, 5), R(5, 5, 6), R(6, 2, 5, 'مسئول نسرا خواهر'),
      { report_id: 7, status: 'pending', submitter_telegram_id: 1, city_id: 5, event_year: 1405, event_month: 8, event_day: 1 }];
    var pos = positionsByTg_(users);
    function ids(list) { return list.map(function (r) { return r.report_id; }).join(','); }
    eq(ids(excelPick_(reps, pos, 1405, 8, 5, 's')), '1,6', 'خواهران شهرستان ۵ (گزارش ۶ با نقشِ لحظه ارسال)');
    eq(ids(excelPick_(reps, pos, 1405, 8, 5, 'b')), '2', 'برادران شهرستان ۵');
    eq(ids(excelPick_(reps, pos, 1405, 8, 5, 'a')), '1,2,3,4,6', 'تجمیعی شهرستان ۵ (شامل فضای مجازی و بدون نقش)');
    eq(ids(excelPick_(reps, pos, 1405, 8, 0, 'a')), '1,2,3,4,5,6', 'همه شهرستان‌ها');
    var sc = sideCounts_(reps, pos, 1405, 8, 5);
    eq([sc.s, sc.b, sc.v, sc.none, sc.all].join(','), '2,1,1,1,5', 'شمارش خواهر/برادر/فضای مجازی/بدون نقش');
  });

  check('۲۳) دکمه‌های فاز ۴ (ماه/شهرستان/خواهر-برادر/نقش) حداکثر ۶۴ بایت + هر نوع کلاس یک برگه', function () {
    var datas = ['A:xm:5', 'A:xs:1405:12', 'A:xa:1405:12', 'A:xc:1405:12:3', 'A:xg:1405:12:32', 'A:xf:1405:12:32:s', 'A:xf:1405:12:32:a',
      'A:uq:99999', 'A:uQ:99999:4', 'A:uQ:99999:x', 'po:4', 'A:uf', 'A:un', 'A:uR:32', 'A:uP:32:4', 'A:uP:32:x', 'A:ux', 'A:uX:4', 'A:uX:a', 'rq:999999', 'A:rq:999999',
      'A:sr', 'A:sa', 'A:sd:140508', 'A:se:14050701', 'A:sf:14050701:140508', 'A:sR:14050701:14050820', 'A:xf:14050701:14050820:32:s',
      'A:g', 'A:gq:2', 'A:gm:5', 'A:gr', 'A:gf:14050701:140508', 'A:gR:14050701:14050820', 'A:gc:r1405070114050820:3', 'A:gs:q14053:32', 'A:gk:m140508:32:a', 'A:gx:r1405070114050820:32:a'];
    function collect(kb) { kb.inline_keyboard.forEach(function (row) { row.forEach(function (b) { datas.push(b.callback_data); }); }); }
    collect(excelMonthPickerKb_(0)); collect(excelMonthPickerKb_(5)); collect(spanMenuKb_()); collect(spanMenuKb_('g'));
    collect(cardMenuKb_()); collect(cardSeasonKb_(0)); collect(cardSeasonKb_(2)); collect(cardMonthKb_(5));
    collect(ikb_(spanMonthRows_('A:sf:14050701:', null))); collect(ikb_(spanDayRows_(1405, 1, 1, 'A:sR:14050101:')));
    collect(adminCitiesKb_('A:xg:1405:12:', 'A:xc:1405:12:', 0, [], null, {}));
    datas.forEach(function (d) { ok(unescape(encodeURIComponent(d)).length <= 64, 'طول ' + d); });
    eq(XL_SHEETS.map(function (s) { return s.type; }).join(','), CFG.CLASS_TYPES.join(','), 'هر هشتگ نوع کلاس برگه خودش را دارد');
    XL_SHEETS.forEach(function (s) { ok(s.name.length <= 31, 'طول نام برگه ' + s.name); });
    ok(SHEETS.Users.indexOf('position') !== -1 && SHEETS.Reports.indexOf('submitter_position') !== -1, 'ستون‌های تازه در اسکیمای برگه‌ها');
  });

  check('۲۴) کانال‌های اضافه: خواندن آیدی/لینک کانال، کنار گذاشتن کانال اصلی، طول دکمه‌ها', function () {
    eq(parseChannelRef_('@isfahannasraa'), '@isfahannasraa', 'با @');
    eq(parseChannelRef_('isfahannasraa'), '@isfahannasraa', 'بدون @');
    eq(parseChannelRef_('https://t.me/isfahannasraa'), '@isfahannasraa', 'لینک کامل');
    eq(parseChannelRef_('t.me/isfahannasraa/125'), '@isfahannasraa', 'لینک یک پست');
    eq(parseChannelRef_('-1001234567890'), -1001234567890, 'آیدی عددی');
    eq(parseChannelRef_('t.me/+AbCdEf'), null, 'لینک دعوت خصوصی پذیرفته نمی‌شود (باید فوروارد کرد)');
    eq(parseChannelRef_('سلام'), null, 'متن نامعتبر');
    eq(JSON.stringify(extraChannelMsgs_({ extra_channel_msgs: '{"-1009":[5,6]}' })), '{"-1009":[5,6]}', 'خواندن پیام‌های کانال اضافه');
    eq(JSON.stringify(extraChannelMsgs_({ extra_channel_msgs: '' })), '{}', 'گزارش قدیمی بدون کانال اضافه');
    ['A:c', 'A:ca', 'A:cr:-1001234567890123', 'A:cR:-1001234567890123'].forEach(function (d) { ok(unescape(encodeURIComponent(d)).length <= 64, 'طول ' + d); });
    ok(SHEETS.Reports.indexOf('extra_channel_msgs') !== -1, 'ستون پیام‌های کانال اضافه');
  });

  check('۲۵) نمونه گزارش‌ها: ذخیره پست/آلبوم با کپشن و قالب‌بندی، بازسازی آلبوم، منوی تازه', function () {
    var ce = [{ type: 'bold', offset: 0, length: 4 }, { type: 'custom_emoji', offset: 5, length: 2, custom_emoji_id: '1' }];
    var p1 = sampleItemFromMsg_({ message_id: 11, media_group_id: 'G', caption: 'نمونه ✨', caption_entities: ce, photo: [{ file_id: 'small' }, { file_id: 'big' }] });
    eq(p1.k + '|' + p1.f + '|' + p1.g, 'photo|big|G', 'عکس: بزرگ‌ترین اندازه + شناسه آلبوم');
    eq(p1.e.length, 1, 'ایموجی اختصاصی (پریمیوم) حذف و پررنگ حفظ می‌شود');
    var p2 = sampleItemFromMsg_({ message_id: 12, media_group_id: 'G', photo: [{ file_id: 'p2' }] });
    eq(sampleItemFromMsg_({ message_id: 13, animation: { file_id: 'gif' }, document: { file_id: 'gif' } }).k, 'animation', 'گیف به‌صورت گیف (نه فایل)');
    var t = sampleItemFromMsg_({ message_id: 10, text: 'متن آموزشی', entities: [{ type: 'text_link', offset: 0, length: 3, url: 'https://t.me/x' }] });
    var v = sampleItemFromMsg_({ message_id: 14, video: { file_id: 'vid' }, caption: 'ویدیو' });
    eq(sampleItemFromMsg_({ message_id: 15, sticker: { file_id: 's' } }), null, 'استیکر پشتیبانی نمی‌شود');
    var plan = sampleSendPlan_([t, p1, p2, v]);
    eq(plan.map(function (x) { return x.method; }).join(','), 'sendMessage,sendMediaGroup,sendVideo', 'متن، آلبوم دو عکسی، ویدیو');
    eq(plan[0].p.entities[0].url, 'https://t.me/x', 'لینک داخل متن حفظ می‌شود');
    eq(plan[1].p.media.length + '|' + plan[1].p.media[0].caption + '|' + plan[1].p.media[0].caption_entities.length + '|' + (plan[1].p.media[1].caption || ''), '2|نمونه ✨|1|', 'کپشن روی عکس اول آلبوم');
    eq(sampleSendPlan_([p2]).map(function (x) { return x.method; }).join(','), 'sendPhoto', 'آلبوم تک‌عکسی ← sendPhoto');
    var kb = mainMenuKb_().keyboard, labels = [].concat.apply([], kb).map(function (b) { return b.text; });
    ok(labels.indexOf('📝 ارسال گزارش') !== -1 && labels.indexOf('📚 نمونه گزارش‌ها') !== -1, 'منوی اصلی: «ارسال گزارش» و «نمونه گزارش‌ها»');
    ok(labels.indexOf(MENU.NEW_REPORT_OLD) === -1, 'برچسب قدیمی در منو نیست (ولی هنوز پذیرفته می‌شود)');
    var datas = ['A:e', 'A:es'];
    CFG.CLASS_TYPES.forEach(function (x, i) { ['A:et:', 'A:ep:', 'A:er:', 'A:ed:', 'A:eD:', 'sm:'].forEach(function (pre) { datas.push(pre + i); }); });
    samplesMenuKb_().inline_keyboard.forEach(function (row) { row.forEach(function (b) { datas.push(b.callback_data); }); });
    datas.forEach(function (d) { ok(unescape(encodeURIComponent(d)).length <= 64, 'طول ' + d); });
    eq(CFG.CLASS_TYPES.join(','), 'حضوری,مجازی,توانمندسازی,خلاقانه,تولیدات,کنش مدرسان', 'شش نوع نمونه');
    ok(JSON.stringify([t, p1, p2, v, v, v, v, v, v, v]).length < 45000, '۱۰ مورد در یک خانه برگه جا می‌شود');
    ok(SHEETS.Samples && SHEETS.Samples.indexOf('items_json') !== -1, 'برگه Samples در اسکیما');
  });

  check('۲۶) نام مدرس فقط «نام و نام خانوادگی» + پیشنهادهای موضوع + متن قدم عکس', function () {
    ['حامد کمال', 'سید علی حسینی', 'فاطمه شیخ‌الاسلامی', 'حجت کمالی', 'امیر مهندسی‌فر', 'محمدرضا آقاجانی', 'زهرا  دکتری'].forEach(function (n) {
      eq(instructorNameIssue_(n), '', 'درست: ' + n);
    });
    ['دکتر کمال', 'آقای کمال', 'دکتر حامد کمال', 'اقای حامد کمال', 'حاج آقا کمالی', 'حجت الاسلام حامد کمال', 'حجت‌الاسلام کمال', 'سرهنگ حامد کمال',
      'خانم مریم کمالی', 'مهندس رضا احمدی', 'مسئول نسرا حامد کمال', 'کمال', 'حامد کمال ۲', 'حامد کمال (مدرس دانشگاه)', 'Dr Hamed Kamal', 'آیت‌الله حامد کمال'].forEach(function (n) {
      ok(instructorNameIssue_(n) !== '', 'غلط: ' + n);
    });
    ok(/دکتر/.test(instructorNameIssue_('دکتر حامد کمال')), 'علت شکست، خودِ لقب را نام می‌برد');
    ok(TXT.ASK_TEACHER_NEW.indexOf('حامد کمال') !== -1 && TXT.ASK_TEACHER_NEW.indexOf('دکتر حامد کمال') !== -1, 'راهنمای مدرس جدید مثال درست و غلط دارد');
    eq(SUBJECT_SUGGESTIONS.join('|'), 'سواد رسانه عمومی|توانمندسازی گردان سایبری|جنگ شناختی|آموزش اینستاگرام|آموزش توییتر|آموزش نرم افزارهای موبایلی', 'شش پیشنهاد موضوع');
    SUBJECT_SUGGESTIONS.forEach(function (x, i) { ok(unescape(encodeURIComponent('sj:' + i)).length <= 64, 'طول sj:' + i); });
    ok(TXT.FORM_START.indexOf('حتماً بنر نماد نسرا به همراه موضوع و تاریخ در تصاویر باشد.') !== -1, 'متن تازه قدم عکس');
  });

  check('۲۷) کپشن نسخه ۸ هر نوع (ترتیب ستون‌های اکسل) + کپشن نسخه ۲ برای پست‌های قدیمی + ویرایش پنل + آمار بازدید', function () {
    var base = { publish_jalali: '1405/08/06', city_hashtag: '#نجف_آباد', event_year: 1405, event_month: 8, event_day: 3, subject: 'جنگ شناختی',
      instructor_name: 'حامد کمال', event_time: '18:30', duration_min: 60, participants: 40, audience: 'عموم مردم', place: 'سامانه اسکای روم', link: 'https://skyroom.online/ch/x' };
    function F(extra) { var f = {}; Object.keys(base).forEach(function (k) { f[k] = base[k]; }); Object.keys(extra).forEach(function (k) { f[k] = extra[k]; }); return f; }
    function cap(extra) { return buildCaption_(F(extra)); }
    var head = '📅 تاریخ درج در کانال: 1405/08/06\n✅ نام استان: #اصفهان\n✅ معاونت: #نسرا\n🗓 ماه: #آبان1405\n📍 ناحیه برگزار کننده: #نجف_آباد\n';
    eq(cap({ class_type: 'حضوری', audience: 'تجمعات میادین', operation_name: '', place: 'مسجد جامع' }), head + '⭕️ نوع کلاس/ برنامه: #حضوری\n👥 نوع مخاطبین: #تجمعات_میادین\n' +
      '📆 تاریخ برگزاری: 1405/08/03\n⏰ ساعت برگزاری: 18:30\n👨‍🏫 مدرس یا سخنران: حامد کمال\n📄 موضوع: جنگ شناختی\n' +
      '🚻 تعداد نفرات شرکت کننده: 40 نفر\n💢 نام عملیات: ندارد', 'کپشن حضوری (تجمعات میادین) بدون مدت و مکان');
    eq(cap({ class_type: 'مجازی' }), head + '⭕️ نوع کلاس: #مجازی\n👥 نوع مخاطبین: #عموم_مردم\n📆 تاریخ برگزاری: 1405/08/03\n' +
      '👨‍🏫 مدرس یا سخنران: حامد کمال\n📄 موضوع: جنگ شناختی\n🚻 تعداد نفرات شرکت کننده: 40 نفر\n🔗 لینک برگزاری: https://skyroom.online/ch/x', 'کپشن مجازی (بدون ساعت، مدت و بستر)');
    eq(cap({ class_type: 'توانمندسازی', class_sub: 'مجازی', audience: 'گروهان مدرسان', link: '' }), head + '⭕️ نوع کلاس/ برنامه: #توانمندسازی (مجازی)\n🏛 برگزار کننده: #ستاد_ناحیه\n' +
      '👥 نوع مخاطب: #اعضا\n🎯 مخاطبین: گروهان مدرسان\n📆 تاریخ برگزاری: 1405/08/03\n⏰ ساعت برگزاری: 18:30\n📄 موضوع: جنگ شناختی\n' +
      '👨‍🏫 مدرس یا سخنران: حامد کمال\n🚻 تعداد نفرات شرکت کننده: 40 نفر\n🔗 لینک برگزاری: ندارد', 'کپشن توانمندسازی مجازی ستاد ناحیه');
    var ce = cap({ class_type: 'توانمندسازی', class_sub: 'حضوری', audience: 'اعضای دسته سایبری پایگاه', operation_name: 'بصیرت', place: 'پایگاه\nسالن ۲' });
    ok(ce.indexOf('#توانمندسازی (حضوری)\n🏛 برگزار کننده: #حوزه_و_پایگاه\n👥 نوع مخاطب: #اعضا\n🎯 مخاطبین: اعضای دسته سایبری پایگاه\n') !== -1 && ce.indexOf('نام عملیات') === -1 &&
      ce.indexOf('مکان') === -1 && /🚻 تعداد نفرات شرکت کننده: 40 نفر$/.test(ce), 'توانمندسازی حضوری حوزه و پایگاه: #اعضا، بدون نام عملیات و مکان:\n' + ce);
    eq(cap({ class_type: 'خلاقانه', class_sub: '#بنر', participants: 3000, link: '' }), head + '⭕️ نوع فعالیت: #خلاقانه\n👥 نوع مخاطبین: #عموم_مردم\n📆 تاریخ انتشار: 1405/08/03\n' +
      '📄 موضوع: جنگ شناختی\n📢 بستر انتشار: #بنر\n👁 تعداد بازدید: 3000\n🔗 لینک پست: ندارد', 'کپشن خلاقانه');
    eq(cap({ class_type: 'تولیدات', class_sub: '#موشن_گرافیک' }), head + '⭕️ نوع فعالیت: #تولیدات\n👨‍🏫 تولید کننده: حامد کمال\n📄 موضوع محتوا: جنگ شناختی\n🎞 نوع محتوا: #موشن_گرافیک', 'کپشن تولیدات');
    eq(cap({ class_type: 'کنش مدرسان', class_sub: '#پژوهش', audience: '', place: 'طرح درس' }), head + '⭕️ نوع فعالیت: #کنش_مدرسان\n📆 تاریخ: 1405/08/03\n👨‍🏫 مدرس: حامد کمال\n' +
      '📄 موضوع: جنگ شناختی\n🎓 کنش مدرس: #پژوهش\n🔖 نوع کنش: #طرح_درس', 'کپشن کنش مدرسان');
    var fd = F({ target: 'تجمعات میادین', class_type: 'حضوری', audience: 'گروهان رصد', operation_name: '', place: 'z' });
    ok(captionFromData_(fd, '#نجف_آباد', '1405/08/06').indexOf('👥 نوع مخاطبین: #تجمعات_میادین') !== -1, 'فرم همکار: مخاطبین = انتخاب قدم ۲ (مقدار کهنه نادیده)');
    fd = F({ target: 'ستاد ناحیه', class_type: 'توانمندسازی', class_sub: 'حضوری', audience: 'گروهان رصد', place: 'z' });
    ok(captionFromData_(fd, '#نجف_آباد', '1405/08/06').indexOf('👥 نوع مخاطب: #اعضا\n🎯 مخاطبین: گروهان رصد') !== -1, 'فرم همکار: توانمندسازی ← اعضا + مخاطبین');
    fd.audience = 'مسئول فضای مجازی حوزه';
    ok(captionFromData_(fd, '#نجف_آباد', '1405/08/06').indexOf('🏛 برگزار کننده: #ستاد_ناحیه\n👥 نوع مخاطب: #ارکان\n🎯 مخاطبین: مسئول فضای مجازی حوزه') !== -1, 'فرم همکار: مسئول فضای مجازی حوزه ← ارکان');
    // نسخه ۲ (پست‌های قبل از نسخه ۸) همان قالب قبلی
    eq(buildCaptionV2_(F({ class_type: 'حضوری', audience: '', operation_name: '', place: 'مسجد جامع' })), head + '⭕️ نوع کلاس/ برنامه: #حضوری\n💢 نام عملیات: ندارد\n📄 موضوع: جنگ شناختی\n' +
      '👨‍🏫 مدرس یا سخنران: حامد کمال\n📆 تاریخ برگزاری: 1405/08/03\n⏰ ساعت برگزاری: 18:30\n⏳ مدت زمان برگزاری: 60 دقیقه\n' +
      '🚻 تعداد نفرات شرکت کننده: 40 نفر\n👥 نوع مخاطبین: #عموم\n🏫 بستر / مکان برگزاری: مسجد جامع', 'کپشن نسخه ۲ (حضوری)');
    ok(buildCaptionV2_(F({ class_type: 'خلاقانه', class_sub: '#چاپ_بنر', place: 'میدان امام' })).indexOf('⭕️ نوع فعالیت: #خلاقانه #چاپ_بنر\n📄 موضوع') !== -1, 'کپشن نسخه ۲ (خلاقانه)');
    var r2 = { form_v: '2', class_type: 'حضوری', city_id: 0, event_year: 1405, event_month: 8, event_day: 1, audience: 'عموم' }, r3 = { form_v: '3', class_type: 'حضوری', city_id: 0, event_year: 1405, event_month: 8, event_day: 1, audience: 'عموم مردم' };
    ok(captionFromReport_(r2, 'x').indexOf('#حضوری\n💢 نام عملیات') !== -1 && captionFromReport_(r3, 'x').indexOf('#حضوری\n👥 نوع مخاطبین: #عموم_مردم') !== -1, 'هر گزارش با قالب نسخه خودش');
    eq(captionFromReport_({ class_type: 'حضوری', city_id: 0, event_year: 1405, event_month: 8, event_day: 1 }, 'x').indexOf('⚜️ نام استان : #اصفهان') !== -1, true, 'گزارش خیلی قدیمی ← قالب قدیمی');
    // همه هشتگ‌ها معتبرند (بدون فاصله)
    Object.keys(CLASS_SUBS).forEach(function (t) { CLASS_SUBS[t].forEach(function (x) { if (x.charAt(0) === '#') ok(validHashtag_(x), 'هشتگ ' + x); }); });
    TARGETS.concat(['ارکان', 'اعضا']).forEach(function (x) { ok(validHashtag_(tag_(x)), 'هشتگ ' + tag_(x)); });
    Object.keys(TEACHER_ACTS).forEach(function (k) { TEACHER_ACTS[k].forEach(function (x) { ok(validHashtag_(tag_(x)), 'هشتگ ' + tag_(x)); }); });
    // ویرایش پنل
    var rv3 = { status: 'approved', class_type: 'خلاقانه', class_sub: '#بنر', audience: 'عموم مردم', form_v: '3' };
    function fields(r) { return reportEditFields_(r).map(function (f) { return f[0]; }).join(','); }
    eq(fields(rv3), 'class,aud,date,subject,sub,views,link', 'بخش‌های ویرایش خلاقانه (با مخاطبین)');
    eq(fields({ class_type: 'مجازی', form_v: '3' }), 'class,date,teacher,subject,participants,link', 'مجازی: مخاطبین یک‌گزینه‌ای ← بدون دکمه');
    eq(fields({ class_type: 'توانمندسازی', class_sub: 'حضوری', form_v: '3' }), 'class,aud,sub,date,time,subject,teacher,participants', 'بخش‌های ویرایش توانمندسازی');
    eq(fields({ class_type: 'کنش مدرسان', class_sub: '#تبلیغ', form_v: '3' }), 'class,date,teacher,subject,sub,act', 'بخش‌های ویرایش کنش مدرسان');
    eq(fields({ class_type: 'خلاقانه', class_sub: '#چاپ_بنر', form_v: '2' }), 'class,sub,subject,date,views,platform,link', 'گزارش نسخه ۲ ← بخش‌های همان نسخه');
    eq(reportEditFields_({ class_type: 'حضوری' }).length, REPORT_EDIT_FIELDS.length, 'گزارش خیلی قدیمی ← فهرست قبلی');
    eq(fieldOptions_('aud', { class_type: 'توانمندسازی', audience: 'گروهان رصد' }).length, 11, 'پنل: هر ۱۱ مخاطب توانمندسازی');
    eq(reportPatchFor_(rv3, 'aud', 1, 0).patch.audience, 'تجمعات میادین', 'پچ مخاطبین');
    eq(reportPatchFor_(rv3, 'views', '۲۵۰۰', 0).patch.participants, 2500, 'پچ بازدید');
    eq(reportPatchFor_(rv3, 'sub', 5, 0).patch.class_sub, '#بروشور', 'پچ بستر انتشار');
    eq(reportPatchFor_(rv3, 'link', '-', 0).patch.link, '', 'پچ لینک ندارد');
    eq(reportPatchFor_({ status: 'approved', class_type: 'کنش مدرسان', class_sub: '#تبلیغ', form_v: '3' }, 'act', 1, 0).patch.place, 'نماز جمعه', 'پچ نوع کنش');
    eq(reportPatchFor_({ status: 'approved', class_type: 'خلاقانه', class_sub: '#چاپ_بنر', form_v: '2' }, 'platform', 'ورودی شهر', 0).patch.place, 'ورودی شهر', 'پچ بستر گزارش نسخه ۲ (نوشتنی)');
    var pc = reportPatchFor_({ status: 'approved', class_type: 'مجازی', audience: 'عموم', form_v: '2' }, 'class', 0, 0).patch;
    eq([pc.class_type, pc.audience, pc.form_v, pc.class_sub].join(','), 'حضوری,عموم مردم,3,', 'تغییر نوع از پنل ← قالب تازه + مخاطب سازگار');
    ['A:rw:99999:5:1', 'A:rv:99999:aud:10', 'A:rx:99999:act', 'A:rv:99999:act:5'].forEach(function (x) { ok(unescape(encodeURIComponent(x)).length <= 64, 'طول ' + x); });
    // آمار: بازدید خلاقانه جدا از شرکت‌کننده
    var reps = [
      { report_id: 1, status: 'approved', class_type: 'توانمندسازی', class_sub: 'مجازی', city_id: 1, place: 'سامانه اسکای روم', participants: 9, form_v: '3' },
      { report_id: 2, status: 'approved', class_type: 'خلاقانه', class_sub: '#بنر', city_id: 1, participants: 900, form_v: '3' },
      { report_id: 3, status: 'approved', class_type: 'تولیدات', class_sub: '#کلیپ', city_id: 1, instructor_name: 'حامد کمال', form_v: '3' }];
    var ms = monthStats_(reps.map(function (r) { r.event_jalali = '1405/08/01'; r.event_year = 1405; r.event_month = 8; r.event_day = 1; return r; }), [{ city_id: 1, name: 'هرند' }], 1405, 8);
    eq(ms.people + '|' + ms.views + '|' + ms.total, '9|900|3', 'بازدید خلاقانه جدا از شرکت‌کننده');
  });

  check('۲۸) پیوست گزارش: عکس، ویدیو، فایل، صوت و گیف', function () {
    function methods(items) { return mediaSendPlan_(items).map(function (x) { return x.method + ':' + x.items.length; }).join(','); }
    eq(formMediaOf_({ video: { file_id: 'v', file_unique_id: 'uv' } }).kind, 'video', 'ویدیو');
    eq(formMediaOf_({ animation: { file_id: 'g' }, document: { file_id: 'g' } }).kind, 'animation', 'گیف (نه فایل)');
    eq(formMediaOf_({ document: { file_id: 'd', mime_type: 'application/pdf' } }).kind, 'document', 'فایل');
    eq(formMediaOf_({ audio: { file_id: 'a' } }).kind, 'audio', 'صوت');
    eq(formMediaOf_({ voice: { file_id: 'o' } }).kind, 'voice', 'پیام صوتی');
    eq(formMediaOf_({ sticker: { file_id: 's' } }), null, 'استیکر پذیرفته نمی‌شود');
    eq(methods([{ kind: 'video', file_id: 'v' }]), 'sendVideo:1', 'تک‌ویدیو');
    eq(methods([{ kind: 'document', file_id: 'd' }]), 'sendDocument:1', 'تک‌فایل');
    eq(methods([{ kind: 'photo', file_id: 'p' }, { kind: 'video', file_id: 'v' }]), 'sendMediaGroup:2', 'عکس و ویدیو یک آلبوم');
    eq(methods([{ kind: 'document', file_id: 'd1' }, { kind: 'photo', file_id: 'p' }, { kind: 'document', file_id: 'd2' }, { kind: 'audio', file_id: 'a' }, { kind: 'voice', file_id: 'o' }]),
      'sendPhoto:1,sendMediaGroup:2,sendAudio:1,sendVoice:1', 'ترکیب: اول عکس/ویدیو، بعد فایل‌ها، بعد صوت');
    eq(mediaSummary_([{ kind: 'photo' }, { kind: 'photo' }, { kind: 'document' }, { kind: 'video' }]), '۲ عکس، ۱ ویدیو، ۱ فایل', 'شمارنده');
    eq(SHEETS.ReportPhotos.join(','), 'report_id,sort,file_id,file_unique_id,kind', 'ستون kind');
    ok(CFG.MAX_MEDIA <= 10 && CFG.MAX_PHOTOS <= CFG.MAX_MEDIA, 'سقف‌ها با آلبوم تلگرام جورند');
    eq(stepLabel_('تولیدات', 'photos'), '📎 عکس و فایل‌ها', 'برچسب بخش');
    ok(unescape(encodeURIComponent('pz')).length <= 64, 'طول pz');
  });

  check('۲۹) امتیاز گزارش ۱ تا ۵ و نمره ماهانه شهرستان', function () {
    function R(id, type, status, score, day) {
      return { report_id: id, city_id: 1, class_type: type, status: status, score: score, event_year: 1405, event_month: 8, event_day: day || 5, event_jalali: '1405/08/' + pad2_(day || 5) };
    }
    var all5 = ['حضوری', 'مجازی', 'توانمندسازی', 'خلاقانه', 'تولیدات'].map(function (t, i) { return R(i + 1, t, 'approved', 5); });
    eq(monthScores_(all5, 1405, 8)['1'].score, 5, 'هر ۵ بخش با امتیاز ۵ ← نمره ۵');
    var three = [R(1, 'حضوری', 'approved', 4), R(2, 'مجازی', 'approved', 3), R(3, 'خلاقانه', 'approved', 5), R(4, 'حضوری', 'rejected', 2), R(5, 'تولیدات', 'pending', 5), R(6, 'توانمندسازی', 'deleted', 5)];
    var x = monthScores_(three, 1405, 8)['1'];
    eq(x.avg + '|' + x.cover + '|' + x.score, '3.5|3|2.1', 'میانگین ۳٫۵ (ردشده هم) × ۳ بخش ÷ ۵ = ۲٫۱ ؛ در انتظار و حذف‌شده حساب نمی‌شوند');
    eq(monthScores_([R(1, 'حضوری', 'approved', '')], 1405, 8)['1'].score, 0, 'بدون امتیاز ← ۰');
    eq(monthScores_([R(1, 'حضوری', 'approved', 5, 25)], 1405, 8)['1'], undefined, 'روز ۲۵ آبان جزو دوره آذر است');
    eq(scoreLine_({ score: 2 }), '\n⭐️ امتیاز گزارش: 2 از 5', 'سطر امتیاز در پیام همکار');
    eq(scoreLine_({ score: '' }), '', 'بدون امتیاز ← بدون سطر');
    ok(unescape(encodeURIComponent('sc:99999:5')).length <= 64, 'طول sc');
    eq(scoreKb_(7, 3).inline_keyboard[0].map(function (b) { return b.text; }).join(','), '1,2,✅ 3,4,5', 'دکمه‌های ۱ تا ۵ با علامت انتخاب');
    ok(SHEETS.Reports.indexOf('score') !== -1 && SHEETS.Reports.indexOf('notice_msg_id') !== -1, 'ستون‌های امتیاز');
  });

  check('۳۰) نقش‌ها: منوی مسئول فضای مجازی، ثبت‌نام نیمه‌کاره، «گزارش‌های من» برادران/خواهران/تجمیعی + کیفیت گزارشات، یادآوری', function () {
    ok(!canSubmitReports_({ position: 'مسئول فضای مجازی' }) && canSubmitReports_({ position: 'مسئول نسرا برادر' }) && canSubmitReports_({ position: '' }), 'فقط مسئول فضای مجازی گزارش نمی‌فرستد');
    var full = [].concat.apply([], mainMenuKb_().keyboard).map(function (b) { return b.text; });
    ok(full.indexOf(MENU.NEW_REPORT) !== -1 && full.indexOf(MENU.MY_REPORTS) !== -1, 'منوی کامل');
    eq(rolesKb_().inline_keyboard.length, 6, 'شش نقش قابل ثبت‌نام');
    ok(isHalfRegistered_({ status: 'pending', phone: '0913', city_id: '' }), 'بدون شهرستان ← نیمه‌کاره');
    ok(isHalfRegistered_({ status: 'pending', phone: '0913', city_id: '29', position: '', reg_group_message_id: '' }), 'بدون نقش و درخواست‌نرفته ← نیمه‌کاره');
    ok(!isHalfRegistered_({ status: 'pending', phone: '0913', city_id: '29', position: '', reg_group_message_id: '55' }), 'درخواست قدیمیِ رفته ← منتظر تایید');
    ok(!isHalfRegistered_({ status: 'pending', phone: '0913', city_id: '29', position: 'مسئول نسرا خواهر', reg_group_message_id: '' }), 'با نقش ← نیمه‌کاره نیست');
    var mk = myMonthsKb_().inline_keyboard, t = currentPeriod_();
    ok(mk.length === 3 && mk[0].length === 2 && mk[0][0].callback_data === 'mr:' + t.jy + ':' + t.jm, 'شش ماه، دو تا در هر ردیف، از ماه جاری');
    var datas = ['po:4', 'mr:m', 'mr:1405:12', 'mr:1405:12:b', 'mr:1405:12:s', 'mr:1405:12:a'];
    mk.forEach(function (row) { row.forEach(function (b) { datas.push(b.callback_data); }); });
    datas.forEach(function (d) { ok(unescape(encodeURIComponent(d)).length <= 64, 'طول ' + d); });
    function R(o) { return Object.assign({ city_id: 7, status: 'approved', event_year: 1405, event_month: 8, event_day: 10, participants: 0, class_sub: '' }, o); }
    var B = 'فرمانده گردان برادر', S = 'مسئول نسرا خواهر', reps = [
      R({ class_type: '#حضوری', participants: 30, submitter_position: B }), R({ class_type: '#حضوری', participants: 20, submitter_position: 'مسئول نسرا برادر' }),
      R({ class_type: '#مجازی', participants: 40, submitter_position: B }), R({ class_type: '#توانمندسازی', class_sub: '#مجازی', participants: 9, submitter_position: B }),
      R({ class_type: '#خلاقانه', participants: 500, submitter_position: B }), R({ class_type: '#تولیدات', class_sub: '#پوستر', submitter_position: B }),
      R({ class_type: '#تولیدات', class_sub: '', submitter_position: B }), R({ class_type: '#حضوری', participants: 99, submitter_position: B, status: 'pending' }),
      R({ class_type: '#حضوری', participants: 99, submitter_position: B, status: 'rejected' }), R({ class_type: '#حضوری', participants: 99, submitter_position: B, city_id: 8 }),
      R({ class_type: '#حضوری', participants: 15, submitter_position: S }), R({ class_type: '#حضوری', participants: 99, submitter_position: 'مسئول فضای مجازی' })];
    var b = sideReportStats_(reps, {}, 7, 1405, 8, 'b'), s = sideReportStats_(reps, {}, 7, 1405, 8, 's');
    eq([b['حضوری'].n, b['حضوری'].p, b['مجازی'].n, b['مجازی'].p, b['توانمندسازی'].n, b['خلاقانه'].p, b.products['#پوستر'], b.products.other, b.pending].join(','), '2,50,1,40,1,500,1,1,1', 'برادران: هر دو نقش برادر، فقط تاییدشده و همین ناحیه');
    eq([s['حضوری'].n, s['حضوری'].p, s.pending].join(','), '1,15,0', 'خواهران جدا');
    var a = sideReportStats_(reps, {}, 7, 1405, 8, 'a');
    eq([a['حضوری'].n, a['حضوری'].p].join(','), '3,65', 'تجمیعی = برادران + خواهران (بدون فضای مجازی)');
    reps[0].score = 4; reps[8].score = 1; reps[10].score = 3; reps[11].score = 1; reps[9].score = 1; // ردشده در میانگین؛ فضای مجازی و ناحیه دیگر نه
    var qb = sideReportStats_(reps, {}, 7, 1405, 8, 'b').quality, qs = sideReportStats_(reps, {}, 7, 1405, 8, 's').quality, qa = sideReportStats_(reps, {}, 7, 1405, 8, 'a').quality;
    eq([qb.avg, qb.cover, qb.score].join(','), '2.5,5,2.5', 'کیفیت برادران = میانگین (4 و ردشده 1) × 5 بخش ÷ 5');
    eq([qs.avg, qs.cover, qs.score].join(','), '3,1,0.6', 'کیفیت خواهران = 3 × 1 بخش ÷ 5');
    eq([qa.avg, qa.cover, qa.score].join(','), '2.7,5,2.7', 'کیفیت تجمیعی');
    ok(myReportText_(reps, {}, 7, 'نمونه', 1405, 8, 'b').indexOf('⭐️ کیفیت گزارشات: 2.5 از 5') !== -1, 'سطر کیفیت گزارشات در متن');
    var txt = myReportText_(reps, {}, 7, 'نمونه', 1405, 8, 'b');
    ok(txt.indexOf('🏫 سواد رسانه عمومی:\nتعداد کلاس برگزار شده: 2\nتعداد نفرات آموزش داده شده: 50') !== -1 && txt.indexOf('یادداشت: 0') !== -1 && txt.indexOf('سایر: 1') !== -1 && txt.indexOf('🎓 کنش مدرسان:\nتبلیغ: 0\nپژوهش: 0') !== -1, 'متن گزارش:\n' + txt);
    var users = [{ telegram_id: 1, city_id: 7, status: 'approved', position: B }, { telegram_id: 2, city_id: 7, status: 'approved', position: 'مسئول فضای مجازی' }];
    eq(reminderTargets_([], users, [{ city_id: 7, name: 'نمونه' }], 1405, 8).cities[0].recipients.join(','), '1', 'یادآوری به مسئول فضای مجازی نمی‌رود');
  });

  check('۳۱) خروجی اکسل کاربران هر نقش + یادآوری گزارش‌های در انتظار (موضوع خالی، دکمه ارسال دوباره)', function () {
    var cities = [{ city_id: 1, name: 'کاشان' }, { city_id: 2, name: 'اردستان' }, { city_id: 3, name: 'نایین' }];
    var users = [
      { full_name: 'علی', city_id: 1, status: 'approved', position: 'مسئول فضای مجازی', phone: '09131112233' },
      { full_name: 'رضا', city_id: 2, status: 'approved', position: 'مسئول فضای مجازی', phone: '9132223344' },
      { full_name: 'غیرفعال', city_id: 3, status: 'disabled', position: 'مسئول فضای مجازی', phone: '09130000000' },
      { full_name: 'برادر', city_id: 3, status: 'approved', position: 'فرمانده گردان برادر', phone: '09134445566' }];
    var sh = staffSheet_(users, cities, 0);
    eq(sh.title, 'مسئولین فضای مجازی', 'تیتر برگه');
    eq(sh.cols.map(function (c) { return c[0]; }).join('/'), 'ردیف/نام ناحیه/نام و نام خانوادگی/شماره تماس', 'ستون‌ها');
    eq(JSON.stringify(sh.rows), JSON.stringify([[1, 'کاشان', 'علی', '09131112233'], [2, 'اردستان', 'رضا', '09132223344'], [3, 'نایین', '', '']]), 'همه ناحیه‌ها به ترتیب ثابت؛ بدون مسئول ← خالی؛ فقط فعال‌ها؛ شماره با صفر');
    eq(sh.missing.join(',') + '|' + sh.people, 'نایین|2', 'ناحیه بدون مسئول + تعداد نفرات');
    users.push({ full_name: 'احمد', city_id: 1, status: 'approved', position: 'مسئول فضای مجازی', phone: '09135556677' });
    eq(JSON.stringify(staffSheet_(users, cities, 0).rows[0]), JSON.stringify([1, 'کاشان', 'احمد، علی', '09135556677، 09131112233']), 'دو نفر در یک ناحیه ← همان سطر');
    eq(staffSheet_(users, cities, 1).rows.length, 3, 'نقش بدون هیچ کاربری هم همه ناحیه‌ها را دارد');
    eq(STAFF_TITLES.length, POSITIONS.length, 'یک تیتر برای هر نقش');
    var x = xlsxBook_([sh]).filter(function (p) { return p.name === 'xl/worksheets/sheet1.xml'; })[0].content;
    ok(x.indexOf('<mergeCell ref="A1:D1"/>') !== -1 && x.indexOf('مسئولین فضای مجازی') < x.indexOf('ردیف') && x.indexOf('<c r="A2" s="1"') !== -1 && x.indexOf('ySplit="2"') !== -1, 'تیتر بالا (ادغام‌شده) + عنوان ستون‌ها در سطر ۲');
    var x2 = xlsxBook_(excelSheets_([], cities, 0, '')).filter(function (p) { return p.name === 'xl/worksheets/sheet1.xml'; })[0].content;
    ok(x2.indexOf('mergeCell') === -1 && x2.indexOf('<c r="A1" s="5"') !== -1, 'فایل اکسل گزارش‌ها بدون تیتر (عنوان ستون‌ها با رنگ برگه)');
    eq(pendingTitle_({ subject: '', class_type: '#تولیدات' }), 'تولیدات', 'موضوع خالی ← نوع برنامه');
    var txt = pendingAlertText_([{ report_id: 7, city_id: 0, subject: '' }], 24);
    ok(txt.indexOf('• #7') !== -1 && txt.indexOf('بدون موضوع') !== -1 && txt.indexOf('⚠️ پیامش در این گروه نیست') !== -1 && txt.indexOf('📨') !== -1, 'متن یادآوری:\n' + txt);
    var row = pendingRowBtns_({ report_id: 7, review_chat_id: '', review_info_id: '' }, 'rq:7');
    eq(row.length + '|' + row[0].callback_data, '1|rq:7', 'بدون پیام در گروه ← فقط ارسال دوباره');
  });

  check('۳۲) آمار و اکسل بازه دلخواه (از تاریخ تا تاریخ، بر اساس تاریخ برگزاری)', function () {
    eq(JSON.stringify(makeSpan_('14050701', '14050730')), '{"from":14050701,"to":14050730}', 'بازه معتبر');
    ok(!makeSpan_(14050730, 14050701) && !makeSpan_(14051231, 14051231) && !makeSpan_(14051301, 14051302) && !makeSpan_('1405071', '14050730'), 'برعکس / روز یا ماه نامعتبر ← رد');
    eq(JSON.stringify(parseSpanInput_('۱۴۰۵/۰۷/۰۱ تا ۱۴۰۵/۰۷/۳۰')), '{"from":14050701,"to":14050730}', 'ارقام فارسی + «تا»');
    eq(JSON.stringify(parseSpanInput_('1405-7-30 1405.7.1')), '{"from":14050701,"to":14050730}', 'خط تیره/نقطه + ترتیب برعکس ← جابه‌جا');
    eq(parseSpanInput_('1405/07/01').to, Math.max(14050701, todayKey_()), 'یک تاریخ ← تا امروز');
    ok(!parseSpanInput_('سلام') && !parseSpanInput_('1405/07/40 تا 1405/08/01'), 'متن نامعتبر ← null');
    var sp = makeSpan_(14050715, 14050725);
    eq(spanDays_(sp) + '|' + periodName_(sp) + '|' + periodRangeText_(sp), '11|بازه دلخواه (11 روز)|از 1405/07/15 تا 1405/07/25', 'نام و متن بازه');
    eq(spanDays_(makeSpan_(14051225, 14060105)), 5 + (isValidJalali_(1405, 12, 30) ? 6 : 5), 'بازه از روی پایان سال');
    function R(id, y, m, d, st, city, score, type) { return { report_id: id, status: st || 'approved', city_id: city || 1, event_year: y, event_month: m, event_day: d, class_type: '#' + (type || 'حضوری'), participants: 10, score: score || '' }; }
    var reps = [R(1, 1405, 7, 14), R(2, 1405, 7, 15), R(3, 1405, 7, 25, 'approved', 2, 4), R(4, 1405, 7, 26), R(5, 1405, 7, 20, 'rejected', 1, 2), R(6, 1405, 7, 18, 'pending'),
      { report_id: 7, status: 'approved', city_id: 1, event_jalali: '1405/07/16', class_type: '#مجازی', participants: 5, score: 5 }];
    eq(reps.filter(function (r) { return inPeriod_(r, sp); }).map(function (r) { return r.report_id; }).join(','), '2,3,5,6,7', 'دو سر بازه شامل + تاریخ متنی event_jalali');
    ok(inPeriod_(R(9, 1405, 7, 21), 1405, 8) && !inPeriod_(R(9, 1405, 7, 21), 1405, 7), 'ماهانه مثل قبل (۲۱ مهر ← آبان)');
    var cities = [{ city_id: 1, name: 'کاشان' }, { city_id: 2, name: 'اردستان' }, { city_id: 3, name: 'نایین' }];
    var st = monthStats_(reps, cities, sp);
    eq(st.total + '|' + st.people + '|' + st.zero.join(','), '3|25|نایین', 'آمار بازه: فقط تاییدشده‌ها');
    var sc = monthScores_(reps, sp);
    eq(sc[1].avg + '|' + sc[1].cover + '|' + sc[2].score, '3.5|2|0.8', 'نمره بازه (ردشده در میانگین، بخش فقط از تاییدشده)');
    eq(excelPick_(reps, {}, sp, 0, 0, 'a').length, 3, 'اکسل بازه');
    eq(JSON.stringify(validPeriodArgs_('14050715', '14050725')) + '|' + JSON.stringify(validPeriodArgs_('1405', '8')) + '|' + validPeriodArgs_('14050725', '14050715'),
      '{"span":{"from":14050715,"to":14050725}}|{"jy":1405,"jm":8}|null', 'آرگومان دکمه‌های اکسل: بازه یا ماه');
    var days = spanDayRows_(1405, 7, 10, 'A:sR:14050710:'), flat = [].concat.apply([], days);
    eq(flat.length + '|' + flat[0].callback_data + '|' + flat[flat.length - 1].text, '21|A:sR:14050710:14050710|30', 'روزهای مهر از ۱۰ تا ۳۰');
  });

  check('۳۳) کارنامه: حد انتظار (حوزه × ضریب × دوره)، اوزان ۱۸/۱۲/۷.۵/۱۰/۲.۵، سبد آموزش، سرشکن مازاد خواهر و برادر', function () {
    eq(JSON.stringify(cardBranches_({ city_id: 29 })) + JSON.stringify(cardBranches_({ city_id: 29, hoze_b: '4', hoze_s: '' })), '{"b":8,"s":6}{"b":4,"s":6}', 'حوزه‌ها: نظام‌نامه یا برگه Cities');
    var tot = { b: 0, s: 0 };
    Object.keys(CARD_BRANCHES_SEED).forEach(function (k) { tot.b += CARD_BRANCHES_SEED[k][0]; tot.s += CARD_BRANCHES_SEED[k][1]; });
    eq(tot.b + '/' + tot.s + '/' + Object.keys(CARD_BRANCHES_SEED).length, '128/100/32', 'جمع حوزه‌های استان ۱۲۸ برادر + ۱۰۰ خواهر');
    eq(JSON.stringify(cardCoefs_()), '{"hoz":31,"maj":217,"kha":62,"tol":3}', 'ضرایب ماهانه');
    var P = cardPeriod_('m140507');
    eq(P.from + '|' + P.to + '|' + P.mult + '|' + P.periods.length, '14050621|14050720|1|1', 'دوره یک ماهه (۲۱ تا ۲۰)');
    var Q = cardPeriod_('q14053');
    eq(Q.from + '|' + Q.to + '|' + Q.mult + '|' + Q.periods.map(function (p) { return p.jm; }).join(','), '14050621|14050920|3|7,8,9', 'پاییز = مهر، آبان، آذر');
    var R = cardPeriod_('r1405070114050730');
    eq(R.mult + '|' + R.periods.map(function (p) { return p.jm; }).join(','), '1|7,8', 'بازه ۳۰ روزه = ۱ ماه؛ دو دوره ماهانه');
    ok(!cardPeriod_('q15004') && !cardPeriod_('m140513') && !cardPeriod_('x') && !cardPeriod_('r1405073014050701'), 'دوره آینده/نامعتبر ← null');
    var id = 0, reps = [];
    function add(pos, type, ppl, n, month, day, sub) {
      for (var i = 0; i < (n || 1); i++) reps.push({ report_id: ++id, status: 'approved', city_id: 29, submitter_position: pos, class_type: '#' + type, participants: ppl,
        event_year: 1405, event_month: month || 7, event_day: day || 10, class_sub: sub || '' });
    }
    var BR = 'فرمانده گردان برادر', SI = 'مسئول نسرا خواهر';
    add(BR, 'حضوری', 200); add(BR, 'توانمندسازی', 48, 1, 7, 10, 'حضوری'); add(BR, 'مجازی', 300); add(BR, 'توانمندسازی', 134, 1, 7, 10, '#مجازی'); add(BR, 'خلاقانه', 496); add(BR, 'تولیدات', 0, 12);
    add(SI, 'حضوری', 186); add(SI, 'مجازی', 2604); add(SI, 'خلاقانه', 186); add(SI, 'تولیدات', 0, 18);
    reps.push({ report_id: 999, status: 'rejected', city_id: 29, submitter_position: BR, class_type: '#حضوری', participants: 5000, event_year: 1405, event_month: 7, event_day: 10 });
    reps.push({ report_id: 998, status: 'approved', city_id: 28, submitter_position: BR, class_type: '#حضوری', participants: 5000, event_year: 1405, event_month: 7, event_day: 10 });
    var c = cardResult_(reps, {}, P, { city_id: 29, name: 'نجف آباد' });
    eq([c.b.t.hoz, c.b.t.maj, c.b.t.kha, c.b.t.tol, c.s.t.hoz, c.s.t.maj].join(','), '248,1736,496,24,186,1302', 'حد انتظار ۱ ماهه (۸ و ۶ حوزه)');
    eq([cardKey_({ class_type: '#توانمندسازی', class_sub: '#مجازی' }), cardKey_({ class_type: 'توانمندسازی', class_sub: 'حضوری' }), cardKey_({ class_type: 'توانمندسازی' }), cardKey_({ class_type: 'نشست' })].join(','), 'maj,hoz,hoz,', 'توانمندسازی مجازی ← آموزش مجازی');
    eq([c.b.a.hoz, c.b.a.maj, c.b.a.tol].join(','), '248,434,12', 'عملکرد: حضوری = حضوری + توانمندسازی حضوری؛ مجازی = مجازی + توانمندسازی مجازی؛ تولید = تعداد گزارش؛ ردشده و ناحیه دیگر حساب نمی‌شوند');
    eq([round1_(c.b.pHoz), round1_(c.b.pMaj), c.b.train, c.b.kha, c.b.tol, c.b.rep, c.b.indep, c.b.surplus].join(','), '18,3,21,7.5,5,2.5,36,0', 'برادر: ۱۸ + ۳ + ۷.۵ + ۵ + ۲.۵ = ۳۶');
    eq([c.s.train, c.s.kha, round1_(c.s.spill), c.s.tol, c.s.raw, c.s.indep, c.s.surplus].join(','), '30,7.5,3.8,10,58.3,50,8.3', 'خواهر: سبد آموزش ۳۰ (مازاد به خلاقانه)، خام ۵۸.۳ ← مستقل ۵۰ + مازاد ۸.۳');
    eq([c.s2b, c.b2s, c.b.final, c.s.final, c.total, c.tier, c.nasra, c.tierNasra].join(','), '8.3,0,44.3,50,94.3,عالی,98.3,عالی', 'سرشکن خواهر ← برادر، نمره کل و مقیاس نسرا');
    ok(spillText_(c) === '8.3 نمره از مازاد فعالیت خواهر به برادر سرشکن شد', 'متن شفاف سرشکن: ' + spillText_(c));
    var tb = cardText_(c, 'b', { scored: 2, avg: 4 }), ta = cardText_(c, 'a', null);
    ok(tb.indexOf('⭐️ نمره نهایی برادر: 44.3 از 50') !== -1 && tb.indexOf('(36 + 8.3)') !== -1 && tb.indexOf('کیفیت گزارشات') !== -1 && tb.indexOf('248 از 248 نفر — 100٪ — 18 از 18') !== -1, 'متن کارنامه برادر:\n' + tb);
    ok(ta.indexOf('⭐️ نمره کل ناحیه: 94.3 از 100 — سطح: عالی') !== -1 && ta.indexOf('مقیاس نسرا (۷۰ تا ۱۰۰): 98.3') !== -1 && ta.indexOf('👩 خواهران') !== -1, 'متن کارنامه تجمیعی');
    var sh = cardSheets_(c, 'a'), last = sh[0].rows.filter(function (r) { return r[1] === 'نمره کل ناحیه (۰ تا ۱۰۰)'; })[0];
    ok(last && last[5] === 94.3 && sh[1].rows.length === 38 && sh[0].title.indexOf('کارنامه تجمیعی ناحیه نجف آباد') === 0, 'اکسل: جدول کارنامه + ۳۸ گزارش محاسبه‌شده');
    reps.push({ report_id: 1000, status: 'approved', city_id: 29, submitter_position: 'مسئول فضای مجازی', class_type: '#حضوری', participants: 140, event_year: 1405, event_month: 7, event_day: 12 });
    var c2 = cardResult_(reps, {}, P, { city_id: 29, name: 'نجف آباد' });
    eq(round1_(c2.b.a.hoz) + '|' + round1_(c2.s.a.hoz) + '|' + c2.act.shared, '328|246|1', 'گزارش مشترک به نسبت حوزه‌ها (۸ به ۶)');
    var cq = cardResult_(reps, {}, Q, { city_id: 29, name: 'نجف آباد' });
    eq(cq.b.t.hoz + '|' + cq.b.found + '/' + cq.b.n + '|' + round1_(cq.b.rep), '744|1/3|0.8', '۳ ماهه: حد انتظار ×۳؛ ارسال منظم ۱ از ۳ دوره');
  });

  check('۳۴) 🎯 حدانتظار من: دکمه منو ← دو دکمه «۱ ماهه» و «۳ ماهه» ← حد انتظار هر بخش (حوزه × ضریب × ماه)، برادر/خواهر از نقش', function () {
    var full = [].concat.apply([], mainMenuKb_().keyboard).map(function (b) { return b.text; });
    ok(full.indexOf(MENU.MY_TARGET) !== -1 && MENU.MY_TARGET === '🎯 حدانتظار من', 'دکمه «🎯 حدانتظار من» در منو');
    eq(targetKb_(0).inline_keyboard[0].map(function (b) { return b.callback_data + '=' + b.text; }).join('|'), 'mt:1=۱ ماهه|mt:3=۳ ماهه', 'دو دکمه بازه');
    eq(targetKb_(3).inline_keyboard[0].map(function (b) { return b.text; }).join('|'), '۱ ماهه|✅ ۳ ماهه', 'بازه نمایش‌داده‌شده تیک می‌خورد');
    var city = { city_id: 6, name: 'اردستان' }, br = { b: 4, s: 2 }, coef = { hoz: 31, maj: 217, kha: 62, tol: 3 };
    eq(targetText_(city, 'b', br, coef, 1), '🎯 حدانتظار من — برادران\n📍 ناحیه: اردستان\n\n🏠 تعداد حوزه‌های برادر: 4\n' +
      '🏫 آموزش حضوری: (کلاس‌ها و نشست‌های حضوری + توانمندسازی حضوری)\n   ۱ ماهه: 124 نفر\n' +
      '💻 آموزش مجازی: (کلاس‌های سامانه نسرا + اسکای روم)\n   ۱ ماهه: 868 نفر\n' +
      '🎨 سواد رسانه خلاقانه: (خلاقانه — تعداد بازدید / مخاطب)\n   ۱ ماهه: 248 نفر\n' +
      '🎞 تولید محتوا: (تولیدات شامل پوستر، اینفوگرافیک، کلیپ، پاورپوینت و...)\n   ۱ ماهه: 12 مورد\n' +
      '📨 ارسال منظم: هر ماه دست‌کم یک گزارش تاییدشده در هر بخش\n━━━━━━━━\n✅ فقط گزارش‌های تاییدشده حساب می‌شوند. عملکرد خود را از «📋 گزارش‌های من» ببینید.', 'متن ۱ ماهه برادر (عیناً)');
    var t3 = targetText_(city, 'b', br, coef, 3);
    ok(t3.indexOf('   ۳ ماهه: 372 نفر') !== -1 && t3.indexOf('   ۳ ماهه: 2,604 نفر') !== -1 && t3.indexOf('   ۳ ماهه: 744 نفر') !== -1 && t3.indexOf('   ۳ ماهه: 36 مورد') !== -1 && t3.indexOf('۱ ماهه') === -1, '۳ ماهه برادر:\n' + t3);
    var ts = targetText_(city, 's', br, coef, 1);
    ok(ts.indexOf('— خواهران') !== -1 && ts.indexOf('حوزه‌های خواهر: 2') !== -1 && ts.indexOf('   ۱ ماهه: 62 نفر') !== -1 && ts.indexOf('برادر') === -1, 'خواهر (۲ حوزه)');
    var tv = targetText_(city, 'v', br, coef, 3);
    ok(tv.indexOf('👨 برادران') !== -1 && tv.indexOf('👩 خواهران') !== -1 && tv.indexOf('   ۳ ماهه: 1,302 نفر') !== -1, 'مسئول فضای مجازی: هر دو بخش');
    ok(targetText_(city, 'b', { b: 0, s: 2 }, coef, 1).indexOf('حوزه‌ای ثبت نشده') !== -1, 'بدون حوزه ← هشدار');
    ok(tv.length < 4000, 'طول پیام زیر حد تلگرام');
  });

  check('۳۵) 👨‍🏫 مدرسان فعال: بازه ۱/۳/۶/۱۲ ماهه با ماه جاری، معیار = فعالیت‌ها ≥ تعداد ماه‌ها، فعال/غیرفعال + اکسل', function () {
    eq(teachersMenuKb_().inline_keyboard.map(function (r) { return r.map(function (b) { return b.text + '=' + b.callback_data; }).join(','); }).join('|'),
      '📊 مدرسان فعال=A:tv|🏆 مدرسان برتر=A:tb|🏙 انتخاب ناحیه=A:tl:0|🏠 پنل اصلی=A:m', 'منوی مدرسان: فعال، برتر، انتخاب ناحیه');
    eq([].concat.apply([], activeSpanKb_().inline_keyboard).slice(0, 4).map(function (b) { return b.callback_data; }).join('|'), 'A:tw:1|A:tw:3|A:tw:6|A:tw:12', 'چهار بازه');
    ok(activeSpan_(2) === null && activeSpan_('x') === null, 'بازه نامعتبر ← null');
    var cur = currentPeriod_(), S3 = activeSpan_(3), S1 = activeSpan_(1), p2 = prevJalaliMonth_(prevJalaliMonth_(cur.jy, cur.jm).jy, prevJalaliMonth_(cur.jy, cur.jm).jm);
    ok(S1.periods.length === 1 && S1.periods[0].jm === cur.jm && S1.need === 1, '۱ ماهه = دوره جاری');
    ok(S3.periods.length === 3 && S3.periods[2].jm === cur.jm && S3.periods[0].jm === p2.jm && S3.from === periodRange_(p2.jy, p2.jm).from && S3.to === periodRange_(cur.jy, cur.jm).to, '۳ ماهه = جاری + ۲ ماه قبل');
    eq(activeSpan_(12).periods.length + '|' + activeSpan_(6).need, '12|6', 'یک ساله و ۶ ماهه');
    function rr(iid, name, type, p, st) { return { status: st || 'approved', city_id: 7, instructor_id: iid, instructor_name: name, class_type: '#' + type, event_year: p.jy, event_month: p.jm, event_day: 10 }; }
    var ins = [{ instructor_id: 1, city_id: 7, name: 'الف', name_norm: normCmp_('الف'), is_active: '1' }, { instructor_id: 2, city_id: 7, name: 'ب', name_norm: normCmp_('ب'), is_active: '1' },
      { instructor_id: 3, city_id: 7, name: 'ج', name_norm: normCmp_('ج'), is_active: '0' }];
    var reps = [rr(1, 'الف', 'حضوری', cur), rr(1, 'الف', 'تولیدات', p2), rr('', 'الف', 'مجازی', cur), rr(1, 'الف', 'خلاقانه', cur), rr(1, 'الف', 'حضوری', cur, 'rejected'),
      rr(2, 'ب', 'توانمندسازی', cur), rr(2, 'ب', 'کنش مدرسان', cur), rr(1, 'الف', 'حضوری', prevJalaliMonth_(p2.jy, p2.jm)), rr('', 'مهمان', 'حضوری', cur)];
    var res = teacherActivity_(reps, ins, S3)[7], by = {};
    res.forEach(function (e) { by[e.name] = e; });
    eq(res.map(function (e) { return e.name + ':' + e.total + (e.active ? '✅' : ''); }).join('|'), 'الف:3✅|ب:2|مهمان:1', 'الف ۳ (خلاقانه، ردشده و خارج از بازه نه) ← فعال؛ کنش مدرس هم فعالیت است؛ مدرس غیرفعال‌شده بی‌فعالیت نمی‌آید');
    eq(by['الف'].c + '/' + by['الف'].p + '/' + by['الف'].per[cur.jy * 100 + cur.jm] + '|' + by['ب'].k, '2/1/2|1', 'تفکیک کلاس/تولید/کنش و ماه');
    var txt = activeCityText_(res, 'ناحیه آزمایشی', S3);
    ok(txt.indexOf('✅ مدرسان فعال (1):\n1. الف — 3 فعالیت (2 کلاس/نشست، 1 تولید محتوا)') !== -1 && txt.indexOf('⚪️ غیرفعال (2):') !== -1, 'متن فعال/غیرفعال:\n' + txt);
    var sh = activeSheets_({ 7: res }, [{ city_id: 7, name: 'ناحیه آزمایشی' }, { city_id: 8, name: 'دیگر' }], S3, 0);
    ok(sh.length === 2 && sh[0].rows.length === 2 && sh[0].rows[1].join(',') === '2,دیگر,0,0,0,0', 'برگه خلاصه: همه نواحی، حتی بی‌مدرس');
    ok(sh[1].cols.length === ACTIVE_COLS.length + 3 && sh[1].rows[0].slice(2, 8).join(',') === 'الف,فعال,3,2,1,0' && sh[1].rows[0].slice(8).join(',') === '1,0,2', 'برگه مدرسان: ستون کنش مدرس + ستون هر ماه (قدیمی اول)');
    eq(activeSheets_({ 7: res }, [{ city_id: 7, name: 'ناحیه آزمایشی' }], S3, 7).length, 1, 'اکسل یک ناحیه = یک برگه');
  });

  check('۳۶) 🖥 اسکای روم: منو، کدملی، تاریخ پایان، تقویم و متن درخواست (عیناً قالب)', function () {
    function bytes(x) { return unescape(encodeURIComponent(x)).length; }
    var sample = [{status:'reserved', link:BELL_LINKS[0], start_jalali:'1405/08/29', class_time:'23:30', duration_minutes:120}];
    eq(bellFree_(14050830, '00:00', 60, sample), 1, 'تداخل پس از نیمه شب');
    eq(bellFree_(14050830, '01:30', 60, sample), 0, 'مرز پایان آزاد است');
    ok(BELL_STEPS[0] === 'date' && BELL_STEPS.indexOf('title') < 0, 'فرم بدون عنوان و با تاریخ شروع می‌شود');
    ok(String(bellShow_).indexOf('bm:today') >= 0 && String(bellShow_).indexOf('bm:tomorrow') >= 0 && String(bellShow_).indexOf('bm:calendar') >= 0, 'امروز، فردا و تقویم');
    ok(String(bellSubmit_).indexOf('bellNow_') >= 0 && String(bellSubmit_).indexOf('کلاس جدید امروز') >= 0, 'ساعت گذشته و اطلاع فوری امروز');
    var full = [].concat.apply([], mainMenuKb_().keyboard).map(function (b) { return b.text; });
    ok(full.indexOf(MENU.SKYROOM) !== -1 && MENU.SKYROOM === '🖥 درخواست کلاس', 'دکمه درخواست کلاس در منو');
    eq(skyMenuKb_().inline_keyboard.map(function (r) { return r[0].text; }).join('|'), '📝 درخواست کلاس|📘 آموزش مدیریت کلاس', 'دو دکمه اسکای روم');
    ok(nationalCodeValid_('0011788501') && !nationalCodeValid_('0011788502') && !nationalCodeValid_('1111111111') && !nationalCodeValid_('12345'), 'کنترل کدملی');
    var pc = parseNationalCodes_('۰۰۱۱۷۸۸۵۰۱، 12345\n11788501');
    eq(pc.ok.join(',') + '|' + pc.bad.join(','), '0011788501,0011788501|12345', 'ارقام فارسی + صفرهای اول جاافتاده + کد نادرست');
    eq([skyEndOf_(14050829, 'd'), skyEndOf_(14050829, 'w'), skyEndOf_(14050829, 'm'), skyEndOf_(14050829, 'q'), skyEndOf_(14050631, 'm'), skyEndOf_(14051220, 'q')].join(','),
      '14050829,14050906,14050929,14051129,14050730,14060320', 'پایان: ۱ روز / ۱ هفته / ۱ ماه / ۳ ماه (روز ۳۱ ← ۳۰ ، گذر سال)');
    eq(skyWeekCol_(1405, 7, 29) + ',' + skyWeekCol_(1405, 7, 26), '4,1', 'ستون روز هفته (۲۹ مهر ۱۴۰۵ = چهارشنبه)');
    eq(skyRequestText_({ title: 'سواد رسانه عمومی', start: 14050829, end: 14050906, time: '21:00', codes: ['0011788501'] }),
      'درخواست کلاس آنلاين\n👨🏻‍💻عنوان کلاس: سواد رسانه عمومی\n📅تاریخ برگزاری: ۱۴۰۵/۰۸/۲۹ لغایت ۱۴۰۵/۰۹/۰۶\n⌚️ساعت برگزاری: 21:00\n👤کدملی مدیران:\n0011788501\n\n@Mhsh1371', 'متن درخواست عیناً قالب');
    ok(skyRequestText_({ title: 'x', start: 14050829, end: 14050829, time: '09:30', codes: ['0011788501', '0012345679'] }).indexOf('📅تاریخ برگزاری: ۱۴۰۵/۰۸/۲۹\n') !== -1, 'کلاس یک‌روزه: یک تاریخ');
    var cal = skyCalendarRows_(1405, 8, 14050810, 14060810, 'sk:s:', 'sk:c:s:'), flat = [].concat.apply([], cal);
    ok(cal.slice(2).every(function (r) { return r.length === 7; }), 'هر ردیف تقویم ۷ روز');
    ok(flat.filter(function (b) { return /^sk:s:/.test(b.callback_data); }).length === 21 && flat[0].callback_data === 'sk:n' && flat[2].callback_data === 'sk:c:s:1405:9', 'روزهای قبل از زودترین تاریخ غیرفعال؛ ماه قبل بسته، ماه بعد باز');
    flat.concat([].concat.apply([], skyCtrlKb_(999999999, false).inline_keyboard)).forEach(function (b) { ok(bytes(b.callback_data) <= 64, 'طول ' + b.callback_data); });
    ok(SKY_GUIDE_DEFAULT.indexOf('https://lms.nasraa.ir/') !== -1 && SKY_GUIDE_DEFAULT.indexOf('افقی') !== -1, 'متن آموزش مدیریت کلاس');
  });

  check('۳۷) 🔄 تجدید نظر در گروه + دلیل‌های تازه رد', function () {
    function bytes(x) { return unescape(encodeURIComponent(x)).length; }
    eq(CFG.REJECT_REASONS.length + '|' + CFG.REJECT_REASONS[0] + '|' + CFG.REJECT_REASONS[6], '7|نبود بنر و نماد نسرا در کلاس|تصاویر گزارش گویای برگزاری کلاس سواد رسانه‌ای نمی‌باشد', 'هفت دلیل تازه رد');
    var dk = decidedKb_(999999999, 3).inline_keyboard;
    eq(dk.length + '|' + dk[0].map(function (b) { return b.text; }).join(',') + '|' + dk[1][0].text + '=' + dk[1][0].callback_data, '2|1,2,✅ 3,4,5|🔄 تجدید نظر=rv:999999999', 'بعد از تصمیم: امتیاز + تجدید نظر');
    eq(reconsiderKb_(5).inline_keyboard[0].map(function (b) { return b.callback_data; }).join(','), 'ry:5,rn:5', 'تأیید / انصراف');
    ok(reconsiderAskText_({ status: 'approved' }).indexOf('از کانال حذف') !== -1 && reconsiderAskText_({ status: 'rejected' }).indexOf('رد این گزارش لغو') !== -1, 'متن پرسش هر حالت');
    ok(reconsiderAskText_({ status: 'approved' }).length <= 200, 'متن پرسش زیر حد ۲۰۰ حرف هشدار تلگرام');
    ok(/\brv\b/.test(String(routeCallback_)) && /\bry\b/.test(String(routeCallback_)), 'مسیر دکمه‌ها در Telegram');
    ok(reportCardKb_({ report_id: 9, status: 'rejected' }).inline_keyboard.some(function (r) { return r[0].callback_data === 'A:rz:9'; }) &&
      !reportCardKb_({ report_id: 9, status: 'pending', review_info_id: '' }).inline_keyboard.some(function (r) { return r[0].callback_data === 'A:rz:9'; }), 'کارت پنل: تجدید نظر فقط برای تاییدشده/ردشده');
    dk.concat(reconsiderKb_(999999999).inline_keyboard).forEach(function (r) { r.forEach(function (b) { ok(bytes(b.callback_data) <= 64, 'طول ' + b.callback_data); }); });
    CFG.REJECT_REASONS.forEach(function (r, i) { ok(bytes('rs:999999999:' + i) <= 64, 'طول دلیل ' + i); });
  });

  check('۳۸) ✏️ ویرایش / 🗑 حذف گزارش در انتظار (همکار)', function () {
    function bytes(x) { return unescape(encodeURIComponent(x)).length; }
    var kb = pendingKb_(999999999).inline_keyboard[0];
    eq(kb.map(function (b) { return b.text + '=' + b.callback_data; }).join(','), '✏️ ویرایش گزارش=ue:999999999,🗑 حذف گزارش=ud:999999999', 'دو دکمه زیر گزارش ارسال‌شده');
    ['ue', 'ud', 'uy', 'un'].forEach(function (p) { ok(bytes(p + ':999999999') <= 64, 'طول ' + p); });
    ok(pendingEditable_({ status: 'pending', decided_by: '' }) && !pendingEditable_({ status: 'approved', decided_by: '1' }) &&
      !pendingEditable_({ status: 'rejected', decided_by: '1' }) && !pendingEditable_({ status: 'deleted', decided_by: '' }) && !pendingEditable_(null), 'فقط تا قبل از تصمیم ادمین');
    ok(pendingMsgText_(12, 'موضوع').indexOf('در انتظار بررسی') !== -1, 'متن پیام در انتظار');
    ok(/handlePendingCb_/.test(String(routeCallback_)), 'مسیر دکمه‌ها در Telegram');
    ok(String(submitReport_).indexOf('pendingKb_') !== -1 && String(submitReport_).indexOf('pendingEdit') !== -1, 'ارسال: دکمه‌ها + مسیر ویرایش');
    ok(String(finalizeReject_).indexOf('stripPendingBtns_') !== -1 && String(handleReviewCb_).indexOf('stripPendingBtns_') !== -1, 'تصمیم ادمین ← برداشتن دکمه‌های همکار');
    ok(staleReviewMsg_({ status: 'pending', review_info_id: 50 }, 40) && !staleReviewMsg_({ status: 'pending', review_info_id: 50 }, 50), 'پیام کهنه گروه بعد از ویرایش بی‌اثر');
    var p = installProblems_();
    ok(!p.length, 'checkInstall: ' + p.join(' | '));
  });

  check('۳۹) 🔐 دسترسی نقش‌ها + 🔒 بستن موقت ارسال گزارش', function () {
    function bytes(x) { return unescape(encodeURIComponent(x)).length; }
    var v = { position: 'مسئول فضای مجازی' }, bb = { position: 'مسئول نسرا برادر' }, ss = { position: 'مسئول نسرا خواهر' }, none = { position: '' };
    eq(PERM_KEYS.length + '|' + PERM_LABELS.length, '8|8', 'هشت امکان منو (دو تا فقط مدیر)');
    ok(!featureAllowed_(v, 'report') && featureAllowed_(v, 'myreports') && featureAllowed_(bb, 'report') && featureAllowed_(none, 'report'), 'تنظیم اولیه = قانون قبلی');
    ROLE_PERMS_OVERRIDE = { '4': ['report', 'sky'], '0': [] };
    var menu = [].concat.apply([], mainMenuKb_().keyboard).map(function (b) { return b.text; });
    ok(menu.length === 6, 'منوی بدون کاربر کامل است');
    ok(!canSubmitReports_(bb) && !featureAllowed_(bb, 'sky') && canSubmitReports_(v), 'تغییر دسترسی نقش‌ها اعمال می‌شود');
    ok(noReportRoleText_(bb).indexOf('مسئول نسرا برادر') !== -1, 'پیام نبودِ ارسال برای هر نقش');
    eq(reportRoles_().join(','), '0,1,2,3,6', 'نقش‌های دارای ارسال');
    ROLE_PERMS_OVERRIDE = PERM_DEFAULT_DENY;
    var L = { roles: [4], until: 0, msg: 'جمع‌بندی' };
    ok(submitLockedFor_(bb, L) && !submitLockedFor_(ss, L) && !submitLockedFor_(none, L), 'قفل فقط برای نقش‌های انتخاب‌شده');
    var all = { roles: [1, 2, 3, 4, 6], until: 14050925, msg: '' };
    ok(lockCoversAll_(all) && submitLockedFor_(none, all) && submitLockedFor_(ss, all), 'بستن برای همه ← همکار بدون نقش هم');
    ok(submitLockText_(all).indexOf('۱۴۰۵/۰۹/۲۵') !== -1 && submitLockText_(L).indexOf('جمع‌بندی') !== -1 && submitLockText_(L).indexOf('بعداً اعلام') !== -1, 'متن پیام قفل');
    ok(lockStatusLine_(null).indexOf('باز') !== -1 && lockStatusLine_(all).indexOf('همه نقش‌ها') !== -1 && lockStatusLine_(L).indexOf('مسئول نسرا برادر') !== -1, 'سطر وضعیت');
    ['A:qt:4', 'A:qf:4:5', 'A:qz:4', 'A:qd:14051230', 'A:qc:1405:12', 'A:qS:a', 'A:qU:t'].forEach(function (d) { ok(bytes(d) <= 64, 'طول ' + d); });
    ok(String(adminPanelKb_).indexOf("'A:q'") !== -1, 'دکمه پنل');
    ok(String(handleFormCb_).indexOf('submitLockedFor_') !== -1 && String(startReport_).indexOf('submitLockedFor_') !== -1, 'قفل در شروع و ارسال فرم');
  });

  check('۴۰) 🎖 نقش «مدیر»: نظارتی، بدون ارسال گزارش، عملکرد و اعضای همه نواحی', function () {
    function bytes(x) { return unescape(encodeURIComponent(x)).length; }
    var m = { position: 'مدیر', status: 'approved', city_id: 29 }, b = { position: 'مسئول نسرا برادر' }, none = { position: '' };
    ok(isManager_(m) && positionSide_('مدیر') === 'm' && !isManager_(b), 'تشخیص مدیر');
    ok(!canSubmitReports_(m) && featureAllowed_(m, 'districts') && featureAllowed_(m, 'members') && featureAllowed_(m, 'samples'), 'مدیر: بدون ارسال، با عملکرد/اعضای نواحی');
    ok(!featureAllowed_(m, 'myreports') && !featureAllowed_(m, 'teachers') && !featureAllowed_(m, 'target') && !featureAllowed_(m, 'sky'), 'تنظیم اولیه مدیر: فقط بخش‌های نظارتی');
    ok(!featureAllowed_(b, 'districts') && !featureAllowed_(none, 'members'), 'نقش‌های دیگر عملکرد/اعضای نواحی ندارند');
    ROLE_PERMS_OVERRIDE = { '5': [] };
    ok(!canSubmitReports_(m), 'مدیر هیچ‌وقت ارسال گزارش ندارد (حتی با تنظیم دستی)');
    ROLE_PERMS_OVERRIDE = PERM_DEFAULT_DENY;
    eq(permKeysFor_(5).indexOf('report') + '|' + permKeysFor_(4).indexOf('districts'), '-1|-1', 'پنل دسترسی: گزینه‌های بی‌معنا پنهان');
    eq(rolesKb_().inline_keyboard.length, 6, 'ثبت‌نام: مدیر نظارتی قابل انتخاب نیست');
    ok(positionButtons_('A:uQ:1:').some(function (r) { return r[0].text === 'مدیر'; }), 'ادمین می‌تواند نقش مدیر بدهد');
    var cities = [{ city_id: 1, name: 'کاشان' }];
    var users = [{ full_name: 'علی', city_id: 1, status: 'approved', position: 'مسئول نسرا برادر', phone: '09131112233' },
      { full_name: 'زهرا', city_id: 1, status: 'approved', position: 'فرمانده گردان خواهر', phone: '09134445566' },
      { full_name: 'رضا', city_id: 1, status: 'disabled', position: 'مسئول نسرا برادر', phone: '0913' }];
    var t = districtMembersText_(users, cities[0]);
    ok(t.indexOf('(2 نفر فعال)') !== -1 && t.indexOf('علی — 09131112233') !== -1 && t.indexOf('رضا') === -1 && t.indexOf('🎖 مسئول فضای مجازی (0)') !== -1, 'اعضای ناحیه به تفکیک نقش');
    ['md:32:1405:12:a', 'mm:32', 'md:c', 'mm:c'].forEach(function (d) { ok(bytes(d) <= 64, 'طول ' + d); });
    ok(/handleDistrictsCb_/.test(String(routeCallback_)) && /handleMembersCb_/.test(String(routeCallback_)), 'مسیر دکمه‌ها');
  });

  check('۴۱) فرم نسخه ۸: نوع مخاطب (۵ گزینه) ← قدم ۳ هر مخاطب، مخاطبین توانمندسازی (ارکان/اعضا)، کنش مدرسان؛ نسخه ۹ بدون مدت، مکان و بستر', function () {
    function bytes(x) { return unescape(encodeURIComponent(x)).length; }
    function flow(d) { return formFlow_(d).join(','); }
    eq(TARGETS.join('|'), 'عموم مردم|ستاد ناحیه|حوزه و پایگاه|تجمعات میادین|کنش مدرسان', 'پنج نوع مخاطب');
    eq(TARGET_TYPES['عموم مردم'].join(',') + '|' + TARGET_TYPES['تجمعات میادین'].join(','), 'حضوری,مجازی,تولیدات,خلاقانه|حضوری,خلاقانه', 'قدم ۳ عموم مردم و تجمعات میادین');
    eq(EMPOWER_AUDIENCES['ستاد ناحیه'].length + '|' + EMPOWER_AUDIENCES['حوزه و پایگاه'].length, '9|2', 'مخاطبین توانمندسازی');
    eq(EMPOWER_AUDIENCES['ستاد ناحیه'].map(empowerKindOf_).join(','), 'ارکان,اعضا,اعضا,اعضا,اعضا,اعضا,اعضا,اعضا,اعضا', 'ستاد ناحیه: مسئول فضای مجازی حوزه ← ارکان ، ۸ مخاطب دیگر ← اعضا');
    eq(EMPOWER_AUDIENCES['حوزه و پایگاه'].map(empowerKindOf_).join(','), 'ارکان,اعضا', 'حوزه و پایگاه: هسته‌های بعثت ← ارکان ، دسته سایبری ← اعضا');
    eq(empowerKindOf_('عموم مردم') + '|' + audienceText_({ audience: 'گروهان رصد' }) + '|' + audienceText_({ audience: 'اعضای هسته های فضای مجازی پایگاه های بعثت' }),
      '|ستاد ناحیه، اعضا: گروهان رصد|حوزه و پایگاه، ارکان: اعضای هسته های فضای مجازی پایگاه های بعثت', 'متن مخاطب کارت پنل');
    eq(TEACHER_ACTS['#تبلیغ'].join('،') + '|' + TEACHER_ACTS['#پژوهش'].join('،'), 'تجمع،نماز جمعه،همایش،گفتگو صداو سیما،بلاگری،سخنرانی مجازی مناسبتی|جزوه،پاورپوینت،طرح درس', 'نوع کنش');
    eq(CLASS_SUBS['خلاقانه'].map(subLabel_).join('،'), 'صداو سیما (انتشار کلیپ)،شبکه های اجتماعی (توزیع)،بنر،تلویزیون شهری،ایستگاه سواد رسانه،بروشور', 'بستر انتشار خلاقانه');
    eq(CLASS_SUBS['تولیدات'].map(subLabel_).join('،'), 'کلیپ،یادداشت،پادکست،آلبوم،اینفوگرافیک،موشن گرافیک،پوستر', 'نوع تولید');
    ok(typeof platformOptions_ === 'undefined' && typeof TXT.ASK_DURATION === 'undefined' && typeof TXT.ASK_PLACE === 'undefined' && typeof TXT.ASK_PLATFORM_ONLINE === 'undefined', 'نسخه ۹: قدم‌های مدت، مکان و بستر برداشته شد');
    eq(flow({}) + '|' + flow({ target: 'عموم مردم' }) + '|' + flow({ target: 'تجمعات میادین', class_type: 'مجازی' }), 'photos,target|photos,target,class|photos,target,class', 'قدم ۲ ← قدم ۳ ؛ مجازی برای تجمعات میادین نیست');
    eq(flow({ target: 'عموم مردم', class_type: 'حضوری' }), 'photos,target,class,date,hour,teacher,subject,participants,operation', 'قدم‌های حضوری');
    eq(flow({ target: 'عموم مردم', class_type: 'مجازی' }), 'photos,target,class,date,teacher,subject,participants,link', 'قدم‌های مجازی');
    eq(flow({ target: 'تجمعات میادین', class_type: 'خلاقانه' }), 'photos,target,class,date,subject,sub,views,link', 'قدم‌های خلاقانه');
    eq(flow({ target: 'عموم مردم', class_type: 'تولیدات' }), 'photos,target,class,teacher,subject,sub', 'قدم‌های تولیدات');
    eq(flow({ target: 'ستاد ناحیه', class_type: 'توانمندسازی', class_sub: 'حضوری' }), 'photos,target,aud,sub,date,hour,subject,teacher,participants', 'ستاد ناحیه: بدون قدم نوع کلاس');
    eq(formFlow_({ target: 'حوزه و پایگاه', class_type: 'توانمندسازی', class_sub: 'مجازی' }).length, 10, 'توانمندسازی مجازی ۱۰ قدم');
    eq(flow({ target: 'کنش مدرسان', class_type: 'کنش مدرسان' }), 'photos,target,date,teacher,subject,sub,act', 'قدم‌های کنش مدرسان');
    eq(stepNo_({ target: 'عموم مردم', class_type: 'خلاقانه' }, 'views') + '|' + stepNo_({}, 'target') + '|' + stepNo_({ target: 'عموم مردم' }, 'class'), 'قدم ۷ از ۸|قدم ۲|قدم ۳', 'شماره قدم');
    eq(stepNo_({ target: 'عموم مردم', class_type: 'حضوری' }, 'minute'), 'قدم ۵ از ۹', 'زیرقدم دقیقه = قدم ساعت');
    var P = [1];
    eq([firstMissing_({ photos: P }), firstMissing_({ photos: P, target: 'عموم مردم' }), firstMissing_({ photos: P, target: 'ستاد ناحیه', class_type: 'توانمندسازی' }),
      firstMissing_({ photos: P, target: 'ستاد ناحیه', class_type: 'توانمندسازی', audience: 'گروهان رصد' }),
      firstMissing_({ photos: P, target: 'حوزه و پایگاه', class_type: 'توانمندسازی', audience: 'گروهان رصد' }), firstMissing_({ photos: P, target: 'ستاد ناحیه' })].join(','),
      'target,class,aud,sub,aud,target', 'بخش ناقص: مخاطب ← نوع ← مخاطبین (همان برگزار کننده) ← حضوری/مجازی');
    eq(prevStep_({ target: 'ستاد ناحیه', class_type: 'توانمندسازی' }, 'aud') + '|' + prevStep_({ target: 'عموم مردم', class_type: 'حضوری' }, 'class'), 'target|target', 'بازگشت به نوع مخاطب');
    var k = { photos: P, target: 'کنش مدرسان', class_type: 'کنش مدرسان', class_sub: '#تبلیغ', event_year: 1405, event_month: 8, event_day: 1, instructor_name: 'ن', subject: 'س', place: 'جزوه' };
    eq(firstMissing_(k), 'act', 'نوع کنش باید از همان کنش مدرس باشد');
    k.place = 'همایش'; eq(firstMissing_(k), '', 'کنش مدرسان کامل');
    var v = { photos: P, target: 'عموم مردم', class_type: 'مجازی', event_year: 1405, event_month: 8, event_day: 1, instructor_name: 'ن', subject: 'س', participants: 5 };
    eq(firstMissing_(v), 'link', 'مجازی: بعد از تعداد ← لینک (بدون مدت و بستر)');
    eq([targetOf_({ class_type: 'توانمندسازی', audience: 'اعضای دسته سایبری پایگاه' }), targetOf_({ class_type: 'خلاقانه', audience: 'تجمعات میادین' }), targetOf_({ class_type: 'مجازی', audience: 'تجمعات میادین' }),
      targetOf_({ class_type: 'کنش مدرسان' }), targetOf_({ class_type: 'حضوری', audience: 'عموم' }), targetOf_({ class_type: '#تولیدات', audience: 'عموم مردم' })].join(','),
      'حوزه و پایگاه,تجمعات میادین,,کنش مدرسان,,عموم مردم', 'نوع مخاطب گزارش ذخیره‌شده از روی نوع و مخاطبین');
    eq(audienceOptions_({ class_type: 'حضوری' }).join(',') + '|' + audienceOptions_({ class_type: 'مجازی' }).join(',') + '|' + audienceOptions_({ class_type: 'کنش مدرسان' }).length +
      '|' + audienceOptions_({ class_type: 'توانمندسازی', target: 'حوزه و پایگاه' }).length, 'عموم مردم,تجمعات میادین|عموم مردم|0|2', 'گزینه‌های مخاطبین');
    eq([audienceOf_({ target: 'تجمعات میادین', class_type: 'حضوری', audience: 'x' }), audienceOf_({ target: 'ستاد ناحیه', class_type: 'توانمندسازی', audience: 'اعضای دسته سایبری پایگاه' }),
      audienceOf_({ target: 'کنش مدرسان', class_type: 'کنش مدرسان', audience: 'عموم مردم' })].join(','), 'تجمعات میادین,,', 'ستون audience');
    var rp = retypePatch_({ class_type: 'حضوری', audience: 'تجمعات میادین' }, 'خلاقانه', '#بنر');
    ok(rp.audience === 'تجمعات میادین' && rp.form_v === FORM_VERSION && rp.place === '' && rp.duration_min === '', 'تغییر نوع: مخاطب سازگار حفظ می‌شود؛ مکان و مدت قدیمی پاک');
    ok(retypePatch_({ class_type: 'حضوری', audience: 'عموم مردم', place: 'مسجد' }, 'توانمندسازی', 'حضوری').audience === '' && retypePatch_({ class_type: 'حضوری', place: 'مسجد' }, 'کنش مدرسان', '#تبلیغ').place === '', 'تغییر نوع: مخاطب/نوع کنشِ ناسازگار خالی');
    ['ag:4', 'cu:3', 'au:10', 'sb:6', 'ak:5'].forEach(function (d) { ok(bytes(d) <= 64, 'طول ' + d); });
    ok(String(handleFormCb_).indexOf("'au'") !== -1 && String(handleFormCb_).indexOf("'ak'") !== -1, 'دکمه‌های مخاطبین و نوع کنش در فرم');
    eq(stepLabel_('کنش مدرسان', 'sub') + '|' + stepLabel_('خلاقانه', 'sub') + '|' + stepLabel_('توانمندسازی', 'aud'), '🎓 کنش مدرس|📢 بستر انتشار|🎯 مخاطبین', 'برچسب بخش‌ها');
    eq(CFG.SCORE_TYPES.length + '|' + XL_SHEETS.map(function (s) { return s.type; }).join(','), '5|' + CFG.CLASS_TYPES.join(','), 'کنش مدرسان برگه اکسل دارد ولی جزو نمره ماهانه نیست');
    var sc = monthScores_(CFG.CLASS_TYPES.map(function (t, i) { return { report_id: i, status: 'approved', class_type: t, city_id: 1, score: 5, event_year: 1405, event_month: 8, event_day: 1, event_jalali: '1405/08/01' }; }), 1405, 8);
    eq(sc[1].cover + '|' + sc[1].score, '5|5', 'نمره ماهانه: ۵ بخش');
  });

  check('۴۲) 🗂 تاپیک‌های گروه ادمین‌ها: هر بخش در تاپیک خودش، پاسخ‌ها در همان تاپیک، تاپیک پاک‌شده ← تاپیک اصلی', function () {
    var G = -100777, saved = { g: getSetting_('review_group_id'), r: getSetting_('topic_review'), j: getSetting_('topic_join'), k: getSetting_('topic_sky') }, ctx = TG_CTX;
    try {
      setSetting_('review_group_id', G, ''); setSetting_('topic_review', '', ''); setSetting_('topic_join', '12', ''); setSetting_('topic_sky', '34', '');
      eq(groupThread_('review') + '|' + groupThread_('join') + '|' + groupThread_('sky'), '0|12|34', 'تاپیک هر بخش (خالی = اصلی)');
      ok(topicsStatusText_().indexOf('📝 بررسی گزارش‌ها و یادآوری‌ها ← تاپیک اصلی') !== -1 && topicsStatusText_().indexOf('👤 درخواست‌های عضویت ← تاپیک #12') !== -1, 'متن وضعیت:\n' + topicsStatusText_());
      setTgContext_({ chat: { id: G }, is_topic_message: true, message_thread_id: 34 });
      eq(withThread_('sendMessage', { chat_id: G, text: 'x' }).message_thread_id, 34, 'پاسخ در همان تاپیکِ آپدیت');
      ok(!('message_thread_id' in withThread_('sendMessage', { chat_id: G, text: 'x', message_thread_id: 0 })), 'صریحاً تاپیک اصلی ← بدون شماره تاپیک');
      eq(withThread_('sendMessage', { chat_id: G, text: 'x', message_thread_id: 12 }).message_thread_id, 12, 'تاپیک صریح بخش مقدم است');
      ok(!('message_thread_id' in withThread_('sendMessage', { chat_id: 555, text: 'x' })) && !('message_thread_id' in withThread_('editMessageText', { chat_id: G, message_id: 1, text: 'x' })), 'پیام خصوصی و ویرایش پیام بدون تاپیک');
      setTgContext_({ chat: { id: G }, message_thread_id: 34 }); // پیام تاپیک اصلی (is_topic_message ندارد)
      ok(!('message_thread_id' in withThread_('sendMessage', { chat_id: G, text: 'x' })), 'تاپیک اصلی ← بدون شماره');
      setTgContext_(null);
      var kb = topicKb_().inline_keyboard.map(function (r) { return r[0].callback_data; });
      eq(kb.join(','), 'gt:review,gt:join,gt:sky', 'دکمه‌های /topic');
      kb.forEach(function (d) { ok(unescape(encodeURIComponent(d)).length <= 64, 'طول ' + d); });
      ok(/handleTopicCb_/.test(String(routeCallback_)) && /handleTopicCommand_/.test(String(routeGroupMessage_)) && /migrateReviewGroup_/.test(String(routeGroupMessage_)), 'مسیر /topic، دکمه‌ها و ارتقای گروه');
      ok(String(sendReportToReview_).indexOf("groupThread_('review')") !== -1 && String(submitRegistration_).indexOf("groupThread_('join')") !== -1 && String(submitSkyRequest_).indexOf("groupThread_('sky')") !== -1 && String(pendingAlert_).indexOf("groupThread_('review')") !== -1, 'هر بخش به تاپیک خودش');
      ok(/thread\|topic/.test(String(tgCall_)) && /THREAD_METHODS\[method\] && payload/.test(String(tgCall_)), 'تاپیک پاک‌شده ← اصلی ؛ گروه ارتقایافته ← آیدی تازه (فقط ارسال تازه)');
      forgetTopic_(G, 34); forgetTopic_(-1, 12);
      eq(groupThread_('sky') + '|' + groupThread_('join'), '0|12', 'تاپیک پاک‌شده فراموش شد؛ بقیه دست نخورد');
      migrateReviewGroup_(-5, -1009); eq(getSettingNum_('review_group_id'), G, 'گروه دیگر ← بدون تغییر');
      migrateReviewGroup_(G, -1009); eq(getSettingNum_('review_group_id'), -1009, 'ارتقای گروه بررسی ← آیدی تازه');
    } finally {
      TG_CTX = ctx;
      setSetting_('review_group_id', saved.g || '', ''); setSetting_('topic_review', saved.r || '', ''); setSetting_('topic_join', saved.j || '', ''); setSetting_('topic_sky', saved.k || '', '');
    }
  });

  check('۴۳) 🏆 مدرسان برتر: امتیاز از ۱۰۰ (حجم ۳۰، کیفیت ۱۰، اثرگذاری ۴۰، استمرار ۱۵، تنوع ۵)، شرط رتبه، ترتیب، متن و اکسل', function () {
    var cur = currentPeriod_(), p1 = prevJalaliMonth_(cur.jy, cur.jm), p2 = prevJalaliMonth_(p1.jy, p1.jm), S3 = activeSpan_(3);
    function rr(cid, iid, name, type, sub, p, score, ppl, st) {
      return { status: st || 'approved', city_id: cid, instructor_id: iid, instructor_name: name, class_type: type, class_sub: sub, event_year: p.jy, event_month: p.jm, event_day: 10, score: score, participants: ppl };
    }
    eq([rr(7, 1, '', 'حضوری', '', cur), rr(7, 1, '', 'مجازی', '', cur), rr(7, 1, '', 'توانمندسازی', 'مجازی', cur), rr(7, 1, '', 'توانمندسازی', 'حضوری', cur), rr(7, 1, '', 'کنش مدرسان', '#پژوهش', cur),
      rr(7, 1, '', 'کنش مدرسان', '#تبلیغ', cur), rr(7, 1, '', 'تولیدات', '#موشن_گرافیک', cur), rr(7, 1, '', 'تولیدات', '#پوستر', cur), rr(7, 1, '', 'خلاقانه', '#بنر', cur)].map(topWeight_).join(','),
      '3,2,2,3,3,2,3,2,0', 'ضریب هر نوع');
    var ins = [['الف', 7], ['ب', 7], ['ج', 7], ['د', 7], ['ه', 8]].map(function (x, i) { return { instructor_id: i + 1, city_id: x[1], name: x[0], name_norm: normCmp_(x[0]), is_active: '1' }; });
    var reps = [
      rr(7, 1, 'الف', 'حضوری', '', cur, 5, 40), rr(7, 1, 'الف', 'حضوری', '', p1, 4, 60), rr(7, 1, 'الف', 'تولیدات', '#کلیپ', p2, 5, ''), rr(7, 1, 'الف', 'حضوری', '', cur, 2, 10, 'rejected'),
      rr(7, 2, 'ب', 'مجازی', '', cur, 3, 400), rr(7, 2, 'ب', 'مجازی', '', cur, 3, 100), rr(7, 2, 'ب', 'کنش مدرسان', '#تبلیغ', p1, 4, ''),
      rr(7, 3, 'ج', 'حضوری', '', cur, 5, 20), rr(7, 3, 'ج', 'حضوری', '', cur, 5, 20), rr(7, 3, 'ج', 'توانمندسازی', 'حضوری', cur, '', 30),
      rr(7, 4, 'د', 'حضوری', '', cur, 5, 10), rr(7, 4, 'د', 'حضوری', '', cur, '', 10), rr(7, 4, 'د', 'مجازی', '', cur, '', 10),
      rr(8, 5, 'ه', 'حضوری', '', cur, 5, 99), rr(7, 9, 'غریبه', 'حضوری', '', cur, 1, 5, 'rejected')];
    var cities = [{ city_id: 7, name: 'نجف آباد' }, { city_id: 8, name: 'کاشان' }];
    eq(TOP_PARTS.map(function (x) { return x[2]; }).join(','), '30,10,40,15,5', 'ضرایب جدید و جمع ۱۰۰');
    var R = topTeachers_(reps, ins, cities, S3);
    eq(R.ranked.map(function (e) { return e.rank + '.' + e.name + ':' + e.score; }).join('|'), '1.ب:80|2.الف:74.2|3.ج:61.6', 'رتبه‌بندی و امتیاز');
    var a = R.ranked[1];
    eq([round1_(a.parts.vol), round1_(a.parts.qual), round1_(a.parts.reach), round1_(a.parts.cons), round1_(a.parts.div), a.w, a.sN, a.avg, a.ppl, a.months, a.kinds].join(','),
      '30,8,17.9,15,3.3,9,4,4,100,3,2', 'ریز امتیاز الف (ردشده امتیازدار در کیفیت، نه در فعالیت)');
    eq((R.waiting[7] || []).map(function (e) { return e.name; }).join(',') + '|' + Object.keys(R.byCity).join(','), 'د|7', 'د فعال با ۱ امتیاز ← بدون رتبه ؛ ه غیرفعال ؛ غریبه (فقط ردشده) نیامد');
    var tie = topTeachers_([rr(7, 1, 'الف', 'حضوری', '', cur, 4, 10), rr(7, 1, 'الف', 'حضوری', '', cur, 4, 10), rr(7, 2, 'ب', 'حضوری', '', cur, 5, 10), rr(7, 2, 'ب', 'حضوری', '', cur, 3, 10)], ins, cities, activeSpan_(1));
    eq(tie.ranked.map(function (e) { return e.name + ':' + e.score; }).join('|'), 'الف:94.7|ب:94.7', 'امتیاز مساوی ← ترتیب پایدار (کیفیت مساوی، فعالیت مساوی، الفبا)');
    var pt = topProvinceText_(R, S3);
    ok(pt.indexOf('🏅 3 نفر اول از 3 مدرس رتبه‌دار:\n🥇 ب — نجف آباد — 80 از 100\n      3 فعالیت · ⭐️ 3.3 · 👥 500 نفر · 📆 2 از 3 ماه\n🥈 الف') !== -1 && pt.indexOf('⚪️ 1 مدرس فعال') !== -1, 'متن استان:\n' + pt);
    var ct = topCityText_(R, 7, 'نجف آباد', S3);
    ok(ct.indexOf('🥉 ج — 61.6 از 100') !== -1 && ct.indexOf('· رتبه استان: 3') !== -1 && ct.indexOf('• د — 3 فعالیت، 1 امتیازدار') !== -1, 'متن ناحیه:\n' + ct);
    ok(topCityText_(R, 8, 'کاشان', S3).indexOf('هنوز هیچ مدرسی') !== -1, 'ناحیه بدون رتبه');
    var emptyReach = topTeachers_([rr(7, 1, 'الف', 'حضوری', '', cur, 5, 0), rr(7, 1, 'الف', 'حضوری', '', cur, 5, 0)], ins, cities, activeSpan_(1));
    eq(emptyReach.ranked[0].parts.reach, 0, 'اثرگذاری بدون شرکت‌کننده صفر است');
    var sh = topSheets_(R, cities, S3, 0);
    eq(sh[0].cols.slice(5, 10).map(function (x) { return x[0]; }).join('|'), 'حجم فعالیت (30)|کیفیت (10)|اثرگذاری (40)|استمرار (15)|تنوع (5)', 'ستون‌های اکسل و ضرایب');
    ok(sh.length === 2 && sh[0].rows.length === 3 && sh[0].cols.length === TOP_COLS.length && sh[0].rows[0].slice(0, 5).join(',') === '1,1,نجف آباد,ب,80' && sh[0].rows[0][15] === '2 از 3', 'برگه رتبه‌بندی استان');
    eq(sh[1].rows.map(function (r) { return r.join(','); }).join('|'), '1,نجف آباد,3,1,ب,80,1|2,کاشان,0,0,,,', 'برگه خلاصه نواحی');
    eq(topSheets_(R, cities, S3, 7).length, 1, 'اکسل یک ناحیه = یک برگه');
    var kb = [].concat.apply([], topSpanKb_().inline_keyboard).map(function (b) { return b.callback_data; });
    eq(kb.slice(0, 3).join('|'), 'A:tp:1|A:tp:3|A:tf:0', 'دو بازه و انتخاب ماه');
    var token = 'm' + cur.jy + pad2_(cur.jm), selected = topSpan_(token);
    ok(selected && selected.months === 1 && selected.from === periodRange_(cur.jy, cur.jm).from && !topSpan_('m140513') && !topSpan_('6'), 'انتخاب ماه و اعتبارسنجی');
    ['A:tb', 'A:tf:0', 'A:tp:3', 'A:tn:3', 'A:tq:m140501:32', 'A:tz:m140501:32', 'A:tn:m140501:0'].forEach(function (d) { ok(unescape(encodeURIComponent(d)).length <= 64 && d.indexOf('A:') === 0, 'دکمه ' + d); });
  });

  check('۴۴) مدیر رسانه محله استان: فرم و خروجی توانمندسازی', function () {
    var d = { class_type: 'توانمندسازی', audience: 'مدیران رسانه‌محله در نواحی', subject: 'آموزش', instructor_name: 'علی رضایی',
      photos: [{ file_id: 'p', kind: 'photo' }], participants: 20, class_sub: 'مجازی', event_year: 1405, event_month: 8, event_day: 1 };
    eq(formFlow_(d).join(','), 'photos,subject,teacher,participants,sub,date', 'شش قدم نقش استانی');
    eq(firstMissing_(d), '', 'فرم کامل بدون لینک یا ساعت');
    eq(audienceOf_(d), 'مدیران رسانه‌محله در نواحی', 'مخاطبین ثابت');
    eq(empowerOrgOf_(d.audience) + '/' + empowerKindOf_(d.audience), 'ستاد استان/ارکان', 'برگزار کننده و نوع مخاطب');
    var cap = captionFromData_(d, '#ستاد_استان', '1405/08/01');
    ok(cap.indexOf('🏛 برگزار کننده: #ستاد_استان') !== -1 && cap.indexOf('👥 نوع مخاطب: #ارکان') !== -1 && cap.indexOf('🎯 مخاطبین: مدیران رسانه‌محله در نواحی') !== -1 && cap.indexOf('⏰ ساعت') === -1 && cap.indexOf('🔗 لینک برگزاری') === -1, 'کپشن استانی');
    var rep = { status: 'approved', class_type: d.class_type, class_sub: d.class_sub, city_id: PROVINCE_CITY_ID, audience: d.audience, subject: d.subject, instructor_name: d.instructor_name,
      participants: d.participants, form_v: '3', event_jalali: '1405/08/01', channel_message_ids: '[123]' };
    var row = excelSheets_([rep], [], -100600, 'channel')[2].rows[0];
    eq(row.slice(2).join('|'), 'ستاد استان|ستاد استان|ارکان|مدیران رسانه‌محله در نواحی|آموزش|علی رضایی|20|https://t.me/channel/123|مجازی', 'ردیف اکسل استانی با لینک پست');
    ok(isProvinceMedia_({ position: POSITIONS[PROVINCE_MEDIA_POS] }) && canSubmitReports_({ position: POSITIONS[PROVINCE_MEDIA_POS] }) && getCityById_(PROVINCE_CITY_ID).name === 'ستاد استان', 'نقش مجاز به ارسال و ناحیه مستقل');
  });

  ROLE_PERMS_OVERRIDE = null;
  if (failed.length) {
    Logger.log('نتیجه: ' + passed + '/' + total + ' passed — شکست‌ها:\n' + failed.join('\n'));
  } else Logger.log(passed + ' passed');
}
