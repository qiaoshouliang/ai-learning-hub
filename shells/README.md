# 原生壳

两套轻量外壳，共用已部署的 HTTPS 服务：

- `ios/`：Capacitor + Xcode，生成 iPhone/iPad App。
- `desktop/`：Electron，生成 macOS `.app` / `.dmg`。

默认地址为 `https://59-110-26-127.sslip.io`。网页端更新后，壳内重新打开即可使用最新版本。

## 构建条件

| 目标 | 需要 |
| --- | --- |
| iOS | macOS、Xcode（Capacitor 9 使用 Swift Package Manager） |
| macOS | macOS（生成 `.dmg`） |
| 本地预览 | Node.js 20+ |

iOS 的 Xcode 工程已经生成在 `ios/ios/`。当前环境是 Windows，可以先双击 `desktop/start.cmd` 预览 Electron 版本；iOS 的最终同步、真机安装和 macOS `.dmg` 需要在 Mac 上完成。
