// سناریو: پنل ← 👨‍🏫 مدرسان ← 📊 مدرسان فعال (بازه ۱/۳/۶/۱۲ ماهه ← ناحیه ← فعال/غیرفعال + اکسل) ، 🏆 مدرسان برتر (استان / ناحیه / اکسل) و 🏙 انتخاب ناحیه (مدیریت قبلی)
const { makeEnv } = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', { telegram_id: '500', full_name: 'ادمین', role: 'superadmin', is_active: '1', added_at: 'x' });
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', '');
let uid = 1, pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
function post(u) { u.update_id = uid++; C.doPost({ parameter: { key: 'K' }, postData: { contents: JSON.stringify(u) } }); }
function cb(data) { post({ callback_query: { id: 'c' + uid, from: { id: 500, first_name: 'علی' }, data, message: { message_id: 9, chat: { id: 500, type: 'private' } } } }); }
const since = n => env.tgCalls.slice(n);
const shown = calls => calls.filter(c => c.method === 'editMessageText' || c.method === 'sendMessage').pop();
const btns = s => s.p.reply_markup.inline_keyboard.flat();
const errs = () => env.sheets.Logs.data.filter(r => r[1] === 'error').map(r => r.slice(2, 4).join(':'));
function click(d) { const n = env.tgCalls.length; cb(d); const calls = since(n); return { s: shown(calls), calls, answers: calls.filter(c => c.method === 'answerCallbackQuery').length }; }

// مدرسان نجف آباد (۲۹) + یک مدرس اردستان (۶)
function teacher(id, city, name, active) {
  C.appendRow_('Instructors', { instructor_id: String(id), city_id: String(city), name, name_norm: C.normCmp_(name), is_active: active === false ? '0' : '1', created_by: '1', created_at: 'x' });
}
teacher(1, 29, 'علی رضایی'); teacher(2, 29, 'زهرا احمدی'); teacher(3, 29, 'حسن کریمی'); teacher(4, 29, 'مریم صادقی', false); teacher(5, 6, 'رضا اردستانی');
// گزارش‌ها: back = چند ماه قبل از دوره جاری (۰ = جاری) ؛ روز ۱۰ هر ماه همیشه داخل دوره همان ماه است
const cur = C.currentPeriod_();
function per(back) { let p = { jy: cur.jy, jm: cur.jm }; for (let i = 0; i < back; i++) p = C.prevJalaliMonth_(p.jy, p.jm); return p; }
let rid = 0;
function rep(city, iid, name, type, back, extra) {
  const p = per(back);
  C.appendRow_('Reports', Object.assign({ report_id: String(++rid), status: 'approved', city_id: String(city), submitter_telegram_id: '700', instructor_id: String(iid || ''), instructor_name: name,
    event_year: String(p.jy), event_month: String(p.jm), event_day: String(10), event_jalali: C.formatJalali_(p.jy, p.jm, 10), class_type: '#' + type, subject: 'موضوع ' + rid }, extra || {}));
}
rep(29, 1, 'علی رضایی', 'حضوری', 0);                                   // علی: ۱ در ماه جاری
rep(29, 2, 'زهرا احمدی', 'مجازی', 0); rep(29, 2, 'زهرا احمدی', 'تولیدات', 1); rep(29, 2, 'زهرا احمدی', 'توانمندسازی', 2, { class_sub: '#حضوری' }); // زهرا: ۳ در ۳ ماه
rep(29, 2, 'زهرا احمدی', 'حضوری', 5); rep(29, 2, 'زهرا احمدی', 'حضوری', 11); rep(29, 2, 'زهرا احمدی', 'حضوری', 12); // ۶ ماهه ← ۴ ، یک ساله ← ۵ (۱۲ ماه قبل بیرون)
rep(29, 4, 'مریم صادقی', 'حضوری', 0);                                  // مدرس غیرفعال‌شده ولی فعالیت دارد
rep(29, '', 'مهمان سخنران', 'حضوری', 0);                                // نام خارج از فهرست
rep(29, '', 'علی  رضایی', 'مجازی', 1);                                  // بدون شناسه ولی همان نام ← به علی می‌رسد
rep(29, 1, 'علی رضایی', 'خلاقانه', 0);                                  // خلاقانه حساب نمی‌شود
rep(29, 3, 'حسن کریمی', 'حضوری', 0, { status: 'rejected' });            // ردشده حساب نمی‌شود
rep(29, 3, 'حسن کریمی', 'حضوری', 0, { status: 'pending' });             // در انتظار حساب نمی‌شود
rep(6, 5, 'رضا اردستانی', 'حضوری', 0);
C.bustCache_();

// ---------- منوی مدرسان ----------
let r = click('A:t:0');
ok(btns(r.s).map(b => b.text + '=' + b.callback_data).join('|') === '📊 مدرسان فعال=A:tv|🏆 مدرسان برتر=A:tb|🏙 انتخاب ناحیه=A:tl:0|🏠 پنل اصلی=A:m', 'سه دکمه منوی مدرسان: ' + btns(r.s).map(b => b.text).join('|'));
r = click('A:tl:0');
ok(/مدیریت مدرسان/.test(r.s.p.text) && btns(r.s).some(b => b.callback_data === 'A:tc:6:0' && /\(1\)/.test(b.text)) && btns(r.s).some(b => b.callback_data === 'A:tl:1') && btns(r.s).some(b => b.callback_data === 'A:t'), 'انتخاب ناحیه = مدیریت قبلی با صفحه‌بندی و بازگشت');
r = click('A:tl:2'); ok(btns(r.s).some(b => b.callback_data === 'A:tc:29:0' && /\(3\)/.test(b.text)), 'نجف آباد صفحه ۳ با ۳ مدرس در فرم');
r = click('A:tc:29:0');
ok(btns(r.s).some(b => b.callback_data === 'A:tl:0') && btns(r.s).some(b => b.callback_data === 'A:ta:29'), 'فهرست مدرسان ناحیه: بازگشت به A:tl + افزودن');

// ---------- مدرسان فعال ----------
r = click('A:tv');
ok(btns(r.s).slice(0, 4).map(b => b.text + '=' + b.callback_data).join('|') === 'یک ماهه=A:tw:1|۳ ماهه=A:tw:3|۶ ماهه=A:tw:6|یک ساله=A:tw:12', 'چهار بازه: ' + btns(r.s).map(b => b.text).join('|'));
r = click('A:tw:3');
const cityBtns = btns(r.s).filter(b => /^A:tx:3:/.test(b.callback_data));
ok(cityBtns.length === 32 && cityBtns.some(b => b.callback_data === 'A:tx:3:29' && /\(1\)/.test(b.text)), 'هر ۳۲ ناحیه با تعداد مدرس فعال (نجف آباد ۱)');
ok(btns(r.s).some(b => b.callback_data === 'A:ty:3:0') && /جمع: 1 مدرس فعال از 6 نفر/.test(r.s.p.text) && r.s.p.text.includes(C.periodRange_(per(2).jy, per(2).jm).from), 'اکسل همه نواحی + جمع + شروع بازه:\n' + r.s.p.text);
r = click('A:tx:3:29');
let txt = r.s.p.text;
ok(txt.startsWith('📊 مدرسان فعال — نجف آباد') && txt.includes('دست‌کم 3 فعالیت'), 'سرتیتر:\n' + txt);
ok(txt.includes('✅ مدرسان فعال (1):\n1. زهرا احمدی — 3 فعالیت (2 کلاس/نشست، 1 تولید محتوا)'), 'فعال ۳ ماهه = زهرا:\n' + txt);
ok(txt.includes('⚪️ غیرفعال (4):') && txt.includes('علی رضایی — 2 فعالیت (2 کلاس/نشست)') && txt.includes('🚫 مریم صادقی — 1 فعالیت') && txt.includes('مهمان سخنران — 1 فعالیت') && txt.includes('حسن کریمی — بدون فعالیت'), 'غیرفعال‌ها با تعداد:\n' + txt);
ok(!txt.includes('رضا اردستانی'), 'مدرس ناحیه دیگر نمی‌آید');
ok(btns(r.s)[0].callback_data === 'A:ty:3:29' && btns(r.s).some(b => b.callback_data === 'A:tw:3'), 'دکمه اکسل ناحیه + بازگشت به نواحی');

r = click('A:tx:1:29');
ok(r.s.p.text.includes('✅ مدرسان فعال (4):') && r.s.p.text.includes('⚪️ غیرفعال (1):\n1. حسن کریمی — بدون فعالیت'), 'یک ماهه: ۴ فعال (خلاقانه، ردشده و در انتظار حساب نشد):\n' + r.s.p.text);
r = click('A:tx:6:29');
ok(r.s.p.text.includes('✅ مدرسان فعال (0):') && r.s.p.text.includes('زهرا احمدی — 4 فعالیت'), '۶ ماهه: زهرا ۴ < ۶');
r = click('A:tx:12:29');
ok(r.s.p.text.includes('زهرا احمدی — 5 فعالیت') && r.s.p.text.includes('دست‌کم 12 فعالیت'), 'یک ساله: ۱۲ ماه قبل بیرون از بازه');

// ---------- اکسل ----------
r = click('A:ty:3:29');
let doc = r.calls.find(c => c.method === 'sendDocument');
ok(doc && /^مدرسان فعال نجف آباد - ۳ ماهه - تا /.test(doc.p.document.getName()) && /1 فعال از 5 نفر/.test(doc.p.caption), 'اکسل ناحیه: ' + (doc && doc.p.document.getName() + ' / ' + doc.p.caption));
let sheet = doc && doc.p.document.parts.find(p => p.n === 'xl/worksheets/sheet1.xml').c;
const m0 = C.JALALI_MONTHS[cur.jm - 1] + ' ' + cur.jy, m2 = C.JALALI_MONTHS[per(2).jm - 1] + ' ' + per(2).jy;
ok(sheet && sheet.includes(m0) && sheet.includes(m2) && sheet.indexOf(m2) < sheet.indexOf(m0) && sheet.includes('زهرا احمدی') && sheet.includes('حذف از فرم'), 'ستون هر ماه (قدیمی اول) + نام‌ها');
ok(doc && !doc.p.document.parts.some(p => p.n === 'xl/worksheets/sheet2.xml'), 'اکسل ناحیه یک برگه');
r = click('A:ty:3:0');
doc = r.calls.find(c => c.method === 'sendDocument');
const s1 = doc && doc.p.document.parts.find(p => p.n === 'xl/worksheets/sheet1.xml').c, s2 = doc && doc.p.document.parts.find(p => p.n === 'xl/worksheets/sheet2.xml').c;
ok(doc && /همه نواحی/.test(doc.p.document.getName()) && s1.includes('اردستان') && s1.includes('خلاصه') === false && s2.includes('رضا اردستانی') && s2.includes('زهرا احمدی'), 'اکسل همه نواحی: خلاصه + همه مدرسان');
ok(/1 فعال از 6 نفر/.test(doc.p.caption), 'کپشن همه نواحی: ' + doc.p.caption);

// ---------- دکمه نامعتبر ----------
r = click('A:tw:5');
ok(r.answers === 1 && !r.s, 'بازه نامعتبر ← فقط پیام کوتاه');
r = click('A:tx:3:999');
ok(r.answers === 1 && !r.s, 'ناحیه نامعتبر ← فقط پیام کوتاه');

// ---------- 🏆 مدرسان برتر ----------
C.todayJalali_ = () => ({ jy: cur.jy, jm: cur.jm, jd: 10 });
// امتیاز ادمین و شرکت‌کننده: زهرا ۵ فعالیت (۲ امتیازدار) ، علی ۴ (۲ امتیازدار) ، رضا (اردستان) ۳ (۳ امتیازدار) ، حسن فقط ردشده امتیازدار
rep(29, 2, 'زهرا احمدی', 'حضوری', 0, { score: '5', participants: '30' }); rep(29, 2, 'زهرا احمدی', 'حضوری', 1, { score: '4', participants: '50' });
rep(29, 1, 'علی رضایی', 'کنش مدرسان', 0, { class_sub: '#پژوهش', score: '3' }); rep(29, 1, 'علی رضایی', 'حضوری', 2, { score: '5', participants: '200' });
rep(6, 5, 'رضا اردستانی', 'مجازی', 1, { score: '4', participants: '80' }); rep(6, 5, 'رضا اردستانی', 'مجازی', 2, { score: '4', participants: '20' });
C.readTable_('Reports'); C.bustCache_();
r = click('A:tb');
ok(/حجم فعالیت ۳۰/.test(r.s.p.text) && /کیفیت ۱۰/.test(r.s.p.text) && /اثرگذاری ۴۰/.test(r.s.p.text) && btns(r.s).slice(0, 3).map(b => b.callback_data).join('|') === 'A:tp:1|A:tp:3|A:tf:0', 'برتر: دو بازه و انتخاب ماه');
r = click('A:tp:3'); txt = r.s.p.text;
ok(txt.startsWith('🏆 مدرسان برتر — استان') && /🥇 .+ — .+ — [\d.]+ از 100/.test(txt) && txt.includes('زهرا احمدی — نجف آباد') && txt.includes('علی رضایی — نجف آباد') && txt.includes('رضا اردستانی — اردستان') && !txt.includes('حسن کریمی'), 'برترین‌های استان:\n' + txt);
ok(txt.includes('🏅 3 نفر اول از 3 مدرس رتبه‌دار') && btns(r.s).map(b => b.callback_data).join('|') === 'A:tn:3|A:tz:3:0|A:tb|A:m', 'دکمه‌های استان: ' + btns(r.s).map(b => b.callback_data).join('|'));
r = click('A:tn:3');
const tc = btns(r.s).filter(b => /^A:tq:3:/.test(b.callback_data));
ok(tc.length === 32 && tc.some(b => b.callback_data === 'A:tq:3:29' && /\(2\)/.test(b.text)) && tc.some(b => b.callback_data === 'A:tq:3:6' && /\(1\)/.test(b.text)), 'نواحی با تعداد رتبه‌دار');
r = click('A:tq:3:29'); txt = r.s.p.text;
ok(txt.startsWith('🏆 مدرسان برتر — نجف آباد') && /🥇 (زهرا احمدی|علی رضایی) — [\d.]+ از 100/.test(txt) && /🥈/.test(txt) && !/🥉/.test(txt) && txt.includes('رتبه استان:') && !txt.includes('اردستانی'), 'رتبه‌بندی ناحیه:\n' + txt);
ok(btns(r.s).map(b => b.callback_data).join('|') === 'A:tz:3:29|A:tn:3|A:tp:3|A:m', 'دکمه‌های ناحیه');
r = click('A:tz:3:29'); doc = r.calls.find(c => c.method === 'sendDocument');
ok(doc && /^مدرسان برتر نجف آباد - ۳ ماهه اخیر - تا /.test(doc.p.document.getName()) && /2 مدرس رتبه‌دار/.test(doc.p.caption) && !doc.p.document.parts.some(p => p.n === 'xl/worksheets/sheet2.xml'), 'اکسل برتر ناحیه: ' + (doc && doc.p.caption));
sheet = doc && doc.p.document.parts.find(p => p.n === 'xl/worksheets/sheet1.xml').c;
ok(sheet && sheet.includes('حجم فعالیت (30)') && sheet.includes('کیفیت (10)') && sheet.includes('اثرگذاری (40)') && sheet.includes('زهرا احمدی') && sheet.includes('3 از 3'), 'ستون‌های ریز امتیاز');
r = click('A:tz:3:0'); doc = r.calls.find(c => c.method === 'sendDocument');
const t2 = doc && doc.p.document.parts.find(p => p.n === 'xl/worksheets/sheet2.xml').c;
ok(doc && /^مدرسان برتر استان/.test(doc.p.document.getName()) && t2 && t2.includes('اردستان') && t2.includes('برترین مدرس ناحیه'), 'اکسل برتر استان: رتبه‌بندی + خلاصه نواحی');
r = click('A:tq:3:999'); ok(r.answers === 1 && !r.s, 'ناحیه نامعتبر');
r = click('A:tp:5'); ok(r.answers === 1 && !r.s, 'بازه نامعتبر');
r = click('A:tp:1'); ok(/هنوز هیچ مدرسی شرایط رتبه‌بندی را ندارد|🥇/.test(r.s.p.text), 'یک ماهه');

// انتخاب ماه و حفظ آن در مسیر استان، ناحیه و اکسل
r = click('A:tf:0');
ok(r.answers === 1 && r.s.p.text.includes(String(cur.jy)) && btns(r.s).some(b => b.callback_data === 'A:tp:m' + cur.jy + C.pad2_(cur.jm)), 'انتخاب ماه سال جاری');
r = click('A:tf:' + (cur.jy - 1));
ok(btns(r.s).filter(b => /^A:tp:m/.test(b.callback_data)).length === 12 && btns(r.s).some(b => b.callback_data === 'A:tf:' + cur.jy), 'دوازده ماه سال قبل و بازگشت به سال بعد');
const tok = 'm' + cur.jy + C.pad2_(cur.jm);
r = click('A:tp:' + tok);
ok(r.s.p.text.includes(C.JALALI_MONTHS[cur.jm - 1]) && btns(r.s).some(b => b.callback_data === 'A:tn:' + tok), 'ماه انتخابی استان');
r = click('A:tn:' + tok);
ok(btns(r.s).some(b => b.callback_data === 'A:tq:' + tok + ':29'), 'ماه انتخابی ناحیه');
r = click('A:tq:' + tok + ':29');
ok(btns(r.s).some(b => b.callback_data === 'A:tz:' + tok + ':29'), 'ماه انتخابی دکمه اکسل');
r = click('A:tz:' + tok + ':29'); doc = r.calls.find(c => c.method === 'sendDocument');
ok(doc && doc.p.caption.includes(C.JALALI_MONTHS[cur.jm - 1]) && doc.p.document.getName().includes(String(cur.jy)), 'ماه انتخابی در فایل و کپشن');
r = click('A:tp:m999912'); ok(r.answers === 1 && !r.s, 'ماه آینده نامعتبر');
r = click('A:tp:6'); ok(r.answers === 1 && !r.s, 'بازه حذف‌شده نامعتبر');
// مرز دقیق ماه اخیر و سه ماه اخیر، از جمله سال نو و پایان ماه
C.todayJalali_ = () => ({jy: 1404, jm: 1, jd: 10});
let rolling = C.topSpan_('3');
ok(rolling.from === '1403/10/11' && rolling.to === '1404/01/10' && C.topSpan_('1').from === '1403/12/11', 'مرز ماه‌های اخیر و عبور از سال');
const inRange = day => ({ status: 'approved', city_id: 29, instructor_id: 1, instructor_name: 'علی رضایی', class_type: 'حضوری', event_year: day[0], event_month: day[1], event_day: day[2], score: 5 });
let act = C.teacherActivity_([inRange([1403,10,10]), inRange([1403,10,11]), inRange([1404,1,10]), inRange([1404,1,11])], C.readTable_('Instructors'), rolling);
ok(act[29].find(e => e.name === 'علی رضایی').total === 2, 'فقط روزهای داخل بازه شامل دو سر');
C.todayJalali_ = () => ({jy: 1404, jm: 7, jd: 30});
ok(C.topSpan_('1').from === '1404/06/31', 'آخر ماه شمسی');

ok(errs().length === 0, 'خطای ثبت‌شده: ' + errs().join(' | '));
console.log('teachers scenario: ' + pass + '/' + (pass + fail));
if (fail) process.exit(1);
