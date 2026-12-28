// سناریو: 🔐 دسترسی نقش‌ها + 🔒 بستن موقت ارسال گزارش (پنل سوپرادمین)
// بستن برای یک نقش ← همکار آن نقش پیام قفل ← همکار نقش دیگر آزاد ← فرمِ نیمه‌کاره ← ارسال بسته، فرم می‌ماند ← اصلاح گزارش ردشده آزاد
// ← زمان باز شدن (تقویم) ← پیام دلخواه ← باز شدن خودکار ← امکانات هر نقش (منو، دکمه قدیمی) ← اطلاع به همکاران (صف) ← /status
const { makeEnv } = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', { telegram_id: '500', full_name: 'سوپر', role: 'superadmin', is_active: '1', added_at: 'x' });
C.appendRow_('Admins', { telegram_id: '501', full_name: 'ادمین', role: 'admin', is_active: '1', added_at: 'x' });
C.appendRow_('Users', { user_id: '1', telegram_id: '700', phone: '0913', full_name: 'برادر', city_id: '29', role: 'employee', status: 'approved', position: 'مسئول نسرا برادر' });
C.appendRow_('Users', { user_id: '2', telegram_id: '701', phone: '0914', full_name: 'خواهر', city_id: '29', role: 'employee', status: 'approved', position: 'مسئول نسرا خواهر' });
C.appendRow_('Users', { user_id: '3', telegram_id: '702', phone: '0915', full_name: 'مجازی', city_id: '29', role: 'employee', status: 'approved', position: 'مسئول فضای مجازی' });
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', '');
C.bustCache_();
const G = -100500;
let uid = 1, mid = 1, pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
function post(u) { u.update_id = uid++; C.doPost({ parameter: { key: 'K' }, postData: { contents: JSON.stringify(u) } }); }
function msg(from, text, extra) { const n = env.tgCalls.length; post({ message: Object.assign({ message_id: mid++, from: { id: from, first_name: 'x' }, chat: { id: from, type: 'private' }, date: 1 }, text === null ? {} : { text }, extra || {}) }); return env.tgCalls.slice(n); }
function cb(data, from, chat, msgId) { const n = env.tgCalls.length; post({ callback_query: { id: 'c' + uid, from: { id: from, first_name: 'علی' }, data, message: { message_id: msgId || 9, chat: { id: chat || from, type: chat ? 'supergroup' : 'private' } } } }); return env.tgCalls.slice(n); }
const answer = calls => { const a = calls.filter(c => c.method === 'answerCallbackQuery').pop(); return a ? a.p.text || '' : ''; };
const texts = calls => calls.filter(c => c.p && c.p.text).map(c => c.p.text).join('\n---\n');
const kbData = calls => { const c = calls.filter(x => x.p.reply_markup && x.p.reply_markup.inline_keyboard).pop(); return c ? c.p.reply_markup.inline_keyboard.flat().map(b => b.callback_data + '=' + b.text) : []; };
const menuOf = calls => { const c = calls.filter(x => x.p.reply_markup && (x.p.reply_markup.keyboard || x.p.reply_markup.remove_keyboard)).pop(); return c ? (c.p.reply_markup.keyboard || []).flat().map(b => b.text) : null; };
const errs = () => env.sheets.Logs.data.filter(r => r[1] === 'error').map(r => r.slice(2, 4).join(':'));
const lastRid = () => Math.max(...C.readTable_('Reports').map(r => +r.report_id));
function fill(tg, t) {
  delete env.cache['rl_' + tg]; C.clearSession_(tg, tg); msg(tg, '📝 ارسال گزارش');
  msg(tg, null, { photo: [{ file_id: 'f' + mid, file_unique_id: 'u' + mid }] }); cb('pd', tg); cb('ag:0', tg); cb('cu:2', tg); cb('tn', tg); msg(tg, 'حامد کمال'); msg(tg, 'موضوع ' + t); cb('sb:2', tg);
}

// ---------- پنل ----------
let calls = msg(500, '/admin');
ok(kbData(calls).some(x => x.startsWith('A:q=')), 'دکمه «🔐 دسترسی نقش‌ها» برای سوپرادمین');
ok(!kbData(msg(501, '/admin')).some(x => x.startsWith('A:q=')), 'ادمین عادی دکمه را نمی‌بیند');
ok(/فقط برای سوپرادمین/.test(answer(cb('A:ql', 501))), 'ادمین عادی ← اجازه ندارد');
calls = cb('A:q', 500);
ok(/🔐 دسترسی نقش‌ها/.test(texts(calls)) && /باز برای همه نقش‌ها/.test(texts(calls)) && /مسئول فضای مجازی: ⛔️ 📝 ارسال گزارش/.test(texts(calls)), 'خانه: وضعیت + امکانات بسته:\n' + texts(calls));
calls = cb('A:ql', 500);
ok(kbData(calls).includes('A:qt:0=➖ مسئول فضای مجازی (ارسال گزارش ندارد)') && kbData(calls).includes('A:qt:4=✅ مسئول نسرا برادر'), 'پنل قفل: نقش‌ها');
ok(/ارسال گزارش ندارد/.test(answer(cb('A:qt:0', 500))), 'فضای مجازی قابل بستن نیست (اصلاً ارسال ندارد)');
ok(/اول نقش‌ها را ببندید/.test(answer(cb('A:qu', 500))), 'زمان باز شدن بدون قفل ← هشدار');

// ---------- بستن برای «مسئول نسرا برادر» ----------
fill(700, 'نیمه‌کاره'); // فرم قبل از بستن شروع شده
calls = cb('A:qt:4', 500);
ok(/بسته شد: مسئول نسرا برادر/.test(answer(calls)) && kbData(calls).includes('A:qt:4=⛔️ مسئول نسرا برادر') && kbData(calls).some(x => x.startsWith('A:qu=')), 'بسته شد + دکمه‌های زمان و پیام');
ok(JSON.parse(C.getSetting_('submit_lock')).roles.join() === '4', 'ذخیره در Settings');
calls = cb('ps', 700);
ok(/فرم شما ذخیره ماند/.test(answer(calls)) && /فرم شما پاک نشد/.test(texts(calls)) && C.getSession_(700, 700).state === 'form:preview', 'ارسال فرم نیمه‌کاره ← بسته، فرم ماند');
ok(C.readTable_('Reports').length === 0, 'گزارشی ثبت نشد');
C.clearSession_(700, 700);
calls = msg(700, '📝 ارسال گزارش');
ok(/ارسال گزارش تازه فعلاً بسته است/.test(texts(calls)) && /بعداً اعلام/.test(texts(calls)) && C.getSession_(700, 700).state === '', 'همکار برادر ← پیام قفل');
fill(701, 'خواهر'); calls = cb('ps', 701);
ok(C.readTable_('Reports').length === 1, 'همکار خواهر آزاد است');

// ---------- پیام + زمان ----------
cb('A:qm', 500); calls = msg(500, 'برای جمع‌بندی ماهانه بسته است.');
ok(/پیام ذخیره شد/.test(texts(calls)) && /«برای جمع‌بندی ماهانه بسته است.»/.test(texts(calls)), 'پیام دلخواه');
calls = cb('A:qc', 500);
const days = kbData(calls).filter(x => x.startsWith('A:qd:'));
ok(days.length > 0 && kbData(calls).every(x => x.startsWith('A:')), 'تقویم: همه دکمه‌ها با A:');
const today = C.todayKey_();
ok(days.every(x => +x.split(':')[2].split('=')[0] > today), 'امروز و قبل قابل انتخاب نیست');
ok(/از فردا/.test(answer(cb('A:qd:' + today, 500))), 'روز گذشته رد می‌شود');
const pick = C.offsetKey_(3);
calls = cb('A:qd:' + pick, 500);
ok(+JSON.parse(C.getSetting_('submit_lock')).until === pick && /باز شدن خودکار/.test(texts(calls)), 'زمان باز شدن ذخیره شد');
calls = msg(700, '📝 ارسال گزارش');
ok(/برای جمع‌بندی ماهانه/.test(texts(calls)) && texts(calls).includes(C.faNum_(C.keyText_(pick))), 'پیام قفل با متن و تاریخ');

// ---------- اصلاح گزارش ردشده آزاد است ----------
C.updateReport_(1, { submitter_telegram_id: '700', status: 'rejected', decided_by: '500' }); C.bustCache_();
calls = cb('re:1', 700);
cb('pe', 700); cb('ef:subject', 700); msg(700, 'موضوع اصلاح‌شده');
calls = cb('ps', 700);
ok(C.getReport_(1).status === 'pending' && C.getReport_(1).subject === 'موضوع اصلاح‌شده', 'اصلاح گزارش ردشده در زمان قفل آزاد است');

// ---------- اطلاع به همکاران ----------
calls = cb('A:qn', 500);
ok(/🔐 اطلاعیه ارسال گزارش/.test(texts(calls)) && kbData(calls).some(x => x.startsWith('A:qS:l=🎯 فقط نقش‌های بسته (1 نفر)')) && kbData(calls).some(x => x.startsWith('A:qS:a=👥 همه همکاران فعال (3 نفر)')), 'اطلاع: پیش‌نمایش + گیرندگان');
calls = cb('A:qS:l', 500);
const job = JSON.parse(env.props.bc_job || env.props[Object.keys(env.props).find(k => /bc/i.test(k))] || 'null');
ok(job && job.ids.join() === '700' && /مسئول نسرا برادر/.test(job.text), 'صف پیام فقط برای نقش بسته');
const nb = env.tgCalls.length; C.processBroadcastQueue();
const sent = env.tgCalls.slice(nb).filter(c => c.method === 'sendMessage' && c.p.chat_id == 700);
ok(sent.length === 1 && sent[0].p.reply_markup.keyboard, 'پیام رسید + منوی تازه');

// ---------- /status ----------
calls = msg(500, '/status');
ok(/🔒 ارسال گزارش: ⛔️ بسته برای 1 نقش \(مسئول نسرا برادر\) — باز شدن خودکار/.test(texts(calls)) && /نسخه ۱۴/.test(texts(calls)), '/status: سطر قفل و نسخه');

// ---------- باز شدن خودکار ----------
const L = JSON.parse(C.getSetting_('submit_lock')); L.until = today; C.setSetting_('submit_lock', JSON.stringify(L), '');
calls = msg(700, '📝 ارسال گزارش');
ok(C.getSession_(700, 700).state === 'form:photos', 'رسیدن روز باز شدن ← ارسال باز');
C.clearSession_(700, 700);
ok(/باز برای همه/.test(texts(cb('A:ql', 500))), 'پنل: باز');

// ---------- بستن برای همه / باز کردن برای همه ----------
cb('A:qa', 500);
ok(JSON.parse(C.getSetting_('submit_lock')).roles.sort().join() === '1,2,3,4,6', 'بستن برای همه (بدون فضای مجازی)');
ok(/بسته است/.test(texts(msg(701, '📝 ارسال گزارش'))), 'خواهر هم بسته');
cb('A:qo', 500);
ok(!C.getSetting_('submit_lock'), 'باز کردن برای همه ← حذف تنظیم');

// ---------- امکانات هر نقش ----------
calls = cb('A:qp', 500);
ok(kbData(calls).some(x => x.startsWith('A:qr:0=مسئول فضای مجازی (⛔️ 1 بسته)')), 'فهرست نقش‌ها با تعداد بسته');
calls = cb('A:qr:4', 500);
ok(kbData(calls).includes('A:qf:4:5=✅ 🖥 درخواست کلاس'), 'امکانات نقش');
cb('A:qf:4:5', 500); cb('A:qf:4:0', 500);
ok(JSON.parse(C.getSetting_('role_perms'))['4'].sort().join() === 'report,sky', 'ذخیره امکانات بسته');
calls = msg(700, '/start');
let m = menuOf(calls);
ok(m && m.indexOf(C.MENU.SKYROOM) === -1 && m.indexOf(C.MENU.NEW_REPORT) === -1 && m.indexOf(C.MENU.MY_REPORTS) !== -1, 'منوی برادر بدون اسکای روم و ارسال: ' + m);
calls = msg(700, C.MENU.SKYROOM);
ok(/«🖥 درخواست کلاس» برای نقش شما فعال نیست/.test(texts(calls)), 'دکمه منوی قدیمی ← پیام');
calls = cb('sk:new', 700);
ok(/فعال نیست/.test(texts(calls)) && calls.some(c => c.method === 'answerCallbackQuery'), 'دکمه پیام قدیمی ← پیام');
calls = msg(700, C.MENU.NEW_REPORT);
ok(/ارسال گزارش برای نقش شما \(«مسئول نسرا برادر»\) فعال نیست/.test(texts(calls)), 'ارسال گزارش بسته ← پیام نقش');
// فضای مجازی ← ارسال باز
calls = cb('A:qf:0:0', 500);
ok(/فقط در «👥 تجمیعی»/.test(texts(calls)), 'هشدار تجمیعی برای فضای مجازی');
ok(menuOf(msg(702, '/start')).indexOf(C.MENU.NEW_REPORT) !== -1, 'فضای مجازی حالا ارسال گزارش دارد');
cb('A:qz:4', 500); cb('A:qz:0', 500);
ok(JSON.parse(C.getSetting_('role_perms'))['0'].join() === 'report' && JSON.parse(C.getSetting_('role_perms'))['4'].length === 0, 'تنظیم اولیه برگشت');
ok(menuOf(msg(700, '/start')).length === 6, 'منوی کامل برادر');

ok(errs().length === 0, 'خطای ثبت‌شده: ' + errs().join(' | '));
console.log('scenario_access: ' + pass + '/' + (pass + fail));
if (fail) process.exit(1);
