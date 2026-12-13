import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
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
  MessageSquarePlus,
  NotebookPen,
  RotateCcw,
  Save,
  Target,
  Trophy,
  X,
} from "lucide-react";
import { api } from "../api.js";
import { useApp } from "../store.jsx";
import Markdown from "../components/Markdown.jsx";
import ConceptVisual from "../components/ConceptVisual.jsx";
import LessonTutor, { LessonSupplements } from "../components/LessonTutor.jsx";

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
          {perfect ? <Trophy size={24} /> : <Target size={24} />}
        </div>
        <div>
          <p className="eyebrow">自测结果</p>
          <h3>
            {score} / {total} 题正确{perfect ? " · 全部答对" : ""}
          </h3>
          <p>
            {score === total
              ? "概念掌握得很扎实。现在标记完成课程，24 小时后将自动排入间隔复习。"
              : score >= Math.ceil(total * 0.6)
                ? "核心概念已经建立。建议针对错题在右侧向随堂导师追问一句，彻底弄清边界后再完成本课。"
                : "先别急着赶进度。可以把不确定的段落选中问问随堂导师，理解透彻后再重测一次。"}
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
          <strong>{selected === question.answer ? "回答正确" : "再推敲一步"}</strong>
          <p>{question.explain}</p>
        </div>
      ) : null}
      <div className="quiz-actions">
        <span className="quiz-hint">{!revealed ? "选择一个答案后确认" : "理解解析后再继续"}</span>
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
  const { data: appData, refresh, notify } = useApp();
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
  const [tutorMessages, setTutorMessages] = useState([]);
  const [supplements, setSupplements] = useState([]);
  const [pendingQuote, setPendingQuote] = useState("");
  const [selectionFloating, setSelectionFloating] = useState(null);
  const noteRef = useRef("");
  const articleRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setPayload(null);
    setCompleteResult(null);
    setQuizDone(false);
    setQuizScore(null);
    setPendingQuote("");
    setSelectionFloating(null);
    api(`/api/lessons/${id}`)
      .then((result) => {
        if (!alive) return;
        setPayload(result);
        setNote(result.notes || "");
        noteRef.current = result.notes || "";
        setNoteDirty(false);
        setNoteSavedAt(result.notesUpdatedAt ? new Date(result.notesUpdatedAt) : null);
        setTutorMessages(result.tutor?.messages || []);
        setSupplements(result.tutor?.supplements || []);
        if (result.progress?.status === "completed") {
          setQuizScore(result.progress.quizScore ?? 0);
          setQuizDone(true);
        }
        document.title = `${result.lesson.title} · AI 研习台`;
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

  useEffect(() => {
    function handleSelection() {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !articleRef.current) {
        setSelectionFloating(null);
        return;
      }
      const text = selection.toString().replace(/\s+/g, " ").trim();
      if (text.length < 3 || text.length > 420) {
        setSelectionFloating(null);
        return;
      }
      const anchor = selection.anchorNode;
      if (!anchor || !articleRef.current.contains(anchor)) {
        setSelectionFloating(null);
        return;
      }
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (!rect.width && !rect.height) {
        setSelectionFloating(null);
        return;
      }
      setSelectionFloating({
        text,
        top: Math.max(12, rect.top - 44),
        left: Math.min(window.innerWidth - 150, Math.max(20, rect.left + rect.width / 2)),
      });
    }

    document.addEventListener("mouseup", handleSelection);
    document.addEventListener("keyup", handleSelection);
    return () => {
      document.removeEventListener("mouseup", handleSelection);
      document.removeEventListener("keyup", handleSelection);
    };
  }, []);

  function quoteSelectionToTutor() {
    if (!selectionFloating?.text) return;
    setPendingQuote(selectionFloating.text);
    setSelectionFloating(null);
    window.getSelection()?.removeAllRanges();
    document.getElementById("lesson-tutor")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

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
        <Loader2 className="spin" size={22} />
        正在展开讲义…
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
  const aiEnabled = Boolean(payload.ai?.enabled ?? appData?.ai?.enabled);
  const extraKeyPoints = supplements
    .map((item) => ({ id: item.id, text: item.keyPoint }))
    .filter((item) => item.text);

  if (!access.unlocked) {
    return (
      <div className="locked-lesson card">
        <span className="lock-orb">
          <Lock size={24} />
        </span>
        <p className="eyebrow">尚未解锁</p>
        <h1>这一课位于后续阶段</h1>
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

      {selectionFloating ? (
        <button
          type="button"
          className="selection-ask-pop"
          style={{ top: `${selectionFloating.top}px`, left: `${selectionFloating.left}px` }}
          onMouseDown={(event) => {
            event.preventDefault();
            quoteSelectionToTutor();
          }}
        >
          <MessageSquarePlus size={14} /> 问随堂导师
        </button>
      ) : null}

      <Link to="/path" className="back-link">
        <ChevronLeft size={16} /> 返回课程目录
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
            <Brain size={13} /> {lesson.cards.length + supplements.filter((s) => s.card).length} 张复习卡
          </span>
          {supplements.length > 0 ? (
            <a href="#lesson-supplements" className="status-pill amber">
              +{supplements.length} 补充讲义
            </a>
          ) : null}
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
        <article className="lesson-content card" ref={articleRef}>
          <Markdown>{lesson.content}</Markdown>

          <LessonSupplements
            lessonId={lesson.id}
            supplements={supplements}
            onChange={(nextSupplements, nextMessages) => {
              setSupplements(nextSupplements || []);
              if (nextMessages) setTutorMessages(nextMessages);
              refresh({ silent: true });
            }}
            notify={notify}
          />

          <section className="keypoints-box">
            <div className="keypoints-head">
              <Lightbulb size={17} />
              <strong>核心要点速记</strong>
            </div>
            <ul>
              {lesson.keyPoints.map((point) => (
                <li key={point}>
                  <Check size={14} /> <span>{point}</span>
                </li>
              ))}
              {extraKeyPoints.map((entry) => (
                <li key={entry.id} className="supplement-keypoint">
                  <Check size={14} />
                  <span>
                    {entry.text} <em>问答补充</em>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="practice-box">
            <div className="practice-head">
              <Target size={17} />
              <strong>动手练习</strong>
              <em>10–15 分钟</em>
            </div>
            <p>{lesson.practice}</p>
          </section>

          <section className="quiz-section" id="quiz">
            <div className="section-title">
              <div>
                <p className="eyebrow">随堂检验</p>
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
              <strong>延伸阅读</strong>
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
                    ? "完成后会记录学习进度、点亮关联技能节点，并在 24 小时后将本课要点与补充卡片排入复习队列。"
                    : "先完成上面的小测验，再标记完成。测验不限制分数，重在检验理解盲区。"}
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
                <p>本课记忆卡与问答补充卡片已纳入间隔复习队列。可以继续下一课，或随时补充新笔记。</p>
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
              <Trophy size={20} />
              <div>
                <strong>
                  {completeResult.firstTime ? `+${completeResult.gained} XP` : "进度已更新"}
                </strong>
                <span>
                  {completeResult.state?.stats?.dueReviews || 0} 张复习卡待复习 ·{" "}
                  {completeResult.state?.stats?.streak?.current || 0} 天连续研习
                </span>
              </div>
            </div>
          ) : null}
        </article>

        <aside className="lesson-rail">
          <LessonTutor
            lessonId={lesson.id}
            aiEnabled={aiEnabled}
            messages={tutorMessages}
            supplements={supplements}
            pendingQuote={pendingQuote}
            onClearQuote={() => setPendingQuote("")}
            onMessagesChange={setTutorMessages}
            onSupplementsChange={(nextSupplements, nextMessages) => {
              setSupplements(nextSupplements || []);
              if (nextMessages) setTutorMessages(nextMessages);
              refresh({ silent: true });
            }}
            notify={notify}
          />

          <section className="card rail-card">
            <p className="eyebrow">本课目标</p>
            <h3>学完能够掌握</h3>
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
                <p className="eyebrow">读书札记</p>
                <h3>
                  <NotebookPen size={16} /> 我的笔记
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
              placeholder="用自己的话记一句总结，或记下待实践的想法…"
              rows={5}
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
              本阶段已完成 {stage.progress.completed}/{stage.progress.total} 课（达 70% 解锁下一阶段）。
            </p>
            <Link to="/path" className="text-link">
              查看完整目录 <ArrowRight size={14} />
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
