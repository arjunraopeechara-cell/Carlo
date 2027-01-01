// Every data-explain / data-tour id used on a page must have a note, or the helper would say "I don't have a note".
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { NOTES, noteFor } from "./helper-notes.js";

const files = ["app", "components"].flatMap((d) => readdirSync(d, { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => `${d}/${f}`));
const src = files.map((f) => readFileSync(f, "utf8")).join("\n");
const ids = new Set([...src.matchAll(/data-(?:explain|tour)="([\w-]+)"/g)].map((m) => m[1]).filter(Boolean));
for (const m of src.matchAll(/(?:SPEC|ROW)_NOTES = \{([^}]*)\}/g)) for (const [, v] of m[1].matchAll(/:\s*"([\w-]+)"/g)) ids.add(v);
for (const m of src.matchAll(/data-explain=\{[^}]*?"([\w-]+)"[^}]*?(?:"([\w-]+)")?\}/g)) [m[1], m[2]].filter(Boolean).forEach((v) => ids.add(v));
for (const id of ids) assert.ok(NOTES[id], `no helper note for "${id}"`);
assert.ok(ids.size >= 30, `only found ${ids.size} marked items`);

const c = { apr: "8.81%", band: "661–780", term: 60, down: "$2,000" };
assert.match(noteFor("apr", c), /8\.81% is the average used-car rate for a 661–780/);
assert.match(noteFor("monthly", c), /8\.81% APR for 60 months, with \$2,000 down/);
assert.equal(noteFor("nope", c), null);
for (const f of Object.values(NOTES)) assert.doesNotMatch(f(c), /—|\bsav(e|es|ed|ing|ings)\b|guarantee|best price|colour/i);
console.log(`helper notes ok (${ids.size} marked items)`);
