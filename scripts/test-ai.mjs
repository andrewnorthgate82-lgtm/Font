#!/usr/bin/env node
/*
 * "Does my AI key work?" — one command, no panel, no pipeline.
 *
 *   node scripts/test-ai.mjs
 *
 * It reads the same .env the app reads, asks the provider the same way the agents
 * do, and prints the provider's own words on failure. Nothing is generated, no
 * content is created, and no token beyond one short probe is spent.
 */
import path from 'node:path';
import fs from 'node:fs';

const ROOT = path.resolve(import.meta.dirname, '..');
const { loadEnvFiles, readConfig, workerEnv } = await import('../server/env.mjs');

loadEnvFiles(ROOT, '.env');
const config = readConfig(process.env, { rootDir: ROOT });
const env = workerEnv(config, process.env);

const provider = String(env.AI_PROVIDER || '').trim();
if (!provider) {
  console.log('✗ .env هیچ AI_PROVIDER ندارد. یعنی هیچ کلید هوش مصنوعی وصل نیست.');
  console.log('  در .env این چهار خط را پر کنید:');
  console.log('    AI_PROVIDER=openai_compatible');
  console.log('    AI_BASE_URL=https://freemodel.in/v1');
  console.log('    AI_API_KEY=کلید-شما');
  console.log('    AI_MODEL=gpt-6-luna');
  process.exit(1);
}
if (provider !== 'workers_ai' && !env.AI_API_KEY) {
  console.log(`✗ AI_PROVIDER=${provider} است ولی AI_API_KEY خالی است.`);
  process.exit(1);
}
if (provider === 'openai_compatible' || provider === 'openai') {
  const base = String(env.AI_BASE_URL || (provider === 'openai' ? 'https://api.openai.com/v1' : '')).replace(/\/+$/, '');
  if (!base) {
    console.log('✗ برای openai_compatible باید AI_BASE_URL را بگذارید (مثلاً https://freemodel.in/v1).');
    process.exit(1);
  }
  if (!env.AI_MODEL) {
    console.log('✗ برای openai_compatible باید AI_MODEL را بگذارید (نام مدل از صفحهٔ همان سرویس).');
    process.exit(1);
  }
}

/* The probe calls the provider directly instead of going through the worker's
   HTTP route: that route needs an owner session, and the whole point of this
   command is to work before the panel can be trusted. */
const started = Date.now();
console.log(`provider: ${provider}`);
console.log(`base url: ${provider === 'gemini' ? 'https://generativelanguage.googleapis.com' : env.AI_BASE_URL || 'https://api.openai.com/v1'}`);
console.log(`model:    ${env.AI_MODEL || '(خودکار از فهرست سرویس)'}`);
console.log('در حال آزمودن…\n');

const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 60000);
try {
  const messages = [
    { role: 'system', content: 'You are a connectivity probe. Reply with JSON only.' },
    { role: 'user', content: '{"ok":true}' }
  ];
  let text = '';
  let model = env.AI_MODEL || '';
  if (provider === 'gemini') {
    const base = 'https://generativelanguage.googleapis.com/v1beta';
    /* Empty AI_MODEL: ask Google which models exist, exactly like the runtime. */
    if (!model) {
      const list = await fetch(`${base}/models`, { headers: { 'x-goog-api-key': env.AI_API_KEY }, signal: controller.signal });
      const data = await list.json().catch(() => ({}));
      if (!list.ok) throw Object.assign(new Error(data?.error?.message || `HTTP ${list.status}`), { code: 'MODEL_LIST_FAILED' });
      const usable = (data.models || [])
        .map(m => String(m.name || '').replace(/^models\//, ''))
        .filter(id => /flash|pro/i.test(id) && !/embedding|image|tts|veo|gemma|learnlm|vision/i.test(id));
      model = usable.sort().pop() || '';
      console.log(`  (از فهرست گوگل انتخاب شد: ${model})`);
      if (!model) throw Object.assign(new Error('هیچ مدل متنی در فهرست گوگل پیدا نشد'), { code: 'NO_MODEL' });
    }
    const response = await fetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.AI_API_KEY },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: messages.slice(1).map(m => m.content).join('\n') }] }], generationConfig: { maxOutputTokens: 32, responseMimeType: 'application/json' } }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data?.error?.message || `HTTP ${response.status}`), { code: `HTTP_${response.status}` });
    text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
  } else if (provider === 'openai_compatible' || provider === 'openai') {
    const base = String(env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.AI_API_KEY}` },
      body: JSON.stringify({ model, messages, max_tokens: 32, temperature: 0, response_format: { type: 'json_object' } }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data?.error?.message || data?.message || `HTTP ${response.status}`;
      throw Object.assign(new Error(detail), { code: `HTTP_${response.status}` });
    }
    text = data.choices?.[0]?.message?.content || '';
    model = data.model || model;
  } else {
    throw Object.assign(new Error('این دستور فقط gemini و openai_compatible را آزمون می‌کند'), { code: 'UNSUPPORTED' });
  }
  let jsonOk = false;
  try { JSON.parse(String(text).replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()); jsonOk = true; } catch { jsonOk = false; }
  console.log(`✓ وصل شد — مدل: ${model || '(نامشخص)'} · ${Date.now() - started}ms · JSON معتبر: ${jsonOk ? 'بله' : 'خیر'}`);
  console.log(`  نمونهٔ پاسخ: ${String(text).slice(0, 120)}`);
} catch (error) {
  console.log('✗ وصل نشد');
  if (error.name === 'AbortError') console.log('  پیام: بیش از ۶۰ ثانیه بی‌جواب ماند (شبکه یا فیلترشکن را بررسی کنید)');
  else {
    console.log(`  کد: ${error.code || 'ERROR'}`);
    console.log(`  پیام: ${error.message}`);
    console.log('', hint(error));
  }
} finally {
  clearTimeout(timeout);
}

function hint(error) {
  const code = String(error.code || '');
  const msg = String(error.message || '');
  if (code === 'HTTP_401' || code === 'HTTP_403') return 'یعنی کلید اشتباه یا منقضی است. کلید را دوباره از پنل همان سرویس کپی کنید.';
  if (code === 'HTTP_404') return 'یعنی نام مدل یا آدرس سرویس غلط است. نام مدل را عیناً از صفحهٔ مدل‌های همان سرویس بردارید (مثلاً gpt-6-luna).';
  if (code === 'HTTP_402') return 'یعنی سهمیهٔ رایگان تمام شده است.';
  if (code === 'HTTP_429') return 'یعنی تعداد درخواست در دقیقه زیاد بوده؛ چند دقیقه بعد دوباره تلاش کنید.';
  if (/ENOTFOUND|EAI_AGAIN|fetch failed|network/i.test(msg)) return 'یعنی شبکه به آن سرویس نرسید. فیلترشکن یا اتصال را بررسی کنید.';
  return '';
}
