const {makeEnv}=require('./stubs'); const e=makeEnv(), C=e.ctx; C.setup();C.installPhase4();
C.appendRow_('Admins',{telegram_id:'500',full_name:'مدیر',role:'superadmin',is_active:'1'});
C.appendRow_('Admins',{telegram_id:'501',full_name:'ادمین',role:'admin',is_active:'1'});
[701,702].forEach((id,i)=>C.appendRow_('Users',{user_id:String(i+1),telegram_id:String(id),full_name:'همکار',city_id:'29',role:'employee',status:'approved',position:'فرمانده گردان برادر'}));C.bustCache_();
let id=1,pass=0,fail=0; function ok(v,t){if(v)pass++;else {fail++;console.log('❌ '+t)}}
function post(v){v.update_id=id++;C.doPost({parameter:{key:'K'},postData:{contents:JSON.stringify(v)}})}
function msg(from,body){post({message:{message_id:id,from:{id:from,first_name:'مدیر'},chat:{id:from,type:'private'},...body}})}
function cb(from,data){post({callback_query:{id:'cb'+id,from:{id:from,first_name:'مدیر'},data,message:{message_id:99,chat:{id:from,type:'private'}}}})}
function start(){cb(500,'A:b');cb(500,'A:ba')}
function confirm(){cb(500,'A:bs')}
function run(){C.processBroadcastQueue()}
const files=[['photo','sendPhoto',{photo:[{file_id:'small'},{file_id:'big'}]},'big'],['video','sendVideo',{video:{file_id:'vid'}},'vid'],['document','sendDocument',{document:{file_id:'pdf'}},'pdf'],['audio','sendAudio',{audio:{file_id:'music'}},'music'],['voice','sendVoice',{voice:{file_id:'voice'}},'voice'],['animation','sendAnimation',{animation:{file_id:'gif'}},'gif']];
for(const [kind,method,input,file] of files){
 start(); let n=e.tgCalls.length;msg(500,{...input,caption:'درود همکاران'}); let calls=e.tgCalls.slice(n);
 ok(C.getSession_(500,500).state==='adm:bcReady' && calls.some(x=>x.method===method&&x.p[kind]===file&&x.p.caption.includes('درود همکاران')),kind+' preview');
 ok(!e.props.BC_JOB,kind+' no enqueue before confirm');confirm();let q=JSON.parse(e.props.BC_JOB);ok(q.media.kind===kind && q.media.file_id===file,kind+' queue'); n=e.tgCalls.length;run();calls=e.tgCalls.slice(n);
 ok([701,702].every(u=>calls.some(x=>x.method===method&&x.p.chat_id===u&&x.p[kind]===file&&x.p.caption.includes('درود همکاران'))),kind+' delivery');
}
start();msg(500,{text:'متن جداگانه'});ok(C.getSession_(500,500).state==='adm:bcMedia','text first');msg(500,{voice:{file_id:'v2'}});ok(C.getSession_(500,500).state==='adm:bcReady','voice after text');confirm();let n=e.tgCalls.length;run();ok(e.tgCalls.slice(n).some(x=>x.method==='sendVoice'&&x.p.caption.includes('متن جداگانه')),'voice carries text');
start();msg(500,{text:'فقط متن'});cb(500,'A:bp');confirm();n=e.tgCalls.length;run();ok(e.tgCalls.slice(n).some(x=>x.method==='sendMessage'&&x.p.chat_id===701&&x.p.text.includes('فقط متن')),'text only');
start();msg(500,{text:'آ'.repeat(1200)});msg(500,{document:{file_id:'long'}});confirm();n=e.tgCalls.length;run();let list=e.tgCalls.slice(n).filter(x=>x.p.chat_id===701);ok(list[0].method==='sendMessage'&&list[1].method==='sendDocument'&&!list[1].p.caption,'long text split, no truncation');
start();msg(500,{text:'متن'});msg(500,{photo:[{file_id:'x'}],media_group_id:'album1'});msg(500,{photo:[{file_id:'y'}],media_group_id:'album1'});ok(C.getSession_(500,500).state==='adm:bcMedia','album rejected without preview');msg(500,{photo:[{file_id:'p'}],caption:'متن دیگر'});ok(C.getSession_(500,500).state==='adm:bcMedia','caption conflict rejected');cb(500,'A:m');
start();msg(500,{voice:{file_id:'voiceonly'}});ok(C.getSession_(500,500).state==='adm:bcReady','media only');cb(500,'A:m');
cb(501,'A:ba');ok(C.getSession_(501,501).state!=='adm:bcText','only superadmin');
start();msg(500,{text:'خطای پیوست'});msg(500,{document:{file_id:'bad'}});confirm();e.tgResult.failIf=(m,p)=>m==='sendDocument'&&p.chat_id===701?{ok:false,description:'denied'}:null;n=e.tgCalls.length;run();e.tgResult.failIf=null;ok(e.tgCalls.slice(n).some(x=>x.method==='sendMessage'&&x.p.chat_id===500&&/ناموفق: 1/.test(x.p.text)),'media failure counted');
start();msg(500,{text:'ت'.repeat(1100)});msg(500,{document:{file_id:'bad'}});confirm();e.tgResult.failIf=(m,p)=>m==='sendDocument'&&p.chat_id===701?{ok:false,description:'denied'}:null;n=e.tgCalls.length;run();e.tgResult.failIf=null;ok(e.tgCalls.slice(n).some(x=>x.method==='sendMessage'&&x.p.chat_id===500&&/فقط متن را دریافت کردند/.test(x.p.text)),'partial delivery reported');
// از دست رفتن پیش‌نمایش هرگز ارسال همگانی را فعال نمی‌کند.
start();e.tgResult.failIf=(m,p)=>m==='sendPhoto'&&p.chat_id===500?{ok:false,description:'bad preview'}:null;msg(500,{photo:[{file_id:'badpreview'}],caption:'متن'});e.tgResult.failIf=null;
ok(C.getSession_(500,500).state!=='adm:bcReady' && !e.props.BC_JOB,'failed preview cannot be confirmed');cb(500,'A:m');
// کلیک مجدد روی تأیید نباید صف دوم بسازد.
start();msg(500,{text:'یک بار'});cb(500,'A:bp');confirm();const jobBefore=e.props.BC_JOB;confirm();ok(e.props.BC_JOB===jobBefore,'duplicate confirm does not replace queue');run();
// پیش‌نویس در صورت اشغال‌بودن صف محفوظ بماند.
start();msg(500,{text:'در صف'});cb(500,'A:bp');confirm();start();msg(500,{text:'پیام بعدی'});cb(500,'A:bp');confirm();ok(C.getSession_(500,500).state==='adm:bcReady','busy queue preserves draft');run();
console.log(`${pass} passed, ${fail} failed`);if(fail)process.exitCode=1;
