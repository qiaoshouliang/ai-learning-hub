import fs from "node:fs";
import path from "node:path";
import { DIST_DIR, ROOT } from "./paths.js";

const REPO = process.env.GITHUB_REPO || "qiaoshouliang/ai-learning-hub";
const ASSET_RE = /^AI-Learning-(\d+\.\d+\.\d+)-(arm64|x64)\.(dmg|zip|exe)$/i;
const rootPackage = JSON.parse(
  fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
export const APP_VERSION = process.env.APP_VERSION || rootPackage.version || "1.0.0";

function downloadsDir() {
  if (process.env.DOWNLOADS_DIR) return path.resolve(process.env.DOWNLOADS_DIR);
  if (fs.existsSync("/downloads")) return "/downloads";
  return path.join(ROOT, "downloads");
}

function distBuiltAt() {
  try {
    return fs.statSync(path.join(DIST_DIR, "index.html")).mtime.toISOString();
  } catch {
    return null;
  }
}

const BUILD_AT = process.env.BUILD_TIME || distBuiltAt();
let cache = { at: 0, latest: null, error: "" };

export function compareVersions(left, right) {
  const a = String(left || "0").split(/[.+-]/).map((part) => Number.parseInt(part, 10) || 0);
  const b = String(right || "0").split(/[.+-]/).map((part) => Number.parseInt(part, 10) || 0);
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    const diff = (a[index] || 0) - (b[index] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export function localVersion() {
  return {
    app: APP_VERSION,
    buildAt: BUILD_AT,
    node: process.version,
  };
}

function mergeAssetBuckets(target, incoming) {
  const out = {
    arm64: { ...(target?.arm64 || {}) },
    x64: { ...(target?.x64 || {}) },
  };
  for (const arch of ["arm64", "x64"]) {
    for (const [ext, info] of Object.entries(incoming?.[arch] || {})) {
      if (!out[arch][ext]) {
        out[arch][ext] = info;
      }
    }
  }
  return out;
}

function parseRelease(release) {
  const assets = { arm64: {}, x64: {} };
  let version = "";
  for (const asset of release.assets || []) {
    const match = asset.name.match(ASSET_RE);
    if (!match) continue;
    if (!version || compareVersions(match[1], version) > 0) {
      version = match[1];
    }
    assets[match[2].toLowerCase()][match[3].toLowerCase()] = {
      name: asset.name,
      size: asset.size,
      url: asset.browser_download_url,
    };
  }
  if (!version) return null;
  return {
    version,
    tag: release.tag_name,
    name: release.name,
    releaseUrl: release.html_url,
    publishedAt: release.published_at,
    notes: release.body || "",
    assets,
  };
}

function scanLocalDownloads() {
  const dir = downloadsDir();
  if (!fs.existsSync(dir)) return null;
  const byVersion = new Map();
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch {
    return null;
  }
  for (const name of entries) {
    const match = name.match(ASSET_RE);
    if (!match) continue;
    const version = match[1];
    const arch = match[2].toLowerCase();
    const ext = match[3].toLowerCase();
    try {
      const stat = fs.statSync(path.join(dir, name));
      if (!stat.isFile()) continue;
      if (!byVersion.has(version)) {
        byVersion.set(version, {
          version,
          tag: `v${version}`,
          name: `AI 学习 v${version}`,
          releaseUrl: `https://github.com/${REPO}/releases`,
          publishedAt: stat.mtime.toISOString(),
          notes: "官方服务器镜像安装包，支持国内高速直接下载。",
          assets: { arm64: {}, x64: {} },
        });
      }
      const bucket = byVersion.get(version);
      if (new Date(stat.mtime) > new Date(bucket.publishedAt)) {
        bucket.publishedAt = stat.mtime.toISOString();
      }
      bucket.assets[arch][ext] = {
        name,
        size: stat.size,
        url: `/downloads/${name}`,
      };
    } catch {
      // ignore unreadable entries
    }
  }
  if (!byVersion.size) return null;
  return [...byVersion.values()].sort((a, b) => compareVersions(b.version, a.version))[0];
}

function mergeReleases(releases, localMirror) {
  const sorted = (releases || []).filter(Boolean).sort((a, b) => {
    const byVersion = compareVersions(b.version, a.version);
    if (byVersion !== 0) return byVersion;
    return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
  });

  let top = null;
  if (sorted.length > 0) {
    const topVer = sorted[0].version;
    const sameVer = sorted.filter((r) => compareVersions(r.version, topVer) === 0);
    top = {
      ...sameVer[0],
      assets: sameVer.reduce((acc, item) => mergeAssetBuckets(acc, item.assets), { arm64: {}, x64: {} }),
    };
  }

  if (!localMirror) return top;
  if (!top) return localMirror;

  const cmp = compareVersions(localMirror.version, top.version);
  if (cmp > 0) return localMirror;
  if (cmp === 0) {
    return {
      ...top,
      assets: {
        arm64: { ...(top.assets.arm64 || {}), ...(localMirror.assets.arm64 || {}) },
        x64: { ...(top.assets.x64 || {}), ...(localMirror.assets.x64 || {}) },
      },
    };
  }
  return top;
}

export async function latestRelease({ force = false } = {}) {
  const localMirror = scanLocalDownloads();
  if (!force && cache.latest && Date.now() - cache.at < 10 * 60_000) {
    return mergeReleases([cache.latest], localMirror);
  }
  try {
    const response = await fetch(
      `https://api.github.com/repos/${REPO}/releases?per_page=15`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "ai-learning-hub",
          ...(process.env.GITHUB_TOKEN
            ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
            : {}),
        },
        signal: AbortSignal.timeout(9000),
      },
    );
    if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
    const releases = await response.json();
    const candidates = releases.map(parseRelease).filter(Boolean);
    const mergedRemote = mergeReleases(candidates, null);
    cache = { at: Date.now(), latest: mergedRemote, error: "" };
  } catch (error) {
    cache = { at: Date.now(), latest: cache.latest, error: error.message };
  }
  return mergeReleases([cache.latest], localMirror);
}

export async function versionPayload({ force = false } = {}) {
  const latest = await latestRelease({ force });
  return {
    ...localVersion(),
    repo: REPO,
    releasesUrl: `https://github.com/${REPO}/releases`,
    latest,
    error: cache.error || "",
  };
}
