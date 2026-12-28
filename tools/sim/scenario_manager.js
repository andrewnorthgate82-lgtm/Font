// سناریو: نقش «مدیر» — فقط ادمین می‌دهد ← منوی نظارتی (بدون ارسال گزارش) ← 🏛 عملکرد نواحی: ناحیه ← ماه ← برادران/خواهران/تجمیعی
// ← 👥 اعضای نواحی: ناحیه (با تعداد) ← اعضا به تفکیک نقش ؛ همکار عادی به این بخش‌ها دسترسی ندارد ؛ ثبت‌نام: مدیر قابل انتخاب نیست
const { makeEnv } = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', { telegram_id: '500', full_name: 'سوپر', role: 'superadmin', is_active: '1', added_at: 'x' });
C.appendRow_('Users', { user_id: '1', telegram_id: '700', phone: '09131112233', full_name: 'علی برادری', city_id: '29', role: 'employee', status: 'approved', position: 'مسئول نسرا برادر' });
C.appendRow_('Users', { user_id: '2', telegram_id: '701', phone: '09134445566', full_name: 'زهرا خواهری', city_id: '29', role: 'employee', status: 'approved', position: 'مسئول نسرا خواهر' });
C.appendRow_('Users', { user_id: '3', telegram_id: '703', phone: '09137778899', full_name: 'مدیر استان', city_id: '1', role: 'employee', status: 'approved', position: 'مسئول نسرا برادر' });
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', '');
C.bustCache_();
let uid = 1, mid = 1, pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
function post(u) { u.update_id = uid++; C.doPost({ parameter: { key: 'K' }, postData: { contents: JSON.stringify(u) } }); }
function msg(from, text) { const n = env.tgCalls.length; post({ message: { message_id: mid++, from: { id: from, first_name: 'x' }, chat: { id: from, type: 'private' }, date: 1, text } }); return env.tgCalls.slice(n); }
function cb(data, from) { const n = env.tgCalls.length; post({ callback_query: { id: 'c' + uid, from: { id: from, first_name: 'x' }, data, message: { message_id: 9, chat: { id: from, type: 'private' } } } }); return env.tgCalls.slice(n); }
const answer = calls => { const a = calls.filter(c => c.method === 'answerCallbackQuery').pop(); return a ? a.p.text || '' : ''; };
const texts = calls => calls.filter(c => c.p && c.p.text).map(c => c.p.text).join('\n---\n');
const kbData = calls => { const c = calls.filter(x => x.p.reply_markup && x.p.reply_markup.inline_keyboard).pop(); return c ? c.p.reply_markup.inline_keyboard.flat().map(b => b.callback_data + '=' + b.text) : []; };
const menuOf = calls => { const c = calls.filter(x => x.p.reply_markup && x.p.reply_markup.keyboard).pop(); return c ? c.p.reply_markup.keyboard.flat().map(b => b.text) : null; };
const errs = () => env.sheets.Logs.data.filter(r => r[1] === 'error').map(r => r.slice(2, 4).join(':'));
const t = C.currentPeriod_();
// گزارش‌های تاییدشده ناحیه ۲۹ در ماه جاری: یکی برادر، یکی خواهر
[[1, '700', 'مسئول نسرا برادر', 30], [2, '701', 'مسئول نسرا خواهر', 12]].forEach(([id, tg, pos, n]) => C.appendRow_('Reports', {
  report_id: String(id), status: 'approved', city_id: '29', submitter_telegram_id: tg, submitter_position: pos, class_type: 'حضوری', participants: String(n),
  event_year: String(t.jy), event_month: String(t.jm), event_day: '10', event_jalali: t.jy + '/' + t.jm + '/10', score: '4', form_v: '2', created_at: 'x' }));
C.bustCache_();

// ---------- همکار عادی ----------
ok(menuOf(msg(700, '/start')).indexOf(C.MENU.DISTRICTS) === -1, 'همکار عادی دکمه «عملکرد نواحی» ندارد');
ok(/عملکرد نواحی» برای نقش شما فعال نیست/.test(texts(cb('md:c', 700))), 'دکمه md برای همکار عادی بسته');
ok(/فعال نیست/.test(texts(msg(700, C.MENU.MEMBERS))), 'متن «اعضای نواحی» برای همکار عادی بسته');

// ---------- ادمین نقش مدیر می‌دهد ----------
let calls = cb('A:uq:3', 500);
ok(kbData(calls).some(x => x.startsWith('A:uQ:3:5=مدیر')), 'دکمه «مدیر» در تعیین نقش ادمین');
calls = cb('A:uQ:3:5', 500);
const note = calls.find(c => c.method === 'sendMessage' && c.p.chat_id == 703);
ok(note && /«مدیر»/.test(note.p.text) && /نظارتی/.test(note.p.text), 'پیام تغییر نقش به مدیر');
const mm = note.p.reply_markup.keyboard.flat().map(b => b.text);
ok(mm.join('|') === [C.MENU.DISTRICTS, C.MENU.MEMBERS, C.MENU.SAMPLES].join('|'), 'منوی مدیر: ' + mm.join('|'));

// ---------- ارسال گزارش بسته ----------
calls = msg(703, '📝 ارسال گزارش');
ok(/نقش شما «مدیر» است/.test(texts(calls)) && C.getSession_(703, 703).state === '', 'مدیر گزارش نمی‌فرستد');

// ---------- 🏛 عملکرد نواحی ----------
calls = msg(703, C.MENU.DISTRICTS);
ok(/ناحیه را انتخاب کنید/.test(texts(calls)) && kbData(calls).length === C.getCities_().length && kbData(calls).some(x => x.startsWith('md:29=')), 'فهرست ۳۲ ناحیه');
calls = cb('md:29', 703);
ok(kbData(calls).some(x => x === `md:29:${t.jy}:${t.jm}=${C.periodName_(t.jy, t.jm)}`) && kbData(calls).includes('md:c=🏙 ناحیه دیگر'), 'ماه‌ها');
calls = cb(`md:29:${t.jy}:${t.jm}`, 703);
ok(kbData(calls).some(x => x.startsWith(`md:29:${t.jy}:${t.jm}:b=`)) && kbData(calls).some(x => x.endsWith('👥 تجمیعی')), 'برادران / خواهران / تجمیعی');
const city = C.getCityById_(29).name;
calls = cb(`md:29:${t.jy}:${t.jm}:b`, 703);
ok(texts(calls).includes('— برادران') && texts(calls).includes('📍 ناحیه: ' + city) && /تعداد نفرات آموزش داده شده: 30/.test(texts(calls)), 'عملکرد برادران:\n' + texts(calls));
calls = cb(`md:29:${t.jy}:${t.jm}:s`, 703);
ok(/تعداد نفرات آموزش داده شده: 12/.test(texts(calls)), 'عملکرد خواهران');
calls = cb(`md:29:${t.jy}:${t.jm}:a`, 703);
ok(/تعداد کلاس برگزار شده: 2/.test(texts(calls)) && /تعداد نفرات آموزش داده شده: 42/.test(texts(calls)) && /کیفیت گزارشات/.test(texts(calls)), 'تجمیعی');
ok(kbData(calls).some(x => x.startsWith(`md:29:${t.jy}:${t.jm}:b=`)) && kbData(calls).includes('md:29=↩️ ماه دیگر'), 'دکمه‌های بخش دیگر + ماه دیگر');
ok(/دیگر فعال نیست/.test(texts(cb('md:29:1499:1:a', 703))), 'ماه آینده ← بی‌اثر');

// ---------- 👥 اعضای نواحی ----------
calls = msg(703, C.MENU.MEMBERS);
ok(kbData(calls).includes('mm:29=' + city + ' (2)'), 'ناحیه‌ها با تعداد اعضای فعال');
calls = cb('mm:29', 703);
const tx = texts(calls);
ok(tx.includes('👥 اعضای ناحیه ' + city + ' (2 نفر فعال)') && tx.includes('🎖 مسئول نسرا برادر (1)') && tx.includes('• علی برادری — 09131112233') && tx.includes('• زهرا خواهری — 09134445566'), 'اعضا به تفکیک نقش:\n' + tx);
ok(kbData(calls).includes('md:29=🏛 عملکرد این ناحیه'), 'رفتن به عملکرد همین ناحیه');

// ---------- ثبت‌نام: مدیر قابل انتخاب نیست ----------
C.updateUser_(1, 700, { position: '' }); C.bustCache_();
calls = msg(700, C.MENU.MY_REPORTS);
ok(kbData(calls).length === 6 && !kbData(calls).some(x => /^po:5=/.test(x)) && kbData(calls).some(x => /^po:6=/.test(x)), 'دکمه‌های نقش خود همکار بدون مدیر');
ok(/دیگر فعال نیست/.test(answer(cb('po:5', 700))) && C.getUserByTg_(700).position === '', 'po:5 جعلی پذیرفته نمی‌شود');

// ---------- پنل دسترسی: گزینه‌های مدیر ----------
calls = cb('A:qr:5', 500);
ok(!kbData(calls).some(x => /ارسال گزارش/.test(x)) && kbData(calls).some(x => x.startsWith('A:qf:5:6=✅ 🏛 عملکرد نواحی')), 'پنل دسترسی مدیر');
calls = cb('A:qr:4', 500);
ok(!kbData(calls).some(x => /عملکرد نواحی/.test(x)), 'نقش‌های دیگر گزینه عملکرد نواحی ندارند');
ok(/قابل تغییر نیست/.test(answer(cb('A:qf:5:0', 500))), 'ارسال گزارش برای مدیر باز نمی‌شود');
cb('A:qf:5:7', 500);
ok(menuOf(msg(703, '/start')).indexOf(C.MENU.MEMBERS) === -1, 'بستن «اعضای نواحی» برای مدیر');
ok(/فعال نیست/.test(texts(cb('mm:29', 703))), 'دکمه قدیمی اعضا ← بسته');
// lock panel: مدیر ➖
ok(kbData(cb('A:ql', 500)).includes('A:qt:5=➖ مدیر (ارسال گزارش ندارد)'), 'پنل قفل: مدیر ارسال ندارد');
// staff excel: بدون مدیر
ok(!kbData(cb('A:ux', 500)).some(x => /مدیران/.test(x)), 'خروجی اکسل کاربران بدون مدیر');

ok(errs().length === 0, 'خطای ثبت‌شده: ' + errs().join(' | '));
console.log('scenario_manager: ' + pass + '/' + (pass + fail));
if (fail) process.exit(1);
