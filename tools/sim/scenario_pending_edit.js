// سناریو: بعد از «✅ ارسال برای بررسی» ← همان پیام پیش‌نمایش «در انتظار بررسی» + ✏️ ویرایش گزارش / 🗑 حذف گزارش
// ← ویرایش (نسخه قبلی تا ارسال دوباره می‌ماند؛ پیام‌های کهنه گروه پاک) ← دکمه کهنه گروه بی‌اثر ← حذف (از گروه هم) ← بعد از تصمیم ادمین دکمه‌ها برداشته می‌شوند
// ← «❌ انصراف» پیام قدیمی بعد از ارسال ← فقط هشدار (منو و «لغو شد» نمی‌آید)
const { makeEnv } = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', { telegram_id: '500', full_name: 'ادمین', role: 'superadmin', is_active: '1', added_at: 'x' });
C.appendRow_('Users', { user_id: '1', telegram_id: '700', phone: '0913', full_name: 'همکار', city_id: '29', role: 'employee', status: 'approved', position: 'مسئول نسرا خواهر' });
C.appendRow_('Users', { user_id: '2', telegram_id: '701', phone: '0914', full_name: 'همکار دو', city_id: '29', role: 'employee', status: 'approved', position: 'مسئول نسرا برادر' });
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', '');
C.bustCache_();
const G = -100500, PM = 77; // PM = شماره پیام پیش‌نمایش در چت همکار
let uid = 1, mid = 1, pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
function post(u) { u.update_id = uid++; C.doPost({ parameter: { key: 'K' }, postData: { contents: JSON.stringify(u) } }); }
function msg(text, extra) { post({ message: Object.assign({ message_id: mid++, from: { id: 700, first_name: 'x' }, chat: { id: 700, type: 'private' }, date: 1 }, text === null ? {} : { text }, extra || {}) }); }
function cb(data, from, chat, msgId) { const n = env.tgCalls.length; post({ callback_query: { id: 'c' + uid, from: { id: from || 700, first_name: 'علی' }, data, message: { message_id: msgId || PM, chat: { id: chat || from || 700, type: chat ? 'supergroup' : 'private' } } } }); return env.tgCalls.slice(n); }
const answer = calls => { const a = calls.filter(c => c.method === 'answerCallbackQuery').pop(); return a ? a.p.text : ''; };
const kbOf = c => c && c.p.reply_markup && c.p.reply_markup.inline_keyboard ? c.p.reply_markup.inline_keyboard.flat().map(b => b.callback_data) : [];
const errs = () => env.sheets.Logs.data.filter(r => r[1] === 'error').map(r => r.slice(2, 4).join(':'));
const R = rid => C.getReport_(rid);
const editOf = (calls, chat, id) => calls.filter(c => (c.method === 'editMessageText' || c.method === 'editMessageReplyMarkup') && c.p.chat_id == chat && c.p.message_id === id).pop();
function fill(t) {
  delete env.cache.rl_700; C.clearSession_(700, 700); msg('📝 ارسال گزارش');
  msg(null, { photo: [{ file_id: 'f' + mid, file_unique_id: 'u' + mid }] }); cb('pd'); cb('ag:1'); cb('cu:3'); cb('sb:2'); cb('tn'); msg('حامد کمال'); msg('موضوع ' + t);
}
const lastRid = () => Math.max(...C.readTable_('Reports').map(r => +r.report_id));

// ---------- ارسال ← دکمه‌های ویرایش / حذف روی همان پیام ----------
fill('یک');
let calls = cb('ps');
const r1 = lastRid();
let e = editOf(calls, 700, PM);
ok(e && e.p.text.startsWith('📨 گزارش شماره ' + r1 + ' — در انتظار بررسی ادمین') && kbOf(e).join(',') === `ue:${r1},ud:${r1}`, 'پیام پیش‌نمایش ← «در انتظار» + ✏️ / 🗑:\n' + (e && e.p.text));
ok(calls.some(c => c.method === 'sendMessage' && c.p.chat_id == 700 && c.p.text === C.TXT.REPORT_SENT), 'پیام «ثبت شد» با منو');
ok(+R(r1).notice_msg_id === PM, 'شماره پیام ذخیره شد');

// انصراف پیام قدیمی (فرم بسته است)
calls = cb('cx', 700, 0, 55);
ok(/پیام قدیمی است/.test(answer(calls)) && !calls.some(c => c.method === 'sendMessage') && editOf(calls, 700, 55), '«انصراف» قدیمی ← فقط هشدار و برداشتن دکمه‌ها');
calls = cb('pe', 700, 0, 56);
ok(/دیگر فعال نیست/.test(answer(calls)) && editOf(calls, 700, 56), '«ویرایش» قدیمی ← هشدار + برداشتن دکمه‌ها');

// همکار دیگر
calls = cb('ud:' + r1, 701);
ok(answer(calls) === C.TXT.NO_ACCESS, 'همکار دیگر نمی‌تواند حذف کند');

// ---------- حذف ← انصراف ----------
calls = cb('ud:' + r1);
e = editOf(calls, 700, PM);
ok(e && /کاملاً حذف شود/.test(e.p.text) && kbOf(e).join(',') === `uy:${r1},un:${r1}`, 'پرسش حذف');
calls = cb('un:' + r1);
ok(kbOf(editOf(calls, 700, PM)).join(',') === `ue:${r1},ud:${r1}` && R(r1).status === 'pending', 'انصراف از حذف');

// ---------- ویرایش ----------
const oldInfo = +R(r1).review_info_id, oldAlbum = JSON.parse(R(r1).review_album_ids);
calls = cb('ue:' + r1);
ok(calls.some(c => c.p.chat_id == 700 && /ویرایش گزارش شماره/.test(c.p.text || '')) && calls.some(c => c.p.chat_id == 700 && c.p.text === C.TXT.PREVIEW_TITLE), 'ویرایش ← پیش‌نمایش با داده‌های قبلی');
ok(R(r1).status === 'pending' && +R(r1).review_info_id === oldInfo, 'تا ارسال دوباره، نسخه قبلی در گروه می‌ماند');
cb('pe', 700, 0, 90); cb('ef:subject', 700, 0, 90); msg('موضوع ویرایش‌شده');
calls = cb('ps', 700, 0, 91);
let rep = R(r1);
ok(lastRid() === r1 && rep.subject === 'موضوع ویرایش‌شده' && rep.status === 'pending' && +rep.resubmit_count === 0, 'همان ردیف، موضوع تازه، شمارنده ارسال مجدد بدون تغییر');
ok(calls.some(c => c.method === 'deleteMessage' && c.p.chat_id == G && c.p.message_id === oldInfo) && oldAlbum.every(id => calls.some(c => c.method === 'deleteMessage' && c.p.message_id === id)), 'پیام‌های نسخه قبلی از گروه پاک شد');
ok(+rep.review_info_id !== oldInfo && calls.some(c => c.method === 'sendMessage' && c.p.chat_id == G && /✏️ نسخه ویرایش‌شده توسط همکار/.test(c.p.text)), 'نسخه تازه در گروه با یادداشت «ویرایش‌شده»');
ok(editOf(calls, 700, PM) && kbOf(editOf(calls, 700, PM)).length === 0, 'دکمه‌های پیام قبلی همکار برداشته شد');
ok(kbOf(editOf(calls, 700, 91)).join(',') === `ue:${r1},ud:${r1}` && +rep.notice_msg_id === 91, 'پیام تازه با ✏️ / 🗑');

// دکمه کهنه گروه
calls = cb('ok:' + r1, 500, G, oldInfo);
ok(/پیام قدیمی است/.test(answer(calls)) && R(r1).status === 'pending', 'تایید روی پیام کهنه گروه ← بی‌اثر');

// ویرایش و انصراف
cb('ue:' + r1, 700, 0, 91);
calls = cb('cx', 700, 0, 92);
ok(calls.some(c => c.p.chat_id == 700 && /ویرایش لغو شد؛ نسخه قبلی گزارش شماره/.test(c.p.text || '')) && R(r1).subject === 'موضوع ویرایش‌شده', 'انصراف از ویرایش ← نسخه قبلی می‌ماند');

// ---------- تصمیم ادمین ← دکمه‌ها برداشته می‌شوند ----------
calls = cb('ok:' + r1, 500, G, +R(r1).review_info_id);
ok(R(r1).status === 'approved' && calls.some(c => c.method === 'editMessageReplyMarkup' && c.p.chat_id == 700 && c.p.message_id === 91), 'تایید ← دکمه‌های ✏️ / 🗑 همکار برداشته شد');
calls = cb('ue:' + r1, 700, 0, 91);
ok(/تایید و منتشر شده/.test(answer(calls)), 'ویرایش بعد از تایید ← هشدار');
// ویرایش نیمه‌کاره و تصمیم ادمین در همان فاصله
fill('دو'); cb('ps', 700, 0, 93);
const r2 = lastRid();
cb('ue:' + r2, 700, 0, 93);
cb('rj:' + r2, 500, G, +R(r2).review_info_id); cb('rs:' + r2 + ':0', 500, G, +R(r2).review_info_id); cb('rd:' + r2, 500, G, +R(r2).review_info_id);
calls = cb('ps', 700, 0, 94);
ok(R(r2).status === 'rejected' && calls.some(c => /ویرایش ثبت نشد/.test(c.p.text || '')), 'ادمین وسط ویرایش رد کرد ← ویرایش ثبت نشد');

// ---------- حذف ----------
fill('سه'); cb('ps', 700, 0, 95);
const r3 = lastRid(), info3 = +R(r3).review_info_id;
cb('ud:' + r3, 700, 0, 95);
calls = cb('uy:' + r3, 700, 0, 95);
ok(R(r3).status === 'deleted' && calls.some(c => c.method === 'deleteMessage' && c.p.chat_id == G && c.p.message_id === info3), 'حذف ← وضعیت deleted + برداشتن از گروه');
e = editOf(calls, 700, 95);
ok(e && /حذف شد/.test(e.p.text) && kbOf(e).length === 0, 'پیام همکار: حذف شد');
calls = cb('ok:' + r3, 500, G, info3);
ok(R(r3).status === 'deleted', 'ادمین دیگر نمی‌تواند گزارش حذف‌شده را تایید کند');
calls = cb('ue:' + r3, 700, 0, 95);
ok(/حذف شده/.test(answer(calls)), 'ویرایش گزارش حذف‌شده ← هشدار');
// حذف ناموفق پیام گروه ← پیام بی‌دکمه
fill('چهار'); cb('ps', 700, 0, 96);
const r4 = lastRid(), info4 = +R(r4).review_info_id;
env.tgResult.failMethods.deleteMessage = true;
cb('ud:' + r4, 700, 0, 96); calls = cb('uy:' + r4, 700, 0, 96);
delete env.tgResult.failMethods.deleteMessage;
e = editOf(calls, G, info4);
ok(e && /همکار این گزارش را پیش از بررسی حذف کرد/.test(e.p.text) && kbOf(e).length === 0, 'پاک نشد ← پیام گروه بی‌دکمه با توضیح');

ok(errs().filter(x => !/deleteMessage/.test(x)).length === 0, 'خطای ثبت‌شده: ' + errs().join(' | '));
console.log('scenario_pending_edit: ' + pass + '/' + (pass + fail));
if (fail) process.exit(1);
