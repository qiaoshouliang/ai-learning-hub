import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  Lightbulb,
  Loader2,
  Lock,
  NotebookPen,
  RotateCcw,
  Save,
  Sparkles,
  Target,
  Trophy,
  X,
} from "lucide-react";
import { api } from "../api.js";
import { useApp } from "../store.jsx";
import Markdown from "../components/Markdown.jsx";
import ConceptVisual from "../components/ConceptVisual.jsx";

function Quiz({ questions = [], lessonId, onFinish, existingScore = null }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const question = questions[index];
  const total = questions.length;

  if (!total) {
    return (
      <div className="quiz-empty">
        <CheckCircle2 size={20} /> 本课没有测验，阅读后即可完成。
      </div>
    );
  }

  async function reveal() {
    if (selected === null) return;
    const correct = selected === question.answer;
    const nextScore = score + (correct ? 1 : 0);
    setScore(nextScore);
    setRevealed(true);
    if (index === total - 1) {
      setSubmitting(true);
      try {
        await api(`/api/lessons/${lessonId}/quiz`, {
          method: "POST",
          body: { score: nextScore, total },
        });
      } catch {
        // quiz history is best-effort; completion still records the score
      } finally {
        setSubmitting(false);
      }
    }
  }

  function next() {
    if (index === total - 1) {
      setFinished(true);
      onFinish(score, total);
      return;
    }
    setIndex(index + 1);
    setSelected(null);
    setRevealed(false);
  }

  function restart() {
    setIndex(0);
    setSelected(null);
    setRevealed(false);
    setScore(0);
    setFinished(false);
    onFinish(null, total);
  }

  if (finished) {
    const perfect = score === total;
    return (
      <div className={`quiz-result ${perfect ? "perfect" : ""}`}>
        <div className="quiz-result-icon">
          {perfect ? <Trophy size={26} /> : <Target size={26} />}
        </div>
        <div>
          <p className="eyebrow">QUIZ COMPLETE</p>
          <h3>
            {score} / {total} 题正确{perfect ? "，满分！" : ""}
          </h3>
          <p>
            {score === total
              ? "概念掌握得很稳。现在完成课程，24 小时后会安排复习。"
              : score >= Math.ceil(total * 0.6)
                ? "基础已经建立。建议回到错题相关段落再看一眼，然后完成课程。"
                : "别急着赶路。回到课程内容，把关键概念再读一遍，然后重做测验。"}
          </p>
        </div>
        <button className="btn btn-ghost btn-sm" type="button" onClick={restart}>
          <RotateCcw size={15} /> 再测一次
        </button>
      </div>
    );
  }

  return (
    <div className="quiz-box">
      <div className="quiz-head">
        <span>
          第 {index + 1} / {total} 题
        </span>
        {existingScore !== null ? <em>历史最佳 {existingScore}/{total}</em> : null}
        <div className="quiz-dots">
          {questions.map((_, dotIndex) => (
            <i
              key={dotIndex}
              className={dotIndex < index ? "past" : dotIndex === index ? "current" : ""}
            />
          ))}
        </div>
      </div>
      <h4>{question.q}</h4>
      <div className="quiz-options">
        {question.options.map((option, optionIndex) => {
          const isSelected = selected === optionIndex;
          const isCorrect = revealed && optionIndex === question.answer;
          const isWrong = revealed && isSelected && optionIndex !== question.answer;
          return (
            <button
              type="button"
              key={optionIndex}
              className={`quiz-option ${isSelected ? "selected" : ""} ${isCorrect ? "correct" : ""} ${
                isWrong ? "wrong" : ""
              }`}
              onClick={() => {
                if (!revealed) setSelected(optionIndex);
              }}
            >
              <span className="option-letter">{String.fromCharCode(65 + optionIndex)}</span>
              <span>{option}</span>
              {isCorrect ? <Check size={17} /> : null}
              {isWrong ? <X size={17} /> : null}
            </button>
          );
        })}
      </div>
      {revealed ? (
        <div className={`quiz-explain ${selected === question.answer ? "ok" : "bad"}`}>
          <strong>{selected === question.answer ? "回答正确" : "再想一步"}</strong>
          <p>{question.explain}</p>
        </div>
      ) : null}
      <div className="quiz-actions">
        <span className="quiz-hint">{!revealed ? "选择一个答案后确认" : "理解解释后再继续"}</span>
        {!revealed ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={selected === null || submitting}
            onClick={reveal}
          >
            {submitting ? <Loader2 size={16} className="spin" /> : null}
            确认答案
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={next}>
            {index === total - 1 ? "查看结果" : "下一题"} <ArrowRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

export default function LessonPage() {
  const { id } = useParams();
  const { refresh, notify } = useApp();
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quizScore, setQuizScore] = useState(null);
  const [quizDone, setQuizDone] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [completeResult, setCompleteResult] = useState(null);
  const [note, setNote] = useState("");
  const [noteDirty, setNoteDirty] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSavedAt, setNoteSavedAt] = useState(null);
  const [readProgress, setReadProgress] = useState(0);
  const noteRef = useRef("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setPayload(null);
    setCompleteResult(null);
    setQuizDone(false);
    setQuizScore(null);
    api(`/api/lessons/${id}`)
      .then((result) => {
        if (!alive) return;
        setPayload(result);
        setNote(result.notes || "");
        noteRef.current = result.notes || "";
        setNoteDirty(false);
        setNoteSavedAt(result.notesUpdatedAt ? new Date(result.notesUpdatedAt) : null);
        if (result.progress?.status === "completed") {
          setQuizScore(result.progress.quizScore ?? 0);
          setQuizDone(true);
        }
        document.title = `${result.lesson.title} · AI 学习`;
      })
      .catch((requestError) => {
        if (alive) setError(requestError.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    function onScroll() {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      setReadProgress(total > 0 ? Math.min(100, Math.round((doc.scrollTop / total) * 100)) : 0);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [payload]);

  function onQuizFinish(score) {
    if (score === null) {
      setQuizDone(false);
      setQuizScore(null);
      setCompleteResult(null);
      return;
    }
    setQuizScore(score);
    setQuizDone(true);
  }

  async function saveNote(value = note) {
    if (!payload) return;
    setNoteSaving(true);
    try {
      await api(`/api/lessons/${payload.lesson.id}/notes`, {
        method: "PUT",
        body: { text: value },
      });
      noteRef.current = value;
      setNoteDirty(false);
      setNoteSavedAt(new Date());
      notify("笔记已保存");
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setNoteSaving(false);
    }
  }

  async function complete() {
    if (!payload) return;
    setCompleting(true);
    try {
      const result = await api(`/api/lessons/${payload.lesson.id}/complete`, {
        method: "POST",
        body: {
          quizScore: quizScore || 0,
          quizTotal: payload.lesson.quiz.length,
        },
      });
      setCompleteResult(result);
      await refresh({ silent: true });
      try {
        const updated = await api(`/api/lessons/${payload.lesson.id}`);
        setPayload(updated);
        setNote(updated.notes || noteRef.current);
        setNoteDirty(false);
      } catch {
        // keep current payload if refresh fails
      }
      notify(result.firstTime ? `课程完成，+${result.gained} XP` : "已更新本课成绩");
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    } catch (requestError) {
      notify(requestError.message, "error");
    } finally {
      setCompleting(false);
    }
  }

  if (loading) {
    return (
      <div className="lesson-loading">
        <Loader2 className="spin" size={24} />
        正在打开课程…
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="empty-state card">
        <X size={28} />
        <h2>课程加载失败</h2>
        <p>{error || "未知错误"}</p>
        <Link className="btn btn-secondary" to="/path">
          返回学习路径
        </Link>
      </div>
    );
  }

  const { lesson, access, progress, stage, previous, next } = payload;
  const completed = progress?.status === "completed";
  const canComplete = lesson.quiz.length === 0 || quizDone;

  if (!access.unlocked) {
    return (
      <div className="locked-lesson card">
        <span className="lock-orb">
          <Lock size={26} />
        </span>
        <p className="eyebrow">STAGE LOCKED</p>
        <h1>这一课还在下一阶段</h1>
        <p>{access.reason}。当前阶段进度 {access.stagePercent}%。</p>
        <div className="mini-track wide">
          <span style={{ width: `${access.stagePercent}%` }} />
        </div>
        <Link className="btn btn-primary" to="/path">
          回到学习路径 <ArrowRight size={16} />
        </Link>
      </div>
    );
  }

  return (
    <div className="lesson-page">
      <div className="reading-progress" style={{ width: `${readProgress}%` }} />
      <Link to="/path" className="back-link">
        <ChevronLeft size={17} /> 返回学习路径
      </Link>

      <header className="lesson-header">
        <div className="lesson-badges">
          <span className="stage-tag" style={{ "--stage-color": stage.color }}>
            {stage.title}
          </span>
          <span className="soft-meta">{lesson.level}</span>
          <span className="soft-meta">
            <Clock3 size={13} /> {lesson.duration} 分钟
          </span>
          <span className="soft-meta">
            <Brain size={13} /> {lesson.cards.length} 张复习卡
          </span>
          {completed ? (
            <span className="status-pill green">
              <Check size={12} /> 已完成
            </span>
          ) : null}
        </div>
        <h1>{lesson.title}</h1>
        <p>{lesson.subtitle}</p>
      </header>

      <ConceptVisual lessonId={lesson.id} />

      <div className="lesson-grid">
        <article className="lesson-content card">
          <Markdown>{lesson.content}</Markdown>

          <section className="keypoints-box">
            <div className="keypoints-head">
              <Lightbulb size={18} />
              <strong>这一课，记住这几点</strong>
            </div>
            <ul>
              {lesson.keyPoints.map((point) => (
                <li key={point}>
                  <Check size={14} /> {point}
                </li>
              ))}
            </ul>
          </section>

          <section className="practice-box">
            <div className="practice-head">
              <Target size={18} />
              <strong>动手练习</strong>
              <em>10–15 分钟</em>
            </div>
            <p>{lesson.practice}</p>
          </section>

          <section className="quiz-section" id="quiz">
            <div className="section-title">
              <div>
                <p className="eyebrow">CHECK YOURSELF</p>
                <h2>自测：{lesson.quiz.length} 道题</h2>
              </div>
              {completed && progress?.quizTotal ? (
                <span className="soft-meta">
                  历史最佳 {progress.quizScore}/{progress.quizTotal}
                </span>
              ) : null}
            </div>
            <Quiz
              key={lesson.id}
              questions={lesson.quiz}
              lessonId={lesson.id}
              onFinish={onQuizFinish}
              existingScore={progress?.quizScore ?? null}
            />
          </section>

          {lesson.resources?.length ? (
            <section className="resources-box">
              <strong>继续深入</strong>
              <div>
                {lesson.resources.map((resource) => (
                  <a href={resource.url} target="_blank" rel="noreferrer noopener" key={resource.url}>
                    {resource.label} <ExternalLink size={13} />
                  </a>
                ))}
              </div>
            </section>
          ) : null}

          {!completed ? (
            <section className="complete-section">
              <div>
                <h3>准备好完成本课了吗？</h3>
                <p>
                  {canComplete
                    ? "完成后会记录进度、获得 XP，并在 24 小时后把要点加入复习队列。"
                    : "先完成上面的小测验，再标记完成。测验不限制分数，但会记录你的掌握情况。"}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={!canComplete || completing}
                onClick={complete}
              >
                {completing ? <Loader2 size={18} className="spin" /> : <CheckCircle2 size={18} />}
                {completing ? "保存中…" : "完成本课"}
              </button>
            </section>
          ) : (
            <section className="complete-section done">
              <div>
                <h3>
                  <CheckCircle2 size={20} /> 本课已完成
                </h3>
                <p>要点会在明天进入复习队列。现在可以继续下一课，或写下你的理解。</p>
              </div>
              {next ? (
                <Link className="btn btn-primary" to={`/lesson/${next.id}`}>
                  下一课：{next.title} <ArrowRight size={16} />
                </Link>
              ) : (
                <Link className="btn btn-secondary" to="/review">
                  去复习
                </Link>
              )}
            </section>
          )}

          {completeResult ? (
            <div className="xp-banner">
              <Trophy size={22} />
              <div>
                <strong>
                  {completeResult.firstTime ? `+${completeResult.gained} XP` : "进度已更新"}
                </strong>
                <span>
                  {completeResult.state?.stats?.dueReviews || 0} 张复习卡待到期 ·{" "}
                  {completeResult.state?.stats?.streak?.current || 0} 天连击
                </span>
              </div>
            </div>
          ) : null}
        </article>

        <aside className="lesson-rail">
          <section className="card rail-card">
            <p className="eyebrow">OBJECTIVES</p>
            <h3>学完你会知道</h3>
            <ul className="objective-list">
              {lesson.objectives.map((objective, index) => (
                <li key={objective}>
                  <span>{index + 1}</span>
                  {objective}
                </li>
              ))}
            </ul>
          </section>

          <section className="card rail-card notes-card">
            <div className="note-head">
              <div>
                <p className="eyebrow">YOUR NOTES</p>
                <h3>
                  <NotebookPen size={17} /> 我的笔记
                </h3>
              </div>
              {noteSaving ? <Loader2 size={15} className="spin" /> : null}
            </div>
            <textarea
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                setNoteDirty(event.target.value !== noteRef.current);
              }}
              placeholder="用自己的话写一句总结，或记录没弄懂的问题…"
              rows={6}
              maxLength={20000}
            />
            <div className="note-foot">
              <small>
                {noteDirty
                  ? "有未保存的修改"
                  : noteSavedAt
                    ? `已保存 ${noteSavedAt.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}`
                    : "支持 Markdown"}
              </small>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => saveNote()}
                disabled={noteSaving || !noteDirty}
              >
                <Save size={14} /> 保存
              </button>
            </div>
          </section>

          <section className="card rail-card stage-mini-card">
            <div className="rail-stage-head">
              <span className="stage-tag" style={{ "--stage-color": stage.color }}>
                {stage.title}
              </span>
              <strong>{stage.progress.percent}%</strong>
            </div>
            <div className="mini-track">
              <span style={{ width: `${stage.progress.percent}%` }} />
            </div>
            <p>
              本阶段 {stage.progress.completed}/{stage.progress.total} 课完成。完成 70% 解锁下一阶段。
            </p>
            <Link to="/path" className="text-link">
              查看完整路径 <ArrowRight size={14} />
            </Link>
          </section>

          <div className="lesson-nav">
            {previous ? (
              <Link to={`/lesson/${previous.id}`} className="lesson-nav-item">
                <ChevronLeft size={16} />
                <span>
                  <small>上一课</small>
                  <strong>{previous.title}</strong>
                </span>
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link to={`/lesson/${next.id}`} className="lesson-nav-item right">
                <span>
                  <small>下一课</small>
                  <strong>{next.title}</strong>
                </span>
                <ChevronRight size={16} />
              </Link>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
