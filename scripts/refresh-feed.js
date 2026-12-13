import "dotenv/config";
import { ensureSources, refreshFeed, sourceHealth } from "../server/feed.js";

ensureSources();
const result = await refreshFeed({ force: true });
console.log(JSON.stringify(result, null, 2));
console.log("\n来源状态:");
for (const source of sourceHealth()) {
  console.log(`${source.ok ? "✓" : "×"} ${source.name}${source.error ? ` — ${source.error}` : ""}`);
}
process.exit(0);
