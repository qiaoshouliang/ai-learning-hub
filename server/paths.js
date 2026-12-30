import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(ROOT, "data");
export const STATE_FILE = path.join(DATA_DIR, "state.json");
export const SHARED_FILE = path.join(DATA_DIR, "shared.json");
export const USERS_FILE = path.join(DATA_DIR, "users.json");
export const USERS_DIR = path.join(DATA_DIR, "users");
export const AUTH_SECRET_FILE = path.join(DATA_DIR, "auth-secret.key");
export const SECRETS_FILE = path.join(DATA_DIR, "secrets.json");
export const SOURCES_FILE = path.join(DATA_DIR, "sources.json");
export const MEDIA_DIR = path.join(DATA_DIR, "media");
export const DIST_DIR = path.join(ROOT, "dist");
