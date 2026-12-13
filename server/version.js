import fs from "node:fs";
import path from "node:path";
import { DIST_DIR } from "./paths.js";

const REPO = process.env.GITHUB_REPO || "qiaoshouliang/ai-learning-hub";
const rootPackage = JSON.parse(
  fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
export const APP_VERSION = process.env.APP_VERSION || rootPackage.version || "1.0.0";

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

function parseRelease(release) {
  const assets = { arm64: {}, x64: {} };
  let version = "";
  for (const asset of release.assets || []) {
    const match = asset.name.match(/^AI-Learning-(\d+\.\d+\.\d+)-(arm64|x64)\.(dmg|zip)$/i);
    if (!match) continue;
    version = match[1];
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

export async function latestRelease({ force = false } = {}) {
  if (!force && cache.latest && Date.now() - cache.at < 10 * 60_000) {
    return cache.latest;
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
    const candidates = releases
      .map(parseRelease)
      .filter(Boolean)
      .sort((a, b) => {
        const byVersion = compareVersions(b.version, a.version);
        if (byVersion !== 0) return byVersion;
        return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
      });
    cache = { at: Date.now(), latest: candidates[0] || null, error: "" };
  } catch (error) {
    cache = { at: Date.now(), latest: cache.latest, error: error.message };
  }
  return cache.latest;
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
