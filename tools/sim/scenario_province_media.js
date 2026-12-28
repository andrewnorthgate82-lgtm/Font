// مدیر رسانه محله استان: تعیین نقش، فرم اختصاصی، اصلاح، بررسی، انتشار و اکسل
const {makeEnv} = require('./stubs');
const env = makeEnv(), C = env.ctx;
C.setup(); C.installPhase4(); env.props.GAS_KEY = 'K';
C.appendRow_('Admins', {telegram_id: '500', full_name: 'ادمین', role: 'superadmin', is_active: '1'});
C.appendRow_('Users', {user_id: '1', telegram_id: '700', full_name: 'همکار استانی', city_id: '29', status: 'approved', role: 'employee', position: ''});
C.setSetting_('review_group_id', '-100500', ''); C.setSetting_('channel_id', '-100600', ''); C.setSetting_('setup_done', '1', ''); C.bustCache_();
let uid=1, mid=1, pass=0, fail=0, callbacks=0;
function ok(v,m){if(v)pass++;else{fail++;console.log('❌ '+m);}}
function post(u){u.update_id=uid++; C.doPost({parameter:{key:'K'},postData:{contents:JSON.stringify(u)}})}
function msg(text, extra){post({message:Object.assign({message_id:mid++,from:{id:700,first_name:'x'},chat:{id:700,type:'private'},date:1},text===null?{}:{text},extra||{})})}
function cb(data,from=700,chat=700,id=9){callbacks++; post({callback_query:{id:'c'+uid,from:{id:from},data,message:{message_id:id,chat:{id:chat,type:chat>0?'private':'supergroup'}}}})}
function state(){return C.getSession_(700,700)}
function calls(n){return env.tgCalls.slice(n)}
function texts(n){return calls(n).map(x=>x.p.text||'').join('\n')}
function keyboard(n){return calls(n).filter(x=>x.p.reply_markup&&x.p.reply_markup.inline_keyboard).flatMap(x=>x.p.reply_markup.inline_keyboard.flat())}
let n=env.tgCalls.length;
msg('📝 ارسال گزارش');
ok(state().state==='role:ask' && keyboard(n).some(x=>x.callback_data==='po:6'), 'ثبت‌نام: دکمه نقش استانی');
cb('po:6'); let u=C.getUserByTg_(700);
ok(u.position==='مدیر رسانه محله استان' && +u.city_id===C.PROVINCE_CITY_ID && state().state==='form:photos', 'نقش ← ستاد استان ← فرم عکس');
msg(null,{document:{file_id:'doc',file_unique_id:'udoc',mime_type:'application/pdf'}});
ok(!state().data.photos.length, 'فقط تصویر پذیرفته می‌شود');
msg(null,{photo:[{file_id:'photo1',file_unique_id:'photo1'}]}); n=env.tgCalls.length; cb('pd');
ok(state().state==='form:subject' && /موضوع برنامه را بنویسید/.test(texts(n)) && !keyboard(n).some(x=>/^sj:/.test(x.callback_data)), 'پس از عکس: موضوع دستی بدون پیشنهاد');
cb('sj:0'); ok(state().state==='form:subject', 'پیشنهاد قدیمی موضوع پذیرفته نشود');
msg('کارگاه آموزش رسانه محله'); ok(state().state==='form:teacher', 'موضوع ← انتخاب مدرس');
cb('tn'); msg('علی رضایی'); ok(state().state==='form:participants' && C.readTable_('Instructors').some(x=>x.name==='علی رضایی'&&+x.city_id===C.PROVINCE_CITY_ID), 'ثبت مدرس ستاد استان');
msg('۴۲'); ok(state().state==='form:sub', 'تعداد تایپی ← نوع کلاس');
cb('sb:1'); ok(state().state==='form:date', 'مجازی ← تاریخ');
cb('dq:0'); ok(state().state==='form:preview', 'تاریخ ← پیش‌نمایش، بدون پرسیدن لینک یا ساعت');
cb('pe'); n=env.tgCalls.length; cb('ef:sub'); cb('sb:0');
ok(state().state==='form:preview' && state().data.class_sub==='حضوری', 'ویرایش نوع کلاس');
cb('pe'); cb('ef:sub'); cb('sb:1'); n=env.tgCalls.length; cb('ps');
let rep=C.readTable_('Reports').slice(-1)[0], rid=+rep.report_id;
ok(rep && rep.audience==='مدیران رسانه‌محله در نواحی' && +rep.city_id===C.PROVINCE_CITY_ID && rep.class_type==='توانمندسازی' && rep.class_sub==='مجازی' && rep.link==='' && +rep.participants===42, 'گزارش درست در انتظار بررسی');
ok(rep && calls(n).some(x=>x.p.chat_id==700 && /در انتظار بررسی/.test(x.p.text||'')), 'اعلام انتظار بررسی');
cb('ue:'+rid); ok(state().state==='form:preview', 'ویرایش گزارش در انتظار با فرم اختصاصی');
cb('pe'); cb('ef:subject'); msg('موضوع ویرایش شده'); cb('ps');
ok(C.getReport_(rid).status==='pending' && C.getReport_(rid).subject==='موضوع ویرایش شده', 'ویرایش در همان ردیف با مخاطب ثابت');
let review=C.getReport_(rid); n=env.tgCalls.length; cb('ok:'+rid,500,-100500,+review.review_info_id);
rep=C.getReport_(rid);
let pub=calls(n).find(x=>(x.method==='sendPhoto'||x.method==='sendMediaGroup')&&x.p.chat_id==-100600);
let cap=pub&&(pub.p.caption||(pub.p.media&&pub.p.media[0].caption))||'';
ok(rep.status==='approved' && cap.includes('#ستاد_استان') && cap.includes('#ارکان') && cap.includes('مدیران رسانه‌محله در نواحی') && !cap.includes('ساعت برگزاری') && !cap.includes('لینک برگزاری'), 'تایید و انتشار کپشن صحیح');
let sh=C.excelSheets_([rep],C.getCities_(),-100600,'channel')[2];
ok(sh.rows.length===1 && sh.rows[0][2]==='ستاد استان' && sh.rows[0][3]==='ستاد استان' && sh.rows[0][4]==='ارکان' && sh.rows[0][5]==='مدیران رسانه‌محله در نواحی' && sh.rows[0][9].startsWith('https://t.me/channel/') && sh.rows[0][10]==='مجازی', 'ردیف اکسل توانمندسازی و لینک پست');
let d=C.formDataFromReport_(rep);
ok(C.formFlow_(d).join(',')==='photos,subject,teacher,participants,sub,date' && C.firstMissing_(d)==='', 'بازیابی فرم برای اصلاح و ویرایش');
let period=C.currentPeriod_();
let mystats=C.sideReportStats_([rep],C.positionsByTg_([u]),C.PROVINCE_CITY_ID,period.jy,period.jm,'a');
ok(mystats['توانمندسازی'].n===1 && mystats['توانمندسازی'].p===42, 'گزارش من در توانمندسازی ستاد استان');
let stats=C.monthStatsText_([rep],period.jy,period.jm);
ok(stats.includes('جمع: 1 گزارش — 42 نفر') && stats.includes('🏛 ستاد استان: 1 گزارش') && stats.includes('جدا از رتبه‌بندی نواحی'), 'آمار استان جدا از رتبه نواحی');
let schools=C.teacherCities_();
ok(schools.length===33 && schools.some(c=>+c.city_id===C.PROVINCE_CITY_ID), 'مدرس ستادی در کنار ۳۲ ناحیه');
n=env.tgCalls.length; cb('A:tl:0',500,500); ok(keyboard(n).some(x=>x.callback_data==='A:tc:'+C.PROVINCE_CITY_ID+':0'), 'مدیریت مدرس ستاد استان');
n=env.tgCalls.length; cb('A:tw:1',500,500); ok(keyboard(n).some(x=>x.callback_data==='A:tx:1:'+C.PROVINCE_CITY_ID), 'مدرسان فعال ستاد استان');
n=env.tgCalls.length; cb('A:ty:1:'+C.PROVINCE_CITY_ID,500,500); ok(calls(n).some(x=>x.method==='sendDocument' && /ستاد استان/.test(x.p.caption)), 'اکسل مدرسان فعال ستاد');
n=env.tgCalls.length; cb('A:tn:1',500,500); ok(keyboard(n).some(x=>x.callback_data==='A:tq:1:'+C.PROVINCE_CITY_ID), 'برترین‌های ستاد و مدرسان در انتظار رتبه');
n=env.tgCalls.length; cb('A:tz:1:'+C.PROVINCE_CITY_ID,500,500); ok(calls(n).some(x=>x.method==='sendDocument' && /ستاد استان/.test(x.p.caption)), 'اکسل برترین‌های ستاد');
n=env.tgCalls.length; cb('A:xc:'+period.jy+':'+period.jm+':0',500,500);
ok(keyboard(n).some(x=>x.callback_data==='A:xf:'+period.jy+':'+period.jm+':'+C.PROVINCE_CITY_ID+':a'), 'دکمه اکسل مجزای ستاد استان');
// رد و اصلاح گزارش دوم
C.clearSession_(700,700); delete env.cache.rl_700; msg('📝 ارسال گزارش'); msg(null,{photo:[{file_id:'photo2',file_unique_id:'photo2'}]}); cb('pd'); msg('موضوع دوم');
let ins=C.readTable_('Instructors').find(x=>x.name==='علی رضایی' && +x.city_id===C.PROVINCE_CITY_ID); cb('te:'+ins.instructor_id); msg('10'); cb('sb:0'); cb('dq:0'); cb('ps');
let r2=C.readTable_('Reports').slice(-1)[0], r2id=+r2.report_id, info=+r2.review_info_id;
cb('rj:'+r2id,500,-100500,info); cb('rs:'+r2id+':0',500,-100500,info); cb('rd:'+r2id,500,-100500,info);
ok(C.getReport_(r2id).status==='rejected', 'رد گزارش استانی');
cb('re:'+r2id); ok(state().state==='form:preview' && C.formFlow_(state().data).length===6, 'اصلاح گزارش ردشده با همان فرم');
cb('pe'); cb('ef:subject'); msg('موضوع اصلاح‌شده'); cb('ps');
ok(C.getReport_(r2id).status==='pending' && C.getReport_(r2id).subject==='موضوع اصلاح‌شده' && C.getReport_(r2id).audience==='مدیران رسانه‌محله در نواحی', 'ارسال اصلاحیه با داده ثابت');
// ثبت‌نام دستی کامل و درخواست گروه در ستاد استان
C.setSetting_("user_counter", 10, "");
function newMsg(from,extra){post({message:Object.assign({message_id:mid++,from:{id:from,first_name:'x'},chat:{id:from,type:'private'},date:1},extra)})}
newMsg(802,{contact:{user_id:802,phone_number:'09130000802'}}); cb('rc:29',802,802); newMsg(802,{text:'حسین رضایی'}); n=env.tgCalls.length; cb('po:6',802,802);
let reg=C.getUserByTg_(802), req=calls(n).find(x=>x.p.chat_id==-100500 && /درخواست ثبت‌نام جدید/.test(x.p.text||''));
ok(reg && reg.status==='pending' && +reg.city_id===C.PROVINCE_CITY_ID && req && req.p.text.includes('شهرستان: ستاد استان') && req.p.text.includes('نقش: مدیر رسانه محله استان'), 'درخواست ثبت‌نام و تایید استانی در گروه');
// ثبت دستی نقش توسط ادمین و بازگشت ایمن به ناحیه
C.appendRow_('Users',{user_id:'2',telegram_id:'701',full_name:'کاربر دوم',city_id:'29',status:'approved',position:'مسئول نسرا برادر'}); C.bustCache_();
cb('A:uQ:2:6',500,500);
ok(C.getUserByTg_(701).position==='مدیر رسانه محله استان' && +C.getUserByTg_(701).city_id===C.PROVINCE_CITY_ID, 'تعیین نقش ادمین ← ناحیه ستاد استان');
cb('A:uQ:2:4',500,500); ok(C.getUserByTg_(701).position==='مدیر رسانه محله استان', 'بدون انتخاب ناحیه، تغییر به نقش ناحیه‌ای رد شود');
cb('A:us:2:29',500,500); cb('A:uQ:2:4',500,500);
ok(C.getUserByTg_(701).position==='مسئول نسرا برادر' && +C.getUserByTg_(701).city_id===29, 'انتخاب ناحیه سپس نقش ناحیه‌ای');
// رتبه استانی با دو گزارش امتیازدار (یکی ردشده)
C.updateReport_(rid,{score:5}); C.updateReport_(r2id,{status:'rejected',score:3});
let ranked=C.topTeachers_(C.readTable_('Reports'),C.readTable_('Instructors'),C.teacherCities_(),C.activeSpan_(1));
ok(ranked.ranked.some(x=>x.name==='علی رضایی' && x.city==='ستاد استان' && x.sN===2), 'مدرس ستادی در رتبه استان و کیفیت شامل ردشده');
ok(env.tgCalls.filter(c=>c.method==='answerCallbackQuery').length===callbacks, 'پاسخ به همه دکمه‌ها');
let allButtons=env.tgCalls.filter(c=>c.p.reply_markup&&c.p.reply_markup.inline_keyboard).flatMap(c=>c.p.reply_markup.inline_keyboard.flat());
ok(allButtons.every(b=>!b.callback_data || Buffer.byteLength(b.callback_data,'utf8')<=64), 'طول همه callback_data حداکثر ۶۴ بایت');
let err=env.sheets.Logs.data.filter(x=>x[1]==='error'); ok(!err.length,'بدون خطا: '+JSON.stringify(err));
console.log('scenario_province_media: '+pass+'/'+(pass+fail)); if(fail)process.exit(1);
