const { app, BrowserWindow, Menu, shell, session } = require("electron");
const { checkForUpdates, initUpdater } = require("./updater");

const APP_URL = process.env.AI_LEARNING_URL || "https://59-110-26-127.sslip.io";
const APP_ORIGIN = new URL(APP_URL).origin;

let mainWindow;

function openExternal(url) {
  if (/^https?:\/\//i.test(url)) {
    shell.openExternal(url);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 760,
    minHeight: 540,
    title: "AI 学习",
    backgroundColor: "#070b14",
    // Use the native title bar on macOS. The app loads a remote page, so a
    // hiddenInset title bar would leave no draggable region above the content.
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

  const url = new URL(APP_URL);
  url.searchParams.set("client", "desktop");
  url.searchParams.set("shellVersion", app.getVersion());
  mainWindow.loadURL(url.toString());

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  initUpdater(mainWindow);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (new URL(url).origin !== APP_ORIGIN) {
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
      : []),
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
      label: "视图",
      submenu: [
        { role: "reload", label: "刷新" },
        { role: "forceReload", label: "强制刷新" },
        { type: "separator" },
        { role: "resetZoom", label: "实际大小" },
        { role: "zoomIn", label: "放大" },
        { role: "zoomOut", label: "缩小" },
        { type: "separator" },
        { role: "togglefullscreen", label: "全屏" },
        ...(isMac ? [] : [{ role: "toggleDevTools", label: "开发者工具" }]),
      ],
    },
    {
      label: "窗口",
      submenu: [{ role: "minimize", label: "最小化" }, { role: "zoom", label: "缩放" }],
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
