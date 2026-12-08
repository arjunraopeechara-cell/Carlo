// Carlo chat's per-person limit: `max` messages in any rolling hour.
// The count lives in Upstash Redis (shared by every server copy) when it's connected in Vercel,
// and falls back to this server copy's memory if Redis isn't set up or doesn't answer.
import { createHash } from "node:crypto";

const HOUR = 3600e3;
const mem = new Map();

function memory(id, max, now) {
  const list = (mem.get(id) || []).filter((t) => now - t < HOUR);
  list.push(now); mem.set(id, list);
  if (mem.size > 5000) mem.clear();
  return list.length > max;
}

export async function tooMany(ip, max, scope = "", now = Date.now()) {
  const id = scope + createHash("sha256").update("carlo:" + ip).digest("hex").slice(0, 32); // store a hash, never the IP itself
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    try {
      const key = "carlo:rl:" + id;
      const res = await fetch(url + "/pipeline", {
        method: "POST", headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(2000),
        body: JSON.stringify([["ZREMRANGEBYSCORE", key, 0, now - HOUR], ["ZADD", key, now, now + ":" + Math.random()], ["ZCARD", key], ["PEXPIRE", key, HOUR]]),
      }).then((r) => r.json());
      const count = res?.[2]?.result;
      if (typeof count === "number") return count > max;
      throw new Error("unexpected Redis reply");
    } catch (e) {
      console.error("carlo rate limit: Redis failed, using memory", e?.message);
    }
  }
  return memory(id, max, now);
}
