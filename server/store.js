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

export const DEFAULT_WATCHLIST = [
  {
    id: "sensetime",
    name: "商汤科技",
    category: "计算机视觉",
    keywords: ["商汤", "SenseTime"],
    accounts: [],
    color: "#38bdf8",
    enabled: true,
  },
  {
    id: "megvii",
    name: "旷视科技",
    category: "计算机视觉",
    keywords: ["旷视", "Megvii", "Face++"],
    accounts: [],
    color: "#a78bfa",
    enabled: true,
  },
  {
    id: "cloudwalk",
    name: "云从科技",
    category: "计算机视觉",
    keywords: ["云从", "CloudWalk"],
    accounts: [],
    color: "#34d399",
    enabled: true,
  },
  {
    id: "yitu",
    name: "依图科技",
    category: "计算机视觉",
    keywords: ["依图", "Yitu"],
    accounts: [],
    color: "#fbbf24",
    enabled: true,
  },
  {
    id: "hikvision",
    name: "海康威视",
    category: "视觉产品",
    keywords: ["海康", "Hikvision"],
    accounts: [],
    color: "#fb7185",
    enabled: true,
  },
  {
    id: "dahua",
    name: "大华股份",
    category: "视觉产品",
    keywords: ["大华", "Dahua"],
    accounts: [],
    color: "#f97316",
    enabled: true,
  },
  {
    id: "roboflow",
    name: "Roboflow",
    category: "视觉工具链",
    keywords: ["Roboflow"],
    accounts: ["Roboflow"],
    color: "#22d3ee",
    enabled: true,
  },
  {
    id: "ultralytics",
    name: "Ultralytics",
    category: "视觉工具链",
    keywords: ["Ultralytics", "YOLO", "YOLOv"],
    accounts: ["ultralytics"],
    color: "#60a5fa",
    enabled: true,
  },
  {
    id: "scale-ai",
    name: "Scale AI",
    category: "数据与标注",
    keywords: ["Scale AI", "ScaleAI"],
    accounts: ["scale_AI"],
    color: "#c084fc",
    enabled: true,
  },
];

function defaultState() {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    profile: {
      name: "学习者",
      level: "beginner",
      goal: "建立完整的 AI 知识体系，并能做出自己的 AI 应用",
      dailyMinutes: 30,
      reminderTime: "20:00",
      timezone: "Asia/Shanghai",
      interests: ["大模型", "AI 应用"],
      startStage: 0,
      onboarded: false,
    },
    xp: 0,
    progress: {},
    notes: {},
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
      watchlist: DEFAULT_WATCHLIST.map((entry) => ({ ...entry, keywords: [...entry.keywords] })),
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
  merged.skills = input?.skills && typeof input.skills === "object" && !Array.isArray(input.skills)
    ? input.skills
    : {};
  const watchlist = input?.intel?.watchlist;
  merged.intel = {
    ...base.intel,
    ...(input?.intel || {}),
    watchlist: Array.isArray(watchlist) && watchlist.length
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
  const { today, log } = recordStudy(0, timeZone);
  const safe = Math.max(0, Math.round(amount));
  current.xp += safe;
  log.xp += safe;
  return safe;
}

export function markLessonCompleted(lesson, { quizScore = 0, quizTotal = 0, minutes } = {}) {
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
      at: new Date().toISOString(),
    });
    current.completions = current.completions.slice(-300);

    const reviewTime = Date.now() + 24 * 60 * 60 * 1000;
    (lesson.cards || []).forEach((card, index) => {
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
          createdAt: new Date().toISOString(),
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

export function resetProgress({ keepProfile = true } = {}) {
  const current = getState();
  const profile = keepProfile ? current.profile : defaultState().profile;
  const settings = current.settings;
  const next = defaultState();
  next.profile = profile;
  next.settings = settings;
  next.xp = 0;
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
