import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { defaultUrlTransform } from "react-markdown";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const TEMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "ai-hub-notes-test-"));
process.env.DATA_DIR = TEMP_DIR;

const {
  assertSafePublicUrl,
  detectImageFormat,
  isPrivateOrReservedIp,
  resolveMediaFile,
  saveImageBuffer,
} = await import("../server/media.js");
const { htmlStringToMarkdown } = await import("../server/html-to-markdown.js");
const { extractClipFromHtml } = await import("../server/clipper.js");

// Minimal valid raster image samples
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const TINY_GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
const TINY_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const TINY_WEBP = Buffer.concat([
  Buffer.from("RIFF", "ascii"),
  Buffer.from([0x10, 0x00, 0x00, 0x00]),
  Buffer.from("WEBP", "ascii"),
  Buffer.from("VP8 ", "ascii"),
]);

after(() => {
  fs.rmSync(TEMP_DIR, { recursive: true, force: true });
});

describe("media security and magic-byte validation", () => {
  test("accepts PNG, JPEG, GIF, WebP magic bytes", () => {
    assert.deepEqual(detectImageFormat(TINY_PNG), { ext: "png", mime: "image/png" });
    assert.deepEqual(detectImageFormat(TINY_JPEG), { ext: "jpg", mime: "image/jpeg" });
    assert.deepEqual(detectImageFormat(TINY_GIF), { ext: "gif", mime: "image/gif" });
    assert.deepEqual(detectImageFormat(TINY_WEBP), { ext: "webp", mime: "image/webp" });
  });

  test("rejects SVG, HTML, plain text, and empty buffers", () => {
    assert.equal(detectImageFormat(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>")), null);
    assert.equal(detectImageFormat(Buffer.from("<!doctype html><html></html>")), null);
    assert.equal(detectImageFormat(Buffer.from("hello world")), null);
    assert.equal(detectImageFormat(Buffer.alloc(0)), null);
    assert.throws(() => saveImageBuffer(Buffer.from("<svg></svg>")), /不支持的图片格式/);
  });

  test("deduplicates identical image buffers by SHA-256 and blocks path traversal", () => {
    const first = saveImageBuffer(TINY_PNG);
    const second = saveImageBuffer(TINY_PNG);
    assert.equal(first.filename, second.filename);
    assert.equal(first.url, `/api/media/${first.filename}`);
    assert.ok(resolveMediaFile(first.filename));
    assert.equal(resolveMediaFile("../state.json"), null);
    assert.equal(resolveMediaFile("../../etc/passwd"), null);
    assert.equal(resolveMediaFile("foo.svg"), null);
  });

  test("blocks private, loopback, link-local, and non-http URLs (SSRF)", async () => {
    assert.equal(isPrivateOrReservedIp("127.0.0.1"), true);
    assert.equal(isPrivateOrReservedIp("10.0.0.1"), true);
    assert.equal(isPrivateOrReservedIp("172.16.5.4"), true);
    assert.equal(isPrivateOrReservedIp("192.168.1.1"), true);
    assert.equal(isPrivateOrReservedIp("169.254.169.254"), true);
    assert.equal(isPrivateOrReservedIp("::1"), true);
    assert.equal(isPrivateOrReservedIp("fc00::1"), true);
    assert.equal(isPrivateOrReservedIp("fe80::1"), true);
    assert.equal(isPrivateOrReservedIp("::ffff:127.0.0.1"), true);
    assert.equal(isPrivateOrReservedIp("93.184.216.34"), false);

    const blocked = [
      "http://127.0.0.1/",
      "http://localhost:3000/api/state",
      "http://169.254.169.254/latest/meta-data/",
      "http://10.0.0.1/secret",
      "http://192.168.1.1/router",
      "http://[::1]/",
      "file:///etc/passwd",
      "http://user:pass@example.com/",
    ];
    for (const url of blocked) {
      await assert.rejects(() => assertSafePublicUrl(url));
    }
  });

  test("react-markdown defaultUrlTransform preserves local /api/media/ URLs", () => {
    const sample = "/api/media/0123456789abcdef0123.png";
    assert.equal(defaultUrlTransform(sample), sample);
  });
});

describe("HTML to Markdown conversion and Readability clipper", () => {
  test("converts WeChat data-src, Zhihu noscript, code blocks, tables, lists, and relative URLs", () => {
    const html = `
      <article>
        <h1>Transformer 缩放点积</h1>
        <p>核心公式：<a href="/docs/attn">查看文档</a>，请忽略脚本。</p>
        <script>alert('xss')</script>
        <style>.hidden { display:none }</style>
        <img data-src="https://mmbiz.qpic.cn/mmbiz_png/abc/0" alt="注意力架构图" />
        <noscript><img src="https://pic1.zhimg.com/v2-xyz.jpg" alt="知乎插图" /></noscript>
        <img width="1" height="1" src="https://tracker.example.com/pixel.gif" />
        <pre><code class="language-python"><span class="hljs-ln-numbers">1</span>def attn(q, k):<br>    return q @ k.T</code></pre>
        <table>
          <tr><th>模块</th><th>作用</th></tr>
          <tr><td>Q</td><td>查询</td></tr>
          <tr><td>K</td><td>键</td></tr>
        </table>
        <ul>
          <li>第一步<ul><li>子项 A</li></ul></li>
          <li>第二步</li>
        </ul>
      </article>
    `;
    const md = htmlStringToMarkdown(html, { baseUrl: "https://example.com/post/1" });
    assert.match(md, /## Transformer 缩放点积/);
    assert.match(md, /\[查看文档\]\(https:\/\/example\.com\/docs\/attn\)/);
    assert.doesNotMatch(md, /alert\('xss'\)/);
    assert.doesNotMatch(md, /display:none/);
    assert.match(md, /!\[注意力架构图\]\(https:\/\/mmbiz\.qpic\.cn\/mmbiz_png\/abc\/0\)/);
    assert.match(md, /!\[知乎插图\]\(https:\/\/pic1\.zhimg\.com\/v2-xyz\.jpg\)/);
    assert.doesNotMatch(md, /pixel\.gif/);
    assert.match(md, /```python\ndef attn\(q, k\):\n {4}return q @ k\.T\n```/);
    assert.doesNotMatch(md, /hljs-ln-numbers/);
    assert.match(md, /\| 模块 \| 作用 \|\n\| --- \| --- \|\n\| Q \| 查询 \|\n\| K \| 键 \|/);
    assert.match(md, /- 第一步\n {2}- 子项 A\n- 第二步/);
  });

  test("extractClipFromHtml preserves WeChat content and images", () => {
    const html = `
      <!doctype html>
      <html>
        <head><title>微信文章</title></head>
        <body>
          <h1 id="activity-name">乒乓球旋转识别实战</h1>
          <div id="js_name">体育视觉实验室</div>
          <div id="js_content">
            <p>在高速乒乓球比赛视频中，球的直径在画面里往往只有十几个像素，因此需要结合多帧轨迹预测与高速快门采集才能稳定分析落点与旋转。</p>
            <img data-src="https://mmbiz.qpic.cn/test-pingpong.png" alt="球轨检测示意图" />
            <p>工程实践中通常先用轻量化检测网络做候选框提取，再配合 Kalman Filter 或时序 Transformer 做轨迹平滑与遮挡补全，整体链路可以在端侧做到实时推理。</p>
          </div>
        </body>
      </html>
    `;
    const clip = extractClipFromHtml(html, "https://mp.weixin.qq.com/s/demo123");
    assert.equal(clip.title, "乒乓球旋转识别实战");
    assert.equal(clip.sourceUrl, "https://mp.weixin.qq.com/s/demo123");
    assert.match(clip.markdown, /乒乓球比赛视频/);
    assert.match(clip.markdown, /!\[球轨检测示意图\]\(https:\/\/mmbiz\.qpic\.cn\/test-pingpong\.png\)/);
  });

  test("extractClipFromHtml reports clear message for blocked/login pages", () => {
    const html = `
      <!doctype html>
      <html><head><title>安全验证</title></head>
      <body><p>请完成安全验证后继续访问</p></body></html>
    `;
    assert.throws(
      () => extractClipFromHtml(html, "https://example.com/locked"),
      /无法直接抓取该网页正文/,
    );
  });
});

describe("HTTP API end-to-end notes, media, supplements, and backup", () => {
  let child;
  let port;
  let serverDataDir;
  let base;

  before(async () => {
    serverDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-hub-http-test-"));
    port = 31000 + Math.floor(Math.random() * 5000);
    base = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, [path.join(ROOT, "server/index.js")], {
      cwd: ROOT,
      env: {
        ...process.env,
        PORT: String(port),
        HOST: "127.0.0.1",
        DATA_DIR: serverDataDir,
        AUTH_DISABLED: "1",
        ACCESS_CODE: "",
        FEED_REFRESH_MINUTES: "999",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    await new Promise((resolve, reject) => {
      const deadline = Date.now() + 10_000;
      const poll = async () => {
        try {
          const res = await fetch(`${base}/api/health`);
          if (res.ok) return resolve();
        } catch {
          // still starting
        }
        if (Date.now() > deadline) return reject(new Error("测试服务启动超时"));
        setTimeout(poll, 120);
      };
      child.once("exit", (code) => reject(new Error(`测试服务提前退出 code=${code}`)));
      poll();
    });
  });

  after(async () => {
    if (child && child.exitCode === null) {
      await new Promise((resolve) => {
        child.once("exit", resolve);
        child.kill("SIGTERM");
        setTimeout(resolve, 2000).unref();
      });
    }
    fs.rmSync(serverDataDir, { recursive: true, force: true });
  });

  test("uploads binary PNG, rejects SVG, serves bytes back, and blocks SSRF endpoints", async () => {
    const uploadRes = await fetch(`${base}/api/media`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: TINY_PNG,
    });
    assert.equal(uploadRes.status, 201);
    const uploaded = await uploadRes.json();
    assert.equal(uploaded.ok, true);
    assert.match(uploaded.url, /^\/api\/media\/[a-f0-9]{20}\.png$/);

    const getRes = await fetch(`${base}${uploaded.url}`);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.headers.get("content-type"), "image/png");
    const gotBytes = Buffer.from(await getRes.arrayBuffer());
    assert.deepEqual(gotBytes, TINY_PNG);

    const svgRes = await fetch(`${base}/api/media`, {
      method: "POST",
      headers: { "Content-Type": "image/svg+xml" },
      body: "<svg xmlns='http://www.w3.org/2000/svg'></svg>",
    });
    assert.equal(svgRes.status, 400);

    const badLocalizeRes = await fetch(`${base}/api/media/localize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ urls: ["http://127.0.0.1/internal.png"] }),
    });
    assert.equal(badLocalizeRes.status, 200);
    const loc = await badLocalizeRes.json();
    assert.equal(Object.keys(loc.mapping).length, 0);
    assert.equal(loc.failed.length, 1);

    const badClipRes = await fetch(`${base}/api/clip`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "http://127.0.0.1/" }),
    });
    assert.equal(badClipRes.status, 400);
  });

  test("saves notes & web supplements, reflects hasNotes, and preserves media across export/import", async () => {
    const uploadRes = await fetch(`${base}/api/media`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: TINY_PNG,
    });
    const uploaded = await uploadRes.json();

    // Save note referencing uploaded image
    const noteText = `## 学习摘记\n\n![示意图](${uploaded.url})`;
    const putNote = await fetch(`${base}/api/lessons/s1-l1/notes`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: noteText }),
    });
    assert.equal(putNote.status, 200);

    const lessonRes = await fetch(`${base}/api/lessons/s1-l1`);
    const lessonData = await lessonRes.json();
    assert.equal(lessonData.notes, noteText);

    const stateRes = await fetch(`${base}/api/state`);
    const stateData = await stateRes.json();
    const s1l1 = stateData.path.flatMap((s) => s.lessons).find((l) => l.id === "s1-l1");
    assert.equal(s1l1.hasNotes, true);

    // Create web supplement with createCard: false
    const createSupp = await fetch(`${base}/api/lessons/s1-l1/supplements`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "外部博客补充",
        markdown: `正文含图片\n\n![图示](${uploaded.url})`,
        sourceUrl: "https://example.com/article",
        sourceTitle: "示例博客",
        kind: "web",
        createCard: false,
      }),
    });
    assert.equal(createSupp.status, 200);
    const suppData = await createSupp.json();
    assert.equal(suppData.reviewCardAdded, false);
    assert.equal(suppData.supplement.kind, "web");
    assert.equal(suppData.supplement.sourceUrl, "https://example.com/article");
    assert.equal(suppData.supplement.sourceTitle, "示例博客");
    assert.equal(suppData.supplement.card, null);

    // Verify no review card created for this supplement
    const reviewsRes = await fetch(`${base}/api/reviews`);
    const reviewsData = await reviewsRes.json();
    assert.equal(reviewsData.total, 0);

    // Update supplement
    const updateSupp = await fetch(
      `${base}/api/lessons/s1-l1/supplements/${suppData.supplement.id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "外部博客补充（已修订）",
          sourceUrl: "https://example.com/article-v2",
          sourceTitle: "示例博客 v2",
        }),
      },
    );
    assert.equal(updateSupp.status, 200);
    const updated = await updateSupp.json();
    assert.equal(updated.supplement.title, "外部博客补充（已修订）");
    assert.equal(updated.supplement.sourceUrl, "https://example.com/article-v2");

    // Export backup includes _media bundle
    const exportRes = await fetch(`${base}/api/export`);
    assert.equal(exportRes.status, 200);
    const backup = await exportRes.json();
    assert.ok(backup._media && backup._media[uploaded.filename]);

    // Delete media file from disk and confirm 404
    const mediaPath = path.join(serverDataDir, "media", "default", uploaded.filename);
    fs.unlinkSync(mediaPath);
    const missingRes = await fetch(`${base}${uploaded.url}`);
    assert.equal(missingRes.status, 404);

    // Import backup restores both state and media file on disk
    const importRes = await fetch(`${base}/api/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(backup),
    });
    assert.equal(importRes.status, 200);
    const importResult = await importRes.json();
    assert.equal(importResult.mediaRestored, 1);

    const restoredRes = await fetch(`${base}${uploaded.url}`);
    assert.equal(restoredRes.status, 200);
    assert.deepEqual(Buffer.from(await restoredRes.arrayBuffer()), TINY_PNG);

    // Delete supplement cleanly
    const delSupp = await fetch(
      `${base}/api/lessons/s1-l1/supplements/${suppData.supplement.id}`,
      { method: "DELETE" },
    );
    assert.equal(delSupp.status, 200);
    const afterDel = await delSupp.json();
    assert.equal(afterDel.supplements.length, 0);
  });
});

describe("multi-user media isolation (AUTH_DISABLED=0)", () => {
  let child;
  let port;
  let serverDataDir;
  let base;

  before(async () => {
    serverDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-hub-multiuser-media-"));
    port = 36000 + Math.floor(Math.random() * 4000);
    base = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, [path.join(ROOT, "server/index.js")], {
      cwd: ROOT,
      env: {
        ...process.env,
        PORT: String(port),
        HOST: "127.0.0.1",
        DATA_DIR: serverDataDir,
        AUTH_DISABLED: "0",
        ALLOW_REGISTER: "true",
        ACCESS_CODE: "",
        FEED_REFRESH_MINUTES: "999",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    await new Promise((resolve, reject) => {
      const deadline = Date.now() + 10_000;
      const poll = async () => {
        try {
          const res = await fetch(`${base}/api/health`);
          if (res.ok) return resolve();
        } catch {
          // still starting
        }
        if (Date.now() > deadline) return reject(new Error("多用户测试服务启动超时"));
        setTimeout(poll, 120);
      };
      child.once("exit", (code) => reject(new Error(`多用户测试服务提前退出 code=${code}`)));
      poll();
    });
  });

  after(async () => {
    if (child && child.exitCode === null) {
      await new Promise((resolve) => {
        child.once("exit", resolve);
        child.kill("SIGTERM");
        setTimeout(resolve, 2000).unref();
      });
    }
    fs.rmSync(serverDataDir, { recursive: true, force: true });
  });

  test("isolates uploaded images and exported _media bundles between users and rejects anonymous reads", async () => {
    const regA = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "alice_test", password: "password123", displayName: "Alice" }),
    });
    assert.equal(regA.status, 200);
    const cookieA = (regA.headers.get("set-cookie") || "").split(";")[0];
    assert.ok(cookieA);

    const regB = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "bob_test", password: "password123", displayName: "Bob" }),
    });
    assert.equal(regB.status, 200);
    const cookieB = (regB.headers.get("set-cookie") || "").split(";")[0];
    assert.ok(cookieB);

    // Alice uploads PNG
    const uploadRes = await fetch(`${base}/api/media`, {
      method: "POST",
      headers: { "Content-Type": "image/png", Cookie: cookieA },
      body: TINY_PNG,
    });
    assert.equal(uploadRes.status, 201);
    const uploaded = await uploadRes.json();

    // Alice reads her own image
    const aliceGet = await fetch(`${base}${uploaded.url}`, { headers: { Cookie: cookieA } });
    assert.equal(aliceGet.status, 200);
    assert.equal(aliceGet.headers.get("cache-control"), "private, max-age=31536000, immutable");
    assert.deepEqual(Buffer.from(await aliceGet.arrayBuffer()), TINY_PNG);

    // Bob cannot read Alice's image
    const bobGet = await fetch(`${base}${uploaded.url}`, { headers: { Cookie: cookieB } });
    assert.equal(bobGet.status, 404);

    // Anonymous request is rejected
    const anonGet = await fetch(`${base}${uploaded.url}`);
    assert.equal(anonGet.status, 401);

    // Alice saves note referencing image, Bob exports empty _media
    const putNote = await fetch(`${base}/api/lessons/s1-l1/notes`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ text: `![私有图](${uploaded.url})` }),
    });
    assert.equal(putNote.status, 200);

    const exportA = await (await fetch(`${base}/api/export`, { headers: { Cookie: cookieA } })).json();
    const exportB = await (await fetch(`${base}/api/export`, { headers: { Cookie: cookieB } })).json();
    assert.ok(exportA._media?.[uploaded.filename]);
    assert.deepEqual(exportB._media, {});
  });
});
