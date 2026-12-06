"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ChatLog from "@/components/ChatLog";
import CarloForm from "@/components/CarloForm";
import { EbayCard } from "@/components/EbayRow";
import { useCarlo } from "@/components/Providers";
import { reply } from "@/lib/carlo";
import { CHAT } from "@/lib/chat";

const TOPICS = [["How much car can I afford?"], ["I'm at the dealership right now. What should I say?", "I'm at the dealership right now"], ["Can you check this quote from a dealer?", "Check a dealer's quote"],
  ["Can I practice negotiating with you?", "Practice negotiating"], ["Should I get pre-approved before I go?", "Should I get pre-approved?"], ["Which add-ons can I say no to?"]];

// Carlo's reply text: blank lines split bubbles, and a line starting "Say:" becomes a "say this" bubble.
function Bubbles({ text }) {
  const out = [];
  for (const para of text.replace(/\*\*/g, "").split(/\n\s*\n/)) {
    let rest = [];
    const flush = () => { if (rest.join("").trim()) out.push(["him", rest.join("\n").trim()]); rest = []; };
    for (const line of para.split("\n")) {
      const say = /^\s*say:\s*(.+)/i.exec(line);
      if (say) { flush(); out.push(["say", say[1].replace(/^["“]|["”]$/g, "")]); } else rest.push(line);
    }
    flush();
  }
  return out.map(([who, t], i) => who === "say" ? <p key={i} className="msg say"><small>Say this</small>{t}</p> : <p key={i} className="msg him">{t}</p>);
}

// The conversation for the API: plain text turns, same-role entries merged.
function history(log) {
  const turns = [];
  for (const e of log) {
    const role = e.who === "me" ? "user" : e.who === "him" ? "assistant" : e.who === "say" ? "assistant" : null;
    const text = e.who === "say" ? "Say: " + e.text : e.text;
    if (!role || !text?.trim()) continue;
    if (turns.at(-1)?.role === role) turns.at(-1).content += "\n\n" + text; else turns.push({ role, content: text });
  }
  return turns;
}

export default function CarloPage() {
  const q = useSearchParams().get("q") || "";
  const { apr, band, setCredit } = useCarlo();
  const [log, setLog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const script = useRef({}), logEl = useRef(), input = useRef(), started = useRef(false);
  useEffect(() => { if (log) logEl.current.scrollTop = logEl.current.scrollHeight; }, [log]);

  // The scripted Carlo, used when the AI is off or unreachable.
  function scripted(msg) {
    const r = reply(script.current, msg, { apr, band });
    script.current = r.state;
    if (r.credit != null) setCredit(r.credit);
    setLog((l) => [...l.filter((e) => !e.live), ...r.msgs.map(([who, t, href]) => ({ who, text: t, href }))]);
  }

  async function send(msg) {
    msg = msg.trim();
    if (!msg || busy) return input.current?.focus();
    const before = [...(log || []).map((e) => e.who === "ask" ? { ...e, done: true } : e), { who: "me", text: msg }];
    setLog([...before, { who: "him", text: "", live: true }]);
    setText(""); setBusy(true);
    // Each event updates the newest entry, or adds one when the kind changes.
    const add = (e) => setLog((l) => {
      const last = l.at(-1);
      if (e.who === "him" && last?.who === "him") return [...l.slice(0, -1), { ...last, text: last.text + e.text }];
      return [...l.filter((x) => !(x.live && !x.text)), e];
    });
    try {
      const res = await fetch("/api/carlo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history(before) }) });
      if (!res.ok || !res.body) throw new Error("chat " + res.status);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "", fell = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const lines = buf.split("\n"); buf = lines.pop();
        for (const line of lines) {
          if (!line) continue;
          const ev = JSON.parse(line);
          if (ev.t === "text") add({ who: "him", text: ev.v });
          else if (ev.t === "cars") add({ who: "cars", items: ev.items });
          else if (ev.t === "ask") add({ who: "ask", fields: ev.fields });
          else if (ev.t === "fallback") { fell = true; scripted(msg); }
        }
      }
      if (!fell) setLog((l) => l.filter((e) => !(e.live && !e.text)).map((e) => e.live ? { ...e, live: false } : e));
    } catch {
      scripted(msg);
    }
    setBusy(false);
  }

  useEffect(() => { if (q && !started.current) { started.current = true; send(q); } }); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="in page">
      <div className="cp-grid">
        <aside className="cp-side">
          <div className="who"><span className="avatar" aria-hidden="true">c</span><div><h1 className="cp-title">Ask Carlo</h1><p className="muted">Your guide to buying a first car.</p></div></div>
          <p className="f-label">Start with</p>
          <div className="cp-topics">{TOPICS.map(([t, label = t]) => <button key={t} type="button" disabled={busy} onClick={() => send(t)}>{label}</button>)}</div>
        </aside>
        <section className="chat cp-chat" aria-label="Conversation with Carlo">
          <div className="chat-head"><span className="avatar" aria-hidden="true">c</span><span><b>Carlo</b><small>{log ? (busy ? "Typing…" : "Your conversation") : "Example conversation"}</small></span>
            {log && <button type="button" className="cp-new" disabled={busy} onClick={() => { setLog(null); script.current = {}; input.current?.focus(); }}>New chat</button>}</div>
          {log ? (
            <div className="log" ref={logEl} aria-live="polite">
              {log.map((e, i) => e.who === "me" ? <p key={i} className="msg me">{e.text}</p>
                : e.who === "him" ? (e.text ? <Bubbles key={i} text={e.text} /> : <p key={i} className="msg him typing" aria-label="Carlo is typing"><span /><span /><span /></p>)
                : e.who === "say" ? <p key={i} className="msg say"><small>Say this</small>{e.text}</p>
                : e.who === "link" ? <Link key={i} className="msg link" href={e.href}>{e.text}</Link>
                : e.who === "cars" ? <div key={i} className="cp-cars">{e.items.map((c) => <EbayCard key={c.id} i={c} />)}</div>
                : e.who === "ask" ? <CarloForm key={i} fields={e.fields} done={e.done || busy} onAnswer={send} /> : null)}
            </div>
          ) : <ChatLog msgs={CHAT} ref={logEl} />}
          <form className="cp-form" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <label className="sr" htmlFor="cp-input">Message Carlo</label>
            <textarea id="cp-input" ref={input} rows={1} maxLength={2000} placeholder="Message Carlo" value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }} />
            <button type="submit" aria-label="Send" disabled={busy}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
          </form>
          <p className="cp-note">Carlo uses AI and can get things wrong. Check the numbers before you sign, and never share your Social Security number or card details.</p>
        </section>
      </div>
    </section>
  );
}
