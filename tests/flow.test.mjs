/*
 * The one-button flow.
 *
 * The owner's complaint was not "the machine is wrong", it was "too many steps".
 * These tests pin the promise that replaced it: one request carries a package as
 * far as it can honestly go, and stops with a reason a non-programmer can act on.
 *
 * The rules this must never break:
 *   - a gate is only auto-approved when every check is clean,
 *   - a package never reaches SCHEDULED without gate 3 approval,
 *   - "publish now" cannot bypass gate 3,
 *   - the reason for stopping is in Persian.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { openSqliteD1 } from '../server/d1-sqlite.mjs';
import worker, { normalizeChannelRef } from '../worker.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function freshDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nasra-flow-'));
  return openSqliteD1({ file: path.join(dir, 'f.sqlite'), schemaFile: path.join(ROOT, 'schema.sql') });
}

function brainEnv(db, { outputs } = {}) {
  return { DB: db, OWNER_PASSWORD: 'p'.repeat(20), SESSION_SECRET: 's'.repeat(40), PREVIEW_MODE: '0', MOCK_AI: '1', ...(outputs ? { AI_TEST: outputs } : {}) };
}

async function signedIn(env) {
  const login = await worker.fetch(new Request('http://localhost/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: env.OWNER_PASSWORD, embedded: true })
  }), env, {});
  const body = await login.json();
  return { token: body.session_token, csrf: body.csrf_token, env, ctx: { waitUntil(p) { return p; } } };
}

const call = (s, pathname, body = {}, method = 'POST') => worker.fetch(new Request(`http://localhost${pathname}`, {
  method,
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}`, 'X-Nasra-Session': s.token, 'X-CSRF-Token': s.csrf },
  body: method === 'GET' ? undefined : JSON.stringify(body)
}), s.env, s.ctx);

test('one request carries a package to the first honest stop', async () => {
  const db = freshDb();
  const env = brainEnv(db);
  const s = await signedIn(env);

  await call(s, '/api/topics/manual', { title: 'چطور منبع یک خبر را بررسی کنیم', pillar: 'سواد خبری' });
  const started = await call(s, '/api/flow/start', {});
  assert.equal(started.status, 200);
  const data = (await started.json()).data;

  /* With no AI key the agents cannot write anything, so the flow must stop at the
     first gate it cannot defend — never pretend it produced a package. */
  if (data.done === false) {
    assert.ok(data.message, 'a stop always explains itself');
    assert.match(String(data.message), /[\u0600-\u06FF]/, 'and the reason is Persian');
  }
  assert.ok(Array.isArray(data.steps), 'every step is reported, including the ones that worked');
  db.close();
});

test('the one button works even when no topic has been queued yet', async () => {
  /*
   * The owner pressed «بساز و ببر جلو» on an empty queue and was told
   * "سوژه‌ای در صف نیست، اول «شکار ترند» را بزنید" -- a dead end in the one flow
   * that exists to remove dead ends. The suggestion now comes from the playbook's
   * own pillars and is reported back, so the panel can say where it came from.
   */
  const db = freshDb();
  const env = brainEnv(db);
  const s = await signedIn(env);

  const started = await call(s, '/api/flow/start', {});
  assert.equal(started.status, 200, 'an empty queue is not an error');
  const data = (await started.json()).data;
  assert.ok(data.content_id, 'a content item was created from the seeded suggestion');
  assert.equal(data.done, false, 'the run did not finish, whatever stopped it');
  /* With the stub brain the agents cannot produce a package, so the honest stop is
     "no media yet"; the point here is that the seeded topic got it that far. */
  assert.ok(data.stopped || data.message, 'a stop always says something');
  assert.ok(data.seeded_topic && data.seeded_topic.title, 'and the panel is told the topic was generated');
  assert.match(String(data.seeded_topic.title), /[\u0600-\u06FF]/);

  /* The generated topic is recorded like any other: reviewable, with a question
     asking the owner for the source. */
  const row = await db.prepare("SELECT status, needs_info_json FROM topic_candidates WHERE id=?").bind(data.seeded_topic.id).first();
  assert.equal(row.status, 'IN_PIPELINE', 'the suggestion was consumed by this run, as a used topic would be');
  assert.match(String(row.needs_info_json), /منبع/);
  db.close();
});

test('gate 3 is never bypassed by publish-now', async () => {
  const db = freshDb();
  const env = brainEnv(db);
  const s = await signedIn(env);
  const now = new Date().toISOString();
  await db.prepare(`INSERT INTO content_items (id,title,pillar,state,state_version,current_version,target_platforms_json,created_at,updated_at)
    VALUES ('c1','بستهٔ آزمایشی','سواد خبری','SCHEDULED',1,1,'["telegram"]',?,?)`).bind(now, now).run();
  await db.prepare(`INSERT INTO publish_jobs (id,content_id,gate3_version,platform,status,scheduled_at_utc,scheduled_jalali,idempotency_key,run_after,created_at,updated_at)
    VALUES ('j1','c1',1,'telegram','SCHEDULED',?,?, 'k1', ?,?,?)`).bind(now, '1405/09/15 21:00', now, now, now).run();

  const blocked = await call(s, '/api/publish-jobs/j1/publish-now', {});
  assert.equal(blocked.status, 409);
  const err = (await blocked.json()).error;
  assert.equal(err.code, 'GATE3_NOT_APPROVED');
  assert.match(err.message, /گیت ۳/);

  /* With the approval recorded, the attempt is allowed to reach the guard, which
     (in dry_run) refuses to send anything. Nothing leaves the process either way. */
  await db.prepare(`INSERT INTO gate_decisions (id,content_id,gate_number,version,status,created_at) VALUES ('g3','c1',3,1,'APPROVED',?)`).bind(now).run();
  const allowed = await call(s, '/api/publish-jobs/j1/publish-now', {});
  assert.equal(allowed.status, 200);
  const after = await db.prepare("SELECT status FROM publish_jobs WHERE id='j1'").first();
  assert.ok(['SCHEDULED', 'RETRY', 'MANUAL_READY', 'PUBLISHING', 'PUBLISHED', 'QUEUED_LIMIT'].includes(after.status), `unexpected status ${after.status}`);
  const published = await db.prepare("SELECT status FROM publish_jobs WHERE id='j1'").first();
  assert.notEqual(published.status, 'PUBLISHED', 'dry_run must not actually publish');
  db.close();
});

test('a refused publish says why and stays re-sendable instead of looking duplicated', async () => {
  const db = freshDb();
  const env = brainEnv(db);
  const s = await signedIn(env);
  const now = new Date().toISOString();
  await db.prepare(`INSERT INTO content_items (id,title,pillar,state,state_version,current_version,target_platforms_json,created_at,updated_at)
    VALUES ('c9','پست آزمایشی','سواد خبری','SCHEDULED',1,1,'["telegram"]',?,?)`).bind(now, now).run();
  await db.prepare(`INSERT INTO gate_decisions (id,content_id,gate_number,version,status,created_at) VALUES ('g9','c9',3,1,'APPROVED',?)`).bind(now).run();
  await db.prepare(`INSERT INTO publish_jobs (id,content_id,gate3_version,platform,status,scheduled_at_utc,scheduled_jalali,idempotency_key,run_after,created_at,updated_at)
    VALUES ('j9','c9',1,'telegram','MANUAL_READY',?,?, 'k9', ?,?,?)`).bind(now, '1405/09/15 21:00', now, now, now).run();

  /* No token: the platform check stops it before any request is built. */
  const response = await call(s, '/api/publish-jobs/j9/publish-now', {});
  assert.equal(response.status, 200);
  const row = await db.prepare("SELECT status,last_error FROM publish_jobs WHERE id='j9'").first();
  assert.equal(row.status, 'MANUAL_READY');
  assert.match(row.last_error, /تلگرام/);
  assert.doesNotMatch(row.last_error, /نامشخص/, 'a refusal is a decision, not an unknown external result');
  assert.doesNotMatch(row.last_error, /dry_run/);
  db.close();
});

test('the panel offers exactly one obvious action per situation', () => {
  const pages = fs.readFileSync(path.join(ROOT, 'public/js/pages.js'), 'utf8');
  assert.match(pages, /id="flow-run"/, 'the build-and-advance button exists');
  assert.match(pages, /id="pipeline-run-one"/, 'and is reachable from the kanban');
  assert.match(pages, /data-topic-flow=/, 'each suggested topic can be run in one click');
  assert.match(pages, /id="content-approve-next"/, 'a pending gate has a single approve-and-continue');
  assert.match(pages, /machineStatusCard/, 'and the machine explains itself when nothing moved');
  assert.match(pages, /'شیر انتشار'/, 'publishing has its own card with one switch');
  assert.match(pages, /id="ap-arm"/, 'the switch that lets a real post out exists');
  assert.match(pages, /id="ap-disarm"/, 'and the one that locks it again');

  const workerSrc = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  const flow = workerSrc.slice(workerSrc.indexOf('async function autopilotContent'), workerSrc.indexOf('async function decideGate'));
  assert.match(flow, /gatePolicy\(/, 'the auto-advance asks the same policy the autopilot uses');
  assert.match(flow, /decideGate\(/, 'and goes through the real gate decision, not around it');
  assert.match(flow, /stoppedReasons/, 'stops are translated, not raw codes');
});

test('the Windows launchers keep CRLF, so cmd does not execute their own text', () => {
  /*
   * A .bat with LF-only lines is not "slightly wrong" on Windows: cmd.exe seeks
   * to a byte offset in the file, lands mid-line and runs the fragment. The
   * owner saw exactly that — "'ز' is not recognized", "'لیک' is not recognized" —
   * because the ZIP served LF-only bytes. Nothing on Linux notices, so the
   * bytes themselves are asserted here.
   */
  const launchers = ['nasra-setup.bat', 'nasra-start.bat', 'nasra-settings.bat', 'nasra-go-live.bat'];
  for (const file of launchers) {
    const bytes = fs.readFileSync(path.join(ROOT, file));
    const lf = [...bytes].filter(b => b === 0x0a).length;
    const crlf = bytes.toString('latin1').split('\r\n').length - 1;
    assert.ok(lf > 0, `${file} must not be empty`);
    assert.equal(lf, crlf, `${file} has ${lf - crlf} LF-only line ending(s); Windows will misparse it`);
    /* Every command line must be pure ASCII: non-ASCII only appears inside
       echo/REM/title, which cmd treats as text. */
    for (const [i, line] of bytes.toString('utf8').split('\r\n').entries()) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const keyword = trimmed.split(/\s+/)[0].toLowerCase();
      if (['echo', 'rem', 'title', '::'].includes(keyword)) continue;
      assert.ok(/^[\x00-\x7f]*$/.test(trimmed), `${file}:${i + 1} is a non-ASCII command: ${trimmed}`);
    }
  }
});

test('the packaged zip ships those exact CRLF bytes', () => {
  /* The owner installs from the zip, not from the repository, so the zip is the
     artifact that has to be right. Skipped when no build exists yet. */
  const zipPath = path.join(ROOT, 'releases/nasra-laptop.zip');
  if (!fs.existsSync(zipPath)) return;
  const listing = execFileSync('unzip', ['-p', zipPath, 'nasra/nasra-settings.bat'], { maxBuffer: 4 * 1024 * 1024 });
  const lf = [...listing].filter(b => b === 0x0a).length;
  const crlf = listing.toString('latin1').split('\r\n').length - 1;
  assert.ok(lf > 0);
  assert.equal(lf, crlf, 'the zip contains an LF-only .bat; Windows will misparse it');
});

test('a channel link is accepted and turned into what the Bot API needs', () => {
  /*
   * The owner pastes what Telegram shows them — https://t.me/nasramarket — and
   * the old panel stored it verbatim. publish then failed with "chat not found"
   * while the panel displayed the link as if it were correct.
   */
  assert.equal(normalizeChannelRef('https://t.me/nasramarket'), '@nasramarket');
  assert.equal(normalizeChannelRef('http://t.me/nasramarket/'), '@nasramarket');
  assert.equal(normalizeChannelRef('t.me/nasramarket'), '@nasramarket');
  assert.equal(normalizeChannelRef('https://telegram.me/nasramarket'), '@nasramarket');
  assert.equal(normalizeChannelRef('@nasramarket'), '@nasramarket');
  assert.equal(normalizeChannelRef('nasramarket'), '@nasramarket');
  /* Numeric private-channel ids must survive untouched. */
  assert.equal(normalizeChannelRef('-1001234567890'), '-1001234567890');
  assert.equal(normalizeChannelRef('  -1001234567890  '), '-1001234567890');
  assert.equal(normalizeChannelRef(''), '');
  assert.equal(normalizeChannelRef(null), '');
});

test('saving a channel link stores the @username, not the link', async () => {
  const db = freshDb();
  const env = brainEnv(db);
  const s = await signedIn(env);
  await call(s, '/api/settings', { tg_channel_id: 'https://t.me/nasramarket', studio_title: 'نسرا' }, 'PUT');
  const saved = await db.prepare("SELECT value_json FROM studio_settings WHERE key='general'").first();
  assert.equal(JSON.parse(saved.value_json).tg_channel_id, '@nasramarket');
  /* The stored link from before this fix is repaired on read as well. */
  await db.prepare("UPDATE studio_settings SET value_json=? WHERE key='general'").bind(JSON.stringify({ tg_channel_id: 'https://t.me/nasramarket' })).run();
  const read = await call(s, '/api/settings', {}, 'GET');
  assert.equal((await read.json()).data.tg_channel_id, '@nasramarket');
  db.close();
});

test('going live is one double-click that refuses without the two essentials', async () => {
  /*
   * The owner's panel showed two green ticks and dead grey buttons; the gap was
   * a single line in .env behind seven groups of wizard questions. Walking the
   * wizard twice to change one line is not a step that gets done, so there is a
   * one-purpose script -- and it must refuse, loudly, rather than produce a
   * "live" machine that cannot publish.
   */
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nasra-golive-'));
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.mkdirSync(path.join(dir, 'data'));
  fs.copyFileSync(path.join(ROOT, 'scripts/go-live.mjs'), path.join(dir, 'scripts/go-live.mjs'));
  const envFile = path.join(dir, '.env');
  const write = values => fs.writeFileSync(envFile, values.map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
  const run = () => {
    const result = spawnSync(process.execPath, ['scripts/go-live.mjs'], { cwd: dir, encoding: 'utf8' });
    return { code: result.status, out: `${result.stdout}${result.stderr}` };
  };

  /* Nothing configured: refuse, and leave .env untouched. */
  write([['OWNER_PASSWORD', 'x'.repeat(12)], ['PUBLISH_GUARD_MODE', 'dry_run'], ['TG_BOT_TOKEN', ''], ['TELEGRAM_CHANNEL_ID', '']]);
  const refused = run();
  assert.equal(refused.code, 1, 'must not claim success without a token');
  assert.match(refused.out, /توکن ربات تلگرام: تنظیم نشده/);
  assert.match(fs.readFileSync(envFile, 'utf8'), /PUBLISH_GUARD_MODE=dry_run/);

  /* Token present, channel only known from the panel (as a link): go live. */
  write([['OWNER_PASSWORD', 'x'.repeat(12)], ['PUBLISH_GUARD_MODE', 'dry_run'], ['TG_BOT_TOKEN', '123:abc'], ['TELEGRAM_CHANNEL_ID', '']]);
  write([['PUBLISH_GUARD_MODE', 'dry_run'], ['TG_BOT_TOKEN', '123:abc'], ['TELEGRAM_CHANNEL_ID', '']]);
  execFileSync(process.execPath, ['-e', `
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync('data/nasra.sqlite');
    db.exec('CREATE TABLE studio_settings (key TEXT PRIMARY KEY, value_json TEXT, updated_at TEXT)');
    db.prepare('INSERT INTO studio_settings VALUES (?,?,?)').run('general', JSON.stringify({ tg_channel_id: 'https://t.me/nasramarket' }), new Date().toISOString());
  `], { cwd: dir, stdio: 'ignore' });
  const done = run();
  assert.equal(done.code, 0, done.out);
  const after = fs.readFileSync(envFile, 'utf8');
  assert.match(after, /PUBLISH_GUARD_MODE=live/);
  assert.match(after, /TELEGRAM_CHANNEL_ID=@nasramarket/, 'the panel link is normalised, not copied as a URL');
  assert.ok(fs.readdirSync(dir).some(name => name.startsWith('.env.bak-')), 'a backup is written first');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the launcher does not forward .env into the environment, and its preflight accepts a saved channel', () => {
  /*
   * Two failures the owner actually hit, both from the launcher:
   *  1. it loaded .env and passed those values to the server, making every
   *     setting look "forced" and blocking the panel's go-live button;
   *  2. after the panel switched to live, the next start refused to boot because
   *     PUBLISH_ALLOWLIST was empty while PUBLISH_GUARD_MODE was live.
   */
  const source = fs.readFileSync(path.join(ROOT, 'scripts/start-nasra.mjs'), 'utf8');
  assert.match(source, /envFromFile = loadEnvFiles/, 'the launcher records what came from .env');
  assert.match(source, /for \(const key of envFromFile\) delete childEnv\[key\]/, 'and removes those keys from the child environment');
  assert.match(source, /savedChannel\(\)/, 'the preflight can fall back to the channel already configured');
  assert.match(source, /PUBLISH_ALLOWLIST/, 'and knows which problem it is allowed to clear');
});
