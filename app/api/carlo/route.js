import Anthropic from "@anthropic-ai/sdk";
import { PROMPT } from "@/lib/carlo-prompt";
import { TOOLS, RUN } from "@/lib/carlo-tools";
import { getRecalls } from "@/lib/nhtsa";
import { tooMany } from "@/lib/rate-limit";
import { searchUrl, tidyList, ebayGet } from "@/lib/ebay";

// Carlo's AI chat. The browser sends the conversation as plain text turns; this route adds Carlo's instructions and tools,
// runs any tools Claude asks for, and streams back one JSON object per line:
// {t:"text",v} reply text, {t:"cars",items} listings to show, {t:"ask",fields} a form to show, {t:"fallback"} use the scripted Carlo.
const MODEL = "claude-haiku-5-5"; // cheapest model; switch to "claude-sonnet-5-5" for more capable replies at ~20x the cost
const MAX_TURNS = 24, MAX_CHARS = 2000, PER_HOUR = 40, LOOPS = 6;

function cleanTurns(messages) {
  if (!Array.isArray(messages)) return null;
  let turns = messages.filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_TURNS).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  while (turns.length && turns[0].role !== "user") turns = turns.slice(1);
  const last = turns.at(-1);
  if (!last || last.role !== "user" || last.content.length > MAX_CHARS) return null;
  return turns;
}

// Calls eBay directly rather than through /api/ebay, so chat searches don't share one rate-limit bucket.
async function searchCars(input) {
  const clean = (v) => String(v || "").replace(/[^\w .&-]/g, "").slice(0, 40);
  const r = await ebayGet(searchUrl({ make: clean(input.make), model: clean(input.model), max: Number(input.max_price) || 0, type: clean(input.type), year: Number(input.year_from) || 0, miles: Number(input.max_miles) || 0, titles: input.titles === "all" ? "all" : "" }));
  if (r && !r.ok) throw new Error("car search failed");
  const d = r ? tidyList(r.data, input.titles === "all" ? "all" : "") : { items: [] };
  const items = d.items.slice(0, 6);
  const text = items.length ? `${d.total} matches; showing these ${items.length} as cards:\n` + items.map((i) => `${i.title}, ${i.auction ? "current bid " : ""}$${i.price.toLocaleString("en-US")}${i.branded ? " (salvage or rebuilt title)" : ""}`).join("\n")
    : "No matching cars found right now. Suggest widening the search.";
  return { text, items };
}

async function recalls({ make, model, year }) {
  const list = await getRecalls({ make, model, year });
  if (!list.length) return `No recalls found for a ${year} ${make} ${model}. Recalls are per VIN, so they should still check the exact car at nhtsa.gov/recalls.`;
  return `${list.length} recall(s) for the ${year} ${make} ${model} model${list.length > 5 ? ", the 5 newest below" : ""} (check the exact car's VIN at nhtsa.gov/recalls to see if it was fixed):\n` +
    list.slice(0, 5).map((r) => `${r.part} (${r.date}${r.urgent ? ", park outside or do not drive" : ""}): ${r.risk.slice(0, 200)}`).join("\n");
}

export async function POST(request) {
  const enc = new TextEncoder();
  const one = (o) => new Response(JSON.stringify(o) + "\n", { headers: { "Content-Type": "application/x-ndjson" } });
  // ponytail: the key was saved in Vercel under a misspelt name that sensitive variables can't rename; drop the second name once it's re-added as ANTHROPIC_API_KEY.
  const apiKey = (process.env.ANTHROPIC_API_KEY || process.env.Anthropic_api_keuy || "").trim();
  if (!apiKey) return one({ t: "fallback" });
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (await tooMany(ip, PER_HOUR)) return one({ t: "text", v: "You've sent a lot of messages in the last hour. Give me a little break and try again soon." });
  const turns = cleanTurns((await request.json().catch(() => ({}))).messages);
  if (!turns) return one({ t: "text", v: "That message is a bit long for me. Could you send a shorter version?" });

  const client = new Anthropic({ apiKey });
  const body = new ReadableStream({
    async start(ctrl) {
      const send = (o) => ctrl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      let wrote = false;
      try {
        const convo = [...turns];
        for (let loop = 0; loop < LOOPS; loop++) {
          const stream = client.messages.stream({
            model: MODEL, max_tokens: 4000, output_config: { effort: "low" },
            system: [{ type: "text", text: PROMPT, cache_control: { type: "ephemeral" } }], tools: TOOLS, messages: convo,
          });
          let gap = wrote; // a blank line between text from separate rounds, so they become separate bubbles
          stream.on("text", (v) => { if (gap) { send({ t: "text", v: "\n\n" }); gap = false; } wrote = true; send({ t: "text", v }); });
          const msg = await stream.finalMessage();
          if (msg.stop_reason === "refusal") { send({ t: "text", v: (wrote ? "\n\n" : "") + "I can't help with that one, but I'm happy to help with anything about buying or paying for a car." }); break; }
          if (msg.stop_reason !== "tool_use") break;
          convo.push({ role: "assistant", content: msg.content });
          const uses = msg.content.filter((b) => b.type === "tool_use");
          const ask = uses.find((b) => b.name === "ask_details");
          if (ask) { send({ t: "ask", fields: (ask.input.fields || []).slice(0, 8) }); break; }
          const results = await Promise.all(uses.map(async (b) => {
            try {
              let text;
              if (b.name === "search_cars") { const r = await searchCars(b.input); if (r.items.length) send({ t: "cars", items: r.items }); text = r.text; }
              else if (b.name === "recalls") text = await recalls(b.input);
              else if (RUN[b.name]) text = RUN[b.name](b.input);
              else throw new Error("Unknown tool");
              return { type: "tool_result", tool_use_id: b.id, content: text };
            } catch (e) {
              return { type: "tool_result", tool_use_id: b.id, content: "That didn't work: " + e.message, is_error: true };
            }
          }));
          convo.push({ role: "user", content: results });
        }
      } catch (e) {
        console.error("carlo chat", e?.status, e?.message);
        send(wrote ? { t: "text", v: "\n\nSorry, I lost my train of thought there. Could you ask that again?" } : { t: "fallback" });
      }
      ctrl.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
