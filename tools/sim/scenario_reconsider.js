// سناریو: 🔄 تجدید نظر در گروه ادمین‌ها — تایید اشتباه ← پست از کانال حذف ← دوباره در انتظار ← رد با دلیل‌های تازه
// ← تجدید نظر رد ← دکمه «اصلاح و ارسال مجدد» همکار برداشته می‌شود ← تایید و انتشار دوباره ← تجدید نظر از کارت گزارش پنل ← حذف ناموفق از کانال
const { makeEnv } = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', { telegram_id: '500', full_name: 'ادمین', role: 'superadmin', is_active: '1', added_at: 'x' });
C.appendRow_('Users', { user_id: '1', telegram_id: '700', phone: '0913', full_name: 'همکار', city_id: '29', role: 'employee', status: 'approved', position: 'مسئول نسرا خواهر' });
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', '');
C.bustCache_();
const G = -100500;
let uid = 1, mid = 1, pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
function post(u) { u.update_id = uid++; C.doPost({ parameter: { key: 'K' }, postData: { contents: JSON.stringify(u) } }); }
function msg(text, extra) { post({ message: Object.assign({ message_id: mid++, from: { id: 700, first_name: 'x' }, chat: { id: 700, type: 'private' }, date: 1 }, text === null ? {} : { text }, extra || {}) }); }
function cb(data, from, chat, msgId) { post({ callback_query: { id: 'c' + uid, from: { id: from || 700, first_name: 'علی' }, data, message: { message_id: msgId || 9, chat: { id: chat || from || 700, type: chat ? 'supergroup' : 'private' } } } }); }
const since = n => env.tgCalls.slice(n);
const errs = () => env.sheets.Logs.data.filter(r => r[1] === 'error').map(r => r.slice(2, 4).join(':'));
const answer = calls => { const a = calls.filter(c => c.method === 'answerCallbackQuery').pop(); return a ? a.p.text : ''; };
const R = rid => C.getReport_(rid);
const iid = rid => +R(rid).review_info_id;
function gcb(data, rid, msgId) { const n = env.tgCalls.length; cb(data, 500, G, msgId || iid(rid)); return since(n); }
function lastInfo(calls, id) { return calls.filter(c => (c.method === 'editMessageText' || c.method === 'editMessageReplyMarkup') && c.p.chat_id == G && c.p.message_id === id).pop(); }
const kbOf = c => c && c.p.reply_markup ? c.p.reply_markup.inline_keyboard.flat().map(b => b.callback_data) : [];
function submit(t) {
  delete env.cache.rl_700; C.clearSession_(700, 700); msg('📝 ارسال گزارش');
  msg(null, { photo: [{ file_id: 'f' + mid, file_unique_id: 'u' + mid }] }); cb('pd'); cb('ag:1'); cb('cu:3'); cb('sb:2'); cb('tn'); msg('حامد کمال'); msg('موضوع ' + t);
  cb('ps');
  return Math.max(...C.readTable_('Reports').map(r => +r.report_id));
}

// ---------- دلیل‌های تازه رد ----------
ok(C.CFG.REJECT_REASONS.join('|') === 'نبود بنر و نماد نسرا در کلاس|دست‌کاری/فتوشاپ نماد نسرا|تعداد نفرات ثبت‌شده با نفرات حاضر در تصویر تطابق ندارد|کلاس مجازی فقط در بستر اسکای روم قابل قبول است|گزارش تکراری است|تصاویر ارسالی نیازمند اصلاح و بازنگری است|تصاویر گزارش گویای برگزاری کلاس سواد رسانه‌ای نمی‌باشد', 'هفت دلیل تازه');

// ---------- تایید (اشتباه) ----------
const r1 = submit('یک'), info1 = iid(r1);
let calls = gcb('ok:' + r1, r1);
const chIds = JSON.parse(R(r1).channel_message_ids);
ok(R(r1).status === 'approved' && chIds.length === 1, 'تایید و انتشار');
ok(kbOf(lastInfo(calls, info1)).join(',') === `sc:${r1}:1,sc:${r1}:2,sc:${r1}:3,sc:${r1}:4,sc:${r1}:5,rv:${r1}`, 'امتیاز + 🔄 تجدید نظر زیر پیام بررسی');
gcb('sc:' + r1 + ':4', r1);
ok(+R(r1).score === 4, 'امتیاز ۴');

// غیرادمین
let n = env.tgCalls.length; cb('rv:' + r1, 700, G, info1);
ok(answer(since(n)) === C.TXT.NO_ACCESS && R(r1).status === 'approved', 'غیرادمین نمی‌تواند تجدید نظر کند');

// ---------- 🔄 ← انصراف ----------
calls = gcb('rv:' + r1, r1);
ok(/پست این گزارش از کانال حذف می‌شود/.test(answer(calls)) && kbOf(lastInfo(calls, info1)).join(',') === `ry:${r1},rn:${r1}`, 'تجدید نظر ← پرسش تأیید (بله / انصراف)');
calls = gcb('rn:' + r1, r1);
ok(kbOf(lastInfo(calls, info1)).slice(-2).join(',') === `sc:${r1}:5,rv:${r1}` && R(r1).status === 'approved', 'انصراف ← همان دکمه‌ها، بدون تغییر');

// ---------- 🔄 ← بله ----------
gcb('rv:' + r1, r1); calls = gcb('ry:' + r1, r1);
let rep = R(r1);
ok(rep.status === 'pending' && rep.decided_by === '' && rep.score === '' && rep.channel_message_ids === '' && rep.publish_jalali === '', 'گزارش دوباره در انتظار؛ امتیاز و پست پاک شد');
ok(calls.some(c => c.method === 'deleteMessage' && c.p.chat_id == -100600 && c.p.message_id === chIds[0]), 'پست از کانال حذف شد');
let ed = lastInfo(calls, info1);
ok(ed && ed.p.text.includes('🔄 تجدید نظر — توسط علی (قبلاً: تایید‌شده؛ پست از کانال حذف شد)') && kbOf(ed).join(',') === `ok:${r1},rj:${r1},mn:${r1}`, 'پیام بررسی: یادداشت تجدید نظر + دکمه‌های اول:\n' + (ed && ed.p.text));
let toUser = calls.find(c => c.p.chat_id == 700);
ok(toUser && toUser.method === 'editMessageText' && /در حال بازبینی دوباره/.test(toUser.p.text) && /از کانال برداشته شد/.test(toUser.p.text), 'پیام قبلی همکار ← «در حال بازبینی دوباره»');
ok(/دوباره در انتظار بررسی/.test(answer(calls)), 'پاسخ دکمه');
ok(env.sheets.Logs.data.some(r => r[2] === 'reconsider'), 'ثبت در Logs');
calls = gcb('ry:' + r1, r1);
ok(/ممکن نیست/.test(answer(calls)) && kbOf(lastInfo(calls, info1)).join(',') === `ok:${r1},rj:${r1},mn:${r1}`, 'دکمه کهنه تجدید نظر ← هشدار و دکمه‌های بررسی');

// ---------- رد با دلیل تازه ----------
gcb('rj:' + r1, r1); gcb('rs:' + r1 + ':3', r1); gcb('rs:' + r1 + ':4', r1);
n = env.tgCalls.length; gcb('rd:' + r1, r1);
toUser = since(n).find(c => c.method === 'sendMessage' && c.p.chat_id == 700);
ok(R(r1).status === 'rejected' && toUser && toUser.p.text.includes('• کلاس مجازی فقط در بستر اسکای روم قابل قبول است\n• گزارش تکراری است') && toUser.p.reply_markup.inline_keyboard[0][0].callback_data === 're:' + r1, 'رد با دلیل‌های تازه ← همکار:\n' + (toUser && toUser.p.text));
ok(kbOf(lastInfo(since(n), info1)).pop() === 'rv:' + r1, 'بعد از رد هم دکمه تجدید نظر');

// ---------- تجدید نظر رد ← تایید ----------
gcb('rv:' + r1, r1); calls = gcb('ry:' + r1, r1);
toUser = calls.find(c => c.p.chat_id == 700);
ok(R(r1).status === 'pending' && !calls.some(c => c.method === 'deleteMessage'), 'تجدید نظر رد ← در انتظار، بدون حذف از کانال');
ok(toUser && toUser.method === 'editMessageText' && toUser.p.reply_markup && toUser.p.reply_markup.inline_keyboard.length === 0 && !/کانال/.test(toUser.p.text), 'دکمه «اصلاح و ارسال مجدد» همکار برداشته شد');
n = env.tgCalls.length; msg('x'); cb('re:' + r1);
ok(/قابل اصلاح نمی‌باشد/.test(answer(since(n))), 'همکار دیگر نمی‌تواند همان گزارش را «اصلاح و ارسال مجدد» کند');
calls = gcb('ok:' + r1, r1);
ok(R(r1).status === 'approved' && JSON.parse(R(r1).channel_message_ids)[0] !== chIds[0] && calls.some(c => c.p.chat_id == 700 && /تایید و در کانال منتشر شد/.test(c.p.text || '')), 'تایید دوباره ← انتشار تازه + پیام همکار');

// ---------- تجدید نظر از کارت گزارش در پنل + حذف ناموفق ----------
n = env.tgCalls.length; cb('A:r:' + r1, 500);
let card = since(n).filter(c => c.p.chat_id == 500 && c.p.reply_markup).pop();
ok(kbOf(card).includes('A:rz:' + r1), 'کارت گزارش: دکمه 🔄 تجدید نظر');
n = env.tgCalls.length; cb('A:rz:' + r1, 500);
ok(since(n).some(c => c.p.chat_id == 500 && /تجدید نظر گزارش/.test(c.p.text || '') && kbOf(c).includes('A:rZ:' + r1)), 'پنل: پرسش تأیید');
env.tgResult.failMethods.deleteMessage = true;
const oldInfo = iid(r1);
n = env.tgCalls.length; cb('A:rZ:' + r1, 500); calls = since(n);
delete env.tgResult.failMethods.deleteMessage;
ok(R(r1).status === 'pending' && iid(r1) !== oldInfo, 'از پنل ← پیام بررسی تازه در پایین گروه');
ok(calls.some(c => c.method === 'editMessageText' && c.p.message_id === oldInfo && /دوباره در پایین گروه فرستاده شد/.test(c.p.text)), 'پیام قبلی گروه بی‌دکمه شد');
ok(calls.some(c => c.p.chat_id == 500 && /نتوانست از کانال پاک کند/.test(c.p.text || '')), 'هشدار حذف ناموفق پست به ادمین');
ok(kbOf(calls.filter(c => c.method === 'sendMessage' && c.p.chat_id == G).pop()).join(',') === `ok:${r1},rj:${r1},mn:${r1}`, 'پیام تازه با دکمه‌های بررسی');
n = env.tgCalls.length; cb('A:r:' + r1, 500);
card = since(n).filter(c => c.p.chat_id == 500 && c.p.reply_markup).pop();
ok(!kbOf(card).includes('A:rz:' + r1), 'گزارش در انتظار ← دکمه تجدید نظر در کارت نیست');

// ---------- دکمه امتیاز کهنه (قبل از نصب این امکان) ← دکمه تجدید نظر اضافه می‌شود ----------
const r2 = submit('دو');
gcb('ok:' + r2, r2);
calls = gcb('sc:' + r2 + ':3', r2);
ok(kbOf(lastInfo(calls, iid(r2))).pop() === 'rv:' + r2, 'بعد از امتیاز هم دکمه تجدید نظر می‌ماند');

ok(errs().filter(e => !/deleteMessage/.test(e)).length === 0, 'خطای ثبت‌شده: ' + errs().join(' | '));
console.log('scenario_reconsider: ' + pass + '/' + (pass + fail));
if (fail) process.exit(1);
