"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCarlo } from "./Providers";
import { noteFor } from "@/lib/helper-notes";
import { fmt, TERM, DOWN } from "@/lib/loan";

// The on-screen helper: a little figure made of the logo's letters (c head turned on its side, capital A body, o wheel, l and r arms).
// Tap it, then tap anything marked data-explain, and a card explains it. Plan: plans/On-screen helper plan.md.
const KEY = "carlo-helper"; // "seen" after the first hello, "hidden" once hidden. Kept only on this device.
const PAGES = (path) => path === "/" || path.startsWith("/car/");

// Ink bounds of each letter at size 100 in Bricolage Grotesque 800, so the letters can be placed exactly.
const INK = { A: [0, 66, -67, 0], c: [2, 52, -55, 0], a: [1, 51, -55, 0], r: [3, 38, -55, -1], l: [3, 19, -71, -1], o: [2, 54, -55, 0] };
function Glyph({ ch, size, x, y, ax = 0.5, ay = 1 }) {
  const [l, r, t, b] = INK[ch].map((v) => (v * size) / 100);
  return <text x={x - (l + (r - l) * ax)} y={y - (t + (b - t) * ay)} fontSize={size}>{ch}</text>;
}
const POSES = { idle: { l: 60, r: -60, look: 0 }, point: { l: 125, r: -60, look: -3 }, wave: { l: 165, r: -60, look: -1 }, explain: { l: 60, r: -100, look: 2 } };

export function Figure({ pose = "idle" }) {
  const p = POSES[pose];
  return (
    <svg className="hf" viewBox="0 30 120 172" aria-hidden="true">
      <Glyph ch="o" size={70} x={60} y={198} /><circle cx="60" cy="178.75" r="3" className="hf-dot" />
      <Glyph ch="A" size={92} x={60} y={155} />
      <g transform="rotate(90 60 70)"><Glyph ch="c" size={80} x={60} y={70} ay={0.5} /></g><circle className="hf-eye" cx={60 + p.look} cy="72" r="3.6" />
      <g className="hf-arm" style={{ transform: `rotate(${p.l}deg)`, transformOrigin: "44px 110px" }}><Glyph ch="l" size={60} x={44} y={110} ay={0} /></g>
      <g className="hf-arm" style={{ transform: `rotate(${p.r}deg)`, transformOrigin: "76px 110px" }}><Glyph ch="r" size={60} x={76} y={110} ax={0.15} ay={0} /></g>
    </svg>
  );
}

const labelOf = (el) => (el.dataset.label || el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60);

export default function Helper() {
  const path = usePathname();
  const { apr, band } = useCarlo();
  const [mode, setMode] = useState("off"); // off | idle | hello | pick | note
  const [note, setNote] = useState(null); // { el, text, label, tour? }
  const [pos, setPos] = useState(null);
  const card = useRef();

  useEffect(() => {
    const read = () => {
      const v = localStorage.getItem(KEY);
      if (location.hash === "#helper") { localStorage.setItem(KEY, "seen"); setMode("idle"); return; }
      setMode(v === "hidden" ? "off" : v === "seen" ? "idle" : "hello");
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  const close = useCallback(() => { note?.el.classList.remove("hl-on"); setNote(null); setMode("idle"); }, [note]);

  const show = useCallback((el, tour) => {
    note?.el.classList.remove("hl-on");
    const c = { apr: apr + "%", band, term: Number(el.dataset.term) || TERM, down: fmt(el.dataset.down != null ? Number(el.dataset.down) : DOWN) };
    el.classList.add("hl-on");
    if (tour) el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setNote({ el, text: noteFor(el.dataset.explain || el.dataset.tour, c), label: labelOf(el), tour });
    setMode("note");
  }, [apr, band, note]);

  // Pick mode: explainable things get an outline, and the next tap explains instead of doing its usual job.
  useEffect(() => {
    if (mode !== "pick") return;
    document.body.classList.add("helper-picking");
    const els = [...document.querySelectorAll("[data-explain]")];
    const added = els.filter((el) => !el.hasAttribute("tabindex") && !/^(A|BUTTON|INPUT|SELECT)$/.test(el.tagName));
    added.forEach((el) => el.setAttribute("tabindex", "0")); // keyboard users can reach them too
    const pick = (e) => {
      if (e.target.closest(".helper")) return;
      if (e.type === "keydown" && e.key !== "Enter") return;
      e.preventDefault(); e.stopPropagation();
      const el = e.target.closest("[data-explain]");
      if (el) show(el); else { setNote({ el: e.target, text: null, label: labelOf(e.target) }); setMode("note"); }
    };
    addEventListener("click", pick, true); addEventListener("keydown", pick, true);
    return () => {
      document.body.classList.remove("helper-picking");
      added.forEach((el) => el.removeAttribute("tabindex"));
      removeEventListener("click", pick, true); removeEventListener("keydown", pick, true);
    };
  }, [mode, show]);

  // Keep the card beside what it explains; on a phone it sits at the bottom of the screen instead (CSS).
  useEffect(() => {
    if (!note) return;
    const place = () => {
      const r = note.el.getBoundingClientRect(), w = Math.min(340, innerWidth - 24), h = card.current?.offsetHeight || 150;
      const below = r.bottom + 10 + h < innerHeight - 96;
      setPos({ left: Math.max(12, Math.min(r.left, innerWidth - w - 12)), top: below ? r.bottom + 10 : Math.max(12, r.top - h - 10), width: w });
    };
    place(); card.current?.focus({ preventScroll: true });
    addEventListener("scroll", place, true); addEventListener("resize", place);
    const esc = (e) => e.key === "Escape" && close();
    addEventListener("keydown", esc);
    return () => { removeEventListener("scroll", place, true); removeEventListener("resize", place); removeEventListener("keydown", esc); };
  }, [note, close]);

  const tourSteps = () => [...document.querySelectorAll("[data-tour]")].filter((el) => el.offsetHeight > 0); // in page order, skipping empty sections
  function startTour() {
    localStorage.setItem(KEY, "seen");
    const steps = tourSteps();
    if (steps.length) show(steps[0], 0); else setMode("pick");
  }
  function nextStep() {
    const steps = tourSteps(), i = note.tour + 1;
    if (i < steps.length) show(steps[i], i); else close();
  }
  function hide() { close(); localStorage.setItem(KEY, "hidden"); setMode("off"); }

  if (mode === "off" || !PAGES(path)) return null;
  const pose = mode === "hello" ? "wave" : mode === "pick" ? "point" : mode === "note" ? "explain" : "idle";
  const ask = "/carlo?q=" + encodeURIComponent(note?.label ? `What does "${note.label}" mean?` : "");

  return (
    <div className="helper">
      {mode === "hello" && (
        <div className="h-card h-hello" role="dialog" aria-label="Carlo's helper">
          <p>Hi, I'm Carlo. Tap me, then tap anything on the page, and I'll explain what it means.</p>
          <div className="h-row"><button type="button" className="go" onClick={startTour}>Show me around</button>
            <button type="button" className="ghost" onClick={() => { localStorage.setItem(KEY, "seen"); setMode("idle"); }}>No thanks</button></div>
        </div>
      )}
      {mode === "pick" && <p className="h-card h-tip" role="status">Tap anything you&rsquo;d like explained. <button type="button" className="link-btn" onClick={() => setMode("idle")}>Cancel</button></p>}
      {mode === "note" && note && (
        <div ref={card} tabIndex={-1} className="h-card h-note" role="dialog" aria-label={note.label ? `About ${note.label}` : "Explanation"} aria-live="polite"
          style={pos ? { left: pos.left, top: pos.top, width: pos.width, bottom: "auto", right: "auto" } : undefined}>
          <p>{note.text || "I don't have a note for that one."}</p>
          <div className="h-row">
            {note.tour != null
              ? <><button type="button" className="go" onClick={nextStep}>{note.tour + 1 < tourSteps().length ? "Next" : "Done"}</button><span className="fine">{note.tour + 1} of {tourSteps().length}</span></>
              : <Link className="h-ask" href={ask} onClick={close}>{note.text ? "Ask Carlo about this" : "Ask Carlo about it"} →</Link>}
            <button type="button" className="link-btn h-x" onClick={close} aria-label="Close">Close</button>
          </div>
        </div>
      )}
      <button type="button" className="h-btn" aria-pressed={mode === "pick"} onClick={() => setMode(mode === "pick" ? "idle" : "pick")}
        aria-label="What's this? Tap, then tap anything on the page to have it explained">
        <Figure pose={pose} /><span>What&rsquo;s this?</span>
      </button>
      {mode !== "hello" && <button type="button" className="link-btn h-hide" onClick={hide}>Hide</button>}
    </div>
  );
}
