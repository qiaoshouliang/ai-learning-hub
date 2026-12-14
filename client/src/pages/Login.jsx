import { useState } from "react";
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, Lock, Sparkles, Ticket, UserRound } from "lucide-react";
import { useApp } from "../store.jsx";

export default function Login() {
  const { auth, login, register } = useApp();
  const canRegister = auth?.allowRegister !== false;
  const hasAccessCode = Boolean(auth?.accessCodeEnabled);
  const showLegacyClaim = auth?.userCount === 0 && Boolean(auth?.hasLegacyData);

  const [mode, setMode] = useState("login"); // "login" | "register" | "code"
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [inheritLegacy, setInheritLegacy] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function switchMode(next) {
    setMode(next);
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (mode === "code") {
      if (!accessCode.trim()) return;
      setLoading(true);
      try {
        await login({ code: accessCode.trim() });
      } catch (requestError) {
        setError(requestError.message || "访问码验证失败");
      } finally {
        setLoading(false);
      }
      return;
    }

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError("请填写用户名和密码");
      return;
    }

    if (mode === "register") {
      if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleanUser)) {
        setError("用户名需为 3–24 位字母、数字或 _.-");
        return;
      }
      if (password.length < 6) {
        setError("密码至少需要 6 位字符");
        return;
      }
      if (password !== confirmPassword) {
        setError("两次输入的密码不一致");
        return;
      }
      if (auth?.inviteRequired && !inviteCode.trim()) {
        setError("请输入注册邀请码");
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === "register") {
        await register({
          username: cleanUser,
          displayName: displayName.trim(),
          password,
          ...(auth?.inviteRequired ? { inviteCode: inviteCode.trim() } : {}),
          ...(showLegacyClaim ? { inheritLegacy } : {}),
        });
      } else {
        await login({ username: cleanUser, password });
      }
    } catch (requestError) {
      setError(requestError.message || (mode === "register" ? "注册失败" : "登录失败"));
    } finally {
      setLoading(false);
    }
  }

  const submitDisabled =
    loading ||
    (mode === "code"
      ? !accessCode.trim()
      : !username.trim() || !password || (mode === "register" && !confirmPassword));

  return (
    <div className="auth-screen">
      <div className="auth-orb" aria-hidden="true" />
      <form className="auth-card" onSubmit={submit}>
        <div className="brand-mark large" aria-hidden="true">
          研
        </div>
        <p className="eyebrow">AI 研习志</p>
        <h1>{mode === "register" ? "创建研习账号" : mode === "code" ? "访问码进入" : "进入研习空间"}</h1>
        <p className="auth-sub">
          {mode === "register"
            ? "每个账号拥有独立的学习进度、笔记、间隔复习与竞品观察；资讯流与中文译文全站共享。"
            : mode === "code"
              ? "输入实例部署者设置的共享访问码即可快速进入学习工作台。"
              : "登录后可在手机、网页与电脑端无缝同步自己的学习进度、笔记和复习计划。"}
        </p>

        {mode !== "code" ? (
          <div className="auth-tabs" role="tablist" aria-label="登录方式">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={`auth-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => switchMode("login")}
            >
              登录
            </button>
            {canRegister ? (
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                className={`auth-tab ${mode === "register" ? "active" : ""}`}
                onClick={() => switchMode("register")}
              >
                注册新账号
              </button>
            ) : null}
          </div>
        ) : null}

        {mode === "code" ? (
          <label className="field">
            <span>共享访问码</span>
            <div className="input-with-icon">
              <KeyRound size={17} />
              <input
                type="password"
                value={accessCode}
                onChange={(event) => setAccessCode(event.target.value)}
                placeholder="请输入 ACCESS_CODE"
                autoFocus
                autoComplete="current-password"
              />
            </div>
          </label>
        ) : (
          <div className="auth-fields">
            <label className="field">
              <span>用户名</span>
              <div className="input-with-icon">
                <UserRound size={17} />
                <input
                  type="text"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder={mode === "register" ? "3–24 位字母、数字或 _.-" : "请输入用户名"}
                  autoFocus
                  autoComplete="username"
                />
              </div>
            </label>

            {mode === "register" ? (
              <label className="field">
                <span>昵称（选填）</span>
                <div className="input-with-icon">
                  <Sparkles size={17} />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    placeholder="用于界面称呼，不填默认使用用户名"
                    maxLength={24}
                  />
                </div>
              </label>
            ) : null}

            <label className="field">
              <span>密码</span>
              <div className="input-with-icon">
                <Lock size={17} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === "register" ? "至少 6 位密码" : "请输入密码"}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  className="input-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "隐藏密码" : "显示密码"}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            {mode === "register" ? (
              <label className="field">
                <span>确认密码</span>
                <div className="input-with-icon">
                  <Lock size={17} />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="请再次输入密码"
                    autoComplete="new-password"
                  />
                </div>
              </label>
            ) : null}

            {mode === "register" && auth?.inviteRequired ? (
              <label className="field">
                <span>注册邀请码</span>
                <div className="input-with-icon">
                  <Ticket size={17} />
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(event) => setInviteCode(event.target.value)}
                    placeholder="请输入管理员提供的邀请码"
                  />
                </div>
              </label>
            ) : null}

            {mode === "register" && showLegacyClaim ? (
              <label className="auth-check">
                <input
                  type="checkbox"
                  checked={inheritLegacy}
                  onChange={(event) => setInheritLegacy(event.target.checked)}
                />
                <span>
                  继承服务器原有学习进度（档案「<strong>{auth.legacyProfileName || "学习者"}</strong>」）
                </span>
              </label>
            ) : null}
          </div>
        )}

        {error ? <p className="form-error">{error}</p> : null}

        <button className="btn btn-primary btn-block" type="submit" disabled={submitDisabled}>
          {loading ? <Loader2 size={18} className="spin" /> : <ArrowRight size={18} />}
          {loading
            ? mode === "register"
              ? "创建中…"
              : "登录中…"
            : mode === "register"
              ? "注册并进入工作台"
              : mode === "code"
                ? "验证并进入"
                : "登录工作台"}
        </button>

        {hasAccessCode ? (
          <div className="auth-alt-wrap">
            {mode !== "code" ? (
              <button type="button" className="auth-alt-btn" onClick={() => switchMode("code")}>
                使用访问码快捷登录
              </button>
            ) : (
              <button type="button" className="auth-alt-btn" onClick={() => switchMode("login")}>
                返回账号密码登录 / 注册
              </button>
            )}
          </div>
        ) : null}

        <p className="auth-foot">
          {mode === "register" && !showLegacyClaim
            ? "新注册账号将拥有独立的学习空间与复习队列。"
            : hasAccessCode
              ? "支持独立账号密码登录，也兼容原有 ACCESS_CODE 入口。"
              : "所有学习档案与账号凭据均加密保存在自有服务器。"}
        </p>
      </form>
    </div>
  );
}
