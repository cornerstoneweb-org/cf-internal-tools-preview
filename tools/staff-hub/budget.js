// The Budget page. Drawn inside the Staff Hub, reads only Supabase.
//
// What a person gets back is decided by RLS (db/migrations/0007_budgets.sql),
// not by this file. The one filter here is for an admin using "view as": the
// database still sees the admin, so the page narrows the rows on screen to
// what that person's access rows allow. That is a preview, never the lock.
//
// The formulas match Finance's check-in PDF, so the two always agree:
//   budget net = expense annual - income annual
//   remaining  = budget net + income received - spending
//   planned    = whole months, including the current partial month

import { getClient } from "../../shared/js/supabase.js";
import { CONFIG } from "./config.js";

const L = CONFIG.labels.budget;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (n) => USD.format(Math.round(n * 100) / 100 + 0);
const sum = (rows, f) => rows.reduce((t, r) => t + Number(f(r) ?? 0), 0);
const dateOf = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const LONG = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const SHORT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
const MON = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" });

/* ---------- data ---------- */
async function rows(table) {
  const supabase = await getClient();
  const all = [];
  for (let from = 0; ; from += 1000) {
    // Sort by the display column, then the primary key, so paging never
    // skips or repeats a row.
    let q = supabase.from(table).select("*");
    for (const col of [].concat(KEYS[table].by)) q = q.order(col);
    const { data, error } = await q.range(from, from + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) return all;
  }
}
const KEYS = {
  budget_load: { by: "through_date" }, budgets: { by: "budget_id" }, budget_access: { by: "budget_id" },
  budget_lines: { by: "id" }, budget_transactions: { by: "id" }, budget_notes: { by: "id" },
  budget_campus_income: { by: "account_code" },
  // Payroll and occupancy (Dec 1): the database shows these to Ryan and Chris
  // only; everyone else gets no rows.
  budget_fixed_costs: { by: ["category", "bucket", "location_code"] },
  // Rental income by renter (Dec 3): same people as that campus's income.
  budget_rental_detail: { by: ["renter", "location_code", "month"] },
  // Interest, investment and asset-sale income (Dec 3): Ryan and Chris only.
  budget_other_income: { by: "account_code" },
};

// Demo mode (Nov 10): the preview site and localhost never show real money.
// Budgets, access and line names are real, so each person sees their own
// view, but every amount is a made-up round number and every transaction is
// a sample. Real transactions and notes are not even fetched. Nothing is
// written back: live reads the same database untouched.
// Nov 10 (Ryan): localhost shows real numbers for design work; only the
// hosted preview site stays on placeholders.
// Dec 7 (Ryan): the preview site shows real numbers too, a true preview of
// live. Demo mode is off everywhere; the code stays for design sessions.
export const DEMO = false;

let cache = null;   // one fetch per page load; a new file means a refresh
function load() {
  const skip = DEMO ? ["budget_transactions", "budget_notes"] : [];
  cache ??= Promise.all(Object.keys(KEYS).map((t) => skip.includes(t) ? [] : rows(t))).then(([load, budgets, access, lines, txns, notes, campus, fixed, rental, other]) => {
    const d = { load: load[0] ?? null, budgets, access, lines, txns, notes, campus, fixed, rental, other };
    return DEMO && d.load ? demoData(d) : d;
  });
  cache.catch(() => { cache = null; });
  return cache;
}

/* ---------- demo numbers ---------- */
// A steady hash so the same line gets the same fake numbers on every load.
function hash(str) {
  let h = 2166136261;
  for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const pick = (list, key) => list[hash(key) % list.length];
const PAYEES = ["Sample vendor", "Demo supplier", "Example store", "Test company", "Placeholder Co."];

function demoData(d) {
  const months = monthsList(d.load);
  const n = Math.min(monthsIn(d.load), 12);
  const lastDay = Math.min(15, dateOf(d.load.through_date).getDate());
  const lines = d.lines.map((l) => {
    const key = `${l.budget_id}|${l.class_code}|${l.account_code}`;
    const annual = l.account_type === "Income"
      ? pick([1200, 2400, 3600, 6000], key)
      : pick([1200, 1800, 2400, 3000, 4800, 6000, 9000, 12000, 18000, 24000], key);
    return { ...l, annual, monthly: Array(12).fill(annual / 12) };
  });
  const txns = [];
  let id = 1;
  for (const l of lines) {
    const kind = l.account_type === "Income" ? "income" : "expense";
    const key = `${l.budget_id}|${l.class_code}|${l.account_code}`;
    for (let m = 0; m < n; m++) {
      // Each month spends 60% to 120% of plan, in round $25 steps, split in two.
      const pct = pick([0.6, 0.8, 0.9, 1, 1, 1.1, 1.2, 0], `${key}|${m}`);
      const total = Math.round((l.annual / 12) * pct / 25) * 25;
      if (!total) continue;
      const day = m === n - 1 ? lastDay : 15;
      const parts = total >= 200 ? [Math.round(total * 0.6 / 25) * 25] : [total];
      if (parts[0] < total) parts.push(total - parts[0]);
      parts.forEach((amount, i) => txns.push({
        id: id++, budget_id: l.budget_id, kind, amount, class_code: l.class_code, class_name: l.class_name,
        account_code: l.account_code, account_name: l.account_name,
        txn_date: `${months[m].key}-${String(Math.max(1, day - i * 7)).padStart(2, "0")}`,
        payee_display: pick(PAYEES, `${key}|${m}|${i}`), memo_display: "Placeholder transaction", pending_review: false,
      }));
    }
  }
  const campus = d.campus.map((r) => {
    const key = `${r.location_code}|${r.account_code}`;
    const tithes = /tithe|offering/i.test(r.account_name ?? "");
    const annual = tithes ? pick([600000, 900000, 1200000, 1800000, 2400000], key) : pick([24000, 36000, 48000, 60000], key);
    const monthly = Array(12).fill(annual / 12);
    const received = monthly.map((v, m) => m < n ? Math.round(v * pick([0.85, 0.9, 0.95, 1, 1.05, 1.1], `${key}|${m}`) / 1000) * 1000 : 0);
    return { ...r, annual, monthly, received, note: null };
  });
  const fixed = (d.fixed ?? []).map((r) => {
    const annual = !Number(r.annual) ? 0 : r.bucket === "payroll" ? 2400000 : pick([12000, 24000, 48000, 96000], `${r.location_code}|${r.category}`);
    const monthly = Array(12).fill(annual / 12);
    const actual = monthly.map((v, m) => m < n ? Math.round((annual ? v : 1000) * pick([0.85, 0.95, 1, 1.05, 1.1], `${r.category}|${m}`) / 100) * 100 : 0);
    return { ...r, annual, monthly, actual, note: null };
  });
  // Renters keep their names, but each month's amounts are scaled to the fake
  // campus rental total for that month, so the detail still adds up.
  const rental = (d.rental ?? []).map((r) => {
    const i = months.findIndex((m) => m.key === r.month);
    const real = sum(d.rental.filter((x) => x.location_code === r.location_code && x.month === r.month), (x) => x.received);
    const fake = campus.find((c) => c.location_code === r.location_code && c.account_code === "4500")?.received[i] ?? 0;
    const k = real ? fake / real : 0;
    const round = (v) => v == null ? null : Math.round(Number(v) * k / 25) * 25;
    return { ...r, expected: round(r.expected), received: round(r.received), note: null };
  });
  const other = (d.other ?? []).map((r) => {
    const annual = Number(r.annual) ? 60000 : 0;
    const actual = Array(12).fill(0).map((_, m) => m < n ? pick([400, 500, 600], `${r.account_code}|${m}`) : 0);
    return { ...r, annual, monthly: Array(12).fill(annual / 12), actual, note: null };
  });
  return { ...d, lines, txns, notes: [], campus, fixed, rental, other };
}

/* ---------- sample budgets for anyone (demo only) ---------- */
// On the demo site, a person with no budget rows gets a made-up set so the
// tool works for everyone: area and campus pastors get their campus with
// several ministries and campus income; everyone else gets one ministry
// budget. Built in the browser per person, never saved.
const SAMPLE_LINES = [
  ["6100", "Program Supplies"], ["6110", "Food & Beverage"], ["6120", "Dues & Subscriptions"],
  ["6130", "Honorariums & Expenses"], ["6140", "Camps, Conferences & Event Fees"],
  ["6150", "Mileage & Travel"], ["6160", "Printing & Promotion"],
];
const SAMPLE_MINISTRIES = ["Worship", "Kids", "Students", "Groups", "Care", "Outreach"];
const MINISTRY_WORDS = [
  [/worship|music/i, "Worship"], [/kid|child|nursery|preschool/i, "Kids"], [/student|youth|junior|high school/i, "Students"],
  [/women/i, "Women"], [/\bmen\b|men's/i, "Men"], [/care|counsel/i, "Care"], [/outreach|mission/i, "Outreach"],
  [/production|tech|media/i, "Production"], [/guest|hospitality/i, "Guest Services"], [/group|community|adult/i, "Groups"],
  [/comm|creative|design|social/i, "Communications"], [/facilit|maintenance|custod/i, "Facilities"],
  [/\bit\b|information/i, "IT"], [/financ|account/i, "Finance"], [/next step|connect/i, "Next Steps"],
];
const CAMPUS_CODES = { LV: "01", BW: "02", WC: "03", SRV: "04", HW: "05", ON: "06", CS: "01" };

// Church-wide leaders (lead and executive pastor) who already supervise the
// real budgets also get sample budgets for every campus that has none yet,
// so the roll-up shows the whole church.
function withCampuses(d, email) {
  const have = new Set(d.budgets.map((b) => b.location_code));
  // San Ramon Valley merged into Livermore (June 2026) and Hayward is a campus
  // in name only, so neither gets demo budgets.
  const add = Object.entries(CONFIG.campuses).filter(([k]) => !["CS", "SRV", "HW"].includes(k) && !have.has(CAMPUS_CODES[k]));
  let out = d;
  for (const [k] of add) out = withSample(out, email, { campus_code: k, title: "Area Pastor" }, true);
  return out;
}

function withSample(d, email, person, extra = false) {
  if (!email || !d.load) return d;
  // Lead and executive pastor see the whole church, like Chris: supervisor of
  // every budget they can read (real data too, so Ryan's view matches Chris's).
  // On the demo site they also get sample budgets for campuses not loaded.
  if (!extra && /lead pastor|executive pastor/i.test(person?.title ?? "")) {
    const add = d.budgets.filter((b) => !d.access.some((a) => a.email === email && a.budget_id === b.budget_id))
      .map((b) => ({ email, budget_id: b.budget_id, access_type: "supervisor" }));
    const out = { ...d, access: [...d.access, ...add] };
    return DEMO ? withCampuses(out, email) : out;
  }
  if (!DEMO) return d;
  if (!extra && d.access.some((a) => a.email === email)) return d;
  const camp = person?.campus_code && CONFIG.campuses[person.campus_code] && !["CS", "SRV", "HW"].includes(person.campus_code) ? person.campus_code : "LV";
  const location_code = CAMPUS_CODES[camp] ?? "01";
  const location_name = CONFIG.campuses[camp]?.label ?? "Livermore";
  const pastor = /pastor/i.test(person?.title ?? "") && /area|campus|site|lead|executive|operations/i.test(person?.title ?? "");
  const own = MINISTRY_WORDS.find(([re]) => re.test(person?.title ?? ""))?.[1] ?? "Ministry";
  const names = pastor ? SAMPLE_MINISTRIES : [own];
  const budgets = names.map((name, i) => ({
    // Same id for everyone, so Ryan and Chris see matching numbers.
    budget_id: `demo-${location_code}-${name.toLowerCase().replace(/[^a-z]+/g, "-")}`,
    budget_name: `${location_name} ${name}`, location_code, location_name,
  }));
  const access = budgets.map((b) => ({ email, budget_id: b.budget_id, access_type: pastor ? "supervisor" : "owner" }));
  const lines = budgets.flatMap((b, i) => SAMPLE_LINES
    .filter((_, j) => (hash(`${b.budget_id}|${j}`) % 5) !== 0 || j < 3)
    .map(([account_code, account_name]) => ({
      budget_id: b.budget_id, class_code: String(100 + i), class_name: names[i],
      account_code, account_name, account_type: "Expense", annual: 0, monthly: Array(12).fill(0),
    })));
  const campus = pastor ? [["4000", "Tithes & Offerings"], ["4500", "Rental Income"]].map(([account_code, account_name]) =>
    ({ location_code, location_name, account_code, account_name, annual: 0, monthly: Array(12).fill(0), received: Array(12).fill(0), note: null })) : [];
  const fake = demoData({ load: d.load, budgets, access, lines, txns: [], notes: [], campus });
  fake.txns.forEach((t) => { t.id = `s${t.id}`; });
  return {
    ...d,
    budgets: [...d.budgets, ...budgets], access: [...d.access, ...access], lines: [...d.lines, ...fake.lines],
    txns: [...d.txns, ...fake.txns], campus: [...d.campus.filter((c) => !pastor || c.location_code !== location_code), ...fake.campus],
  };
}

/* ---------- numbers ---------- */
// How many fiscal months the data reaches into (Sep = 1).
function monthsIn(about) {
  const a = dateOf(about.period_start), b = dateOf(about.through_date);
  return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1;
}
// The books-closed date: the earlier of the load's through_date and Finance's
// booksClosedThrough (config.js). Without the setting, through_date is used.
// ISO dates, so comparing the strings is enough.
function closedDate(about) {
  const c = closedSetting();
  return c && c < about.through_date ? c : about.through_date;
}
// booksClosedThrough is typed by hand each month, so only a real YYYY-MM-DD
// that is a month's last day counts (Ryan, Dec 8). Anything else is ignored,
// with one console warning, and through_date is used instead.
let warnedClosed = false;
function closedSetting() {
  const c = L.booksClosedThrough;
  if (!c) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(c);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] === new Date(+m[1], +m[2], 0).getDate()) return c;
  if (!warnedClosed) console.warn(`[budget] booksClosedThrough "${c}" in config.js isn't a month's last day written as YYYY-MM-DD (like 2026-10-31). Ignoring it and using the load's through date.`);
  warnedClosed = true;
  return null;
}
// How many whole fiscal months are closed (Sep = 1). A closed date that isn't
// a month's last day leaves that month out.
function closedMonths(about) {
  const through_date = closedDate(about);
  const c = dateOf(through_date);
  const ended = new Date(c.getFullYear(), c.getMonth(), c.getDate() + 1).getDate() === 1;
  return Math.max(0, Math.min(monthsIn({ ...about, through_date }) - (ended ? 0 : 1), 12));
}
// One date for every Budget page (Ryan, Dec 7): the data as of the
// books-closed date. Transactions after it are dropped, and the load's
// through_date becomes the closed date, so totals, progress bars, periods,
// "planned by now", headers and transaction lists all stop there. Full-year
// plans are untouched. Running it twice changes nothing.
function upToClosed(d) {
  if (!d.load) return d;
  const through_date = closedDate(d.load);
  return { ...d, load: { ...d.load, through_date }, txns: d.txns.filter((t) => t.txn_date <= through_date) };
}
// The twelve fiscal months, Sep to Aug.
function monthsList(about) {
  const a = dateOf(about.period_start);
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(a.getFullYear(), a.getMonth() + i, 1);
    return { i, date: d, label: MONTH.format(d), key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` };
  });
}
// A period runs from one fiscal month to another, both included. `year` means
// year to date or the full year, where "Left" is the whole year's. Any other
// range compares spending to that range's plan.
function periodOf(from, to, about) {
  const months = monthsList(about);
  const n = monthsIn(about);
  const label = from === to ? months[from].label : `${MON.format(months[from].date)} to ${MON.format(months[to].date)}`;
  return { from, to, label, keys: new Set(months.slice(from, to + 1).map((m) => m.key)),
    year: from === 0 && (to === n - 1 || to === 11), ytd: from === 0 && to === n - 1, full: from === 0 && to === 11, future: to >= n };
}
const plannedFor = (line, period) => line.monthly.slice(period.from, period.to + 1).reduce((t, v) => t + Number(v), 0);
const inPeriod = (t, period) => period.keys.has(t.txn_date.slice(0, 7));

function totals(budgetId, d) {
  const lines = d.lines.filter((l) => l.budget_id === budgetId);
  const txns = d.txns.filter((t) => t.budget_id === budgetId);
  const expense = sum(lines.filter((l) => l.account_type === "Expense"), (l) => l.annual);
  const income = sum(lines.filter((l) => l.account_type === "Income"), (l) => l.annual);
  const spent = sum(txns.filter((t) => t.kind === "expense"), (t) => t.amount);
  const received = sum(txns.filter((t) => t.kind === "income"), (t) => t.amount);
  const ytd = d.load ? periodOf(0, Math.min(monthsIn(d.load), 12) - 1, d.load) : null;
  const planned = ytd ? sum(lines.filter((l) => l.account_type === "Expense"), (l) => plannedFor(l, ytd)) : 0;
  return { expense, income, net: expense - income, spent, received, planned, remaining: expense - income + received - spent };
}

// One entry per location + class + account, including spending with no budget
// line. The PDF shows those with a $0 budget, and so does this. Central budgets
// (IT, Facilities, Cornerstone Central) have the same class and account at
// several 9X locations, so location is part of the match (Finance, Nov 17).
function accounts(budgetId, kind, d) {
  const type = kind === "expense" ? "Expense" : "Income";
  const map = new Map();
  const entry = (r) => {
    const key = `${r.location_code ?? ""}|${r.class_code}|${r.account_code}`;
    if (!map.has(key)) map.set(key, { location_code: r.location_code ?? null, class_code: r.class_code, account_code: r.account_code, account_name: r.account_name,
      class_name: r.class_name ?? null, annual: 0, monthly: Array(12).fill(0), txns: [], unplanned: true });
    return map.get(key);
  };
  for (const l of d.lines.filter((x) => x.budget_id === budgetId && x.account_type === type)) {
    Object.assign(entry(l), { annual: Number(l.annual), monthly: l.monthly, class_name: l.class_name, unplanned: false });
  }
  for (const t of d.txns.filter((x) => x.budget_id === budgetId && x.kind === kind)) {
    const a = entry(t);
    a.class_name ??= t.class_name;
    a.txns.push(t);
  }
  const names = new Map(d.lines.filter((x) => x.budget_id === budgetId).map((l) => [l.class_code, l.class_name]));
  return [...map.values()]
    .map((a) => ({ ...a, class_name: a.class_name ?? names.get(a.class_code) ?? a.class_code }))
    .sort((a, b) => String(a.location_code ?? "").localeCompare(String(b.location_code ?? "")) || a.class_code.localeCompare(b.class_code) || a.account_code.localeCompare(b.account_code));
}

// Spending against plan up to the end of a fiscal month, for the progress bar.
// `to` defaults to the latest data. Plan counts whole months.
function progressFor(ids, d, to = monthsIn(d.load) - 1) {
  const months = monthsList(d.load);
  const end = months[Math.min(to, 11)];
  const lines = d.lines.filter((l) => ids.includes(l.budget_id) && l.account_type === "Expense");
  const txns = d.txns.filter((t) => ids.includes(t.budget_id) && t.kind === "expense" && t.txn_date.slice(0, 7) <= end.key);
  const label = to === monthsIn(d.load) - 1 ? SHORT.format(dateOf(d.load.through_date)) : MON.format(end.date);
  return { budget: sum(lines, (l) => l.annual), spent: sum(txns, (t) => t.amount),
    planned: sum(lines, (l) => plannedFor(l, { from: 0, to })), label };
}

/* ---------- pieces ---------- */
const head = (sub) => `<div class="page-head has-accent" style="--sec:var(--sec-guides)">
    <div><h1 class="page-title">${esc(L.title)}</h1>${sub ? `<p class="page-sub">${esc(sub)}</p>` : ""}</div>
  </div>`;
// Finance's "how current" note (config.js, howCurrent). Off when null.
const howCurrent = () => {
  const n = L.howCurrent;
  if (!n) return "";
  return `<aside class="bg-current" role="note"><b>${esc(n.title)}</b>
    <ul>${(n.lines || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></aside>`;
};
const stat = (k, v, note, cls = "") => `<div class="bg-stat ${cls}"><span>${esc(k)}</span><b>${esc(v)}</b>${note ? `<small>${esc(note)}</small>` : ""}</div>`;

// The plan tick on a big bar, with a small date label above it (Ryan, Dec 1).
const tick = (left, text) => {
  const pct = parseFloat(left);
  const edge = pct < 8 ? " is-start" : pct > 92 ? " is-end" : "";
  return `<u style="left:${left}">${text ? `<em class="bg-tick${edge}">${esc(text)}</em>` : ""}</u>`;
};

// One bar: its full length is the year's spending budget. If spending passes
// that, the scale grows so the fill never runs off the end.
function progressBar({ budget, spent, planned, label }) {
  const scale = Math.max(budget, spent, 1);
  const at = (n) => `${Math.max(0, Math.min(100, (n / scale) * 100)).toFixed(1)}%`;
  return `<div class="bg-bar" role="img" aria-label="${esc(L.barLabel(money(spent), money(planned), money(budget)))}">
      <i class="${spent > budget ? "is-over" : ""}" style="width:${at(spent)}"></i>
      ${tick(at(planned), label)}
      ${spent > budget ? `<s style="left:${at(budget)}"></s>` : ""}
    </div>
    <ul class="bg-bar-key">
      <li><i></i>${esc(L.barSpent(money(spent), label))}</li>
      <li><u></u>${esc(L.barPlanned(money(planned), label))}</li>
      <li>${esc(L.barBudget(money(budget)))}</li>
    </ul>`;
}

// Monthly totals only. Received is compared to plan through the last full
// month, because a partial month against a full month's plan looks behind.
// Giving for a set of campus income rows, compared through the last full
// month (same rule as the Campus income card).
function givingFor(rows, d) {
  const full = closedMonths(d.load);
  const months = monthsList(d.load);
  return {
    got: sum(rows, (r) => r.received.slice(0, full).reduce((t, v) => t + Number(v), 0)),
    plan: sum(rows, (r) => r.monthly.slice(0, full).reduce((t, v) => t + Number(v), 0)),
    annual: sum(rows, (r) => r.annual),
    label: full ? MON.format(months[full - 1].date) : "",
    tick: full ? SHORT.format(new Date(months[full - 1].date.getFullYear(), months[full - 1].date.getMonth() + 1, 0)) : "",
  };
}

// A labeled small bar: full length is the year, fill is actual, tick is plan.
// `overBad` turns the fill orange past the year (spending), not for giving.
function labeledBar(kind, actual, plan, year, line, overBad) {
  const scale = Math.max(year, actual, 1);
  const at = (n) => `${Math.max(0, Math.min(100, (n / scale) * 100)).toFixed(1)}%`;
  return `<div class="bg-lbar"><span class="bg-lbar-k">${esc(kind)}</span>
      <span class="bg-mini${overBad ? "" : " bg-mini-in"}" role="img" aria-label="${esc(`${kind}: ${line}`)}">
        <i class="${overBad && actual > year ? "is-over" : ""}" style="width:${at(actual)}"></i>${year > 0 ? `<u style="left:${at(plan)}"></u>` : ""}</span>
      <small>${esc(line)}</small></div>`;
}

// Gap between received and plan, green ahead and orange behind.
const diffText = (n) => {
  const cls = Math.round(n) === 0 ? "" : n > 0 ? "is-ahead" : "is-behind";
  return `<span class="bg-diff ${cls}">${n > 0 ? "+" : n < 0 ? "−" : ""}${esc(money(Math.abs(n)))}</span>`;
};

// Rental income by renter (Ryan, Dec 3): expected against billed for the
// closed months, so an area pastor can see who was billed short or late.
// Also shown under each place in Ryan and Chris's scoreboard (Dec 7).
function renterTable(loc, d) {
  const months = monthsList(d.load);
  const mShort = new Intl.DateTimeFormat("en-US", { month: "short" });
  const closed = new Set(months.slice(0, closedMonths(d.load)).map((m) => m.key));
  const list = (d.rental ?? []).filter((r) => r.location_code === loc && closed.has(r.month));
  if (!list.length) return "";
  const by = new Map();
  for (const r of list) {
    const x = by.get(r.renter) ?? { exp: 0, got: 0, unknown: false, notes: new Set() };
    if (r.expected == null) x.unknown = true; else x.exp += Number(r.expected);
    x.got += Number(r.received);
    if (r.note) x.notes.add(r.note);
    by.set(r.renter, x);
  }
  const span = [...closed].filter((k) => list.some((r) => r.month === k))
    .map((k) => mShort.format(months.find((m) => m.key === k).date));
  return `<div class="bg-c-sub bg-rent"><p class="bg-rent-h">${esc(L.rentHeading(span.join(span.length > 2 ? ", " : " and ")))}</p>
    <table class="bg-c-months">
    <thead><tr><th scope="col">${esc(L.rentRenter)}</th><th scope="col">${esc(L.rentExpected)}</th>
      <th scope="col">${esc(L.rentBilled)}</th><th scope="col">${esc(L.campusDiff)}</th></tr></thead>
    <tbody>${[...by.entries()].sort((a, b) => b[1].got - a[1].got).map(([name, x]) => `<tr>
      <th scope="row">${esc(name)}${x.notes.size ? `<small>${esc([...x.notes].join("; "))}</small>` : ""}</th>
      <td data-k="${esc(L.rentExpected)}">${x.unknown ? "—" : esc(money(x.exp))}</td><td data-k="${esc(L.rentBilled)}">${esc(money(x.got))}</td>
      <td data-k="${esc(L.campusDiff)}">${x.unknown ? "" : diffText(x.got - x.exp)}</td></tr>`).join("")}</tbody></table>
    <p class="bg-c-later">${esc(L.rentNote)}</p></div>`;
}

function campusIncome(rows, d) {
  if (!rows.length) return "";
  // Closed months only (booksClosedThrough). "This month so far" shows only
  // when the closed date falls mid-month, never for a month whose books are
  // still open after a closed month-end.
  const full = closedMonths(d.load);
  const closedOn = dateOf(closedDate(d.load));
  const monthEnded = new Date(closedOn.getFullYear(), closedOn.getMonth(), closedOn.getDate() + 1).getDate() === 1 || full >= 12;
  const months = monthsList(d.load);
  const recvLabel = full ? L.campusReceived(MON.format(months[full - 1].date)) : L.campusNoFull;
  // Each row's numbers: received and plan through the last full month, the
  // gap between them, the year's plan, and this month so far.
  const figures = (list) => {
    const got = sum(list, (r) => r.received.slice(0, full).reduce((t, v) => t + Number(v), 0));
    const plan = sum(list, (r) => r.monthly.slice(0, full).reduce((t, v) => t + Number(v), 0));
    const annual = sum(list, (r) => r.annual);
    const partial = monthEnded ? null : sum(list, (r) => r.received[full] ?? 0);
    return { got, plan, annual, partial, diff: got - plan };
  };
  // Income bar: full length is the year's plan, fill is received, tick is
  // the plan so far. Coming in above plan is good news, so no orange here.
  const bar = (f) => {
    const scale = Math.max(f.annual, f.got, 1);
    const at = (n) => `${Math.max(0, Math.min(100, (n / scale) * 100)).toFixed(1)}%`;
    return `<span class="bg-mini bg-mini-in" role="img" aria-label="${esc(L.campusBarLabel(money(f.got), money(f.plan), money(f.annual)))}">
        <i style="width:${at(f.got)}"></i>${f.annual > 0 ? `<u style="left:${at(f.plan)}"></u>` : ""}</span>`;
  };
  const nums = (f) => `
      <span class="bg-num" data-k="${esc(recvLabel)}">${esc(money(f.got))}</span>
      <span class="bg-num" data-k="${esc(L.campusPlanned)}">${esc(money(f.plan))}</span>
      <span class="bg-num" data-k="${esc(L.campusDiff)}">${diffText(f.diff)}</span>
      <span class="bg-num" data-k="${esc(L.campusYear)}">${esc(money(f.annual))}</span>`;
  const soFar = (f) => f.partial === null ? "" : `<small>${esc(L.campusPartial(months[full].label, money(f.partial)))}</small>`;

  // One campus (Ryan, Dec 1): tapping a line shows its closed months, one row
  // each, instead of repeating the campus name.
  const mShort = new Intl.DateTimeFormat("en-US", { month: "short" });
  const mLong = new Intl.DateTimeFormat("en-US", { month: "long" });
  const monthTable = (list) => `<div class="bg-c-sub"><table class="bg-c-months">
      <thead><tr><th scope="col">${esc(L.campusMonth)}</th><th scope="col">${esc(L.campusReceivedShort)}</th>
        <th scope="col">${esc(L.campusPlanned)}</th><th scope="col">${esc(L.campusDiff)}</th></tr></thead>
      <tbody>${months.slice(0, full).map((m) => {
        const got = sum(list, (r) => Number(r.received[m.i] ?? 0));
        const plan = sum(list, (r) => Number(r.monthly[m.i] ?? 0));
        return `<tr><th scope="row">${esc(mShort.format(m.date))}</th><td>${esc(money(got))}</td><td>${esc(money(plan))}</td><td>${diffText(got - plan)}</td></tr>`;
      }).join("")}</tbody></table>
      ${full < 12 ? `<p class="bg-c-later">${esc(full ? L.campusLater(mLong.format(months[full].date)) : L.campusNoneClosed)}</p>` : ""}</div>`;

  const renters = (loc) => renterTable(loc, d);

  const accounts = [...new Map(rows.map((r) => [r.account_code, r.account_name])).entries()];
  return `<section class="dcard"><div class="dcard-h"><h2>${esc(L.campusHeading)}</h2></div>
    <div class="bg-c-cols" aria-hidden="true"><span></span><span>${esc(recvLabel)}</span><span>${esc(L.campusPlanned)}</span>
      <span>${esc(L.campusDiff)}</span><span>${esc(L.campusYear)}</span></div>
    ${accounts.map(([code, name]) => {
      const list = rows.filter((r) => r.account_code === code)
        .sort((a, b) => a.location_code.localeCompare(b.location_code));
      const f = figures(list);
      return `<details class="bg-c-acct">
        <summary class="bg-c-row">
          <span class="bg-c-name"><b>${esc(name)}</b>${bar(f)}${soFar(f)}</span>${nums(f)}
        </summary>
        ${new Set(list.map((r) => r.location_code)).size === 1
          ? monthTable(list) + (code === "4500" ? renters(list[0].location_code) : "")
          : `<div class="bg-c-sub">${list.map((r) => {
          const c = figures([r]);
          const rent = code === "4500" ? renters(r.location_code) : "";
          const row = `<span class="bg-c-name"><b>${esc(r.location_name)}</b>${bar(c)}${soFar(c)}</span>${nums(c)}`;
          return rent
            ? `<details class="bg-c-loc"><summary class="bg-c-row">${row}</summary>${r.note ? `<p class="bg-note">${esc(r.note)}</p>` : ""}${rent}</details>`
            : `<div class="bg-c-row">${row}
            ${r.note ? `<p class="bg-note">${esc(r.note)}</p>` : ""}
          </div>`;
        }).join("")}</div>`}
      </details>`;
    }).join("")}
    <p class="bg-hint">${esc(L.campusNote)}</p>
  </section>`;
}

// Small per-line bars (Nov 10): each person turns them on or off, and the
// choice is remembered on this device only.
const BARS_KEY = "cf-budget-bars";
let showBars = (() => { try { return localStorage.getItem(BARS_KEY) === "1"; } catch { return false; } })();

// A small copy of the top bar for one line: the line's year budget is the
// full length, the fill is spending and the tick is the plan, both counted
// from the start of the year to the end of the period shown (like the top bar).
function miniBar(a, period) {
  const endKey = [...period.keys].at(-1);
  const spent = sum(a.txns.filter((t) => t.txn_date.slice(0, 7) <= endKey), (t) => t.amount);
  const planned = plannedFor(a, { from: 0, to: period.to });
  const budget = a.annual;
  const scale = Math.max(budget, spent, 1);
  const at = (n) => `${Math.max(0, Math.min(100, (n / scale) * 100)).toFixed(1)}%`;
  return `<span class="bg-mini" role="img" aria-label="${esc(L.barLabel(money(spent), money(planned), money(budget)))}">
      <i class="${spent > budget ? "is-over" : ""}" style="width:${at(spent)}"></i>
      ${budget > 0 ? `<u style="left:${at(planned)}"></u>` : ""}
      ${spent > budget && budget > 0 ? `<s style="left:${at(budget)}"></s>` : ""}
    </span>`;
}

function leftText(left) {
  return left < 0 ? `<span class="bg-over">${esc(L.over(money(-left)))}</span>` : esc(money(left));
}

function txnList(txns, period) {
  const shown = txns.filter((t) => inPeriod(t, period)).sort((a, b) => a.txn_date.localeCompare(b.txn_date));
  if (!shown.length) return `<p class="bg-none">${esc(period.year ? L.noneYet : L.noneInPeriod)}</p>`;
  return `<ul class="bg-txns">${shown.map((t) => `<li>
      <span class="bg-t-date">${esc(SHORT.format(dateOf(t.txn_date)))}</span>
      <span class="bg-t-main"><b>${esc(t.payee_display ?? L.noPayee)}</b>${t.memo_display ? `<span>${esc(t.memo_display)}</span>` : ""}${t.pending_review ? `<em>${esc(L.underReview)}</em>` : ""}</span>
      <span class="bg-t-amt">${esc(money(t.amount))}</span>
    </li>`).join("")}</ul>`;
}

function accountRow(a, period, kind) {
  const actual = sum(a.txns.filter((t) => inPeriod(t, period)), (t) => t.amount);
  const year = sum(a.txns, (t) => t.amount);
  // "Left" compares like with like: the full year, or the month being shown.
  const left = period.year ? a.annual - year : plannedFor(a, period) - actual;
  return `<details class="bg-acct">
    <summary>
      <span class="bg-a-name"><b>${esc(a.account_name ?? a.account_code)}</b>${kind === "income" ? `<small>${esc(a.class_name)}</small>` : ""}${a.unplanned ? `<em>${esc(L.notInBudget)}</em>` : ""}${showBars && kind === "expense" ? miniBar(a, period) : ""}</span>
      <span class="bg-num" data-k="${esc(L.colBudget)}">${esc(money(a.annual))}</span>
      <span class="bg-num bg-opt" data-k="${esc(L.colPlanned)}">${esc(money(plannedFor(a, period)))}</span>
      <span class="bg-num" data-k="${esc(kind === "expense" ? L.colSpent : L.colReceived)}">${esc(money(actual))}</span>
      <span class="bg-num" data-k="${esc(lastCol(kind, period))}">${kind === "expense" ? leftText(left) : esc(money(left))}</span>
    </summary>
    ${txnList(a.txns, period)}
  </details>`;
}

const lastCol = (kind, period) => {
  if (period.year) return kind === "expense" ? L.colLeft : L.colToGo;
  if (period.from === period.to) return kind === "expense" ? L.colLeftMonth : L.colToGoMonth;
  return kind === "expense" ? L.colLeftRange : L.colToGoRange;
};

function columns(kind, period) {
  return `<div class="bg-cols" aria-hidden="true"><span></span><span>${esc(L.colBudget)}</span><span class="bg-opt">${esc(L.colPlanned)}</span>
    <span>${esc(kind === "expense" ? L.colSpent : L.colReceived)}</span><span>${esc(lastCol(kind, period))}</span></div>`;
}

function classGroups(list, period) {
  const several = new Set(list.map((a) => a.location_code)).size > 1;
  const groupOf = (a) => `${a.location_code ?? ""}|${a.class_code}`;
  const classes = [...new Set(list.map(groupOf))];
  return classes.map((c) => {
    const inClass = list.filter((a) => groupOf(a) === c);
    const name = several ? L.atLocation(inClass[0].class_name, inClass[0].location_code) : inClass[0].class_name;
    const spent = sum(inClass.flatMap((a) => a.txns).filter((t) => inPeriod(t, period)), (t) => t.amount);
    return `<section class="bg-class"><h3><span>${esc(name)}</span><small>${esc(L.spentShort(money(spent)))}</small></h3>
      ${inClass.map((a) => accountRow(a, period, "expense")).join("")}</section>`;
  }).join("");
}

function detail(budget, d, period, multi) {
  const t = totals(budget.budget_id, d);
  const months = monthsList(d.load);
  const through = SHORT.format(dateOf(closedDate(d.load)));
  const notes = d.notes.filter((x) => x.budget_id === budget.budget_id);
  const income = accounts(budget.budget_id, "income", d);
  const spentPeriod = sum(d.txns.filter((x) => x.budget_id === budget.budget_id && x.kind === "expense" && inPeriod(x, period)), (x) => x.amount);
  const option = (m, on) => `<option value="${m.i}"${on ? " selected" : ""}>${esc(m.label)}</option>`;
  return `${multi ? `<a class="back-link" href="#/budget">← ${esc(L.back)}</a>` : ""}
    ${head(L.through(budget.budget_name, LONG.format(dateOf(closedDate(d.load)))))}
    ${howCurrent()}
    <section class="dcard bg-summary">
      <div class="bg-stats">
        ${stat(L.remaining, money(t.remaining), L.remainingNote, t.remaining < 0 ? "is-over" : "is-main")}
        ${stat(L.budgetNet, money(t.net), L.budgetNetNote(money(t.expense), money(t.income)))}
        ${stat(L.spending, money(t.spent), L.spendingNote(money(t.planned)))}
        ${stat(L.received, money(t.received), L.receivedNote(money(t.income)))}
      </div>
      ${progressBar(progressFor([budget.budget_id], d, period.to))}
    </section>

    <section class="dcard">
      <div class="dcard-h"><h2>${esc(L.spendingHeading)}</h2>
        <button type="button" class="chip bg-bars-toggle${showBars ? " is-on" : ""}" data-bars aria-pressed="${showBars}">${esc(L.showBars)}</button></div>
      <div class="bg-range">
        <div class="bg-presets" role="group" aria-label="${esc(L.period)}">
          <button type="button" class="chip${period.ytd ? " is-on" : ""}" data-range="ytd" aria-pressed="${period.ytd}">${esc(L.yearToDate)}</button>
          <button type="button" class="chip${period.full ? " is-on" : ""}" data-range="full" aria-pressed="${period.full}">${esc(L.fullYear)}</button>
        </div>
        <label><span>${esc(L.from)}</span><select id="bg-from">${months.map((m) => option(m, m.i === period.from)).join("")}</select></label>
        <label><span>${esc(L.to)}</span><select id="bg-to">${months.map((m) => option(m, m.i === period.to)).join("")}</select></label>
      </div>
      ${period.ytd ? "" : `<p class="bg-period-note">${esc(L.periodNote(period.label, money(spentPeriod)))}${period.future ? ` ${esc(L.futureNote(through))}` : ""}</p>`}
      ${columns("expense", period)}
      ${classGroups(accounts(budget.budget_id, "expense", d), period)}
      <p class="bg-hint">${esc(L.hint)}</p>
    </section>

    ${income.length || notes.length ? `<section class="dcard">
      <div class="dcard-h"><h2>${esc(L.incomeHeading)}</h2></div>
      ${notes.map((x) => `<p class="bg-note"><b>${esc(L.openQuestion)}</b> ${esc(x.note)}</p>`).join("")}
      ${income.length ? columns("income", period) + income.map((a) => accountRow(a, period, "income")).join("") : ""}
    </section>` : ""}`;
}

/* ---------- Ryan and Chris: every dollar (Dec 3, option A) ---------- */
// Three numbers (money in, money out, left over), the biggest gaps from plan,
// then In and Out lists that open on tap. Capital and debt sits below and is
// not in "left over". Everything compares closed months only. Payroll,
// buildings and capital come from budget_fixed_costs, which the database
// shows to Ryan and Chris only. Area vs Central is by location_code (90).
// The unit is picked after rounding, so 999,700 reads $1.00M, not $1000K.
const KFMT = (n) => {
  const a = Math.abs(n);
  const v = Math.round(a) < 1e3 ? `${Math.round(a)}`
    : Number((a / 1e3).toFixed(1)) < 10 ? `${(a / 1e3).toFixed(1)}K`
    : Math.round(a / 1e3) < 1e3 ? `${Math.round(a / 1e3)}K`
    : `${(a / 1e6).toFixed(2)}M`;
  return `${n < 0 ? "−" : ""}$${v}`;
};
function scoreboard(allBudgets, campusAll, d) {
  const S = L.score;
  // Closed months only, for every figure (Finance, Dec 7): actuals, plan and
  // transactions all stop at the books-closed date (booksClosedThrough), even
  // when the load has later spending. `full` is the count of closed months
  // (Sep = 1); `last` is the last closed month's key, like "2026-10".
  const full = closedMonths(d.load);
  const closed = closedDate(d.load);
  const last = full ? monthsList(d.load)[full - 1].key : "";
  const inClosed = (t) => t.txn_date <= closed && t.txn_date.slice(0, 7) <= last;
  const planClosed = (l) => plannedFor(l, { from: 0, to: full - 1 });
  const upTo = (arr, k) => arr.slice(0, k).reduce((t, v) => t + Number(v), 0);
  // a = actual, p = plan so far, y = year's plan, notes = Finance's notes on
  // payroll, building and other-income rows (from the database).
  const fig = (a, p, y, notes = []) => ({ a, p, y, notes });
  const addF = (list) => fig(sum(list, (f) => f.a), sum(list, (f) => f.p), sum(list, (f) => f.y),
    [...new Set(list.flatMap((f) => f.notes ?? []))]);
  const placeName = new Map(allBudgets.map((b) => [b.location_code, b.location_name]));
  campusAll.forEach((r) => placeName.set(r.location_code, r.location_name));
  const byPlace = (m) => [...m.entries()].sort((x, y) => x[0].localeCompare(y[0]))
    .map(([code, f]) => ({ name: placeName.get(code) ?? code, code, ...f }));
  const group = (list, keyOf, figOf) => {
    const m = new Map();
    for (const x of list) { const k = keyOf(x); m.set(k, addF([m.get(k) ?? fig(0, 0, 0), figOf(x)])); }
    return m;
  };

  // Money in: giving and rent from Campus_Income (closed months), program
  // income from the budgets' own income lines.
  const campusLines = (acct) => byPlace(group(campusAll.filter((r) => r.account_code === acct), (r) => r.location_code,
    (r) => fig(upTo(r.received, full), upTo(r.monthly, full), Number(r.annual))));
  const budgetIncome = (b) => {
    const lines = d.lines.filter((l) => l.budget_id === b.budget_id && l.account_type === "Income");
    // Skip gifts already inside Campus_Income (Finance, Dec 3), or they count twice.
    const got = sum(d.txns.filter((t) => t.budget_id === b.budget_id && t.kind === "income" && !t.counted_in_campus_income && inClosed(t)), (t) => t.amount);
    return fig(got, sum(lines, planClosed), sum(lines, (l) => l.annual));
  };
  const spendOf = (b) => {
    const lines = d.lines.filter((l) => l.budget_id === b.budget_id && l.account_type === "Expense");
    const spent = sum(d.txns.filter((t) => t.budget_id === b.budget_id && t.kind === "expense" && inClosed(t)), (t) => t.amount);
    return fig(spent, sum(lines, planClosed), sum(lines, (l) => l.annual));
  };
  const fixed = (k) => (d.fixed ?? []).filter((r) => r.bucket === k);
  const fixedFig = (r) => fig(upTo(r.actual, full), upTo(r.monthly, full), Number(r.annual), r.note ? [r.note] : []);
  const nonZero = (list) => list.filter((x) => Math.round(x.a) || Math.round(x.y));

  const area = allBudgets.filter((b) => b.location_code !== "90");
  const central = allBudgets.filter((b) => b.location_code === "90");
  const areaOut = group(area, (b) => b.location_code, spendOf);
  for (const r of fixed("area_operating")) areaOut.set(r.location_code, addF([areaOut.get(r.location_code) ?? fig(0, 0, 0), fixedFig(r)]));
  const centralOut = [...central.map((b) => ({ name: b.budget_name.replace(/^Central Services\s+/, ""), ...spendOf(b) })),
    ...fixed("central_operating").map((r) => ({ name: `${S.notInBudget} · ${r.category}`, ...fixedFig(r) }))]
    .sort((x, y) => y.a - x.a);
  const byCategory = (rows) => [...group(rows, (r) => r.category, fixedFig).entries()]
    .map(([name, f]) => ({ name, ...f })).sort((x, y) => y.a - x.a);

  const mk = (name, kids, inc, more) => ({ name, inc, more, kids: nonZero(kids), ...addF(kids) });
  const IN = [
    mk(S.giving, campusLines("4000"), true),
    // Rental income opens to each place's renters (Dec 7), the same table
    // area pastors see in their campus income card.
    mk(S.rental, campusLines("4500"), true, (k) => renterTable(k.code, d)),
    mk(S.ministryIncome, byPlace(group(allBudgets, (b) => b.location_code, budgetIncome)), true),
    mk(S.otherIncome, (d.other ?? []).map((r) => ({ name: r.account_name, ...fixedFig(r) })).sort((x, y) => y.a - x.a), true),
  ].filter((x) => x.a || x.y);
  const OUT = [
    mk(S.area, byPlace(areaOut), false),
    mk(S.central, centralOut, false),
    mk(S.payroll, [{ name: S.payrollOne, ...addF(fixed("payroll").map(fixedFig)) }], false),
    mk(S.occupancy, byCategory(fixed("occupancy")), false),
  ];
  const cap = byCategory(fixed("capital_debt"));
  const tIn = addF(IN), tOut = addF(OUT), left = fig(tIn.a - tOut.a, tIn.p - tOut.p, tIn.y - tOut.y);
  const capA = sum(cap, (c) => c.a);

  const vs = (f, inc) => {
    const diff = f.a - f.p;
    if (!f.p && !f.y) return `<span class="sb-muted">${esc(S.notBudgeted)}</span>`;
    if (Math.abs(diff) < 1000) return `<span class="sb-muted">${esc(S.onPlan)}</span>`;
    const good = inc ? diff > 0 : diff < 0;
    return `<span class="${good ? "sb-good" : "sb-bad"}">${esc(S.diff(KFMT(Math.abs(diff)), diff > 0, inc))}</span>`;
  };
  const amt = (v) => `<span class="sb-n" title="${esc(money(v))}">${esc(KFMT(v))}</span>`;
  const bar = (f, inc) => {
    const scale = Math.max(f.y, f.a, 1);
    const at = (v) => `${Math.max(0, Math.min(100, (v / scale) * 100)).toFixed(1)}%`;
    return `<span class="bg-mini${inc ? " bg-mini-in" : ""}" aria-hidden="true"><i class="${!inc && f.a > f.y ? "is-over" : ""}" style="width:${at(f.a)}"></i>${f.y ? `<u style="left:${at(f.p)}"></u>` : ""}</span>`;
  };
  // Finance's notes ("one-time gain on sale") sit small under the line.
  const notesOf = (k) => k.notes?.length ? `<small class="sb-kid-note">${esc(k.notes.join("; "))}</small>` : "";
  const kid = (k, x) => {
    const left = `<span>${esc(k.name)}${notesOf(k)}</span>`;
    const right = `<span>${amt(k.a)} · ${vs(k, x.inc)}</span>`;
    const more = x.more && k.code ? x.more(k) : "";
    return more ? `<li class="sb-kid-more"><details><summary>${left}${right}</summary>${more}</details></li>` : `<li>${left}${right}</li>`;
  };
  const row = (x) => `<details class="sb-row">
      <summary><span class="sb-name">${esc(x.name)}</span>${amt(x.a)}${bar(x, x.inc)}
        <span class="sb-sub"><span>${esc(S.planSoFar(KFMT(x.p), KFMT(x.y)))}</span>${vs(x, x.inc)}</span></summary>
      <ul>${x.kids.map((k) => kid(k, x)).join("")}</ul>
    </details>`;
  const tile = (k, f, inc, cls = "") => `<div class="sb-tile ${cls}"><span class="sb-k">${esc(k)}</span>
      <b title="${esc(money(f.a))}">${esc(KFMT(f.a))}</b><span class="sb-p">${esc(S.plan(KFMT(f.p)))} · ${vs(f, inc)}</span></div>`;
  const looks = [...IN, ...OUT].filter((x) => x.p && Math.abs(x.a - x.p) >= 1000)
    .sort((x, y) => Math.abs(y.a - y.p) - Math.abs(x.a - x.p)).slice(0, 3);

  return `<section class="sb" aria-label="${esc(S.heading)}">
    <div class="sb-tiles">${tile(S.moneyIn, tIn, true)}${tile(S.moneyOut, tOut, false)}${tile(S.leftOver, left, true, "sb-net")}</div>
    ${looks.length ? `<div class="sb-look"><span>${esc(S.worthALook)}</span>${looks.map((x) =>
      `<span><b>${esc(x.name)}</b> ${esc(S.diff(KFMT(Math.abs(x.a - x.p)), x.a > x.p, x.inc))}</span>`).join("")}</div>` : ""}
    <div class="sb-two">
      <section class="dcard sb-list"><h2><span>${esc(S.in)}</span>${amt(tIn.a)}</h2>${IN.map(row).join("")}</section>
      <section class="dcard sb-list"><h2><span>${esc(S.out)}</span>${amt(tOut.a)}</h2>${OUT.map(row).join("")}</section>
    </div>
    ${cap.length ? `<details class="dcard sb-cap"><summary><span class="sb-cap-h"><b>${esc(S.capital)}</b> <span class="sb-muted">${esc(S.capitalWhat)}</span></span>
        <span class="sb-cap-a">${amt(capA)} ${esc(S.outWord)}</span>
        <span class="sb-after">${esc(S.after)} <b class="${left.a - capA < 0 ? "sb-bad" : "sb-good"}" title="${esc(money(left.a - capA))}">${esc(KFMT(left.a - capA))}</b> <span class="sb-muted">${esc(S.afterHow(KFMT(left.a), KFMT(capA)))}</span></span></summary>
      <ul>${cap.map((k) => `<li><span>${esc(k.name)}${notesOf(k)}</span><span>${amt(k.a)}${k.y ? ` · ${vs(k, false)}` : ""}</span></li>`).join("")}</ul>
      <p class="sb-note">${esc(S.capitalNote)}</p></details>` : ""}
    <p class="sb-note">${esc(S.note)}</p>
  </section>`;
}

function overview(allBudgets, access, d, email, campus, churchWide = false, admin = false, viewing = false) {
  // Central Services and Online (visibility ryan_chris) never count with the
  // campus ministries; they get their own group below (Finance, Nov 17).
  // Someone given one of these by name (Dennis, IT: Dec 2) sees it as a normal
  // budget of their own, without the "only you and Chris" group.
  const apartView = churchWide || admin;
  const restricted = apartView ? allBudgets.filter((b) => b.visibility === "ryan_chris") : [];
  const budgets = apartView ? allBudgets.filter((b) => b.visibility !== "ryan_chris") : allBudgets;
  const restrictedCodes = new Set(restricted.map((b) => b.location_code).filter((c) => !budgets.some((b) => b.location_code === c)));
  // Finance's rule: one supervisor row earns a roll-up, and it then adds every
  // budget they own or supervise. Viewer rows show in the list but never count.
  const mine = access.filter((a) => a.email === email && a.access_type !== "viewer");
  const supervises = admin || mine.some((a) => a.access_type === "supervisor");
  const counted = !supervises ? [] : admin ? budgets : budgets.filter((b) => mine.some((a) => a.budget_id === b.budget_id));
  const roll = counted.map((b) => totals(b.budget_id, d));
  const locations = [...new Map(budgets.map((b) => [b.location_code, b.location_name])).entries()]
    .sort((a, b) => a[0].localeCompare(b[0]));
  churchWide ||= admin;
  const campusAll = campus;
  const otherCampus = campus.filter((c) => restrictedCodes.has(c.location_code));
  campus = campus.filter((c) => !restrictedCodes.has(c.location_code));
  // Church-wide leaders always get the All Cornerstone layout, even while only
  // one campus has data loaded.
  const many = locations.length > 1 || churchWide;
  const give = givingFor(campus, d);
  const spendLine = (p) => L.rollSpend(money(p.spent), money(p.planned), money(p.budget));
  const giveLine = (g) => L.rollGive(money(g.got), g.label, money(g.plan), money(g.annual));

  // Top for church-wide leaders (Nov 10, Ryan): just two answers. Giving
  // actual vs planned, spending actual vs planned, each with its bar.
  const pAll = progressFor(counted.map((b) => b.budget_id), d);
  const big = (kind, actual, plan, year, goodWhenOver, note, includes = "", tickText = "") => {
    const diff = actual - plan;
    const good = goodWhenOver ? diff >= 0 : diff <= 0;
    const scale = Math.max(year, actual, 1);
    const at = (n) => `${Math.max(0, Math.min(100, (n / scale) * 100)).toFixed(1)}%`;
    return `<div class="bg-big">
        <span class="bg-big-k">${esc(kind)}</span>
        <b>${esc(money(actual))}</b>
        <span class="bg-big-sub">${esc(L.bigPlanned(money(plan)))} <em class="${good ? "is-ahead" : "is-behind"}">${esc(L.bigDiff(money(Math.abs(diff)), diff >= 0, goodWhenOver))}</em></span>
        <div class="bg-bar"><i class="${!goodWhenOver && actual > year ? "is-over" : ""}" style="width:${at(actual)}"></i>${tick(at(plan), tickText)}</div>
        <small>${esc(note)}</small>
        ${includes ? `<small class="bg-big-inc">${esc(includes)}</small>` : ""}
      </div>`;
  };
  // Ryan and Chris: the "every dollar" scoreboard, once Finance's payroll and
  // building rows are loaded (only they can read them).
  // Never while viewing as someone: those rows are the admin's own, not theirs.
  const score = churchWide && !viewing && (d.fixed ?? []).length > 0;
  const top = score ? scoreboard(allBudgets, campusAll, d)
    : many && counted.length ? `<section class="dcard bg-summary"><div class="dcard-h"><h2>${esc(L.allCornerstone)}</h2></div>
      <div class="bg-bigs">
        ${campus.length ? big(L.giving, give.got, give.plan, give.annual, true, L.bigGiveNote(give.label, money(give.annual)), "", give.tick) : ""}
        ${big(L.spending, pAll.spent, pAll.planned, pAll.budget, false, L.bigSpendNote(pAll.label, money(pAll.budget)), L.spendIncludes, pAll.label)}
      </div></section>`
    : counted.length ? `<section class="dcard bg-summary"><div class="dcard-h"><h2>${esc(many ? L.allCampuses : L.myMinistries)}</h2></div>
      <div class="bg-stats">
        ${stat(L.remaining, money(sum(roll, (r) => r.remaining)), "", "is-main")}
        ${stat(L.budgetNet, money(sum(roll, (r) => r.net)))}
        ${stat(L.spending, money(sum(roll, (r) => r.spent)))}
        ${stat(L.received, money(sum(roll, (r) => r.received)))}
      </div>
      ${progressBar(progressFor(counted.map((b) => b.budget_id), d))}
      <p class="bg-hint">${esc(L.myMinistriesNote)}</p></section>` : "";

  // Then each campus: its spending and giving bars, and its budgets on tap.
  const list = (code, pool = budgets) => `<div class="bg-list">${pool.filter((b) => b.location_code === code).map((b) => {
      const t = totals(b.budget_id, d);
      return `<a href="#/budget/${esc(b.budget_id)}"><b>${esc(b.budget_name)}</b>
        <span>${esc(L.listLine(money(t.spent), money(t.net)))}</span>
        <span class="bg-list-left">${t.remaining < 0 ? leftText(t.remaining) : esc(L.leftShort(money(t.remaining)))}</span></a>`;
    }).join("")}</div>`;
  const campCard = (code, name, pool, givingRows) => {
    const ids = pool.filter((b) => b.location_code === code).map((b) => b.budget_id);
    const n = ids.length;
    // One-campus views (area pastors, owners) stay as they were: a plain list.
    if (!supervises || !many) return `<section class="dcard"><div class="dcard-h"><h2>${esc(name)}</h2></div>${list(code)}</section>`;
    const p = progressFor(ids, d);
    const g = givingFor(givingRows.filter((c) => c.location_code === code), d);
    return `<details class="dcard bg-camp"${many ? "" : " open"}>
      <summary>
        <span class="bg-camp-h"><b>${esc(name)}</b><small>${esc(L.campBudgets(n))}</small></span>
        <span class="bg-camp-bars">
          ${labeledBar(L.spending, p.spent, p.planned, p.budget, spendLine(p), true)}
          ${g.annual ? labeledBar(L.giving, g.got, g.plan, g.annual, giveLine(g), false) : ""}
        </span>
      </summary>
      ${list(code, pool)}
    </details>`;
  };
  const camps = locations.map(([code, name]) => campCard(code, name, budgets, campus)).join("");

  // Central Services and Online: their own heading and cards, same layout.
  const restrictedPlaces = [...new Map(restricted.map((b) => [b.location_code, b.location_name])).entries()]
    .sort((a, b) => a[0].localeCompare(b[0]));
  const rp = progressFor(restricted.map((b) => b.budget_id), d);
  const apart = restricted.length ? `<h2 class="bg-group-h">${esc(L.ryanChrisHeading)}</h2>
    <p class="bg-hint bg-group-sub">${esc(L.ryanChrisNote)}</p>
    ${score ? "" : `<section class="dcard bg-summary"><div class="bg-bigs">
      ${big(L.spending, rp.spent, rp.planned, rp.budget, false, L.bigSpendNote(rp.label, money(rp.budget)), L.spendIncludes, rp.label)}
    </div></section>`}
    ${restrictedPlaces.map(([code, name]) => campCard(code, name, restricted, otherCampus)).join("")}` : "";

  return `${head(score ? L.score.through(LONG.format(dateOf(closedDate(d.load)))) : L.throughAll(LONG.format(dateOf(closedDate(d.load)))))}
    ${score ? "" : howCurrent()}
    ${many ? "" : campusIncome(campus, d)}${top}${score ? `<h2 class="bg-group-h">${esc(L.score.drill)}</h2>` : ""}${camps}${apart}`;
  // Church-wide (many campuses): no Campus income card, since each campus card
  // carries its own giving bar. One campus: the earlier layout, unchanged.
}

const noBudget = () => `${head()}<section class="dcard bg-empty"><h2>${esc(L.noneTitle)}</h2><p>${esc(L.noneBody)}</p></section>`;
const noneClosed = () => `${head()}<section class="dcard bg-empty"><h2>${esc(L.noneClosedTitle)}</h2><p>${esc(L.noneClosedBody)}</p></section>`;

/* ---------- who gets the Budget link ---------- */
// The sidebar hides Budget for anyone with no budget (Ryan, 2026-11-30). One
// light read of the person's own access rows (RLS already limits staff to
// their own; an admin viewing as someone filters to that person). Admins
// (not viewing as), the lead and executive pastor, and everyone on the demo
// site (sample budgets) always keep it. If the check fails, keep the link:
// the page itself still says "You don't have a budget assigned".
export async function hasBudget({ signedInEmail, viewingAsEmail, person, isAdmin = false }) {
  if (isAdmin && !viewingAsEmail) return true;
  if (/lead pastor|executive pastor/i.test(person?.title ?? "")) return true;
  if (DEMO) return true;
  const email = (viewingAsEmail ?? signedInEmail ?? "").toLowerCase();
  if (!email) return false;
  try {
    const supabase = await getClient();
    const { data, error } = await supabase.from("budget_access").select("budget_id").eq("email", email).limit(1);
    if (error) throw error;
    return data.length > 0;
  } catch (e) {
    console.warn("[budget] access check", e?.message);
    return true;
  }
}

/* ---------- mount ---------- */
let ticket = 0;
let range = null;   // { from, to } once someone changes it; null is year to date

export async function mountBudget(el, { sub, signedInEmail, viewingAsEmail, person, isAdmin = false }) {
  const mine = ++ticket;
  el.innerHTML = `${head()}<section class="dcard"><p class="bg-loading">${esc(L.loading)}</p></section>`;
  let d;
  try {
    d = await load();
  } catch (e) {
    console.warn("[budget]", e?.message);
    if (mine === ticket) el.innerHTML = `${head()}<section class="dcard bg-empty"><h2>${esc(L.errorTitle)}</h2><p>${esc(L.errorBody)}</p></section>`;
    return;
  }
  if (mine !== ticket) return;
  d = upToClosed(withSample(d, (viewingAsEmail ?? signedInEmail)?.toLowerCase(), person));

  // An admin viewing as someone: narrow to that person's rows on screen.
  const view = viewingAsEmail?.toLowerCase() ?? null;
  const allowed = view ? new Set(d.access.filter((a) => a.email === view).map((a) => a.budget_id)) : null;
  const budgets = d.budgets
    .filter((b) => !allowed || allowed.has(b.budget_id))
    .sort((a, b) => a.location_code.localeCompare(b.location_code) || a.budget_name.localeCompare(b.budget_name));

  if (!budgets.length || !d.load) { el.innerHTML = noBudget(); return; }
  // First load of a new fiscal year before its first month closes: nothing
  // is closed yet, so say so instead of drawing an empty year.
  if (monthsIn(d.load) < 1) { el.innerHTML = noneClosed(); return; }
  const email = view ?? signedInEmail?.toLowerCase();
  // RLS already limits campus income; this only narrows it for "view as".
  const supervised = new Set(d.access.filter((a) => a.email === email && a.access_type === "supervisor")
    .map((a) => d.budgets.find((b) => b.budget_id === a.budget_id)?.location_code));
  const campus = view ? d.campus.filter((c) => supervised.has(c.location_code)) : d.campus;
  const picked = budgets.find((b) => b.budget_id === sub) ?? (budgets.length === 1 && !supervised.size ? budgets[0] : null);
  // View as someone with the see-all-budgets role (Chris): their scoreboard
  // rows are the same as the admin's, so show it (Ryan, Dec 7; 0037). The
  // database answers this only for an admin; anyone else gets false.
  let viewSeesAll = false;
  if (view && isAdmin && !picked) {
    try {
      const supabase = await getClient();
      const { data } = await supabase.rpc("admin_view_has_budgets_all", { target_email: view });
      viewSeesAll = data === true;
    } catch (e) { console.warn("[budget]", e?.message); }
    if (mine !== ticket) return;
  }
  if (!picked) { el.innerHTML = overview(budgets, d.access, d, email, campus, /lead pastor|executive pastor/i.test(person?.title ?? ""), isAdmin && !view, !!view && !viewSeesAll); return; }

  const draw = () => {
    const last = Math.min(monthsIn(d.load), 12) - 1;
    const period = periodOf(range?.from ?? 0, range?.to ?? last, d.load);
    const open = [...el.querySelectorAll("details[open]")].map((x) => x.querySelector(".bg-a-name b")?.textContent);
    el.innerHTML = detail(picked, d, period, budgets.length > 1);
    el.querySelectorAll("details").forEach((x) => { if (open.includes(x.querySelector(".bg-a-name b")?.textContent)) x.open = true; });
    const set = (from, to) => { range = { from, to }; draw(); };
    el.querySelector("[data-range=ytd]").addEventListener("click", () => set(0, last));
    el.querySelector("[data-range=full]").addEventListener("click", () => set(0, 11));
    el.querySelector("[data-bars]").addEventListener("click", () => {
      showBars = !showBars;
      try { localStorage.setItem(BARS_KEY, showBars ? "1" : "0"); } catch { /* fine */ }
      draw();
    });
    // A start after the end pulls the other one along, so the range stays valid.
    el.querySelector("#bg-from").addEventListener("change", (e) => {
      const from = Number(e.target.value);
      set(from, Math.max(from, period.to));
    });
    el.querySelector("#bg-to").addEventListener("change", (e) => {
      const to = Number(e.target.value);
      set(Math.min(period.from, to), to);
    });
  };
  draw();
}
