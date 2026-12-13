const base = process.env.SMOKE_BASE || "http://localhost:3000";
let cookie = "";

async function get(path) {
  const response = await fetch(`${base}${path}`, {
    headers: cookie ? { Cookie: cookie } : {},
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(`${path} → HTTP ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

const authStatus = await get("/api/auth/status");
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

const health = await get("/api/health");
const state = await get("/api/state");
const curriculum = await get("/api/curriculum");

const checks = [
  [health.ok === true, "健康检查"],
  [state.curriculum.totalLessons === 29, "29 节课程"],
  [state.path.length === 6, "6 个学习阶段"],
  [curriculum.stages.length === 6, "课程接口返回 6 个阶段"],
  [state.feed.sources.length >= 6, "资讯源已配置"],
  [Boolean(state.profile.reminderTime), "提醒时间已设置"],
];

for (const [ok, label] of checks) {
  console.log(`${ok ? "✓" : "×"} ${label}`);
}

if (checks.some(([ok]) => !ok)) process.exit(1);
console.log(`\n全部通过。当前用户：${state.profile.name}，已完成 ${state.stats.completed} 课。`);
