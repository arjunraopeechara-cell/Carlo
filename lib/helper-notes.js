// What the on-screen helper says when someone taps a thing marked data-explain="<id>".
// Approved copy: plans/Helper explanations.md. c = { apr: "8.81%", band: "661–780", term: 60, down: "$2,000" }, filled from the page.
export const NOTES = {
  // Money and loans
  apr: (c) => `APR is the yearly cost of borrowing, including some lender fees. ${c.apr} is the average used-car rate for a ${c.band} credit score, not an offer. Your real rate comes from a lender.`,
  monthly: (c) => `A rough monthly payment at ${c.apr} APR for ${c.term} months, with ${c.down} down, 6% sales tax and $500 in fees. Insurance, gas and upkeep come on top.`,
  term: () => "How many months you pay for. A longer loan lowers the monthly payment but costs more interest in total, and you can end up owing more than the car is worth.",
  down: () => "Cash you pay up front. It lowers the amount you borrow, so you pay less interest. Even a small one helps.",
  credit: () => "Pick the range closest to your score, and Carlo uses the average rate for that range. Carlo never checks your credit. If you're not sure, pick 661–780.",
  borrowed: () => "The car price plus 6% sales tax and $500 in fees, minus your down payment. This is the amount the loan is for, which is more than the price on the listing.",
  interest: () => "What borrowing costs you over the whole loan, on top of the amount borrowed.",
  "total-payments": () => "Every monthly payment added up, from the first to the last.",
  "full-cost": () => "Everything you'd pay for the car: all the monthly payments plus your down payment.",
  "tax-fees": () => "Carlo assumes 6% sales tax and $500 in fees. Both vary by state and dealer, so ask for the out-the-door price in writing.",
  "up-to": (c) => `The most a car could cost for the monthly amount you chose, at ${c.apr} APR for ${c.term} months with ${c.down} down, tax and fees included.`,
  "example-rate": () => "The rate is an average from Experian for your credit range. Lenders decide your real rate, so get a pre-approval to see yours.",
  // Car cards and listings
  price: () => "The seller's asking price. Tax, fees and any dealer add-ons come on top, so the out-the-door total is higher.",
  "current-bid": () => "This car is an auction. The price is the highest bid so far, and the final price will be higher.",
  cash: () => "Many lenders won't lend on a car this cheap, and on a small loan the fees and interest are a big share of the price. Most buyers pay cash.",
  "view-ebay": () => "Opens the seller's listing on eBay in a new tab. Carlo doesn't sell this car and hasn't checked it.",
  salvage: () => "An insurer once declared this car a total loss. It usually costs less but can be harder to insure, finance and sell later, so get an independent inspection before you buy.",
  shortlist: () => "Adds the car to your shortlist so you can compare it later. Your shortlist stays on this device unless you sign in.",
  example: () => "A made-up car that shows how Carlo works. The make, model and year are real, but the price, mileage and location are not.",
  // Car details
  mileage: () => "How far the car has been driven. As a rough guide, about 12,000 miles a year is average for its age.",
  title: () => "The car's legal record. \"Clean\" means it has never been declared a total loss. Salvage, rebuilt, flood or lemon titles mean it has.",
  vin: () => "The car's 17-character ID number. Use it to check recalls at nhtsa.gov/recalls and to get a history report.",
  drive: () => "Which wheels the engine powers. FWD is common and cheap to run. AWD and 4WD help in snow and mud but usually use more gas.",
  transmission: () => "How the car changes gears. Most cars are automatic. A manual has a clutch pedal and a stick shift.",
  "sold-by": () => "Whether a dealer or a private person is selling. Private sales are usually \"as is\", with no warranty and no dealer paperwork.",
  seller: () => "How other eBay buyers rated this seller. It's about the seller, not the car, so still check the car itself.",
  recalls: () => "Safety problems the maker must fix for free at a dealer for that brand. This list is for the model, so check this car's VIN to see if its fix was done.",
  stars: () => "Safety ratings from NHTSA, the US government's road safety agency. Five stars is the best rating.",
  // Actions
  "get-loan": () => "Explains how to get a pre-approval from two or three banks or credit unions, so you know your real rate before you talk to a dealer.",
  "ask-car": () => "Opens a chat with Carlo about this car. Carlo is an AI guide. He can help you check the price, plan what to ask and practice negotiating.",
  "how-loan": () => "A month-by-month picture of this loan: how much goes to interest and how fast the balance goes down.",
  "lower-payment": () => "The same loan over three lengths. Each bar shows the interest you'd pay. Longer loans have smaller payments but more interest.",
  // First-visit tour of the home page (data-tour="tour-…", in page order)
  "tour-budget": () => "Start here. Tell Carlo what you can pay each month, and he'll show used cars that fit, with the interest included.",
  "tour-cars": () => "Real used cars for sale on eBay, each with a monthly estimate. Tap a car for the details, or View on eBay to see the listing.",
  "tour-ask": () => "Stuck on something? Ask Carlo, an AI guide, about a price, a dealer's quote or what to say at the dealership.",
};

// The text for one note, filled in from the page. null when there is no note for that id.
export function noteFor(id, c) {
  const f = NOTES[id];
  return f ? f(c) : null;
}
