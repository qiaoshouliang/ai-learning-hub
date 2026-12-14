const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, Menu, shell, session } = require("electron");
const { checkForUpdates, initUpdater } = require("./updater");

const CLOUD_URL = "https://59-110-26-127.sslip.io";
const LOCAL_URL = "http://localhost:3000";

let mainWindow;

function configFile() {
  return path.join(app.getPath("userData"), "desktop-config.json");
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(configFile(), "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(next) {
  try {
    fs.mkdirSync(path.dirname(configFile()), { recursive: true });
    fs.writeFileSync(configFile(), JSON.stringify(next, null, 2), "utf8");
  } catch {
    // ignore best-effort persistence errors
  }
}

function currentAppUrl() {
  if (process.env.AI_LEARNING_URL) return process.env.AI_LEARNING_URL;
  const saved = readConfig().serverUrl;
  if (saved && /^https?:\/\//i.test(saved)) return saved;
  return CLOUD_URL;
}

function openExternal(url) {
  if (/^https?:\/\//i.test(url)) {
    shell.openExternal(url);
  }
}

function targetLoadUrl(base) {
  const url = new URL(base);
  url.searchParams.set("client", "desktop");
  url.searchParams.set("shellVersion", app.getVersion());
  url.searchParams.set("platform", process.platform);
  return url.toString();
}

function offlineHtml(targetUrl, errorDesc) {
  const safeTarget = String(targetUrl).replace(/[<>&"]/g, "");
  const safeErr = String(errorDesc || "服务未响应").replace(/[<>&"]/g, "");
  const refreshShortcut = process.platform === "darwin" ? "Cmd+R" : "Ctrl+R";
  return `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>AI 学习 · 连接失败</title>
<style>
  body { margin:0; min-height:100vh; display:grid; place-items:center; background:#070b14; color:#eaf1fb; font-family:-apple-system,BlinkMacSystemFont,"Microsoft YaHei UI","PingFang SC",sans-serif; }
  .box { max-width:460px; padding:32px; border-radius:18px; border:1px solid rgba(148,163,184,.2); background:#101a2d; text-align:center; }
  h2 { margin:0 0 10px; font-size:20px; }
  p { margin:8px 0; font-size:13px; color:#92a3ba; line-height:1.65; word-break:break-all; }
  code { padding:2px 6px; border-radius:6px; background:rgba(2,6,23,.65); color:#5eead4; }
</style>
</head>
<body>
  <div class="box">
    <h2>无法连接到学习服务</h2>
    <p>当前连接地址：<code>${safeTarget}</code></p>
    <p>错误信息：${safeErr}</p>
    <p>如果已切换到本地模式，请先启动本地服务（Windows 双击 <code>shells/desktop/start.cmd</code> 或运行 <code>npm start</code>，macOS 运行 <code>./start-ai-learning.sh</code>），然后按 <code>${refreshShortcut}</code> 刷新，或在顶部菜单「连接」中切换本地 / 云端服务。</p>
  </div>
</body>
</html>`)}`;
}

function switchServer(nextUrl) {
  writeConfig({ ...readConfig(), serverUrl: nextUrl });
  buildMenu();
  if (mainWindow) {
    mainWindow.loadURL(targetLoadUrl(nextUrl));
  }
}

function createWindow() {
  const iconFile = path.join(__dirname, process.platform === "win32" ? "icon.ico" : "icon.png");
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 760,
    minHeight: 540,
    title: "AI 学习",
    icon: fs.existsSync(iconFile) ? iconFile : undefined,
    backgroundColor: "#f4f0e8",
    titleBarStyle: "default",
    resizable: true,
    maximizable: true,
    fullscreenable: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      zoomFactor: 1,
    },
  });

  mainWindow.loadURL(targetLoadUrl(currentAppUrl()));

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    if (String(validatedURL || "").startsWith("data:")) return;
    mainWindow?.show();
    mainWindow?.loadURL(offlineHtml(currentAppUrl(), `${errorDescription} (${errorCode})`));
  });

  mainWindow.webContents.on("did-navigate", (_event, url, httpResponseCode, httpStatusText) => {
    if (String(url || "").startsWith("data:")) return;
    if (httpResponseCode >= 502) {
      mainWindow?.show();
      mainWindow?.loadURL(offlineHtml(currentAppUrl(), `服务网关暂时异常 (HTTP ${httpResponseCode} ${httpStatusText || ""})`));
    }
  });

  initUpdater(mainWindow, currentAppUrl);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("data:")) return;
    const allowedOrigin = new URL(currentAppUrl()).origin;
    if (new URL(url).origin !== allowedOrigin) {
      event.preventDefault();
      openExternal(url);
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function buildMenu() {
  const isMac = process.platform === "darwin";
  const activeOrigin = new URL(currentAppUrl()).origin;
  const isLocal = activeOrigin === new URL(LOCAL_URL).origin;
  const isCloud = activeOrigin === new URL(CLOUD_URL).origin;

  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: "about" },
              { type: "separator" },
              { role: "hide" },
              { role: "hideOthers" },
              { role: "unhide" },
              { type: "separator" },
              { role: "quit" },
            ],
          },
        ]
      : [
          {
            label: "文件",
            submenu: [{ role: "quit", label: "退出", accelerator: "Alt+F4" }],
          },
        ]),
    {
      label: "编辑",
      submenu: [
        { role: "undo", label: "撤销" },
        { role: "redo", label: "重做" },
        { type: "separator" },
        { role: "cut", label: "剪切" },
        { role: "copy", label: "复制" },
        { role: "paste", label: "粘贴" },
        { role: "selectAll", label: "全选" },
      ],
    },
    {
      label: "连接",
      submenu: [
        {
          label: `本地电脑服务 (${LOCAL_URL})`,
          type: "radio",
          checked: isLocal,
          click: () => switchServer(LOCAL_URL),
        },
        {
          label: `云端服务器 (${CLOUD_URL})`,
          type: "radio",
          checked: isCloud,
          click: () => switchServer(CLOUD_URL),
        },
      ],
    },
    {
      label: "视图",
      submenu: [
        {
          label: "重新加载当前服务",
          accelerator: "CmdOrCtrl+R",
          click: () => mainWindow?.loadURL(targetLoadUrl(currentAppUrl())),
        },
        { role: "forceReload", label: "强制刷新" },
        { type: "separator" },
        { role: "resetZoom", label: "实际大小" },
        { role: "zoomIn", label: "放大" },
        { role: "zoomOut", label: "缩小" },
        { type: "separator" },
        { role: "togglefullscreen", label: "全屏" },
        { role: "toggleDevTools", label: "开发者工具" },
      ],
    },
    {
      label: "窗口",
      submenu: isMac
        ? [{ role: "minimize", label: "最小化" }, { role: "zoom", label: "缩放" }]
        : [{ role: "minimize", label: "最小化" }, { role: "close", label: "关闭窗口" }],
    },
    {
      label: "帮助",
      submenu: [
        {
          label: "检查更新…",
          click: () => checkForUpdates({ silent: false }),
        },
        {
          label: "下载页",
          click: () =>
            shell.openExternal("https://github.com/qiaoshouliang/ai-learning-hub/releases"),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    buildMenu();
    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
      callback(permission === "notifications");
    });

    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
      else mainWindow?.show();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
