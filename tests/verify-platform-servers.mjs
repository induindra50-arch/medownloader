import assert from 'node:assert/strict';

const BASE = 'http://localhost:3000';
const SERVERS = ['server-1', 'server-2', 'server-3', 'server-4'];

async function testHealthChecks() {
  for (const serverId of SERVERS) {
    const res = await fetch(`${BASE}/api/servers/${serverId}/health`);
    const data = await res.json();
    assert.equal(res.status, 200, `${serverId} health failed with ${res.status}`);
    assert.equal(data.ok, true, `${serverId} health ok !== true`);
    console.log(`[PASS] health ${serverId} (${data.mode})`);
  }
}

async function analyze(serverId, url) {
  const res = await fetch(`${BASE}/api/servers/${serverId}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function testMatrix() {
  // 1. Facebook Watch (public HD + SD MP4 extraction) across ALL 4 servers
  for (const serverId of SERVERS) {
    const { status, data } = await analyze(serverId, 'https://www.facebook.com/watch/?v=10153231379946729');
    assert.equal(status, 200, `Facebook ${serverId} expected 200, got ${status}`);
    assert.equal(data.detectedPlatform, 'facebook');
    assert.equal(data.downloadable, true, `Facebook ${serverId} should extract public HD/SD MP4`);
    assert.ok(data.formats.length >= 2, `Facebook ${serverId} should have HD and SD qualities`);
    assert.equal(data.formats[0].container, 'mp4', `Facebook ${serverId} should prefer MP4`);
    console.log(`[PASS] facebook ${serverId}: ${data.formats.map((f) => `${f.quality} ${f.container}`).join(', ')}`);
  }

  // 2. Snapchat Spotlight (real public MP4 extraction) across ALL 4 servers
  const snapPage = await (await fetch('https://www.snapchat.com/spotlight', {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
  })).text();
  const snapPath = snapPage.match(/\/spotlight\/[A-Za-z0-9_-]+/)?.[0];
  assert.ok(snapPath, 'Could not locate a live Snapchat Spotlight URL for testing');
  const snapUrl = `https://www.snapchat.com${snapPath}`;

  for (const serverId of SERVERS) {
    const { status, data } = await analyze(serverId, snapUrl);
    assert.equal(status, 200, `Snapchat ${serverId} expected 200, got ${status}`);
    assert.equal(data.detectedPlatform, 'snapchat');
    assert.equal(data.downloadable, true, `Snapchat ${serverId} should extract public spotlight MP4`);
    assert.equal(data.formats[0].container, 'mp4');
    console.log(`[PASS] snapchat ${serverId}: ${data.formats.map((f) => `${f.quality} ${f.container} (${f.sizeBytes})`).join(', ')}`);
  }

  // 3. YouTube (Watch, Shorts, Live, Embed, youtu.be, attribution_link + metadata/duration + honest restriction) across ALL 4 servers
  for (const serverId of SERVERS) {
    const { status, data } = await analyze(serverId, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(status, 200, `YouTube ${serverId} expected 200, got ${status}`);
    assert.equal(data.detectedPlatform, 'youtube');
    assert.ok(data.title.includes('Rick Astley'), `YouTube ${serverId} missing real title`);
    assert.ok(data.author && data.author.includes('Rick Astley'), `YouTube ${serverId} missing channel name`);
    assert.ok(data.thumbnailUrl, `YouTube ${serverId} missing thumbnailUrl`);
    assert.equal(data.downloadable, false);
    assert.ok(data.limitationReason, `YouTube ${serverId} missing clear limitationReason`);

    const shorts = await analyze(serverId, 'https://m.youtube.com/shorts/aqz-KE-bpKQ?si=test');
    assert.equal(shorts.status, 200);
    assert.equal(shorts.data.detectedPlatform, 'youtube');
    assert.ok(shorts.data.title.includes('Big Buck Bunny'), `YouTube Shorts ${serverId} missing real title`);
    assert.equal(shorts.data.downloadable, false);

    const live = await analyze(serverId, 'https://www.youtube.com/live/jfKfPfyJRdk');
    assert.equal(live.status, 200);
    assert.equal(live.data.detectedPlatform, 'youtube');
    assert.ok(live.data.author, `YouTube Live ${serverId} missing channel name`);
    assert.equal(live.data.downloadable, false);

    const embed = await analyze(serverId, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    assert.equal(embed.status, 200);
    assert.equal(embed.data.detectedPlatform, 'youtube');
    assert.ok(embed.data.title.includes('Rick Astley'), `YouTube Embed ${serverId} missing real title`);
    assert.equal(embed.data.downloadable, false);

    const shortUrl = await analyze(serverId, 'https://youtu.be/dQw4w9WgXcQ?t=42');
    assert.equal(shortUrl.status, 200);
    assert.equal(shortUrl.data.detectedPlatform, 'youtube');
    assert.ok(shortUrl.data.title.includes('Rick Astley'), `youtu.be ${serverId} missing real title`);

    const attr = await analyze(serverId, 'https://www.youtube.com/attribution_link?u=%2Fwatch%3Fv%3DdQw4w9WgXcQ');
    assert.equal(attr.status, 200);
    assert.equal(attr.data.detectedPlatform, 'youtube');
    assert.ok(attr.data.title.includes('Rick Astley'), `YouTube attribution_link ${serverId} missing real title`);

    const missing = await analyze(serverId, 'https://www.youtube.com/watch?v=AAAAAAAAAAA');
    assert.equal(missing.status, 200);
    assert.equal(missing.data.detectedPlatform, 'youtube');
    assert.equal(missing.data.downloadable, false);
    assert.ok(missing.data.limitationReason.includes('not be found') || missing.data.limitationReason.includes('restricts'));

    console.log(
      `[PASS] youtube ${serverId}: watch="${data.title}" (duration=${data.durationSeconds}s), shorts="${shorts.data.title}", live="${live.data.title}", embed/youtu.be/attr verified`
    );
  }

  // 4. Instagram (honest authentication restriction check across ALL 4 servers — no fake success, no server 503)
  for (const serverId of SERVERS) {
    const { status, data } = await analyze(serverId, 'https://www.instagram.com/reel/C8x1Z5Zxq5Q/');
    assert.equal(status, 200, `Instagram ${serverId} expected 200, got ${status}`);
    assert.equal(data.detectedPlatform, 'instagram');
    assert.equal(data.downloadable, false);
    assert.ok(data.limitationReason, `Instagram ${serverId} missing clear limitationReason`);
    console.log(`[PASS] instagram ${serverId}: honest auth restriction reported`);
  }

  // 5. Pinterest (consistent platform detection + honest restriction check on non-video/auth-walled pin) across ALL 4 servers
  for (const serverId of SERVERS) {
    const { status, data } = await analyze(serverId, 'https://www.pinterest.com/pin/10696117853282099/');
    assert.equal(status, 200, `Pinterest ${serverId} expected 200, got ${status}`);
    assert.equal(data.detectedPlatform, 'pinterest');
    assert.ok(typeof data.downloadable === 'boolean');
    console.log(`[PASS] pinterest ${serverId}: handled cleanly (downloadable=${data.downloadable})`);
  }

  // 6. Internet Archive (MP4 preferred + multiple formats) across ALL 4 servers
  for (const serverId of SERVERS) {
    const { status, data } = await analyze(serverId, 'archive.org/details/BigBuckBunny_124');
    assert.equal(status, 200, `Archive ${serverId} expected 200, got ${status}`);
    assert.equal(data.downloadable, true);
    assert.equal(data.formats[0].container, 'mp4', `Archive ${serverId} should sort MP4 first`);
    console.log(`[PASS] archive ${serverId}: ${data.formats.map((f) => `${f.quality} ${f.container}`).join(', ')}`);
  }

  // 7. Wikimedia Commons (multi-quality detection) across ALL 4 servers
  for (const serverId of SERVERS) {
    const { status, data } = await analyze(serverId, 'https://commons.wikimedia.org/wiki/File:Big_Buck_Bunny_4K.webm');
    assert.equal(status, 200, `Wikimedia ${serverId} expected 200, got ${status}`);
    assert.equal(data.downloadable, true);
    assert.ok(data.formats.length >= 4, `Wikimedia ${serverId} expected multiple quality options`);
    console.log(`[PASS] wikimedia ${serverId}: ${data.formats.map((f) => `${f.quality} ${f.container}`).join(', ')}`);
  }

  // 8. Direct MP4 stream analysis + actual MP4 download bytes on ALL 4 servers
  for (const serverId of SERVERS) {
    const { status, data } = await analyze(
      serverId,
      'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
    );
    assert.equal(status, 200, `Direct MP4 ${serverId} expected 200, got ${status}`);
    assert.equal(data.downloadable, true);
    assert.equal(data.formats[0].container, 'mp4');

    const dlUrl = `${BASE}/api/servers/${serverId}/download?url=${encodeURIComponent(
      data.formats[0].downloadUrl
    )}&filename=${encodeURIComponent('Flower 💫')}&ext=mp4`;
    const dlRes = await fetch(dlUrl);
    assert.equal(dlRes.status, 200, `Download ${serverId} failed with ${dlRes.status}`);
    assert.ok((dlRes.headers.get('content-type') || '').startsWith('video/'));
    const bytes = (await dlRes.arrayBuffer()).byteLength;
    assert.ok(bytes > 100000, `Download ${serverId} too small: ${bytes}`);
    console.log(`[PASS] direct MP4 download ${serverId}: ${bytes} bytes`);
  }

  // 8b. Kuaishou / Kwai public video extraction & MP4 download across ALL 4 servers
  for (const serverId of SERVERS) {
    const { status, data } = await analyze(serverId, 'https://www.kwai.com/');
    assert.equal(status, 200, `Kuaishou/Kwai ${serverId} expected 200, got ${status}`);
    assert.equal(data.detectedPlatform, 'kuaishou');
    assert.equal(data.downloadable, true, `Kuaishou/Kwai ${serverId} should extract public MP4 streams`);
    assert.equal(data.formats[0].container, 'mp4');
    console.log(`[PASS] kuaishou/kwai ${serverId}: ${data.formats.length} MP4 streams (${data.formats[0].sizeBytes} bytes)`);
  }

  // 8c. TikTok public multi-quality extraction & real MP4 download proxy across ALL 4 servers
  for (const serverId of SERVERS) {
    const { status, data } = await analyze(serverId, 'https://www.tiktok.com/@tiktok/video/7106594312292453675');
    assert.equal(status, 200, `TikTok ${serverId} expected 200, got ${status}`);
    assert.equal(data.detectedPlatform, 'tiktok');
    assert.equal(data.downloadable, true, `TikTok ${serverId} should extract public MP4 streams`);
    assert.ok(data.formats.length >= 2, `TikTok ${serverId} expected multiple qualities`);
    assert.equal(data.formats[0].container, 'mp4');
    assert.ok(data.durationSeconds > 0, `TikTok ${serverId} missing durationSeconds`);

    const dlUrl = `${BASE}/api/servers/${serverId}/download?url=${encodeURIComponent(
      data.formats[0].downloadUrl
    )}&filename=${encodeURIComponent(data.title)}&ext=mp4`;
    const dlRes = await fetch(dlUrl);
    assert.equal(dlRes.status, 200, `TikTok download ${serverId} failed with ${dlRes.status}`);
    assert.ok((dlRes.headers.get('content-type') || '').startsWith('video/'));
    const bytes = (await dlRes.arrayBuffer()).byteLength;
    assert.ok(bytes > 500000, `TikTok download ${serverId} too small: ${bytes}`);
    console.log(
      `[PASS] tiktok ${serverId}: ${data.formats.map((f) => `${f.quality} ${f.container}`).join(', ')} (downloaded ${bytes} bytes)`
    );
  }

  // 9. SSRF security check
  const ssrfRes = await fetch(`${BASE}/api/servers/server-1/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: 'http://127.0.0.1:3000/' }),
  });
  assert.equal(ssrfRes.status, 400);
  console.log('[PASS] SSRF loopback blocked with HTTP 400');
}

(async () => {
  await testHealthChecks();
  await testMatrix();
  console.log('\nALL PLATFORM-SERVER TESTS PASSED.');
})().catch((err) => {
  console.error('\nTEST FAILURE:', err);
  process.exit(1);
});
