// سناریو: پنل ← 📊 آمار ماهانه ← 📑 صدور کارنامه ← ۳ ماهه / بازه دلخواه / انتخاب ماه ← ناحیه ← خواهر / برادر / تجمیعی ← فایل اکسل
const { makeEnv } = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', { telegram_id: '500', full_name: 'ادمین', role: 'superadmin', is_active: '1', added_at: 'x' });
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', '');
let uid = 1, mid = 1, pass = 0, fail = 0, cbs = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
function post(u) { u.update_id = uid++; C.doPost({ parameter: { key: 'K' }, postData: { contents: JSON.stringify(u) } }); }
function msg(text) { post({ message: { message_id: mid++, from: { id: 500, first_name: 'x' }, chat: { id: 500, type: 'private' }, date: 1, text } }); }
function cb(data) { cbs++; post({ callback_query: { id: 'c' + uid, from: { id: 500, first_name: 'علی' }, data, message: { message_id: 9, chat: { id: 500, type: 'private' } } } }); }
const since = n => env.tgCalls.slice(n);
const answer = calls => { const a = calls.filter(c => c.method === 'answerCallbackQuery').pop(); return a ? (a.p.text || '') : ''; };
const shown = calls => calls.filter(c => c.method === 'editMessageText' || c.method === 'sendMessage').pop();
const btns = s => s.p.reply_markup.inline_keyboard.flat();
const errs = () => env.sheets.Logs.data.filter(r => r[1] === 'error').map(r => r.slice(2, 4).join(':'));
function click(d) { const n = env.tgCalls.length; cb(d); return { s: shown(since(n)), calls: since(n) }; }

// ---------- installPhase4: تعداد حوزه‌ها در Cities ----------
const cities = C.readTable_('Cities');
ok(C.SHEETS.Cities.join(',') === 'city_id,name,hashtag,is_active,hoze_b,hoze_s', 'ستون‌های تازه Cities');
ok(cities.length === 32 && cities.every(c => +c.hoze_b > 0 && +c.hoze_s > 0) && cities.find(c => +c.city_id === 23).hoze_b === '9', 'حوزه‌های برادر/خواهر پر شد (کاشان ۹)');
ok(C.getSetting_('card_coefs') === '31,217,62,3', 'ضرایب در Settings');

// گزارش‌های دوره جاری نجف آباد (۲۹): برادر، خواهر، فضای مجازی (مشترک)
const t = C.todayJalali_(), cur = C.currentPeriod_();
let rid = 0;
function add(pos, type, ppl, extra) {
  C.appendRow_('Reports', Object.assign({ report_id: String(++rid), status: 'approved', city_id: '29', submitter_telegram_id: '700', submitter_position: pos,
    event_year: String(t.jy), event_month: String(t.jm), event_day: String(t.jd), event_jalali: C.formatJalali_(t.jy, t.jm, t.jd),
    class_type: '#' + type, subject: 'موضوع ' + rid, participants: String(ppl), score: '4' }, extra || {}));
}
add('فرمانده گردان برادر', 'حضوری', 124); add('فرمانده گردان برادر', 'مجازی', 600); add('فرمانده گردان برادر', 'توانمندسازی', 268, { class_sub: '#مجازی' }); add('مسئول نسرا خواهر', 'حضوری', 186);
add('مسئول نسرا خواهر', 'تولیدات', 0); add('مسئول فضای مجازی', 'خلاقانه', 140); add('مسئول نسرا خواهر', 'حضوری', 999, { status: 'rejected' });
C.bustCache_();

// ---------- ورود ----------
let r = click('A:s:' + cur.jy + ':' + cur.jm);
ok(btns(r.s).some(b => b.callback_data === 'A:g' && b.text === '📑 صدور کارنامه'), 'دکمه صدور کارنامه در آمار ماهانه');
r = click('A:g');
ok(btns(r.s).map(b => b.text).slice(0, 3).join('|') === '📅 ۳ ماهه (فصلی)|🗓 بازه دلخواه|🗓 انتخاب ماه', 'سه گزینه: ' + btns(r.s).map(b => b.text).join('|'));

// ---------- ۳ ماهه ----------
r = click('A:gq:0');
const q = Math.ceil(cur.jm / 3), seasonCode = 'q' + cur.jy + q;
ok(btns(r.s)[0].callback_data === 'A:gc:' + seasonCode + ':0' && /\(جاری\)/.test(btns(r.s)[0].text) && !btns(r.s).some(b => /سه دوره اخیر/.test(b.text)), 'فصل جاری اول، بدون «سه دوره اخیر»: ' + btns(r.s)[0].text);
ok(btns(r.s).filter(b => /^A:gc:q/.test(b.callback_data)).length === 8, 'هشت فصل در هر صفحه');
r = click('A:gc:' + seasonCode + ':0');
const cityBtns = btns(r.s).filter(b => /^A:gs:/.test(b.callback_data));
ok(cityBtns.length === 32 && cityBtns.some(b => b.callback_data === 'A:gs:' + seasonCode + ':29' && /\(6\)/.test(b.text)), 'هر ۳۲ ناحیه در یک صفحه با تعداد گزارش (نجف آباد ۶)');
ok(/⏳ این دوره هنوز تمام نشده است/.test(r.s.p.text), 'هشدار دوره جاری');
r = click('A:gs:' + seasonCode + ':29');
ok(/🏠 حوزه‌ها: برادر 8، خواهر 6/.test(r.s.p.text) && btns(r.s).slice(0, 3).map(b => b.text).join('|') === '👩 خواهر|👨 برادر|👥 تجمیعی', 'انتخاب بخش:\n' + r.s.p.text);
r = click('A:gk:' + seasonCode + ':29:b');
let txt = r.s.p.text;
ok(txt.startsWith('📑 کارنامه ناحیه نجف آباد — برادران') && txt.includes('🏠 حوزه‌های برادر: 8 — طول دوره: ۳ ماه'), 'سرتیتر کارنامه برادر:\n' + txt.split('\n').slice(0, 5).join('\n'));
ok(txt.includes('• آموزش حضوری: 124 از 744 نفر — 17٪ — 3 از 18') && txt.includes('• آموزش مجازی: 868 از 5,208 نفر — 17٪ — 2 از 12'), 'شاخص‌های برادر (۳ ماهه؛ مجازی ۶۰۰ + توانمندسازی مجازی ۲۶۸)');
ok(txt.includes('• سواد رسانه خلاقانه: 80 از 1,488 نفر') && txt.includes('ℹ️ 1 گزارش مشترک'), 'خلاقانه مشترک به نسبت ۸ به ۶ (۸۰ برادر)');
ok(txt.includes('• ارسال منظم گزارش: 1 از 3 دوره ماهانه — 0.8 از 2.5') && /⭐️ نمره نهایی برادر: [\d.]+ از 50/.test(txt) && txt.includes('⭐️ کیفیت گزارشات'), 'ارسال منظم + نمره نهایی + کیفیت');
ok(btns(r.s)[0].callback_data === 'A:gx:' + seasonCode + ':29:b' && btns(r.s).some(b => b.callback_data === 'A:gk:' + seasonCode + ':29:a'), 'دکمه اکسل + رفتن به تجمیعی');
r = click('A:gk:' + seasonCode + ':29:a');
txt = r.s.p.text;
ok(txt.startsWith('📑 کارنامه تجمیعی ناحیه نجف آباد') && txt.includes('👨 برادران') && txt.includes('👩 خواهران') && /⭐️ نمره کل ناحیه: [\d.]+ از 100 — سطح: ضعیف/.test(txt) && txt.includes('🎯 مقیاس نسرا'), 'کارنامه تجمیعی:\n' + txt);
ok(txt.includes('• تولید محتوا: 1 از 54 مورد'), 'تولید خواهر = ۱ مورد از ۵۴ (۶ × ۳ × ۳)');
r = click('A:gx:' + seasonCode + ':29:a');
const doc = r.calls.find(c => c.method === 'sendDocument');
ok(doc && doc.p.document.getName() === 'کارنامه نجف آباد - تجمیعی - ' + C.SEASONS_FA[q - 1] + ' ' + cur.jy + '.xlsx', 'نام فایل: ' + (doc && doc.p.document.getName()));
ok(doc && /⭐️ [\d.]+ از 100 \(ضعیف\) — مقیاس نسرا/.test(doc.p.caption), 'کپشن فایل: ' + (doc && doc.p.caption));
if (doc) require('fs').writeFileSync('/tmp/card_parts.json', JSON.stringify(doc.p.document.parts.map(p => ({ n: p.n, c: p.c }))));

// ---------- انتخاب ماه ----------
r = click('A:gm:0');
const mCode = 'm' + cur.jy + String(cur.jm).padStart(2, '0');
ok(btns(r.s)[0].callback_data === 'A:gc:' + mCode + ':0', 'ماه جاری اول: ' + btns(r.s)[0].callback_data);
r = click('A:gk:' + mCode + ':29:s');
ok(r.s.p.text.includes('🗓 گزارش ' + C.periodName_(cur.jy, cur.jm) + ' (۱ ماهه)') && r.s.p.text.includes('• آموزش حضوری: 186 از 186 نفر — 100٪ — 18 از 18'), 'کارنامه خواهر ماهانه (ردشده حساب نشد):\n' + r.s.p.text);

// ---------- بازه دلخواه ----------
r = click('A:gr');
ok(/📑 کارنامه — بازه دلخواه/.test(r.s.p.text) && !btns(r.s).some(b => /سه دوره اخیر/.test(b.text)) && btns(r.s).every(b => !/^A:sR/.test(b.callback_data)), 'منوی بازه کارنامه (بدون سه دوره اخیر)');
const p30 = btns(r.s).find(b => /۳۰ روز اخیر/.test(b.text));
ok(/^A:gR:\d{8}:\d{8}$/.test(p30.callback_data), 'گزینه آماده کارنامه: ' + p30.callback_data);
r = click(p30.callback_data);
ok(/📑 کارنامه — بازه دلخواه \(30 روز\)/.test(r.s.p.text) && btns(r.s).filter(b => /^A:gs:r\d{16}:/.test(b.callback_data)).length === 32, 'بازه ← فهرست نواحی');
const rcode = btns(r.s).find(b => /^A:gs:/.test(b.callback_data)).callback_data.split(':')[2];
r = click('A:gk:' + rcode + ':29:b');
ok(r.s.p.text.includes('طول دوره: 30 روز ÷ ۳۰ = 1 ماه') && r.s.p.text.includes('124 از 248 نفر'), 'حد انتظار بازه به نسبت روزها');
// تقویم در حالت کارنامه
r = click('A:ga');
ok(btns(r.s).every(b => !/^A:sd/.test(b.callback_data)) && btns(r.s)[0].callback_data === 'A:gd:' + (t.jy * 100 + t.jm), 'تقویم کارنامه با A:gd');
r = click('A:gd:' + (t.jy * 100 + t.jm));
const firstDay = btns(r.s).find(b => /^A:ge:/.test(b.callback_data)).callback_data;
r = click(firstDay);
ok(btns(r.s)[0].callback_data.startsWith('A:gR:'), 'تا امروز ← A:gR');
r = click(btns(r.s)[0].callback_data);
ok(/ناحیه را انتخاب کنید/.test(r.s.p.text), 'تقویم ← فهرست نواحی');
// تایپ در حالت کارنامه
click('A:gr');
let n = env.tgCalls.length; msg(C.formatJalali_(t.jy, t.jm, 1) + ' تا ' + C.formatJalali_(t.jy, t.jm, t.jd));
r = { s: shown(since(n)) };
ok(r.s.method === 'sendMessage' && /📑 کارنامه — بازه دلخواه/.test(r.s.p.text) && C.getSession_(500, 500).state === '', 'تایپ دو تاریخ ← فهرست نواحی کارنامه');
// آمار بازه دلخواه هنوز به آمار می‌رود
r = click('A:sr');
ok(btns(r.s).some(b => /سه دوره اخیر/.test(b.text)) && btns(r.s)[0].callback_data.startsWith('A:sR:'), 'آمار بازه دلخواه دست نخورده');

// ---------- عدد حوزه از برگه Cities ----------
const row29 = env.sheets.Cities.data.findIndex(x => String(x[0]) === '29'), colB = C.SHEETS.Cities.indexOf('hoze_b');
env.sheets.Cities.data[row29][colB] = '4'; C.bustCache_();
r = click('A:gk:' + mCode + ':29:b');
ok(r.s.p.text.includes('🏠 حوزه‌های برادر: 4') && r.s.p.text.includes('124 از 124 نفر'), 'تغییر hoze_b در شیت ← حد انتظار تازه');

// ---------- ورودی خراب ----------
['A:gc:q15004:0', 'A:gk:m140513:29:a', 'A:gk:' + mCode + ':99:a', 'A:gk:' + mCode + ':29:z', 'A:gR:14050730:14050701', 'A:gR:15000101:15000102'].forEach(d => {
  n = env.tgCalls.length; cb(d);
  ok(/نامعتبر|پیدا نشد/.test(answer(since(n))), 'رد شد: ' + d + ' ← ' + answer(since(n)));
});
const answered = env.tgCalls.filter(c => c.method === 'answerCallbackQuery').length;
ok(answered >= cbs, 'هر کلیک پاسخ گرفت: ' + answered + '/' + cbs);
const long = env.tgCalls.filter(c => c.p && c.p.reply_markup && c.p.reply_markup.inline_keyboard).flatMap(c => c.p.reply_markup.inline_keyboard.flat()).filter(b => b.callback_data && Buffer.byteLength(b.callback_data) > 64);
ok(!long.length, 'دکمه بلندتر از ۶۴ بایت: ' + long.map(b => b.callback_data).join(','));
ok(!errs().length, 'خطا در Logs: ' + errs().join(' | '));
console.log('scenario_card: ' + pass + '/' + (pass + fail));
if (fail) process.exitCode = 1;
