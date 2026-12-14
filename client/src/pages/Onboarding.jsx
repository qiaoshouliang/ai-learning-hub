import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Check,
  Code2,
  Loader2,
  Sprout,
  Target,
} from "lucide-react";
import { api } from "../api.js";
import { useApp } from "../store.jsx";

const levels = [
  {
    id: "beginner",
    title: "零基础",
    desc: "从 AI 世界观和提示词开始，不要求编程经验。",
    icon: Sprout,
    start: "第一阶段",
  },
  {
    id: "developer",
    title: "会写代码",
    desc: "跳过 AI 入门，直接从 Python 数据基本功开始。",
    icon: Code2,
    start: "第二阶段",
  },
  {
    id: "ml",
    title: "有机器学习基础",
    desc: "直接进入深度学习、Transformer 与大模型工程。",
    icon: BrainCircuit,
    start: "第四阶段",
  },
];

const interests = ["大模型", "AI 应用", "RAG", "Agent", "多模态", "机器学习", "AI 产品", "安全与合规"];

export default function Onboarding() {
  const { data, refresh, notify } = useApp();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: data?.profile?.name && data.profile.name !== "学习者" ? data.profile.name : "",
    level: "beginner",
    dailyMinutes: 30,
    reminderTime: "20:00",
    goal: "建立完整的 AI 知识体系，并能做出自己的 AI 应用",
    interests: ["大模型", "AI 应用"],
  });

  const selectedLevel = levels.find((level) => level.id === form.level);

  function patch(values) {
    setForm((current) => ({ ...current, ...values }));
  }

  function toggleInterest(name) {
    setForm((current) => ({
      ...current,
      interests: current.interests.includes(name)
        ? current.interests.filter((item) => item !== name)
        : [...current.interests, name].slice(0, 6),
    }));
  }

  async function submit() {
    setSaving(true);
    setError("");
    try {
      await api("/api/onboarding", { method: "POST", body: form });
      await refresh();
      notify("学习计划已生成，开始第一课吧");
    } catch (requestError) {
      setError(requestError.message || "创建失败");
    } finally {
      setSaving(false);
    }
  }

  const canNext = step === 0 ? form.name.trim().length > 0 : true;

  return (
    <div className="onboarding">
      <div className="ambient">
        <span className="ambient-blob blob-a" />
        <span className="ambient-blob blob-b" />
        <span className="ambient-grid" />
      </div>
      <div className="onboarding-wrap">
        <header className="onboarding-brand">
          <span className="brand-mark" aria-hidden="true">
            研
          </span>
          <span>
            <strong>AI 研习志</strong>
            <small>从第一课，到第一个作品</small>
          </span>
        </header>

        <div className="onboarding-progress">
          {[0, 1, 2].map((index) => (
            <span key={index} className={step >= index ? "done" : ""}>
              {index < step ? <Check size={13} /> : index + 1}
            </span>
          ))}
          <em>约 1 分钟完成设置</em>
        </div>

        <div className="onboarding-card card">
          {step === 0 ? (
            <section className="onboard-step">
              <p className="eyebrow">STEP 01 · 认识你</p>
              <h1>先为你画一张学习地图</h1>
              <p className="onboard-lead">选择你现在的起点。之后随时可以在「我的」里调整。</p>
              <label className="field">
                <span>怎么称呼你？</span>
                <input
                  className="text-input"
                  value={form.name}
                  onChange={(event) => patch({ name: event.target.value })}
                  placeholder="例如：小林"
                  maxLength={24}
                  autoFocus
                />
              </label>
              <div className="level-grid">
                {levels.map(({ id, title, desc, icon: Icon, start }) => (
                  <button
                    type="button"
                    key={id}
                    className={`level-option ${form.level === id ? "selected" : ""}`}
                    onClick={() => patch({ level: id })}
                  >
                    <span className="level-icon">
                      <Icon size={22} />
                    </span>
                    <span className="level-copy">
                      <strong>{title}</strong>
                      <small>{desc}</small>
                      <em>从{start}开始</em>
                    </span>
                    {form.level === id ? <Check className="level-check" size={17} /> : null}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {step === 1 ? (
            <section className="onboard-step">
              <p className="eyebrow">STEP 02 · 安排节奏</p>
              <h1>每天留一点时间给未来</h1>
              <p className="onboard-lead">少一点但持续，比一次学很久更有效。建议从 20–30 分钟开始。</p>
              <div className="field">
                <span>每日学习目标</span>
                <div className="chip-row">
                  {[15, 20, 30, 45, 60].map((minutes) => (
                    <button
                      type="button"
                      key={minutes}
                      className={`choice-chip ${form.dailyMinutes === minutes ? "selected" : ""}`}
                      onClick={() => patch({ dailyMinutes: minutes })}
                    >
                      <strong>{minutes}</strong>
                      <small>分钟</small>
                    </button>
                  ))}
                </div>
              </div>
              <label className="field">
                <span>每天几点提醒你？</span>
                <input
                  className="text-input time-input"
                  type="time"
                  value={form.reminderTime}
                  onChange={(event) => patch({ reminderTime: event.target.value })}
                />
                <small className="field-hint">
                  到点后可在手机上收到推送。首次使用需要在「我的」里开启通知权限。
                </small>
              </label>
              <div className="info-strip">
                <Target size={18} />
                <span>
                  按每天 {form.dailyMinutes} 分钟计算，完成全部课程约需{" "}
                  <strong>
                    {Math.max(1, Math.ceil((data?.curriculum?.totalMinutes || 865) / form.dailyMinutes))} 天
                  </strong>
                  ，之后进入持续复习与前沿追踪。
                </span>
              </div>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="onboard-step">
              <p className="eyebrow">STEP 03 · 定个方向</p>
              <h1>你想用 AI 做什么？</h1>
              <p className="onboard-lead">目标会影响每日计划与资讯推荐，但不会限制你探索其他方向。</p>
              <label className="field">
                <span>一句话目标</span>
                <textarea
                  className="text-input"
                  rows={3}
                  value={form.goal}
                  onChange={(event) => patch({ goal: event.target.value })}
                  maxLength={160}
                />
              </label>
              <div className="field">
                <span>感兴趣的方向（最多 6 个）</span>
                <div className="tag-picker">
                  {interests.map((name) => (
                    <button
                      type="button"
                      key={name}
                      className={`tag-choice ${form.interests.includes(name) ? "selected" : ""}`}
                      onClick={() => toggleInterest(name)}
                    >
                      {form.interests.includes(name) ? <Check size={13} /> : null}
                      {name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="onboard-summary">
                <div>
                  <small>起点</small>
                  <strong>{selectedLevel?.title}</strong>
                </div>
                <div>
                  <small>每日</small>
                  <strong>{form.dailyMinutes} 分钟</strong>
                </div>
                <div>
                  <small>提醒</small>
                  <strong>{form.reminderTime}</strong>
                </div>
                <div>
                  <small>课程</small>
                  <strong>29 课 · 6 阶段</strong>
                </div>
              </div>
            </section>
          ) : null}

          {error ? <p className="form-error">{error}</p> : null}

          <footer className="onboard-actions">
            {step > 0 ? (
              <button type="button" className="btn btn-ghost" onClick={() => setStep(step - 1)}>
                <ArrowLeft size={17} /> 上一步
              </button>
            ) : (
              <span />
            )}
            {step < 2 ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!canNext}
                onClick={() => setStep(step + 1)}
              >
                继续 <ArrowRight size={17} />
              </button>
            ) : (
              <button type="button" className="btn btn-primary" disabled={saving} onClick={submit}>
                {saving ? <Loader2 size={17} className="spin" /> : <Check size={17} />}
                {saving ? "生成计划中…" : "生成我的研习计划"}
              </button>
            )}
          </footer>
        </div>

        <p className="onboard-note">
          你的学习数据保存在自己部署的服务器上，不会上传到第三方（除非你主动使用 AI 摘要）。
        </p>
      </div>
    </div>
  );
}
