// Staff sign-ins (Ryan, 2026-12-01): who has signed in to the Staff Hub and
// when they last did. Admins only. No visit history is kept: the times come
// straight from Supabase Auth (first and most recent sign-in per person).
//
// The lock is the database: public.admin_sign_ins() (db/migrations/
// 0029_admin_sign_ins.sql) returns nothing to anyone without the admin role.
// The page only hides the menu item and the route from everyone else.
//
// On the preview site the list shows made-up people, like the other tools.

import { getClient } from "../../shared/js/supabase.js";
import { CONFIG } from "./config.js";
import { PREVIEW_HOSTS } from "../../config/site.config.js";

const L = CONFIG.labels.signIns;
const DEMO = PREVIEW_HOSTS.includes(location.hostname) || new URLSearchParams(location.search).has("demo");
const TZ = "America/Los_Angeles";
const DAY = 86400000;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function demoRows() {
  const ago = (d, h = 0) => new Date(Date.now() - d * DAY - h * 3600000).toISOString();
  const p = (first, last, first_sign_in, last_sign_in) => ({
    email: `${first.toLowerCase()}@example.org`, first_name: first, last_name: last,
    in_roster: true, first_sign_in, last_sign_in });
  return [
    p("Avery", "Sample", ago(40), ago(0, 2)),
    p("Jordan", "Example", ago(30), ago(1, 5)),
    p("Casey", "Demo", ago(20), ago(9)),
    p("Riley", "Placeholder", ago(12), ago(12)),
    p("Morgan", "Test", null, null),
    p("Taylor", "Preview", null, null),
  ];
}

async function load() {
  if (DEMO) return { rows: demoRows() };
  const supabase = await getClient();
  const { data, error } = await supabase.rpc("admin_sign_ins");
  if (error) { console.warn("[sign-ins]", error.message); return { error: true }; }
  return { rows: data ?? [] };
}

// "Today, 9:14 AM", "Yesterday, 4:02 PM", "Mon, Nov 24, 8:30 AM", Pacific time.
function when(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const day = (x) => x.toLocaleDateString("en-CA", { timeZone: TZ });
  const time = d.toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
  if (day(d) === day(new Date())) return `${L.today}, ${time}`;
  if (day(d) === day(new Date(Date.now() - DAY))) return `${L.yesterday}, ${time}`;
  const date = d.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" });
  return `${date}, ${time}`;
}
const firstDay = (iso) => new Date(iso).toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric" });

function nameOf(r) {
  return r.first_name ? `${r.first_name} ${r.last_name ?? ""}`.trim() : r.email;
}

function row(r) {
  const signed = !!r.last_sign_in;
  const sub = signed ? L.firstOn(firstDay(r.first_sign_in)) : (r.in_roster ? L.notYetSub : "");
  const extra = r.in_roster ? "" : ` · ${L.notInRoster}`;
  return `<div class="drift-row">
      <span class="row-main"><b>${esc(nameOf(r))}</b>
      <span>${esc(sub + extra)}</span></span>
      <span class="pill ${signed ? "pill-mute" : "pill-warn"}">${esc(signed ? when(r.last_sign_in) : L.never)}</span>
    </div>`;
}

export async function mountSignIns(view) {
  const head = `<div class="page-head">
      <div><h1 class="page-title">${esc(L.title)}</h1>
      <p class="page-sub">${esc(L.lede)}</p></div>
    </div>`;
  view.innerHTML = head + `<p class="empty-soft">${esc(L.loading)}</p>`;
  const { rows, error } = await load();
  if (!view.isConnected) return;
  if (error) { view.innerHTML = head + `<p class="empty-soft">${esc(L.error)}</p>`; return; }

  const signed = rows.filter((r) => r.last_sign_in)
    .sort((a, b) => new Date(b.last_sign_in) - new Date(a.last_sign_in));
  const never = rows.filter((r) => !r.last_sign_in)
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  const group = (heading, list) => list.length
    ? `<h2 class="block-head">${esc(heading)} <span class="count">${list.length}</span></h2>
       <div class="drift">${list.map(row).join("")}</div>`
    : "";
  view.innerHTML = head
    + (rows.length ? "" : `<p class="empty-soft">${esc(L.empty)}</p>`)
    + group(L.groupSigned, signed)
    + group(L.groupNever, never)
    + `<p class="empty-soft">${esc(DEMO ? L.demoNote : L.note)}</p>`;
}
