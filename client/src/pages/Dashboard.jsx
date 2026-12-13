import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BellRing,
  BookOpen,
  Brain,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Flame,
  Loader2,
  Play,
  RefreshCw,
  Rss,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";
import { api, formatDate, greeting, relativeTime } from "../api.js";
import { useApp } from "../store.jsx";
import Markdown from "../components/Markdown.jsx";
import PageHeader from "../components/PageHeader.jsx";
import ProgressRing from "../components/ProgressRing.jsx";

export default function Dashboard() {
  const { data, refresh, notify } = useApp();
  const [digest, setDigest] = useState(null);
  const [digestLoading, setDigestLoading] = useState(true);
  const [digestError, setDigestError] = useState("");

  useEffect(() => {
    let alive = true;
    setDigestLoading(true);
    api("/api/digest")
      .then((result) => {
        if (alive) setDigest(result);
      })
      .catch((error) => {
        if (alive) setDigestError(error.message);
      })
      .finally(() => {
        if (alive) setDigestLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  async function regenerateDigest() {
    setDigestLoading(true);
    setDigestError("");
    try {
      const result = await api("/api/digest?force=1");
      setDigest(result);
      notify(result.mode === "ai" ? "简报已更新" : "已用最新资讯刷新简报", "info");
    } catch (error) {
      setDigestError(error.message);
    } finally {
      setDigestLoading(false);
    }
  }

  const stats = data.stats;
  const today = stats.today;
  const plan = data.plan;
  const maxMinutes = Math.max(30, ...stats.last7.map((day) => day.minutes));
  const hour = new Date().getHours();

  return (
    <>
      <PageHeader
        eyebrow={formatDate()}
        title={`${greeting()}，${data.profile.name}`}
        subtitle={
          stats.streak.current > 0
            ? `已经连续学习 ${stats.streak.current} 天。今天再走一小步，让复利发生。`
            : "新的学习节奏，从今天的第一小步开始。"
        }
        actions={
          data.next ? (
            <Link className="btn btn-primary" to={`/lesson/${data.next.id}`}>
              <Play size={16} fill="currentColor" /> 继续学习
            </Link>
          ) : (
            <Link className="btn btn-secondary" to="/review">
              <Brain size={16} /> 去复习
            </Link>
          )
        }
      />

      <section className="hero-card card">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-copy">
          <div className="hero-chips">
            <span className="chip chip-mint">
              <Flame size={14} /> {stats.streak.current} 天连击
            </span>
            <span className="chip">
              <Zap size={14} /> Lv.{stats.level.level} · {stats.level.title}
            </span>
            <span className="chip">
              <Target size={14} /> 今日 {today.minutes}/{today.goal} 分钟
            </span>
          </div>
          <h2>
            {plan.lessons.length > 0
              ? hour < 18
                ? "今天的知识点，已经为你排好。"
                : "睡前 20 分钟，也足以保持前进。"
              : "今天的课程已经完成，保持这个感觉。"}
          </h2>
          <p>
            {plan.lessons.length > 0
              ? `今日计划 ${plan.lessons.length} 课 · ${plan.dueReviews} 张复习卡 · 预计 ${plan.estimatedMinutes} 分钟。完成后会解锁下一段路径。`
              : "去做几张间隔复习卡，或者浏览知识流，把新动态加入你的认知地图。"}
          </p>
          <div className="hero-actions">
            {data.next ? (
              <Link className="btn btn-primary" to={`/lesson/${data.next.id}`}>
                开始第一课 <ArrowRight size={16} />
              </Link>
            ) : null}
            {plan.dueReviews > 0 ? (
              <Link className="btn btn-secondary" to="/review">
                复习 {plan.dueReviews} 张卡
              </Link>
            ) : (
              <Link className="btn btn-secondary" to="/feed">
                <Rss size={16} /> 看今日动态
              </Link>
            )}
          </div>
          <div className="hero-stats">
            <div>
              <strong>{stats.completed}</strong>
              <span>已完成课程</span>
            </div>
            <div>
              <strong>{stats.accuracy}%</strong>
              <span>测验平均正确率</span>
            </div>
            <div>
              <strong>{stats.totalMinutesStudied}</strong>
              <span>累计学习分钟</span>
            </div>
          </div>
        </div>
        <div className="hero-ring">
          <ProgressRing
            value={today.progress}
            size={168}
            stroke={12}
            label={`${today.progress}%`}
            sublabel="今日目标"
          />
          <div className="ring-caption">
            {today.minutes >= today.goal ? (
              <>
                <CheckCircle2 size={15} /> 今日目标已达成
              </>
            ) : (
              <>
                <Clock3 size={15} /> 还差 {Math.max(0, today.goal - today.minutes)} 分钟
              </>
            )}
          </div>
        </div>
      </section>

      <div className="dashboard-grid">
        <div className="stack">
          <section className="card plan-card">
            <div className="card-head">
              <div>
                <p className="eyebrow">TODAY'S PATH</p>
                <h3>今日学习计划</h3>
              </div>
              <span className="soft-meta">
                <CalendarDays size={14} /> {plan.estimatedMinutes} 分钟
              </span>
            </div>

            {plan.dueReviews > 0 ? (
              <Link className="plan-row review-row" to="/review">
                <span className="plan-index">
                  <Brain size={19} />
                </span>
                <span className="plan-main">
                  <strong>先复习 {plan.dueReviews} 张卡片</strong>
                  <small>间隔重复 · 约 {Math.ceil(plan.dueReviews * 1.5)} 分钟 · 巩固长期记忆</small>
                </span>
                <span className="plan-tail">
                  <em className="status-pill amber">到期</em>
                  <ArrowRight size={17} />
                </span>
              </Link>
            ) : null}

            {plan.lessons.map((lesson, index) => (
              <Link className="plan-row" to={`/lesson/${lesson.id}`} key={lesson.id}>
                <span className="plan-index">{String(index + 1).padStart(2, "0")}</span>
                <span className="plan-main">
                  <span className="plan-stage" style={{ color: lesson.stageColor }}>
                    {lesson.stageTitle}
                  </span>
                  <strong>{lesson.title}</strong>
                  <small>{lesson.subtitle}</small>
                </span>
                <span className="plan-tail">
                  <em className="soft-meta">
                    <Clock3 size={13} /> {lesson.duration} 分钟
                  </em>
                  <ArrowRight size={17} />
                </span>
              </Link>
            ))}

            {plan.lessons.length === 0 && plan.dueReviews === 0 ? (
              <div className="plan-empty">
                <CheckCircle2 size={28} />
                <div>
                  <strong>今天的计划全部完成</strong>
                  <p>去知识流看看新动态，或者提前学下一课。</p>
                </div>
                <Link className="btn btn-secondary btn-sm" to="/path">
                  打开路径
                </Link>
              </div>
            ) : null}
          </section>

          <section className="card digest-card">
            <div className="card-head">
              <div>
                <p className="eyebrow">AI BRIEFING</p>
                <h3>
                  <Sparkles size={18} /> 今日 AI 简报
                </h3>
              </div>
              <div className="card-head-actions">
                {digest ? (
                  <span className={`mode-pill ${digest.mode === "ai" ? "ai" : ""}`}>
                    {digest.mode === "ai" ? "AI 分析" : "规则摘要"}
                  </span>
                ) : null}
                <button
                  className="icon-btn"
                  type="button"
                  onClick={regenerateDigest}
                  disabled={digestLoading}
                  title="用最新资讯重新生成"
                >
                  <RefreshCw size={16} className={digestLoading ? "spin" : ""} />
                </button>
              </div>
            </div>
            {digestLoading && !digest ? (
              <div className="digest-skeleton">
                <span />
                <span />
                <span />
                <span />
              </div>
            ) : null}
            {digestError ? <p className="form-error">{digestError}</p> : null}
            {digest ? (
              <Markdown className="digest-content">
                {digest.text.replace(/^#{2,4}\s*今日\s*AI\s*简报\s*\n+/i, "")}
              </Markdown>
            ) : null}
            <div className="digest-foot">
              <span>
                {data.ai.enabled
                  ? `由 ${data.ai.model} 生成 · 请核对关键事实`
                  : "配置 AI_API_KEY 后可生成中文分析简报"}
              </span>
              <Link to="/feed">
                浏览全部资讯 <ArrowRight size={14} />
              </Link>
            </div>
          </section>
        </div>

        <aside className="stack">
          <section className="card rhythm-card">
            <div className="card-head compact">
              <div>
                <p className="eyebrow">MOMENTUM</p>
                <h3>本周节奏</h3>
              </div>
              <span className="soft-meta">
                <Flame size={14} /> 最长 {stats.streak.longest} 天
              </span>
            </div>
            <div className="bar-chart" aria-label="最近 7 天学习分钟数">
              {stats.last7.map((day, index) => {
                const height = day.minutes ? Math.max(8, Math.round((day.minutes / maxMinutes) * 100)) : 4;
                const label = new Intl.DateTimeFormat("zh-CN", { weekday: "short" }).format(
                  new Date(`${day.date}T00:00:00`),
                );
                return (
                  <div className="bar-col" key={day.date}>
                    <div className="bar-value">{day.minutes || ""}</div>
                    <div className={`bar ${index === 6 ? "today" : ""}`} style={{ height: `${height}%` }} />
                    <span>{index === 6 ? "今天" : label}</span>
                  </div>
                );
              })}
            </div>
            <div className="level-line">
              <div>
                <span>等级进度</span>
                <strong>Lv.{stats.level.level}</strong>
              </div>
              <div className="mini-track">
                <span style={{ width: `${stats.level.progress}%` }} />
              </div>
              <small>
                {stats.level.next ? `距离下一级还需 ${Math.max(0, stats.level.next - stats.xp)} XP` : "已达到最高等级"}
              </small>
            </div>
          </section>

          <section className="card feed-mini">
            <div className="card-head compact">
              <div>
                <p className="eyebrow">SIGNAL</p>
                <h3>知识流</h3>
              </div>
              <Link className="text-link" to="/feed">
                全部 <ArrowRight size={14} />
              </Link>
            </div>
            <div className="feed-mini-list">
              {data.feed.latest.slice(0, 4).map((item) => (
                <a
                  href={item.link}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="feed-mini-item"
                  key={item.id}
                >
                  <span className="source-dot" style={{ background: item.sourceColor || "#5eead4" }} />
                  <span>
                    <strong>{item.title}</strong>
                    <small>
                      {item.sourceName} · {relativeTime(item.publishedAt)}
                    </small>
                  </span>
                </a>
              ))}
              {data.feed.latest.length === 0 ? (
                <p className="muted-copy">资讯正在同步，稍后刷新看看。</p>
              ) : null}
            </div>
          </section>

          <section className="card reminder-card">
            <span className="reminder-icon">
              <BellRing size={20} />
            </span>
            <div>
              <p className="eyebrow">DAILY NUDGE</p>
              <h3>每天 {data.profile.reminderTime} 提醒你</h3>
              <p>{data.reminder.body}</p>
            </div>
            <Link className="text-link" to="/profile">
              调整提醒 <ArrowRight size={14} />
            </Link>
          </section>

          <section className="card next-stage-mini">
            <div className="card-head compact">
              <div>
                <p className="eyebrow">PROGRESS</p>
                <h3>路径进度</h3>
              </div>
              <BookOpen size={18} className="muted" />
            </div>
            <div className="stage-mini-list">
              {stats.stageStats.map((stage) => (
                <Link to="/path" className="stage-mini" key={stage.id}>
                  <span className="stage-mini-title">
                    <em style={{ background: stage.color }} />
                    {stage.title}
                  </span>
                  <span className="stage-mini-bar">
                    <i style={{ width: `${stage.percent}%`, background: stage.color }} />
                  </span>
                  <small>{stage.percent}%</small>
                </Link>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
