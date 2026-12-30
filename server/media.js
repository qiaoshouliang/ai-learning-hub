import crypto from "node:crypto";
import dns from "node:dns/promises";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { MEDIA_DIR } from "./paths.js";
import { currentUserId } from "./store.js";

function userMediaDir(userId = currentUserId()) {
  const safeUid = String(userId || "default").replace(/[^a-zA-Z0-9_.-]/g, "") || "default";
  return path.join(MEDIA_DIR, safeUid);
}

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const SAFE_FILENAME_RE = /^[a-f0-9]{16,64}\.(png|jpg|gif|webp|avif|bmp)$/;
export const MEDIA_URL_RE = /\/api\/media\/([a-f0-9]{16,64}\.(?:png|jpg|gif|webp|avif|bmp))/g;

export const MIME_BY_EXT = {
  png: "image/png",
  jpg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  bmp: "image/bmp",
};

const DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|gif|webp|avif|bmp);base64,([A-Za-z0-9+/=\s]+)$/i;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function parseIpv4Int(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + parts[3];
}

function inCidr4(intIp, baseIp, prefix) {
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (intIp & mask) === (parseIpv4Int(baseIp) & mask);
}

function isPrivateIpv4(ip) {
  const intIp = parseIpv4Int(ip);
  if (intIp === null) return true;
  return (
    inCidr4(intIp, "0.0.0.0", 8) ||
    inCidr4(intIp, "10.0.0.0", 8) ||
    inCidr4(intIp, "100.64.0.0", 10) ||
    inCidr4(intIp, "127.0.0.0", 8) ||
    inCidr4(intIp, "169.254.0.0", 16) ||
    inCidr4(intIp, "172.16.0.0", 12) ||
    inCidr4(intIp, "192.0.0.0", 24) ||
    inCidr4(intIp, "192.168.0.0", 16) ||
    inCidr4(intIp, "198.18.0.0", 15) ||
    inCidr4(intIp, "224.0.0.0", 4) ||
    inCidr4(intIp, "240.0.0.0", 4)
  );
}

function expandIpv6(raw) {
  const ip = raw.toLowerCase().split("%")[0];
  const mappedDot = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mappedDot) return { mappedIpv4: mappedDot[1] };

  const halves = ip.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":").filter(Boolean) : [];

  const normalizeTail = (parts) => {
    const out = [];
    for (const part of parts) {
      if (part.includes(".")) {
        const v4 = parseIpv4Int(part);
        if (v4 === null) return null;
        out.push((v4 >>> 16) & 0xffff, v4 & 0xffff);
      } else {
        const val = parseInt(part, 16);
        if (!Number.isFinite(val) || val < 0 || val > 0xffff) return null;
        out.push(val);
      }
    }
    return out;
  };

  const lParts = normalizeTail(left);
  const rParts = normalizeTail(right);
  if (!lParts || !rParts) return null;
  const missing = 8 - lParts.length - rParts.length;
  if (halves.length === 1 && missing !== 0) return null;
  if (missing < 0) return null;
  return { groups: [...lParts, ...new Array(missing).fill(0), ...rParts] };
}

export function isPrivateOrReservedIp(ip) {
  const raw = String(ip || "").trim().replace(/^\[|\]$/g, "");
  const version = net.isIP(raw);
  if (version === 4) return isPrivateIpv4(raw);
  if (version !== 6) return true;

  const parsed = expandIpv6(raw);
  if (!parsed) return true;
  if (parsed.mappedIpv4) return isPrivateIpv4(parsed.mappedIpv4);

  const g = parsed.groups;
  const isAllZero = g.every((n) => n === 0);
  if (isAllZero) return true; // ::
  if (g.slice(0, 7).every((n) => n === 0) && g[7] === 1) return true; // ::1
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10
  if ((g[0] & 0xff00) === 0xff00) return true; // ff00::/8
  if (g.slice(0, 5).every((n) => n === 0) && g[5] === 0xffff) {
    // ::ffff:0:0/96 hex form
    const mapped = `${(g[6] >>> 8) & 0xff}.${g[6] & 0xff}.${(g[7] >>> 8) & 0xff}.${g[7] & 0xff}`;
    return isPrivateIpv4(mapped);
  }
  return false;
}

export async function assertSafePublicUrl(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl || "").trim());
  } catch {
    throw new Error("无效的 URL 地址");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("仅支持 http 或 https 链接");
  }
  if (url.username || url.password) {
    throw new Error("禁止访问带账号密码凭据的 URL");
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("禁止访问内网或本地地址");
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("禁止访问内网或保留 IP 地址");
    }
    return url;
  }

  let addresses;
  try {
    addresses = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error(`无法解析域名：${host}`);
  }
  if (!addresses.length) {
    throw new Error(`无法解析域名：${host}`);
  }
  for (const entry of addresses) {
    if (isPrivateOrReservedIp(entry.address)) {
      throw new Error("禁止访问指向内网或保留 IP 的域名");
    }
  }
  return url;
}

async function readBodyWithLimit(response, maxBytes) {
  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > maxBytes) {
    throw new Error(`响应内容超出大小限制（最大 ${Math.round(maxBytes / 1024 / 1024)}MB）`);
  }
  if (!response.body) return Buffer.alloc(0);

  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`响应内容超出大小限制（最大 ${Math.round(maxBytes / 1024 / 1024)}MB）`);
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

export async function safeFetch(
  rawUrl,
  { maxBytes = MAX_IMAGE_BYTES, timeoutMs = 15000, headers = {}, maxRedirects = 5 } = {},
) {
  let currentUrl = String(rawUrl || "").trim();
  const deadline = Date.now() + timeoutMs;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const parsed = await assertSafePublicUrl(currentUrl);
    const remaining = Math.max(1000, deadline - Date.now());
    const response = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(remaining),
      headers,
    });

    if (REDIRECT_STATUSES.has(response.status)) {
      const location = response.headers.get("location");
      if (!location) {
        throw new Error(`重定向缺少目标地址（HTTP ${response.status}）`);
      }
      if (hop === maxRedirects) {
        throw new Error("重定向次数过多");
      }
      currentUrl = new URL(location, parsed).toString();
      continue;
    }

    if (!response.ok) {
      const err = new Error(`远程服务返回 HTTP ${response.status}`);
      err.upstreamStatus = response.status;
      throw err;
    }

    const buffer = await readBodyWithLimit(response, maxBytes);
    return {
      buffer,
      contentType: (response.headers.get("content-type") || "").toLowerCase(),
      finalUrl: parsed.toString(),
      status: response.status,
    };
  }
  throw new Error("重定向次数过多");
}

export function detectImageFormat(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 2) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }

  // JPEG: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }

  // GIF: GIF87a / GIF89a
  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString("ascii");
    if (header === "GIF87a" || header === "GIF89a") {
      return { ext: "gif", mime: "image/gif" };
    }
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }

  // AVIF: ....ftypavif / ....ftypavis
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buffer.subarray(8, 12).toString("ascii");
    if (brand === "avif" || brand === "avis") {
      return { ext: "avif", mime: "image/avif" };
    }
  }

  // BMP: BM
  if (buffer[0] === 0x42 && buffer[1] === 0x4d) {
    return { ext: "bmp", mime: "image/bmp" };
  }

  return null;
}

function writeFileAtomicIfMissing(filePath, buffer) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  if (fs.existsSync(filePath)) return false;
  const tmp = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmp, buffer);
  try {
    fs.renameSync(tmp, filePath);
    return true;
  } catch (error) {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // ignore cleanup error
    }
    throw error;
  }
}

export function saveImageBuffer(buffer, { userId } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("图片内容为空");
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error("图片超出大小限制（最大 10MB）");
  }
  const detected = detectImageFormat(buffer);
  if (!detected) {
    throw new Error("不支持的图片格式（仅支持 PNG、JPEG、GIF、WebP、AVIF、BMP，不支持 SVG）");
  }
  const hash = crypto.createHash("sha256").update(buffer).digest("hex").slice(0, 20);
  const filename = `${hash}.${detected.ext}`;
  const filePath = path.join(userMediaDir(userId), filename);
  writeFileAtomicIfMissing(filePath, buffer);
  return {
    id: filename,
    filename,
    url: `/api/media/${filename}`,
    mime: detected.mime,
    size: buffer.length,
  };
}

export function resolveMediaFile(filename, { userId } = {}) {
  const clean = String(filename || "").trim();
  if (!SAFE_FILENAME_RE.test(clean)) return null;
  const filePath = path.join(userMediaDir(userId), clean);
  if (!fs.existsSync(filePath)) return null;
  const stat = fs.statSync(filePath);
  if (!stat.isFile()) return null;
  const ext = path.extname(clean).slice(1).toLowerCase();
  const mime = MIME_BY_EXT[ext];
  if (!mime) return null;
  return { filePath, mime, filename: clean };
}

function deriveReferer(pageUrl) {
  if (!pageUrl) return "";
  try {
    const parsed = new URL(pageUrl);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return `${parsed.origin}/`;
    }
  } catch {
    // ignore invalid referer
  }
  return "";
}

export async function importRemoteImage(rawUrl, { pageUrl = "", userId } = {}) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) throw new Error("图片地址为空");
  const uid = userId || currentUserId();

  const dataMatch = trimmed.match(DATA_IMAGE_RE);
  if (dataMatch) {
    const b64 = dataMatch[2].replace(/\s+/g, "");
    const buffer = Buffer.from(b64, "base64");
    return saveImageBuffer(buffer, { userId: uid });
  }

  const baseHeaders = {
    "User-Agent": BROWSER_UA,
    Accept: "image/avif,image/webp,image/apng,image/png,image/jpeg,image/gif,*/*;q=0.8",
  };
  const referer = deriveReferer(pageUrl);
  const firstHeaders = referer ? { ...baseHeaders, Referer: referer } : baseHeaders;

  let fetched;
  try {
    fetched = await safeFetch(trimmed, {
      maxBytes: MAX_IMAGE_BYTES,
      timeoutMs: 15000,
      headers: firstHeaders,
    });
  } catch (error) {
    if (referer && (error.upstreamStatus === 401 || error.upstreamStatus === 403)) {
      fetched = await safeFetch(trimmed, {
        maxBytes: MAX_IMAGE_BYTES,
        timeoutMs: 15000,
        headers: baseHeaders,
      });
    } else {
      throw error;
    }
  }

  return saveImageBuffer(fetched.buffer, { userId: uid });
}

export async function localizeRemoteImages(
  urls = [],
  { pageUrl = "", maxCount = 20, concurrency = 4, userId } = {},
) {
  const uid = userId || currentUserId();
  const unique = [];
  const seen = new Set();
  for (const raw of Array.isArray(urls) ? urls : []) {
    const url = String(raw || "").trim();
    if (!url || seen.has(url)) continue;
    if (url.startsWith("/api/media/")) continue;
    seen.add(url);
    unique.push(url);
    if (unique.length >= maxCount) break;
  }

  const mapping = {};
  const failed = [];
  if (!unique.length) return { mapping, failed };

  let cursor = 0;
  const workerCount = Math.min(Math.max(1, concurrency), unique.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < unique.length) {
      const index = cursor;
      cursor += 1;
      const targetUrl = unique[index];
      try {
        const saved = await importRemoteImage(targetUrl, { pageUrl, userId: uid });
        mapping[targetUrl] = saved.url;
      } catch (error) {
        failed.push({ url: targetUrl, reason: error.message || "转存失败" });
      }
    }
  });
  await Promise.all(workers);

  return { mapping, failed };
}

export function collectReferencedMedia(state, { maxTotalBytes = 40 * 1024 * 1024, userId } = {}) {
  const uid = userId || currentUserId();
  const names = new Set();
  const scan = (text) => {
    if (typeof text !== "string" || !text.includes("/api/media/")) return;
    MEDIA_URL_RE.lastIndex = 0;
    let match;
    while ((match = MEDIA_URL_RE.exec(text)) !== null) {
      names.add(match[1]);
    }
  };

  for (const noteEntry of Object.values(state?.notes || {})) {
    scan(noteEntry?.text);
  }
  for (const suppList of Object.values(state?.supplements || {})) {
    if (!Array.isArray(suppList)) continue;
    for (const item of suppList) {
      scan(item?.markdown);
    }
  }

  const bundle = {};
  let totalBytes = 0;
  for (const filename of names) {
    const resolved = resolveMediaFile(filename, { userId: uid });
    if (!resolved) continue;
    const buffer = fs.readFileSync(resolved.filePath);
    if (totalBytes + buffer.length > maxTotalBytes) break;
    totalBytes += buffer.length;
    bundle[filename] = {
      mime: resolved.mime,
      data: buffer.toString("base64"),
    };
  }
  return bundle;
}

export function restoreMediaBundle(mediaMap, { userId } = {}) {
  const dir = userMediaDir(userId);
  let restored = 0;
  let skipped = 0;
  if (!mediaMap || typeof mediaMap !== "object" || Array.isArray(mediaMap)) {
    return { restored, skipped };
  }

  for (const [filename, entry] of Object.entries(mediaMap)) {
    if (!SAFE_FILENAME_RE.test(filename) || typeof entry?.data !== "string") {
      skipped += 1;
      continue;
    }
    const cleanB64 = entry.data.replace(/\s+/g, "");
    const buffer = Buffer.from(cleanB64, "base64");
    if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
      skipped += 1;
      continue;
    }
    const detected = detectImageFormat(buffer);
    const ext = path.extname(filename).slice(1).toLowerCase();
    if (!detected || detected.ext !== ext) {
      skipped += 1;
      continue;
    }
    const filePath = path.join(dir, filename);
    const wrote = writeFileAtomicIfMissing(filePath, buffer);
    if (wrote) restored += 1;
    else skipped += 1;
  }

  return { restored, skipped };
}
