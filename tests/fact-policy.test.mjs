/*
 * Why every post was being rejected, pinned down.
 *
 * The owner's report: "every piece of content that comes through gets rejected
 * at the fact-check step." The screenshot showed a claim that was pure teaching
 * -- "rumours spread by stirring up emotion" -- marked «نیازمند منبع», with the
 * whole script sent back as needs_changes.
 *
 * The cause was a rule, not bad luck: the fact_checker prompt said
 * "without an input source, the verdict is always «نیازمند منبع»", and the
 * studio has no sources on day one. So every sentence of every script failed.
 *
 * These tests fix the rule in both places it can bite: the model (the prompt)
 * and the code that decides whether a model should even be asked.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { externalClaimScan, factVerdict, structuralPass, unsupportedClaims } from '../server/fact-policy.mjs';
import { gatePolicy } from '../server/autopilot.mjs';
import worker from '../worker.js';
import { openSqliteD1 } from '../server/d1-sqlite.mjs';
import os from 'node:os';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const autoPolicy = { policy: 'auto_gates', enabled: true, platforms: ['telegram'] };

/* The exact sentence from the owner's screenshot. */
const OWNER_CLAIM = 'پیام‌های نادرست و شایعه‌ها معمولاً با تحریک احساسات (ترس یا هیجان فوری) فرصت تفکر را کم کرده و تمایل به بازنشر ایجاد می‌کنند.';

test('teaching text makes no external claim, so it is not sent to a fact-checker at all', () => {
  const teaching = {
    format: 'post',
    post_body: `${OWNER_CLAIM}\nسه گام: اول منبع را ببین، دوم تاریخ را چک کن، سوم قبل از بازنشر یک نفس بکش.`,
    claims_list: []
  };
  const scan = externalClaimScan(teaching);
  assert.equal(scan.needed, false, 'a method with no number, date, name or quote needs no source');
  assert.equal(scan.reason, 'NO_EXTERNAL_CLAIM');

  /* The trap the old prompt fell into: the scriptwriter used to list teaching in
     claims_list, which forced the checker to judge it. It must not. */
  assert.equal(externalClaimScan({ post_body: OWNER_CLAIM, claims_list: ['شایعه‌ها احساسات را تحریک می‌کنند'] }).needed, true,
    'a claim the scriptwriter explicitly declared is still checked');
});

test('a real external claim is still caught and still needs a source', () => {
  for (const [text, reason] of [
    ['۷۰ درصد اخبار جعلی از شبکه‌های اجتماعی می‌آید.', 'HAS_QUANTITY'],
    ['این طرح از سال ۱۳۹۹ اجرا می‌شود.', 'HAS_QUANTITY'],
    ['سازمان ملل در گزارش ۲۰۲۴ خود نوشت «بیش از نیمی از کاربران اخبار جعلی دیده‌اند».', 'HAS_QUANTITY'],
    ['این خدمت ماهانه ۲۵۰ هزار تومان است.', 'HAS_QUANTITY']
  ]) {
    const scan = externalClaimScan({ post_body: text, claims_list: [] });
    assert.equal(scan.needed, true, `${text} must be checked`);
    assert.ok(reason, scan.reason);
  }
  /* Numbered steps are a checklist, not statistics: the false positive that made
     a teaching post look factual. */
  assert.equal(externalClaimScan({ post_body: '۱. منبع را ببین. ۲. تاریخ را چک کن. ۳. مکث کن.', claims_list: [] }).needed, false);
  assert.equal(externalClaimScan({ post_body: 'گام ۲ را انجام بده و بعد بازنشر کن.', claims_list: [] }).needed, false);
  assert.equal(externalClaimScan({ post_body: 'سه گام: منبع، تاریخ، مکث.', claims_list: [] }).needed, false);

  /* A quotation with no digits is still a source matter. */
  assert.equal(externalClaimScan({ post_body: 'او گفت «این خبر از پایه نادرست است و باید اصلاح شود».', claims_list: [] }).needed, true);
});

test('a structural pass is a pass, and the panel can tell it was not a model call', () => {
  const pass = structuralPass('NO_EXTERNAL_CLAIM');
  assert.equal(pass.overall, 'pass');
  assert.equal(pass.checked_by, 'structural');
  assert.match(pass.notes, /آموزشی|راستی‌آزمایی/, 'the note is Persian and explains itself');
  assert.deepEqual(pass.claims, []);
  assert.equal(factVerdict(pass).ok, true, 'never blocks publication');
});

test('gate 2 no longer blocks a teaching script, and still blocks an unsourced fact', () => {
  const teachingScript = JSON.stringify({ format: 'post', post_body: OWNER_CLAIM, claims_list: [] });

  /* The state that used to be a dead end: a teaching script, no fact report. */
  const noReport = gatePolicy({ gateNumber: 2, content: { script_json: teachingScript, fact_check_json: null }, policy: autoPolicy });
  assert.equal(noReport.allow, true, `teaching must not be blocked (got ${noReport.reason})`);
  assert.equal(noReport.reason, 'NO_EXTERNAL_CLAIM');

  /* A factual script with no report is still blocked: the check did not happen. */
  const factualScript = JSON.stringify({ post_body: '۷۰ درصد اخبار جعلی از شبکه‌های اجتماعی می‌آید.', claims_list: [] });
  const missing = gatePolicy({ gateNumber: 2, content: { script_json: factualScript, fact_check_json: null }, policy: autoPolicy });
  assert.equal(missing.allow, false);
  assert.equal(missing.reason, 'FACT_CHECK_MISSING');

  /* And a real "needs source" verdict still blocks. */
  const unsourced = JSON.stringify({
    overall: 'needs_changes',
    claims: [{ claim: '۷۰ درصد…', verdict: 'نیازمند منبع', sources: [], confidence: 'کم', fix_suggestion: 'حذف کن' }]
  });
  const blocked = gatePolicy({ gateNumber: 2, content: { script_json: factualScript, fact_check_json: unsourced }, policy: autoPolicy });
  assert.equal(blocked.allow, false);
  assert.match(blocked.reason, /FACT_OVERALL|CLAIMS_UNSUPPORTED/);
});

test('gate 3 accepts a structural pass and still demands claims for a factual text', () => {
  const clean = {
    validator_report_json: JSON.stringify({ ok: true, issues: [] }),
    media_links_json: JSON.stringify([{ url: 'https://example.com/a.jpg', kind: 'image', format: 'jpg' }]),
    production_json: JSON.stringify({ poster_designer: { svg: '<svg/>' } })
  };
  const teaching = {
    ...clean,
    script_json: JSON.stringify({ post_body: OWNER_CLAIM, claims_list: [] }),
    fact_check_json: JSON.stringify(structuralPass())
  };
  const ok = gatePolicy({ gateNumber: 3, content: teaching, policy: autoPolicy });
  assert.equal(ok.allow, true, `a teaching package must reach the calendar (got ${ok.reason})`);

  /* The old bug: a factual text whose check returned pass but with no claims. */
  const factual = {
    ...clean,
    script_json: JSON.stringify({ post_body: '۷۰ درصد اخبار جعلی…', claims_list: [] }),
    fact_check_json: JSON.stringify({ overall: 'pass', claims: [], risk_flags: [], needs_info: [] })
  };
  const verdict = gatePolicy({ gateNumber: 3, content: factual, policy: autoPolicy });
  assert.equal(verdict.allow, false);
  assert.equal(verdict.reason, 'NO_SOURCED_CLAIMS');
});

test('the shipped prompts no longer condemn teaching, and an existing laptop is migrated', async t => {
  const schema = fs.readFileSync(path.join(ROOT, 'schema.sql'), 'utf8');
  assert.match(schema, /PROMPT MIGRATION/, 'the migration exists and says why');

  /* Assert on the *installed prompt text*, not on the file: the migration has to
     quote the old rule to replace it, so a plain text search would match that.
     This runs the real boot path twice -- old prompts, then new schema -- which
     is exactly what happens on the owner's laptop after he replaces worker.js. */
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nasra-mig-'));
  const file = path.join(dir, 'db.sqlite');
  const oldRule = 'قانون: بدون منبع ورودی، verdict همیشه «نیازمند منبع» است. هرگز منبع نساز.';

  let db = openSqliteD1({ file, schemaFile: path.join(ROOT, 'schema.sql') });
  /* Put the row back in its pre-fix shape, as his database has it. */
  await db.prepare('UPDATE agents SET system_prompt = ?, default_system_prompt = ? WHERE id=?')
    .bind(`## fact_checker (راستی‌آزما)\nوظیفه: ادعاها را بسنج.\n${oldRule}`, `## fact_checker\n${oldRule}`, 'fact_checker').run();
  const before = await db.prepare("SELECT system_prompt FROM agents WHERE id='fact_checker'").first();
  assert.ok(before.system_prompt.includes(oldRule), 'precondition: the broken rule is installed');
  db.close();

  /* Second boot = the upgrade. */
  db = openSqliteD1({ file, schemaFile: path.join(ROOT, 'schema.sql') });
  const after = await db.prepare("SELECT system_prompt, default_system_prompt, output_schema_json FROM agents WHERE id='fact_checker'").first();
  assert.doesNotMatch(after.system_prompt, /بدون منبع ورودی/, 'the rule that rejected every educational script is gone');
  assert.match(after.system_prompt, /واقعیت بیرونی/, 'the two kinds of sentence are named');
  assert.match(after.default_system_prompt, /واقعیت بیرونی/, 'and so does the default the owner never edited');
  assert.match(after.output_schema_json, /"kind"/, 'a claim now carries its kind');
  const v1 = after.output_schema_json;
  db.close();

  /* Idempotent: a third boot changes nothing. */
  db = openSqliteD1({ file, schemaFile: path.join(ROOT, 'schema.sql') });
  const again = await db.prepare("SELECT output_schema_json FROM agents WHERE id='fact_checker'").first();
  assert.equal(again.output_schema_json, v1);

  /* An owner who rewrote the prompt by hand keeps his own words. */
  await db.prepare("UPDATE agents SET system_prompt = system_prompt || ' ویرایش خود مالک' WHERE id='scriptwriter'").run();
  db.close();
  db = openSqliteD1({ file, schemaFile: path.join(ROOT, 'schema.sql') });
  const edited = await db.prepare("SELECT system_prompt FROM agents WHERE id='scriptwriter'").first();
  assert.match(edited.system_prompt, /ویرایش خود مالک/, 'a hand-edited prompt is never overwritten');
  db.close();
});

test('a teaching script never spends a model call on a fact-check', async t => {
  /* End to end through the worker: the mock brain would answer "pass", so the
     assertion is on the job table — no fact_checker job may be created. */
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nasra-fact-'));
  const db = openSqliteD1({ file: path.join(dir, 'f.sqlite'), schemaFile: path.join(ROOT, 'schema.sql') });
  t.after(() => db.close());
  /* The same stub server/index.mjs installs for MOCK_AI=1, so this test exercises
     the real job path without a network call. */
  const { default: mockAgentOutput } = await import('../server/mock-ai.mjs');
  const env = {
    DB: db, OWNER_PASSWORD: 'p'.repeat(20), SESSION_SECRET: 's'.repeat(40), PREVIEW_MODE: '0', AI_PROVIDER: 'workers_ai',
    AI: { async run(_model, args = {}) {
      return { response: JSON.stringify(mockAgentOutput(args.messages?.[0]?.content || '', args.messages?.[1]?.content || '')), usage: { prompt_tokens: 100, completion_tokens: 120 } };
    } }
  };
  const now = new Date().toISOString();
  await db.prepare(`INSERT INTO content_items (id,title,pillar,state,state_version,current_version,selected_format,ideation_json,script_json,media_links_json,editorial_json,created_at,updated_at)
    VALUES ('c-teach','یک نکتهٔ آموزشی','سواد خبری','SCRIPTING',1,1,'post','{}',?, '[]','{}',?,?)`)
    .bind(JSON.stringify({ format: 'post', post_body: OWNER_CLAIM, beats: [], slides: [], claims_list: [], duration_estimate_sec: 30, reading_level: 'ساده', risk_flags: [], needs_info: [] }), now, now).run();
  await db.prepare("INSERT INTO jobs (id,job_type,content_id,agent_id,payload_json,status,priority,attempts,max_attempts,run_after,created_at,updated_at) VALUES ('j1','agent','c-teach','scriptwriter',?,'QUEUED',5,0,4,?,?,?)")
    .bind(JSON.stringify({ contentId: 'c-teach', agentId: 'scriptwriter' }), now, now, now).run();

  const pending = [];
  const ctx = { waitUntil(promise) { pending.push(promise); return promise; } };
  await worker.scheduled({}, env, ctx);
  await Promise.allSettled(pending);

  const row = await db.prepare("SELECT state, fact_check_json FROM content_items WHERE id='c-teach'").first();
  const jobs = await db.prepare("SELECT agent_id FROM jobs WHERE content_id='c-teach'").all();
  assert.equal(jobs.results.filter(j => j.agent_id === 'fact_checker').length, 0,
    'no fact-checker job is queued for a text with nothing to check');
  assert.ok(['GATE2_PENDING', 'FACT_CHECKING'].includes(row.state), `unexpected state ${row.state}`);
  if (row.state === 'GATE2_PENDING') {
    const fact = JSON.parse(row.fact_check_json);
    assert.equal(fact.checked_by, 'structural');
    assert.equal(fact.overall, 'pass');
  }
});

test('an unfinished verdict still blocks, so a broken check cannot look clean', () => {
  assert.equal(unsupportedClaims({ claims: [{ verdict: '' }] }).length, 1);
  assert.equal(unsupportedClaims({ claims: [{ verdict: 'تأییدشده' }] }).length, 0);
  assert.equal(unsupportedClaims({ claims: [{ verdict: 'نظر' }] }).length, 0, 'an opinion is not a failed fact');
  assert.equal(factVerdict({ overall: 'pass', claims: [{ verdict: 'نیازمند منبع' }] }).ok, false);
});

test('every module the runtime imports is actually in the laptop zip', () => {
  /*
   * Found while adding this fix: scripts/build-zip.mjs ships an explicit file
   * list, so a newly imported module is silently absent from the zip and the
   * owner's laptop fails at startup with no useful message. The zip IS the
   * product -- he installs from it, not from the repository.
   */
  const build = fs.readFileSync(path.join(ROOT, 'scripts/build-zip.mjs'), 'utf8');
  const sources = ['worker.js', 'server/index.mjs', 'server/autopilot.mjs', 'server/publish-guard.mjs', 'server/scheduler.mjs'];
  const missing = [];
  for (const file of sources) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const match of text.matchAll(/from\s+'\.{1,2}\/([^']+\.mjs)'/g)) {
      const resolved = path.normalize(path.join(path.dirname(file), match[1]));
      if (!build.includes(`'${resolved}'`)) missing.push(`${file} → ${resolved}`);
    }
  }
  assert.deepEqual(missing, [], `modules imported but not shipped in the zip: ${missing.join(', ')}`);
});

test('one press finishes the media step when the poster is already in the library', async () => {
  /*
   * The other half of "make it faster": pressing the button once used to stop at
   * "upload a photo" even when a usable brand image was already in the library,
   * because the lookup ran before the package existed. A second, identical press
   * then worked -- which is exactly the kind of thing that makes a flow feel
   * broken. The lookup now also runs after the run stops at the media step.
   */
  const source = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  const flow = source.slice(source.indexOf("path === '/api/flow/start'"), source.indexOf("parts[3] === 'autopilot'"));
  assert.match(flow, /stopped === 'NEEDS_MEDIA'/, 'the flow re-checks media after stopping there');
  assert.match(flow, /attachFallbackMedia\(env, db, contentId\)/, 'and reuses the same, already-tested lookup');
  assert.match(flow, /retry\.attached[\s\S]{0,200}autopilotContent/, 'then carries on instead of asking the owner to press again');
});
