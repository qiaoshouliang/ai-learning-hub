import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, STATE_FILE } from "./paths.js";
import { dateKey, dayOffsetKey } from "./dates.js";

const DEFAULT_SETTINGS = {
  feedRefreshMinutes: Number(process.env.FEED_REFRESH_MINUTES || 30),
  reminderEnabled: true,
  dailyDigest: true,
  autoSaveNotes: true,
  weeklyGoalDays: 5,
};

const LEGACY_SAMPLE_IDS = new Set([
  "sensetime",
  "megvii",
  "cloudwalk",
  "yitu",
  "hikvision",
  "dahua",
  "roboflow",
  "ultralytics",
  "scale-ai",
]);

export const DEFAULT_WATCHLIST = [
  {
    id: "hudl-sportscode",
    name: "Hudl Sportscode",
    category: "技战术视频分析",
    keywords: ["Sportscode", "Hudl", "Hudl Studio", "Wyscout", "InStat"],
    accounts: ["Hudl", "HudlAnalysis"],
    color: "#f97316",
    enabled: true,
  },
  {
    id: "catapult-sports",
    name: "Catapult (MatchTracker)",
    category: "运动表现与战术",
    keywords: ["Catapult Sports", "MatchTracker", "SBG Sports", "Focus Video", "Catapult Vector", "Catapult Pro Video"],
    accounts: ["CatapultSports"],
    color: "#38bdf8",
    enabled: true,
  },
  {
    id: "dartfish",
    name: "Dartfish",
    category: "动作与技战术拆解",
    keywords: ["Dartfish", "myDartfish"],
    accounts: ["dartfish"],
    color: "#60a5fa",
    enabled: true,
  },
  {
    id: "nacsport-spiideo",
    name: "Nacsport & Spiideo",
    category: "视频打标与全景机位",
    keywords: ["Nacsport", "Spiideo", "Spiideo Perform"],
    accounts: ["Nacsport", "Spiideo"],
    color: "#34d399",
    enabled: true,
  },
  {
    id: "kinovea",
    name: "Kinovea",
    category: "运动生物力学分析",
    keywords: ["Kinovea", "motion analysis", "运动生物力学"],
    accounts: [],
    color: "#2dd4bf",
    enabled: true,
  },
  {
    id: "hawkeye-sony",
    name: "Hawk-Eye / Sony Sports",
    category: "鹰眼追踪与裁判系统",
    keywords: ["Hawk-Eye", "Hawkeye", "KinaTrax", "Beyond Sports", "TTR", "鹰眼系统", "鹰眼挑战"],
    accounts: ["Hawkeye_view"],
    color: "#a78bfa",
    enabled: true,
  },
  {
    id: "stupa-tt",
    name: "STUPA Analytics (乒乓球 AI)",
    category: "乒乓球技战术 AI",
    keywords: ["STUPA", "STUPA Analytics", "table tennis analytics", "WTT", "ITTF", "乒乓球技战术", "乒乓球 AI"],
    accounts: ["StupaAnalytics", "WTTGlobal"],
    color: "#fb7185",
    enabled: true,
  },
  {
    id: "pongbot-tt",
    name: "庞伯特 Pongbot & 智慧乒乓",
    category: "乒乓球机器人与训练",
    keywords: ["Pongbot", "庞伯特", "table tennis robot", "乒乓球机器人", "旋转识别", "落点分析", "Humanoid Table Tennis"],
    accounts: [],
    color: "#f43f5e",
    enabled: true,
  },
  {
    id: "swingvision",
    name: "SwingVision",
    category: "球拍运动端侧 AI",
    keywords: ["SwingVision", "racket sports", "racquet", "shot tracking", "next-shot prediction"],
    accounts: ["SwingVisionApp"],
    color: "#a3e635",
    enabled: true,
  },
  {
    id: "veo-pixellot",
    name: "Veo Cam & Pixellot",
    category: "AI 自动跟拍与制播",
    keywords: ["Veo Cam", "Veo Technologies", "Pixellot", "automated sports production", "AI跟拍"],
    accounts: ["VeoCamera", "PixellotLtd"],
    color: "#22d3ee",
    enabled: true,
  },
  {
    id: "genius-second-spectrum",
    name: "Genius Sports / Second Spectrum",
    category: "光学追踪与赛事数据",
    keywords: ["Second Spectrum", "Genius Sports", "Stats Perform", "OptaAI", "optical tracking"],
    accounts: ["GeniusSports", "StatsPerform"],
    color: "#fbbf24",
    enabled: true,
  },
  {
    id: "sports-cv-stack",
    name: "Roboflow Sports & YOLO",
    category: "运动视觉底层工具链",
    keywords: ["Roboflow", "Supervision", "Ultralytics", "YOLO", "ByteTrack", "SAM 2", "SportsMM"],
    accounts: ["Roboflow", "ultralytics"],
    color: "#c084fc",
    enabled: true,
  },
];

function cloneWatchlist(list = DEFAULT_WATCHLIST) {
  return list.map((entry) => ({
    ...entry,
    keywords: [...(entry.keywords || [])],
    accounts: [...(entry.accounts || [])],
  }));
}

function isUntouchedLegacyWatchlist(intel) {
  if (!intel || intel.updatedAt) return false;
  const list = intel.watchlist;
  if (!Array.isArray(list) || !list.length) return true;
  return list.every((entry) => LEGACY_SAMPLE_IDS.has(entry?.id));
}

function defaultState() {
  return {
    version: 2,
    createdAt: new Date().toISOString(),
    profile: {
      name: "学习者",
      level: "beginner",
      goal: "建立完整的 AI 与计算机视觉知识体系，赋能体育科技产品落地",
      dailyMinutes: 30,
      reminderTime: "20:00",
      timezone: "Asia/Shanghai",
      interests: ["计算机视觉", "大模型", "AI 应用"],
      startStage: 0,
      onboarded: false,
    },
    xp: 0,
    progress: {},
    notes: {},
    tutorChats: {},
    supplements: {},
    reviews: {},
    streak: {
      current: 0,
      longest: 0,
      lastStudyDate: null,
      history: [],
    },
    dailyLog: {},
    feed: {
      items: [],
      sourceStatus: {},
      lastFetched: null,
    },
    savedIds: [],
    summaries: {},
    translations: {},
    digest: null,
    push: {
      subscription: null,
      lastReminderDate: null,
      lastTestAt: null,
    },
    settings: { ...DEFAULT_SETTINGS },
    completions: [],
    skills: {},
    intel: {
      watchlist: cloneWatchlist(),
      reports: [],
      updatedAt: null,
    },
  };
}

let state = null;
let writeTimer = null;

function ensureDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function normalize(input) {
  const base = defaultState();
  const merged = {
    ...base,
    ...input,
    profile: { ...base.profile, ...(input?.profile || {}) },
    streak: { ...base.streak, ...(input?.streak || {}) },
    feed: { ...base.feed, ...(input?.feed || {}) },
    push: { ...base.push, ...(input?.push || {}) },
    settings: { ...base.settings, ...(input?.settings || {}) },
  };
  merged.streak.history = Array.isArray(merged.streak.history)
    ? merged.streak.history.slice(-400)
    : [];
  merged.savedIds = Array.isArray(merged.savedIds) ? merged.savedIds : [];
  merged.completions = Array.isArray(merged.completions) ? merged.completions : [];
  merged.notes = input?.notes && typeof input.notes === "object" && !Array.isArray(input.notes)
    ? input.notes
    : {};
  merged.tutorChats =
    input?.tutorChats && typeof input.tutorChats === "object" && !Array.isArray(input.tutorChats)
      ? input.tutorChats
      : {};
  merged.supplements =
    input?.supplements && typeof input.supplements === "object" && !Array.isArray(input.supplements)
      ? input.supplements
      : {};
  merged.summaries =
    input?.summaries && typeof input.summaries === "object" && !Array.isArray(input.summaries)
      ? input.summaries
      : {};
  merged.translations =
    input?.translations && typeof input.translations === "object" && !Array.isArray(input.translations)
      ? input.translations
      : {};
  merged.skills = input?.skills && typeof input.skills === "object" && !Array.isArray(input.skills)
    ? input.skills
    : {};
  const watchlist = input?.intel?.watchlist;
  const shouldUpgradeWatchlist = isUntouchedLegacyWatchlist(input?.intel);
  merged.intel = {
    ...base.intel,
    ...(input?.intel || {}),
    reports: Array.isArray(input?.intel?.reports) ? input.intel.reports.slice(0, 16) : [],
    watchlist:
      !shouldUpgradeWatchlist && Array.isArray(watchlist) && watchlist.length
        ? watchlist
        : base.intel.watchlist,
  };
  return merged;
}

export function getState() {
  if (state) return state;
  ensureDir();
  if (fs.existsSync(STATE_FILE)) {
    try {
      state = normalize(JSON.parse(fs.readFileSync(STATE_FILE, "utf8")));
    } catch (error) {
      console.error("[store] 读取数据失败，使用新数据：", error.message);
      const backup = `${STATE_FILE}.broken-${Date.now()}`;
      fs.copyFileSync(STATE_FILE, backup);
      state = defaultState();
    }
  } else {
    state = defaultState();
    persistNow();
  }
  return state;
}

export function update(mutator) {
  const current = getState();
  const result = mutator(current);
  schedulePersist();
  return result;
}

export function replaceState(next) {
  state = normalize(next);
  persistNow();
  return state;
}

function schedulePersist() {
  clearTimeout(writeTimer);
  writeTimer = setTimeout(persistNow, 120);
}

export function persistNow() {
  if (!state) return;
  ensureDir();
  const tmp = path.join(DATA_DIR, `.state-${process.pid}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), "utf8");
  fs.renameSync(tmp, STATE_FILE);
}

export function recordStudy(minutes = 0, timeZone = "Asia/Shanghai") {
  const current = getState();
  const today = dateKey(new Date(), timeZone);
  const yesterday = dayOffsetKey(-1, timeZone);
  const streak = current.streak;

  if (streak.lastStudyDate !== today) {
    streak.current = streak.lastStudyDate === yesterday ? streak.current + 1 : 1;
    streak.lastStudyDate = today;
    streak.longest = Math.max(streak.longest, streak.current);
    streak.history.push(today);
    streak.history = [...new Set(streak.history)].slice(-400);
  }

  const log = current.dailyLog[today] || { minutes: 0, lessons: 0, reviews: 0, xp: 0 };
  log.minutes += Math.max(0, Math.round(minutes));
  current.dailyLog[today] = log;
  return { today, log };
}

export function addXp(amount, timeZone = "Asia/Shanghai") {
  const current = getState();
  const { log } = recordStudy(0, timeZone);
  const safe = Math.max(0, Math.round(amount));
  current.xp += safe;
  log.xp += safe;
  return safe;
}

export function markLessonCompleted(lesson, { quizScore = 0, quizTotal = 0, minutes, linkedSkillIds = [] } = {}) {
  const current = getState();
  const tz = current.profile.timezone;
  const existing = current.progress[lesson.id];
  const today = dateKey(new Date(), tz);
  const firstTime = !existing || existing.status !== "completed";
  const usedMinutes = minutes ?? lesson.duration ?? 20;

  current.progress[lesson.id] = {
    status: "completed",
    completedAt: existing?.completedAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    quizScore: Math.max(existing?.quizScore || 0, quizScore),
    quizTotal: quizTotal || lesson.quiz?.length || 0,
    bestScore: Math.max(existing?.bestScore || 0, quizScore),
  };

  const nowIso = new Date().toISOString();
  for (const skillId of linkedSkillIds) {
    if (current.skills[skillId]?.status !== "mastered") {
      current.skills[skillId] = { status: "mastered", updatedAt: nowIso };
    }
  }

  let gained = 0;
  if (firstTime) {
    gained = 20 + quizScore * 10;
    addXp(gained, tz);
    const { log } = recordStudy(usedMinutes, tz);
    log.lessons += 1;
    current.completions.push({
      lessonId: lesson.id,
      date: today,
      quizScore,
      quizTotal,
      at: nowIso,
    });
    current.completions = current.completions.slice(-300);

    const reviewTime = Date.now() + 24 * 60 * 60 * 1000;
    (lesson.cards || []).forEach((_card, index) => {
      const key = `${lesson.id}:${index}`;
      if (!current.reviews[key]) {
        current.reviews[key] = {
          lessonId: lesson.id,
          cardIndex: index,
          ease: 2.5,
          interval: 1,
          due: new Date(reviewTime).toISOString(),
          reps: 0,
          lapses: 0,
          createdAt: nowIso,
        };
      }
    });
    (current.supplements?.[lesson.id] || []).forEach((supp) => {
      if (!supp?.card?.front || !supp?.card?.back) return;
      const key = `supp:${lesson.id}:${supp.id}`;
      if (!current.reviews[key]) {
        current.reviews[key] = {
          lessonId: lesson.id,
          supplementId: supp.id,
          ease: 2.5,
          interval: 1,
          due: new Date(reviewTime).toISOString(),
          reps: 0,
          lapses: 0,
          createdAt: nowIso,
        };
      }
    });
  } else {
    recordStudy(0, tz);
    if (quizScore > (existing?.quizScore || 0)) {
      gained = 5;
      addXp(gained, tz);
    }
  }

  return { gained, firstTime };
}

export function resetProgress({ keepProfile = true, skippedLessonIds = [] } = {}) {
  const current = getState();
  if (!keepProfile) {
    const fresh = defaultState();
    replaceState(fresh);
    return fresh;
  }

  const nextProgress = {};
  const skippedAt = new Date().toISOString();
  for (const lessonId of skippedLessonIds) {
    nextProgress[lessonId] = { status: "skipped", skippedAt };
  }

  const next = {
    ...current,
    xp: 0,
    progress: nextProgress,
    reviews: {},
    streak: {
      current: 0,
      longest: 0,
      lastStudyDate: null,
      history: [],
    },
    dailyLog: {},
    completions: [],
  };
  replaceState(next);
  return next;
}

process.on("exit", () => {
  try {
    persistNow();
  } catch {
    // ignore exit write errors
  }
});
process.on("SIGINT", () => {
  persistNow();
  process.exit(0);
});
process.on("SIGTERM", () => {
  persistNow();
  process.exit(0);
});
