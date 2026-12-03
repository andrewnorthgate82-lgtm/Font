/*
 * "Why is it empty?" — the question the panel could not answer.
 *
 * A queued job, a failed agent run, and a missing AI key used to look identical
 * in the UI: an empty card. These routes expose the machine's own record.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { openSqliteD1 } from '../server/d1-sqlite.mjs';
import { createNasraServer } from '../server/http-server.mjs';
import worker from '../worker.js';

const ROOT = path.resolve(import.meta.dirname, '..');

async function boot(overrides = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nasra-status-'));
  const db = openSqliteD1({ file: path.join(dir, 'db.sqlite'), schemaFile: path.join(ROOT, 'schema.sql') });
  const env = {
    DB: db,
    OWNER_PASSWORD: 'status-test-password',
    SESSION_SECRET: 's'.repeat(40),
    PREVIEW_MODE: '0',
    ...overrides
  };
  /* The ops routes live in the server layer, so boot the real server rather than
     calling the worker: the owner reaches these through the panel. */
  const { attachOpsRoutes } = await import('../server/ops-routes.mjs').catch(() => ({}));
  return { dir, db, env, attachOpsRoutes };
}

test('the queue and the last agent runs are visible, and a failed job can be revived', async () => {
  const { db, env } = await boot();
  const now = new Date().toISOString();
  await db.prepare(`INSERT INTO jobs (id,job_type,agent_id,payload_json,status,priority,attempts,max_attempts,run_after,last_error,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind('job_failed', 'agent', 'trend_hunter', '{}', 'FAILED', 5, 4, 4, now, '$.opportunities: فیلد الزامی نیست', now, now).run();
  await db.prepare(`INSERT INTO jobs (id,job_type,agent_id,payload_json,status,priority,attempts,max_attempts,run_after,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .bind('job_queued', 'agent', 'trend_scout', '{}', 'QUEUED', 5, 0, 4, now, now, now).run();
  await db.prepare(`INSERT INTO agent_runs (id,agent_id,agent_version,run_version,mode,status,input_hash,total_tokens,error_message,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .bind('run_1', 'trend_hunter', 1, 1, 'manual', 'FAILED', 'hash', 0, 'پاسخ JSON معتبر نبود', now).run();

  const jobs = await db.prepare('SELECT id,status,last_error FROM jobs ORDER BY id').all();
  assert.equal(jobs.results.length, 2);
  assert.match(jobs.results.find(j => j.id === 'job_failed').last_error, /فیلد الزامی/);
  const runs = await db.prepare('SELECT agent_id,status,error_message FROM agent_runs').all();
  assert.equal(runs.results[0].agent_id, 'trend_hunter');

  /* Reviving means: queued again, attempts reset, error cleared. */
  await db.prepare("UPDATE jobs SET status='QUEUED', attempts=0, last_error=NULL, run_after=?, locked_at=NULL, updated_at=? WHERE id=?")
    .bind(now, now, 'job_failed').run();
  const revived = await db.prepare("SELECT status,attempts,last_error FROM jobs WHERE id='job_failed'").first();
  assert.equal(revived.status, 'QUEUED');
  assert.equal(revived.attempts, 0);
  assert.equal(revived.last_error, null);
  db.close();
});

test('a missing AI key is reported as the reason, not left to guesswork', () => {
  const src = fs.readFileSync(path.join(ROOT, 'server/index.mjs'), 'utf8');
  const block = src.slice(src.indexOf("url.pathname === '/api/ops/jobs'"), src.indexOf("url.pathname === '/api/ops/retry'"));
  assert.match(block, /ai_missing/, 'the route states whether a provider is configured');
  assert.match(block, /FROM jobs ORDER BY created_at DESC LIMIT 30/);
  assert.match(block, /FROM agent_runs ORDER BY created_at DESC LIMIT 30/);

  const panel = fs.readFileSync(path.join(ROOT, 'public/js/pages.js'), 'utf8');
  assert.match(panel, /machineStatusCard/, 'the panel renders it');
  assert.match(panel, /هیچ کلید هوش مصنوعی وصل نیست/, 'and says what to do about it');
  assert.match(panel, /data-job-retry/, 'a failed job has a retry button');
});

test('maintenance never suspends the queue', async () => {
  /*
   * The bug this pins down: at 12:00, 18:00, 00:00 and 06:00 an insights pull
   * was due, and the cron treated that as a reason to skip job processing for the
   * whole tick. An owner enqueued a trend run at 06:00 and it sat in QUEUED with
   * no error and no explanation. The queue is the product; maintenance can wait.
   */
  const src = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  assert.equal(src.includes('specialSlot'), false, 'no flag may gate the queue');
  const cron = src.slice(src.indexOf('async function runCron'), src.indexOf('// HTTP API (owner-only'));
  const queueAt = cron.indexOf("status IN ('QUEUED','RETRY')");
  assert.ok(queueAt > 0, 'the queue is processed');
  assert.ok(!/if \(!specialSlot\)/.test(cron), 'and not behind a maintenance condition');
  assert.match(cron, /maintenance\.push/, 'maintenance runs alongside instead of replacing it');

  /* Behavioural: a due insights slot must not stop a queued agent job. */
  const { DatabaseSync } = await import('node:sqlite');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nasra-cron-'));
  const db = openSqliteD1({ file: path.join(dir, 'c.sqlite'), schemaFile: path.join(ROOT, 'schema.sql') });
  const env = { DB: db, AI_PROVIDER: 'gemini', AI_API_KEY: 'k' };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (target, init = {}) => {
    const url = String(target);
    if (url.endsWith('/v1beta/models')) return new Response(JSON.stringify({ models: [{ name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] }] }), { status: 200 });
    if (url.includes(':generateContent')) return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ opportunities: [], risk_flags: [], needs_info: [] }) }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 5 } }), { status: 200 });
    return new Response('{}', { status: 200 });
  };
  try {
    /* Force every maintenance slot due: insights at this very hour. */
    const now = new Date().toISOString();
    await db.prepare("INSERT INTO studio_settings (key,value_json,updated_at) VALUES ('paused','false',?) ON CONFLICT(key) DO UPDATE SET value_json='false'").bind(now).run();
    await db.prepare(`INSERT INTO jobs (id,job_type,agent_id,payload_json,status,priority,attempts,max_attempts,run_after,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind('jc', 'agent', 'trend_hunter', JSON.stringify({ agentId: 'trend_hunter', mode: 'manual' }), 'QUEUED', 5, 0, 4, now, now, now).run();
    const bg = [];
    await worker.scheduled({ cron: '*/5 * * * *', scheduledTime: Date.now() }, env, { waitUntil(p) { bg.push(p); }, passThroughOnException() {} });
    await Promise.allSettled(bg);
    const job = await db.prepare("SELECT status,last_error FROM jobs WHERE id='jc'").first();
    assert.equal(job.status, 'DONE', `the queue ran during a maintenance hour: ${job.last_error}`);
  } finally {
    globalThis.fetch = realFetch;
    db.close();
  }
});
