import test from "node:test";
import assert from "node:assert/strict";
import { tooMany } from "./rate-limit.js";

test("Redis count decides; memory takes over when Redis is missing or down", async () => {
  process.env.KV_REST_API_URL = "https://redis.test"; process.env.KV_REST_API_TOKEN = "t";
  const reply = (n) => async () => ({ json: async () => [{ result: 0 }, { result: 1 }, { result: n }, { result: 1 }] });
  globalThis.fetch = reply(40); assert.equal(await tooMany("1.1.1.1", 40), false);
  globalThis.fetch = reply(41); assert.equal(await tooMany("1.1.1.1", 40), true);
  globalThis.fetch = async () => { throw new Error("down"); };
  for (let i = 0; i < 3; i++) assert.equal(await tooMany("2.2.2.2", 3), false);
  assert.equal(await tooMany("2.2.2.2", 3), true);
  delete process.env.KV_REST_API_URL;
  assert.equal(await tooMany("3.3.3.3", 1), false);
  assert.equal(await tooMany("3.3.3.3", 1), true);
  assert.equal(await tooMany("3.3.3.3", 1, "ebay:"), false); // the search limit is counted apart from the chat limit
});
