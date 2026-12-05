/*
 * Publish guard for the self-hosted (SillyDev) runtime.
 *
 * The Worker code is shared with Cloudflare, so the extra owner confirmation is
 * enforced by wrapping the outgoing fetch instead of editing worker.js:
 *
 * - Only the publish endpoints of the three supported platforms are intercepted
 *   (Instagram Graph publishing, Telegram channel sends, Rubika channel sends).
 * - Everything else the app needs (Telegram owner notifications, Rubika
 *   getMe/requestSendFile, media downloads, AI providers, RSS) passes through
 *   untouched.
 * - Reads are never blocked. Only the "this actually becomes a public post"
 *   request is gated.
 *
 * Modes:
 *   dry_run (default) - the request never leaves the process. The worker gets a
 *                       successful stub response and the publish job ends up in
 *                       the normal MANUAL_READY / retry path, so nothing is
 *                       published, but the flow stays observable.
 *   live              - the request is allowed only when the owner has approved
 *                       it with POST /api/ops/approvals (single use, short TTL).
 */
import crypto from 'node:crypto';

import { needsMultipartUpload, performMultipartUpload } from './telegram-media.mjs';

const IG_PUBLISH_PATH = /^\/v\d+(?:\.\d+)?\/[^/]+\/(media_publish|media|messages|[^/]+\/replies)\/?$/;
const IG_HOSTS = new Set(['graph.instagram.com', 'graph.facebook.com', 'rupload.facebook.com']);
const TG_PUBLISH_METHODS = new Set([
  'sendmessage', 'sendphoto', 'sendvideo', 'sendanimation', 'sendaudio', 'senddocument',
  'sendmediagroup', 'sendlocation', 'sendvenue', 'sendcontact', 'sendpoll', 'senddice',
  'sendchatinvite', 'sendsticker', 'sendvoice', 'sendvideonote', 'sendpaidmedia', 'copyMessage'.toLowerCase(),
  'copyMessages'.toLowerCase(), 'forwardMessage'.toLowerCase(), 'forwardMessages'.toLowerCase(),
  'editMessageText'.toLowerCase(), 'editMessageMedia'.toLowerCase()
]);
const RUBIKA_PUBLISH_METHODS = new Set(['sendmessage', 'sendpoll', 'sendfile', 'sendlocation', 'sendcontact', 'sendvideo', 'sendphoto', 'sendaudio', 'senddocument', 'forwardmessage', 'editmessagetext']);

function safeHost(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
}

function pathOf(url) {
  try { return new URL(url).pathname; } catch { return ''; }
}

function telegramMethod(url) {
  const path = pathOf(url);
  const match = path.match(/\/bot[^/]+\/([A-Za-z]+)$/);
  return match ? match[1].toLowerCase() : '';
}

function rubikaMethod(url) {
  const path = pathOf(url);
  const match = path.match(/\/v\d+(?:\.\d+)?\/[^/]+\/([A-Za-z]+)$/);
  return match ? match[1].toLowerCase() : '';
}

function jsonBody(init) {
  const body = init?.body;
  if (typeof body !== 'string' || !body) return null;
  try { return JSON.parse(body); } catch { return null; }
}

function chatIdOf(body) {
  if (!body || typeof body !== 'object') return '';
  const value = body.chat_id ?? body.chatId ?? body.peer_id ?? '';
  return String(value).trim();
}

/*
 * Classify one outgoing request.
 * Returns null when the request is not a publish action.
 */
export function classifyPublishRequest(url, init = {}) {
  const host = safeHost(url);
  const method = String(init?.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') return null;

  if (IG_HOSTS.has(host)) {
    const path = pathOf(url);
    if (IG_PUBLISH_PATH.test(path)) {
      const action = path.split('/').filter(Boolean).pop();
      return { platform: 'instagram', action, host, request: url };
    }
    return null;
  }
  if (host === 'api.telegram.org') {
    const action = telegramMethod(url);
    if (!TG_PUBLISH_METHODS.has(action)) return null;
    const chatId = chatIdOf(jsonBody(init));
    return { platform: 'telegram', action, host, chatId, request: url };
  }
  if (host === 'botapi.rubika.ir') {
    const action = rubikaMethod(url);
    if (!RUBIKA_PUBLISH_METHODS.has(action)) return null;
    const chatId = chatIdOf(jsonBody(init));
    return { platform: 'rubika', action, host, chatId, request: url };
  }
  return null;
}

function redactUrl(url) {
  // Bot tokens live in the path. Keep only the host and the method name.
  try {
    const parsed = new URL(url);
    const tail = parsed.pathname.split('/').filter(Boolean).pop() || '';
    return `${parsed.protocol}//${parsed.host}/…/${tail}`;
  } catch {
    return 'invalid-url';
  }
}

function uid() {
  return `approval_${crypto.randomBytes(8).toString('hex')}`;
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export class PublishGuard {
  /**
   * `armTtlMs` is the "publish this hour" switch the owner flips in the panel.
   * A token still proves intent; arming only removes the *extra trip* of issuing
   * that token for every single post, which is the step that kept the first real
   * publish from happening. It is time-boxed on purpose: an armed guard expires.
   */
  constructor({ mode = 'dry_run', allowlist = [], ownerChatIds = [], approvalTtlMs = 10 * 60 * 1000, armTtlMs = 15 * 60 * 1000, clock = Date.now, extraDestinations = null, modeSwitchable = null } = {}) {
    this.mode = mode === 'live' ? 'live' : 'dry_run';
    this.armTtlMs = Math.max(60 * 1000, Number(armTtlMs) || 15 * 60 * 1000);
    /* A callback, not a snapshot: the destination the owner saves in the panel
       is the destination they publish to, and it must count without a restart. */
    this.extraDestinations = typeof extraDestinations === 'function' ? extraDestinations : null;
    /* Switching dry_run -> live at runtime is allowed only when the process was
       not started with a *contradicting* environment. A .env that says dry_run is
       just the default; a shell that forces dry_run wins. */
    this.modeSwitchable = typeof modeSwitchable === 'function' ? modeSwitchable : () => true;
    this.armedUntil = 0;
    this.allowlist = allowlist.map(String).map(v => v.trim()).filter(Boolean);
    // Owner DMs are notifications, not publications: a sendMessage to the
    // owner's own chat never becomes a public post, so it is not gated.
    this.ownerChatIds = ownerChatIds.map(String).map(v => v.trim()).filter(Boolean);
    this.approvalTtlMs = Math.max(30 * 1000, Number(approvalTtlMs) || 10 * 60 * 1000);
    this.clock = clock;
    this.approvals = new Map();
    this.log = [];
    this.stats = { allowed: 0, blocked: 0, dry_run: 0 };
  }

  /*
   * Add a destination that is already an explicit setting elsewhere (the channel
   * in .env or the one saved in the panel). Without this the owner had to type
   * the same channel id twice — once to publish to it, once to allow it — and
   * only discovered the second copy when `live` refused to start.
   */
  allow(...destinations) {
    const added = [];
    for (const raw of destinations.flat()) {
      const value = String(raw ?? '').trim();
      if (!value || this.allowlist.includes(value)) continue;
      this.allowlist.push(value);
      added.push(value);
    }
    return added;
  }

  /*
   * Dry run is the default, and the only reason the owner is stuck on it is a
   * single line in a file they were told not to edit. Letting them flip it from
   * the panel is the difference between "one click" and "download a zip, replace
   * two files, restart". It still cannot publish anything on its own: the
   * destination allowlist and the arm switch both apply afterwards.
   */
  canEnableLive() {
    if (this.mode === 'live') return { ok: true, already: true };
    if (!this.modeSwitchable()) {
      return {
        ok: false,
        reason: 'MODE_FORCED_BY_ENV',
        message: 'حالت dry_run از بیرونِ فایل .env به برنامه تحمیل شده است. پنجرهٔ سرور را ببندید (Ctrl+C) و دوباره nasra-start.bat را اجرا کنید؛ اگر باز هم همین پیام آمد، یعنی نسخهٔ قدیمی nasra-start.bat را دارید و باید فایل تازه را جایگزین کنید.'
      };
    }
    if (!this.hasDestinations()) {
      return { ok: false, reason: 'ALLOWLIST_EMPTY', message: 'اول شناسهٔ کانال را در صفحهٔ تنظیمات ذخیره کنید' };
    }
    return { ok: true, already: false };
  }

  /* The caller persists PUBLISH_GUARD_MODE first; this only changes this process. */
  enableLive({ note = '' } = {}) {
    const check = this.canEnableLive();
    if (!check.ok) return check;
    this.mode = 'live';
    this.record({ platform: '-', action: 'enable-live', decision: 'armed', reason: 'OWNER_ENABLED_LIVE', note: String(note || '').slice(0, 200) });
    return { ok: true, mode: this.mode, ...this.armState() };
  }

  /* True when at least one destination was declared, in .env or in the panel. */
  hasDestinations() {
    return this.allowlist.length > 0 || this.#extra().length > 0;
  }

  /* Requests are blocked unless their destination chat/channel is allowlisted. */
  destinationAllowed(action) {
    if (!action.chatId) {
      /* Instagram has no chat id; approval + mode govern it, but only when at
         least one destination was declared on purpose. */
      return this.allowlist.length > 0 || this.#extra().length > 0;
    }
    if (this.allowlist.includes(action.chatId)) return true;
    return this.#extra().includes(String(action.chatId));
  }

  #extra() {
    if (!this.extraDestinations) return [];
    try {
      return (this.extraDestinations() || []).map(v => String(v || '').trim()).filter(Boolean);
    } catch {
      return [];
    }
  }

  fingerprint(action) {
    return sha256([action.platform, action.action, action.chatId || '', redactUrl(action.request)].join('|'));
  }

  /*
   * A separate, explicit owner confirmation. It is scoped (platform / action /
   * destination), single-use and short lived. In-memory on purpose: a restart
   * invalidates every outstanding confirmation.
   */
  issueApproval({ note = '', ttlMs, platform = null, action = null, destination = null, ttlSeconds = null } = {}) {
    const now = this.clock();
    const token = crypto.randomBytes(18).toString('base64url');
    const requestedTtl = Number(ttlSeconds) ? Number(ttlSeconds) * 1000 : Number(ttlMs);
    const record = {
      id: uid(),
      token_hash: sha256(token),
      note: String(note || '').slice(0, 300),
      platform: platform ? String(platform) : null,
      action: action ? String(action).toLowerCase() : null,
      destination: destination ? String(destination) : null,
      created_at: new Date(now).toISOString(),
      expires_at: new Date(now + Math.min(this.approvalTtlMs, Math.max(30_000, requestedTtl || this.approvalTtlMs))).toISOString()
    };
    this.approvals.set(record.token_hash, record);
    this.#prune();
    return { ...record, token_hash: undefined, token };
  }

  /* Arm publishing for a bounded window. Explicit, visible and reversible. */
  arm({ minutes = null, note = '' } = {}) {
    const span = Math.min(120, Math.max(1, Number(minutes) || Math.round(this.armTtlMs / 60000)));
    this.armedUntil = this.clock() + span * 60 * 1000;
    this.armNote = String(note || '').slice(0, 200);
    this.record({ platform: '-', action: 'arm', decision: 'armed', reason: 'OWNER_ARMED', note: this.armNote });
    return this.armState();
  }

  disarm() {
    const wasArmed = this.isArmed();
    this.armedUntil = 0;
    this.record({ platform: '-', action: 'disarm', decision: 'disarmed', reason: 'OWNER_DISARMED' });
    return { ...this.armState(), was_armed: wasArmed };
  }

  isArmed() {
    return this.mode === 'live' && this.armedUntil > this.clock();
  }

  armState() {
    const armed = this.isArmed();
    return {
      armed,
      armed_until: armed ? new Date(this.armedUntil).toISOString() : null,
      minutes_left: armed ? Math.max(0, Math.round((this.armedUntil - this.clock()) / 60000)) : 0,
      note: armed ? this.armNote || '' : ''
    };
  }

  listApprovals() {
    this.#prune();
    return [...this.approvals.values()].map(({ token_hash, ...rest }) => rest);
  }

  revokeApprovals() {
    const count = this.approvals.size;
    this.approvals.clear();
    return count;
  }

  #prune() {
    const now = this.clock();
    for (const [hash, record] of this.approvals) {
      if (new Date(record.expires_at).getTime() <= now) this.approvals.delete(hash);
    }
  }

  /* Find the oldest approval that matches this publish action, then burn it. */
  #consume(token, action) {
    this.#prune();
    let matchedHash = null;
    let matched = null;
    if (token) {
      const hash = sha256(String(token));
      const record = this.approvals.get(hash);
      if (!record) return { ok: false, reason: 'APPROVAL_INVALID_OR_EXPIRED' };
      if (record.platform && record.platform !== action.platform) return { ok: false, reason: 'APPROVAL_PLATFORM_MISMATCH' };
      if (record.action && record.action !== action.action) return { ok: false, reason: 'APPROVAL_ACTION_MISMATCH' };
      matchedHash = hash;
      matched = record;
    } else {
      for (const [hash, record] of this.approvals) {
        if (record.platform && record.platform !== action.platform) continue;
        if (record.action && record.action !== action.action) continue;
        if (record.destination && action.chatId && record.destination !== action.chatId) continue;
        matchedHash = hash;
        matched = record;
        break;
      }
    }
    if (!matched) return { ok: false, reason: 'APPROVAL_REQUIRED' };
    this.approvals.delete(matchedHash);
    return { ok: true, record: matched };
  }

  /*
   * Decide about one outgoing publish request.
   * Returns { decision: 'pass' | 'block', ... }.
   */
  decide(action, { approvalToken = '' } = {}) {
    if (action.chatId && this.ownerChatIds.includes(action.chatId)) {
      this.record({ ...action, decision: 'pass', reason: 'OWNER_DM_NOT_A_PUBLISH' });
      return { decision: 'pass', status: 'owner_dm', reason: 'OWNER_DM_NOT_A_PUBLISH' };
    }
    if (this.mode === 'dry_run') {
      this.record({ ...action, decision: 'dry_run', reason: 'GUARD_DRY_RUN' });
      this.stats.dry_run += 1;
      return { decision: 'block', status: 'dry_run', reason: 'GUARD_DRY_RUN' };
    }
    if (!this.destinationAllowed(action)) {
      this.record({ ...action, decision: 'block', reason: 'DESTINATION_NOT_ALLOWLISTED' });
      this.stats.blocked += 1;
      return { decision: 'block', status: 'blocked', reason: 'DESTINATION_NOT_ALLOWLISTED' };
    }
    let approval = this.#consume(approvalToken, action);
    if (!approval.ok) {
      /* Armed publishing: the owner already said "publish what I approved, for the
         next N minutes". Scoping is unchanged (allowlist + gate 3 upstream). */
      if (this.isArmed()) {
        this.record({ ...action, decision: 'pass', reason: 'OWNER_ARMED' });
        this.stats.allowed += 1;
        return { decision: 'pass', status: 'allowed', reason: 'OWNER_ARMED' };
      }
      this.record({ ...action, decision: 'block', reason: approval.reason });
      this.stats.blocked += 1;
      return { decision: 'block', status: 'blocked', reason: approval.reason };
    }
    this.record({ ...action, decision: 'pass', reason: 'OWNER_APPROVED', approval_note: approval.record.note });
    this.stats.allowed += 1;
    return { decision: 'pass', status: 'allowed', reason: 'OWNER_APPROVED' };
  }

  record(entry) {
    this.log.push({ at: new Date(this.clock()).toISOString(), ...entry, request: redactUrl(entry.request || '') });
    if (this.log.length > 200) this.log.splice(0, this.log.length - 200);
  }

  recent(limit = 50) {
    return this.log.slice(-Math.max(1, Math.min(200, Number(limit) || 50))).reverse();
  }
}

/**
 * Build the fetch the runtime installs: classify, ask the guard, then either send,
 * stub, or — for an uploaded file — send the bytes.
 *
 * Kept here rather than inline in index.mjs so the whole decision is testable
 * without starting a server. `realFetch` is injected for the same reason.
 */
export function guardedFetch({ guard, realFetch, mediaStore = null, approvalToken = () => process.env.PUBLISH_APPROVAL_TOKEN || '', logger = console, redirectTelegramTo = '' }) {
  /*
   * A test hook, and nothing more: the decision is always made about the real
   * api.telegram.org request first, and only an allowed send is rewritten to a
   * local fake. It cannot turn a blocked publish into an allowed one.
   */
  const redirect = String(redirectTelegramTo || '').replace(/\/+$/, '');
  const rewrite = url => (redirect && safeHost(url) === 'api.telegram.org'
    ? url.replace(/^https:\/\/api\.telegram\.org/, redirect)
    : url);
  return async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input?.url;
    const method = init?.method || (typeof input === 'object' ? input?.method : null) || 'GET';
    const action = url ? classifyPublishRequest(url, { ...init, method }) : null;
    if (!action) return realFetch(input, init);

    const decision = guard.decide(action, { approvalToken: approvalToken() });
    if (decision.decision !== 'pass') {
      logger.warn(`[publish-guard] blocked ${action.platform}/${action.action} (${decision.reason})`);
      return decision.reason === 'GUARD_DRY_RUN' ? dryRunResponse(action) : blockedResponse(action, decision.reason);
    }
    logger.warn(`[publish-guard] ALLOWED ${action.platform}/${action.action} after explicit owner confirmation`);
    /* A file the owner uploaded exists only on this machine, so the JSON send
       would ask Telegram to fetch a URL it cannot reach: send the bytes. */
    const plan = action.platform === 'telegram' && mediaStore ? needsMultipartUpload(url, init) : null;
    if (plan) return await performMultipartUpload(realFetch, mediaStore, { url: rewrite(url), init, plan });
    if (redirect) return realFetch(rewrite(url), init);
    return realFetch(input, init);
  };
}

/*
 * Why a publish did not happen, in the words the owner will read in the job's
 * last_error. Saying "dry_run" when the real reason was "nobody opened the
 * guard" sends the owner to fix the wrong thing — which is exactly what
 * happened on the first attempt at a real post.
 */
const BLOCK_REASONS = {
  GUARD_DRY_RUN: 'حالت تمرینی (dry_run) روشن است؛ هیچ پستی بیرون نمی‌رود',
  APPROVAL_REQUIRED: 'انتشار قفل است؛ در صفحهٔ اتوپایلوت دکمهٔ «باز کردن انتشار» را بزنید',
  APPROVAL_INVALID_OR_EXPIRED: 'اجازهٔ انتشار منقضی شده است؛ دوباره «باز کردن انتشار» را بزنید',
  APPROVAL_PLATFORM_MISMATCH: 'اجازهٔ انتشار برای پلتفرم دیگری صادر شده است',
  APPROVAL_ACTION_MISMATCH: 'اجازهٔ انتشار برای نوع ارسال دیگری صادر شده است',
  DESTINATION_NOT_ALLOWLISTED: 'کانال مقصد در فهرست مجاز نیست؛ شناسهٔ کانال را در تنظیمات یا PUBLISH_ALLOWLIST بگذارید'
};

export function blockedResponse(action, reason = 'GUARD_DRY_RUN') {
  const why = BLOCK_REASONS[reason] || reason;
  const payload = {
    ok: false,
    error_code: 403,
    description: `NASRA_GUARD_BLOCKED[${reason}]: ${why}`,
    result: {
      message_id: 0,
      id: `guard-blocked-${Date.now()}`,
      blocked: true,
      platform: action.platform,
      action: action.action,
      reason
    }
  };
  return new Response(JSON.stringify(payload), {
    status: 403,
    headers: { 'Content-Type': 'application/json', 'X-Nasra-Guard': 'blocked', 'X-Nasra-Guard-Reason': reason }
  });
}

/* Stub response handed to the worker instead of a real external publish. */
export function dryRunResponse(action) {
  const payload = {
    ok: false,
    error_code: 403,
    description: `NASRA_GUARD_DRY_RUN: ${action.platform} ${action.action} was not sent`,
    result: {
      message_id: 0,
      id: `guard-dry-run-${Date.now()}`,
      dry_run: true,
      platform: action.platform,
      action: action.action
    }
  };
  return new Response(JSON.stringify(payload), {
    status: 403,
    headers: { 'Content-Type': 'application/json', 'X-Nasra-Guard': 'dry_run' }
  });
}
