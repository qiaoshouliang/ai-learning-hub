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
const state = await request("/api/state");
const curriculum = await request("/api/curriculum");
const skills = await request("/api/skills");
const intel = await request("/api/intel");
const sources = await request("/api/sources");
const feed = await request("/api/feed?limit=5");
let singleItemOk = true;
if (feed.items.length > 0) {
  const single = await request(`/api/feed/${feed.items[0].id}`);
  singleItemOk = single.id === feed.items[0].id;
}

const checks = [
  [health.ok === true, "健康检查"],
  [state.curriculum.totalLessons === 29, "29 节课程"],
  [state.path.length === 6, "6 个学习阶段"],
  [curriculum.stages.length === 6, "课程接口返回 6 个阶段"],
  [skills.stats.total >= 131, `AI 技能树 (${skills.stats.total} 个节点，含运动视觉分支)`],
  [sources.sources.length >= 15, `资讯源管理接口 (${sources.sources.length} 个来源)`],
  [intel.watchlist.some((w) => w.id === "hudl-sportscode"), "竞品矩阵含 Hudl Sportscode"],
  [intel.watchlist.some((w) => w.id === "stupa-tt"), "竞品矩阵含乒乓球 AI (STUPA / WTT)"],
  [Array.isArray(intel.presets) && intel.presets.length >= 4, "体育科技行业预设模板已就绪"],
  [singleItemOk, "单条资讯详情接口 (/api/feed/:id)"],
  [Boolean(state.profile.reminderTime), "提醒时间已设置"],
];

for (const [ok, label] of checks) {
  console.log(`${ok ? "✓" : "×"} ${label}`);
}

if (checks.some(([ok]) => !ok)) process.exit(1);
console.log(
  `\n全部通过。当前用户：${state.profile.name}，已完成 ${state.stats.completed} 课，竞品命中 ${intel.stats.matches} 条信号。`,
);
