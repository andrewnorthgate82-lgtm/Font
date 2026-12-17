// Tests.gs — تست‌های پذیرش فاز ۱ تا ۴. در ویرایشگر Apps Script تابع runTests را Run کنید؛
// در Execution log باید خروجی «27 passed» را ببینید (در صورت شکست، علت هر مورد نوشته می‌شود).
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

  check('۱۷) فایل اکسل: پنج برگه مثل فایل نمونه، هر گزارش در برگه نوع خودش، فقط دوره ۲۱ تا ۲۰', function () {
    var cities = [{ city_id: 23, name: 'کاشان' }, { city_id: 29, name: 'نجف آباد' }];
    var base = { status: 'approved', instructor_name: 'ن', duration_min: 90, participants: 35, place: 'مسجد', channel_message_ids: '[]' };
    function R(o) { var r = {}; Object.keys(base).forEach(function (k) { r[k] = base[k]; }); Object.keys(o).forEach(function (k) { r[k] = o[k]; }); return r; }
    var reps = [
      R({ report_id: 7, city_id: 29, class_type: 'حضوری', subject: 'موضوع <مهم> & "ویژه"', event_jalali: '1405/08/03', event_year: 1405, event_month: 8, event_day: 3,
        duration_min: '60', participants: '20', place: 'خط اول\nخط دوم', channel_message_ids: '[51,52]' }),
      R({ report_id: 5, city_id: 23, class_type: 'حضوری', subject: '=1+1', event_jalali: '1405/07/21', event_year: 1405, event_month: 7, event_day: 21, channel_message_ids: '[40]' }),
      R({ report_id: 9, city_id: 23, class_type: 'تولیدات', subject: 'کلیپ', instructor_name: 'تولیدکننده', event_jalali: '1405/08/10', event_year: 1405, event_month: 8, event_day: 10, channel_message_ids: '[60]' }),
      R({ report_id: 10, city_id: 23, class_type: 'مجازی', subject: 'لایو', place: 'ایتا', event_jalali: '1405/08/20', event_year: 1405, event_month: 8, event_day: 20 }),
      R({ report_id: 6, status: 'deleted', city_id: 23, class_type: 'حضوری', event_jalali: '1405/08/05', event_year: 1405, event_month: 8, event_day: 5 }),
      R({ report_id: 8, city_id: 23, class_type: 'حضوری', event_jalali: '1405/07/20', event_year: 1405, event_month: 7, event_day: 20 }),
      R({ report_id: 11, city_id: 23, class_type: 'حضوری', event_jalali: '1405/08/21', event_year: 1405, event_month: 8, event_day: 21 })
    ];
    var pick = excelPick_(reps, {}, 1405, 8, 0, 'a');
    eq(pick.map(function (r) { return r.report_id; }).sort().join(','), '10,5,7,9', 'فقط تاییدشده‌های ۲۱ مهر تا ۲۰ آبان');
    var sheets = excelSheets_(pick, cities, -1001234567890, '');
    eq(sheets.map(function (s) { return s.name; }).join('|'), 'سوادرسانه حضوری|سوادرسانه مجازی (لایو)|توانمندسازی گردان|سواد رسانه خلاقانه|تولیدات', 'نام و ترتیب برگه‌ها');
    eq(sheets.map(function (s) { return s.rows.length; }).join(','), '2,1,0,0,1', 'هر گزارش در برگه نوع خودش');
    eq(sheets[0].cols.map(function (c) { return c[0]; }).join('|'), 'ردیف|تاریخ|نام ناحیه|موضوع|نام سخنران / مدرس|مدت (دقیقه)|تعداد نفرات|مکان برگزاری|لینک مستندات', 'ستون‌های برگه حضوری');
    eq(sheets[0].rows[0].join('|'), '1|1405/07/21|کاشان|=1+1|ن|90|35|مسجد|https://t.me/c/1234567890/40', 'ردیف اول به ترتیب تاریخ');
    eq(typeof sheets[0].rows[1][5] + typeof sheets[0].rows[1][6], 'numbernumber', 'مدت و تعداد «عدد» هستند (قابل جمع در اکسل)');
    eq(sheets[0].rows[1][7], 'خط اول - خط دوم', 'مکان چندخطی در یک سلول');
    eq(sheets[1].rows[0].join('|'), '1|1405/08/20|کاشان|لایو|ن|90|35|ایتا|', 'مجازی: بستر = متن مکان، بدون پست = بدون لینک');
    eq(sheets[4].rows[0].join('|'), '1|1405/08/10|کاشان|کلیپ|تولیدکننده|||https://t.me/c/1234567890/60', 'تولیدات: ستون‌های پرسیده‌نشده خالی');
    eq(channelPostLink_(-1001234567890, '@nasra_isf', 51), 'https://t.me/nasra_isf/51', 'لینک کانال عمومی');
    var parts = xlsxBook_(sheets), byName = {};
    parts.forEach(function (p) { byName[p.name] = p.content; });
    ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml',
      'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet5.xml', 'xl/worksheets/_rels/sheet5.xml.rels'].forEach(function (n) { ok(byName[n], 'بخش ' + n); });
    eq((byName['xl/workbook.xml'].match(/<sheet /g) || []).length, 5, 'پنج برگه در فایل');
    var sh = byName['xl/worksheets/sheet1.xml'];
    ok(sh.indexOf('rightToLeft="1"') !== -1, 'برگه راست‌به‌چپ');
    ok(sh.indexOf('موضوع &lt;مهم&gt; &amp; &quot;ویژه&quot;') !== -1, 'نویسه‌های ویژه XML فرار داده می‌شوند');
    ok(parts.every(function (p) { return p.content.indexOf('<f>') === -1; }), 'هیچ فرمولی در فایل نیست (=1+1 متن می‌ماند)');
    ok(sh.indexOf('<c r="F2" s="2"><v>90</v></c>') !== -1, 'عدد در سلول عددی');
    eq((sh.match(/<hyperlink /g) || []).length, 2, 'دو لینک قابل کلیک در برگه حضوری');
    ok(byName['xl/worksheets/_rels/sheet5.xml.rels'].indexOf('TargetMode="External"') !== -1, 'لینک بیرونی در برگه تولیدات');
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
    ['A:b', 'A:ba', 'A:bm', 'A:bc:3', 'A:bC:32', 'A:bs', 'A:k', 'A:kb', 'A:kr', 'A:kt'].forEach(function (d) {
      ok(unescape(encodeURIComponent(d)).length <= 64, 'طول ' + d);
    });
    var ids = [], i, text = '';
    for (i = 0; i < 200; i++) ids.push(7000000000 + i);
    for (i = 0; i < AUTO.BC_MAX_CHARS; i++) text += 'س';
    var job = JSON.stringify({ by: 7000000000, text: text, ids: ids, pos: 199, ok: 199, fail: 0, label: 'همکاران فریدون شهر', at: '2026-10-26 10:00:00' });
    ok(unescape(encodeURIComponent(job)).length < 9 * 1024, 'صف پیام همگانی (۲۰۰ نفر، طولانی‌ترین متن) در سقف ۹KB هر Script Property جا می‌شود');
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
    eq(POSITIONS.length, 6, 'شش نقش (با مدیر)');
    eq(positionOf_(' مسئول  نسرا   خواهر '), 'مسئول نسرا خواهر', 'تحمل فاصله اضافه');
    eq(positionOf_('مسئول‌فضاي مجازي'), 'مسئول فضای مجازی', 'تحمل نیم‌فاصله و ی عربی');
    eq(positionOf_('معاون'), '', 'نقش ناشناخته');
    eq(POSITIONS.map(positionSide_).join(','), 'v,s,s,b,b,m', 'سمت هر نقش');
    eq(rolesKb_().inline_keyboard.map(function (r) { return r[0].text; }).join('،'), 'مسئول فضای مجازی،فرمانده گردان برادر،مسئول نسرا برادر،فرمانده گردان خواهر،مسئول نسرا خواهر', 'ترتیب نمایش نقش‌ها (ثبت‌نام)');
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
    eq(CFG.CLASS_TYPES.join(','), 'حضوری,مجازی,توانمندسازی,خلاقانه,تولیدات', 'پنج نوع نمونه');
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

  check('۲۷) کپشن جداگانه هر نوع + قدم‌های فرم هر نوع + ویرایش پنل + اکسل + آمار بازدید', function () {
    var base = { publish_jalali: '1405/08/06', city_hashtag: '#نجف_آباد', event_year: 1405, event_month: 8, event_day: 3, subject: 'جنگ شناختی',
      instructor_name: 'حامد کمال', event_time: '18:30', duration_min: 60, participants: 40, audience: 'گردان', place: 'اسکای روم', link: 'https://skyroom.online/ch/x' };
    function cap(extra) { var f = {}; Object.keys(base).forEach(function (k) { f[k] = base[k]; }); Object.keys(extra).forEach(function (k) { f[k] = extra[k]; }); return buildCaption_(f); }
    var head = '📅 تاریخ درج در کانال: 1405/08/06\n✅ نام استان: #اصفهان\n✅ معاونت: #نسرا\n🗓 ماه: #آبان1405\n📍 ناحیه برگزار کننده: #نجف_آباد\n';
    eq(cap({ class_type: 'حضوری', operation_name: '', place: 'مسجد جامع' }), head + '⭕️ نوع کلاس/ برنامه: #حضوری\n💢 نام عملیات: ندارد\n📄 موضوع: جنگ شناختی\n' +
      '👨‍🏫 مدرس یا سخنران: حامد کمال\n📆 تاریخ برگزاری: 1405/08/03\n⏰ ساعت برگزاری: 18:30\n⏳ مدت زمان برگزاری: 60 دقیقه\n' +
      '🚻 تعداد نفرات شرکت کننده: 40 نفر\n👥 نوع مخاطبین: #گردان\n🏫 بستر / مکان برگزاری: مسجد جامع', 'کپشن حضوری');
    eq(cap({ class_type: 'مجازی' }), head + '⭕️ نوع کلاس: #مجازی\n📄 موضوع: جنگ شناختی\n👨‍🏫 مدرس یا سخنران: حامد کمال\n📆 تاریخ برگزاری: 1405/08/03\n' +
      '⏳ مدت زمان برگزاری: 60 دقیقه\n🚻 تعداد نفرات شرکت کننده: 40 نفر\n👥 نوع مخاطبین: #گردان\n💻 بستر برگزاری: اسکای روم\n🔗 لینک برگزاری: https://skyroom.online/ch/x', 'کپشن مجازی (بدون ساعت)');
    eq(cap({ class_type: 'توانمندسازی', class_sub: 'مجازی', link: '' }), head + '⭕️ نوع کلاس: #توانمندسازی (مجازی)\n📄 موضوع: جنگ شناختی\n👨‍🏫 مدرس یا سخنران: حامد کمال\n' +
      '📆 تاریخ برگزاری: 1405/08/03\n⏰ ساعت برگزاری: 18:30\n⏳ مدت زمان برگزاری: 60 دقیقه\n🚻 تعداد نفرات شرکت کننده: 40 نفر\n👥 نوع مخاطبین: #گردان\n' +
      '💻 بستر برگزاری: اسکای روم\n🔗 لینک برگزاری: ندارد', 'کپشن توانمندسازی مجازی (با ساعت، لینک ندارد)');
    var ce = cap({ class_type: 'توانمندسازی', class_sub: 'حضوری', operation_name: 'بصیرت', place: 'پایگاه\nسالن ۲' });
    ok(ce.indexOf('⭕️ نوع کلاس/ برنامه: #توانمندسازی (حضوری)\n📄 موضوع: جنگ شناختی') !== -1 && ce.indexOf('نام عملیات') === -1 && ce.indexOf('⏰ ساعت برگزاری: 18:30') !== -1, 'توانمندسازی حضوری = قالب حضوری بدون نام عملیات');
    eq([audienceFor_('توانمندسازی'), audienceFor_('#حضوری'), audienceFor_('مجازی'), audienceFor_('خلاقانه'), audienceFor_('تولیدات')].join(','), 'گردان,عموم,عموم,,', 'نوع مخاطبین از روی نوع کلاس');
    var fd = { class_type: 'حضوری', audience: 'گردان', operation_name: '', subject: 'x', instructor_name: 'y', event_year: 1405, event_month: 8, event_day: 3, event_time: '10:00', duration_min: 60, participants: 9, place: 'z' };
    ok(captionFromData_(fd, '#نجف_آباد', '1405/08/06').indexOf('👥 نوع مخاطبین: #عموم') !== -1, 'فرم همکار: حضوری ← همیشه #عموم (مقدار کهنه نادیده)');
    fd.class_type = 'توانمندسازی'; fd.class_sub = 'حضوری';
    ok(captionFromData_(fd, '#نجف_آباد', '1405/08/06').indexOf('👥 نوع مخاطبین: #گردان') !== -1, 'فرم همکار: توانمندسازی ← #گردان');
    ok(cap({ class_type: 'حضوری', audience: '' }).indexOf('👥 نوع مخاطبین: #عموم') !== -1, 'مخاطب خالی ← از روی نوع');
    ok(/🏫 بستر \/ مکان برگزاری:\nپایگاه\nسالن ۲$/.test(cap({ class_type: 'حضوری', place: 'پایگاه\nسالن ۲' })), 'مکان چندخطی از خط بعد');
    eq(cap({ class_type: 'خلاقانه', class_sub: '#چاپ_بنر', participants: 3000, place: 'میدان امام', link: '' }), head + '⭕️ نوع فعالیت: #خلاقانه #چاپ_بنر\n📄 موضوع: جنگ شناختی\n' +
      '📆 تاریخ انتشار: 1405/08/03\n👁 تعداد بازدید: 3000\n📢 بستر انتشار: میدان امام\n🔗 لینک پست: ندارد', 'کپشن خلاقانه');
    eq(cap({ class_type: 'تولیدات', class_sub: '#موشن_گرافیک' }), head + '⭕️ نوع فعالیت: #تولیدات\n👨‍🏫 تولید کننده: حامد کمال\n📄 موضوع محتوا: جنگ شناختی\n🎞 نوع محتوا: #موشن_گرافیک', 'کپشن تولیدات');
    // همه هشتگ‌های زیرشاخه معتبرند (بدون فاصله)
    Object.keys(CLASS_SUBS).forEach(function (t) { CLASS_SUBS[t].forEach(function (x) { if (x.charAt(0) === '#') ok(validHashtag_(x), 'هشتگ ' + x); }); });
    // قدم‌ها
    eq(formFlow_({}).join(',') + '|' + formFlow_({ target: 'عموم' }).join(','), 'photos,target|photos,target,class', 'قدم ۲ = نوع مخاطب ؛ عموم ← نوع کلاس');
    eq(formFlow_({ class_type: 'حضوری' }).join(','), 'photos,target,class,operation,subject,teacher,date,hour,duration,participants,place', 'قدم‌های حضوری (۱۱ قدم، بدون پرسش مخاطب)');
    eq(formFlow_({ class_type: 'مجازی' }).join(','), 'photos,target,class,subject,teacher,date,duration,participants,platform,link', 'قدم‌های مجازی');
    eq(formFlow_({ class_type: 'خلاقانه' }).join(','), 'photos,target,class,sub,subject,date,views,platform,link', 'قدم‌های خلاقانه');
    eq(formFlow_({ class_type: 'تولیدات' }).join(','), 'photos,target,class,sub,teacher,subject', 'قدم‌های تولیدات');
    eq(formFlow_({ target: 'گردان', class_type: 'توانمندسازی', class_sub: 'حضوری' }).join(','), 'photos,target,sub,subject,teacher,date,hour,duration,participants,place', 'گردان حضوری: بدون نوع کلاس و نام عملیات (۱۰ قدم)');
    eq(formFlow_({ target: 'گردان', class_type: 'توانمندسازی', class_sub: 'مجازی' }).length, 11, 'گردان مجازی ۱۱ قدم');
    eq(stepNo_({ class_type: 'خلاقانه' }, 'views'), 'قدم ۷ از ۹', 'شماره قدم');
    eq(stepNo_({}, 'target') + '|' + stepNo_({ target: 'عموم' }, 'class'), 'قدم ۲|قدم ۳', 'قبل از انتخاب نوع، تعداد کل نامعلوم');
    eq(stepNo_({ class_type: 'حضوری' }, 'minute'), 'قدم ۸ از ۱۱', 'زیرقدم دقیقه = قدم ساعت');
    eq([firstMissing_({ photos: [1] }), firstMissing_({ photos: [1], target: 'عموم' }), firstMissing_({ photos: [1], target: 'گردان', class_type: 'توانمندسازی' })].join(','), 'target,class,sub', 'بخش ناقص: مخاطب ← نوع ← حضوری/مجازی');
    eq(prevStep_({ target: 'گردان', class_type: 'توانمندسازی' }, 'sub') + '|' + prevStep_({ class_type: 'حضوری' }, 'class'), 'target|target', 'بازگشت به نوع مخاطب');
    var d = { photos: [1], class_type: 'خلاقانه', class_sub: '#نمایشگاه', subject: 'x', event_year: 1405, event_month: 8, event_day: 1, participants: 5, place: 'y' };
    eq(firstMissing_(d), 'link', 'اولین بخش ناقص');
    d.link = ''; eq(firstMissing_(d), '', '«ندارد» یعنی کامل');
    d.class_sub = '#کلیپ'; eq(firstMissing_(d), 'sub', 'زیرشاخه نامعتبر برای این نوع = ناقص');
    eq(nextStep_({ class_type: 'مجازی' }, 'day'), 'duration', 'بعد از روز (تاریخ) در مجازی ← مدت');
    eq(prevStep_({ class_type: 'تولیدات' }, 'teacher'), 'sub', 'بازگشت');
    // لینک
    eq(parseLinkInput_('https://instagram.com/p/abc').link, 'https://instagram.com/p/abc', 'لینک کامل');
    eq(parseLinkInput_('t.me/isfahannasraa/12').link, 't.me/isfahannasraa/12', 'لینک بدون https');
    eq(parseLinkInput_('ندارد').link, '', 'ندارد');
    ok(parseLinkInput_('سلام خوبی').error, 'متن بی‌ربط رد می‌شود');
    // ویرایش پنل
    var rv1 = { status: 'approved', class_type: 'خلاقانه', class_sub: '#چاپ_بنر', form_v: '2' };
    eq(reportEditFields_(rv1).map(function (f) { return f[0]; }).join(','), 'class,sub,subject,date,views,platform,link', 'بخش‌های ویرایش خلاقانه');
    eq(reportEditFields_({ class_type: 'حضوری' }).length, REPORT_EDIT_FIELDS.length, 'گزارش قدیمی ← فهرست قبلی');
    eq(reportPatchFor_(rv1, 'views', '۲۵۰۰', 0).patch.participants, 2500, 'پچ بازدید');
    eq(reportPatchFor_(rv1, 'sub', 2, 0).patch.class_sub, '#بروشور', 'پچ زیرشاخه');
    eq(reportPatchFor_(rv1, 'link', '-', 0).patch.link, '', 'پچ لینک ندارد');
    eq(reportPatchFor_(rv1, 'platform', 'ورودی شهر', 0).patch.place, 'ورودی شهر', 'پچ بستر');
    eq(captionFromReport_({ class_type: 'حضوری', city_id: 0, event_year: 1405, event_month: 8, event_day: 1 }, 'x').indexOf('⚜️ نام استان : #اصفهان') !== -1, true, 'گزارش قدیمی ← قالب قدیمی');
    ['A:rw:99999:4:6', 'A:rv:99999:sub:6', 'A:rx:99999:platform', 'sb:6', 'pf:5', 'lk0'].forEach(function (x) { ok(unescape(encodeURIComponent(x)).length <= 64, 'طول ' + x); });
    // اکسل: زیرشاخه در ستون‌های الگو
    var reps = [
      { report_id: 1, status: 'approved', class_type: 'توانمندسازی', class_sub: 'مجازی', city_id: 1, event_jalali: '1405/08/01', place: 'اسکای روم', participants: 9, form_v: '2' },
      { report_id: 2, status: 'approved', class_type: 'خلاقانه', class_sub: '#چاپ_بنر', city_id: 1, event_jalali: '1405/08/01', place: 'میدان', participants: 900, form_v: '2' },
      { report_id: 3, status: 'approved', class_type: 'تولیدات', class_sub: '#کلیپ', city_id: 1, event_jalali: '1405/08/01', instructor_name: 'حامد کمال', form_v: '2' }];
    var sh = excelSheets_(reps, [{ city_id: 1, name: 'هرند' }], -100123, '');
    eq(sh[2].rows[0][sh[2].cols.length - 1], 'مجازی', 'توانمندسازی ← ستون «نوع کلاس»');
    eq(sh[3].rows[0][5], 'چاپ بنر — میدان', 'خلاقانه ← بخش + بستر');
    eq(sh[4].rows[0][5], 'کلیپ', 'تولیدات ← «نوع تولید محتوا»');
    var ms = monthStats_(reps.map(function (r) { r.event_year = 1405; r.event_month = 8; r.event_day = 1; return r; }), [{ city_id: 1, name: 'هرند' }], 1405, 8);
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
    eq(rolesKb_().inline_keyboard.length, 5, 'پنج نقش');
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
    ok(txt.indexOf('🏫 سواد رسانه عمومی:\nتعداد کلاس برگزار شده: 2\nتعداد نفرات آموزش داده شده: 50') !== -1 && txt.indexOf('صفحه word: 0') !== -1 && txt.indexOf('سایر: 1') !== -1, 'متن گزارش:\n' + txt);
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
    ok(x2.indexOf('mergeCell') === -1 && x2.indexOf('<c r="A1" s="1"') !== -1, 'فایل اکسل گزارش‌ها مثل قبل (بدون تیتر)');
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
      '📊 مدرسان فعال=A:tv|🏙 انتخاب ناحیه=A:tl:0|🏠 پنل اصلی=A:m', 'منوی مدرسان: فقط دو دکمه');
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
      rr(2, 'ب', 'توانمندسازی', cur), rr(1, 'الف', 'حضوری', prevJalaliMonth_(p2.jy, p2.jm)), rr('', 'مهمان', 'حضوری', cur)];
    var res = teacherActivity_(reps, ins, S3)[7], by = {};
    res.forEach(function (e) { by[e.name] = e; });
    eq(res.map(function (e) { return e.name + ':' + e.total + (e.active ? '✅' : ''); }).join('|'), 'الف:3✅|ب:1|مهمان:1', 'الف ۳ (خلاقانه، ردشده و خارج از بازه نه) ← فعال؛ مدرس غیرفعال‌شده بی‌فعالیت نمی‌آید');
    eq(by['الف'].c + '/' + by['الف'].p + '/' + by['الف'].per[cur.jy * 100 + cur.jm], '2/1/2', 'تفکیک کلاس/تولید و ماه');
    var txt = activeCityText_(res, 'ناحیه آزمایشی', S3);
    ok(txt.indexOf('✅ مدرسان فعال (1):\n1. الف — 3 فعالیت (2 کلاس/نشست، 1 تولید محتوا)') !== -1 && txt.indexOf('⚪️ غیرفعال (2):') !== -1, 'متن فعال/غیرفعال:\n' + txt);
    var sh = activeSheets_({ 7: res }, [{ city_id: 7, name: 'ناحیه آزمایشی' }, { city_id: 8, name: 'دیگر' }], S3, 0);
    ok(sh.length === 2 && sh[0].rows.length === 2 && sh[0].rows[1].join(',') === '2,دیگر,0,0,0,0', 'برگه خلاصه: همه نواحی، حتی بی‌مدرس');
    ok(sh[1].cols.length === ACTIVE_COLS.length + 3 && sh[1].rows[0].slice(2, 7).join(',') === 'الف,فعال,3,2,1' && sh[1].rows[0].slice(7).join(',') === '1,0,2', 'برگه مدرسان: ستون هر ماه (قدیمی اول)');
    eq(activeSheets_({ 7: res }, [{ city_id: 7, name: 'ناحیه آزمایشی' }], S3, 7).length, 1, 'اکسل یک ناحیه = یک برگه');
  });

  check('۳۶) 🖥 اسکای روم: منو، کدملی، تاریخ پایان، تقویم و متن درخواست (عیناً قالب)', function () {
    function bytes(x) { return unescape(encodeURIComponent(x)).length; }
    var full = [].concat.apply([], mainMenuKb_().keyboard).map(function (b) { return b.text; });
    ok(full.indexOf(MENU.SKYROOM) !== -1 && MENU.SKYROOM === '🖥 اسکای روم', 'دکمه «🖥 اسکای روم» در منو');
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
    eq(reportRoles_().join(','), '0,1,2,3', 'نقش‌های دارای ارسال');
    ROLE_PERMS_OVERRIDE = PERM_DEFAULT_DENY;
    var L = { roles: [4], until: 0, msg: 'جمع‌بندی' };
    ok(submitLockedFor_(bb, L) && !submitLockedFor_(ss, L) && !submitLockedFor_(none, L), 'قفل فقط برای نقش‌های انتخاب‌شده');
    var all = { roles: [1, 2, 3, 4], until: 14050925, msg: '' };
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
    eq(rolesKb_().inline_keyboard.length, 5, 'ثبت‌نام: مدیر قابل انتخاب نیست');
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

  ROLE_PERMS_OVERRIDE = null;
  if (failed.length) {
    Logger.log('نتیجه: ' + passed + '/' + total + ' passed — شکست‌ها:\n' + failed.join('\n'));
  } else Logger.log(passed + ' passed');
}
