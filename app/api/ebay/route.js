import { connection } from "next/server";
import { searchUrl, itemUrl, tidyList, tidyItem, ebayGet } from "@/lib/ebay";
import { tooMany } from "@/lib/rate-limit";

// Answers Vercel has cached never reach here, so this only counts fresh eBay calls. It keeps one person from using up eBay's daily limit.
const PER_HOUR = 300;

export async function GET(request) {
  await connection(); // run on every request, never at build time
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (await tooMany(ip, PER_HOUR, "ebay:")) return Response.json({ error: "Too many searches. Try again soon.", items: [] }, { status: 429 });
  const p = new URL(request.url).searchParams;
  const clean = (k) => (p.get(k) || "").replace(/[^\w .&-]/g, "").slice(0, 40);
  const num = (k) => Number(p.get(k)) || 0;
  // Vercel keeps each answer for ten minutes, which stays well inside eBay's daily call limit.
  const cache = { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } };
  try {
    const one = /^ebay-\d{6,20}$/.test(p.get("id") || "") && p.get("id");
    const titles = p.get("titles") === "all" ? "all" : "";
    const url = one ? itemUrl(one) : searchUrl({ make: clean("make"), model: clean("model"), max: num("max"), type: clean("type"), fuel: clean("fuel"), miles: num("miles"), year: num("year"), sort: clean("sort"), min: num("min"), everyday: p.get("everyday") === "1", titles });
    const r = await ebayGet(url);
    if (!r) return Response.json({ off: true, items: [] });
    if (one && r.status === 404) return Response.json({ gone: true }, { status: 404 });
    if (!r.ok) throw new Error(r.data.errors?.[0]?.longMessage || r.data.errors?.[0]?.message || "eBay error " + r.status);
    if (one) return Response.json({ item: tidyItem(r.data) }, cache);
    return Response.json(tidyList(r.data, titles), cache);
  } catch (e) {
    console.error("ebay", e.message); // the detail stays in the logs, not in the reply
    return Response.json({ error: "Car search isn't working right now.", items: [] }, { status: 502 });
  }
}
