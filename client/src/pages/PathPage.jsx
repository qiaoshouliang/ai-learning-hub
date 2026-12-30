import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Lock,
  Network,
  PlayCircle,
  RotateCcw,
} from "lucide-react";
import { useApp } from "../store.jsx";
import PageHeader from "../components/PageHeader.jsx";
import ProgressRing from "../components/ProgressRing.jsx";

function StageCard({ stage, index }) {
  const [open, setOpen] = useState(() => stage.unlocked && !stage.complete);
  const locked = !stage.unlocked;

  return (
    <section
      className={`stage-card card ${locked ? "locked" : ""} ${stage.complete ? "complete" : ""}`}
      style={{ "--stage-color": stage.color }}
    >
      <button type="button" className="stage-head" onClick={() => setOpen((value) => !value)}>
        <span className="stage-number">{String(index + 1).padStart(2, "0")}</span>
        <span className="stage-copy">
          <span className="stage-kicker">
            <em>{stage.level}</em>
            <span>
              <Clock3 size={13} /> {stage.minutes} 分钟
            </span>
            <span>
              <BookOpen size={13} /> {stage.progress.total} 课
            </span>
            {stage.complete ? (
              <span className="stage-done">
                <CheckCircle2 size={13} /> 已完成
              </span>
            ) : null}
            {locked ? (
              <span className="stage-locked">
                <Lock size={13} /> 未解锁
              </span>
            ) : null}
          </span>
          <strong>{stage.title}</strong>
          <small>{stage.tagline}</small>
        </span>
        <span className="stage-side">
          <span className="stage-progress-text">
            {stage.progress.done}/{stage.progress.total}
          </span>
          <ProgressRing value={stage.progress.percent} size={58} stroke={5} label={`${stage.progress.percent}%`} />
          <ChevronDown size={19} className={`stage-chevron ${open ? "open" : ""}`} />
        </span>
      </button>

      {open ? (
        <div className="stage-body">
          <p className="stage-desc">{stage.description}</p>
          {locked ? (
            <div className="stage-lock-note">
              <Lock size={16} />
              完成上一阶段 70% 后自动解锁。按顺序学，基础会更稳。
            </div>
          ) : null}
          <div className="lesson-list">
            {stage.lessons.map((lesson, lessonIndex) => {
              const completed = lesson.status === "completed";
              const skipped = lesson.status === "skipped";
              const row = (
                <>
                  <span className={`lesson-status ${completed ? "done" : skipped ? "skipped" : ""}`}>
                    {completed ? (
                      <Check size={16} />
                    ) : locked ? (
                      <Lock size={15} />
                    ) : lesson.status === "started" ? (
                      <PlayCircle size={17} />
                    ) : (
                      <span>{String(lessonIndex + 1).padStart(2, "0")}</span>
                    )}
                  </span>
                  <span className="lesson-row-main">
                    <span className="lesson-row-title">
                      {lesson.title}
                      {completed ? <em className="status-pill green">已完成</em> : null}
                      {skipped ? <em className="status-pill gray">已跳过</em> : null}
                      {lesson.status === "started" ? <em className="status-pill blue">进行中</em> : null}
                      {lesson.supplementCount > 0 ? (
                        <em className="status-pill mint">+{lesson.supplementCount} 补充讲义</em>
                      ) : null}
                      {lesson.hasNotes ? <em className="status-pill blue">有笔记</em> : null}
                      {lesson.dueCount > 0 ? <em className="status-pill amber">{lesson.dueCount} 张待复习</em> : null}
                    </span>
                    <small>{lesson.subtitle}</small>
                  </span>
                  <span className="lesson-row-meta">
                    <em>{lesson.level}</em>
                    <span>
                      <Clock3 size={13} /> {lesson.duration} 分钟
                    </span>
                    <span>
                      {lesson.quizCount} 题
                    </span>
                    {!locked ? <ArrowRight size={16} /> : null}
                  </span>
                </>
              );

              return locked ? (
                <div className="lesson-row disabled" key={lesson.id}>
                  {row}
                </div>
              ) : (
                <Link className="lesson-row" to={`/lesson/${lesson.id}`} key={lesson.id}>
                  {row}
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}

export default function PathPage() {
  const { data } = useApp();
  const completedStages = data.path.filter((stage) => stage.complete).length;
  const next = data.next;

  return (
    <>
      <PageHeader
        eyebrow="六阶课程体系"
        title="课程目录"
        subtitle="从建立基础认知到独立交付系统。每阶段完成 70% 自动解锁下一阶段，课内随时可向导师提问并将解答沉淀进讲义。"
        actions={
          <>
            <Link className="btn btn-secondary" to="/skills">
              <Network size={16} /> 技能树
            </Link>
            {next ? (
              <Link className="btn btn-primary" to={`/lesson/${next.id}`}>
                <PlayCircle size={16} /> 继续：{next.title}
              </Link>
            ) : (
              <Link className="btn btn-secondary" to="/review">
                <RotateCcw size={16} /> 全部学完，去复习
              </Link>
            )}
          </>
        }
      />

      <section className="path-overview card">
        <div className="path-overview-copy">
          <span className="path-badge">
            <BookOpen size={14} /> 研习总览
          </span>
          <h2>
            {data.stats.covered} / {data.stats.totalLessons} 课已掌握
            {completedStages > 0 ? ` · ${completedStages} 个阶段已通关` : ""}
          </h2>
          <p>
            总课程约 {Math.round(data.curriculum.totalMinutes / 60)} 小时。按每天 {data.profile.dailyMinutes} 分钟，
            预计 {Math.max(1, Math.ceil(data.curriculum.totalMinutes / data.profile.dailyMinutes))} 天完成全部内容。
          </p>
          <div className="path-total-track">
            <span style={{ width: `${Math.round((data.stats.covered / data.stats.totalLessons) * 100)}%` }} />
          </div>
        </div>
        <div className="path-stage-dots">
          {data.stats.stageStats.map((stage) => (
            <div className="path-dot-item" key={stage.id}>
              <span className="path-dot" style={{ "--dot-color": stage.color }}>
                {stage.percent >= 100 ? <Check size={14} /> : `${stage.completed}`}
              </span>
              <small>{stage.title}</small>
            </div>
          ))}
        </div>
      </section>

      <div className="path-timeline">
        {data.path.map((stage, index) => (
          <StageCard stage={stage} index={index} key={stage.id} />
        ))}
      </div>

      <div className="path-footer-note">
        <BookOpen size={15} />
        <span>
          研习建议：阅读时遇到卡壳的地方，直接选中句子向随堂导师发问，读懂后点击「补充到本课内容」沉淀成自己的专属教材与复习卡。
        </span>
      </div>
    </>
  );
}
