import { dateKey, dayOffsetKey, minutesOfDay } from "./dates.js";
import {
  lessonById,
  lessonOrder,
  lessons,
  stages,
  totalLessons,
  totalMinutes,
} from "./content/index.js";
import { skills } from "./content/skills.js";
import { addXp, getState, markLessonCompleted, recordStudy, update } from "./store.js";

export const LEVELS = {
  beginner: { label: "零基础", startStage: 0, minutes: 20 },
  developer: { label: "会编程", startStage: 1, minutes: 25 },
  ml: { label: "有 ML 基础", startStage: 3, minutes: 30 },
};

const BADGES = [
  { id: "first-step", name: "启程", icon: "spark", test: (s) => completedCount(s) >= 1, desc: "完成第一课" },
  { id: "streak-3", name: "三日不辍", icon: "flame", test: (s) => s.streak.longest >= 3, desc: "连续学习 3 天" },
  { id: "streak-7", name: "一周成习", icon: "calendar", test: (s) => s.streak.longest >= 7, desc: "连续学习 7 天" },
  { id: "streak-21", name: "习惯养成", icon: "trophy", test: (s) => s.streak.longest >= 21, desc: "连续学习 21 天" },
  { id: "quiz-perfect", name: "满分选手", icon: "target", test: (s) => Object.values(s.progress).some((p) => p.status === "completed" && p.quizTotal > 0 && p.quizScore === p.quizTotal), desc: "一次测验全对" },
  { id: "reviewer-20", name: "记忆达人", icon: "brain", test: (s) => Object.values(s.reviews).some((r) => r.reps >= 3), desc: "完成 3 轮间隔复习" },
  { id: "stage-clear", name: "阶段通关", icon: "flag", test: (s) => stageProgress(s, stages[0]).percent >= 100, desc: "完成第一阶段全部课程" },
  { id: "half-way", name: "半程英雄", icon: "route", test: (s) => completedCount(s) >= Math.ceil(totalLessons / 2), desc: "完成一半课程" },
  { id: "graduate", name: "AI 实践者", icon: "rocket", test: (s) => completedCount(s) >= totalLessons - 2, desc: "完成几乎全部课程" },
];

export function effectiveStreak(state) {
  const today = dateKey(new Date(), state.profile.timezone);
  const yesterday = dayOffsetKey(-1, state.profile.timezone);
  const last = state.streak.lastStudyDate;
  if (last === today) return state.streak.current;
  if (last === yesterday) return state.streak.current;
  return 0;
}

export function completedCount(state) {
  return Object.values(state.progress).filter((p) => p.status === "completed").length;
}

export function stageProgress(state, stage) {
  const statuses = stage.lessons.map((lesson) => state.progress[lesson.id]?.status);
  const completed = statuses.filter((status) => status === "completed").length;
  const skipped = statuses.filter((status) => status === "skipped").length;
  const done = completed + skipped;
  return {
    total: stage.lessons.length,
    completed,
    skipped,
    done,
    percent: stage.lessons.length ? Math.round((done / stage.lessons.length) * 100) : 0,
  };
}

export function stageUnlocked(state, stage, index) {
  if (index === 0) return true;
  if (index <= (state.profile.startStage || 0)) return true;
  const previous = stages[index - 1];
  return stageProgress(state, previous).percent >= 70;
}

export function lessonAccess(state, lesson) {
  const stageIndex = stages.findIndex((stage) => stage.id === lesson.stageId);
  const stage = stages[stageIndex];
  const unlocked = stageUnlocked(state, stage, stageIndex);
  return {
    unlocked,
    stagePercent: stageProgress(state, stage).percent,
    stageIndex,
    reason: unlocked ? "" : `完成「${stages[stageIndex - 1].title}」70% 后解锁`,
  };
}

export function buildPath(state) {
  return stages.map((stage, index) => {
    const progress = stageProgress(state, stage);
    const unlocked = stageUnlocked(state, stage, index);
    return {
      id: stage.id,
      title: stage.title,
      tagline: stage.tagline,
      description: stage.description,
      level: stage.level,
      color: stage.color,
      icon: stage.icon,
      minutes: stage.lessons.reduce((sum, lesson) => sum + (lesson.duration || 0), 0),
      progress,
      unlocked,
      complete: progress.percent >= 100,
      lessons: stage.lessons.map((lesson) => {
        const status = state.progress[lesson.id]?.status || "new";
        const reviewStats = reviewStatsForLesson(state, lesson.id);
        return {
          id: lesson.id,
          title: lesson.title,
          subtitle: lesson.subtitle,
          duration: lesson.duration,
          level: lesson.level,
          status,
          locked: !unlocked,
          quizCount: lesson.quiz?.length || 0,
          cardCount: lesson.cards?.length || 0,
          supplementCount: (state.supplements?.[lesson.id] || []).length,
          hasNotes: Boolean(state.notes?.[lesson.id]?.text?.trim()),
          dueCount: reviewStats.due,
          learned: reviewStats.total > 0,
        };
      }),
    };
  });
}

export function reviewStatsForLesson(state, lessonId) {
  const now = Date.now();
  const records = Object.entries(state.reviews)
    .filter(([, review]) => review.lessonId === lessonId)
    .map(([, review]) => review);
  return {
    total: records.length,
    due: records.filter((review) => new Date(review.due).getTime() <= now).length,
  };
}

export function dueReviewCards(state) {
  const now = Date.now();
  return Object.entries(state.reviews)
    .filter(([, review]) => new Date(review.due).getTime() <= now)
    .map(([key, review]) => {
      const lesson = lessonById.get(review.lessonId);
      const supplement = review.supplementId
        ? (state.supplements?.[review.lessonId] || []).find((item) => item.id === review.supplementId)
        : null;
      const card = supplement?.card || lesson?.cards?.[review.cardIndex];
      if (!lesson || !card) return null;
      return {
        key,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        stageTitle: lesson.stageTitle,
        stageColor: lesson.stageColor,
        front: card.front,
        back: card.back,
        isSupplement: Boolean(supplement),
        interval: review.interval,
        reps: review.reps,
        ease: review.ease,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      const orderA = lessonOrder.get(a.lessonId) ?? 0;
      const orderB = lessonOrder.get(b.lessonId) ?? 0;
      return orderA - orderB;
    });
}

export function nextLesson(state) {
  for (const stage of stages) {
    const stageIndex = stages.findIndex((item) => item.id === stage.id);
    if (!stageUnlocked(state, stage, stageIndex)) continue;
    for (const lesson of stage.lessons) {
      const status = state.progress[lesson.id]?.status;
      if (status !== "completed" && status !== "skipped") {
        return {
          ...lesson,
          stageIndex,
          access: lessonAccess(state, lesson),
        };
      }
    }
  }
  return null;
}

export function todayPlan(state) {
  const due = dueReviewCards(state);
  const reviewMinutes = Math.min(20, Math.ceil(due.length * 1.5));
  const available = [];
  for (const stage of stages) {
    const stageIndex = stages.findIndex((item) => item.id === stage.id);
    if (!stageUnlocked(state, stage, stageIndex)) continue;
    for (const lesson of stage.lessons) {
      const status = state.progress[lesson.id]?.status;
      if (status !== "completed" && status !== "skipped") {
        available.push({ ...lesson, stageIndex });
      }
    }
  }

  const budget = Math.max(10, state.profile.dailyMinutes - reviewMinutes);
  const picked = [];
  let used = 0;
  for (const lesson of available) {
    if (picked.length >= 3) break;
    if (picked.length > 0 && used + lesson.duration > budget + 10) break;
    picked.push(lesson);
    used += lesson.duration;
  }

  return {
    lessons: picked.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      subtitle: lesson.subtitle,
      duration: lesson.duration,
      level: lesson.level,
      stageId: lesson.stageId,
      stageTitle: lesson.stageTitle,
      stageColor: lesson.stageColor,
    })),
    dueReviews: due.length,
    estimatedMinutes: used + reviewMinutes,
  };
}

export function levelInfo(xp) {
  const thresholds = [0, 150, 400, 800, 1400, 2200, 3200, 4500, 6000, 8000];
  let index = 0;
  for (let i = 0; i < thresholds.length; i += 1) {
    if (xp >= thresholds[i]) index = i;
  }
  const current = thresholds[index];
  const next = thresholds[index + 1] ?? null;
  return {
    level: index + 1,
    title: ["AI 好奇者", "入门学徒", "数据新手", "模型实践者", "提示词工程师", "RAG 构建者", "Agent 设计者", "AI 工程师", "系统架构师", "AI 领航员"][index] || "AI 领航员",
    current,
    next,
    progress: next ? Math.min(100, Math.round(((xp - current) / (next - current)) * 100)) : 100,
  };
}

export function computeStats(state) {
  const completed = completedCount(state);
  const skipped = Object.values(state.progress).filter((p) => p.status === "skipped").length;
  const completedRecords = Object.values(state.progress).filter((p) => p.status === "completed");
  const quizAttempts = completedRecords.filter((p) => p.quizTotal > 0);
  const accuracy = quizAttempts.length
    ? Math.round(
        (quizAttempts.reduce((sum, p) => sum + (p.quizScore || 0), 0) /
          quizAttempts.reduce((sum, p) => sum + (p.quizTotal || 0), 0)) *
          100,
      )
    : 0;
  const totalMinutesStudied = Object.values(state.dailyLog).reduce((sum, log) => sum + (log.minutes || 0), 0);
  const allDue = dueReviewCards(state).length;
  const today = dateKey(new Date(), state.profile.timezone);
  const todayLog = state.dailyLog[today] || { minutes: 0, lessons: 0, reviews: 0, xp: 0 };
  const heatmap = [];
  for (let i = 83; i >= 0; i -= 1) {
    const key = dayOffsetKey(-i, state.profile.timezone);
    heatmap.push({
      date: key,
      minutes: state.dailyLog[key]?.minutes || 0,
      lessons: state.dailyLog[key]?.lessons || 0,
    });
  }

  const last7 = [];
  for (let i = 6; i >= 0; i -= 1) {
    const key = dayOffsetKey(-i, state.profile.timezone);
    last7.push({
      date: key,
      minutes: state.dailyLog[key]?.minutes || 0,
      lessons: state.dailyLog[key]?.lessons || 0,
    });
  }

  const badges = BADGES.map((badge) => ({
    id: badge.id,
    name: badge.name,
    icon: badge.icon,
    desc: badge.desc,
    earned: badge.test(state),
  }));

  const stageStats = stages.map((stage) => ({
    id: stage.id,
    title: stage.title,
    color: stage.color,
    ...stageProgress(state, stage),
  }));

  return {
    completed,
    skipped,
    covered: completed + skipped,
    totalLessons,
    totalMinutes,
    totalMinutesStudied,
    accuracy,
    dueReviews: allDue,
    stageStats,
    level: levelInfo(state.xp),
    streak: {
      current: effectiveStreak(state),
      longest: state.streak.longest,
      studiedToday: state.streak.lastStudyDate === today,
    },
    today: {
      date: today,
      minutes: todayLog.minutes || 0,
      lessons: todayLog.lessons || 0,
      reviews: todayLog.reviews || 0,
      xp: todayLog.xp || 0,
      goal: state.profile.dailyMinutes,
      progress: Math.min(100, Math.round(((todayLog.minutes || 0) / state.profile.dailyMinutes) * 100)),
    },
    heatmap,
    last7,
    badges,
    earnedBadges: badges.filter((badge) => badge.earned).length,
    xp: state.xp,
  };
}

export function applyOnboarding(input) {
  return update((state) => {
    const level = LEVELS[input.level] ? input.level : "beginner";
    const dailyMinutes = [15, 20, 30, 45, 60].includes(Number(input.dailyMinutes))
      ? Number(input.dailyMinutes)
      : LEVELS[level].minutes;
    state.profile = {
      ...state.profile,
      name: String(input.name || "学习者").slice(0, 24) || "学习者",
      level,
      goal: String(input.goal || state.profile.goal).slice(0, 120),
      dailyMinutes,
      reminderTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(input.reminderTime || "")
        ? input.reminderTime
        : "20:00",
      interests: Array.isArray(input.interests) ? input.interests.slice(0, 6) : state.profile.interests,
      startStage: LEVELS[level].startStage,
      onboarded: true,
    };
    const startStage = LEVELS[level].startStage;
    stages.forEach((stage, index) => {
      if (index < startStage) {
        stage.lessons.forEach((lesson) => {
          if (!state.progress[lesson.id]) {
            state.progress[lesson.id] = {
              status: "skipped",
              skippedAt: new Date().toISOString(),
            };
          }
        });
      }
    });
    return state.profile;
  });
}

export function submitQuiz(lessonId, { score, total }) {
  const lesson = lessonById.get(lessonId);
  if (!lesson) throw new Error("课程不存在");
  return update((state) => {
    const existing = state.progress[lessonId];
    const maxScore = Math.max(existing?.quizScore || 0, Number(score) || 0);
    const quizTotal = lesson.quiz?.length || Number(total) || 0;
    if (!existing) {
      state.progress[lessonId] = {
        status: "started",
        quizScore: maxScore,
        quizTotal,
        bestScore: maxScore,
        updatedAt: new Date().toISOString(),
      };
    } else {
      existing.quizScore = maxScore;
      existing.quizTotal = quizTotal;
      existing.bestScore = maxScore;
      existing.updatedAt = new Date().toISOString();
    }
    return { score: maxScore, total: quizTotal, passed: maxScore >= Math.ceil(quizTotal * 0.6) };
  });
}

export function completeLesson(lessonId, { quizScore = 0, quizTotal } = {}) {
  const lesson = lessonById.get(lessonId);
  if (!lesson) throw new Error("课程不存在");
  const state = getState();
  const access = lessonAccess(state, lesson);
  if (!access.unlocked) throw new Error(access.reason || "该阶段尚未解锁");
  const total = Number(quizTotal) || lesson.quiz?.length || 0;
  const score = Math.max(0, Math.min(total, Number(quizScore) || 0));
  const linkedSkillIds = skills.filter((skill) => skill.lessonId === lesson.id).map((skill) => skill.id);
  const result = update(() =>
    markLessonCompleted(lesson, { quizScore: score, quizTotal: total, linkedSkillIds }),
  );
  return { ...result, unlockedSkills: linkedSkillIds };
}

export function applyReview(reviewKey, grade) {
  const key = String(reviewKey || "");
  const rating = Number(grade);
  if (![0, 1, 2, 3].includes(rating)) throw new Error("评分无效");
  return update((state) => {
    const review = state.reviews[key];
    if (!review) throw new Error("复习卡不存在");
    const now = Date.now();
    let { interval = 1, ease = 2.5, reps = 0, lapses = 0 } = review;

    if (rating === 0) {
      interval = 10 / (24 * 60);
      ease = Math.max(1.3, ease - 0.2);
      lapses += 1;
      reps = 0;
    } else if (rating === 1) {
      interval = Math.max(1, Number((interval * 1.2).toFixed(2)));
      ease = Math.max(1.3, ease - 0.15);
      reps += 1;
    } else if (rating === 2) {
      interval = interval <= 1 ? 3 : Math.min(180, Number((interval * ease).toFixed(2)));
      reps += 1;
    } else {
      ease = Math.min(3.2, ease + 0.15);
      interval = Math.max(4, Math.min(240, Number((interval * ease * 1.3).toFixed(2))));
      reps += 1;
    }

    review.interval = interval;
    review.ease = ease;
    review.reps = reps;
    review.lapses = lapses;
    review.due = new Date(now + interval * 24 * 60 * 60 * 1000).toISOString();
    review.lastGrade = rating;
    review.lastReviewedAt = new Date(now).toISOString();

    const { log } = recordStudy(2, state.profile.timezone);
    log.reviews += 1;
    addXp(5, state.profile.timezone);

    return {
      key,
      due: review.due,
      interval: review.interval,
      reps: review.reps,
      xp: 5,
    };
  });
}

export function reminderText(state) {
  const plan = todayPlan(state);
  const streak = effectiveStreak(state);
  const due = plan.dueReviews;
  const next = plan.lessons[0];
  const pieces = [];
  if (due > 0) pieces.push(`${due} 张复习卡到期`);
  if (next) pieces.push(`下一课《${next.title}》`);
  if (!pieces.length) pieces.push("今天的课程已完成，去知识流看看最新动态");
  return {
    title: streak > 0 ? `保持 ${streak} 天连击，该学 AI 了` : "今天该学 AI 了",
    body: pieces.join(" · "),
    url: "/",
  };
}

export function shouldRemindNow(state) {
  const nowMin = minutesOfDay(new Date(), state.profile.timezone);
  const target = state.profile.reminderTime || "20:00";
  const [hour, minute] = target.split(":").map(Number);
  const targetMin = hour * 60 + minute;
  const today = dateKey(new Date(), state.profile.timezone);
  return {
    due: nowMin >= targetMin && nowMin <= targetMin + 60,
    alreadySent: state.push.lastReminderDate === today,
    studiedToday: state.streak.lastStudyDate === today,
    today,
  };
}

export const curriculumStats = { totalLessons, totalMinutes, stages: stages.length };
export { lessons, stages, totalLessons, totalMinutes };
