const { makeEnv } = require('./stubs');
const e = makeEnv(), C = e.ctx; C.setup(); C.installPhase4();
C.appendRow_('Admins',{telegram_id:'500',full_name:'ادمین',role:'superadmin',is_active:'1'});
C.setSetting_('review_group_id','-100500',''); C.setSetting_('topic_sky','832',''); C.setSetting_('setup_done','1','');
for (let i=1;i<=5;i++) C.appendRow_('Users',{user_id:String(i),telegram_id:String(700+i),full_name:'همکار '+i,city_id:'29',role:'employee',status:'approved',position:'فرمانده گردان برادر'});
C.bustCache_(); let id=1, pass=0, fail=0;
function ok(v,s){if(v) pass++;else {fail++; console.log('❌ '+s)}}
function post(u){u.update_id=id++; C.doPost({parameter:{key:'K'},postData:{contents:JSON.stringify(u)}})}
function msg(t,text){post({message:{message_id:id,from:{id:t,first_name:'کاربر'},chat:{id:t,type:'private'},text}})}
function cb(t,data){post({callback_query:{id:'q'+id,from:{id:t,first_name:'کاربر'},data,message:{message_id:99,chat:{id:t,type:'private'}}}})}
const date=C.skyAddDays_(C.todayKey_(),5);
// ساعت ثابت برای آزمون مسیر امروز؛ سرویس واقعی از ساعت تهران استفاده می‌کند.
C.bellNow_ = () => C.bellAbs_(C.todayKey_(), '09:00');
let n=e.tgCalls.length; msg(701,'🖥 اسکای روم');
let calls=e.tgCalls.slice(n); ok(calls.some(x=>x.method==='sendMessage' && x.p.reply_markup && x.p.reply_markup.keyboard && x.p.reply_markup.keyboard.flat().some(b=>b.text==='🖥 درخواست کلاس')), 'منوی قدیمی با کیبورد جدید جایگزین می‌شود');
ok(calls.some(x=>x.p.reply_markup && x.p.reply_markup.inline_keyboard && x.p.reply_markup.inline_keyboard.flat().some(b=>b.text==='📝 درخواست جدید')), 'نام دکمه درخواست جدید');
n=e.tgCalls.length; cb(701,'bm:r'); calls=e.tgCalls.slice(n);
let dateView=calls.find(x=>x.p.reply_markup && x.p.reply_markup.inline_keyboard); let buttons=dateView.p.reply_markup.inline_keyboard.flat();
ok(buttons.map(x=>x.callback_data).join('|')==='bm:today|bm:tomorrow|bm:calendar|bm:x','انتخاب امروز، فردا و تقویم بدون عنوان');
ok(buttons.every(x=>Buffer.byteLength(x.callback_data)<=64),'طول callback');
cb(701,'bm:calendar'); cb(701,'bm:d:'+C.skyAddDays_(C.todayKey_(),-1));
ok(C.getSession_(701,701).state==='bell:calendar','روز گذشته در تقویم رد می‌شود');
cb(701,'bm:b');cb(701,'bm:tomorrow');ok(C.getSession_(701,701).data.bell.date===C.skyAddDays_(C.todayKey_(),1),'فردا حتی با تغییر ماه/سال');
cb(701,'bm:r'); cb(701,'bm:today'); cb(701,'bm:h:08'); cb(701,'bm:m:45');
ok(C.getSession_(701,701).state==='bell:hour','ساعت گذشته امروز رد می‌شود');
cb(701,'bm:h:10');cb(701,'bm:m:00');cb(701,'bm:u:60');msg(701,'استاد امروز');
n=e.tgCalls.length;cb(701,'bm:send');calls=e.tgCalls.slice(n);
let todayRow=C.readTable_('ClassRequests')[0];
ok(todayRow && todayRow.title==='' && todayRow.teacher_name==='استاد امروز','رزرو بدون عنوان');
ok(calls.some(x=>x.method==='sendMessage' && x.p.chat_id===-100500 && x.p.message_thread_id===832 && /کلاس جدید امروز/.test(x.p.text)), 'اطلاع فوری رزرو امروز در تاپیک');
// ممکن است کاربر پیش‌نمایش را باز نگه دارد تا زمان شروع بگذرد.
cb(705,'bm:r');cb(705,'bm:today');cb(705,'bm:h:10');cb(705,'bm:m:15');cb(705,'bm:u:60');msg(705,'استاد بعدی');
C.bellNow_ = () => C.bellAbs_(C.todayKey_(), '10:30');
n=C.readTable_('ClassRequests').length; cb(705,'bm:send');
ok(C.readTable_('ClassRequests').length===n && C.getSession_(705,705).state==='bell:date','زمان گذشته هنگام ثبت نهایی دوباره بررسی می‌شود');
C.bellNow_ = () => C.bellAbs_(C.todayKey_(), '09:00');
// جدا کردن fixture از سناریوی تخصیص‌های بعدی
C.updateRow_('ClassRequests',todayRow._row,{status:'cancelled'});
function form(t,time='10',minutes='00',duration=120){cb(t,'bm:r');cb(t,'bm:calendar');cb(t,'bm:d:'+date);cb(t,'bm:h:'+time);cb(t,'bm:m:'+minutes);cb(t,'bm:u:'+duration);msg(t,'استاد کریمی');cb(t,'bm:send')}
form(701);form(702);form(703);
let rows=C.readTable_('ClassRequests').filter(r=>r.status==='reserved'); ok(rows.length===3 && rows.map(r=>r.link).join('|')===C.BELL_LINKS.join('|'),'سه اتاق متفاوت');
form(704,'11','00',60); rows=C.readTable_('ClassRequests').filter(r=>r.status==='reserved');ok(rows.length===3,'ظرفیت پر و عدم ثبت رزرو');
form(705,'12','00',60); rows=C.readTable_('ClassRequests').filter(r=>r.status==='reserved');ok(rows.length===4 && rows[3].link===C.BELL_LINKS[0],'مرز مجاور بدون تداخل');
cb(702,'bm:cancel:2');cb(702,'bm:confirm:2');ok(C.getClassRequest_(2).status==='reserved','دیگری اجازه لغو ندارد');
cb(701,'bm:cancel:2');cb(701,'bm:confirm:2');ok(C.getClassRequest_(2).status==='cancelled','لغو توسط مالک');
cb(704,'bm:r');cb(704,'bm:calendar');cb(704,'bm:d:'+date);cb(704,'bm:h:11');cb(704,'bm:m:00');cb(704,'bm:u:60');msg(704,'استاد دوم');cb(704,'bm:send');rows=C.readTable_('ClassRequests').filter(r=>r.status==='reserved');ok(rows.length===4 && rows[3].link===C.BELL_LINKS[0],'اتاق لغوشده مجدداً آزاد است');
const late=C.skyAddDays_(date,1);const fake=[{status:'reserved',start_jalali:C.keyText_(date),class_time:'23:00',duration_minutes:240,link:C.BELL_LINKS[0]}];ok(C.bellFree_(late,'02:00',60,fake)===1 && C.bellFree_(late,'03:00',60,fake)===0,'تداخل عبور از نیمه‌شب و مرز پایان');
let before=e.tgCalls.length;C.bellDailyJobs();let sends=e.tgCalls.slice(before).filter(x=>x.method==='sendMessage'&&x.p.chat_id===-100500);ok(sends.length===1 && sends[0].p.message_thread_id===832,'برنامه به تاپیک صحیح');before=e.tgCalls.length;C.bellDailyJobs();ok(e.tgCalls.slice(before).filter(x=>x.method==='sendMessage').length===0,'برنامه تکراری ارسال نمی‌شود');
ok(e.tgCalls.filter(x=>x.method==='answerCallbackQuery').length>0,'پاسخ دکمه‌ها');let errors=e.sheets.Logs.data.filter(r=>r[1]==='error');ok(!errors.length,'بدون خطای لاگ '+JSON.stringify(errors));
console.log(`${pass} passed, ${fail} failed`);if(fail)process.exitCode=1;
