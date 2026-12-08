// Carlo's AI tools. Same maths as the Carlo skill's calculator, built on lib/loan.js so the chat and the site agree to the cent.
// Each function takes the tool input and returns plain text for the model to read.
import { perDollar, CREDIT, TERM, fmt } from "./loan.js";

export const DEFAULTS = { months: TERM, down: 2000, tax: 6, fees: 500, score: 700 };
const pay = (amount, apr, months) => amount / perDollar(apr, months);
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : d);

export function rateFor(score) {
  const s = Math.min(850, Math.max(300, num(score, DEFAULTS.score)));
  const [range, apr] = CREDIT.find(([r]) => { const [lo, hi] = r.split("–").map(Number); return s >= lo && s <= hi; });
  return { apr, band: range.replace("–", "-") };
}

export function loanPayment({ amount, apr, months }) {
  const p = pay(amount, apr, months), interest = p * months - amount;
  return `${fmt(p)} a month on ${fmt(amount)} financed at ${apr}% APR for ${months} months. Interest over the loan: ${fmt(interest)}. Total paid: ${fmt(amount + interest)}.`;
}

export function afford({ monthly, score, apr, months = DEFAULTS.months, down = DEFAULTS.down, tax = DEFAULTS.tax, fees = DEFAULTS.fees }) {
  const r = apr != null ? { apr, why: `the ${apr}% APR given` } : (() => { const x = rateFor(score); return { apr: x.apr, why: `${x.apr}% APR, the average used-car rate for a ${x.band} credit score${score == null ? " (no score given)" : ""}` }; })();
  const borrow = monthly * perDollar(r.apr, months);
  const price = Math.max(0, Math.floor((borrow + down - fees) / (1 + tax / 100) / 100) * 100);
  return `${fmt(monthly)} a month for ${months} months covers a car priced around ${fmt(price)}, using ${r.why}. Assumes ${fmt(down)} down, ${tax}% sales tax and ${fmt(fees)} in fees. Interest over the loan: about ${fmt(monthly * months - borrow)}. Insurance, gas, upkeep and registration come on top.`;
}

export function checkQuote({ amount, apr, months, quoted_monthly, score }) {
  const p = pay(amount, apr, months), interest = p * months - amount;
  const out = [`The three numbers give ${fmt(p)} a month: ${fmt(amount)} financed at ${apr}% APR for ${months} months. Interest: ${fmt(interest)}. Total paid: ${fmt(amount + interest)}.`];
  if (quoted_monthly != null && Math.abs(quoted_monthly - p) > 5)
    out.push(`FLAG: the quote says ${fmt(quoted_monthly)} a month, ${fmt(Math.abs(quoted_monthly - p))} ${quoted_monthly > p ? "more" : "less"} than the three numbers give. Something else is in the payment (add-ons, fees) or a number differs on paper. Use ${fmt(p)} for any interest figures.`);
  let avg;
  if (score != null) {
    const r = rateFor(score); avg = r.apr;
    if (apr > avg + 1) {
      const p2 = pay(amount, avg, months);
      out.push(`FLAG: the average used-car rate for a ${r.band} score is ${avg}% APR. This is ${(apr - avg).toFixed(1)} points higher. At ${avg}% APR for ${months} months: ${fmt(p2)} a month and ${fmt(interest - (p2 * months - amount))} less interest.`);
    } else out.push(`The rate is ${apr < avg ? "below" : "close to"} the ${avg}% APR average for a ${r.band} score.`);
  }
  if (months > TERM) {
    const p60 = pay(amount, apr, TERM);
    out.push(`FLAG: ${months} months is a long loan. At ${apr}% APR for ${TERM} months: ${fmt(p60)} a month (${fmt(p60 - p)} more), but ${fmt(interest - (p60 * TERM - amount))} less interest.`);
  }
  if (avg != null && (apr > avg + 1 || months > TERM)) {
    const n = Math.min(months, TERM), pt = pay(amount, avg, n);
    out.push(`TARGET: at the ${avg}% APR average for ${n} months: ${fmt(pt)} a month, ${fmt(pt * n - amount)} interest. An average, not an offer.`);
  }
  return out.join("\n");
}

export function totalCost({ payment, insurance, miles = 12000, mpg = 28, gas = 3.5, upkeep = 100, registration = 300 }) {
  const g = miles / 12 / mpg * gas, reg = registration / 12;
  return `Loan payment ${fmt(payment)}, insurance ${fmt(insurance)}, gas ${fmt(g)} (${miles.toLocaleString("en-US")} miles a year, ${mpg} mpg, $${gas.toFixed(2)} a gallon), maintenance ${fmt(upkeep)}, registration ${fmt(reg)} (${fmt(registration)} a year). Total: about ${fmt(payment + insurance + g + upkeep + reg)} a month.`;
}

export function lease({ msrp, cap_cost, residual, money_factor, months = 36, down = 0, tax = DEFAULTS.tax }) {
  const dep = (cap_cost - down - residual) / months, fin = (cap_cost - down + residual) * money_factor, p = (dep + fin) * (1 + tax / 100);
  return `Base ${fmt(dep)} + rent charge ${fmt(fin)} = ${fmt(dep + fin)} before tax, about ${fmt(p)} with ${tax}% tax. Money factor ${money_factor} is about ${(money_factor * 2400).toFixed(2)}% APR. Residual is ${Math.round(residual / msrp * 100)}% of the ${fmt(msrp)} sticker. Total over ${months} months: about ${fmt(p * months + down)}, and you own nothing at the end. Mileage, wear and end-of-lease fees are extra.`;
}

const n = { type: "number" };
const obj = (properties, required) => ({ type: "object", properties, required, additionalProperties: false });
// Tool definitions sent to Claude. Descriptions say when to use each one.
export const TOOLS = [
  { name: "loan_payment", description: "Monthly payment, interest and total for a loan. Use for any payment figure.", input_schema: obj({ amount: n, apr: n, months: n }, ["amount", "apr", "months"]) },
  { name: "afford", description: "Car price a monthly budget covers, including tax, fees and down payment. Omit apr to use the average for the credit score (or a 700 score if none).", input_schema: obj({ monthly: n, score: n, apr: n, months: n, down: n, tax: n, fees: n }, ["monthly"]) },
  { name: "check_quote", description: "Check a dealer or lender quote: real payment, interest, flags for a mismatched payment, a high rate for the score, a long loan, and a TARGET at the average rate.", input_schema: obj({ amount: { type: "number", description: "Amount financed" }, apr: n, months: n, quoted_monthly: n, score: n }, ["amount", "apr", "months"]) },
  { name: "total_cost", description: "Full monthly cost of owning: loan payment, insurance, gas, upkeep, registration.", input_schema: obj({ payment: n, insurance: n, miles: n, mpg: n, gas: n, upkeep: n, registration: n }, ["payment", "insurance"]) },
  { name: "lease", description: "Lease payment, rough APR from the money factor, and total paid.", input_schema: obj({ msrp: n, cap_cost: n, residual: n, money_factor: n, months: n, down: n, tax: n }, ["msrp", "cap_cost", "residual", "money_factor"]) },
  { name: "rates", description: "Average used-car APR by credit score band (Experian). Averages, not offers.", input_schema: obj({}, []) },
  { name: "search_cars", description: "Search real used cars for sale on eBay Motors (US). The cars are shown to the person as cards under your message. Use when they want to see actual cars.", input_schema: obj({ make: { type: "string" }, model: { type: "string" }, max_price: n, type: { type: "string", enum: ["Car", "SUV", "Truck", "Minivan", "Wagon"] }, year_from: n, max_miles: { type: "number", enum: [50000, 75000, 100000, 150000] },
    titles: { type: "string", enum: ["clean", "all"], description: "clean (default): clean titles only. all: also salvage and rebuilt titles. Use all only when the person said salvage or rebuilt is OK." } }, []) },
  { name: "recalls", description: "Open safety recalls from NHTSA for a make, model and year.", input_schema: obj({ make: { type: "string" }, model: { type: "string" }, year: n }, ["make", "model", "year"]) },
  { name: "ask_details", description: "Show the person a tap-to-answer form instead of asking questions in text. Use whenever you need two or more details, or to offer starting points. Their answers arrive as their next message. Write one short friendly sentence before calling it, and nothing after.",
    input_schema: obj({ fields: { type: "array", items: { type: "string", enum: ["credit", "price", "car_type", "monthly", "down", "use", "miles", "titles", "start"] }, description: "credit: score slider. price: min and max price sliders. car_type: car type cards. monthly: monthly budget slider. down: down payment slider. use: what the car is for. miles: yearly miles slider. titles: clean title only, or salvage and rebuilt OK. start: starting-point options for someone who just said hi." } }, ["fields"]) },
];

export const RUN = { loan_payment: loanPayment, afford, check_quote: checkQuote, total_cost: totalCost, lease, rates: () => CREDIT.map(([r, a]) => `${r.replace("–", "-")}: ${a}%`).join(", ") + ". Experian averages, not offers." };
