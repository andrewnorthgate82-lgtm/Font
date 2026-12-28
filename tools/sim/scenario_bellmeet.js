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
function form(t,time='10',minutes='00',duration=120){cb(t,'bm:r');msg(t,'آموزش رسانه');cb(t,'bm:d:'+date);cb(t,'bm:h:'+time);cb(t,'bm:m:'+minutes);cb(t,'bm:u:'+duration);msg(t,'استاد کریمی');cb(t,'bm:send')}
form(701);form(702);form(703);
let rows=C.readTable_('ClassRequests'); ok(rows.length===3 && rows.map(r=>r.link).join('|')===C.BELL_LINKS.join('|'),'سه اتاق متفاوت');
form(704,'11','00',60); rows=C.readTable_('ClassRequests');ok(rows.length===3,'ظرفیت پر و عدم ثبت رزرو');
form(705,'12','00',60); rows=C.readTable_('ClassRequests');ok(rows.length===4 && rows[3].link===C.BELL_LINKS[0],'مرز مجاور بدون تداخل');
cb(702,'bm:cancel:1');cb(702,'bm:confirm:1');ok(C.getClassRequest_(1).status==='reserved','دیگری اجازه لغو ندارد');
cb(701,'bm:cancel:1');cb(701,'bm:confirm:1');ok(C.getClassRequest_(1).status==='cancelled','لغو توسط مالک');
cb(704,'bm:r');msg(704,'کلاس جدید');cb(704,'bm:d:'+date);cb(704,'bm:h:11');cb(704,'bm:m:00');cb(704,'bm:u:60');msg(704,'استاد دوم');cb(704,'bm:send');rows=C.readTable_('ClassRequests');ok(rows.length===5 && rows[4].link===C.BELL_LINKS[0],'اتاق لغوشده مجدداً آزاد است');
const late=C.skyAddDays_(date,1);const fake=[{status:'reserved',start_jalali:C.keyText_(date),class_time:'23:00',duration_minutes:240,link:C.BELL_LINKS[0]}];ok(C.bellFree_(late,'02:00',60,fake)===1 && C.bellFree_(late,'03:00',60,fake)===0,'تداخل عبور از نیمه‌شب و مرز پایان');
let before=e.tgCalls.length;C.bellDailyJobs();let sends=e.tgCalls.slice(before).filter(x=>x.method==='sendMessage'&&x.p.chat_id===-100500);ok(sends.length===1 && sends[0].p.message_thread_id===832,'برنامه به تاپیک صحیح');before=e.tgCalls.length;C.bellDailyJobs();ok(e.tgCalls.slice(before).filter(x=>x.method==='sendMessage').length===0,'برنامه تکراری ارسال نمی‌شود');
ok(e.tgCalls.filter(x=>x.method==='answerCallbackQuery').length>0,'پاسخ دکمه‌ها');let errors=e.sheets.Logs.data.filter(r=>r[1]==='error');ok(!errors.length,'بدون خطای لاگ '+JSON.stringify(errors));
console.log(`${pass} passed, ${fail} failed`);if(fail)process.exitCode=1;
