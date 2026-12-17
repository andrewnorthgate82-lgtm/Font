// سناریو (نسخه ۸ + ۹ بدون مدت/مکان/بستر): پنج نوع مخاطب ← فرم کامل هر نوع ← ارسال ← تایید در گروه ← کپشن کانال ؛ ویرایش نوع/مخاطب از پیش‌نمایش ؛ اصلاحیه گزارش قدیمی ؛ ویرایش پنل ؛ اکسل
const { makeEnv } = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', { telegram_id: '500', full_name: 'ادمین', role: 'superadmin', is_active: '1', added_at: 'x' });
C.appendRow_('Users', { user_id: '1', telegram_id: '700', phone: '0913', full_name: 'همکار', city_id: '29', role: 'employee', status: 'approved', position: 'مسئول نسرا خواهر' });
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', '');
C.bustCache_();
let uid = 1, mid = 1, pass = 0, fail = 0, n0 = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
function post(u) { u.update_id = uid++; C.doPost({ parameter: { key: 'K' }, postData: { contents: JSON.stringify(u) } }); }
function msg(text, extra) { post({ message: Object.assign({ message_id: mid++, from: { id: 700, first_name: 'x' }, chat: { id: 700, type: 'private' }, date: 1 }, text === null ? {} : { text }, extra || {}) }); }
function cb(data, from, chat, msgId) { post({ callback_query: { id: 'c' + uid, from: { id: from || 700 }, data, message: { message_id: msgId || (chat && /^(ok|rj|mn|rs|rd|rb|rm):/.test(data) ? +(C.getReport_(+data.split(':')[1]) || {}).review_info_id || 9 : 9), chat: { id: chat || from || 700, type: chat ? 'supergroup' : 'private' } } } }); }
const st = () => C.getSession_(700, 700);
function lastText() { for (let i = env.tgCalls.length - 1; i >= 0; i--) { const p = env.tgCalls[i].p; if (p.text && p.chat_id == 700 || (env.tgCalls[i].method === 'editMessageText' && p.text)) return p.text; } return ''; }
function kb() { for (let i = env.tgCalls.length - 1; i >= 0; i--) { const p = env.tgCalls[i].p; if (p.reply_markup && p.reply_markup.inline_keyboard && (p.chat_id == 700)) return p.reply_markup.inline_keyboard.flat().map(b => b.callback_data + '=' + b.text); } return []; }
function errs() { return env.sheets.Logs.data.filter(r => r[1] === 'error').map(r => r.slice(2, 4).join(':')); }
function start() { delete env.cache.rl_700; C.clearSession_(700, 700); msg('📝 ارسال گزارش'); msg(null, { photo: [{ file_id: 'f' + mid, file_unique_id: 'u' + mid }] }); cb('pd'); }
function approveLast() {
  const rid = Math.max(...C.readTable_('Reports').map(r => +r.report_id));
  const n = env.tgCalls.length; cb('ok:' + rid, 500, -100500);
  const pub = env.tgCalls.slice(n).find(c => (c.method === 'sendPhoto' || c.method === 'sendMediaGroup') && c.p.chat_id == -100600);
  return { rid, caption: pub ? (pub.p.caption || pub.p.media[0].caption) : '', rep: C.getReport_(rid) };
}

// ---------- قدم ۲: پنج نوع مخاطب ----------
start(); ok(/^قدم ۲ — /.test(lastText()) && kb().filter(x => x.startsWith('ag:')).join('|') === 'ag:0=عموم مردم|ag:1=ستاد ناحیه|ag:2=حوزه و پایگاه|ag:3=تجمعات میادین|ag:4=کنش مدرسان', 'قدم ۲ نوع مخاطب: ' + kb().join('|'));
cb('ag:0'); ok(/^قدم ۳ — /.test(lastText()) && kb().filter(x => x.startsWith('cu:')).join('|') === 'cu:0=حضوری|cu:1=مجازی|cu:2=تولیدات|cu:3=خلاقانه', 'عموم مردم ← چهار نوع: ' + kb().join('|'));
cb('bk'); cb('ag:3'); ok(/^قدم ۳ — مخاطب: #تجمعات_میادین/.test(lastText()) && kb().filter(x => x.startsWith('cu:')).join('|') === 'cu:0=حضوری|cu:1=خلاقانه', 'تجمعات میادین ← حضوری / خلاقانه: ' + kb().join('|'));

// ---------- حضوری (تجمعات میادین) ----------
cb('cu:0'); ok(/^قدم ۴ از ۹ — /.test(lastText()) && st().state === 'form:date', 'حضوری قدم ۴ از ۹ = تاریخ');
cb('dq:-1'); cb('th:18'); cb('tm:30'); ok(st().state === 'form:teacher', 'بعد از ساعت ← مدرس (بدون مدت)');
cb('tn'); msg('حامد کمال'); cb('sj:0'); msg('۴۰');
ok(/^قدم ۹ از ۹ — /.test(lastText()) && st().state === 'form:operation', 'بعد از تعداد ← قدم ۹ نام عملیات (بدون مکان)');
msg('بصیرت'); ok(st().state === 'form:preview', 'حضوری ← پیش‌نمایش');
cb('ps'); let a = approveLast();
ok(a.caption.startsWith('📅 تاریخ درج در کانال: ') && a.caption.includes('⭕️ نوع کلاس/ برنامه: #حضوری\n👥 نوع مخاطبین: #تجمعات_میادین\n📆 تاریخ برگزاری: ') &&
  a.caption.includes('⏰ ساعت برگزاری: 18:30\n👨‍🏫 مدرس یا سخنران: حامد کمال') && a.caption.endsWith('🚻 تعداد نفرات شرکت کننده: 40 نفر\n💢 نام عملیات: بصیرت') && !/مدت|مکان/.test(a.caption), 'کپشن حضوری:\n' + a.caption);
ok(a.rep.form_v === '3' && a.rep.class_sub === '' && a.rep.link === '' && a.rep.audience === 'تجمعات میادین' && a.rep.operation_name === 'بصیرت' && a.rep.place === '' && a.rep.duration_min === '', 'ردیف حضوری form_v=3، مخاطب تجمعات میادین، بدون مکان و مدت');

// ---------- مجازی (عموم مردم) ----------
start(); cb('ag:0'); cb('cu:1'); ok(st().state === 'form:date' && /^قدم ۴ از ۸ — /.test(lastText()), 'مجازی قدم ۴ از ۸ تاریخ');
cb('dq:0'); ok(st().state === 'form:teacher', 'مجازی بدون ساعت و مدت ← مدرس');
cb('tn'); msg('زهرا احمدی'); cb('sj:2'); msg('120');
ok(st().state === 'form:link' && /لینک برگزاری/.test(lastText()) && kb().includes('lk0=ندارد') && !kb().some(x => x.startsWith('pf:')), 'بعد از تعداد ← لینک (بدون بستر)');
msg('سلام'); ok(st().state === 'form:link' && /معتبر نیست/.test(lastText()), 'لینک نامعتبر رد شد');
msg('https://www.skyroom.online/ch/nasra/room1'); ok(st().state === 'form:preview', 'مجازی ← پیش‌نمایش');
cb('ps'); a = approveLast();
ok(a.caption.includes('⭕️ نوع کلاس: #مجازی\n👥 نوع مخاطبین: #عموم_مردم') && !a.caption.includes('بستر') && a.caption.endsWith('🚻 تعداد نفرات شرکت کننده: 120 نفر\n🔗 لینک برگزاری: https://www.skyroom.online/ch/nasra/room1'), 'کپشن مجازی:\n' + a.caption);
ok(a.rep.event_time === '' && a.rep.operation_name === '' && a.rep.audience === 'عموم مردم' && a.rep.place === '', 'ستون‌های مجازی');

// ---------- ستاد ناحیه ← توانمندسازی ----------
start(); cb('ag:1'); ok(st().data.class_type === 'توانمندسازی' && st().state === 'form:aud' && kb().filter(x => x.startsWith('au:')).length === 9 && kb().includes('au:0=مسئول فضای مجازی حوزه'), 'ستاد ناحیه ← ۹ مخاطب: ' + kb().join('|'));
cb('au:0'); ok(st().data.audience === 'مسئول فضای مجازی حوزه' && st().state === 'form:sub' && kb().filter(x => x.startsWith('sb:')).join('|') === 'sb:0=حضوری|sb:1=مجازی', 'مخاطبین ← حضوری/مجازی');
cb('sb:1'); ok(st().state === 'form:date', 'توانمندسازی ← تاریخ');
cb('dq:0'); cb('th:20'); cb('tm:00'); ok(st().state === 'form:subject', 'بعد از ساعت ← موضوع (بدون مدت)');
cb('sj:1'); cb('tn'); msg('حامد کمال'); msg('25');
ok(st().state === 'form:link', 'توانمندسازی مجازی ← لینک (بدون بستر)');
cb('lk0'); ok(st().state === 'form:preview', 'توانمندسازی مجازی ← پیش‌نمایش');
const pcE = env.tgCalls.filter(c => c.p.chat_id == 700 && (c.p.caption || (c.p.media && c.p.media[0].caption))).pop();
ok((pcE.p.caption || pcE.p.media[0].caption).includes('🏛 برگزار کننده: #ستاد_ناحیه\n👥 نوع مخاطب: #ارکان\n🎯 مخاطبین: مسئول فضای مجازی حوزه'), 'پیش‌نمایش: مسئول فضای مجازی حوزه ← #ارکان');
// تغییر حضوری/مجازی از پیش‌نمایش: فقط بخش‌های تازه پرسیده شود (بدون نام عملیات)
cb('pe'); ok(kb().some(x => x.startsWith('ef:target=')) && kb().some(x => x.startsWith('ef:aud=')) && kb().some(x => x.startsWith('ef:sub=')) && kb().some(x => x.startsWith('ef:link=')) && !kb().some(x => /^ef:(operation|class|audience)=/.test(x)), 'دکمه‌های ویرایش همین نوع: ' + kb().join(' '));
cb('ef:sub'); cb('sb:0'); ok(st().state === 'form:preview', 'به حضوری ← مستقیم پیش‌نمایش؛ مکان و نام عملیات پرسیده نمی‌شود');
// برگزار کننده عوض شد ← مخاطبِ ناسازگار دوباره پرسیده می‌شود
cb('pe'); cb('ef:target'); cb('ag:2'); ok(st().state === 'form:aud' && !st().data.audience && kb().filter(x => x.startsWith('au:')).length === 2, 'حوزه و پایگاه ← دو مخاطب: ' + kb().join('|'));
cb('au:1'); ok(st().state === 'form:preview', 'بقیه حفظ شد ← پیش‌نمایش');
cb('ps'); a = approveLast();
ok(a.caption.includes('⭕️ نوع کلاس/ برنامه: #توانمندسازی (حضوری)\n🏛 برگزار کننده: #حوزه_و_پایگاه\n👥 نوع مخاطب: #اعضا\n🎯 مخاطبین: اعضای دسته سایبری پایگاه\n') && !a.caption.includes('عملیات') && a.caption.includes('⏰ ساعت برگزاری: 20:00') && a.caption.endsWith('🚻 تعداد نفرات شرکت کننده: 25 نفر') && !/مکان|لینک|مدت/.test(a.caption), 'کپشن توانمندسازی (بدون مکان و لینک):\n' + a.caption);
ok(a.rep.class_type === 'توانمندسازی' && a.rep.class_sub === 'حضوری' && a.rep.link === '' && a.rep.operation_name === '' && a.rep.audience === 'اعضای دسته سایبری پایگاه', 'ردیف توانمندسازی');

// ---------- خلاقانه (عموم مردم) ----------
start(); cb('ag:0'); cb('cu:3'); ok(st().state === 'form:date' && /^قدم ۴ از ۸ — /.test(lastText()), 'خلاقانه قدم ۴ از ۸ = تاریخ انتشار');
cb('dq:-2'); cb('sj:3'); ok(st().state === 'form:sub' && kb().includes('sb:0=صداو سیما (انتشار کلیپ)') && kb().includes('sb:5=بروشور'), 'شش بستر انتشار: ' + kb().join(' '));
cb('sb:1'); ok(/تعداد بازدید/.test(lastText()), 'تعداد بازدید');
msg('۱۲٬۵۰۰'); ok(st().data.participants === 12500 && st().state === 'form:link', 'عدد با جداکننده فارسی ← لینک');
msg('https://instagram.com/p/xyz'); ok(st().state === 'form:preview', 'خلاقانه ← پیش‌نمایش');
cb('pe'); cb('ef:sub'); cb('sb:2'); ok(st().state === 'form:preview', 'بستر انتشار عوض شد ← مستقیم پیش‌نمایش');
cb('ps'); a = approveLast();
ok(a.caption.includes('⭕️ نوع فعالیت: #خلاقانه\n👥 نوع مخاطبین: #عموم_مردم') && a.caption.includes('📢 بستر انتشار: #بنر\n👁 تعداد بازدید: 12500\n🔗 لینک پست: https://instagram.com/p/xyz') && !a.caption.includes('مدرس'), 'کپشن خلاقانه:\n' + a.caption);

// ---------- تولیدات ----------
start(); cb('ag:0'); cb('cu:2'); ok(st().state === 'form:teacher' && /^قدم ۴ از ۶ — /.test(lastText()) && kb().some(x => /=حامد کمال$/.test(x)) && kb().includes('tn=➕ تولید کننده جدید'), 'فهرست مدرسان برای تولید کننده');
const te = kb().find(x => /=حامد کمال$/.test(x)).split('=')[0]; cb(te);
msg('سواد رسانه برای والدین'); ok(st().state === 'form:sub' && kb().includes('sb:0=کلیپ') && kb().includes('sb:6=پوستر'), 'نوع تولید: ' + kb().join(' '));
cb('sb:5'); ok(st().state === 'form:preview', 'تولیدات ← پیش‌نمایش (بدون تاریخ)');
cb('ps'); a = approveLast();
ok(a.caption.includes('⭕️ نوع فعالیت: #تولیدات\n👨‍🏫 تولید کننده: حامد کمال\n📄 موضوع محتوا: سواد رسانه برای والدین\n🎞 نوع محتوا: #موشن_گرافیک') && a.caption.includes('🗓 ماه: #'), 'کپشن تولیدات:\n' + a.caption);
ok(+a.rep.event_year > 1400 && a.rep.participants === '' && a.rep.audience === 'عموم مردم', 'تولیدات: تاریخ = روز ارسال، مخاطب عموم مردم');

// ---------- کنش مدرسان ----------
start(); cb('ag:4'); ok(st().data.class_type === 'کنش مدرسان' && st().state === 'form:date' && /^قدم ۳ از ۷ — /.test(lastText()), 'کنش مدرسان ← مستقیم تاریخ (قدم ۳ از ۷)');
cb('dq:0'); cb(te); msg('تبیین بیانیه گام دوم'); ok(st().state === 'form:sub' && kb().filter(x => x.startsWith('sb:')).join('|') === 'sb:0=تبلیغ|sb:1=پژوهش', 'کنش مدرس: تبلیغ/پژوهش');
cb('sb:0'); ok(st().state === 'form:act' && kb().filter(x => x.startsWith('ak:')).length === 6 && kb().includes('ak:1=نماز جمعه'), 'نوع کنش تبلیغ: ' + kb().join(' '));
cb('ak:1'); ok(st().state === 'form:preview', 'کنش مدرسان ← پیش‌نمایش');
cb('pe'); cb('ef:sub'); cb('sb:1'); ok(st().state === 'form:act' && kb().filter(x => x.startsWith('ak:')).join('|') === 'ak:0=جزوه|ak:1=پاورپوینت|ak:2=طرح درس', 'پژوهش ← نوع کنش دوباره');
cb('ak:2'); ok(st().state === 'form:preview', 'دوباره پیش‌نمایش');
cb('ps'); a = approveLast();
ok(a.caption.includes('⭕️ نوع فعالیت: #کنش_مدرسان\n📆 تاریخ: ') && a.caption.includes('👨‍🏫 مدرس: حامد کمال\n📄 موضوع: تبیین بیانیه گام دوم\n🎓 کنش مدرس: #پژوهش\n🔖 نوع کنش: #طرح_درس') && !a.caption.includes('مخاطب'), 'کپشن کنش مدرسان:\n' + a.caption);
ok(a.rep.place === 'طرح درس' && a.rep.audience === '' && a.rep.class_sub === '#پژوهش', 'ردیف کنش مدرسان (نوع کنش در place)');

// ---------- تغییر نوع از پیش‌نمایش: مجازی ← خلاقانه ----------
start(); cb('ag:0'); cb('cu:1'); cb('dq:0'); const te2 = kb().find(x => /=حامد کمال$/.test(x)).split('=')[0]; cb(te2); cb('sj:0'); msg('10'); cb('lk0');
ok(st().state === 'form:preview', 'مجازی آماده');
cb('pe'); cb('ef:class'); cb('cu:3'); ok(st().state === 'form:date', 'نوع عوض شد ← تاریخ انتشار (پاک شده بود)، موضوع حفظ شد');
cb('dq:0'); ok(st().state === 'form:sub', 'بستر انتشار');
cb('sb:4'); msg('800'); ok(st().state === 'form:link', 'لینک');
cb('lk0'); ok(st().state === 'form:preview', 'پیش‌نمایش');
const prevCap = env.tgCalls.filter(c => c.p.chat_id == 700 && (c.p.caption || (c.p.media && c.p.media[0].caption))).pop();
const pc = prevCap.p.caption || prevCap.p.media[0].caption;
ok(pc.includes('#خلاقانه') && pc.includes('#ایستگاه_سواد_رسانه') && !pc.includes('مدرس') && !pc.includes('مدت'), 'پیش‌نمایش فقط بخش‌های خلاقانه:\n' + pc);
// تغییر نوع مخاطب از پیش‌نمایش
cb('pe'); cb('ef:target'); ok(st().state === 'form:target', 'ویرایش نوع مخاطب');
cb('ag:0'); ok(st().state === 'form:preview' && st().data.class_type === 'خلاقانه', 'همان مخاطب ← بدون تغییر، پیش‌نمایش');
cb('pe'); cb('ef:target'); cb('ag:3'); ok(st().state === 'form:preview' && st().data.class_type === 'خلاقانه' && st().data.audience === 'تجمعات میادین', 'تجمعات میادین: خلاقانه سازگار ← همه حفظ شد');
cb('pe'); cb('ef:target'); cb('ag:1'); ok(st().state === 'form:aud' && st().data.class_type === 'توانمندسازی' && !st().data.class_sub && st().data.subject === 'سواد رسانه عمومی', 'ستاد ناحیه ← توانمندسازی، موضوع حفظ شد، مخاطبین پرسیده می‌شود');
n0 = env.tgCalls.length; cb('cu:0'); ok(st().state === 'form:aud' && /فعال نیست/.test(JSON.stringify(env.tgCalls.slice(n0))), 'دکمه نوع کلاس کهنه است');
cb('cx');

// ---------- فرم نیمه‌کاره پیش از نسخه ۹ روی قدم حذف‌شده ----------
start(); cb('ag:0'); cb('cu:1'); cb('dq:0'); cb(te2); cb('sj:0'); msg('15');
let ss = st(); ss.state = 'form:platform'; C.saveSession_(700, 700, ss);
n0 = env.tgCalls.length; cb('pf:1');
ok(st().state === 'form:link' && /برداشته شد/.test(JSON.stringify(env.tgCalls.slice(n0))), 'دکمه بستر قدیمی ← ادامه فرم از لینک: ' + st().state);
ss = st(); ss.state = 'form:duration'; C.saveSession_(700, 700, ss);
msg('۶۰'); ok(st().state === 'form:link', 'متن در قدم مدت قدیمی ← ادامه فرم از لینک');
cb('lk0'); ss = st(); ss.state = 'form:place'; C.saveSession_(700, 700, ss);
msg('مسجد'); ok(st().state === 'form:preview', 'همه کامل ← پیش‌نمایش');
cb('cx');

// ---------- دکمه کهنه ----------
let n = env.tgCalls.length; cb('ct:0'); ok(st().state !== 'form:class', 'دکمه نوع قدیمی (ct) اثری ندارد');
n = env.tgCalls.length; cb('sb:1'); const an = env.tgCalls.slice(n).find(c => c.method === 'answerCallbackQuery');
ok(an && /فعال نیست/.test(an.p.text), 'دکمه کهنه بعد از انصراف');

// ---------- اصلاحیه گزارش قدیمی (نسخه ۲، مجازی با بستر نوشتنی) ----------
const oldRid = C.createReport_({ submitter_telegram_id: 700, employee_name: 'همکار', city_id: 29, instructor_id: 1, instructor_name: 'حامد کمال', status: 'rejected',
  class_type: 'مجازی', operation_name: '', subject: 'قدیمی', event_jalali: '1405/08/01', event_gregorian: '2026-10-23', event_year: 1405, event_month: 8, event_day: 1,
  event_time: '20:00', duration_min: 60, participants: 30, audience: 'عموم', place: 'اسکای روم', link: '', form_v: '2', publish_jalali: '', published_caption: '', channel_message_ids: '[]',
  review_chat_id: '', review_album_ids: '[]', review_info_id: '', decided_by: '', decided_at: '', resubmit_count: 0 }, [{ file_id: 'old1', file_unique_id: 'uo1' }]);
delete env.cache.rl_700; C.clearSession_(700, 700); cb('re:' + oldRid);
ok(st().state === 'form:preview' && st().data.target === 'عموم مردم', 'گزارش قدیمی مجازی ← همه بخش‌ها کامل ← مستقیم پیش‌نمایش: ' + st().state);
cb('ps'); const rr = C.getReport_(oldRid); ok(rr.status === 'pending' && rr.form_v === '3' && rr.event_time === '' && rr.audience === 'عموم مردم' && +rr.resubmit_count === 1, 'اصلاحیه با قالب تازه ذخیره شد');
const old2 = C.createReport_({ submitter_telegram_id: 700, employee_name: 'همکار', city_id: 29, instructor_id: 1, instructor_name: 'حامد کمال', status: 'rejected',
  class_type: 'توانمندسازی', class_sub: 'حضوری', operation_name: '', subject: 'قدیمی', event_jalali: '1405/08/01', event_gregorian: '2026-10-23', event_year: 1405, event_month: 8, event_day: 1,
  event_time: '20:00', duration_min: 60, participants: 30, audience: 'گردان', place: 'پایگاه', link: '', form_v: '2', publish_jalali: '', published_caption: '', channel_message_ids: '[]',
  review_chat_id: '', review_album_ids: '[]', review_info_id: '', decided_by: '', decided_at: '', resubmit_count: 0 }, [{ file_id: 'old2', file_unique_id: 'uo2' }]);
delete env.cache.rl_700; C.clearSession_(700, 700); cb('re:' + old2);
ok(st().state === 'form:target', 'گزارش «گردان» ← برگزار کننده (ستاد ناحیه/حوزه و پایگاه) پرسیده می‌شود: ' + st().state);
cb('ag:1'); ok(st().state === 'form:aud', 'بعد مخاطبین'); cb('au:0'); ok(st().state === 'form:preview', 'بعد پیش‌نمایش');
cb('cx');

// ---------- ویرایش پنل: گزارش خلاقانه ----------
const cr = C.readTable_('Reports').find(r => r.class_type === 'خلاقانه' && r.status === 'approved');
cb('A:re:' + cr.report_id, 500);
const ekb = env.tgCalls.filter(c => c.p.chat_id == 500 && c.p.reply_markup).pop().p.reply_markup.inline_keyboard.flat().map(b => b.callback_data);
ok(ekb.includes('A:rx:' + cr.report_id + ':views') && ekb.includes('A:rx:' + cr.report_id + ':aud') && ekb.includes('A:rx:' + cr.report_id + ':link') && !ekb.includes('A:rx:' + cr.report_id + ':teacher'), 'پنل: بخش‌های خلاقانه ' + ekb.join(' '));
cb('A:rx:' + cr.report_id + ':views', 500); post({ message: { message_id: mid++, from: { id: 500 }, chat: { id: 500, type: 'private' }, date: 1, text: '20000' } });
ok(C.getReport_(cr.report_id).published_caption.includes('👁 تعداد بازدید: 20000'), 'پنل: بازدید ویرایش شد');
const ed = env.tgCalls.filter(c => c.method === 'editMessageCaption').pop(); ok(ed && ed.p.caption.includes('20000'), 'کپشن کانال ویرایش شد');
cb('A:rx:' + cr.report_id + ':sub', 500); cb('A:rv:' + cr.report_id + ':sub:3', 500);
ok(C.getReport_(cr.report_id).published_caption.includes('📢 بستر انتشار: #تلویزیون_شهری'), 'پنل: بستر انتشار عوض شد');
cb('A:rx:' + cr.report_id + ':aud', 500); cb('A:rv:' + cr.report_id + ':aud:1', 500);
ok(C.getReport_(cr.report_id).published_caption.includes('👥 نوع مخاطبین: #تجمعات_میادین'), 'پنل: مخاطبین عوض شد');
cb('A:rx:' + cr.report_id + ':class', 500); cb('A:rv:' + cr.report_id + ':class:4', 500);
const skb = env.tgCalls.filter(c => c.p.chat_id == 500 && c.p.reply_markup).pop().p.reply_markup.inline_keyboard.flat().map(b => b.callback_data);
ok(skb.includes('A:rw:' + cr.report_id + ':4:0'), 'پنل: تغییر نوع به تولیدات ← انتخاب نوع تولید');
cb('A:rw:' + cr.report_id + ':4:0', 500);
const cr2 = C.getReport_(cr.report_id);
ok(cr2.published_caption.includes('#تولیدات') && cr2.published_caption.includes('🎞 نوع محتوا: #کلیپ') && cr2.audience === 'عموم مردم', 'پنل: نوع + زیرشاخه، مخاطب سازگار');
cb('A:rx:' + cr.report_id + ':operation', 500); ok(/این بخش در کپشن این نوع گزارش نیست/.test(JSON.stringify(env.tgCalls.slice(-2))), 'پنل: بخش نامرتبط رد شد');
const kr = C.readTable_('Reports').find(r => r.class_type === 'کنش مدرسان' && r.status === 'approved');
cb('A:rx:' + kr.report_id + ':act', 500); cb('A:rv:' + kr.report_id + ':act:0', 500);
ok(C.getReport_(kr.report_id).published_caption.includes('🔖 نوع کنش: #جزوه'), 'پنل: نوع کنش');

// ---------- کارت گزارش + آمار + اکسل ----------
const card = C.reportCardText_(C.getReport_(cr.report_id)); ok(card.includes('نوع: تولیدات — کلیپ') && card.includes('تولید کننده'), 'کارت پنل نوع‌محور:\n' + card);
const t = C.currentPeriod_(); const stt = C.monthStatsText_(C.readTable_('Reports'), t.jy, t.jm); ok(/نفر شرکت‌کننده/.test(stt), 'آمار');
const xs = C.excelSheets_(C.readTable_('Reports').filter(r => r.status === 'approved'), C.readTable_('Cities'), -100600, '');
ok(xs.length === 6 && xs.map(s => s.rows.length).join(',') === '1,1,1,0,2,1', 'اکسل: هر گزارش در برگه خودش (خلاقانه در پنل تولیدات شد) ' + xs.map(s => s.rows.length).join(','));
ok(xs[2].rows[0].slice(3, 6).join('|') === 'حوزه|اعضا|اعضای دسته سایبری پایگاه' && xs[5].rows[0].slice(5, 7).join('|') === 'پژوهش|جزوه', 'اکسل: توانمندسازی و کنش مدرسان ' + JSON.stringify([xs[2].rows[0], xs[5].rows[0]]));
ok(errs().length === 0, 'بدون خطا: ' + errs().join(' ; '));
console.log('scenario_types: ' + pass + '/' + (pass + fail));
