import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, MEDIA_DIR, SHARED_FILE, STATE_FILE, USERS_DIR } from "./paths.js";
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

const SHARED_KEYS = new Set(["feed", "translations", "summaries", "digest"]);

const userContext = new AsyncLocalStorage();
let bootstrapped = false;
let sharedState = null;
let sharedDirty = false;
let sharedWriteTimer = null;

const userStates = new Map();
const dirtyUsers = new Set();
const userWriteTimers = new Map();
let activeUpdateTrack = null;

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

function defaultSharedState() {
  return {
    version: 1,
    feed: {
      items: [],
      sourceStatus: {},
      lastFetched: null,
    },
    translations: {},
    summaries: {},
    digest: null,
  };
}

function defaultUserState() {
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
    savedIds: [],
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

function normalizeShared(input) {
  const base = defaultSharedState();
  return {
    version: 1,
    feed: {
      ...base.feed,
      ...(input?.feed && typeof input.feed === "object" ? input.feed : {}),
    },
    translations:
      input?.translations && typeof input.translations === "object" && !Array.isArray(input.translations)
        ? input.translations
        : {},
    summaries:
      input?.summaries && typeof input.summaries === "object" && !Array.isArray(input.summaries)
        ? input.summaries
        : {},
    digest: input?.digest || null,
  };
}

function normalizeUser(input) {
  const base = defaultUserState();
  const merged = {
    version: 2,
    createdAt: input?.createdAt || base.createdAt,
    profile: { ...base.profile, ...(input?.profile || {}) },
    xp: Number.isFinite(Number(input?.xp)) ? Number(input.xp) : 0,
    progress:
      input?.progress && typeof input.progress === "object" && !Array.isArray(input.progress)
        ? input.progress
        : {},
    notes:
      input?.notes && typeof input.notes === "object" && !Array.isArray(input.notes)
        ? input.notes
        : {},
    tutorChats:
      input?.tutorChats && typeof input.tutorChats === "object" && !Array.isArray(input.tutorChats)
        ? input.tutorChats
        : {},
    supplements:
      input?.supplements && typeof input.supplements === "object" && !Array.isArray(input.supplements)
        ? input.supplements
        : {},
    reviews:
      input?.reviews && typeof input.reviews === "object" && !Array.isArray(input.reviews)
        ? input.reviews
        : {},
    streak: { ...base.streak, ...(input?.streak || {}) },
    dailyLog:
      input?.dailyLog && typeof input.dailyLog === "object" && !Array.isArray(input.dailyLog)
        ? input.dailyLog
        : {},
    savedIds: Array.isArray(input?.savedIds) ? input.savedIds : [],
    push: { ...base.push, ...(input?.push || {}) },
    settings: { ...base.settings, ...(input?.settings || {}) },
    completions: Array.isArray(input?.completions) ? input.completions : [],
    skills:
      input?.skills && typeof input.skills === "object" && !Array.isArray(input.skills)
        ? input.skills
        : {},
    intel: base.intel,
  };

  merged.streak.history = Array.isArray(merged.streak.history)
    ? merged.streak.history.slice(-400)
    : [];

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

function sanitizeUserId(userId) {
  const raw = String(userId || "default").trim();
  const safe = raw.replace(/[^a-zA-Z0-9_.-]/g, "");
  return safe || "default";
}

function userFile(userId) {
  return path.join(USERS_DIR, `${sanitizeUserId(userId)}.json`);
}

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(USERS_DIR, { recursive: true });
}

function writeAtomic(targetFile, data) {
  ensureDirs();
  const base = path.basename(targetFile);
  const tmp = path.join(path.dirname(targetFile), `.${base}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, targetFile);
}

function readLegacyFile() {
  if (!fs.existsSync(STATE_FILE)) return null;
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch (error) {
    console.error("[store] 读取旧版 state.json 失败：", error.message);
    const backup = `${STATE_FILE}.broken-${Date.now()}`;
    fs.copyFileSync(STATE_FILE, backup);
    return null;
  }
}

function ensureBootstrapped() {
  if (bootstrapped) return;
  bootstrapped = true;
  ensureDirs();

  const needShared = !fs.existsSync(SHARED_FILE);
  const defaultFile = userFile("default");
  const needDefault = !fs.existsSync(defaultFile) && fs.existsSync(STATE_FILE);
  const legacy = needShared || needDefault ? readLegacyFile() : null;

  if (needShared) {
    sharedState = normalizeShared(legacy || {});
    writeAtomic(SHARED_FILE, sharedState);
  } else {
    try {
      sharedState = normalizeShared(JSON.parse(fs.readFileSync(SHARED_FILE, "utf8")));
    } catch (error) {
      console.error("[store] 读取 shared.json 失败，使用空共享状态：", error.message);
      const backup = `${SHARED_FILE}.broken-${Date.now()}`;
      fs.copyFileSync(SHARED_FILE, backup);
      sharedState = normalizeShared(legacy || {});
    }
  }

  if (needDefault && legacy) {
    const defUser = normalizeUser(legacy);
    userStates.set("default", defUser);
    writeAtomic(defaultFile, defUser);
  }
}

function getSharedState() {
  ensureBootstrapped();
  return sharedState;
}

function getUserState(userId = currentUserId()) {
  ensureBootstrapped();
  const uid = sanitizeUserId(userId);
  if (userStates.has(uid)) return userStates.get(uid);

  const file = userFile(uid);
  let loaded;
  if (fs.existsSync(file)) {
    try {
      loaded = normalizeUser(JSON.parse(fs.readFileSync(file, "utf8")));
    } catch (error) {
      console.error(`[store] 读取用户数据 (${uid}) 失败，启用新档案：`, error.message);
      const backup = `${file}.broken-${Date.now()}`;
      fs.copyFileSync(file, backup);
      loaded = defaultUserState();
    }
  } else {
    loaded = defaultUserState();
    writeAtomic(file, loaded);
  }
  userStates.set(uid, loaded);
  return loaded;
}

function persistSharedNow() {
  if (!sharedState) return;
  sharedDirty = false;
  clearTimeout(sharedWriteTimer);
  sharedWriteTimer = null;
  writeAtomic(SHARED_FILE, sharedState);
}

function persistUserNow(userId) {
  const uid = sanitizeUserId(userId);
  const data = userStates.get(uid);
  if (!data) return;
  dirtyUsers.delete(uid);
  const timer = userWriteTimers.get(uid);
  if (timer) {
    clearTimeout(timer);
    userWriteTimers.delete(uid);
  }
  writeAtomic(userFile(uid), data);
}

function scheduleSharedPersist() {
  sharedDirty = true;
  clearTimeout(sharedWriteTimer);
  sharedWriteTimer = setTimeout(() => {
    try {
      persistSharedNow();
    } catch (error) {
      console.error("[store] 写入 shared.json 失败：", error.message);
    }
  }, 120);
}

function scheduleUserPersist(userId) {
  const uid = sanitizeUserId(userId);
  dirtyUsers.add(uid);
  const prev = userWriteTimers.get(uid);
  if (prev) clearTimeout(prev);
  const timer = setTimeout(() => {
    try {
      persistUserNow(uid);
    } catch (error) {
      console.error(`[store] 写入用户档案 (${uid}) 失败：`, error.message);
    }
  }, 120);
  userWriteTimers.set(uid, timer);
}

export function currentUserId() {
  return sanitizeUserId(userContext.getStore() || "default");
}

export function runWithUser(userId, fn) {
  return userContext.run(sanitizeUserId(userId), fn);
}

export function listUserIds() {
  ensureBootstrapped();
  const ids = new Set();
  if (fs.existsSync(USERS_DIR)) {
    for (const name of fs.readdirSync(USERS_DIR)) {
      if (name.startsWith(".") || !name.endsWith(".json")) continue;
      ids.add(name.slice(0, -5));
    }
  }
  if (ids.size === 0) ids.add("default");
  return [...ids];
}

function hasMeaningfulProgress(raw) {
  if (!raw || typeof raw !== "object") return false;
  return Boolean(
    raw.profile?.onboarded ||
      Number(raw.xp || 0) > 0 ||
      Object.keys(raw.progress || {}).length > 0 ||
      Object.keys(raw.notes || {}).length > 0 ||
      Object.keys(raw.supplements || {}).length > 0 ||
      (raw.savedIds || []).length > 0 ||
      (raw.profile?.name && raw.profile.name !== "学习者"),
  );
}

export function hasLegacyUserData() {
  ensureBootstrapped();
  const defaultFile = userFile("default");
  let raw = null;
  if (fs.existsSync(defaultFile)) {
    try {
      raw = JSON.parse(fs.readFileSync(defaultFile, "utf8"));
    } catch {
      raw = null;
    }
  } else if (fs.existsSync(STATE_FILE)) {
    raw = readLegacyFile();
  }
  const has = hasMeaningfulProgress(raw);
  return {
    hasLegacyData: has,
    legacyProfileName: has ? raw?.profile?.name || "学习者" : "",
  };
}

export function initUserWorkspace(userId, displayName = "") {
  const uid = sanitizeUserId(userId);
  const fresh = defaultUserState();
  if (displayName && String(displayName).trim()) {
    fresh.profile.name = String(displayName).trim().slice(0, 24);
  }
  userStates.set(uid, fresh);
  persistUserNow(uid);
  return fresh;
}

export function claimLegacyUserData(targetUserId, displayName = "") {
  const uid = sanitizeUserId(targetUserId);
  const source = getUserState("default");
  const cloned = normalizeUser(structuredClone(source));
  if (displayName && String(displayName).trim()) {
    cloned.profile.name = String(displayName).trim().slice(0, 24);
  }
  const legacyMediaDir = path.join(MEDIA_DIR, "default");
  if (fs.existsSync(legacyMediaDir) && fs.statSync(legacyMediaDir).isDirectory()) {
    const targetMediaDir = path.join(MEDIA_DIR, uid);
    fs.mkdirSync(targetMediaDir, { recursive: true });
    for (const name of fs.readdirSync(legacyMediaDir)) {
      const srcFile = path.join(legacyMediaDir, name);
      const dstFile = path.join(targetMediaDir, name);
      if (fs.existsSync(dstFile)) continue;
      if (fs.statSync(srcFile).isFile()) {
        fs.copyFileSync(srcFile, dstFile);
      }
    }
  }
  userStates.set(uid, cloned);
  persistUserNow(uid);
  return cloned;
}

function makeStateProxy(uid) {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === Symbol.toStringTag) return "Object";
        const shared = getSharedState();
        const user = getUserState(uid);
        if (SHARED_KEYS.has(prop)) {
          if (activeUpdateTrack) activeUpdateTrack.shared = true;
          return shared[prop];
        }
        if (activeUpdateTrack && prop !== "version" && prop !== "createdAt") {
          activeUpdateTrack.user = true;
        }
        return user[prop];
      },
      set(_target, prop, value) {
        const shared = getSharedState();
        const user = getUserState(uid);
        if (SHARED_KEYS.has(prop)) {
          if (activeUpdateTrack) activeUpdateTrack.shared = true;
          shared[prop] = value;
        } else {
          if (activeUpdateTrack) activeUpdateTrack.user = true;
          user[prop] = value;
        }
        return true;
      },
      has(_target, prop) {
        return prop in getSharedState() || prop in getUserState(uid);
      },
      ownKeys() {
        return [...new Set([...Reflect.ownKeys(getUserState(uid)), ...SHARED_KEYS])];
      },
      getOwnPropertyDescriptor(_target, prop) {
        const source = SHARED_KEYS.has(prop) ? getSharedState() : getUserState(uid);
        if (!(prop in source)) return undefined;
        return { enumerable: true, configurable: true, writable: true, value: source[prop] };
      },
    },
  );
}

export function getState() {
  ensureBootstrapped();
  return makeStateProxy(currentUserId());
}

export function update(mutator) {
  const uid = currentUserId();
  const proxy = makeStateProxy(uid);
  const prevTrack = activeUpdateTrack;
  const track = prevTrack || { user: false, shared: false };
  activeUpdateTrack = track;
  let result;
  try {
    result = mutator(proxy);
  } finally {
    activeUpdateTrack = prevTrack;
  }
  if (!prevTrack) {
    if (track.user) scheduleUserPersist(uid);
    if (track.shared) scheduleSharedPersist();
  }
  return result;
}

export function exportUserState(userId = currentUserId()) {
  const user = getUserState(userId);
  return structuredClone(user);
}

export function replaceState(next) {
  const uid = currentUserId();
  const normalized = normalizeUser(next);
  userStates.set(uid, normalized);
  persistUserNow(uid);
  return normalized;
}

export function persistNow() {
  if (!bootstrapped) return;
  if (sharedDirty) {
    persistSharedNow();
  }
  for (const uid of [...dirtyUsers]) {
    persistUserNow(uid);
  }
}

export function recordStudy(minutes = 0, timeZone = "Asia/Shanghai") {
  const current = getUserState(currentUserId());
  if (activeUpdateTrack) activeUpdateTrack.user = true;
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
  const current = getUserState(currentUserId());
  if (activeUpdateTrack) activeUpdateTrack.user = true;
  const { log } = recordStudy(0, timeZone);
  const safe = Math.max(0, Math.round(amount));
  current.xp += safe;
  log.xp += safe;
  return safe;
}

export function markLessonCompleted(lesson, { quizScore = 0, quizTotal = 0, minutes, linkedSkillIds = [] } = {}) {
  const current = getUserState(currentUserId());
  if (activeUpdateTrack) activeUpdateTrack.user = true;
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
  const uid = currentUserId();
  const current = getUserState(uid);
  if (!keepProfile) {
    const fresh = defaultUserState();
    fresh.profile.name = current.profile?.name || "学习者";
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
