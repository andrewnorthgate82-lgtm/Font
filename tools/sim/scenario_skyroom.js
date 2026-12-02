// سناریو: «🖥 اسکای روم» — منو ← 📝 درخواست کلاس (عنوان ← تقویم شروع ← پایان ← ساعت ← کدملی ← پیش‌نمایش ← ارسال)
// ← گروه ادمین‌ها: متن عیناً قالب + پیام دکمه‌ها ← 🔗 ارسال لینک (دکمه یا Reply) ← لینک به همکار ← ❌ رد درخواست ← 📘 آموزش مدیریت کلاس
const { makeEnv } = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', { telegram_id: '500', full_name: 'ادمین', role: 'superadmin', is_active: '1', added_at: 'x' });
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', '');
const U = (id, tg, pos) => C.appendRow_('Users', { user_id: String(id), telegram_id: String(tg), phone: '0913' + id, full_name: 'همکار ' + id, city_id: '29', role: 'employee', status: 'approved', position: pos });
U(1, 701, 'فرمانده گردان برادر'); U(3, 703, 'مسئول فضای مجازی');
C.bustCache_();
let uid = 1, mid = 100, pass = 0, fail = 0;
const G = -100500;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
function post(u) { u.update_id = uid++; C.doPost({ parameter: { key: 'K' }, postData: { contents: JSON.stringify(u) } }); }
function msg(from, text) { post({ message: { message_id: mid++, from: { id: from, first_name: 'x' }, chat: { id: from, type: 'private' }, date: 1, text } }); }
function gmsg(from, text, replyTo) { post({ message: { message_id: mid++, from: { id: from, first_name: 'علی', last_name: 'ادمین' }, chat: { id: G, type: 'supergroup' }, date: 1, text, reply_to_message: replyTo ? { message_id: replyTo } : undefined } }); }
function cb(from, data, chat) { post({ callback_query: { id: 'c' + uid, from: { id: from, first_name: 'علی', username: 'ali_nasra' }, data, message: { message_id: 9, chat: { id: chat || from, type: chat ? 'supergroup' : 'private' } } } }); }
const since = n => env.tgCalls.slice(n);
const shown = (calls, id) => calls.filter(c => c.p.chat_id == id && (c.method === 'editMessageText' || c.method === 'sendMessage')).pop();
const kb = s => s && s.p.reply_markup && s.p.reply_markup.inline_keyboard ? s.p.reply_markup.inline_keyboard.flat() : [];
const answerOf = calls => { const a = calls.filter(c => c.method === 'answerCallbackQuery').pop(); return a ? (a.p.text || '') : null; };
const errs = () => env.sheets.Logs.data.filter(r => r[1] === 'error').map(r => r.slice(2, 4).join(':'));
function click(from, d, chat) { const n = env.tgCalls.length; cb(from, d, chat); const calls = since(n); return { s: shown(calls, chat || from), calls, ans: answerOf(calls), nAns: calls.filter(c => c.method === 'answerCallbackQuery').length }; }
function say(from, t) { const n = env.tgCalls.length; msg(from, t); const calls = since(n); return { s: shown(calls, from), calls }; }

// ---------- منو ----------
let r = say(701, '/start');
let menu = r.calls.filter(c => c.p.reply_markup && c.p.reply_markup.keyboard).pop().p.reply_markup.keyboard.flat().map(b => b.text);
ok(menu.includes('🖥 اسکای روم') && menu.includes('📝 ارسال گزارش'), 'منوی برادر: ' + menu);
r = say(703, '/start');
menu = r.calls.filter(c => c.p.reply_markup && c.p.reply_markup.keyboard).pop().p.reply_markup.keyboard.flat().map(b => b.text);
ok(menu.includes('🖥 اسکای روم') && !menu.includes('📝 ارسال گزارش'), 'منوی فضای مجازی هم اسکای روم دارد');
r = say(701, '🖥 اسکای روم');
ok(kb(r.s).map(b => b.callback_data + '=' + b.text).join('|') === 'sk:r=📝 درخواست کلاس|sk:g=📘 آموزش مدیریت کلاس', 'دو دکمه اسکای روم');
r = click(701, 'sk:g');
ok(r.s.method === 'editMessageText' && r.s.p.text.startsWith('📘 آموزش مدیریت کلاس') && r.s.p.text.includes('https://lms.nasraa.ir/') && r.s.p.text.includes('افقی') && kb(r.s)[0].callback_data === 'sk:M', 'آموزش مدیریت کلاس + بازگشت');
r = click(701, 'sk:M');
ok(kb(r.s)[0].callback_data === 'sk:r', 'بازگشت به منوی اسکای روم');

// ---------- عنوان ----------
r = click(701, 'sk:r');
ok(r.s.p.text.includes('عنوان کلاس') && kb(r.s)[0].callback_data === 'sk:t:0' && kb(r.s)[0].text === 'سواد رسانه عمومی', 'پیشنهادهای عنوان (مثل موضوع گزارش)');
r = say(701, 'ab');
ok(r.s.p.text.includes('بین ۳ تا ۱۰۰'), 'عنوان کوتاه رد شد');
r = say(701, '  آموزش   کار با اسکای روم ');
ok(r.s.p.text.includes('👨🏻‍💻 عنوان: آموزش کار با اسکای روم') && r.s.p.text.includes('تاریخ شروع'), 'عنوان تایپی پذیرفته شد');
// برگشت و انتخاب پیشنهاد
r = click(701, 'sk:b');
ok(kb(r.s)[0].callback_data === 'sk:t:0', 'بازگشت به عنوان');
r = click(701, 'sk:t:0');

// ---------- تقویم شروع ----------
const min = C.skyMinStart_(), today = C.todayKey_();
const days = kb(r.s).filter(b => /^sk:s:/.test(b.callback_data)).map(b => +b.callback_data.slice(5));
ok(days.length && Math.min(...days) === min && !days.some(k => k < min), 'زودترین روز قابل انتخاب = امروز + ۴ (' + min + ')');
ok(r.s.p.text.includes('زودترین تاریخ: ' + C.faNum_(C.keyText_(min))), 'متن زودترین تاریخ');
const tooEarly = C.skyAddDays_(today, 2);
r = click(701, 'sk:s:' + tooEarly);
ok(/زودترین تاریخ شروع/.test(r.ans) && !r.s, 'روز زودتر از ۴ روز بعد ← هشدار');
const md = C.keyToJalali_(min), nx = md.jm === 12 ? [md.jy + 1, 1] : [md.jy, md.jm + 1];
r = click(701, 'sk:c:s:' + nx[0] + ':' + nx[1]);
const nextDays = kb(r.s).filter(b => /^sk:s:/.test(b.callback_data));
ok(nextDays.length >= 29 && kb(r.s).some(b => /^sk:c:s:/.test(b.callback_data) && b.text === '« ماه قبل'), 'ماه بعد تقویم + دکمه ماه قبل');
// شروع: ۱۰ روز بعد
const start = C.skyAddDays_(today, 10), sd = C.keyToJalali_(start);
r = click(701, 'sk:c:s:' + sd.jy + ':' + sd.jm);
r = click(701, 'sk:s:' + start);
ok(r.s.p.text.includes('پایان کلاس') && kb(r.s).map(b => b.callback_data).slice(0, 5).join('|') === 'sk:e:d|sk:e:w|sk:e:m|sk:e:q|sk:E', 'گزینه‌های پایان: ' + kb(r.s).map(b => b.text).join('|'));
ok(kb(r.s)[1].text === '۱ هفته ← ' + C.faNum_(C.keyText_(C.skyAddDays_(start, 7))), 'برچسب ۱ هفته با تاریخ: ' + kb(r.s)[1].text);
// انتخاب تاریخ پایان از تقویم: قبل از شروع غیرفعال
r = click(701, 'sk:E');
const endDays = kb(r.s).filter(b => /^sk:f:/.test(b.callback_data)).map(b => +b.callback_data.slice(5));
ok(Math.min(...endDays) === start, 'تقویم پایان از روز شروع');
r = click(701, 'sk:b');
ok(kb(r.s)[0].callback_data === 'sk:e:d', 'بازگشت از تقویم پایان به گزینه‌ها');
r = click(701, 'sk:e:w');
ok(r.s.p.text.includes('ساعت شروع') && kb(r.s).filter(b => /^sk:h:/.test(b.callback_data)).length === 24, '۲۴ ساعت');
r = click(701, 'sk:h:21');
r = click(701, 'sk:m:00');
ok(r.s.p.text.includes('⌚️ ساعت: 21:00') && r.s.p.text.includes('کدملی') && !kb(r.s).some(b => b.callback_data === 'sk:K'), 'قدم کدملی بدون دکمه ادامه');

// ---------- کدملی ----------
r = say(701, '0011788502');
ok(r.calls.some(c => c.p.chat_id == 701 && /این کدملی درست نیست: 0011788502/.test(c.p.text || '')), 'کدملی نادرست رد شد');
r = say(701, '۰۰۱۱۷۸۸۵۰۱');
ok(kb(r.s).some(b => b.callback_data === 'sk:k:0011788501' && b.text.startsWith('✅')) && kb(r.s).some(b => b.callback_data === 'sk:K'), 'کدملی با ارقام فارسی پذیرفته شد');
r = click(701, 'sk:K');
const preview = r.s.p.text;
const startFa = C.faNum_(C.keyText_(start)), endFa = C.faNum_(C.keyText_(C.skyAddDays_(start, 7)));
const expected = 'درخواست کلاس آنلاين\n👨🏻‍💻عنوان کلاس: سواد رسانه عمومی\n📅تاریخ برگزاری: ' + startFa + ' لغایت ' + endFa + '\n⌚️ساعت برگزاری: 21:00\n👤کدملی مدیران:\n0011788501\n\n@Mhsh1371';
ok(preview.includes(expected) && kb(r.s)[0].callback_data === 'sk:S', 'پیش‌نمایش عیناً قالب:\n' + preview);

// ---------- ارسال ----------
r = click(701, 'sk:S');
const groupMain = r.calls.find(c => c.method === 'sendMessage' && c.p.chat_id == G && c.p.text === expected);
const ctrl = r.calls.find(c => c.method === 'sendMessage' && c.p.chat_id == G && c.p.reply_parameters);
ok(groupMain, 'متن درخواست عیناً در گروه ادمین‌ها');
ok(ctrl && ctrl.p.text.includes('شماره 1') && ctrl.p.text.includes('همکار 1') && ctrl.p.text.includes('نجف آباد') && ctrl.p.text.includes('@ali_nasra') && kb(ctrl).map(b => b.callback_data).join('|') === 'sk:L:1|sk:R:1', 'پیام دکمه‌ها (Reply روی درخواست)');
ok(r.ans === 'ارسال شد ✅' && r.s.p.text.startsWith('✅ درخواست کلاس شما (شماره 1)'), 'تایید به همکار');
let row = C.readTable_('ClassRequests')[0];
ok(row && row.status === 'pending' && row.manager_codes === '0011788501' && row.class_time === '21:00' && row.start_jalali === C.keyText_(start), 'ردیف ClassRequests: ' + JSON.stringify(row));
r = click(701, 'sk:S');
ok(/دیگر فعال نیست/.test(r.ans), 'دوبار زدن «ارسال» ← دوباره فرستاده نمی‌شود');

// ---------- ادمین: ارسال لینک با دکمه ----------
r = click(701, 'sk:L:1', G);
ok(r.nAns === 1 && r.ans === C.TXT.NO_ACCESS, 'غیرادمین نمی‌تواند لینک بفرستد');
r = click(500, 'sk:L:1', G);
ok(r.s && /لینک کلاس درخواست 1/.test(r.s.p.text), 'درخواست لینک در گروه');
let n = env.tgCalls.length; gmsg(500, 'سلام');
ok(since(n).some(c => c.p.chat_id == G && /لینک معتبر نیست/.test(c.p.text || '')), 'متن بی‌لینک ← هشدار');
n = env.tgCalls.length; gmsg(500, 'لینک: https://lms.nasraa.ir/class/123');
let toUser = since(n).find(c => c.p.chat_id == 701);
ok(toUser && toUser.p.text.startsWith('✅ کلاس آنلاین شما ساخته شد') && toUser.p.text.includes('https://lms.nasraa.ir/class/123') && toUser.p.text.includes(startFa + ' لغایت ' + endFa) && kb(toUser)[0].callback_data === 'sk:g:new', 'لینک برای همکار:\n' + (toUser && toUser.p.text));
ok(since(n).some(c => c.method === 'editMessageText' && c.p.chat_id == G && /✅ لینک ارسال شد — علی ادمین/.test(c.p.text)), 'پیام دکمه‌ها در گروه به‌روز شد');
row = C.readTable_('ClassRequests')[0];
ok(row.status === 'sent' && row.link === 'https://lms.nasraa.ir/class/123' && row.handled_by === 'علی ادمین', 'ردیف: sent + لینک');
n = env.tgCalls.length; gmsg(500, 'یک پیام عادی');
ok(!since(n).some(c => c.p.chat_id == 701 || /لینک/.test(c.p.text || '')), 'پیام بعدی گروه دیگر لینک حساب نمی‌شود');
// اصلاح لینک با Reply روی پیام درخواست
n = env.tgCalls.length; gmsg(500, 'lms.nasraa.ir/class/456', groupMain ? +row.group_msg_id : 0);
toUser = since(n).find(c => c.p.chat_id == 701);
ok(toUser && toUser.p.text.startsWith('🔄 لینک اصلاح‌شده') && toUser.p.text.includes('https://lms.nasraa.ir/class/456'), 'Reply روی درخواست با لینک ← لینک اصلاح‌شده');
// Reply بی‌لینک: کاری نمی‌کند
n = env.tgCalls.length; gmsg(500, 'باشه', +row.group_msg_id);
ok(!since(n).some(c => c.p.chat_id == 701), 'Reply بدون لینک نادیده');
r = click(701, 'sk:g:new');
ok(r.calls.some(c => c.method === 'sendMessage' && c.p.chat_id == 701 && c.p.text.startsWith('📘 آموزش مدیریت کلاس')), 'آموزش از پیام لینک (پیام تازه)');

// ---------- درخواست دوم: کلاس یک‌روزه + چند کد + رد ----------
click(701, 'sk:r'); say(701, 'جنگ شناختی برای نوجوانان');
click(701, 'sk:s:' + start); click(701, 'sk:e:d'); click(701, 'sk:h:09'); click(701, 'sk:m:30');
r = say(701, '0011788501 1234 0084575948');
ok(r.calls.some(c => /این کدملی درست نیست: 1234/.test(c.p.text || '')), 'از چند کد، نادرست گزارش شد');
r = click(701, 'sk:k:0011788501'); // برداشتن تیک
ok(kb(r.s).some(b => b.callback_data === 'sk:k:0011788501' && b.text.startsWith('▫️')), 'برداشتن تیک کد');
click(701, 'sk:k:0011788501');
r = click(701, 'sk:K');
ok(r.s.p.text.includes('📅تاریخ برگزاری: ' + startFa + '\n') && r.s.p.text.includes('👤کدملی مدیران:\n0084575948\n0011788501\n\n@Mhsh1371'), 'یک‌روزه = یک تاریخ ؛ چند کد در چند خط:\n' + r.s.p.text);
r = click(701, 'sk:S');
row = C.readTable_('ClassRequests')[1];
r = click(500, 'sk:R:2', G);
ok(/دلیل رد درخواست 2/.test(r.s.p.text), 'درخواست دلیل رد');
n = env.tgCalls.length; gmsg(500, 'در این تاریخ کلاس خالی نداریم');
toUser = since(n).find(c => c.p.chat_id == 701);
ok(toUser && toUser.p.text.includes('انجام نشد') && toUser.p.text.includes('در این تاریخ کلاس خالی نداریم'), 'دلیل رد برای همکار');
ok(C.readTable_('ClassRequests')[1].status === 'rejected', 'ردیف: rejected');
// لغو در گروه
click(500, 'sk:L:2', G); n = env.tgCalls.length; gmsg(500, 'لغو');
ok(since(n).some(c => c.p.text === 'لغو شد.'), 'لغو حالت لینک در گروه');

// ---------- دکمه منو وسط فرم / فرم نیمه‌تمام گزارش ----------
click(701, 'sk:r'); say(701, '📋 گزارش‌های من');
r = say(701, 'عنوانی که نباید ثبت شود');
ok(!(r.s && /تاریخ شروع/.test(r.s.p.text)), 'دکمه منو وسط فرم ← فرم اسکای روم رها شد');
// سقف درخواست‌های بی‌پاسخ
for (let i = 0; i < 3; i++) { click(701, 'sk:r'); click(701, 'sk:t:1'); click(701, 'sk:s:' + start); click(701, 'sk:e:m'); click(701, 'sk:h:10'); click(701, 'sk:m:00'); click(701, 'sk:k:0011788501'); click(701, 'sk:K'); click(701, 'sk:S'); }
r = click(701, 'sk:r');
ok(r.calls.some(c => /درخواست کلاس بی‌پاسخ دارید/.test(c.p.text || '')), 'سقف ۳ درخواست بی‌پاسخ');
ok(C.readTable_('ClassRequests').length === 5, 'تعداد ردیف‌ها: ' + C.readTable_('ClassRequests').length);
ok(C.readTable_('ClassRequests')[2].end_jalali === C.keyText_(C.skyEndOf_(start, 'm')), '۱ ماه');

ok(errs().length === 0, 'خطای ثبت‌شده: ' + errs().join(' | '));
console.log('scenario_skyroom: ' + pass + '/' + (pass + fail));
if (fail) process.exit(1);
