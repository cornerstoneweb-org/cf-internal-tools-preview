// IT Requests, mounted inside the Staff Hub at #/it. A straight copy of
// Facilities Requests (tools/facilities/facilities.js, Dec 1) with Dennis as
// the whole team. It reuses the Facilities styles (fx- classes) but draws
// inside .it-root, so the two tools' click handlers never touch each other.
//
//   #/it              default page for whoever is viewing
//   #/it/mine         my requests
//   #/it/queue        IT queue and dashboard
//   #/it/approvals    Ryan's approvals
//   #/it/new          new request form
//   #/it/r/1048       one request
//
// Two modes (Nov 30): real data from Supabase (live and localhost), or demo
// data kept in this browser only (the preview site, or ?demo in the
// address). The visibility rules below only decide what to draw; the lock is
// RLS in the database (db/policies/it_requests.sql). Real reads and
// writes live in store.js.

import { CONFIG } from "./config.js";
import { CAMPUSES as SITE_CAMPUSES, PREVIEW_HOSTS } from "../../config/site.config.js";
import { demoRequests } from "./demo-data.js";
import * as store from "./store.js";
import { changeText } from "./history.js";

// Site campuses plus IT-only areas (Central Services).
const CAMPUSES = [...SITE_CAMPUSES, ...(CONFIG.extraCampuses ?? [])];

const DEMO = CONFIG.demo === true
  || (CONFIG.demo === "preview" && PREVIEW_HOSTS.includes(location.hostname))
  || new URLSearchParams(location.search).has("demo");

const L = CONFIG.labels;
const STORE = "cf-it-demo-v4";   // v4: an area request (Dec 2)
const VIEWER = "cf-it-viewer";
const BASE = "#/it";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Photo addresses: only images made in this browser (data:image, blob:) or
// https links (Supabase Storage signed URLs). Anything else shows nothing.
const photoSrc = (u) => {
  const t = String(u ?? "");
  return /^(data:image\/|blob:|https:\/\/)/i.test(t) ? esc(t) : "";
};

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  wrench: svg('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3.5 17.5a2.1 2.1 0 0 0 3 3l5.8-5.8a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
  key:    svg('<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>'),
  plus:   svg('<path d="M12 5v14M5 12h14"/>'),
  back:   svg('<path d="m15 6-6 6 6 6"/>'),
  check:  svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  archive: svg('<rect x="3" y="4" width="18" height="4" rx="1.5"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/>'),
  pencil: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  camera: svg('<rect x="3" y="7" width="18" height="13" rx="2.5"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8.5 7 10 4.5h4L15.5 7"/>'),
  x:      svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  alert:  svg('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>'),
  trash:  svg('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>'),
  eye:    svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  lock:   svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  // IT categories (CONFIG.types)
  laptop: svg('<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>'),
  app:    svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
  user:   svg('<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
  users:  svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.6-5.5 6.5-5.5s5.5 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.7.7 2.9 2.4 3.5 5.2"/>'),
  wifi:   svg('<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r=".8"/>'),
  speaker: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  dots:   svg('<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>'),
};

/* ================= state ================= */
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

function loadDemo() {
  if (!DEMO) return [];
  try {
    const saved = JSON.parse(read(STORE) ?? "null");
    if (Array.isArray(saved)) return saved;
  } catch { /* fall through to a fresh seed */ }
  return demoRequests();
}

const state = {
  requests: loadDemo(),
  viewer: CONFIG.viewers.some((v) => v.id === read(VIEWER)) ? read(VIEWER) : "staff",
  filters: { status: "open", who: "all", campus: "all", priority: "all", q: "",
             mineStatus: "open", mineCampus: "all", minePriority: "all" },
  draftPhotos: [],
  filtersOpen: false,   // phone only: the Filters panel is open
  justSent: null,   // id of a request sent a moment ago: its page opens with the confirmation
  ready: DEMO,      // real mode: false until the first load from Supabase finishes
  failed: false,    // real mode: the load failed
  team: [],         // real mode: the IT team from the database (id = work email)
  busy: false,      // real mode: a save is in flight
  viewAsEmail: undefined,   // real mode: who the admin is viewing as when the data was loaded
};

let mountEl = null;
let ctx = { userName: "", toast: () => {} };

// "View as" (Dec 1): the page shows what that person would see, but
// nothing is saved while an admin is viewing as someone else.
const viewingAs = () => !DEMO && Boolean(ctx.viewAsEmail);
function noSave() {
  if (!viewingAs()) return false;
  ctx.toast(L.viewAsNoSave);
  return true;
}

function save() {
  if (!DEMO) return;   // real changes are saved as they happen (store.js)
  if (!write(STORE, JSON.stringify(state.requests))) {
    ctx.toast("Demo storage is full. Use Reset demo.");
  }
}

/* ================= helpers ================= */
// Alphabetical everywhere: the form, filters and the by-campus panel.
const campuses = () => CAMPUSES.filter((c) => !CONFIG.campusExclude.includes(c.id))
  .sort((a, b) => a.name.localeCompare(b.name));
// Home campus pre-selects on the form: the signed-in person's campus_code
// from staff_directory, passed in by the hub, silently (no hint). Anyone whose
// home campus is not on the list gets nothing picked.
// CONFIG.demoHomeCampus is only used when the page runs outside the hub.
let ctxHomeCampus;   // undefined until the hub passes one in
const homeCampus = () => ctxHomeCampus !== undefined ? ctxHomeCampus : (DEMO ? CONFIG.demoHomeCampus : null);
const campusName = (id) => CAMPUSES.find((c) => c.id === id)?.name ?? id;
const statusOf = (id) => CONFIG.statuses.find((s) => s.id === id) ?? CONFIG.statuses[0];
const priOf = (id) => CONFIG.priorities.find((p) => p.id === id) ?? CONFIG.priorities.find((p) => p.id === "normal");
const typeOf = (id) => CONFIG.types.find((t) => t.id === id) ?? CONFIG.types[0];
const PRI_RANK = { urgent: 0, high: 1, normal: 2, low: 3 };
// Archived (Ryan, Nov 30) = no longer needed. It's kept on record but is
// neither open nor done.
const isArchived = (r) => Boolean(r.archivedAt);
const isOpen = (r) => r.status !== "done" && !isArchived(r);
const isDone = (r) => r.status === "done" && !isArchived(r);
// Area requests (Ryan, Dec 2): IT ticks one or more areas (or Everyone) on a
// request, like "Wi-Fi is down", and it shows in the list of everyone at
// that area as if they had sent it. Read-only for them.
const areasOf = (r) => r.areas ?? [];
const isArea = (r) => areasOf(r).length > 0;
const inMyArea = (r) => isArea(r) && r.requester.id !== "me"
  && (areasOf(r).includes("all") || (homeCampus() != null && areasOf(r).includes(homeCampus())));
const myList = (r) => r.requester.id === "me" || inMyArea(r);
const areaText = (r) => areasOf(r).includes("all") ? L.areaEveryone
  : areasOf(r).map(campusName).join(" + ");
// Who can be assigned work: the demo's made-up team, or the real IT
// team from the database plus "Vendor".
const team = () => DEMO ? CONFIG.team
  : [...state.team, CONFIG.team.find((t) => t.id === "vendor")].filter(Boolean);
const isTeam = (v = state.viewer) => v !== "vendor" && team().some((t) => t.id === v);
// The IT lead (Dennis) is the Teams contact and doesn't need "Message Dennis".
// First names the contact might appear under in the directory.
const contactNames = () => (CONFIG.teamsContact?.firstNames ?? [CONFIG.teamsContact?.name ?? ""]).map((n) => String(n).toLowerCase());
const isContact = (t) => contactNames().includes(String(t?.name ?? "").toLowerCase().split(" ")[0]);
const isLead = (v = state.viewer) => isContact(team().find((t) => t.id === v));
const isRyan = (v = state.viewer) => v === "ryan";
const seesAll = (v = state.viewer) => v !== "staff";

// Who is doing things right now. The signed-in person is "me" when they act
// as a staff member; otherwise they are standing in for Dennis or Ryan.
const actor = () => (state.viewer === "staff" ? "me" : state.viewer);

function nameOf(id, req) {
  if (id === "me") return ctx.userName || "You";
  if (id === "system") return L.teamsTag;
  const t = team().find((x) => x.id === id);
  if (t) return t.name;
  if (id === CONFIG.approver.id) return CONFIG.approver.name;
  if (req?.requester?.id === id) return req.requester.name;
  return id;
}
const assigneeName = (r) => r.assignee
  ? (r.assignee === "vendor" && r.vendor ? `${nameOf("vendor")} · ${r.vendor}` : nameOf(r.assignee))
  : L.unassigned;

function ago(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.round(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d}d ago`;
}
// When a request was finished: the stored date, or the last "Marked Done"
// in its history (older demo rows), or when it was sent as a last resort.
const doneAt = (r) => r.closedAt
  ?? [...(r.activity ?? [])].reverse().find((x) => /Marked Done/.test(x.text ?? ""))?.at
  ?? r.createdAt;
const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const ageDays = (r) => (Date.now() - new Date(r.createdAt).getTime()) / 86400000;
const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const DAY_ONLY = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

function visible(r) {
  return seesAll() || myList(r);
}
// The person who sent it can edit while it's open; the team and admin, always.
const canEdit = (r) => (r.requester.id === "me" && isOpen(r)) || isTeam() || isRyan();
const editLink = (r, cls = "") => canEdit(r)
  ? `<a class="btn btn-ghost btn-small fx-edit${cls}" href="${BASE}/edit/${r.id}" aria-label="${esc(L.editAria(r.id, r.title))}">${IC.pencil}<span>${esc(L.edit)}</span></a>` : "";
// Archive: the person who sent it (while it isn't done) and the team and
// admin (any time). The same people can bring it back.
const canArchive = (r) => isTeam() || isRyan() || (r.requester.id === "me" && r.status !== "done");
const archiveButton = (r) => !canArchive(r) ? ""
  : isArchived(r)
    ? `<button type="button" class="btn btn-ghost btn-small fx-edit" data-act="unarchive">${IC.archive}<span>${esc(L.restore)}</span></button>`
    : `<button type="button" class="btn btn-ghost btn-small fx-edit" data-act="archive">${IC.archive}<span>${esc(L.archive)}</span></button>`;
const approvalsOn = () => CONFIG.features?.approvals === true;
const pendingApprovals = () => !approvalsOn() ? [] : state.requests.filter((r) => r.approval?.state === "pending");

function statusPill(r) {
  const s = statusOf(r.status);
  return `<span class="fx-pill fx-st-${s.tone}">${esc(s.label)}</span>`;
}
function priPill(r) {
  const p = priOf(r.priority);
  return `<span class="fx-pill fx-pri-pill fx-pri-${p.id}">${esc(p.label)}</span>`;
}
function approvalTag(r) {
  if (!approvalsOn() || !r.approval) return "";
  if (r.approval.state === "pending") return `<span class="fx-pill fx-ap-pending">Needs approval</span>`;
  if (r.approval.state === "approved") return `<span class="fx-pill fx-ap-ok">Approved</span>`;
  return `<span class="fx-pill fx-ap-no">Declined</span>`;
}

function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

/* ================= shell ================= */
function demoBar() {
  // Inside the hub (Nov 10) the person comes from the hub's own sign-in or
  // "View as", so the demo's role switcher is not shown.
  if (!DEMO || ctx.followHub) return "";
  const btns = CONFIG.viewers.map((v) =>
    `<button type="button" class="fx-viewer${v.id === state.viewer ? " is-on" : ""}" data-viewer="${esc(v.id)}"
      aria-pressed="${v.id === state.viewer}" title="${esc(v.note)}">${esc(v.label)}</button>`).join("");
  return `<div class="fx-demo" role="region" aria-label="Demo controls">
      <div class="fx-demo-top">
        <span class="fx-demo-tag">${esc(L.demoTag)}</span>
        <span class="fx-demo-note">${esc(L.demoNote)}</span>
        <button type="button" class="linkish fx-reset" data-act="reset">${esc(L.demoReset)}</button>
      </div>
      <div class="fx-viewers" role="group" aria-label="${esc(L.demoViewing)}">
        <span class="fx-viewers-k">${esc(L.demoViewing)}</span>${btns}
      </div>
    </div>`;
}

function tabsHTML(page) {
  const mine = state.requests.filter((r) => myList(r) && isOpen(r)).length;
  const open = state.requests.filter(isOpen).length;
  const tabs = [];
  if (seesAll()) tabs.push({ id: "queue", label: L.tabQueue, n: open });
  if (isRyan() && approvalsOn()) tabs.push({ id: "approvals", label: L.tabApprovals, n: pendingApprovals().length, hot: true });
  tabs.push({ id: "mine", label: L.tabMine, n: mine });
  return `<nav class="fx-tabs" aria-label="IT pages">${tabs.map((t) =>
    `<a href="${BASE}/${t.id}" class="${page === t.id ? "is-on" : ""}"${page === t.id ? ' aria-current="page"' : ""}>${esc(t.label)}${t.n ? ` <span class="fx-count${t.hot ? " is-hot" : ""}">${t.n}</span>` : ""}</a>`).join("")}</nav>`;
}

function headHTML(page) {
  return `<div class="page-head has-accent fx-head" style="--sec:var(--sec-requests)">
      <div><h1 class="page-title">${esc(L.title)}</h1><p class="page-sub">${esc(L.sub)}</p></div>
      <a class="btn fx-new" href="${BASE}/new">${IC.plus}<span class="fx-new-long">${esc(L.newRequest)}</span><span class="fx-new-short">${esc(L.newShort)}</span></a>
    </div>
    ${tabsHTML(page)}`;
}

/* ================= lists ================= */
function rowHTML(r) {
  const who = seesAll() ? ` · ${esc(nameOf(r.requester.id, r))}` : "";
  const assignee = seesAll()
    ? `<span class="fx-assignee${r.assignee ? "" : " is-none"}">${esc(r.assignee ? assigneeName(r) : "Unassigned")}</span>` : "";
  const photo = r.photos?.length ? `<span class="fx-has-photo" title="Has photos">${IC.camera}</span>` : "";
  const area = isArea(r) ? `<span class="fx-area-k">${IC.users}${esc(L.areaHead)} · ${esc(areaText(r))}</span>` : "";
  return `<div class="fx-rowwrap${isArea(r) ? " is-area" : ""}" data-q="${esc([r.id, r.title, r.summary, r.details, r.location, campusName(r.campus), nameOf(r.requester.id, r), assigneeName(r)].join(" ").toLowerCase())}">
    <a class="fx-row" href="${BASE}/r/${r.id}">
      <span class="fx-dot fx-pri-${esc(r.priority)}" title="${esc(priOf(r.priority).label)}"></span>
      <span class="fx-type" title="${esc(typeOf(r.type).label)}">${IC[typeOf(r.type).icon]}</span>
      <span class="fx-row-main">${area}
        <span class="fx-row-top"><span class="fx-id">#${r.id}</span><b>${esc(r.title)}</b>${photo}</span>
        <span class="fx-row-sub">${esc(campusName(r.campus))} · ${esc(r.location)}${who} · ${esc(isArchived(r) ? L.archivedOn(DAY.format(new Date(r.archivedAt))) : isOpen(r) ? ago(r.createdAt) : L.doneOn(DAY.format(new Date(doneAt(r)))))}</span>
      </span>
      <span class="fx-row-side">${approvalTag(r)}${assignee}${isArchived(r) ? `<span class="fx-pill fx-st-archived">${esc(L.archivedPill)}</span>` : statusPill(r)}</span>
    </a>${isOpen(r) ? editLink(r) : ""}</div>`;
}

function sortRequests(list) {
  return [...list].sort((a, b) => {
    if (isOpen(a) !== isOpen(b)) return isOpen(a) ? -1 : 1;
    if (isOpen(a)) {
      const p = PRI_RANK[a.priority] - PRI_RANK[b.priority];
      return p || new Date(a.createdAt) - new Date(b.createdAt);   // oldest first
    }
    return new Date(doneAt(b)) - new Date(doneAt(a));   // newest finished first
  });
}

// Campus, priority and status pickers. keys names the state.filters entries
// they drive, so My requests and the Queue can each keep their own choices.
function selectFilters(keys, statusOpts) {
  const f = state.filters;
  const opt = (cur, id, label) => `<option value="${esc(id)}"${cur === id ? " selected" : ""}>${esc(label)}</option>`;
  const campus = `<select class="fx-select" data-filter="${keys.campus}" aria-label="Area">
      ${opt(f[keys.campus], "all", L.filterAllCampuses)}${campuses().map((c) => opt(f[keys.campus], c.id, c.name)).join("")}</select>`;
  const pri = `<select class="fx-select" data-filter="${keys.priority}" aria-label="Priority">
      ${opt(f[keys.priority], "all", L.filterAllPriorities)}${CONFIG.priorities.map((p) => opt(f[keys.priority], p.id, p.label)).join("")}</select>`;
  const status = keys.status ? `<select class="fx-select" data-filter="${keys.status}" aria-label="Status">
      ${statusOpts.map((s) => opt(f[keys.status], s.id, s.label)).join("")}</select>` : "";
  return campus + pri + status;
}

function mineView() {
  const mine = state.requests.filter(myList);
  if (!mine.length) {
    return `${headHTML("mine")}
      <div class="empty fx-empty">${esc(L.mineEmpty)}<br><a class="btn fx-empty-btn" href="${BASE}/new">${esc(L.newRequest)}</a></div>`;
  }
  const f = state.filters;
  const match = (r) => (f.mineCampus === "all" || r.campus === f.mineCampus)
    && (f.minePriority === "all" || r.priority === f.minePriority);
  const open = sortRequests(mine.filter((r) => isOpen(r) && match(r)
    && (f.mineStatus === "open" || r.status === f.mineStatus)));
  const done = sortRequests(mine.filter((r) => isDone(r) && match(r)));
  const archived = sortRequests(mine.filter((r) => isArchived(r) && match(r)));
  const statusOpts = [{ id: "open", label: L.filterAllOpen },
    ...CONFIG.statuses.filter((s) => s.id !== "done").map((s) => ({ id: s.id, label: s.label }))];
  const filtersOn = f.mineCampus !== "all" || f.minePriority !== "all" || f.mineStatus !== "open";
  return `${headHTML("mine")}
    <div class="fx-filters fx-mine-filters">
      <div class="fx-qbar fx-qbar-mine">${filterToggle(filtersOn)}</div>
      <div class="fx-fpanel${state.filtersOpen ? " is-open" : ""}" id="fx-fpanel"><div class="fx-filter-row">${selectFilters({ campus: "mineCampus", priority: "minePriority", status: "mineStatus" }, statusOpts)}</div></div>
    </div>
    ${open.length ? `<div class="fx-list">${open.map(rowHTML).join("")}</div>`
      : `<p class="empty fx-none">${esc(filtersOn ? L.queueEmpty : L.mineNoneOpen)}</p>`}
    ${done.length ? `<details class="fx-done">
        <summary><span>${esc(L.completed)}</span><span class="fx-count">${done.length}</span></summary>
        <div class="fx-list">${done.map(rowHTML).join("")}</div>
      </details>` : ""}
    ${archived.length ? `<details class="fx-done fx-archived">
        <summary><span>${esc(L.archivedHead)}</span><span class="fx-count">${archived.length}</span></summary>
        <div class="fx-list">${archived.map(rowHTML).join("")}</div>
      </details>` : ""}`;
}

function filtered() {
  const f = state.filters;
  return sortRequests(state.requests.filter((r) => {
    if (f.status === "archived") { if (!isArchived(r)) return false; }
    else if (isArchived(r)) return false;
    if (f.status === "open" && !isOpen(r)) return false;
    if (!["open", "all", "archived"].includes(f.status) && r.status !== f.status) return false;
    if (f.who === "none" && r.assignee) return false;
    if (f.who !== "all" && f.who !== "none" && r.assignee !== f.who) return false;
    if (f.campus !== "all" && r.campus !== f.campus) return false;
    if (f.priority !== "all" && r.priority !== f.priority) return false;
    return true;
  }));
}

// Phone only (Ryan, Dec 1, option C): one Filters button opens the status
// tabs and dropdowns; a dot shows when something other than the default is set.
function filterToggle(active) {
  return `<button type="button" class="fx-ftoggle" data-act="filters" aria-expanded="${state.filtersOpen}" aria-controls="fx-fpanel">${esc(L.filtersBtn)}${active ? '<span class="fx-fdot" aria-label="Filters on"></span>' : ""}</button>`;
}

function tabHTML(id, label, n, current) {
  const on = id === current;
  return `<button type="button" class="fx-tab${on ? " is-on" : ""}${id === "done" ? " is-done" : ""}" data-filter="status" data-val="${esc(id)}" aria-pressed="${on}">${esc(label)}<span class="fx-tab-n">${n}</span></button>`;
}

function queueView() {
  const all = state.requests;
  const open = all.filter(isOpen);
  // The tiles follow the Assigned to choice (Ryan, Nov 30); the campus
  // panel below stays team-wide.
  const who = state.filters.who;
  const mineOpen = open.filter((r) => who === "all" || (who === "none" ? !r.assignee : r.assignee === who));
  const emergency = mineOpen.filter((r) => r.priority === "urgent").length;
  const old = mineOpen.filter((r) => ageDays(r) > 7).length;
  const whose = who === "all" ? L.tileWhoAll : who === "none" ? L.tileWhoNone
    : who === state.viewer ? L.tileWhoMe : L.tileWhoName(nameOf(who));
  const waiting = pendingApprovals().length;
  const tile = (k, v, n, warn) => `<div class="tile${warn && v ? " tile-warn" : ""}"><div class="tile-k">${esc(k)}</div><div class="tile-v">${v}</div><div class="tile-n">${esc(n)}</div></div>`;

  const counts = campuses().map((c) => ({ c, n: open.filter((r) => r.campus === c.id).length }));
  const max = Math.max(1, ...counts.map((x) => x.n));
  const bars = counts.map(({ c, n }) => `<button type="button" class="fx-bar${state.filters.campus === c.id ? " is-on" : ""}" data-filter="campus" data-val="${state.filters.campus === c.id ? "all" : c.id}">
      <span class="fx-bar-k">${esc(c.name)}</span>
      <span class="fx-bar-track"><span class="fx-bar-fill" style="width:${(n / max) * 100}%"></span></span>
      <span class="fx-bar-n">${n}</span></button>`).join("");

  const f = state.filters;
  // Nov 30 (Ryan): status as tabs with counts, Done off to the right; who
  // it's assigned to is one dropdown whose options carry their open counts.
  const nStatus = (id) => id === "open" ? open.length
    : id === "archived" ? all.filter(isArchived).length
    : all.filter((r) => !isArchived(r) && r.status === id).length;
  const tabs = [{ id: "open", label: L.filterAllOpen }, ...CONFIG.statuses.filter((s) => s.id !== "done")]
    .map((s) => tabHTML(s.id, s.label, nStatus(s.id), f.status)).join("")
    + `<span class="fx-stabs-gap"></span>${tabHTML("done", statusOf("done").label, nStatus("done"), f.status)}`
    + tabHTML("archived", L.archivedHead, nStatus("archived"), f.status);
  const nWho = (id) => open.filter((r) => id === "all" || (id === "none" ? !r.assignee : r.assignee === id)).length;
  const people = [...team()].sort((a, b) => Number(b.id === state.viewer) - Number(a.id === state.viewer));
  const whoOpts = [{ id: "all", label: L.filterAnyone },
    ...people.map((t) => ({ id: t.id, label: t.id === state.viewer ? L.filterMe : t.name })),
    { id: "none", label: L.filterUnassigned }]
    .map((o) => `<option value="${esc(o.id)}"${f.who === o.id ? " selected" : ""}>${esc(`${o.label} (${nWho(o.id)})`)}</option>`).join("");

  const list = filtered();
  return `${headHTML("queue")}
    <div class="tiles fx-tiles">
      ${tile(`${whose} ${L.tileOpen.toLowerCase()}`, mineOpen.length, L.tileOpenN)}
      ${tile(`${whose} ${L.tileEmergency.toLowerCase()}`, emergency, L.tileEmergencyN, true)}
      ${tile(`${whose} ${L.tileOld.toLowerCase()}`, old, L.tileOldN, true)}
      ${approvalsOn() ? tile(L.tileApproval, waiting, L.tileApprovalN) : ""}
    </div>
    <p class="fx-phone-sum">${esc(L.phoneSummary(mineOpen.length, emergency, old))}</p>
    <div class="fx-queue">
      <div class="fx-queue-main">
        <div class="fx-filters">
          <div class="fx-qbar">
            <input type="search" class="fx-q" id="fx-q" placeholder="${esc(L.searchPlaceholder)}" value="${esc(f.q)}" aria-label="${esc(L.searchPlaceholder)}">
            ${filterToggle(f.status !== "open" || (f.who !== "all" && f.who !== state.viewer) || f.campus !== "all" || f.priority !== "all")}
          </div>
          <div class="fx-fpanel${state.filtersOpen ? " is-open" : ""}" id="fx-fpanel">
            <nav class="fx-stabs" aria-label="${esc(L.status)}">${tabs}</nav>
            <div class="fx-filter-row">
              <select class="fx-select" data-filter="who" aria-label="${esc(L.filterAssigned)}">${whoOpts}</select>
              ${selectFilters({ campus: "campus", priority: "priority" })}
            </div>
          </div>
        </div>
        <p class="fx-count-line" id="fx-count"></p>
        <div class="fx-list" id="fx-list">${list.map(rowHTML).join("")}</div>
        <p class="empty fx-none" id="fx-none" hidden>${esc(L.queueEmpty)}</p>
      </div>
      <aside class="panel fx-campus">
        <div class="panel-head"><h2>${esc(L.byCampus)}</h2></div>
        ${bars}
      </aside>
    </div>`;
}

// Search filters the drawn rows in place so the box keeps focus.
function applySearch() {
  const list = document.getElementById("fx-list");
  if (!list) return;
  const q = state.filters.q.trim().toLowerCase();
  let shown = 0;
  for (const row of list.children) {
    const hit = !q || row.dataset.q.includes(q);
    row.hidden = !hit;
    if (hit) shown++;
  }
  document.getElementById("fx-none").hidden = shown > 0;
  document.getElementById("fx-count").textContent = `${shown} request${shown === 1 ? "" : "s"}`;
}

function approvalsView() {
  const pending = pendingApprovals();
  const decided = state.requests.filter((r) => r.approval && r.approval.state !== "pending")
    .sort((a, b) => new Date(b.approval.decidedAt ?? 0) - new Date(a.approval.decidedAt ?? 0)).slice(0, 5);
  const card = (r) => `<article class="fx-apcard">
      <div class="fx-apcard-top">
        <div><a class="fx-aptitle" href="${BASE}/r/${r.id}"><span class="fx-id">#${r.id}</span> ${esc(r.title)}</a>
        <p class="fx-row-sub">${esc(campusName(r.campus))} · ${esc(r.location)} · from ${esc(nameOf(r.approval.by, r))} ${esc(ago(r.approval.at))}</p></div>
        <div class="fx-amount">${esc(r.approval.amount || "No amount")}</div>
      </div>
      ${r.approval.note ? `<p class="fx-apnote">${esc(r.approval.note)}</p>` : ""}
      <div class="fx-apacts">
        <input type="text" class="fx-input" id="fx-dn-${r.id}" placeholder="Optional note back to Dennis" aria-label="Note back to Dennis">
        <button type="button" class="btn" data-act="approve" data-id="${r.id}">${esc(L.approve)}</button>
        <button type="button" class="btn btn-ghost" data-act="decline" data-id="${r.id}">${esc(L.decline)}</button>
      </div>
    </article>`;
  return `${headHTML("approvals")}
    ${pending.length ? pending.map(card).join("") : `<p class="empty">${esc(L.approvalsEmpty)}</p>`}
    ${decided.length ? `<h2 class="fx-h2">Recently decided</h2><div class="fx-list">${decided.map(rowHTML).join("")}</div>` : ""}`;
}

/* ================= new request ================= */
// The same form sends a new request or edits one (Ryan, Nov 30): the person
// who sent it can edit it while it's open; the IT team and admin can
// edit any request.
function newView(r = null) {
  state.draftPhotos = [];
  // Category is optional (Dec 1): small chips, nothing picked, "Other" if left blank.
  const types = CONFIG.types.map((t) => `<label class="fx-chip-radio">
      <input type="radio" name="type" value="${esc(t.id)}"${r?.type === t.id ? " checked" : ""}><span>${esc(t.label)}</span></label>`).join("");
  const home = r ? r.campus : homeCampus();
  const camp = campuses().map((c) => `<label class="fx-chip-radio"><input type="radio" name="campus" value="${esc(c.id)}"${c.id === home ? " checked" : ""} required><span>${esc(c.name)}</span></label>`).join("");
  const pri = CONFIG.priorities.map((p) => `<label class="fx-pri-opt fx-pri-${p.id}">
      <input type="radio" name="priority" value="${esc(p.id)}"${p.id === (r?.priority ?? "normal") ? " checked" : ""}>
      <span><b><i class="fx-dot fx-pri-${p.id}"></i>${esc(p.label)}</b><span>${esc(p.blurb)}</span></span>
    </label>`).join("");
  const backTo = r ? `${BASE}/r/${r.id}` : BASE;
  return `<a class="fx-back" href="${backTo}">${IC.back}${esc(L.back)}</a>
    <div class="page-head has-accent fx-head" style="--sec:var(--sec-requests)">
      <div><h1 class="page-title">${esc(r ? L.editTitle(r.id) : L.formTitle)}</h1></div>
    </div>
    <form class="fx-form" id="fx-form" novalidate${r ? ` data-edit="${r.id}"` : ""}>
      ${CONFIG.types.length > 1 ? `<fieldset class="fx-field"><legend>${esc(L.formType)}</legend><div class="fx-chips">${types}</div><p class="fx-hint">${esc(L.formTypeHint)}</p></fieldset>` : `<input type="hidden" name="type" value="${esc(CONFIG.types[0].id)}">`}

      <label class="fx-field"><span class="fx-label">${esc(L.formTitleLabel)}</span>
        <input class="fx-input" name="title" maxlength="90" required value="${esc(r?.title ?? "")}">
        <span class="fx-hint">${esc(L.formTitleHint)}</span>
        <span class="fx-err" data-err="title" hidden>Give it a short name.</span></label>

      <label class="fx-field"><span class="fx-label">${esc(L.formSummary)}</span>
        <textarea class="fx-input" name="summary" rows="2" maxlength="300" required>${esc(r?.summary ?? "")}</textarea>
        <span class="fx-hint">${esc(L.formSummaryHint)}</span>
        <span class="fx-err" data-err="summary" hidden>Say what's going on in a sentence or two.</span></label>

      <fieldset class="fx-field"><legend>${esc(L.formCampus)}</legend><div class="fx-chips">${camp}</div>
        <p class="fx-err" data-err="campus" hidden>Pick a campus.</p></fieldset>

      <label class="fx-field"><span class="fx-label">${esc(L.formLocation)}</span>
        <input class="fx-input" name="location" maxlength="120" required value="${esc(r?.location ?? "")}">
        <span class="fx-hint">${esc(L.formLocationHint)}</span>
        <span class="fx-err" data-err="location" hidden>Tell the team where to go.</span></label>



      <label class="fx-field"><span class="fx-label">${esc(L.formDetails)}</span>
        <textarea class="fx-input" name="details" rows="4" maxlength="2000">${esc(r?.details ?? "")}</textarea>
        <span class="fx-hint">${esc(L.formDetailsHint)}</span>
        <span class="fx-hint">${esc(L.passwordWarn)}</span></label>

      <fieldset class="fx-field"><legend>${esc(L.formPriority)}</legend><div class="fx-pris">${pri}</div>
        <p class="fx-hint">${esc(L.formPriorityNote)}</p>
        <p class="fx-warn fx-warn-emergency" id="fx-emergency" hidden>${IC.alert}<span>${esc(L.emergencyWarn)}</span></p></fieldset>

      ${r ? "" : `<div class="fx-field"><span class="fx-label">${esc(L.formPhotos)}</span>
        <div class="fx-photos" id="fx-photos"></div>
        <label class="fx-addphoto" id="fx-addphoto">${IC.camera}<span>Add photos</span>
          <input type="file" accept="image/*" multiple id="fx-file" hidden></label>
        <span class="fx-hint">${esc(L.formPhotosHint)} ${esc(L.photoPrivacy)}</span></div>`}

      <div class="fx-submit">
        <button type="submit" class="btn">${esc(r ? L.editSave : L.formSubmit)}</button>
        <a class="btn btn-ghost" href="${backTo}">${esc(L.formCancel)}</a>
      </div>
    </form>`;
}

function drawDraftPhotos() {
  const box = document.getElementById("fx-photos");
  if (!box) return;
  box.innerHTML = state.draftPhotos.map((p, i) => `<figure class="fx-thumb">
      <img src="${photoSrc(p.url)}" alt="${esc(p.name)}"><button type="button" data-act="unphoto" data-i="${i}" aria-label="Remove photo">${IC.x}</button></figure>`).join("");
  document.getElementById("fx-addphoto").hidden = state.draftPhotos.length >= 4;
}

// Shrink to 900px JPEG so a phone photo fits in demo storage. The real
// version uploads the original to a private Storage bucket.
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Not an image we can read")); };
    img.src = url;
  });
}

function submitForm(form) {
  const fd = new FormData(form);
  const v = (k) => String(fd.get(k) ?? "").trim();
  const missing = ["title", "summary", "campus", "location"].filter((k) => !v(k));
  form.querySelectorAll("[data-err]").forEach((el) => { el.hidden = !missing.includes(el.dataset.err); });
  if (missing.length) {
    form.querySelector(`[data-err="${missing[0]}"]`)?.closest(".fx-field")?.scrollIntoView({ block: "center", behavior: "smooth" });
    return;
  }
  const type = v("type") || CONFIG.defaultType;
  const priority = v("priority") || "normal";
  if (form.dataset.edit) {
    const r = state.requests.find((x) => String(x.id) === form.dataset.edit);
    const changes = { type, campus: v("campus"), location: v("location"), title: v("title"), summary: v("summary"), details: v("details"), priority };
    if (r) saveEdit(r, changes);
    return;
  }
  if (!DEMO) { submitReal(form, { type, priority, campus: v("campus"), location: v("location"), title: v("title"), summary: v("summary"), details: v("details") }); return; }
  const id = Math.max(1000, ...state.requests.map((r) => r.id)) + 1;
  const now = new Date().toISOString();
  const req = {
    id, type, campus: v("campus"), location: v("location"), title: v("title"), summary: v("summary"), details: v("details"),
    priority, status: "new", assignee: "dennis",   // Dennis by default (Ryan, Dec 2)
    requester: { id: "me", name: "" }, createdAt: now,
    photos: state.draftPhotos.map((p) => ({ name: p.name, url: p.url })),
    approval: null,
    activity: [
      { at: now, by: "me", text: "Submitted" },
      { at: now, by: "system", kind: "teams", to: "dennis", text: priority === "urgent" ? "New urgent request" : "New request" },
    ],
  };
  if (type === "keys") req.keys = // keys type is off in v1 (CONFIG.types)
    { who: v("keysWho"), where: v("keysWhere"), needBy: v("needBy") || null };
  state.requests.push(req);
  state.draftPhotos = [];
  save();
  state.justSent = id;   // the request page opens with the drop-down confirmation
  go(`${BASE}/r/${id}`);
}

// Real mode: save to Supabase, add any photos, then open the request with
// the drop-down confirmation.
async function submitReal(form, fields) {
  if (state.busy || noSave()) return;
  state.busy = true;
  const btn = form.querySelector('button[type="submit"]');
  if (btn) { btn.disabled = true; btn.textContent = L.sending; }
  try {
    const id = await store.createRequest(fields);
    const failed = state.draftPhotos.length ? await store.uploadPhotos(id, state.draftPhotos) : [];
    state.draftPhotos = [];
    await reload();
    if (failed.length) ctx.toast(L.photosFailed(failed.length));
    state.justSent = id;
    go(`${BASE}/r/${id}`);
  } catch (e) {
    console.warn("[it] submit:", e?.message);
    ctx.toast(L.saveFailed);
    if (btn) { btn.disabled = false; btn.textContent = L.formSubmit; }
  } finally {
    state.busy = false;
  }
}

// Real mode: one change from the Manage panel, then a fresh read so the page
// shows exactly what the database now holds (including its History rows).
async function saveReal(r, changes) {
  if (state.busy || noSave()) return;
  state.busy = true;
  try {
    await store.updateRequest(r.id, changes);
    const photos = r.photos;
    await reload();
    const fresh = state.requests.find((x) => x.id === r.id);
    if (fresh && photos) fresh.photos = photos;   // keep the photo links already fetched
  } catch (e) {
    console.warn("[it] save:", e?.message);
    ctx.toast(L.saveFailed);
  } finally {
    state.busy = false;
    render();
  }
}

// Saves an edit, then goes back to the request.
async function saveEdit(r, changes) {
  if (!DEMO) {
    if (state.busy || noSave()) return;
    state.busy = true;
    try {
      await store.updateRequest(r.id, { ...changes, summary: changes.summary || null, details: changes.details || null });
      await reload();
      ctx.toast(L.editSaved);
      go(`${BASE}/r/${r.id}`);
    } catch (e) {
      console.warn("[it] edit:", e?.message);
      ctx.toast(L.saveFailed);
    } finally {
      state.busy = false;
    }
    return;
  }
  for (const f of ["type", "title", "summary", "campus", "location", "details", "priority"]) {
    if ((r[f] ?? "") !== (changes[f] ?? "")) log(r, changeText(f, r[f], changes[f]));
  }
  Object.assign(r, changes);
  save();
  ctx.toast(L.editSaved);
  go(`${BASE}/r/${r.id}`);
}

async function reload() {
  state.requests = await store.loadRequests((id) => nameOf(id));
  state.ready = true;
  state.failed = false;
}

/* ================= one request ================= */
function timelineHTML(r) {
  // A quiet record of what happened, newest first. Conversation lives in Teams.
  // Entries written in the same moment keep their order.
  const items = r.activity.map((a, i) => ({ ...a, i }))
    .filter((a) => seesAll() || !a.internal)
    .sort((a, b) => (new Date(b.at) - new Date(a.at)) || (b.i - a.i));
  const canDel = isTeam() || isRyan();
  return items.map((a) => {
    if (a.note) {
      const del = canDel ? `<button type="button" class="fx-note-del" data-act="del-note" data-note="${esc(a.id ?? a.i)}" aria-label="${esc(L.noteDelete)}" title="${esc(L.noteDelete)}">${IC.trash}</button>` : "";
      return `<li class="fx-h fx-note ${a.internal ? "is-private" : "is-public"}">
        <span class="fx-note-top"><span class="fx-note-tag">${a.internal ? IC.lock : IC.eye}${esc(a.internal ? L.notePrivateTag : L.notePublicTag)}</span>${del}</span>
        <span class="fx-note-body">${esc(a.text)}</span>
        <span class="fx-h-meta">${esc(nameOf(a.by, r))} · <time datetime="${esc(a.at)}">${esc(DATE.format(new Date(a.at)))}</time></span></li>`;
    }
    const text = a.kind === "teams" ? L.notified(nameOf(a.to, r)) : a.text;
    const who = a.kind === "teams" ? "" : `${esc(nameOf(a.by, r))} · `;
    return `<li class="fx-h${a.kind === "teams" ? " is-teams" : ""}"><span class="fx-h-text">${esc(text)}</span>
      <span class="fx-h-meta">${who}<time datetime="${esc(a.at)}">${esc(DATE.format(new Date(a.at)))}</time></span></li>`;
  }).join("");
}

// Opens a 1:1 Teams chat with the IT contact, prefilled with the request.
// The contact's work email comes from the IT team list in the
// database (it_team()), matched by first name, so no staff email
// sits in this public repo. CONFIG.teamsContact.email can override it.
function contactEmail() {
  const c = CONFIG.teamsContact ?? {};
  if (c.email) return c.email;
  const m = team().find((t) => String(t.id).includes("@") && isContact(t));
  return m?.id ?? "";
}
function teamsChatUrl(r) {
  const email = contactEmail();
  if (!email) return "https://teams.microsoft.com/";
  const msg = encodeURIComponent(L.msgPrefill(r.id, r.title));
  return `https://teams.microsoft.com/l/chat/0/0?users=${encodeURIComponent(email)}&message=${msg}`;
}

function messageHTML(r) {
  const name = CONFIG.teamsContact?.name ?? "Dennis";
  if (isLead()) return "";
  return `<section class="fx-msg">
      <p><b>${esc(L.msgHead)}</b> ${esc(L.msgBody(name))}</p>
      <a class="btn" href="${esc(teamsChatUrl(r))}" target="_blank" rel="noopener">${esc(L.msgButton(name))}</a>
    </section>`;
}

function approvalBanner(r) {
  if (!approvalsOn()) return "";
  const a = r.approval;
  if (!a) return "";
  if (a.state === "pending") return `<p class="fx-banner fx-ap-pending">${esc(L.approvalPending(a.amount))}</p>`;
  if (a.state === "approved") return `<p class="fx-banner fx-ap-ok">${esc(L.approvalApproved(a.amount))}${a.decisionNote ? ` · “${esc(a.decisionNote)}”` : ""}</p>`;
  return `<p class="fx-banner fx-ap-no">${esc(L.approvalDeclined)}${a.decisionNote ? ` · “${esc(a.decisionNote)}”` : ""}</p>`;
}

function managePanel(r) {
  if (approvalsOn() && isRyan() && r.approval?.state === "pending") {
    return `<div class="panel fx-side-panel">
      <div class="panel-head"><h2>${esc(L.tabApprovals)}</h2></div>
      <p class="fx-amount">${esc(r.approval.amount || "No amount")}</p>
      ${r.approval.note ? `<p class="fx-apnote">${esc(r.approval.note)}</p>` : ""}
      <input type="text" class="fx-input" id="fx-dn-${r.id}" placeholder="Optional note back to Dennis" aria-label="Note back to Dennis">
      <div class="fx-side-acts">
        <button type="button" class="btn" data-act="approve" data-id="${r.id}">${esc(L.approve)}</button>
        <button type="button" class="btn btn-ghost" data-act="decline" data-id="${r.id}">${esc(L.decline)}</button>
      </div></div>`;
  }
  if (!isTeam() && !isRyan()) return "";
  const seg = CONFIG.statuses.map((s) => `<button type="button" class="fx-seg-btn${r.status === s.id ? " is-on" : ""}" data-act="status" data-val="${s.id}" aria-pressed="${r.status === s.id}">${esc(s.label)}</button>`).join("");
  const assign = `<option value="">${esc(L.unassigned)}</option>${team().map((t) =>
    `<option value="${esc(t.id)}"${r.assignee === t.id ? " selected" : ""}>${esc(t.name)}</option>`).join("")}`;
  const pri = CONFIG.priorities.map((p) => `<option value="${p.id}"${r.priority === p.id ? " selected" : ""}>${esc(p.label)}</option>`).join("");
  // Sending for approval is the lead's call (approvals are off for IT).
  const canSend = approvalsOn() && isLead() && r.approval?.state !== "pending" && r.status !== "done";
  return `<div class="panel fx-side-panel">
      <div class="panel-head"><h2>${esc(L.manage)}</h2></div>
      <span class="fx-label">${esc(L.status)}</span>
      <div class="fx-seg" role="group" aria-label="${esc(L.status)}">${seg}</div>
      <label class="fx-field"><span class="fx-label">${esc(L.assign)}</span>
        <select class="fx-select" data-act="assign">${assign}</select></label>
      <label class="fx-field fx-vendor" ${r.assignee === "vendor" ? "" : "hidden"}><span class="fx-label">Vendor name</span>
        <input class="fx-input" data-act="vendor" value="${esc(r.vendor ?? "")}" placeholder="Who's doing the work"></label>
      <label class="fx-field"><span class="fx-label">${esc(L.priority)}</span>
        <select class="fx-select" data-act="priority">${pri}</select></label>
      <span class="fx-label">${esc(L.areaPick)}</span>
      <div class="fx-area-pick" role="group" aria-label="${esc(L.areaPick)}">${[...campuses(), { id: "all", code: L.areaAllShort, name: L.areaEveryone }].map((c) =>
        `<button type="button" class="fx-chip${areasOf(r).includes(c.id) ? " is-on" : ""}" data-act="area" data-val="${esc(c.id)}" aria-pressed="${areasOf(r).includes(c.id)}" title="${esc(c.name)}" aria-label="${esc(c.name)}">${esc(c.code || c.name)}</button>`).join("")}</div>
      <p class="fx-area-hint">${esc(L.areaHint)}</p>
      <div class="fx-notebox">
        <span class="fx-label">${esc(L.noteHead)}</span>
        <textarea class="fx-input" id="fx-note" rows="3" maxlength="2000" placeholder="${esc(L.notePlaceholder)}"></textarea>
        <div class="fx-note-who" role="radiogroup" aria-label="${esc(L.noteWho)}">
          <label class="fx-note-opt is-private"><input type="radio" name="fx-note-who" value="private" checked>
            <span>${IC.lock}<b>${esc(L.notePrivate)}</b><small>${esc(L.notePrivateHint)}</small></span></label>
          <label class="fx-note-opt is-public"><input type="radio" name="fx-note-who" value="public">
            <span>${IC.eye}<b>${esc(L.notePublic)}</b><small>${esc(L.notePublicHint)}</small></span></label>
        </div>
        <button type="button" class="btn btn-small" data-act="add-note">${esc(L.noteAdd)}</button>
      </div>
      ${canSend ? `<details class="fx-approve-box">
        <summary>${esc(L.sendApproval)}</summary>
        <label class="fx-field"><span class="fx-label">${esc(L.approvalAmount)}</span>
          <input class="fx-input" id="fx-amt" inputmode="decimal" placeholder="$0"></label>
        <label class="fx-field"><span class="fx-label">${esc(L.approvalNote)}</span>
          <textarea class="fx-input" id="fx-apn" rows="2"></textarea></label>
        <button type="button" class="btn" data-act="send-approval">${esc(L.approvalSend)}</button>
      </details>` : ""}
    </div>`;
}

function detailView(id) {
  const r = state.requests.find((x) => String(x.id) === String(id));
  const back = seesAll() ? `${BASE}/queue` : `${BASE}/mine`;
  if (!r || !visible(r)) {
    return `<a class="fx-back" href="${back}">${IC.back}${esc(L.back)}</a>
      <p class="empty">That request isn't here, or it isn't yours to see.</p>`;
  }
  if (!DEMO && r.photos === undefined) {
    r.photos = [];
    store.photoLinks(r.id).then((p) => { r.photos = p; if (p.length && current()?.id === r.id) render(); });
  }
  const t = typeOf(r.type);
  const facts = [
    [L.detailCampus, campusName(r.campus)],
    [L.detailLocation, r.location],
    [L.detailRequested, nameOf(r.requester.id, r)],
    [L.detailSubmitted, `${DATE.format(new Date(r.createdAt))} (${ago(r.createdAt)})`],
    [L.detailAssigned, assigneeName(r)],
  ];
  if (r.keys) {
    if (r.keys.who) facts.push([L.detailWho, r.keys.who]);
    if (r.keys.where) facts.push([L.detailWhere, r.keys.where]);
    if (r.keys.needBy) facts.push([L.detailNeedBy, DAY_ONLY.format(new Date(r.keys.needBy))]);
  }
  const photos = r.photos?.length ? `<div class="fx-gallery">${r.photos.map((p, i) =>
    `<button type="button" class="fx-gal" data-act="zoom" data-i="${i}" aria-label="View photo ${i + 1}"><img src="${photoSrc(p.url)}" alt="${esc(p.name)}"></button>`).join("")}</div>` : "";
  const manage = managePanel(r);
  return `<a class="fx-back" href="${back}">${IC.back}${esc(L.back)}</a>
    ${state.justSent === r.id ? sentHTML(r) : ""}
    <div class="fx-detail${manage ? "" : " is-solo"}" data-id="${r.id}">
      <div class="fx-detail-main">
        <div class="fx-dmeta"><span class="fx-id">#${r.id}</span><span class="fx-dtype">${IC[t.icon]}${esc(t.label)}</span>${statusPill(r)}${priPill(r)}</div>
        <div class="fx-dtitle-row"><h1 class="fx-dtitle">${esc(r.title)}</h1><span class="fx-dtitle-acts">${editLink(r)}${archiveButton(r)}</span></div>
        ${isArchived(r) ? `<p class="fx-banner fx-archived-banner">${IC.archive}<span>${esc(L.archivedBanner(DAY.format(new Date(r.archivedAt)), r.archivedBy || ""))}</span></p>` : ""}
        ${approvalBanner(r)}
        ${isArea(r) ? `<p class="fx-banner fx-area-banner">${IC.users}<span><b>${esc(L.areaHead)} · ${esc(areaText(r))}.</b> ${esc(seesAll() ? L.areaBannerTeam : L.areaBannerStaff)}</span></p>` : ""}
        <dl class="fx-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        ${r.summary ? `<p class="fx-summary">${esc(r.summary)}</p>` : ""}
        ${r.details ? `<p class="fx-details">${esc(r.details)}</p>` : ""}
        ${photos}
        ${messageHTML(r)}
        <section class="fx-history">
          <h2 class="fx-h-head">${esc(L.timeline)}</h2>
          <ol class="fx-timeline">${timelineHTML(r)}</ol>
        </section>
      </div>
      ${manage ? `<aside class="fx-detail-side">${manage}</aside>` : ""}
    </div>`;
}

// Drop-down confirmation after Send (Ryan, Nov 30): says it arrived, what
// happens next, and who to talk to with questions.
function sentHTML(r) {
  const p = priOf(r.priority);
  return `<section class="fx-sent${r.priority === "urgent" ? " is-urgent" : ""}" role="status" aria-live="polite" tabindex="-1" id="fx-sent">
      <span class="fx-sent-ic" aria-hidden="true">${IC.check}</span>
      <div class="fx-sent-body">
        <h2>${esc(L.sentTitle(r.id))}</h2>
        <p>${esc(L.sentNext(p.label, p.blurb)).replace(esc(p.label), `<b class="fx-sent-pri">${esc(p.label)}</b>`)}</p>
        ${r.priority === "urgent" ? `<p class="fx-sent-urgent">${esc(L.sentUrgent)}</p>` : ""}
        <p class="fx-sent-who">${esc(L.sentWho)}</p>
        <div class="fx-sent-actions">
          <a class="btn btn-small" href="${BASE}/edit/${r.id}">${esc(L.editRequest)}</a>
          <button type="button" class="btn btn-ghost btn-small" data-act="sent-close">${esc(L.sentClose)}</button>
        </div>
      </div>
    </section>`;
}

/* ================= changes ================= */
// Every change writes an activity line and, where someone should hear about
// it, a Teams line. In the real version the Teams lines are actual messages
// sent by a Power Automate flow.
function log(r, text, extra = {}) {
  r.activity.push({ at: new Date().toISOString(), by: actor(), text, ...extra });
}
function notify(r, to, text) {
  if (!to || to === actor() || to === "vendor") return;
  r.activity.push({ at: new Date().toISOString(), by: "system", kind: "teams", to, text });
}
const current = () => {
  const id = mountEl?.querySelector(".fx-detail")?.dataset.id;
  return state.requests.find((r) => String(r.id) === id);
};

function setStatus(r, val) {
  if (r.status === val) return;
  const was = r.status;
  r.status = val;
  r.closedAt = val === "done" ? new Date().toISOString() : null;
  log(r, changeText("status", was, val));
  notify(r, r.requester.id, val === "done" ? "Your request is done" : `Your request is now ${statusOf(val).label}`);
}
function setAssignee(r, val) {
  const was = r.assignee;
  r.assignee = val || null;
  log(r, changeText("assign", was, val || null, (x) => nameOf(x)));
  if (val && val !== "vendor") notify(r, val, "Assigned to you");
  if (val && r.status === "new") { r.status = "progress"; log(r, changeText("status", "new", "progress")); }
}
function decide(r, approved) {
  const note = document.getElementById(`fx-dn-${r.id}`)?.value.trim() ?? "";
  r.approval = { ...r.approval, state: approved ? "approved" : "declined", decisionNote: note, decidedAt: new Date().toISOString() };
  log(r, `${approved ? "Approved" : "Declined"}${r.approval.amount ? ` · ${r.approval.amount}` : ""}${note ? `: ${note}` : ""}`);
  notify(r, r.approval.by ?? "dennis", approved ? "Ryan approved it" : "Ryan declined it");
  save();
  ctx.toast(approved ? `#${r.id} approved. Dennis got a Teams message.` : `#${r.id} declined. Dennis got a Teams message.`);
  render();
}

/* ================= events ================= */
function wire() {
  if (mountEl.dataset.itWired) return;
  mountEl.dataset.itWired = "1";

  mountEl.addEventListener("click", (e) => {
    const t = e.target.closest("[data-viewer],[data-act],[data-filter]");
    if (!t || !mountEl.querySelector(".it-root")?.contains(t)) return;
    if (t.matches("select,input,textarea")) return;   // handled on change/input

    if (t.dataset.viewer) {
      state.viewer = t.dataset.viewer;
      write(VIEWER, state.viewer);
      state.filters.who = "all";
      // Stay on a request if the new viewer can see it; otherwise go home.
      const r = current();
      go(r && visible(r) ? `${BASE}/r/${r.id}` : BASE);
      return;
    }
    if (t.dataset.filter) {
      state.filters[t.dataset.filter] = t.dataset.val;
      render();
      return;
    }
    const r = current();
    const id = t.dataset.id && state.requests.find((x) => String(x.id) === t.dataset.id);
    switch (t.dataset.act) {
      case "del-note": {
        if (!r || !(isTeam() || isRyan())) break;
        if (!confirm(L.noteDeleteConfirm)) break;
        const key = t.dataset.note;
        if (!DEMO) {
          if (state.busy || noSave()) break;
          state.busy = true;
          store.deleteNote(Number(key))
            .then(async () => { const photos = r.photos; await reload(); const f = state.requests.find((x) => x.id === r.id); if (f && photos) f.photos = photos; ctx.toast(L.noteDeleted); })
            .catch((e) => { console.warn("[it] delete note:", e?.message); ctx.toast(L.saveFailed); })
            .finally(() => { state.busy = false; render(); });
          break;
        }
        // Demo notes have no id; they're addressed by their place in the list.
        const i = Number(key);
        if (r.activity[i]?.note) r.activity.splice(i, 1);
        save(); ctx.toast(L.noteDeleted); render();
        break;
      }
      case "add-note": {
        const box = document.getElementById("fx-note");
        const body = box?.value.trim();
        if (!r || !body) { box?.focus(); break; }
        const isPrivate = mountEl.querySelector('input[name="fx-note-who"]:checked')?.value !== "public";
        if (!DEMO) {
          if (state.busy || noSave()) break;
          state.busy = true;
          store.addNote(r.id, body, isPrivate)
            .then(async () => { const photos = r.photos; await reload(); const f = state.requests.find((x) => x.id === r.id); if (f && photos) f.photos = photos; ctx.toast(isPrivate ? L.noteSavedPrivate : L.noteSavedPublic); })
            .catch((e) => { console.warn("[it] note:", e?.message); ctx.toast(L.saveFailed); })
            .finally(() => { state.busy = false; render(); });
          break;
        }
        log(r, body, { note: true, internal: isPrivate });
        save(); ctx.toast(isPrivate ? L.noteSavedPrivate : L.noteSavedPublic); render();
        break;
      }
      case "archive":
      case "unarchive": {
        if (!r) break;
        const on = t.dataset.act === "archive";
        if (on && !confirm(L.archiveConfirm)) break;
        if (!DEMO) { saveReal(r, { archived_at: on ? new Date().toISOString() : null }); break; }
        r.archivedAt = on ? new Date().toISOString() : null;
        r.archivedBy = on ? (nameOf(actor(), r)) : "";
        log(r, on ? "Archived" : "Restored from archive");
        save(); ctx.toast(on ? L.archivedToast : L.restoredToast); render();
        break;
      }
      case "filters": {
        state.filtersOpen = !state.filtersOpen;
        document.getElementById("fx-fpanel")?.classList.toggle("is-open", state.filtersOpen);
        t.setAttribute("aria-expanded", String(state.filtersOpen));
        break;
      }
      case "sent-close": {
        state.justSent = null;
        const box = document.getElementById("fx-sent");
        if (box) { box.classList.add("is-closing"); setTimeout(() => box.remove(), 220); }
        break;
      }
      case "reset":
        state.requests = demoRequests();
        state.filters = { status: "open", who: "all", campus: "all", priority: "all", q: "",
                          mineStatus: "open", mineCampus: "all", minePriority: "all" };
        save(); ctx.toast("Demo data reset."); go(BASE);
        break;
      case "area": {
        const v = t.dataset.val;
        const had = areasOf(r);
        let next = had.includes(v) ? had.filter((x) => x !== v)
          : v === "all" ? ["all"] : [...had.filter((x) => x !== "all"), v];
        next = campuses().map((c) => c.id).concat("all").filter((x) => next.includes(x));
        if (!DEMO) { saveReal(r, { area_campuses: next.length ? next : null }); break; }
        r.areas = next;
        log(r, changeText("areas", had, next));
        save(); render();
        break;
      }
      case "status":
        if (!DEMO) { saveReal(r, { status: t.dataset.val }); break; }
        setStatus(r, t.dataset.val); save(); render();
        break;
      case "send-approval": {
        const amt = document.getElementById("fx-amt").value.trim();
        const note = document.getElementById("fx-apn").value.trim();
        const amount = amt && !amt.startsWith("$") ? `$${amt}` : amt;
        r.approval = { state: "pending", amount, note, by: actor(), at: new Date().toISOString() };
        log(r, `Sent to Ryan for approval${amount ? ` · ${amount}` : ""}`);
        notify(r, CONFIG.approver.id, `Approval needed${amount ? ` · ${amount}` : ""}`);
        save(); ctx.toast(`Sent to Ryan. He got a Teams message.`); render();
        break;
      }
      case "approve": decide(id || r, true); break;
      case "decline": decide(id || r, false); break;
      case "unphoto":
        state.draftPhotos.splice(Number(t.dataset.i), 1); drawDraftPhotos();
        break;
      case "zoom": {
        const p = r?.photos?.[Number(t.dataset.i)];
        if (!p) break;
        const box = document.createElement("div");
        box.className = "fx-zoom";
        box.innerHTML = `<img src="${photoSrc(p.url)}" alt="${esc(p.name)}"><button type="button" aria-label="Close">${IC.x}</button>`;
        box.addEventListener("click", () => box.remove());
        document.body.appendChild(box);
        break;
      }
    }
  });

  mountEl.addEventListener("change", async (e) => {
    const t = e.target;
    if (!t.closest(".it-root")) return;
    if (t.matches("select[data-filter]")) {
      state.filters[t.dataset.filter] = t.value;
      if (t.dataset.filter === "who" && !DEMO && !viewingAs()) write(WHO_KEY + state.viewer, t.value);
      render(); return;
    }
    if (t.matches('input[name="type"]')) {
      mountEl.querySelectorAll("[data-for]").forEach((el) => { el.hidden = el.dataset.for !== t.value; });
      return;
    }
    if (t.matches('input[name="priority"]')) {
      document.getElementById("fx-emergency").hidden = t.value !== "urgent";
      return;
    }
    if (t.matches('input[name="campus"]')) { mountEl.querySelector('[data-err="campus"]').hidden = true; return; }
    if (t.id === "fx-file") {
      for (const file of [...t.files].slice(0, 4 - state.draftPhotos.length)) {
        try { state.draftPhotos.push({ name: file.name, url: await shrink(file) }); }
        catch { ctx.toast(`Couldn't read ${file.name}.`); }
      }
      t.value = "";
      drawDraftPhotos();
      return;
    }
    const r = current();
    if (!r) return;
    if (!DEMO) {
      if (t.dataset.act === "assign") {
        const vendor = t.value === "vendor";
        saveReal(r, { assignee_email: vendor || !t.value ? null : t.value,
                      vendor: vendor ? (r.vendor || "Vendor") : null,
                      ...(t.value && r.status === "new" ? { status: "progress" } : {}) });
      }
      if (t.dataset.act === "priority") saveReal(r, { priority: t.value });
      if (t.dataset.act === "vendor") saveReal(r, { vendor: t.value.trim() || "Vendor", assignee_email: null });
      return;
    }
    if (t.dataset.act === "assign") { setAssignee(r, t.value); save(); render(); }
    if (t.dataset.act === "priority") {
      log(r, changeText("priority", r.priority, t.value)); r.priority = t.value; save(); render();
    }
    if (t.dataset.act === "vendor") { log(r, changeText("vendor", r.vendor, t.value.trim())); r.vendor = t.value.trim(); save(); render(); }
  });

  mountEl.addEventListener("input", (e) => {
    if (!e.target.closest(".it-root")) return;
    if (e.target.id === "fx-q") { state.filters.q = e.target.value; applySearch(); }
    if (e.target.name && e.target.closest("#fx-form")) {
      const err = mountEl.querySelector(`[data-err="${e.target.name}"]`);
      if (err && e.target.value.trim()) err.hidden = true;
    }
  });

  mountEl.addEventListener("submit", (e) => {
    if (!e.target.closest(".it-root")) return;
    if (e.target.id === "fx-form") { e.preventDefault(); submitForm(e.target); return; }
  });
}

/* ================= entry ================= */
function render() {
  if (!mountEl) return;
  const parts = location.hash.replace(/^#\/?/, "").split("/");
  let page = (parts[1] ?? "").toLowerCase();
  const arg = parts[2];
  if (!page) page = seesAll() ? "queue" : "mine";
  if (page === "queue" && !seesAll()) page = "mine";
  if (page === "approvals" && (!isRyan() || !approvalsOn())) page = seesAll() ? "queue" : "mine";
  if (page !== "r" || String(arg) !== String(state.justSent)) state.justSent = null;   // the confirmation shows once
  if (!state.ready) {
    mountEl.innerHTML = `<div class="it-root">${headHTML(page)}<p class="empty fx-none">${esc(state.failed ? L.loadFailed : L.loading)}</p></div>`;
    return;
  }

  const editing = page === "edit" ? state.requests.find((x) => String(x.id) === String(arg)) : null;
  const body = page === "edit" ? (editing && canEdit(editing) ? newView(editing) : detailView(arg))
    : page === "new" ? newView()
    : page === "r" ? detailView(arg)
    : page === "queue" ? queueView()
    : page === "approvals" ? approvalsView()
    : mineView();
  mountEl.innerHTML = `<div class="it-root">${demoBar()}${body}</div>`;
  if (page === "queue") applySearch();
  if (page === "new") drawDraftPhotos();
  document.title = `IT · Staff Hub | Cornerstone Fellowship`;
}

// Phone app (Ryan, Dec 2): the team opens to "Assigned to me" and each
// person's last Assigned-to choice is remembered on their own device.
const WHO_KEY = "cf-it-who:";
function startWho() {
  const saved = viewingAs() ? null : read(WHO_KEY + state.viewer);
  const valid = ["all", "none", ...team().map((t) => t.id)];
  if (saved && valid.includes(saved)) return saved;
  return isTeam() ? state.viewer : "all";
}

// Real mode: the person's role comes from the database (my_roles): admin
// sees everything like Ryan; the IT team works the queue; everyone
// else sees their own requests.
async function loadReal() {
  try {
    const who = await store.whoAmI();
    state.team = who.team;
    // Viewing as someone (Dec 1): their role, not the admin's. Only the IT
    // team gets the queue; everyone else sees their own requests.
    const va = viewingAs() ? ctx.viewAsEmail.toLowerCase() : null;
    store.setViewAs(va);
    state.viewer = va ? (who.team.some((t) => t.id === va) ? va : "staff")
      : who.roles.includes("admin") ? "ryan"
      : who.roles.includes("it") && who.team.some((t) => t.id === who.email) ? who.email : "staff";
    state.filters.who = startWho();
    await reload();
  } catch (e) {
    console.warn("[it] load:", e?.message);
    state.failed = true;
  }
  render();
}

export function mountIT(el, context = {}) {
  mountEl = el;
  ctx = { ...ctx, ...context };
  if ("homeCampusCode" in context) {
    ctxHomeCampus = campuses().find((c) => c.code === context.homeCampusCode)?.id ?? null;
  }
  if (!DEMO) {
    wire();
    const va = context.viewAsEmail ?? null;
    if (va !== state.viewAsEmail) {   // started or stopped viewing as someone
      state.viewAsEmail = va;
      state.ready = false;
      state.filters.who = "all";
    }
    if (!state.ready && !state.loading) { state.loading = true; loadReal().finally(() => { state.loading = false; }); }
    render();
    return;
  }
  if (ctx.followHub) {
    // Dennis and Ryan get their IT role; everyone else is staff.
    const first = String(ctx.userName ?? "").toLowerCase();
    const role = CONFIG.viewers.find((v) => v.id !== "staff" && v.label.toLowerCase() === first)?.id ?? "staff";
    if (role !== state.viewer) {
      state.viewer = role;
      state.filters.who = "all";
    }
  }
  wire();
  render();
}
