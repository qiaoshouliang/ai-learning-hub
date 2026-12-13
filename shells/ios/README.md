# iOS 壳

用 Capacitor 把已部署的 AI 学习工作台包进 WKWebView。工程必须在 macOS + Xcode 上生成和编译。

## 在 Mac 上生成工程

```bash
cd shells/ios
npm install
npx cap sync ios
npx cap open ios
```

`shells/ios/ios/` 已经生成；如果删除了这个目录，先执行 `npx cap add ios`。在 Xcode 中：

1. 选择 `App` target。
2. 在 Signing & Capabilities 选择自己的 Team。
3. 连接 iPhone 或选择 Simulator，点击 Run。

## 安装到 iPhone

- 免费 Apple ID 可以用 Xcode 直接安装到自己的设备，签名有效期约 7 天。
- 想长期使用或发给别人，需要 Apple Developer 账号，通过 TestFlight 或 Ad Hoc 分发。
- 上架 App Store 可能被拒：纯网页壳缺少原生功能（Guideline 4.2）。如果目标是上架，需要加入原生通知、离线内容或原生交互。

## 已知限制

- WKWebView 对 Web Push 支持有限，学习提醒建议继续使用 Safari 的“添加到主屏幕”PWA。
- 这是远程网页壳，网页更新后重新打开 App 即可生效。
- 如果要完全离线，需要把前端打进 App，并改造 API 地址、跨域和登录 Cookie。
- 当前 Windows 环境无法创建 iOS 工程需要的符号链接，所以 `cap sync` 的最后一步会报 `EPERM`；在 macOS 上重新执行即可完成。
