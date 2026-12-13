# AI 学习工作台

一个自托管的个人 AI 学习系统：从零基础到能做出 AI 应用，配合每日计划、测验、间隔复习、学习提醒，以及 X / AI 行业资讯追踪。

不是课程视频合集，而是一套「学 → 测 → 复习 → 追踪前沿」的闭环工具。

## 核心功能

- **6 阶段 29 课**：AI 世界观 → Python/数据 → 机器学习 → 深度学习与 Transformer → 大模型工程 → 上线与安全。
- **从简到难**：每课包含目标、正文、代码示例、关键点、练习、2 道测验、3 张复习卡。
- **每日计划**：根据你的水平、每日分钟数和到期复习卡，自动安排今天学什么。
- **间隔复习**：按「重来 / 困难 / 良好 / 容易」四档评分，用 SM-2 变体安排下次出现时间。
- **进度系统**：XP、等级、连击、徽章、12 周热力图、阶段解锁（上一阶段完成 70% 解锁下一阶段）。
- **AI 技能树（131 节点）**：5 大层级、15 个领域，涵盖数学、编程、机器学习、深度学习、**计算机视觉与体育技战术视频分析（多目标与球路追踪、姿态估计）**、大模型、RAG、Agent 与推理部署，完成关联课程自动点亮技能。
- **体育科技与竞品情报（`/intel`）**：内置 **Hudl Sportscode、Catapult、Dartfish、Nacsport/Spiideo、Kinovea、Hawk-Eye（鹰眼/TTR）、STUPA（乒乓球 AI）、庞伯特 Pongbot、SwingVision、Veo/Pixellot、Second Spectrum** 等监控矩阵，支持行业预设一键切换、词边界精准匹配与单条 AI 中文解读。
- **知识流**：聚合 SportsPro、Front Office Sports、arXiv（运动视觉/乒乓球与球拍技战术/AI）、Roboflow、量子位、OpenAI、DeepMind、Hugging Face、GitHub Releases（YOLO / Supervision）等源，支持界面直接启停/新增数据源，可选接入 X 官方 API 与 RSSHub。
- **AI 摘要**：任意 OpenAI 兼容接口，生成中文单条摘要与每日 AI 简报；未配置时使用规则摘要，功能不阻塞。
- **学习提醒**：Web Push 到手机/电脑，按时提醒未完成的学习与到期复习。
- **PWA**：手机/桌面可安装，支持离线打开最近页面。
- **单用户、本地优先**：数据保存在自己的服务器；可选访问码；支持导出/导入备份。

## 快速开始

要求：Node.js 20 或更高版本。

```bash
npm install
cp .env.example .env          # macOS / Linux（Windows 用 copy .env.example .env）
npm run serve
```

打开 `http://localhost:3000`，按引导选择起点与每日目标。

- **macOS / Linux 一键启动**：在终端运行 `./start-ai-learning.sh`，或在 Finder 双击 `start-ai-learning.command`（自动补齐 `.env`、构建前端并启动服务）。
- **Windows 一键启动**：直接双击 `start-ai-learning.cmd`。

### 必看配置

编辑 `.env`：

```env
PORT=3000
ACCESS_CODE=换成一个只有你知道的口令
TZ=Asia/Shanghai
```

设置 `ACCESS_CODE` 后，手机和其他设备打开时需要输入口令。**公网部署务必设置。**

## 手机与电脑一起用

### 同一 Wi-Fi（最快）

服务启动后终端会打印局域网地址，例如：

```
局域网: http://192.168.1.23:3000
```

在手机浏览器打开该地址即可学习。

注意：局域网 HTTP 可以正常学习，但**安装 PWA 和 Web Push 需要 HTTPS**（`localhost` 除外）。如果要让手机安装到主屏幕并接收提醒，请使用下面的 HTTPS 方式。

### HTTPS 隧道（无需公网服务器）

Windows 已附带一键脚本：

```powershell
.\start-public-tunnel.ps1
```

脚本会输出 `https://xxx.app.lhr.life` 地址，手机和电脑都能打开；关闭隧道：

```powershell
.\start-public-tunnel.ps1 -Stop
```

也可任选其一：

1. **Cloudflare Tunnel**（推荐）

   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```

   终端会输出一个 `https://xxx.trycloudflare.com` 地址。快速隧道地址在重启后会变化；长期使用请创建命名隧道并绑定自己的域名。

2. **localhost.run**

   ```bash
   ssh -R 80:127.0.0.1:3000 nokey@localhost.run
   ```

   适合临时测试。免费域名会轮换，也可能限速。

3. **部署到 VPS / Render / Railway**，见下文「部署」。

### 安装到主屏幕

- **Android / Chrome**：打开 HTTPS 地址 → 浏览器菜单 →「安装应用」或「添加到主屏幕」。
- **iPhone / Safari**：分享按钮 →「添加到主屏幕」→ 从主屏幕图标打开。
- **桌面 Chrome / Edge**：地址栏右侧安装图标，或「我的 → 装到手机主屏幕」。

iPhone 要在「添加到主屏幕」后打开应用，才能开启 Web Push（iOS 16.4+）。

## macOS / iOS 壳

`shells/` 里提供了两套原生壳，均加载已部署的 HTTPS 地址：

- `shells/desktop/`：Electron，macOS 可打包 `.app` / `.dmg`，Windows 可本地预览。
- `shells/ios/`：Capacitor，已生成 Xcode 工程，需要在 macOS + Xcode 中同步和编译。

```bash
cd shells/desktop && npm install && npm start
cd shells/ios && npm install && npx cap sync ios && npx cap open ios
```

详见 `shells/README.md`。纯网页壳适合个人使用和 TestFlight；如果要上架 App Store，建议继续加入原生通知、离线内容或原生交互。iOS 的 Web Push 在 WKWebView 中支持有限，提醒功能优先使用 Safari 的「添加到主屏幕」PWA。

### 开启学习提醒

1. 用 HTTPS 地址打开应用。
2. 进入「我的 → 学习提醒 → 开启通知」，允许通知权限。
3. 点「发送测试」确认能收到。
4. 在「学习设置」里调整提醒时间与开关。

提醒由服务端定时任务触发，因此**服务器必须保持运行**。免费托管平台休眠时不会发送提醒。

## 配置 X（Twitter）与 AI 资讯

应用默认会抓取 OpenAI、Google DeepMind、Hugging Face、arXiv、The Verge、TechCrunch 等公开 RSS。无需任何密钥。

### 方式一：X 官方 API（推荐，稳定）

1. 在 [X Developer Portal](https://developer.x.com/) 创建项目与 App。
2. 获取 Bearer Token（需要对应 API 套餐支持 recent search）。
3. 在 `.env` 中添加：

   ```env
   X_BEARER_TOKEN=你的_token
   ```

4. 重启服务，在「知识流 → 订阅来源」里查看 `X · AI 实时搜索` 是否正常。

默认查询是：

```text
(AI OR LLM OR agent OR 大模型) -is:retweet
```

可在 `data/sources.json` 中修改 `query`、增加账号来源，或调整 `max_results`（代码位于 `server/feed.js`）。

### 方式二：RSSHub 获取指定 X 账号

```env
RSSHUB_BASE=https://你的-rsshub.example.com
```

`data/sources.json` 中已有 `x-openai`、`x-anthropic`、`x-karpathy` 三个 RSSHub 来源。公共实例 `rsshub.app` 经常被 X 限流，出现失败属正常；建议自建 RSSHub，或改用官方 API。

### 来源结构

`data/sources.json` 支持三种 `kind`：

```json
[
  { "id": "my-blog", "name": "我的博客", "kind": "rss", "url": "https://example.com/feed.xml", "enabled": true },
  { "id": "x-user", "name": "X · 某人", "kind": "rsshub", "route": "/twitter/user/someone", "enabled": true },
  { "id": "x-search", "name": "X · 搜索", "kind": "x", "query": "(AI OR LLM) -is:retweet", "enabled": true }
]
```

保存后重启服务，或在知识流页面点「刷新资讯」。单个来源失败不会影响其他来源。

### 配置 AI 中文摘要

支持任意 OpenAI 兼容接口（OpenAI、Azure OpenAI 兼容网关、DeepSeek、通义、本地 vLLM 等）：

```env
AI_API_KEY=sk-...
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

重启后：

- 知识流每条资讯可点「AI 解读」。
- 今日页「AI 简报」会生成中文分析。
- 单条摘要缓存 7 天，简报按当天资讯缓存，避免重复计费。

未配置时使用规则摘要，仍可正常阅读原始标题与摘要。

## 学习机制

### 起点选择

- 零基础：从第 1 阶段开始。
- 会写代码：跳过第 1 阶段，从 Python/数据开始。
- 有机器学习基础：标记前 3 阶段为已跳过，从深度学习开始。

被跳过的阶段仍可随时打开阅读；点击「开始学习」后可补完。

### 每日计划

根据每日分钟数，先安排到期复习卡，再从当前阶段挑选 1–3 课。完成课程会计入分钟数、XP 与连击。

### 间隔复习

评分含义：

- **重来**：10 分钟后再次出现，降低难度系数。
- **困难**：间隔小幅增加，难度系数下降。
- **良好**：间隔明显增加（首次为 3 天）。
- **容易**：间隔大幅增加，上限 240 天。

复习卡的正面/背面来自课程 `cards` 字段。课程完成 24 小时后首次到期。

### 解锁规则

第 1 阶段默认解锁；之后每个阶段在上一阶段完成（含跳过）达到 70% 时解锁。这样既保证顺序，又不会因为最后一两课卡住。

## 部署

### Docker Compose（推荐 VPS）

```bash
docker compose up -d --build
```

数据持久化在 Docker volume `ai-learning-data`，容器重启不会丢进度。

`.env` 中的变量会被 Compose 自动读取。至少设置：

```env
ACCESS_CODE=一个强口令
```

然后配置反向代理与 HTTPS。Caddy 示例：

```caddyfile
ai.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

Nginx 也可以，注意转发 `Host` 与 `X-Forwarded-Proto`。应用已设置 `trust proxy`，HTTPS 下登录 Cookie 会自动加 `Secure`。

### Railway / Render / Fly.io

1. 连接本仓库或上传项目。
2. 构建命令：`npm ci && npm run build`
3. 启动命令：`npm start`
4. 环境变量：`ACCESS_CODE`、`DATA_DIR=/data`（如平台支持持久卷）、可选的 AI/X 配置。
5. **必须挂载持久磁盘到 `/data`**，否则重新部署会丢失学习进度。免费实例如果不支持磁盘，请改用 VPS。

### 反向代理后的检查

- `/api/health` 返回 `{ "ok": true }`。
- 登录后 Cookie 正常写入（HTTPS 下为 Secure）。
- Web Push 能收到测试通知（需要 HTTPS + 浏览器权限）。
- 服务端进程保持运行，提醒调度才会执行。

## 数据与备份

所有数据在 `data/`：

| 文件 | 内容 |
| --- | --- |
| `state.json` | 用户资料、进度、笔记、复习、资讯缓存、提醒订阅 |
| `secrets.json` | 自动生成的 Web Push VAPID 密钥 |
| `sources.json` | 资讯来源配置 |

应用内「我的 → 导出备份」会下载完整 JSON；「导入备份」可恢复。建议每周导出一次。

重置学习进度会清空课程完成、XP、连击、复习卡与统计，保留个人资料与笔记。删除整个 `data/` 目录可恢复首次启动状态。

## 课程目录

| 阶段 | 内容 | 课程数 |
| --- | --- | --- |
| 1 | 建立 AI 世界观：AI 家族、大模型原理、能力边界、提示词 | 4 |
| 2 | Python 与数据基本功：语法、容器、NumPy、Pandas | 4 |
| 3 | 机器学习核心：监督学习、回归、分类、过拟合、评估与泄漏 | 5 |
| 4 | 深度学习与 Transformer：反向传播、PyTorch、Attention、对齐 | 5 |
| 5 | 大模型工程：Prompt 进阶、Embedding、RAG、Agent、评测、成本 | 6 |
| 6 | 上线、安全与前沿：部署、合规、多模态、信息追踪、毕业项目 | 5 |

总学习时长约 14.4 小时，建议按每天 20–30 分钟推进，并留出复习时间。

## 技术架构

- 前端：React 19 + Vite + React Router，纯 CSS 设计系统，移动端底部导航。
- 后端：Node.js + Express 5，单进程。
- 存储：`data/state.json`，原子写入；适合个人单用户，无需数据库。
- 资讯：RSS / RSSHub / X API v2，定时刷新。
- AI：OpenAI 兼容 Chat Completions。
- 提醒：Web Push + VAPID，服务端定时检查。
- PWA：manifest + service worker，应用壳与 API 网络优先缓存。

### 目录

```text
server/
  index.js          API、静态文件、调度
  store.js          数据读写与学习记录
  learning.js       解锁、每日计划、统计、间隔复习
  feed.js           资讯源与抓取
  ai.js             AI 摘要与每日简报
  push.js           Web Push
  auth.js           可选访问码
  content/          6 个阶段的课程内容
client/
  src/pages/        今日、路径、课程、知识流、复习、我的
  src/components/   布局、Markdown、进度环、Toast
  public/           manifest、service worker、图标
scripts/            资讯刷新、冒烟测试、截图工具
```

### API 摘要

- `GET /api/state`：首页聚合数据
- `GET /api/lessons/:id`：课程详情
- `POST /api/lessons/:id/complete`：完成课程
- `POST /api/reviews`：提交复习评分
- `GET /api/feed` / `POST /api/feed/refresh`
- `POST /api/feed/:id/summarize`：AI 摘要
- `GET /api/digest`：每日 AI 简报
- `GET /api/push/key` / `POST /api/push/subscribe`
- `GET /api/export`：导出备份

## 常用命令

```bash
npm run dev        # 前端热更新 + 后端（开发）
npm run build      # 构建前端
npm start          # 生产模式启动（先 build）
npm run serve      # 构建并启动
npm run test       # API 冒烟测试
npm run fetch:feed # 命令行刷新资讯并打印来源状态
```

开发模式下 PWA 的 service worker 不注册（避免缓存干扰），推送测试请用 `npm run build && npm start`。

## 排查

**知识流里 X 来源显示失败**

公共 RSSHub 被限流或未配置 X API。配置 `X_BEARER_TOKEN`，或自建 RSSHub 并设置 `RSSHUB_BASE`。其他 RSS 来源不受影响。

**手机收不到提醒**

确认：HTTPS、通知权限已允许、应用已订阅、服务器持续运行、当前时间已过提醒时间，且今天还没有学习。iPhone 需要加入主屏幕。

**无法安装 PWA**

必须 HTTPS（或 localhost）；Safari 用「添加到主屏幕」，Chrome 用安装入口。

**端口被占用**

修改 `.env` 的 `PORT`，重启服务。

**AI 摘要失败**

检查 `AI_BASE_URL`（需包含 `/v1` 等前缀）、`AI_MODEL`、Key 与账户额度。失败时会退回原文摘录。

**数据恢复**

停止服务 → 用备份替换 `data/state.json` → 重启。也可以在应用内导入。

## 安全提醒

- 公网部署时必须设置 `ACCESS_CODE`，不要直接把无认证的实例暴露到公网。
- `.env` 包含访问码、AI Key、X Token，已被 `.gitignore` 忽略，不要提交。
- 使用 HTTPS，避免在公共网络明文传输口令。
- AI 摘要会把资讯标题/摘要发送给你配置的 AI 服务；不要在处理敏感内容时配置不可信第三方。
- 应用是个人学习工具，不构成医疗、法律或投资建议。

## 自定义

- 改课程：编辑 `server/content/stage1.js` … `stage6.js`，每课按现有结构添加；测验选项会在加载时自动均衡打乱。
- 加资讯源：编辑 `data/sources.json` 或 `server/feed.js` 的 `DEFAULT_SOURCES`。
- 改提醒逻辑：`server/push.js` 与 `server/learning.js` 的 `shouldRemindNow`。
- 改刷新频率：`.env` 的 `FEED_REFRESH_MINUTES`。

---

如果这套工具帮你建立了学习节奏，下一步最有价值的动作是：完成第 6 阶段的毕业项目，把「会用 AI」变成「能交付 AI 系统」。
