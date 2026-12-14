import fs from "node:fs";
import * as webpush from "web-push";
import { SECRETS_FILE } from "./paths.js";
import { getState, listUserIds, runWithUser, update } from "./store.js";
import { reminderText, shouldRemindNow } from "./learning.js";

const SUBJECT = process.env.VAPID_SUBJECT || "mailto:ai-learning@example.com";
let secrets = null;

function loadSecrets() {
  if (secrets) return secrets;
  fs.mkdirSync(SECRETS_FILE.replace(/[\\/][^\\/]+$/, ""), { recursive: true });
  if (fs.existsSync(SECRETS_FILE)) {
    try {
      secrets = JSON.parse(fs.readFileSync(SECRETS_FILE, "utf8"));
    } catch {
      secrets = null;
    }
  }
  if (!secrets?.publicKey || !secrets?.privateKey) {
    const keys = webpush.generateVAPIDKeys();
    secrets = { publicKey: keys.publicKey, privateKey: keys.privateKey, createdAt: new Date().toISOString() };
    fs.writeFileSync(SECRETS_FILE, JSON.stringify(secrets, null, 2), "utf8");
  }
  webpush.setVapidDetails(SUBJECT, secrets.publicKey, secrets.privateKey);
  return secrets;
}

export function publicKey() {
  return { publicKey: loadSecrets().publicKey };
}

export function subscribe(subscription) {
  if (!subscription?.endpoint) throw new Error("无效的推送订阅");
  update((state) => {
    state.push.subscription = subscription;
  });
  return { ok: true };
}

export function unsubscribe() {
  update((state) => {
    state.push.subscription = null;
  });
  return { ok: true };
}

export async function sendToSubscription(subscription, payload) {
  loadSecrets();
  return webpush.sendNotification(subscription, JSON.stringify(payload), { TTL: 3600 });
}

export async function sendTest() {
  const state = getState();
  if (!state.push.subscription) throw new Error("尚未开启通知");
  const payload = {
    title: "学习提醒已开启",
    body: "每天到点我会提醒你。先完成今天的第一课吧。",
    url: "/",
  };
  await sendToSubscription(state.push.subscription, payload);
  update((current) => {
    current.push.lastTestAt = new Date().toISOString();
  });
  return { ok: true };
}

async function maybeSendReminderForCurrentUser() {
  const state = getState();
  if (!state.profile.onboarded) return { sent: false, reason: "尚未完成引导" };
  if (!state.settings.reminderEnabled) return { sent: false, reason: "提醒已关闭" };
  if (!state.push.subscription) return { sent: false, reason: "未订阅推送" };
  const check = shouldRemindNow(state);
  if (!check.due || check.alreadySent || check.studiedToday) {
    return { sent: false, reason: "未到提醒时间或今天已完成" };
  }
  const payload = reminderText(state);
  try {
    await sendToSubscription(state.push.subscription, payload);
    update((current) => {
      current.push.lastReminderDate = check.today;
    });
    return { sent: true, payload };
  } catch (error) {
    const statusCode = error?.statusCode;
    if (statusCode === 404 || statusCode === 410) {
      update((current) => {
        current.push.subscription = null;
      });
    }
    console.warn("[push] 提醒发送失败：", error.message);
    return { sent: false, reason: error.message, statusCode };
  }
}

export async function maybeSendReminder() {
  const results = [];
  for (const uid of listUserIds()) {
    try {
      const res = await runWithUser(uid, () => maybeSendReminderForCurrentUser());
      results.push({ uid, ...res });
    } catch (error) {
      console.warn(`[push] 用户 ${uid} 提醒检查失败：`, error.message);
    }
  }
  return results;
}
