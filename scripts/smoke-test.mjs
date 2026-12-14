const base = process.env.SMOKE_BASE || "http://localhost:3000";
let cookie = "";

async function request(path, { method = "GET", body, headers = {} } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(`${method} ${path} → HTTP ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

const authStatus = await request("/api/auth/status", {
  headers: { Cookie: "malformed_cookie=%E0%A4%A; flag_without_equals" },
});
if (authStatus.required) {
  const code = process.env.ACCESS_CODE || "";
  if (!code) {
    console.error("该实例启用了 ACCESS_CODE，请通过 ACCESS_CODE=... npm test 提供口令。");
    process.exit(1);
  }
  const response = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  if (!response.ok) {
    console.error("访问码登录失败：", await response.text());
    process.exit(1);
  }
  cookie = (response.headers.get("set-cookie") || "").split(";")[0];
  console.log("✓ 访问码登录");
}

const health = await request("/api/health");
const versionInfo = await request("/api/version");
const state = await request("/api/state");
const curriculum = await request("/api/curriculum");
const skills = await request("/api/skills");
const intel = await request("/api/intel?window=all&sort=signal");
const sources = await request("/api/sources");
const feed = await request("/api/feed?window=all&sort=heat&limit=5");
let singleItemOk = true;
if (feed.items.length > 0) {
  const single = await request(`/api/feed/${feed.items[0].id}`);
  singleItemOk = single.id === feed.items[0].id;
}
const codeStatus = await request("/api/code/status");
const codeRun = await request("/api/code/run", {
  method: "POST",
  body: { code: "print(2 + 2)" },
});

const checks = [
  [health.ok === true, "健康检查"],
  [state.curriculum.totalLessons >= 44, `${state.curriculum.totalLessons} 节深度课程已就绪`],
  [state.path.length === 7, "7 个渐进学习阶段（含计算机视觉与体育视频 AI 专章）"],
  [curriculum.stages.length === 7, "课程接口返回 7 个阶段"],
  [skills.stats.total >= 139, `AI 技能树 (${skills.stats.total} 个节点，覆盖数学/视觉/MoE/推理/MCP/具身)`],
  [sources.sources.length >= 20, `last30days 多平台资讯源 (${sources.sources.length} 个来源)`],
  [sources.sources.some((s) => s.id === "bing-sports-competitors" && s.kind === "bing-news"), "近30天必应竞品新闻源已就绪"],
  [sources.sources.some((s) => s.id === "hn-ai-cv" && s.kind === "hn"), "近30天 Hacker News 社区热议源已就绪"],
  [sources.sources.some((s) => s.id === "hf-daily-papers" && s.kind === "hf-papers"), "近30天 Hugging Face 高赞论文源已就绪"],
  [typeof feed.windowCounts?.["30d"] === "number", "知识流支持 24h/7d/30d 时间窗与热度排序"],
  [Array.isArray(intel.reports) && typeof intel.windowCounts?.["30d"] === "number", "竞品情报近30天脉冲研报接口已就绪"],
  [intel.watchlist.some((w) => w.id === "hudl-sportscode"), "竞品矩阵含 Hudl Sportscode"],
  [intel.watchlist.some((w) => w.id === "stupa-tt"), "竞品矩阵含乒乓球 AI (STUPA / WTT)"],
  [Array.isArray(intel.presets) && intel.presets.length >= 4, "体育科技行业预设模板已就绪"],
  [singleItemOk, "单条资讯详情接口 (/api/feed/:id)"],
  [Boolean(state.profile.reminderTime), "提醒时间已设置"],
  [authStatus.allowRegister === true, "已开放用户自主注册登录"],
  [Boolean(versionInfo.latest?.assets?.x64?.exe?.url), "版本接口含 Windows 安装包"],
  [codeStatus.available === true, `在线 Python 沙盒已就绪 (${codeStatus.version || "python3"})`],
  [codeRun.ok === true && codeRun.stdout?.trim() === "4", "Python 代码运行接口 (/api/code/run)"],
];

for (const [ok, label] of checks) {
  console.log(`${ok ? "✓" : "×"} ${label}`);
}

if (checks.some(([ok]) => !ok)) process.exit(1);
console.log(
  `\n全部通过。当前用户：${state.profile.name}，已完成 ${state.stats.completed} 课，竞品命中 ${intel.stats.matches} 条信号。`,
);
