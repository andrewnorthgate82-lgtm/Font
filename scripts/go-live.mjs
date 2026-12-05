/*
 * One double-click that does exactly one thing: allow real posts.
 *
 * The setup wizard asks seven groups of questions; walking all of them just to
 * change one line is the kind of step that does not get done. This script only
 * flips PUBLISH_GUARD_MODE, refuses when the two things publishing needs are
 * missing, and says in plain Persian what to do next.
 *
 * It cannot publish anything by itself. After it runs, the publish switch in the
 * panel still has to be opened, and gate 3 and the technical check still apply to
 * every single post.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV = path.join(ROOT, '.env');

const c = { reset: '\x1b[0m', dim: '\x1b[2m', red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', bold: '\x1b[1m' };
const say = line => console.log(line ?? '');
const ok = line => say(`  ${c.green}✓${c.reset} ${line}`);
const bad = line => say(`  ${c.red}✗${c.reset} ${line}`);
const warn = line => say(`  ${c.yellow}!${c.reset} ${line}`);
const head = title => { say(''); say(`  ${c.bold}${title}${c.reset}`); say(''); };

function readEnv(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
    if (match) out[match[1]] = match[2];
  }
  return out;
}

function setEnvLine(text, key, value) {
  const pattern = new RegExp(`^\\s*${key}\\s*=.*$`, 'm');
  if (pattern.test(text)) return text.replace(pattern, `${key}=${value}`);
  return `${text.replace(/\s*$/, '')}\n${key}=${value}\n`;
}

function channelFromSettings() {
  /* The channel the owner saved in the panel, read without starting a server. */
  const dbFile = path.join(ROOT, 'data', 'nasra.sqlite');
  if (!fs.existsSync(dbFile)) return '';
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(dbFile, { readOnly: true });
    const row = db.prepare("SELECT value_json FROM studio_settings WHERE key='general'").get();
    db.close();
    const parsed = row ? JSON.parse(row.value_json) : {};
    return String(parsed.tg_channel_id || '').trim();
  } catch {
    return '';
  }
}

if (!fs.existsSync(ENV)) {
  head('اول راه‌اندازی');
  bad('فایل .env پیدا نشد.');
  say('  یک بار روی nasra-setup.bat دوبار کلیک کنید، بعد دوباره این فایل.');
  process.exit(1);
}

const env = readEnv(ENV);
const token = String(env.TG_BOT_TOKEN || '').trim();
let channel = String(env.TELEGRAM_CHANNEL_ID || '').trim();
if (!channel) channel = channelFromSettings();
const link = channel.match(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/(?:s\/)?([A-Za-z0-9_]{4,})\/?$/i);
if (link) channel = `@${link[1]}`;
else if (/^[A-Za-z][A-Za-z0-9_]{3,}$/.test(channel)) channel = `@${channel}`;

head('بررسی دو چیز لازم');

let problem = false;
if (token) ok('توکن ربات تلگرام: تنظیم شده');
else { bad('توکن ربات تلگرام: تنظیم نشده'); problem = true; }

if (channel) ok(`کانال مقصد: ${channel}`);
else { bad('کانال مقصد: تنظیم نشده'); problem = true; }

if (problem) {
  say('');
  say('  بدون این دو، هیچ پستی نمی‌تواند برود؛ برای همین چیزی را عوض نکردم.');
  say('');
  say('  ۱) روی nasra-settings.bat دوبار کلیک کنید و توکن ربات را وارد کنید');
  say('  ۲) در پنل → تنظیمات → «Chat ID کانال تلگرام» → @نام_کاربری_کانال');
  say('  ۳) بعد دوباره همین فایل را اجرا کنید');
  say('');
  process.exit(1);
}

/* A backup before touching anything, like the settings wizard does. */
const original = fs.readFileSync(ENV, 'utf8');
fs.writeFileSync(`${ENV}.bak-${Date.now()}`, original, { mode: 0o600 });

let next = setEnvLine(original, 'PUBLISH_GUARD_MODE', 'live');
/* Keep the channel in .env too: the guard and the panel then agree even if the
   database is restored from an older backup. */
next = setEnvLine(next, 'TELEGRAM_CHANNEL_ID', channel);
fs.writeFileSync(ENV, next, { mode: 0o600 });

head('تمام شد');
ok('حالت انتشار روی live گذاشته شد');
ok(`کانال مجاز: ${channel}`);
say('');
say('  حالا این دو کار:');
say(`  ۱) پنجرهٔ سرور را با ${c.bold}Ctrl+C${c.reset} ببندید`);
say(`  ۲) روی ${c.bold}nasra-start.bat${c.reset} دوبار کلیک کنید`);
say('');
say(`  بعد در پنل → ${c.bold}اتوپایلوت${c.reset} → کارت ${c.bold}«شیر انتشار»${c.reset}`);
say('  باید بنویسد: live — ارسال واقعی');
say('');
say(`  ${c.dim}هیچ پستی خودش نمی‌رود: تا دکمهٔ «باز کردن انتشار» را نزنید، همه چیز قفل است.${c.reset}`);
say(`  ${c.dim}برگرداندن به حالت ایمن: همین فایل نیست؛ از دکمهٔ «قفل کردن» در همان کارت استفاده کنید.${c.reset}`);
say('');
