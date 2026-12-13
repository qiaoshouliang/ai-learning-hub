# macOS 桌面壳

用 Electron 加载已部署的 AI 学习工作台。网页更新后，桌面端重新打开即可看到新内容，无需重新打包。

## 本地运行

```bash
cd shells/desktop
npm install
npm start
```

Windows 也可以直接双击 `start.cmd`。

默认连接云端地址 `https://59-110-26-127.sslip.io`。
你也可以在应用顶部菜单栏 **「连接」** 中随时一键切换：

- `本地电脑服务 (http://localhost:3000)`（切换本地运行后选择此项，自动记忆）
- `云端服务器 (https://59-110-26-127.sslip.io)`

或者通过环境变量临时指定：

```bash
AI_LEARNING_URL=https://你的地址 npm start
```

Windows PowerShell：

```powershell
$env:AI_LEARNING_URL="https://你的地址"
npm start
```

## 构建 macOS 安装包

需要在 macOS 上执行：

```bash
cd shells/desktop
npm install
npm run build:mac
```

产物在 `shells/desktop/release/`。未签名版本首次打开需要右键选择“打开”。要分发给其他人，需要 Apple Developer 账号做签名和 notarization。

## 说明

- 这是远程网页壳，App 内存占用比浏览器稍高。
- 学习提醒依赖网页的 Web Push；Electron 对 Push API 支持有限，提醒建议继续使用手机 PWA 或浏览器。
- 如果要做完全离线版，需要把 `dist` 打包进应用，并改造 API 地址和登录 Cookie。
