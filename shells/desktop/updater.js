const fs = require("node:fs");
const path = require("node:path");
const { Readable, Transform } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const { app, dialog, net, shell } = require("electron");

const DEFAULT_APP_URL = process.env.AI_LEARNING_URL || "https://59-110-26-127.sslip.io";
const MIRROR_ORIGIN = "https://59-110-26-127.sslip.io";
const CHECK_INTERVAL = 24 * 60 * 60 * 1000;

let mainWindow = null;
let resolveAppUrl = () => DEFAULT_APP_URL;

function compareVersions(left, right) {
  const a = String(left || "0").split(/[.+-]/).map((part) => Number.parseInt(part, 10) || 0);
  const b = String(right || "0").split(/[.+-]/).map((part) => Number.parseInt(part, 10) || 0);
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    const diff = (a[index] || 0) - (b[index] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

function stateFile() {
  return path.join(app.getPath("userData"), "update-state.json");
}

function readState() {
  try {
    return JSON.parse(fs.readFileSync(stateFile(), "utf8"));
  } catch {
    return {};
  }
}

function writeState(next) {
  try {
    fs.mkdirSync(path.dirname(stateFile()), { recursive: true });
    fs.writeFileSync(stateFile(), JSON.stringify(next, null, 2), "utf8");
  } catch {
    // update state is best-effort
  }
}

async function fetchVersion() {
  const url = new URL("/api/version", resolveAppUrl());
  url.searchParams.set("refresh", "1");
  const response = await net.fetch(url.toString(), {
    headers: { "Cache-Control": "no-cache" },
  });
  if (!response.ok) throw new Error(`版本接口 HTTP ${response.status}`);
  return response.json();
}

function plainNotes(value) {
  return String(value || "")
    .replace(/[#*_>`]/g, "")
    .replace(/\r/g, "")
    .trim()
    .slice(0, 700);
}

async function openDownloadResponse(candidates) {
  let lastError = null;
  for (const candidateUrl of candidates) {
    try {
      const response = await net.fetch(candidateUrl);
      if (response.ok && response.body) return response;
      lastError = new Error(`HTTP ${response.status} (${candidateUrl})`);
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`无法连接下载地址：${lastError?.message || "未知网络错误"}`);
}

function resolveAssetUrl(rawUrl) {
  if (!rawUrl) return "";
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  try {
    return new URL(rawUrl, resolveAppUrl()).toString();
  } catch {
    return rawUrl;
  }
}

async function downloadAndOpen(asset, version, arch, ext) {
  const filename = `AI-Learning-${version}-${arch}.${ext}`;
  const target = path.join(app.getPath("downloads"), filename);
  const candidates = [
    `${MIRROR_ORIGIN}/downloads/${filename}`,
    resolveAssetUrl(asset.url),
  ].filter(Boolean);

  const response = await openDownloadResponse([...new Set(candidates)]);

  const total = Number(response.headers.get("content-length") || 0);
  let received = 0;
  mainWindow?.setProgressBar(0);
  const progress = new Transform({
    transform(chunk, _encoding, callback) {
      received += chunk.length;
      if (total > 0 && mainWindow) {
        mainWindow.setProgressBar(Math.min(0.99, received / total));
      }
      callback(null, chunk);
    },
  });

  try {
    await pipeline(Readable.fromWeb(response.body), progress, fs.createWriteStream(target));
  } finally {
    mainWindow?.setProgressBar(-1);
  }

  const openError = await shell.openPath(target);
  if (openError) {
    shell.showItemInFolder(target);
    throw new Error(`安装包已下载到 ${target}，但无法自动打开：${openError}`);
  }
  await dialog.showMessageBox(mainWindow, {
    type: "info",
    title: "安装包已打开",
    message: `AI 学习 ${version} 已下载`,
    detail:
      process.platform === "win32"
        ? "安装向导已打开，请按提示完成覆盖安装。账号、学习进度与笔记保存在服务端，不会丢失。"
        : "把「AI 学习」拖到 Applications 文件夹，选择覆盖旧版本，然后重新打开应用。学习数据保存在服务端，不会丢失。",
    buttons: ["知道了"],
  });
}

async function checkForUpdates({ silent = false } = {}) {
  try {
    const payload = await fetchVersion();
    const latest = payload.latest;
    const current = app.getVersion();
    writeState({ ...readState(), lastCheck: Date.now(), lastVersion: latest?.version || "" });

    if (!latest) {
      if (!silent) {
        await dialog.showMessageBox(mainWindow, {
          type: "warning",
          title: "检查更新",
          message: "暂时无法获取最新版本",
          detail: payload.error || "请检查网络后再试。",
          buttons: ["知道了"],
        });
      }
      return;
    }

    if (compareVersions(latest.version, current) <= 0) {
      if (!silent) {
        await dialog.showMessageBox(mainWindow, {
          type: "info",
          title: "检查更新",
          message: `已是最新版本 ${current}`,
          detail: latest.version ? `当前发布版本：${latest.version}` : "",
          buttons: ["知道了"],
        });
      }
      return;
    }

    const result = await dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "发现新版本",
      message: `AI 学习 ${latest.version} 可用`,
      detail: `当前版本：${current}\n发布时间：${
        latest.publishedAt ? new Date(latest.publishedAt).toLocaleString("zh-CN") : "未知"
      }\n\n${plainNotes(latest.notes)}`,
      buttons: ["下载并安装", "稍后"],
      defaultId: 0,
      cancelId: 1,
    });
    if (result.response !== 0) return;

    const isWin = process.platform === "win32";
    const arch = isWin ? "x64" : process.arch === "arm64" ? "arm64" : "x64";
    const ext = isWin ? "exe" : "dmg";
    const asset = isWin
      ? latest.assets?.x64?.exe
      : latest.assets?.[arch]?.dmg || latest.assets?.x64?.dmg;
    if (!asset) {
      await dialog.showMessageBox(mainWindow, {
        type: "warning",
        title: "没有可用安装包",
        message: `这个版本暂时没有匹配当前设备的 ${ext.toUpperCase()} 安装包`,
        detail: latest.releaseUrl || "",
        buttons: ["知道了"],
      });
      return;
    }
    await downloadAndOpen(asset, latest.version, arch, ext);
  } catch (error) {
    if (!silent) {
      dialog.showErrorBox("检查更新失败", error.message || String(error));
    }
  }
}

function maybeAutoCheck() {
  const state = readState();
  if (Date.now() - (state.lastCheck || 0) < CHECK_INTERVAL) return;
  setTimeout(() => checkForUpdates({ silent: true }), 8000);
}

function initUpdater(window, urlGetter) {
  mainWindow = window;
  if (typeof urlGetter === "function") resolveAppUrl = urlGetter;
  maybeAutoCheck();
}

module.exports = { checkForUpdates, initUpdater };
