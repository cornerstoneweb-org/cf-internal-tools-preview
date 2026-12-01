// The Ideas board (Ryan, 2026-11-30): staff share ideas for the Staff Hub and
// vote them up or down; Ryan (admin) sets each idea's status and can hide one.
// Ideas show no names and no dates (who shared it is stored, private to
// admin in Supabase). Each person has one vote per idea, up or
// down, which they can change or take back as often as they like.
//
// Who sees and changes what is decided by RLS (db/migrations/0024_ideas.sql),
// not by this file. Votes are private: the page reads only the person's own
// votes plus totals from idea_vote_counts().
//
// On the preview site the board runs on made-up ideas kept in this browser,
// so testing there never writes to the real database.

import { getClient } from "../../shared/js/supabase.js";
import { CONFIG } from "./config.js";
import { PREVIEW_HOSTS } from "../../config/site.config.js";

const L = CONFIG.labels.ideas;
const DEMO = PREVIEW_HOSTS.includes(location.hostname) || new URLSearchParams(location.search).has("demo");
const DEMO_KEY = "cf-ideas-demo-v1";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Order on the page: what's being built, what's planned, the open ideas by
// votes, then finished and "not now" folded away.
const STATUSES = [
  { id: "building", label: L.statusBuilding },
  { id: "planned",  label: L.statusPlanned },
  { id: "review",   label: L.statusReview },
  { id: "done",     label: L.statusDone },
  { id: "notnow",   label: L.statusNotNow },
];
const statusLabel = (id) => STATUSES.find((s) => s.id === id)?.label ?? id;

let state = { ideas: [], votes: new Map(), mine: new Map(), sort: "votes", formOpen: false, busy: false };
let el = null;
let ctx = { isAdmin: false, toast: () => {} };

/* ---------- data ---------- */
function demoSeed() {
  const ago = (d) => new Date(Date.now() - d * 86400000).toISOString();
  return {
    ideas: [
      { id: 3, title: "Shout-outs board", details: "A place to thank a teammate for something they did this week.", status: "planned", hidden: false, created_at: ago(9) },
      { id: 2, title: "Staff Hub on my phone's home screen", details: "Open it like an app without finding the link.", status: "review", hidden: false, created_at: ago(5) },
      { id: 1, title: "Room reservation guides for every campus", details: "", status: "done", hidden: false, created_at: ago(20) },
    ],
    votes: { 3: 6, 2: 4, 1: 2 },
    mine: [[3, 1]],
  };
}
function demoLoad() {
  try { const d = JSON.parse(localStorage.getItem(DEMO_KEY) ?? "null"); if (d?.ideas && Array.isArray(d.mine?.[0] ?? [])) return d; } catch { /* fresh */ }
  return demoSeed();
}
function demoSave(d) { try { localStorage.setItem(DEMO_KEY, JSON.stringify(d)); } catch { /* fine */ } }

async function load() {
  if (DEMO) {
    const d = demoLoad();
    state.ideas = d.ideas;
    state.votes = new Map(Object.entries(d.votes).map(([k, v]) => [Number(k), v]));
    state.mine = new Map(d.mine);
    return;
  }
  const supabase = await getClient();
  const [ideas, counts, mine] = await Promise.all([
    supabase.from("ideas").select("id, title, details, status, hidden, created_at").order("created_at", { ascending: false }),
    supabase.rpc("idea_vote_counts"),
    supabase.from("idea_votes").select("idea_id, value"),
  ]);
  if (ideas.error) throw ideas.error;
  state.ideas = ideas.data;
  state.votes = new Map((counts.data ?? []).map((c) => [c.idea_id, c.votes]));
  state.mine = new Map((mine.data ?? []).map((v) => [v.idea_id, v.value]));
}

function demoState() {
  return { ideas: state.ideas, votes: Object.fromEntries(state.votes), mine: [...state.mine.entries()] };
}

async function addIdea(title, details) {
  if (DEMO) {
    const id = Math.max(0, ...state.ideas.map((i) => i.id)) + 1;
    state.ideas.unshift({ id, title, details, status: "review", hidden: false, created_at: new Date().toISOString() });
    demoSave(demoState());
    return;
  }
  const supabase = await getClient();
  const { error } = await supabase.from("ideas").insert({ title, details: details || null });
  if (error) throw error;
  await load();
}

// dir = 1 (up) or -1 (down). Same button again takes the vote back; the
// other button switches it.
async function vote(id, dir) {
  const was = state.mine.get(id) ?? 0;
  const now = was === dir ? 0 : dir;
  if (DEMO) {
    if (now) state.mine.set(id, now); else state.mine.delete(id);
    state.votes.set(id, (state.votes.get(id) ?? 0) - was + now);
    demoSave(demoState());
    return;
  }
  const supabase = await getClient();
  const q = !now ? supabase.from("idea_votes").delete().eq("idea_id", id)
    : was ? supabase.from("idea_votes").update({ value: now }).eq("idea_id", id)
    : supabase.from("idea_votes").insert({ idea_id: id, value: now });
  const { error } = await q;
  if (error) throw error;
  await load();
}

async function updateIdea(id, changes) {
  if (DEMO) {
    Object.assign(state.ideas.find((i) => i.id === id) ?? {}, changes);
    demoSave(demoState());
    return;
  }
  const supabase = await getClient();
  const { error } = await supabase.from("ideas").update(changes).eq("id", id);
  if (error) throw error;
  await load();
}

/* ---------- drawing ---------- */
// Thumbs up / thumbs down (Ryan, Nov 30).
const UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v10H4V10z"/><path d="M7 10l4-7c1.4 0 2.3 1.1 2 2.4L12.4 9H18a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 16.8 20H7"/></svg>';
const DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 14V4H4v10z"/><path d="M7 14l4 7c1.4 0 2.3-1.1 2-2.4L12.4 15H18a2 2 0 0 0 2-2.3l-1.2-7A2 2 0 0 0 16.8 4H7"/></svg>';

function card(i) {
  const n = state.votes.get(i.id) ?? 0;
  const mine = state.mine.get(i.id) ?? 0;
  const admin = ctx.isAdmin ? `<div class="idea-admin">
      <label><span class="sr-only">${esc(L.statusLabel)}</span>
        <select class="idea-status-pick" data-id="${i.id}" aria-label="${esc(L.statusLabel)}">${STATUSES.map((s) =>
          `<option value="${s.id}"${s.id === i.status ? " selected" : ""}>${esc(s.label)}</option>`).join("")}</select></label>
      <button type="button" class="linkish" data-hide="${i.id}">${esc(i.hidden ? L.unhide : L.hide)}</button>
    </div>` : "";
  return `<li class="idea${i.hidden ? " is-hidden" : ""}">
      <div class="idea-main">
        <div class="idea-top"><b>${esc(i.title)}</b><span class="idea-pill idea-${esc(i.status)}">${esc(statusLabel(i.status))}</span>
          ${i.hidden ? `<span class="idea-pill idea-hidden">${esc(L.hiddenTag)}</span>` : ""}</div>
        ${i.details ? `<p>${esc(i.details)}</p>` : ""}
        ${i.status !== "review" ? "" : `<div class="idea-vote" role="group" aria-label="${esc(L.voteGroup(i.title))}">
        <button type="button" class="idea-up${mine === 1 ? " is-on" : ""}" data-vote="${i.id}" data-dir="1" aria-pressed="${mine === 1}" aria-label="${esc(L.upAria)}">${UP}</button>
        <b aria-label="${esc(L.scoreAria(n))}">${n}</b>
        <button type="button" class="idea-down${mine === -1 ? " is-on" : ""}" data-vote="${i.id}" data-dir="-1" aria-pressed="${mine === -1}" aria-label="${esc(L.downAria)}">${DOWN}</button>
        </div>`}
        ${admin}
      </div>
    </li>`;
}

function sorted(list) {
  return [...list].sort((a, b) => state.sort === "new"
    ? new Date(b.created_at) - new Date(a.created_at)
    : (state.votes.get(b.id) ?? 0) - (state.votes.get(a.id) ?? 0) || new Date(b.created_at) - new Date(a.created_at));
}

function group(title, list, open = true) {
  if (!list.length) return "";
  const inner = `<ul class="idea-list">${sorted(list).map(card).join("")}</ul>`;
  return open
    ? `<section class="idea-group"><h2>${esc(title)} <span class="idea-count">${list.length}</span></h2>${inner}</section>`
    : `<details class="idea-group idea-fold"><summary><span>${esc(title)}</span><span class="idea-count">${list.length}</span></summary>${inner}</details>`;
}

function head() {
  return `<div class="page-head has-accent" style="--sec:var(--sec-guides)">
      <div><h1 class="page-title">${esc(L.title)}</h1><p class="page-sub">${esc(L.sub)}</p></div>
    </div>`;
}

function draw() {
  if (!el) return;
  // Hidden ideas show only to admin. The database already does this for
  // staff; this covers Ryan using "view as", where the database still sees
  // him as admin but the page should look like the person he's viewing as.
  const shown = ctx.isAdmin ? state.ideas : state.ideas.filter((i) => !i.hidden);
  const by = (s) => shown.filter((i) => i.status === s);
  const form = state.formOpen ? `<form class="dcard idea-form" id="idea-form" novalidate>
      <label class="idea-field"><span>${esc(L.formTitle)}</span>
        <input name="title" maxlength="120" required placeholder="${esc(L.formTitlePh)}"></label>
      <label class="idea-field"><span>${esc(L.formDetails)}</span>
        <textarea name="details" rows="3" maxlength="1000" placeholder="${esc(L.formDetailsPh)}"></textarea></label>
      <p class="idea-hint">${esc(L.formHint)}</p>
      <div class="idea-form-acts"><button type="submit" class="btn">${esc(L.formSubmit)}</button>
        <button type="button" class="btn btn-ghost" data-act="cancel">${esc(L.formCancel)}</button></div>
    </form>` : "";
  el.innerHTML = `${head()}
    <div class="idea-bar">
      ${state.formOpen ? "" : `<button type="button" class="btn" data-act="new">${esc(L.share)}</button>`}
      <label class="idea-sort">${esc(L.sortLabel)}
        <select data-act="sort"><option value="votes"${state.sort === "votes" ? " selected" : ""}>${esc(L.sortVotes)}</option>
        <option value="new"${state.sort === "new" ? " selected" : ""}>${esc(L.sortNew)}</option></select></label>
    </div>
    ${form}
    ${shown.length ? "" : `<p class="empty-soft">${esc(L.empty)}</p>`}
    ${group(L.groupBuilding, by("building"))}
    ${group(L.groupPlanned, by("planned"))}
    ${group(L.groupReview, by("review"))}
    ${group(L.groupDone, by("done"), false)}
    ${group(L.groupNotNow, by("notnow"), false)}`;
  if (state.formOpen) el.querySelector('#idea-form input[name="title"]')?.focus();
}

async function run(fn, okMsg) {
  if (state.busy) return;
  state.busy = true;
  try { await fn(); if (okMsg) ctx.toast(okMsg); }
  catch (e) { console.warn("[ideas]", e?.message); ctx.toast(L.saveFailed); }
  finally { state.busy = false; draw(); }
}

function wire() {
  if (el.dataset.ideasWired) return;
  el.dataset.ideasWired = "1";
  el.addEventListener("click", (e) => {
    if (!el.querySelector(".idea-bar")) return;   // another page is drawn here now
    const t = e.target.closest("[data-vote],[data-hide],[data-act]");
    if (!t || t.matches("select")) return;
    if (t.dataset.vote) return run(() => vote(Number(t.dataset.vote), Number(t.dataset.dir)));
    if (t.dataset.hide) {
      const i = state.ideas.find((x) => x.id === Number(t.dataset.hide));
      if (i) run(() => updateIdea(i.id, { hidden: !i.hidden }), i.hidden ? L.unhidden : L.hidden);
      return;
    }
    if (t.dataset.act === "new") { state.formOpen = true; draw(); }
    if (t.dataset.act === "cancel") { state.formOpen = false; draw(); }
  });
  el.addEventListener("change", (e) => {
    if (!el.querySelector(".idea-bar")) return;
    const t = e.target;
    if (t.dataset.act === "sort") { state.sort = t.value; draw(); }
    if (t.classList.contains("idea-status-pick")) run(() => updateIdea(Number(t.dataset.id), { status: t.value }), L.statusSaved);
  });
  el.addEventListener("submit", (e) => {
    if (e.target.id !== "idea-form") return;
    e.preventDefault();
    const fd = new FormData(e.target);
    const title = String(fd.get("title") ?? "").trim();
    const details = String(fd.get("details") ?? "").trim();
    if (title.length < 3) { e.target.querySelector('input[name="title"]').focus(); ctx.toast(L.titleNeeded); return; }
    state.formOpen = false;
    run(() => addIdea(title, details), L.thanks);
  });
}

let ticket = 0;
export async function mountIdeas(target, context = {}) {
  el = target;
  ctx = { ...ctx, ...context };
  const mine = ++ticket;
  el.innerHTML = `${head()}<p class="empty-soft">${esc(L.loading)}</p>`;
  try { await load(); }
  catch (e) {
    console.warn("[ideas]", e?.message);
    if (mine === ticket) el.innerHTML = `${head()}<p class="empty-soft">${esc(L.loadFailed)}</p>`;
    return;
  }
  if (mine !== ticket) return;
  wire();
  draw();
}
