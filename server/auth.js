import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AUTH_SECRET_FILE, DATA_DIR, USERS_FILE } from "./paths.js";
import {
  claimLegacyUserData,
  hasLegacyUserData,
  initUserWorkspace,
  runWithUser,
} from "./store.js";

const COOKIE_NAME = "ai_learning_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/;

const loginAttempts = new Map();
const registerAttempts = new Map();

let cachedSecret = null;

function accessCode() {
  return process.env.ACCESS_CODE || "";
}

function inviteCode() {
  return process.env.REGISTER_INVITE_CODE || "";
}

function allowRegister() {
  return process.env.ALLOW_REGISTER !== "false";
}

export function authRequired() {
  return process.env.AUTH_DISABLED !== "1";
}

function getSessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (cachedSecret) return cachedSecret;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(AUTH_SECRET_FILE)) {
    const raw = fs.readFileSync(AUTH_SECRET_FILE, "utf8").trim();
    if (raw.length >= 32) {
      cachedSecret = raw;
      return cachedSecret;
    }
  }
  const generated = crypto.randomBytes(32).toString("hex");
  const tmp = `${AUTH_SECRET_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${generated}\n`, { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmp, AUTH_SECRET_FILE);
  try {
    fs.chmodSync(AUTH_SECRET_FILE, 0o600);
  } catch {
    // chmod may be a no-op on Windows
  }
  cachedSecret = generated;
  return cachedSecret;
}

function loadUsersDoc() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(USERS_FILE)) {
    return { version: 1, users: [] };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));
    return {
      version: 1,
      users: Array.isArray(parsed?.users) ? parsed.users : [],
    };
  } catch (error) {
    console.error("[auth] 读取 users.json 失败：", error.message);
    const backup = `${USERS_FILE}.broken-${Date.now()}`;
    fs.copyFileSync(USERS_FILE, backup);
    return { version: 1, users: [] };
  }
}

function saveUsersDoc(doc) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const base = path.basename(USERS_FILE);
  const tmp = path.join(path.dirname(USERS_FILE), `.${base}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(doc, null, 2), "utf8");
  fs.renameSync(tmp, USERS_FILE);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hashHex = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  return `scrypt$${salt}$${hashHex}`;
}

function verifyPassword(password, storedHash) {
  if (typeof storedHash !== "string") return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, "hex");
    const derived = crypto.scryptSync(password, salt, expected.length, { N: 16384, r: 8, p: 1 });
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function constantEqualString(left, right) {
  const a = Buffer.from(String(left || ""), "utf8");
  const b = Buffer.from(String(right || ""), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function accessCodeVersionTag() {
  const code = accessCode();
  if (!code) return "";
  return `ac:${crypto.createHash("sha256").update(code).digest("hex").slice(0, 12)}`;
}

function signToken(uid, ver) {
  const payload = {
    uid,
    ver,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(encoded).digest("hex");
  return `${encoded}.${sig}`;
}

function verifySignedToken(token) {
  if (!token || typeof token !== "string") return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!sig) return null;

  const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(encoded).digest("hex");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload || !payload.uid || !payload.exp || Number(payload.exp) <= Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function safeUserView(user, authType = "password") {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName || user.username,
    role: user.role || "user",
    authType,
    createdAt: user.createdAt || null,
    lastLoginAt: user.lastLoginAt || null,
  };
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseCookies(header = "") {
  const cookies = {};
  for (const rawPart of String(header || "").split(";")) {
    const part = rawPart.trim();
    if (!part) continue;
    const index = part.indexOf("=");
    if (index <= 0) continue;
    cookies[part.slice(0, index).trim()] = safeDecode(part.slice(index + 1));
  }
  return cookies;
}

function setSessionCookie(req, res, uid, ver) {
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${signToken(uid, ver)}; HttpOnly; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax${secure ? "; Secure" : ""}`,
  );
}

function checkRateLimit(storeMap, key, maxCount, windowMs) {
  const now = Date.now();
  const record = storeMap.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + windowMs;
  }
  return { limited: record.count >= maxCount, record };
}

function bumpRateLimit(storeMap, key, windowMs) {
  const { record } = checkRateLimit(storeMap, key, Number.MAX_SAFE_INTEGER, windowMs);
  record.count += 1;
  storeMap.set(key, record);
}

export function resolveSessionUser(req) {
  if (!authRequired()) {
    return {
      id: "default",
      username: "default",
      displayName: "学习者",
      role: "admin",
      authType: "disabled",
    };
  }
  const token = parseCookies(req.headers.cookie || "")[COOKIE_NAME];
  const payload = verifySignedToken(token);
  if (!payload) return null;

  if (payload.uid === "default") {
    const tag = accessCodeVersionTag();
    if (!tag || !constantEqualString(payload.ver, tag)) return null;
    return {
      id: "default",
      username: "default",
      displayName: "访问码工作区",
      role: "admin",
      authType: "access_code",
    };
  }

  const doc = loadUsersDoc();
  const user = doc.users.find((entry) => entry.id === payload.uid);
  if (!user || Number(user.tokenVersion || 1) !== Number(payload.ver)) return null;
  return safeUserView(user, "password");
}

export function isAuthenticated(req) {
  return Boolean(resolveSessionUser(req));
}

export function authStatusPayload(req) {
  const user = resolveSessionUser(req);
  const doc = loadUsersDoc();
  const legacy = hasLegacyUserData();
  const required = authRequired();
  return {
    required,
    authenticated: required ? Boolean(user) : true,
    user,
    allowRegister: allowRegister(),
    inviteRequired: Boolean(inviteCode()),
    accessCodeEnabled: Boolean(accessCode()),
    hasLegacyData: legacy.hasLegacyData,
    legacyProfileName: legacy.legacyProfileName,
    userCount: doc.users.length,
  };
}

export function register(req, res) {
  if (!allowRegister()) {
    return res.status(403).json({ error: "当前实例已关闭公开注册" });
  }
  const ip = req.ip || "unknown";
  if (checkRateLimit(registerAttempts, ip, 10, 60 * 60 * 1000).limited) {
    return res.status(429).json({ error: "注册过于频繁，请 1 小时后再试" });
  }

  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  const displayName = String(req.body?.displayName || "").trim().slice(0, 24);
  const providedInvite = String(req.body?.inviteCode || "");
  const inheritLegacy = req.body?.inheritLegacy !== false;

  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({ error: "用户名需为 3–24 位字母、数字或 _.-" });
  }
  if (username.toLowerCase() === "default") {
    return res.status(400).json({ error: "该用户名已被系统保留" });
  }
  if (password.length < 6 || password.length > 128) {
    return res.status(400).json({ error: "密码长度需在 6–128 个字符之间" });
  }

  const requiredInvite = inviteCode();
  if (requiredInvite && !constantEqualString(providedInvite, requiredInvite)) {
    bumpRateLimit(registerAttempts, ip, 60 * 60 * 1000);
    return res.status(403).json({ error: "注册邀请码不正确" });
  }

  const doc = loadUsersDoc();
  const usernameLower = username.toLowerCase();
  if (doc.users.some((u) => u.usernameLower === usernameLower)) {
    return res.status(409).json({ error: "该用户名已被注册" });
  }

  bumpRateLimit(registerAttempts, ip, 60 * 60 * 1000);

  const isFirstUser = doc.users.length === 0;
  const legacy = hasLegacyUserData();
  const nowIso = new Date().toISOString();
  const user = {
    id: `u_${crypto.randomBytes(6).toString("hex")}`,
    username,
    usernameLower,
    displayName: displayName || (isFirstUser && inheritLegacy && legacy.hasLegacyData ? legacy.legacyProfileName : username),
    role: isFirstUser ? "admin" : "user",
    passwordHash: hashPassword(password),
    tokenVersion: 1,
    createdAt: nowIso,
    lastLoginAt: nowIso,
  };

  if (isFirstUser && inheritLegacy && legacy.hasLegacyData) {
    claimLegacyUserData(user.id, displayName);
  } else {
    initUserWorkspace(user.id, displayName || username);
  }

  doc.users.push(user);
  saveUsersDoc(doc);

  setSessionCookie(req, res, user.id, user.tokenVersion);
  return res.json({ ok: true, user: safeUserView(user, "password") });
}

export function login(req, res) {
  if (!authRequired()) {
    return res.json({
      ok: true,
      required: false,
      user: resolveSessionUser(req),
    });
  }

  const ip = req.ip || "unknown";
  if (checkRateLimit(loginAttempts, ip, 10, 15 * 60 * 1000).limited) {
    return res.status(429).json({ error: "登录失败次数过多，请 15 分钟后再试" });
  }

  const rawCode = req.body?.code;
  const rawUsername = req.body?.username;

  if (rawCode !== undefined && !String(rawUsername || "").trim()) {
    const secret = accessCode();
    if (!secret) {
      return res.status(400).json({ error: "未启用访问码登录，请使用账号密码登录" });
    }
    if (!constantEqualString(String(rawCode || ""), secret)) {
      bumpRateLimit(loginAttempts, ip, 15 * 60 * 1000);
      return res.status(401).json({ error: "访问码不正确" });
    }
    loginAttempts.delete(ip);
    setSessionCookie(req, res, "default", accessCodeVersionTag());
    return res.json({
      ok: true,
      user: {
        id: "default",
        username: "default",
        displayName: "访问码工作区",
        role: "admin",
        authType: "access_code",
      },
    });
  }

  const username = String(rawUsername || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!username || !password) {
    return res.status(400).json({ error: "请输入用户名和密码" });
  }

  const doc = loadUsersDoc();
  const user = doc.users.find((entry) => entry.usernameLower === username);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    bumpRateLimit(loginAttempts, ip, 15 * 60 * 1000);
    return res.status(401).json({ error: "用户名或密码不正确" });
  }

  loginAttempts.delete(ip);
  user.lastLoginAt = new Date().toISOString();
  saveUsersDoc(doc);

  setSessionCookie(req, res, user.id, user.tokenVersion);
  return res.json({ ok: true, user: safeUserView(user, "password") });
}

export function logout(req, res) {
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secure ? "; Secure" : ""}`,
  );
  res.json({ ok: true });
}

export function changePassword(req, res) {
  const sessionUser = req.user;
  if (!sessionUser || sessionUser.authType !== "password") {
    return res.status(400).json({ error: "当前会话不支持修改密码，请先用个人账号登录" });
  }

  const currentPassword = String(req.body?.currentPassword || "");
  const newPassword = String(req.body?.newPassword || "");
  if (newPassword.length < 6 || newPassword.length > 128) {
    return res.status(400).json({ error: "新密码长度需在 6–128 个字符之间" });
  }

  const doc = loadUsersDoc();
  const user = doc.users.find((entry) => entry.id === sessionUser.id);
  if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
    return res.status(401).json({ error: "当前密码不正确" });
  }

  user.passwordHash = hashPassword(newPassword);
  user.tokenVersion = Number(user.tokenVersion || 1) + 1;
  saveUsersDoc(doc);

  setSessionCookie(req, res, user.id, user.tokenVersion);
  return res.json({ ok: true });
}

export function authGate(req, res, next) {
  if (!authRequired()) {
    req.user = resolveSessionUser(req);
    return runWithUser("default", () => next());
  }
  if (
    req.path === "/health" ||
    req.path === "/version" ||
    req.path === "/auth/status" ||
    req.path === "/auth/login" ||
    req.path === "/auth/register" ||
    req.path === "/auth/logout"
  ) {
    return next();
  }
  const user = resolveSessionUser(req);
  if (!user) {
    return res.status(401).json({ error: "请先登录", authRequired: true });
  }
  req.user = user;
  return runWithUser(user.id, () => next());
}
