/*
 * Uploaded media: the path that replaces "get an image API key and a public URL".
 *
 *   node --test tests/media-upload.test.mjs
 *
 * Everything here is local: the Telegram call is captured before it can leave the
 * process, and no real channel is used. The point is that a file living only on
 * the owner's laptop can reach Telegram, and that a link Telegram could never
 * fetch is refused early instead of failing at publish time.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlibMod from 'node:zlib';
import os from 'node:os';
import path from 'node:path';

import { MediaStore } from '../server/media-store.mjs';
import {
  UPLOAD_PREFIX, isUploadRef, uploadName, publisherReachableUrl,
  storeUpload, uploadFile, bytesFor, MAX_UPLOAD_BYTES, slugFrom
} from '../server/media-upload.mjs';
import { needsMultipartUpload, performMultipartUpload } from '../server/telegram-media.mjs';

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'nasra-upload-'));
}

/* A 1x1 PNG: real bytes, so size and mime handling are exercised. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  'base64'
);

test('a stored upload is referenced, resolvable and readable as bytes', () => {
  const store = new MediaStore({ dir: tempDir(), publicBaseUrl: '', logger: { warn() {} } });
  const link = storeUpload(store, { buffer: PNG, filename: 'poster.png', mime: 'image/png', slug: slugFrom('My Poster 🎨') });

  assert.equal(link.url, `${UPLOAD_PREFIX}${link.name}`);
  assert.ok(isUploadRef(link.url));
  assert.equal(uploadName(link.url), link.name);
  assert.match(link.name, /^my-poster-[a-z0-9]+-[a-f0-9]{8}\.png$/, 'a non-ASCII title still yields a safe ASCII name');
  assert.equal(link.kind, 'image');
  assert.equal(link.size_bytes, PNG.length);

  /* No PUBLIC_BASE_URL is needed: the store itself must not invent a URL. */
  assert.equal(store.configured, false);
  const resolved = uploadFile(store, link.url);
  assert.ok(resolved && resolved.mime === 'image/png');
  const bytes = bytesFor(store, link.url);
  assert.deepEqual(bytes.buffer, PNG);
  assert.equal(bytes.mime, 'image/png');
});

test('uploads refuse what the platforms cannot accept', () => {
  const store = new MediaStore({ dir: tempDir(), publicBaseUrl: '', logger: { warn() {} } });
  assert.throws(() => storeUpload(store, { buffer: Buffer.from('x'), filename: 'evil.html', mime: 'text/html' }), /فقط jpg/);
  assert.throws(() => storeUpload(store, { buffer: Buffer.alloc(0), filename: 'a.png', mime: 'image/png' }), /خالی/);
  assert.equal(MAX_UPLOAD_BYTES, 20 * 1024 * 1024);
});

test('a localhost link is refused with the upload as the stated fix', () => {
  const local = publisherReachableUrl('https://localhost:8787/media/a.jpg');
  assert.equal(local.ok, false);
  assert.match(local.reason, /آپلود/);

  assert.equal(publisherReachableUrl('https://127.0.0.1/a.jpg').ok, false);
  assert.equal(publisherReachableUrl('http://example.com/a.jpg').ok, false, 'plain http is refused');
  assert.equal(publisherReachableUrl('https://example.com/a.jpg').ok, true);
});

test('an uploaded file is sent to Telegram as bytes, not as a URL', async () => {
  const store = new MediaStore({ dir: tempDir(), publicBaseUrl: '', logger: { warn() {} } });
  const link = storeUpload(store, { buffer: PNG, filename: 'a.png', mime: 'image/png' });
  const url = 'https://api.telegram.org/bot123:abc/sendPhoto';
  const init = {
    method: 'POST',
    body: JSON.stringify({ chat_id: '@channel', photo: link.url, caption: 'سلام' })
  };

  const plan = needsMultipartUpload(url, init);
  assert.ok(plan, 'the guard must recognise an upload reference');
  assert.equal(plan.method, 'sendphoto');

  let captured = null;
  const realFetch = async (target, options) => {
    captured = { target, options };
    return new Response(JSON.stringify({ ok: true, result: { message_id: 7 } }), { headers: { 'Content-Type': 'application/json' } });
  };
  const response = await performMultipartUpload(realFetch, store, { url, init, plan });
  assert.equal(response.status, 200);

  assert.equal(captured.target, url);
  assert.ok(captured.options.body instanceof FormData, 'the body must be multipart');
  assert.equal(captured.options.body.get('chat_id'), '@channel');
  assert.equal(captured.options.body.get('caption'), 'سلام');
  const file = captured.options.body.get('photo');
  assert.ok(file instanceof Blob, 'the actual file is attached');
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), PNG);
});

test('an album of uploads becomes attach:// references', async () => {
  const store = new MediaStore({ dir: tempDir(), publicBaseUrl: '', logger: { warn() {} } });
  const first = storeUpload(store, { buffer: PNG, filename: '1.png', mime: 'image/png' });
  const second = storeUpload(store, { buffer: PNG, filename: '2.jpg', mime: 'image/jpeg' });
  const url = 'https://api.telegram.org/bot123:abc/sendMediaGroup';
  const init = {
    method: 'POST',
    body: JSON.stringify({ chat_id: '@channel', media: [{ type: 'photo', media: first.url, caption: 'c' }, { type: 'photo', media: second.url }] })
  };
  const plan = needsMultipartUpload(url, init);
  let captured = null;
  const realFetch = async (target, options) => { captured = { target, options }; return new Response(JSON.stringify({ ok: true, result: [] })); };
  await performMultipartUpload(realFetch, store, { url, init, plan });

  const media = JSON.parse(captured.options.body.get('media'));
  assert.equal(media.length, 2);
  assert.equal(media[0].media, 'attach://file0');
  assert.equal(media[1].media, 'attach://file1');
  assert.ok(captured.options.body.get('file0') instanceof Blob);
});

test('a missing file is reported, never silently skipped', async () => {
  const store = new MediaStore({ dir: tempDir(), publicBaseUrl: '', logger: { warn() {} } });
  const url = 'https://api.telegram.org/bot123:abc/sendPhoto';
  const init = { method: 'POST', body: JSON.stringify({ chat_id: '@c', photo: 'upload:missing-file.jpg' }) };
  const plan = needsMultipartUpload(url, init);
  const response = await performMultipartUpload(async () => { throw new Error('must not send'); }, store, { url, init, plan });
  assert.equal(response.status, 400);
  const payload = await response.json();
  assert.match(payload.description, /پیدا نشد/);
});

test('a remote URL keeps the old JSON path', () => {
  const url = 'https://api.telegram.org/bot123:abc/sendPhoto';
  const init = { method: 'POST', body: JSON.stringify({ chat_id: '@c', photo: 'https://example.com/a.jpg' }) };
  assert.equal(needsMultipartUpload(url, init), null, 'no upload, no interception');
});

/* ---------------------------------------------- the whole publish decision */

test('the guard sends an uploaded photo as multipart, and only when approved', async () => {
  const { PublishGuard, guardedFetch } = await import('../server/publish-guard.mjs');
  const store = new MediaStore({ dir: tempDir(), publicBaseUrl: '', logger: { warn() {} } });
  const link = storeUpload(store, { buffer: PNG, filename: 'a.png', mime: 'image/png' });
  const guardUrl = 'https://api.telegram.org/bot123:abc/sendPhoto';

  const sent = [];
  const realFetch = async (target, options) => {
    sent.push({ target, options });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { headers: { 'Content-Type': 'application/json' } });
  };
  const quiet = { warn() {}, log() {} };
  const init = () => ({ method: 'POST', body: JSON.stringify({ chat_id: '@testchannel', photo: link.url, caption: 'c' }) });

  /* dry_run: nothing leaves the process, no file is read. */
  const dry = new PublishGuard({ mode: 'dry_run', allowlist: ['@testchannel'], ownerChatIds: [], logger: quiet });
  const dryResponse = await guardedFetch({ guard: dry, realFetch, mediaStore: store, logger: quiet })(guardUrl, init());
  assert.equal((await dryResponse.json()).result.dry_run, true);
  assert.equal(sent.length, 0, 'dry_run must not send the file either');

  /* live without approval: blocked. */
  const live = new PublishGuard({ mode: 'live', allowlist: ['@testchannel'], ownerChatIds: [], logger: quiet });
  await guardedFetch({ guard: live, realFetch, mediaStore: store, logger: quiet })(guardUrl, init());
  assert.equal(sent.length, 0, 'an unapproved publish is blocked');

  /* live with approval: the bytes go out as multipart. */
  live.issueApproval({ platform: 'telegram', action: 'sendphoto', destination: '@testchannel', note: 'test' });
  const response = await guardedFetch({ guard: live, realFetch, mediaStore: store, logger: quiet })(guardUrl, init());
  assert.equal(response.status, 200);
  assert.equal(sent.length, 1);
  assert.ok(sent[0].options.body instanceof FormData);
  assert.deepEqual(Buffer.from(await sent[0].options.body.get('photo').arrayBuffer()), PNG);
});

test('a blocked publish reports its real reason, not "dry_run"', async () => {
  const { PublishGuard, guardedFetch } = await import('../server/publish-guard.mjs');
  const quiet = { warn() {}, log() {} };
  const sent = [];
  const realFetch = async () => { sent.push(1); return new Response('{}', { status: 200 }); };
  const url = 'https://api.telegram.org/bot123:abc/sendMessage';
  const init = { method: 'POST', body: JSON.stringify({ chat_id: '@testchannel', text: 'hi' }) };

  /* live, allowlisted, but the owner has not opened the guard. */
  const locked = new PublishGuard({ mode: 'live', allowlist: ['@testchannel'], ownerChatIds: [] });
  const response = await guardedFetch({ guard: locked, realFetch, logger: quiet })(url, init);
  const body = await response.json();
  assert.equal(sent.length, 0);
  assert.match(body.description, /APPROVAL_REQUIRED/);
  assert.match(body.description, /انتشار قفل است/);
  assert.doesNotMatch(body.description, /dry_run/);

  /* a destination nobody allowed says so, and names the fix. */
  const other = { method: 'POST', body: JSON.stringify({ chat_id: '@elsewhere', text: 'hi' }) };
  const wrong = await (await guardedFetch({ guard: locked, realFetch, logger: quiet })(url, other)).json();
  assert.match(wrong.description, /DESTINATION_NOT_ALLOWLISTED/);
  assert.match(wrong.description, /فهرست مجاز/);
});

test('an uploaded PNG is converted to JPEG so Instagram will accept it', () => {
  /* Build a real 32x32 RGB PNG: the converter refuses tiny or interlaced images,
     and a failed conversion must leave the file alone rather than corrupt it. */
  const zlib = zlibMod;
  const width = 32, height = 32;
  const rows = [];
  for (let y = 0; y < height; y += 1) {
    const row = [0];
    for (let x = 0; x < width; x += 1) row.push(...(x > 8 && x < 24 && y > 8 && y < 24 ? [210, 30, 40] : [255, 255, 255]));
    rows.push(Buffer.from(row));
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = buf => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0))
  ]);

  const store = new MediaStore({ dir: tempDir(), publicBaseUrl: '', logger: { warn() {} } });
  const link = storeUpload(store, { buffer: png, filename: 'poster.png', mime: 'image/png' });
  assert.equal(link.format, 'jpg', 'a PNG upload is already publishable');
  assert.equal(link.converted_from_png, true);
  const saved = bytesFor(store, link.url);
  assert.equal(saved.mime, 'image/jpeg');
  assert.deepEqual([...saved.buffer.subarray(0, 2)], [0xff, 0xd8], 'a real JPEG header');
  assert.deepEqual([...saved.buffer.subarray(-2)], [0xff, 0xd9], 'and a real JPEG end');
});

test('an unreadable PNG is kept as PNG rather than corrupted', () => {
  const store = new MediaStore({ dir: tempDir(), publicBaseUrl: '', logger: { warn() {} } });
  const broken = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('not really a png')]);
  const link = storeUpload(store, { buffer: broken, filename: 'x.png', mime: 'image/png' });
  assert.equal(link.format, 'png');
  assert.equal(link.converted_from_png, false);
  assert.deepEqual(bytesFor(store, link.url).buffer, broken, 'the original bytes are untouched');
});
