import test from "node:test";
import assert from "node:assert/strict";
import { afford, checkQuote, loanPayment, totalCost, lease, rateFor } from "./carlo-tools.js";

// Same figures the Carlo skill's Python calculator gives.
test("tools match the skill's calculator", () => {
  assert.match(loanPayment({ amount: 28180, apr: 6.5, months: 60 }), /\$551 a month.*Interest over the loan: \$4,902/);
  assert.match(afford({ monthly: 400, score: 700 }), /around \$19,600, using 8\.81% APR/);
  const q = checkQuote({ amount: 22000, apr: 14.9, months: 84, quoted_monthly: 430, score: 700 });
  assert.match(q, /give \$423 a month/);
  assert.match(q, /quote says \$430/);
  assert.match(q, /\$352 a month and \$6,002 less interest/);
  assert.match(q, /\$522 a month \(\$99 more\), but \$4,223 less interest/);
  assert.match(q, /TARGET: at the 8\.81% APR average for 60 months: \$455 a month, \$5,279 interest/);
  assert.doesNotMatch(checkQuote({ amount: 15000, apr: 7, months: 48, score: 800 }), /FLAG|TARGET/);
  assert.match(totalCost({ payment: 380, insurance: 210 }), /about \$840 a month/);
  assert.match(lease({ msrp: 30000, cap_cost: 28500, residual: 17400, money_factor: 0.0021 }), /about \$429 with 6% tax.*5\.04% APR.*about \$15,444/);
  assert.deepEqual(rateFor(300), { apr: 21.62, band: "300-500" });
  assert.deepEqual(rateFor(undefined), { apr: 8.81, band: "661-780" });
});
