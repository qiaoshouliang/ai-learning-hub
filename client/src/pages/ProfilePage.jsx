import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  BellRing,
  BookOpenCheck,
  Brain,
  CalendarDays,
  Check,
  CheckCircle2,
  Download,
  Flame,
  Flag,
  Info,
  KeyRound,
  Loader2,
  LogOut,
  Rocket,
  Route,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Upload,
  Zap,
} from "lucide-react";
import { api } from "../api.js";
import { useApp } from "../store.jsx";
import PageHeader from "../components/PageHeader.jsx";
import VersionCard from "../components/VersionCard.jsx";

const badgeIcons = {
  spark: Sparkles,
  flame: Flame,
  calendar: CalendarDays,
  trophy: Trophy,
  target: Target,
  brain: Brain,
  flag: Flag,
  route: Route,
  rocket: Rocket,
};

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index);
  return output;
}

export default function ProfilePage() {
  const { data, auth, refresh, notify, logout, changePassword } = useApp();
  const [form, setForm] = useState({
    name: data.profile.name,
    goal: data.profile.goal,
    dailyMinutes: data.profile.dailyMinutes,
    reminderTime: data.profile.reminderTime,
    reminderEnabled: data.settings.reminderEnabled,
  });
  const [saving, setSaving] = useState(false);
  const [showPwdForm, setShowPwdForm] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pushState, setPushState] = useState("checking");
  const [pushBusy, setPushBusy] = useState(false);
  const [canInstall, setCanInstall] = useState(Boolean(window.__deferredInstallPrompt));
  const [importing, setImporting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const fileRef = useRef(null);

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

  useEffect(() => {
    document.title = "我的学习 · AI 学习工作台";
  }, []);

  useEffect(() => {
    setForm({
      name: data.profile.name,
      goal: data.profile.goal,
      dailyMinutes: data.profile.dailyMinutes,
      reminderTime: data.profile.reminderTime,
      reminderEnabled: data.settings.reminderEnabled,
    });
  }, [
    data.profile.name,
    data.profile.goal,
    data.profile.dailyMinutes,
    data.profile.reminderTime,
    data.settings.reminderEnabled,
  ]);

  async function handleChangePassword(event) {
    event.preventDefault();
    if (!pwdForm.currentPassword || !pwdForm.newPassword) return;
    if (pwdForm.newPassword.length < 6) {
      notify("新密码至少需要 6 位字符", "error");
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      notify("两次输入的新密码不一致", "error");
      return;
    }
    setPwdBusy(true);
    try {
      await changePassword({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setShowPwdForm(false);
      notify("密码已修改，其他设备需使用新密码重新登录");
    } catch (requestError) {
      notify(requestError.message || "修改密码失败", "error");
    } finally {
      setPwdBusy(false);
    }
  }

  useEffect(() => {
    let alive = true;
    async function checkPush() {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        if (alive) setPushState("unsupported");
        return;
      }
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (!registration) {
          if (alive) setPushState("needs-build");
          return;
        }
        const subscription = await registration.pushManager.getSubscription();
        if (alive) setPushState(subscription ? "subscribed" : Notification.permission === "denied" ? "denied" : "default");
      } catch {
        if (alive) setPushState("unsupported");
      }
    }
    checkPush();
    function onInstall() {
      setCanInstall(true);
    }
    window.addEventListener("installavailable", onInstall);
    return () => {
      alive = false;
      window.removeEventListener("installavailable", onInstall);
    };
  }, []);

  async function saveSettings(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api("/api/settings", { method: "PUT", body: form });
      await refresh({ silent: true });
      notify("设置已保存");
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function enablePush() {
    setPushBusy(true);
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setPushState("unsupported");
        notify("当前浏览器不支持 Web Push", "error");
        return;
      }
      if (isIOS && !isStandalone) {
        notify("iPhone 请先「添加到主屏幕」，再从主屏幕打开应用", "info");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState(permission === "denied" ? "denied" : "default");
        notify("未获得通知权限", "error");
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        setPushState("needs-build");
        notify("请先用 npm run build && npm start 运行生产版本", "error");
        return;
      }
      const { publicKey } = await api("/api/push/key");
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }
      await api("/api/push/subscribe", { method: "POST", body: { subscription } });
      setPushState("subscribed");
      notify("学习提醒已开启");
    } catch (requestError) {
      notify(requestError.message || "开启通知失败", "error");
    } finally {
      setPushBusy(false);
    }
  }

  async function disablePush() {
    setPushBusy(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) await subscription.unsubscribe();
      await api("/api/push/unsubscribe", { method: "POST", body: {} });
      setPushState("default");
      notify("已关闭推送提醒");
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setPushBusy(false);
    }
  }

  async function testPush() {
    setPushBusy(true);
    try {
      await api("/api/push/test", { method: "POST", body: {} });
      notify("测试通知已发送，请查看通知栏");
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setPushBusy(false);
    }
  }

  async function promptInstall() {
    const prompt = window.__deferredInstallPrompt;
    if (!prompt) {
      notify(isIOS ? "iPhone 请在 Safari 分享菜单中选择「添加到主屏幕」" : "浏览器暂未提供安装入口", "info");
      return;
    }
    prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") notify("已添加到主屏幕");
    window.__deferredInstallPrompt = null;
    setCanInstall(false);
  }

  async function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      await api("/api/import", { method: "POST", body: backup });
      await refresh();
      notify("备份已导入");
    } catch (requestError) {
      notify(requestError.message || "导入失败，请检查文件格式", "error");
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function reset() {
    const confirmed = window.confirm(
      "确定要重置学习进度吗？课程完成记录、XP、连击和复习卡会被清空，笔记与个人资料保留。此操作无法撤销。",
    );
    if (!confirmed) return;
    setResetting(true);
    try {
      await api("/api/reset", { method: "POST", body: { scope: "progress" } });
      await refresh();
      notify("学习进度已重置");
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setResetting(false);
    }
  }

  const stats = data.stats;
  const heatmapMax = Math.max(30, ...stats.heatmap.map((day) => day.minutes));
  const levelPercent = stats.level.progress;

  return (
    <>
      <PageHeader
        eyebrow="学习档案"
        title="我的研习"
        subtitle="看见积累，调整节奏，把学习变成可持续的系统。所有数据都保存在你自己的服务器上。"
        actions={
          <Link className="btn btn-secondary" to="/path">
            <BookOpenCheck size={16} /> 查看路径
          </Link>
        }
      />

      <section className="profile-hero card">
        <div className="profile-identity">
          <span className="avatar xl">{data.profile.name.slice(0, 1)}</span>
          <div>
            <p className="eyebrow">等级 {stats.level.level}</p>
            <h2>{data.profile.name}</h2>
            <p>{data.profile.goal}</p>
            <div className="profile-chips">
              <span className="chip chip-mint">
                <Flame size={14} /> {stats.streak.current} 天连击
              </span>
              <span className="chip">
                <Zap size={14} /> {stats.xp} XP
              </span>
              <span className="chip">
                <Trophy size={14} /> {stats.earnedBadges} 枚徽章
              </span>
            </div>
          </div>
        </div>
        <div className="profile-level">
          <div className="profile-level-copy">
            <span>{stats.level.title}</span>
            <strong>Lv.{stats.level.level}</strong>
          </div>
          <div className="profile-level-track">
            <span style={{ width: `${levelPercent}%` }} />
          </div>
          <small>
            {stats.level.next
              ? `${stats.xp} / ${stats.level.next} XP · 距离下一级还需 ${Math.max(0, stats.level.next - stats.xp)}`
              : "已达到最高等级"}
          </small>
        </div>
      </section>

      <div className="stat-grid">
        <div className="stat-card card">
          <span className="stat-icon mint">
            <CheckCircle2 size={19} />
          </span>
          <div>
            <strong>{stats.completed}</strong>
            <span>完成课程 / {stats.totalLessons}</span>
          </div>
          <small>{Math.round((stats.completed / stats.totalLessons) * 100)}%</small>
        </div>
        <div className="stat-card card">
          <span className="stat-icon amber">
            <Flame size={19} />
          </span>
          <div>
            <strong>{stats.streak.current}</strong>
            <span>当前连击 · 最长 {stats.streak.longest}</span>
          </div>
          <small>天</small>
        </div>
        <div className="stat-card card">
          <span className="stat-icon blue">
            <Brain size={19} />
          </span>
          <div>
            <strong>{stats.dueReviews}</strong>
            <span>张卡片待复习</span>
          </div>
          <Link className="text-link" to="/review">
            去复习
          </Link>
        </div>
        <div className="stat-card card">
          <span className="stat-icon violet">
            <Target size={19} />
          </span>
          <div>
            <strong>{stats.accuracy}%</strong>
            <span>测验平均正确率</span>
          </div>
          <small>{stats.totalMinutesStudied} 分钟</small>
        </div>
      </div>

      <div className="profile-grid">
        <div className="stack">
          <section className="card heatmap-card">
            <div className="card-head">
              <div>
                <p className="eyebrow">连续记录</p>
                <h3>研习热力图</h3>
              </div>
              <span className="soft-meta">最近 12 周</span>
            </div>
            <div className="heatmap-wrap">
              <div className="heatmap">
                {stats.heatmap.map((day) => {
                  const intensity =
                    day.minutes === 0
                      ? 0
                      : day.minutes <= 10
                        ? 1
                        : day.minutes <= 25
                          ? 2
                          : day.minutes <= 45
                            ? 3
                            : 4;
                  return (
                    <span
                      key={day.date}
                      className={`heat-cell level-${intensity}`}
                      title={`${day.date} · ${day.minutes} 分钟 · ${day.lessons} 课`}
                    />
                  );
                })}
              </div>
              <div className="heatmap-legend">
                <span>少</span>
                {[0, 1, 2, 3, 4].map((level) => (
                  <i key={level} className={`heat-cell level-${level}`} />
                ))}
                <span>多</span>
                <em>按每天学习分钟数着色，最多 {heatmapMax} 分钟</em>
              </div>
            </div>
          </section>

          <section className="card badges-card">
            <div className="card-head">
              <div>
                <p className="eyebrow">阶段里程碑</p>
                <h3>研习徽章</h3>
              </div>
              <span className="soft-meta">
                {stats.earnedBadges} / {stats.badges.length}
              </span>
            </div>
            <div className="badge-grid">
              {stats.badges.map((badge) => {
                const Icon = badgeIcons[badge.icon] || Trophy;
                return (
                  <div className={`badge-item ${badge.earned ? "earned" : ""}`} key={badge.id}>
                    <span className="badge-icon">
                      <Icon size={20} />
                    </span>
                    <div>
                      <strong>{badge.name}</strong>
                      <small>{badge.desc}</small>
                    </div>
                    {badge.earned ? <Check size={15} className="badge-check" /> : null}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card settings-card">
            <div className="card-head">
              <div>
                <p className="eyebrow">偏好配置</p>
                <h3>研习设置</h3>
              </div>
            </div>
            <form onSubmit={saveSettings} className="settings-form">
              <div className="form-grid">
                <label className="field">
                  <span>称呼</span>
                  <input
                    className="text-input"
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    maxLength={24}
                  />
                </label>
                <label className="field">
                  <span>每日目标</span>
                  <select
                    className="text-input"
                    value={form.dailyMinutes}
                    onChange={(event) => setForm({ ...form, dailyMinutes: Number(event.target.value) })}
                  >
                    {[15, 20, 30, 45, 60].map((minutes) => (
                      <option value={minutes} key={minutes}>
                        {minutes} 分钟
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="field">
                <span>学习目标</span>
                <textarea
                  className="text-input"
                  rows={2}
                  value={form.goal}
                  onChange={(event) => setForm({ ...form, goal: event.target.value })}
                  maxLength={160}
                />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span>每日提醒时间</span>
                  <input
                    className="text-input"
                    type="time"
                    value={form.reminderTime}
                    onChange={(event) => setForm({ ...form, reminderTime: event.target.value })}
                  />
                </label>
                <label className="switch-field">
                  <span>
                    <strong>启用学习提醒</strong>
                    <small>到点后通过浏览器推送提醒</small>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.reminderEnabled}
                    className={`switch ${form.reminderEnabled ? "on" : ""}`}
                    onClick={() => setForm({ ...form, reminderEnabled: !form.reminderEnabled })}
                  >
                    <i />
                  </button>
                </label>
              </div>
              <div className="settings-actions">
                <span className="soft-meta">更改会立即影响今日计划与提醒</span>
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                  {saving ? "保存中…" : "保存设置"}
                </button>
              </div>
            </form>
          </section>
        </div>

        <aside className="stack">
          <section className="card account-card">
            <div className="account-head">
              <span className="account-icon">
                <ShieldCheck size={19} />
              </span>
              <div>
                <p className="eyebrow">账号与安全</p>
                <h3>@{auth?.user?.username || "default"}</h3>
              </div>
              <div className="account-badges">
                <span className={`source-state ${auth?.user?.role === "admin" ? "ok" : ""}`}>
                  {auth?.user?.role === "admin" ? "管理员" : "成员"}
                </span>
              </div>
            </div>
            <p className="account-copy">
              {auth?.user?.authType === "password"
                ? "当前使用独立账号密码登录，学习进度、笔记、复习卡与竞品观察与其他成员完全隔离。"
                : auth?.user?.authType === "access_code"
                  ? "当前通过共享 ACCESS_CODE 登录。退出登录后可点击「注册新账号」建立个人专属空间（支持选择继承原有进度）。"
                  : "当前实例已关闭登录校验，所有访问共享默认工作区。"}
            </p>
            {showPwdForm && auth?.user?.authType === "password" ? (
              <form className="password-form" onSubmit={handleChangePassword}>
                <input
                  className="text-input"
                  type="password"
                  value={pwdForm.currentPassword}
                  onChange={(event) => setPwdForm((p) => ({ ...p, currentPassword: event.target.value }))}
                  placeholder="当前密码"
                  autoComplete="current-password"
                />
                <input
                  className="text-input"
                  type="password"
                  value={pwdForm.newPassword}
                  onChange={(event) => setPwdForm((p) => ({ ...p, newPassword: event.target.value }))}
                  placeholder="新密码（至少 6 位）"
                  autoComplete="new-password"
                />
                <input
                  className="text-input"
                  type="password"
                  value={pwdForm.confirmPassword}
                  onChange={(event) => setPwdForm((p) => ({ ...p, confirmPassword: event.target.value }))}
                  placeholder="确认新密码"
                  autoComplete="new-password"
                />
                <div className="account-actions">
                  <button
                    className="btn btn-primary btn-sm"
                    type="submit"
                    disabled={pwdBusy || !pwdForm.currentPassword || !pwdForm.newPassword}
                  >
                    {pwdBusy ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
                    确认修改
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    type="button"
                    onClick={() => {
                      setShowPwdForm(false);
                      setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                    }}
                  >
                    取消
                  </button>
                </div>
              </form>
            ) : (
              <div className="account-actions">
                {auth?.user?.authType === "password" ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowPwdForm(true)}
                  >
                    <KeyRound size={14} /> 修改密码
                  </button>
                ) : null}
                {auth?.required ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={async () => {
                      await logout();
                    }}
                  >
                    <LogOut size={14} /> 退出登录
                  </button>
                ) : null}
              </div>
            )}
          </section>

          <section className="card push-card">
            <div className="push-head">
              <span className="push-icon">
                <BellRing size={20} />
              </span>
              <div>
                <p className="eyebrow">每日督促</p>
                <h3>学习提醒</h3>
              </div>
              <span className={`source-state ${pushState === "subscribed" ? "ok" : "off"}`}>
                {pushState === "subscribed"
                  ? "已开启"
                  : pushState === "denied"
                    ? "已拒绝"
                    : pushState === "unsupported"
                      ? "不支持"
                      : "未开启"}
              </span>
            </div>
            <p className="push-copy">
              每天 <strong>{data.profile.reminderTime}</strong>，如果你还没学习，我会发一条推送：
              「{data.reminder.title}」。
            </p>
            {pushState === "needs-build" ? (
              <p className="inline-note">
                通知需要生产模式运行：先执行 npm run build，再 npm start，然后用手机浏览器打开。
              </p>
            ) : null}
            {pushState === "denied" ? (
              <p className="inline-note">
                浏览器已拒绝通知。请在浏览器站点设置中允许通知，再回来开启。
              </p>
            ) : null}
            {isIOS && !isStandalone ? (
              <p className="inline-note">
                iPhone 需要先在 Safari 中点「分享 → 添加到主屏幕」，再从主屏幕打开后开启通知。
              </p>
            ) : null}
            <div className="push-actions">
              {pushState === "subscribed" ? (
                <>
                  <button className="btn btn-secondary btn-sm" onClick={testPush} disabled={pushBusy}>
                    {pushBusy ? <Loader2 size={14} className="spin" /> : <BellRing size={14} />}
                    发送测试
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={disablePush} disabled={pushBusy}>
                    关闭
                  </button>
                </>
              ) : (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={enablePush}
                  disabled={pushBusy || pushState === "unsupported"}
                >
                  {pushBusy ? <Loader2 size={14} className="spin" /> : <BellRing size={14} />}
                  开启通知
                </button>
              )}
            </div>
          </section>

          <section className="card install-card">
            <span className="install-icon">
              <Smartphone size={21} />
            </span>
            <div>
              <p className="eyebrow">应用安装</p>
              <h3>{isStandalone ? "已作为应用运行" : "装到手机主屏幕"}</h3>
              <p>
                {isStandalone
                  ? "你现在使用的是独立应用模式，支持离线打开和通知。"
                  : isIOS
                    ? "Safari 分享菜单 → 添加到主屏幕，即可全屏使用并接收提醒。"
                    : "安装后像原生 App 一样全屏打开，并可离线查看最近的学习数据。"}
              </p>
            </div>
            {!isStandalone ? (
              <button className="btn btn-secondary btn-sm" onClick={promptInstall} disabled={!canInstall && !isIOS}>
                <Download size={15} /> {canInstall ? "立即安装" : isIOS ? "查看步骤" : "暂不可安装"}
              </button>
            ) : (
              <span className="install-done">
                <CheckCircle2 size={16} /> 已安装
              </span>
            )}
          </section>

          <section className="card data-card">
            <div className="card-head compact">
              <div>
                <p className="eyebrow">本地存档</p>
                <h3>数据与备份</h3>
              </div>
              <Info size={17} className="muted" />
            </div>
            <p className="data-copy">
              你的个人学习记录独立保存在服务器账号档案中（知识流与中文翻译全站共享），建议定期导出个人备份。
            </p>
            <div className="data-actions">
              <a className="btn btn-secondary btn-sm" href="/api/export" download>
                <Download size={15} /> 导出备份
              </a>
              <button className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()} disabled={importing}>
                {importing ? <Loader2 size={15} className="spin" /> : <Upload size={15} />}
                导入备份
              </button>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importBackup} />
            </div>
            <button className="danger-link" onClick={reset} disabled={resetting}>
              {resetting ? <Loader2 size={14} className="spin" /> : <Trash2 size={14} />}
              重置学习进度
            </button>
          </section>

          <section className="card about-card">
            <p className="eyebrow">系统信息</p>
            <h3>AI 研习志 v{data.version?.app || "1.5.0"}</h3>
            <ul>
              <li>
                <span>课程体系</span>
                <strong>{data.path.length} 阶段 · {data.curriculum.totalLessons} 课</strong>
              </li>
              <li>
                <span>AI 摘要</span>
                <strong>{data.ai.enabled ? `已配置 · ${data.ai.model}` : "未配置（规则模式）"}</strong>
              </li>
              <li>
                <span>X 数据源</span>
                <strong>
                  {data.feed.sources.some((source) => source.kind === "x" && source.ok)
                    ? "正常"
                    : data.feed.sources.some((source) => source.kind === "x" && source.hint?.includes("X_BEARER"))
                      ? "需配置 X_BEARER_TOKEN"
                      : "RSSHub 受限时需自建"}
                </strong>
              </li>
              <li>
                <span>数据存储</span>
                <strong>多用户独立 JSON · 资讯共享</strong>
              </li>
            </ul>
            <div className="about-links">
              <Link to="/feed">查看来源状态</Link>
            </div>
          </section>

          <VersionCard appVersion={data.version?.app} />
        </aside>
      </div>
    </>
  );
}
