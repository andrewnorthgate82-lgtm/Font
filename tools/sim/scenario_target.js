// سناریو: «🎯 حدانتظار من» — دکمه در منوی همه همکاران ← حد انتظار ۱ ماهه و ۳ ماهه بخش خود (برادر/خواهر از نقش)
// ← مسئول فضای مجازی هر دو بخش ← همکار بدون نقش: اول نقش پرسیده می‌شود ← تغییر hoze_b در برگه Cities ← عدد تازه
const { makeEnv } = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', { telegram_id: '500', full_name: 'ادمین', role: 'superadmin', is_active: '1', added_at: 'x' });
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', '');
const U = (id, tg, pos) => C.appendRow_('Users', { user_id: String(id), telegram_id: String(tg), phone: '0913' + id, full_name: 'همکار ' + id, city_id: '29', role: 'employee', status: 'approved', position: pos });
U(1, 701, 'فرمانده گردان برادر'); U(2, 702, 'مسئول نسرا خواهر'); U(3, 703, 'مسئول فضای مجازی'); U(4, 704, '');
C.bustCache_();
let uid = 1, mid = 1, pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
function post(u) { u.update_id = uid++; C.doPost({ parameter: { key: 'K' }, postData: { contents: JSON.stringify(u) } }); }
function msg(from, text) { post({ message: { message_id: mid++, from: { id: from, first_name: 'x' }, chat: { id: from, type: 'private' }, date: 1, text } }); }
function cb(from, data) { post({ callback_query: { id: 'c' + uid, from: { id: from }, data, message: { message_id: 9, chat: { id: from, type: 'private' } } } }); }
const since = n => env.tgCalls.slice(n);
const textTo = (calls, id) => calls.filter(c => c.p.chat_id == id && c.p.text).map(c => c.p.text).join('\n---\n');
const menuOf = calls => { const k = calls.filter(c => c.p.reply_markup && c.p.reply_markup.keyboard).pop(); return k ? k.p.reply_markup.keyboard.flat().map(b => b.text) : null; };
const errs = () => env.sheets.Logs.data.filter(r => r[1] === 'error').map(r => r.slice(2, 4).join(':'));
const T = C.MENU.MY_TARGET;

// منو
let n = env.tgCalls.length; msg(701, '/start'); let m = menuOf(since(n));
ok(m && m.includes('🎯 حدانتظار من') && m.includes('📝 ارسال گزارش'), 'منوی برادر: ' + m);
n = env.tgCalls.length; msg(703, '/start'); m = menuOf(since(n));
ok(m && m.includes('🎯 حدانتظار من') && !m.includes('📝 ارسال گزارش'), 'منوی فضای مجازی: ' + m);

// برادر
n = env.tgCalls.length; msg(701, T); let t = textTo(since(n), 701);
ok(t.startsWith('🎯 حدانتظار من — برادران') && t.includes('📍 ناحیه: نجف آباد') && t.includes('🏠 تعداد حوزه‌های برادر: 8'), 'سرتیتر برادر:\n' + t);
ok(t.includes('🏫 آموزش حضوری') && t.includes('۱ ماهه: 248 نفر  |  ۳ ماهه: 744 نفر') && t.includes('۱ ماهه: 24 مورد  |  ۳ ماهه: 72 مورد') && !t.includes('خواهران'), 'اعداد برادر');
// خواهر
n = env.tgCalls.length; msg(702, T); t = textTo(since(n), 702);
ok(t.includes('— خواهران') && t.includes('حوزه‌های خواهر: 6') && t.includes('۱ ماهه: 1,302 نفر  |  ۳ ماهه: 3,906 نفر'), 'خواهر:\n' + t);
// فضای مجازی
n = env.tgCalls.length; msg(703, T); t = textTo(since(n), 703);
ok(t.includes('👨 برادران') && t.includes('👩 خواهران'), 'فضای مجازی: هر دو بخش');
// بدون نقش ← نقش ← حد انتظار
n = env.tgCalls.length; msg(704, T); t = textTo(since(n), 704);
ok(/نقش خود را/.test(t) && C.getSession_(704, 704).state === 'role:ask', 'بدون نقش ← پرسش نقش');
n = env.tgCalls.length; cb(704, 'po:2'); t = textTo(since(n), 704); m = menuOf(since(n));
ok(t.includes('🎯 حدانتظار من — خواهران') && m && m.includes('🎯 حدانتظار من'), 'بعد از نقش ← حد انتظار خواهر + منو');
// تغییر حوزه در شیت
const row = env.sheets.Cities.data.findIndex(x => String(x[0]) === '29'), col = C.SHEETS.Cities.indexOf('hoze_b');
env.sheets.Cities.data[row][col] = '10'; C.bustCache_();
n = env.tgCalls.length; msg(701, T); t = textTo(since(n), 701);
ok(t.includes('حوزه‌های برادر: 10') && t.includes('۱ ماهه: 310 نفر  |  ۳ ماهه: 930 نفر'), 'hoze_b = 10 ← حد انتظار تازه');
// ضرایب از Settings
C.setSetting_('card_coefs', '40,217,62,3', ''); C.bustCache_();
n = env.tgCalls.length; msg(701, T); t = textTo(since(n), 701);
ok(t.includes('۱ ماهه: 400 نفر  |  ۳ ماهه: 1,200 نفر') && t.includes('آموزش حضوری 40'), 'card_coefs ← ضریب تازه');
// کاربر تاییدنشده
C.appendRow_('Users', { user_id: '9', telegram_id: '709', phone: '09139', full_name: 'منتظر', city_id: '29', role: 'employee', status: 'pending', position: 'مسئول نسرا برادر' }); C.bustCache_();
n = env.tgCalls.length; msg(709, T); t = textTo(since(n), 709);
ok(!t.includes('حدانتظار من —'), 'کاربر تاییدنشده حد انتظار نمی‌بیند');
ok(errs().length === 0, 'بدون خطا: ' + errs().join(' ; '));
console.log('scenario_target: ' + pass + '/' + (pass + fail));
