import { useState } from "react";
import { ArrowRight, KeyRound, Loader2, Sparkles } from "lucide-react";
import { useApp } from "../store.jsx";

export default function Login() {
  const { login } = useApp();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setError("");
    try {
      await login(code.trim());
    } catch (requestError) {
      setError(requestError.message || "登录失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-orb" aria-hidden="true" />
      <form className="auth-card" onSubmit={submit}>
        <div className="brand-mark large">
          <Sparkles size={26} />
        </div>
        <p className="eyebrow">AI LEARNING HUB</p>
        <h1>回到你的学习节奏</h1>
        <p className="auth-sub">这个实例已开启访问码。输入后可在手机与电脑上继续学习。</p>
        <label className="field">
          <span>访问码</span>
          <div className="input-with-icon">
            <KeyRound size={17} />
            <input
              type="password"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="请输入 ACCESS_CODE"
              autoFocus
              autoComplete="current-password"
            />
          </div>
        </label>
        {error ? <p className="form-error">{error}</p> : null}
        <button className="btn btn-primary btn-block" type="submit" disabled={loading || !code.trim()}>
          {loading ? <Loader2 size={18} className="spin" /> : <ArrowRight size={18} />}
          {loading ? "验证中…" : "进入工作台"}
        </button>
        <p className="auth-foot">访问码由部署者在环境变量 ACCESS_CODE 中设置。</p>
      </form>
    </div>
  );
}
