// سناریو: «🎯 حدانتظار من» — دکمه در منوی همه همکاران ← دو دکمه «۱ ماهه» / «۳ ماهه» ← حد انتظار بخش خود (برادر/خواهر از نقش)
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

const lastKb = (calls, id) => { const k = calls.filter(c => c.p.chat_id == id && c.p.reply_markup && c.p.reply_markup.inline_keyboard).pop(); return k ? k.p.reply_markup.inline_keyboard.flat().map(b => b.callback_data + '=' + b.text) : []; };
const answerOf = calls => { const a = calls.filter(c => c.method === 'answerCallbackQuery').pop(); return a ? (a.p.text || '') : null; };
function cbMsg(from, data, text) { post({ callback_query: { id: 'c' + uid, from: { id: from }, data, message: { message_id: 9, text, chat: { id: from, type: 'private' } } } }); }

// برادر: دکمه منو ← دو دکمه بازه
n = env.tgCalls.length; msg(701, T); let t = textTo(since(n), 701);
ok(t === '🎯 حدانتظار من\nبازه را انتخاب کنید:' && lastKb(since(n), 701).join('|') === 'mt:1=۱ ماهه|mt:3=۳ ماهه', 'دو دکمه ۱ ماهه و ۳ ماهه: ' + t + ' ' + lastKb(since(n), 701));
n = env.tgCalls.length; cb(701, 'mt:1'); t = textTo(since(n), 701);
ok(since(n).some(c => c.method === 'editMessageText') && t.startsWith('🎯 حدانتظار من — برادران\n📍 ناحیه: نجف آباد') && t.includes('🏠 تعداد حوزه‌های برادر: 8'), 'همان پیام ویرایش شد (۱ ماهه):\n' + t);
ok(t.includes('🏫 آموزش حضوری: (کلاس‌ها و نشست‌های حضوری + توانمندسازی حضوری)\n   ۱ ماهه: 248 نفر') && t.includes('   ۱ ماهه: 24 مورد') && !t.includes('۳ ماهه:') && !t.includes('خواهران'), 'اعداد ۱ ماهه برادر');
ok(lastKb(since(n), 701).join('|') === 'mt:1=✅ ۱ ماهه|mt:3=۳ ماهه' && answerOf(since(n)) !== null, 'تیک روی ۱ ماهه + پاسخ کال‌بک');
const shown = t;
n = env.tgCalls.length; cbMsg(701, 'mt:1', shown);
ok(!since(n).some(c => c.method === 'editMessageText' || c.method === 'sendMessage') && /همین است/.test(answerOf(since(n))), 'همان بازه دوباره ← فقط پیام کوتاه');
n = env.tgCalls.length; cb(701, 'mt:3'); t = textTo(since(n), 701);
ok(t.includes('   ۳ ماهه: 744 نفر') && t.includes('   ۳ ماهه: 5,208 نفر') && t.includes('   ۳ ماهه: 72 مورد') && lastKb(since(n), 701).includes('mt:3=✅ ۳ ماهه'), '۳ ماهه برادر');
// خواهر
n = env.tgCalls.length; cb(702, 'mt:1'); t = textTo(since(n), 702);
ok(t.includes('— خواهران') && t.includes('حوزه‌های خواهر: 6') && t.includes('   ۱ ماهه: 1,302 نفر'), 'خواهر:\n' + t);
// فضای مجازی
n = env.tgCalls.length; cb(703, 'mt:3'); t = textTo(since(n), 703);
ok(t.includes('👨 برادران') && t.includes('👩 خواهران') && t.includes('   ۳ ماهه: 3,906 نفر'), 'فضای مجازی: هر دو بخش');
// دکمه نامعتبر
n = env.tgCalls.length; cb(701, 'mt:2'); ok(/فعال نیست/.test(answerOf(since(n))), 'بازه نامعتبر رد شد');
// بدون نقش ← نقش ← دو دکمه بازه
n = env.tgCalls.length; msg(704, T); t = textTo(since(n), 704);
ok(/نقش خود را/.test(t) && C.getSession_(704, 704).state === 'role:ask', 'بدون نقش ← پرسش نقش');
n = env.tgCalls.length; cb(704, 'po:2'); m = menuOf(since(n));
ok(lastKb(since(n), 704).join('|') === 'mt:1=۱ ماهه|mt:3=۳ ماهه' && m && m.includes('🎯 حدانتظار من'), 'بعد از نقش ← دو دکمه بازه + منو');
n = env.tgCalls.length; cb(704, 'mt:1'); ok(textTo(since(n), 704).includes('🎯 حدانتظار من — خواهران'), 'حد انتظار خواهر');
// تغییر حوزه در شیت
const row = env.sheets.Cities.data.findIndex(x => String(x[0]) === '29'), col = C.SHEETS.Cities.indexOf('hoze_b');
env.sheets.Cities.data[row][col] = '10'; C.bustCache_();
n = env.tgCalls.length; cb(701, 'mt:3'); t = textTo(since(n), 701);
ok(t.includes('حوزه‌های برادر: 10') && t.includes('   ۳ ماهه: 930 نفر'), 'hoze_b = 10 ← حد انتظار تازه');
// ضرایب از Settings
C.setSetting_('card_coefs', '40,217,62,3', ''); C.bustCache_();
n = env.tgCalls.length; cb(701, 'mt:1'); t = textTo(since(n), 701);
ok(t.includes('   ۱ ماهه: 400 نفر'), 'card_coefs ← ضریب تازه');
// کاربر تاییدنشده
C.appendRow_('Users', { user_id: '9', telegram_id: '709', phone: '09139', full_name: 'منتظر', city_id: '29', role: 'employee', status: 'pending', position: 'مسئول نسرا برادر' }); C.bustCache_();
n = env.tgCalls.length; msg(709, T); t = textTo(since(n), 709);
ok(!t.includes('بازه را انتخاب کنید'), 'کاربر تاییدنشده دکمه بازه نمی‌گیرد');
n = env.tgCalls.length; cb(709, 'mt:1'); ok(!textTo(since(n), 709).includes('حدانتظار من —') && answerOf(since(n)) !== null, 'کاربر تاییدنشده حد انتظار نمی‌بیند');
ok(errs().length === 0, 'بدون خطا: ' + errs().join(' ; '));
console.log('scenario_target: ' + pass + '/' + (pass + fail));
