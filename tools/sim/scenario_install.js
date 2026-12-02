// سناریو: checkInstall — فایل قدیمی (مثلاً Automation پیش از cardKey_ یا Telegram بدون مسیر mt:) پیدا شود
const { makeEnv } = require('./stubs');
let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('❌ ' + m); } }
let env = makeEnv(), C = env.ctx; C.setup();
ok(JSON.stringify(C.installProblems_()) === '[]', 'نسخه تازه: بدون مشکل ' + JSON.stringify(C.installProblems_()));
// Automation قدیمی: cardKey_ نیست و cardActuals_ مستقیم CARD_TYPE_KEY را می‌خواند
const realKey = C.cardKey_; C.cardKey_ = undefined;
let p = C.installProblems_();
ok(p.length === 1 && /فایل Automation ناقص یا نسخه قدیمی است — نبود: cardKey_/.test(p[0]), 'Automation بدون cardKey_: ' + p);
C.cardKey_ = realKey;
const realAct = C.cardActuals_; C.cardActuals_ = function cardActuals_(reports) { var key = CARD_TYPE_KEY[''] ; return key; };
p = C.installProblems_();
ok(p.length === 1 && /Automation نسخه قدیمی است \(cardActuals_/.test(p[0]), 'Automation با cardActuals_ قدیمی: ' + p);
C.cardActuals_ = realAct;
// Telegram قدیمی: مسیر mt: نیست
const realRoute = C.routeCallback_; C.routeCallback_ = function routeCallback_(cb) { return handleFormCb_(cb); };
p = C.installProblems_();
ok(p.length === 1 && /Telegram نسخه قدیمی است \(routeCallback_/.test(p[0]), 'Telegram قدیمی: ' + p);
C.routeCallback_ = realRoute;
// Config قدیمی: MENU بدون MY_TARGET
const realMenu = C.MENU; C.MENU = { NEW_REPORT: 'x' };
p = C.installProblems_();
ok(p.length === 1 && /Config نسخه قدیمی است \(MENU/.test(p[0]), 'Config قدیمی: ' + p);
C.MENU = realMenu;
ok(C.checkInstall() === true, 'checkInstall ← true');
console.log('scenario_install: ' + pass + '/' + (pass + fail));
