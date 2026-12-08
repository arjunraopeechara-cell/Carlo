"use client";
import { useState } from "react";

// The tap-to-answer form Carlo shows instead of asking questions in text. onAnswer gets one line, e.g.
// "Credit score: 680 · Price: $8,000 to $20,000 · Car type: SUV", which is sent as the person's next message.
const money = (n) => "$" + Number(n).toLocaleString("en-US");
const SLIDERS = {
  credit: { q: "Roughly what's your credit score?", label: "Credit score", min: 300, max: 850, step: 10, start: 680, show: String },
  monthly: { q: "What could you pay each month, all in?", label: "Monthly budget", min: 100, max: 1000, step: 25, start: 350, show: money },
  down: { q: "How much could you put down?", label: "Down payment", min: 0, max: 10000, step: 500, start: 2000, show: money },
  miles: { q: "How many miles a year do you drive?", label: "Yearly miles", min: 3000, max: 25000, step: 1000, start: 12000, show: (v) => Number(v).toLocaleString("en-US") },
};
const CHOICES = {
  car_type: { q: "What kind of car are you after?", label: "Car type", opts: ["Sedan", "Hatchback or wagon", "SUV", "Pickup truck", "Minivan", "Not sure yet"] },
  use: { q: "What's it mostly for?", label: "Mostly for", opts: ["Commuting", "College", "Family", "Road trips", "Work or hauling", "Snow"] },
  titles: { q: "Would you consider a salvage or rebuilt title? They cost less but are harder to insure, finance and sell.", label: "Title", opts: ["Clean title only", "Salvage or rebuilt is OK"], one: true },
};
const START = ["How much car can I afford?", "Can you check a dealer's quote?", "I'm at the dealership right now", "Can I practice negotiating with you?", "I'm buying from a private seller"];

function Slider({ s, value, set, disabled }) {
  const p = ((value - s.min) / (s.max - s.min)) * 100;
  return <input className="range" type="range" min={s.min} max={s.max} step={s.step} value={value} disabled={disabled} aria-valuetext={s.show(value)}
    style={{ "--p": p + "%" }} onChange={(e) => set(Number(e.target.value))} />;
}

export default function CarloForm({ fields, onAnswer, done }) {
  const [v, setV] = useState(() => ({ ...Object.fromEntries(Object.entries(SLIDERS).map(([k, s]) => [k, s.start])), min: 8000, max: 20000, credit_note: "", car_type: [], use: [], titles: [] }));
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  const toggle = (k, x) => setV((o) => ({ ...o, [k]: o[k].includes(x) ? o[k].filter((y) => y !== x) : CHOICES[k].one ? [x] : [...o[k], x] }));
  const has = (k) => fields.includes(k);

  if (has("start")) return (
    <div className="cf"><p className="cf-q">Where would you like to start?</p>
      <div className="cf-opts">{START.map((s) => <button key={s} type="button" disabled={done} onClick={() => onAnswer(s)}>{s}</button>)}</div></div>
  );

  function submit() {
    const out = [];
    for (const k of fields) {
      if (k === "credit") out.push(`Credit score: ${v.credit_note || v.credit}`);
      else if (k === "price") { const [lo, hi] = [v.min, v.max].sort((a, b) => a - b); out.push(`Price: ${money(lo)} to ${money(hi)}`); }
      else if (SLIDERS[k]) out.push(`${SLIDERS[k].label}: ${SLIDERS[k].show(v[k])}`);
      else if (CHOICES[k] && v[k].length) out.push(`${CHOICES[k].label}: ${v[k].join(", ")}`);
    }
    onAnswer(out.join(" · ") || "Skipped the form");
  }

  return (
    <form className="cf" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <fieldset disabled={done}>
        {fields.map((k) => {
          if (k === "credit") return (
            <div key={k} className="cf-g"><p className="cf-q">{SLIDERS.credit.q} <b className="cf-v">{v.credit_note || v.credit}</b></p>
              <Slider s={SLIDERS.credit} value={v.credit} set={(x) => setV((o) => ({ ...o, credit: x, credit_note: "" }))} />
              <div className="cf-opts">{["No credit yet", "Not sure"].map((x) => <button key={x} type="button" aria-pressed={v.credit_note === x} onClick={() => set("credit_note")(v.credit_note === x ? "" : x)}>{x}</button>)}</div></div>);
          if (k === "price") return (
            <div key={k} className="cf-g"><p className="cf-q">What price range for the car? <b className="cf-v">{money(Math.min(v.min, v.max))} to {money(Math.max(v.min, v.max))}</b></p>
              <label className="cf-l">Lowest<Slider s={{ min: 2000, max: 60000, step: 500, show: money }} value={v.min} set={set("min")} /></label>
              <label className="cf-l">Highest<Slider s={{ min: 2000, max: 60000, step: 500, show: money }} value={v.max} set={set("max")} /></label></div>);
          if (SLIDERS[k]) return (
            <div key={k} className="cf-g"><p className="cf-q">{SLIDERS[k].q} <b className="cf-v">{SLIDERS[k].show(v[k])}</b></p><Slider s={SLIDERS[k]} value={v[k]} set={set(k)} /></div>);
          if (CHOICES[k]) return (
            <div key={k} className="cf-g"><p className="cf-q">{CHOICES[k].q} <small>{CHOICES[k].one ? "Pick one" : "Pick any"}</small></p>
              <div className="cf-opts">{CHOICES[k].opts.map((x) => <button key={x} type="button" aria-pressed={v[k].includes(x)} onClick={() => toggle(k, x)}>{x}</button>)}</div></div>);
          return null;
        })}
        <div className="cf-foot"><button type="button" className="cf-skip" onClick={() => onAnswer("Skipped the form")}>Skip</button><button type="submit" className="go">Continue</button></div>
      </fieldset>
    </form>
  );
}
