// سناریو (نسخه ۹): تاپیک‌های گروه ادمین‌ها — /topic در هر تاپیک ← دکمه بخش ← گزارش‌ها/عضویت در تاپیک خودشان، پاسخ‌ها در همان تاپیک،
// تاپیک پاک‌شده ← تاپیک اصلی، ارتقای گروه به سوپرگروه ← آیدی تازه
const { makeEnv } = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', { telegram_id: '500', full_name: 'ادمین', role: 'superadmin', is_active: '1', added_at: 'x' });
C.appendRow_('Users', { user_id: '1', telegram_id: '700', phone: '0913', full_name: 'همکار', city_id: '29', role: 'employee', status: 'approved', position: 'مسئول نسرا خواهر' });
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', '');
C.bustCache_();
const G = -100500;
let uid = 1, mid = 100, pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
function post(u) { u.update_id = uid++; C.doPost({ parameter: { key: 'K' }, postData: { contents: JSON.stringify(u) } }); }
function gmsg(text, thread, from) {
  post({ message: Object.assign({ message_id: mid++, from: { id: from || 500, first_name: 'x' }, chat: { id: G, type: 'supergroup', is_forum: true }, date: 1, text },
    thread ? { is_topic_message: true, message_thread_id: thread } : {}) });
}
function gcb(data, thread, msgId, from) {
  post({ callback_query: { id: 'c' + uid, from: { id: from || 500 }, data, message: Object.assign({ message_id: msgId || 9, chat: { id: G, type: 'supergroup', is_forum: true } },
    thread ? { is_topic_message: true, message_thread_id: thread } : {}) } });
}
function pmsg(text, extra) { post({ message: Object.assign({ message_id: mid++, from: { id: 700, first_name: 'x' }, chat: { id: 700, type: 'private' }, date: 1 }, text === null ? {} : { text }, extra || {}) }); }
function pcb(data) { post({ callback_query: { id: 'c' + uid, from: { id: 700 }, data, message: { message_id: 9, chat: { id: 700, type: 'private' } } } }); }
const since = n => env.tgCalls.slice(n);
const toGroup = calls => calls.filter(c => String(c.p.chat_id) === String(C.getSettingNum_('review_group_id')) && /^send/.test(c.method));

// ---------- /topic در تاپیک ۵۵ ← دکمه بررسی گزارش‌ها ----------
let n = env.tgCalls.length; gmsg('/topic', 55);
let r = toGroup(since(n))[0];
ok(r && r.p.message_thread_id === 55 && /همین‌جا/.test(r.p.text) && r.p.reply_markup.inline_keyboard.flat().map(b => b.callback_data).join(',') === 'gt:review,gt:join,gt:sky', '/topic ← پاسخ در همان تاپیک با سه دکمه');
n = env.tgCalls.length; gcb('gt:review', 55, r ? 9 : 9);
ok(C.getSetting_('topic_review') === '55' && since(n).some(c => c.method === 'editMessageText' && /همین تاپیک/.test(c.p.text)), 'بررسی گزارش‌ها ← تاپیک ۵۵');
gmsg('/topic', 66); gcb('gt:join', 66); gmsg('/topic', 77); gcb('gt:sky', 77);
ok(C.groupThread_('join') === 66 && C.groupThread_('sky') === 77, 'عضویت ← ۶۶ ، اسکای روم ← ۷۷');
n = env.tgCalls.length; gmsg('/topic'); gcb('gt:sky');
ok(C.groupThread_('sky') === 0 && toGroup(since(n)).every(c => !('message_thread_id' in c.p)), 'در تاپیک اصلی ← اسکای روم به تاپیک اصلی برگشت');
gmsg('/topic', 77); gcb('gt:sky', 77);
n = env.tgCalls.length; gmsg('/topic', 55, 700); gcb('gt:join', 55, 9, 700);
ok(C.groupThread_('join') === 66 && /دسترسی|اجازه/.test(JSON.stringify(since(n))), 'غیرادمین نمی‌تواند تاپیک را عوض کند');

// ---------- /status ----------
n = env.tgCalls.length; post({ message: { message_id: mid++, from: { id: 500 }, chat: { id: 500, type: 'private' }, date: 1, text: '/status' } });
const stt = since(n).map(c => c.p.text || '').join('\n');
ok(stt.includes('📝 بررسی گزارش‌ها و یادآوری‌ها ← تاپیک #55') && stt.includes('👤 درخواست‌های عضویت ← تاپیک #66') && stt.includes('🖥 درخواست‌های کلاس آنلاین ← تاپیک #77'), '/status نقشه تاپیک‌ها:\n' + stt.slice(-300));

// ---------- گزارش ← تاپیک ۵۵ ؛ تایید در همان تاپیک ----------
delete env.cache.rl_700; pmsg('📝 ارسال گزارش'); pmsg(null, { photo: [{ file_id: 'f1', file_unique_id: 'u1' }] }); pcb('pd');
pcb('ag:4'); pcb('dq:0');
const te = (() => { for (let i = env.tgCalls.length - 1; i >= 0; i--) { const k = env.tgCalls[i].p.reply_markup; if (k && k.inline_keyboard) { const b = k.inline_keyboard.flat().find(x => /^te:/.test(x.callback_data)); if (b) return b.callback_data; } } return 'tn'; })();
if (te === 'tn') { pcb('tn'); pmsg('حامد کمال'); } else pcb(te);
pmsg('تبیین بیانیه'); pcb('sb:0'); pcb('ak:0');
n = env.tgCalls.length; pcb('ps');
const rv = toGroup(since(n));
ok(rv.length >= 2 && rv.every(c => c.p.message_thread_id === 55), 'آلبوم و پیام بررسی در تاپیک ۵۵: ' + rv.map(c => c.method + '#' + c.p.message_thread_id).join(' '));
const rid = Math.max(...C.readTable_('Reports').map(x => +x.report_id)), rep = C.getReport_(rid);
n = env.tgCalls.length; gcb('rj:' + rid, 55, +rep.review_info_id);
const after = toGroup(since(n));
ok(after.length === 0 || after.every(c => c.p.message_thread_id === 55), 'پاسخ دکمه‌های بررسی در همان تاپیک: ' + after.map(c => c.method + '#' + c.p.message_thread_id).join(' '));

// ---------- عضویت ← تاپیک ۶۶ ----------
C.appendRow_('Users', { user_id: '2', telegram_id: '800', phone: '0914', full_name: 'تازه', city_id: '5', role: 'employee', status: 'pending', position: 'مسئول نسرا برادر' });
C.bustCache_(); n = env.tgCalls.length; C.setTgContext_(null); C.submitRegistration_(800, 800);
const rg = toGroup(since(n));
ok(rg.length === 1 && rg[0].p.message_thread_id === 66 && /درخواست ثبت‌نام/.test(rg[0].p.text), 'درخواست عضویت در تاپیک ۶۶');

// ---------- تاپیک پاک‌شده ← تاپیک اصلی و فراموش شدن ----------
env.tgResult.failIf = (m, p) => (p.message_thread_id === 66 ? { ok: false, description: 'Bad Request: message thread not found' } : null);
C.updateUser_(2, 800, { status: 'pending' }); n = env.tgCalls.length; C.submitRegistration_(800, 800);
const rg2 = toGroup(since(n));
ok(rg2.length === 2 && rg2[0].p.message_thread_id === 66 && !('message_thread_id' in rg2[1].p) && C.groupThread_('join') === 0, 'تاپیک ۶۶ پاک شده ← تاپیک اصلی و تنظیمش صفر شد: ' + rg2.map(c => c.p.message_thread_id).join(','));
env.tgResult.failIf = null;

// ---------- ارتقای گروه به سوپرگروه ----------
env.tgResult.failIf = (m, p) => (String(p.chat_id) === String(G) ? { ok: false, description: 'Bad Request: group chat was upgraded to a supergroup chat', parameters: { migrate_to_chat_id: -1009999 } } : null);
n = env.tgCalls.length; C.tgSend_(G, 'آزمایش', null, C.groupThread_('review'));
ok(C.getSettingNum_('review_group_id') === -1009999 && since(n).pop().p.chat_id === -1009999, 'ارسال به گروه ارتقایافته ← آیدی تازه ذخیره و دوباره فرستاده شد');
n = env.tgCalls.length; C.tgCall_('editMessageText', { chat_id: G, message_id: 3, text: 'x' });
ok(since(n).length === 1 && since(n)[0].p.chat_id === G, 'ویرایش پیام قدیمی ← بدون تلاش در گروه تازه (شاید پیام دیگری باشد)');
env.tgResult.failIf = null;
post({ message: { message_id: mid++, from: { id: 500 }, chat: { id: -1009999, type: 'group' }, date: 1, migrate_to_chat_id: -1008888 } });
ok(C.getSettingNum_('review_group_id') === -1008888, 'پیام سرویس migrate_to_chat_id ← آیدی تازه');

const errs = env.sheets.Logs.data.filter(x => x[1] === 'error' && x[2] !== 'telegram:editMessageText').map(x => x.slice(2, 4).join(':'));
ok(errs.length === 0, 'بدون خطا: ' + errs.join(' ; '));
console.log('scenario_topics: ' + pass + '/' + (pass + fail));
