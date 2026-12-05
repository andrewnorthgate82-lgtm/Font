/*
 * The two places the owner got stuck, pinned down.
 *
 * Both were reported from the owner's own phone, not from a code review:
 *
 *   1. The gate-1 message carries four format buttons, all of which mean
 *      "approve". Pressing a second one answered "already decided" — in English,
 *      half a sentence — and left the other three looking exactly as live as the
 *      one that had worked.
 *   2. A failed fact-check sent one line of bad news with no next step, and left
 *      the content in FACTCHECK_FAIL, where nothing on the panel offered a way
 *      out.
 *
 * The rules asserted here: every answer to the owner is Persian, a second press
 * never moves the content again, and every stop that blocks the owner carries at
 * least one button that actually unblocks it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { openSqliteD1 } from '../server/d1-sqlite.mjs';
import worker from '../worker.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OWNER = '555000111';
const SECRET = 'tg-secret-for-tests';

function freshDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nasra-owner-'));
  return openSqliteD1({ file: path.join(dir, 'db.sqlite'), schemaFile: path.join(ROOT, 'schema.sql') });
}

/* Every outgoing Telegram call is recorded instead of sent. Nothing in these
   tests may reach the network. */
function intercept() {
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(typeof input === 'string' ? input : input?.url);
    sent.push({ url, body: init.body ? JSON.parse(init.body) : {} });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 77 } }), { headers: { 'Content-Type': 'application/json' } });
  };
  return { sent, restore: () => { globalThis.fetch = realFetch; } };
}

const env = db => ({
  DB: db,
  OWNER_PASSWORD: 'p'.repeat(20),
  SESSION_SECRET: 's'.repeat(40),
  PREVIEW_MODE: '0',
  TG_BOT_TOKEN: '000:test',
  TG_OWNER_CHAT_ID: OWNER,
  TG_SECRET: SECRET,
  AI_PROVIDER: 'openai_compatible',
  AI_API_KEY: 'k'
});

let updateId = 100;
async function press(env_, db, data) {
  const ctx = { waitUntil(promise) { return promise?.catch?.(() => {}) ?? promise; } };
  const update = {
    update_id: ++updateId,
    callback_query: {
      id: `cb-${updateId}`,
      from: { id: Number(OWNER) },
      message: { message_id: 42, chat: { id: Number(OWNER) }, text: 'ایده — گیت ۱\nسوژهٔ آزمایشی\n\nتصمیم شما؟' },
      data
    }
  };
  const response = await worker.fetch(new Request('http://localhost/webhooks/telegram', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': SECRET },
    body: JSON.stringify(update)
  }), env_, ctx);
  assert.equal(response.status, 200, 'the webhook always answers 200, even on a duplicate press');
  /* processTelegramUpdate runs inside waitUntil; awaited above through the stub. */
  await new Promise(resolve => setTimeout(resolve, 60));
  return response;
}

async function seedGate1(db) {
  const now = new Date().toISOString();
  const ideas = { ideas: [
    { format: 'reel', hook: 'سه نشانهٔ خبر جعلی', angle: 'آموزش سریع', key_message: 'منبع را ببین', cta: 'ذخیره کن', effort: 'کم' },
    { format: 'carousel', hook: 'چطور منبع را چک کنیم', angle: 'گام‌به‌گام', key_message: 'چک‌لیست', cta: 'اسلایدها را ورق بزن', effort: 'کم' },
    { format: 'post', hook: 'یک نکته', angle: 'کوتاه', key_message: 'ساده', cta: 'بخوان', effort: 'کم' },
    { format: 'story', hook: 'نظرسنجی', angle: 'تعاملی', key_message: 'نظر تو؟', cta: 'رأی بده', effort: 'کم' }
  ] };
  await db.prepare(`INSERT INTO content_items (id,title,pillar,state,state_version,current_version,selected_format,selected_idea_index,ideation_json,media_links_json,editorial_json,created_at,updated_at)
    VALUES ('c-gate','سوژهٔ آزمایشی','سواد خبری','GATE1_PENDING',1,1,'reel',0,?, '[]','{}',?,?)`).bind(JSON.stringify(ideas), now, now).run();
  await db.prepare(`INSERT INTO gate_decisions (id,content_id,gate_number,version,status,created_at) VALUES ('g-1','c-gate',1,1,'PENDING',?)`).bind(now).run();
}

test('the four format buttons approve once; the second press answers in Persian and closes the keyboard', async t => {
  const db = freshDb();
  const e = env(db);
  const wire = intercept();
  t.after(() => { wire.restore(); db.close(); });
  await seedGate1(db);

  await press(e, db, 'idea:g-1:0');
  const afterFirst = await db.prepare("SELECT status,decision FROM gate_decisions WHERE id='g-1'").first();
  assert.equal(afterFirst.status, 'APPROVED', 'the first press is the decision');
  const state1 = await db.prepare("SELECT state,current_version FROM content_items WHERE id='c-gate'").first();
  assert.equal(state1.state, 'SCRIPTING', 'and it moves the content exactly once');

  /* The keyboard is cleared, so the three remaining format buttons are gone. */
  const cleared = wire.sent.find(entry => /editMessageReplyMarkup$/.test(entry.url));
  assert.ok(cleared, 'the answered message must lose its dead buttons');
  assert.deepEqual(cleared.body.reply_markup, { inline_keyboard: [] });

  wire.sent.length = 0;
  await press(e, db, 'idea:g-1:2');

  const afterSecond = await db.prepare("SELECT status,decision FROM gate_decisions WHERE id='g-1'").first();
  assert.equal(afterSecond.status, 'APPROVED');
  assert.equal(afterSecond.decision, 'APPROVE', 'the second press changes nothing');
  const state2 = await db.prepare("SELECT state,current_version FROM content_items WHERE id='c-gate'").first();
  assert.equal(state2.state, state1.state, 'and never moves the content again');
  assert.equal(state2.current_version, state1.current_version, 'no extra version is created');

  const toast = wire.sent.find(entry => /answerCallbackQuery$/.test(entry.url));
  assert.ok(toast, 'the press is acknowledged');
  assert.match(String(toast.body.text), /[\u0600-\u06FF]/, 'the toast is Persian');
  assert.doesNotMatch(String(toast.body.text), /already/i);

  /* And nothing the owner can see is left in English. */
  const visible = wire.sent.map(entry => JSON.stringify(entry.body)).join('\n');
  assert.doesNotMatch(visible, /already decided/i, 'the English half-sentence is gone');
});

test('a failed fact-check says why and carries the two buttons that unblock it', async t => {
  const db = freshDb();
  const e = env(db);
  const wire = intercept();
  t.after(() => { wire.restore(); db.close(); });

  const now = new Date().toISOString();
  /* A content item stopped by the fact-checker, as processAgentJob leaves it. */
  await db.prepare(`INSERT INTO content_items (id,title,pillar,state,state_version,current_version,selected_format,fact_check_json,media_links_json,editorial_json,created_at,updated_at)
    VALUES ('c-fail','یک نکتهٔ کاربردی دربارهٔ سواد خبری','سواد خبری','FACTCHECK_FAIL',1,1,'post',?, '[]','{}',?,?)`)
    .bind(JSON.stringify({ overall: 'needs_changes', notes: 'ادعا منبع ندارد', claims: [{ claim: '۷۰ درصد اخبار جعلی…', verdict: 'منبع ندارد', fix_suggestion: 'آمار را حذف کن' }] }), now, now).run();

  /* The Telegram notice built on failure: built by the worker, asserted from source
     so the wording and the buttons cannot drift apart. */
  const source = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  const failBlock = source.slice(source.indexOf("agentId === 'fact_checker'"), source.indexOf("await setContentState(db, contentId, 'GATE2_PENDING'"));
  assert.match(failBlock, /repair:\$\{contentId\}/, 'the notice offers the repair button');
  assert.match(failBlock, /drop:\$\{contentId\}/, 'and the one that drops the topic');
  assert.match(failBlock, /چه کار کنید/, 'and says what to do next instead of only what happened');

  /* Tapping "rewrite it" moves the content back into the pipeline. */
  await press(e, db, 'repair:c-fail');
  const moved = await db.prepare("SELECT state FROM content_items WHERE id='c-fail'").first();
  assert.equal(moved.state, 'SCRIPTING', 'the repair queues a rewrite, it does not just retry blindly');
  const job = await db.prepare("SELECT agent_id,payload_json FROM jobs WHERE content_id='c-fail' ORDER BY created_at DESC LIMIT 1").first();
  assert.equal(job.agent_id, 'scriptwriter');
  assert.match(String(job.payload_json), /ادعاهای ردشده|راستی‌آزمایی/, 'the rewrite is told what went wrong');
  const reply = wire.sent.map(entry => JSON.stringify(entry.body)).join('\n');
  assert.match(reply, /بازنویسی|re-write|در حال بازنویسی/, 'the tap is confirmed in Persian');

  /* Tapping "drop it" is an outcome, not an error. */
  const db2 = freshDb();
  try {
    const e2 = env(db2);
    await db2.prepare(`INSERT INTO content_items (id,title,pillar,state,state_version,current_version,created_at,updated_at)
      VALUES ('c2','سوژهٔ گیرکرده','سواد خبری','FACTCHECK_FAIL',1,1,?,?)`).bind(now, now).run();
    await press(e2, db2, 'drop:c2');
    const dropped = await db2.prepare("SELECT state FROM content_items WHERE id='c2'").first();
    assert.equal(dropped.state, 'REJECTED');
  } finally {
    db2.close();
  }
});

test('the content page offers the repair itself, in Persian, with one button', () => {
  const pages = fs.readFileSync(path.join(ROOT, 'public/js/pages.js'), 'utf8');
  assert.match(pages, /function factFailCard/, 'the failure has its own explanation, not a one-line notice');
  assert.match(pages, /id="facts-repair"/, 'and one obvious button that fixes it');
  assert.match(pages, /id="facts-drop"/, 'plus one that drops the topic');
  assert.match(pages, /repair-facts/, 'both call real endpoints, not dead markup');
  assert.doesNotMatch(pages, /already decided — /, 'the English half-sentence is gone');

  const workerSrc = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  assert.match(workerSrc, /parts\[3\] === 'repair-facts'/, 'the endpoint exists');
  assert.match(workerSrc, /parts\[3\] === 'drop'/, 'and so does the drop endpoint');
  assert.match(workerSrc, /async function startFactRepair/, 'both the panel and the bot share one repair');
});

test('the panel route does the same repair, and refuses politely when nothing is blocked', async t => {
  const db = freshDb();
  const e = env(db);
  const wire = intercept();
  t.after(() => { wire.restore(); db.close(); });

  const login = await worker.fetch(new Request('http://localhost/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: e.OWNER_PASSWORD, embedded: true })
  }), e, {});
  const session = await login.json();
  const authed = (pathname, body = {}) => worker.fetch(new Request(`http://localhost${pathname}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.session_token}`, 'X-Nasra-Session': session.session_token, 'X-CSRF-Token': session.csrf_token },
    body: JSON.stringify(body)
  }), e, { waitUntil(promise) { return promise?.catch?.(() => {}) ?? promise; } });

  const now = new Date().toISOString();
  await db.prepare(`INSERT INTO content_items (id,title,pillar,state,state_version,current_version,created_at,updated_at)
    VALUES ('c-ok','سوژهٔ سالم','سواد خبری','GATE1_PENDING',1,1,?,?)`).bind(now, now).run();
  const refused = await authed('/api/content/c-ok/repair-facts', {});
  assert.equal(refused.status, 409, 'a healthy item is not "repaired"');
  assert.equal((await refused.json()).error.code, 'NOT_BLOCKED');

  await db.prepare(`INSERT INTO content_items (id,title,pillar,state,state_version,current_version,created_at,updated_at)
    VALUES ('c-bad','سوژهٔ گیرکرده','سواد خبری','FACTCHECK_FAIL',1,1,?,?)`).bind(now, now).run();
  const repaired = await authed('/api/content/c-bad/repair-facts', {});
  assert.equal(repaired.status, 200);
  assert.equal((await repaired.json()).data.state, 'SCRIPTING');
  /* Dropping is asserted on its own blocked item: once the repair has run the
     content is back in SCRIPTING, which is a state it left on purpose. */
  await db.prepare(`INSERT INTO content_items (id,title,pillar,state,state_version,current_version,created_at,updated_at)
    VALUES ('c-drop','سوژهٔ ردشدنی','سواد خبری','FACTCHECK_FAIL',1,1,?,?)`).bind(now, now).run();
  const dropped = await authed('/api/content/c-drop/drop', {});
  assert.equal(dropped.status, 200);
  const row = await db.prepare("SELECT state FROM content_items WHERE id='c-drop'").first();
  assert.equal(row.state, 'REJECTED');
  assert.doesNotMatch(JSON.stringify(await dropped.json()), /error/i, 'dropping a stuck topic is an outcome, not a failure');
});

test('a rewrite always gets its own fact-check, and a parked item is not a dead end', async t => {
  /*
   * Found by running the repair for real: the rewrite completed, the follow-up
   * fact-check was never queued, and the item sat in FACT_CHECKING forever.
   * The cause was the idempotency key `fact:<id>:v<version>`: a repair rewrites
   * at the same version, so the insert was treated as a duplicate of the check
   * that had already run on the old text. The key now includes the job that
   * produced the script, and the "parked with no job" state is repairable too.
   */
  const source = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  assert.match(source, /idempotencyKey: `fact:\$\{contentId\}:v\$\{fresh\.current_version\}:\$\{job\.id\}`/,
    'the fact-check key must distinguish one rewrite from another at the same version');
  assert.match(source, /FACT_CHECKING: \[[^\]]*'SCRIPTING'/, 'a rewrite may re-enter scripting from the checking state');

  const db = freshDb();
  const e = env(db);
  const wire = intercept();
  t.after(() => { wire.restore(); db.close(); });
  const now = new Date().toISOString();

  /* Parked in FACT_CHECKING with nothing left to run it: the silent dead end. */
  await db.prepare(`INSERT INTO content_items (id,title,pillar,state,state_version,current_version,created_at,updated_at)
    VALUES ('c-stuck','سوژهٔ معلق','سواد خبری','FACT_CHECKING',1,1,?,?)`).bind(now, now).run();

  const login = await worker.fetch(new Request('http://localhost/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: e.OWNER_PASSWORD, embedded: true })
  }), e, {});
  const session = await login.json();
  const response = await worker.fetch(new Request('http://localhost/api/content/c-stuck/repair-facts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.session_token}`, 'X-Nasra-Session': session.session_token, 'X-CSRF-Token': session.csrf_token },
    body: '{}'
  }), e, { waitUntil(promise) { return promise?.catch?.(() => {}) ?? promise; } });
  assert.equal(response.status, 200, 'the owner gets the same button for the silent version of the same problem');
  const state = await db.prepare("SELECT state FROM content_items WHERE id='c-stuck'").first();
  assert.equal(state.state, 'SCRIPTING');
});

test('the repair starts immediately, not on the next scheduler tick', async () => {
  /*
   * The repair queued a scriptwriter job and then looked for it under the name
   * 'PENDING'. Jobs waiting to run are 'QUEUED', so the lookup found nothing, the
   * job was never started, and the owner watched an idle screen for up to a
   * minute. The status set has to match the schema.
   */
  const source = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  const repair = source.slice(source.indexOf('async function startFactRepair'), source.indexOf('async function dropBlockedContent'));
  const jobLookup = repair.slice(repair.indexOf("agent_id='scriptwriter'") - 120, repair.indexOf('if (job)'));
  assert.doesNotMatch(jobLookup, /'PENDING'/, 'no job is ever in a PENDING status');
  assert.match(jobLookup, /status IN \('QUEUED','RETRY','RUNNING'\)/, 'the scriptwriter job is found under its real status');
  assert.match(repair, /status IN \('QUEUED','RETRY','RUNNING'\)/, 'the lookup uses the real job statuses');
  assert.match(repair, /ctx\?\.waitUntil\?\.\(drainContentJobs/, 'and the job is started right away');
});
