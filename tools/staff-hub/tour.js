// First-login guided tour (Dec 2, 2026; Ryan picked the "Spotlight" look, A).
//
// The page dims, one part of it is lit with a teal ring, and a card beside it
// explains it. People can skip at any time and replay it from the account
// menu. On phones the card sits at the bottom (or top) of the screen and the
// tour opens the side menu for stops that live there.
//
// "Seen" is a flag in this browser's localStorage, keyed by the account's
// user id. No new personal data and nothing in the database: a person on a
// new computer just sees the tour once more, and can skip it.
//
// Copy lives in config.js (labels.tour).

const SEEN_PREFIX = "cf-hub-tour-seen:";
const DESKTOP = "(min-width: 1000px)";
const PAD = 6;     // space between the lit element and its ring
const GAP = 16;    // space between the ring and the card

export function tourSeen(userId) {
  try { return localStorage.getItem(SEEN_PREFIX + userId) === "1"; } catch { return true; }
}
function markSeen(userId) {
  try { localStorage.setItem(SEEN_PREFIX + userId, "1"); } catch { /* fine: it shows again next time */ }
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Is this element actually on screen (not display:none, not in a closed menu)?
function visible(el) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}

/**
 * steps: [{ title, body, target?: { desktop?: selector, phone?: selector }, menu?: true }]
 *   target missing = a centered card (welcome). menu = on phones, open the side
 *   menu first. A step whose target isn't on the page is skipped.
 * opts: { userId, labels, openMenu, closeMenu }
 */
export function startTour(steps, { userId, labels: L, openMenu, closeMenu }) {
  document.getElementById("tour")?.remove();
  const isDesk = () => matchMedia(DESKTOP).matches;
  const live = steps.filter((s) => !s.target || document.querySelector(isDesk() ? s.target.desktop : s.target.phone));
  if (!live.length) return;

  const root = document.createElement("div");
  root.id = "tour";
  root.className = "tour";
  root.innerHTML = `<div class="tour-block"></div><div class="tour-ring" aria-hidden="true"></div>
    <div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-h" aria-describedby="tour-p" tabindex="-1">
      <span class="tour-arrow" aria-hidden="true"></span>
      <button type="button" class="tour-skip">${esc(L.skip)}</button>
      <p class="tour-k" id="tour-k"></p>
      <h2 id="tour-h"></h2>
      <p class="tour-p" id="tour-p"></p>
      <div class="tour-row">
        <div class="tour-dots" aria-hidden="true">${live.map(() => "<i></i>").join("")}</div>
        <button type="button" class="btn btn-ghost tour-back">${esc(L.back)}</button>
        <button type="button" class="btn tour-next"></button>
      </div>
    </div>`;
  document.body.appendChild(root);
  document.body.classList.add("tour-on");
  const card = root.querySelector(".tour-card");
  const ring = root.querySelector(".tour-ring");
  const arrow = root.querySelector(".tour-arrow");
  const back = root.querySelector(".tour-back");
  const next = root.querySelector(".tour-next");
  const before = document.activeElement;
  let i = 0;
  let target = null;
  let menuOpen = false;

  function place() {
    const desk = isDesk();
    card.className = "tour-card";
    arrow.hidden = true;
    if (!target || !visible(target)) {
      // Welcome and wrap-up: centered card, page fully dimmed.
      ring.style.cssText = "left:50%;top:50%;width:0;height:0;box-shadow:0 0 0 9999px rgba(22,33,28,.58);";
      card.classList.add("is-center");
      card.style.cssText = "";
      return;
    }
    const r = target.getBoundingClientRect();
    ring.style.cssText = `left:${r.left - PAD}px;top:${r.top - PAD}px;width:${r.width + PAD * 2}px;height:${r.height + PAD * 2}px;`;
    if (!desk) {
      // Phones: a sheet at the bottom, or the top when the lit part is low.
      card.classList.add(r.top + r.height / 2 > innerHeight * 0.55 ? "is-top" : "is-bottom");
      card.style.cssText = "";
      return;
    }
    const cw = card.offsetWidth, ch = card.offsetHeight;
    const clampY = (y) => Math.max(16, Math.min(y, innerHeight - ch - 16));
    const clampX = (x) => Math.max(16, Math.min(x, innerWidth - cw - 16));
    let left, top, side;
    if (r.right + PAD + GAP + cw + 16 <= innerWidth && r.width < innerWidth / 2) {
      side = "right"; left = r.right + PAD + GAP; top = clampY(r.top + r.height / 2 - 40);
    } else if (r.bottom + PAD + GAP + ch + 16 <= innerHeight) {
      side = "below"; top = r.bottom + PAD + GAP; left = clampX(r.left + r.width / 2 - cw / 2);
      if (r.right > innerWidth - 200) left = clampX(r.right - cw);
    } else {
      side = "above"; top = Math.max(16, r.top - PAD - GAP - ch); left = clampX(r.left + r.width / 2 - cw / 2);
    }
    card.style.cssText = `left:${left}px;top:${top}px;`;
    arrow.hidden = false;
    arrow.className = `tour-arrow is-${side}`;
    if (side === "right") arrow.style.cssText = `left:-7px;top:${Math.max(18, Math.min(r.top + r.height / 2 - top - 7, ch - 30))}px;`;
    else {
      const ax = Math.max(18, Math.min(r.left + r.width / 2 - left - 7, cw - 30));
      arrow.style.cssText = side === "below" ? `top:-7px;left:${ax}px;` : `bottom:-7px;left:${ax}px;`;
    }
  }

  function show(n) {
    i = n;
    const s = live[i];
    const desk = isDesk();
    // Phones: open the side menu for stops inside it, close it otherwise.
    const wantMenu = !desk && !!s.menu;
    if (wantMenu && !menuOpen) openMenu();
    if (!wantMenu && menuOpen) closeMenu();
    const delay = wantMenu !== menuOpen ? 300 : 0;   // the menu slides for .25s
    menuOpen = wantMenu;
    target = s.target ? document.querySelector(desk ? s.target.desktop : s.target.phone) : null;
    if (target && !wantMenu) target.scrollIntoView({ block: "center", behavior: "instant" });
    root.querySelector("#tour-k").textContent = L.stepOf(i + 1, live.length);
    root.querySelector("#tour-h").textContent = s.title;
    root.querySelector("#tour-p").textContent = s.body;
    root.querySelectorAll(".tour-dots i").forEach((d, k) => d.classList.toggle("on", k === i));
    back.hidden = i === 0;
    next.textContent = i === 0 ? L.start : i === live.length - 1 ? L.done : L.next;
    root.querySelector(".tour-skip").hidden = i === live.length - 1;
    card.classList.add("is-moving");
    setTimeout(() => { place(); card.classList.remove("is-moving"); card.focus({ preventScroll: true }); }, delay);
  }

  function end() {
    markSeen(userId);
    if (menuOpen) closeMenu();
    removeEventListener("resize", place);
    removeEventListener("scroll", place, true);
    document.removeEventListener("keydown", onKey, true);
    document.body.classList.remove("tour-on");
    root.remove();
    before?.focus?.({ preventScroll: true });
  }

  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); end(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); i < live.length - 1 ? show(i + 1) : end(); }
    else if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); show(i - 1); }
    else if (e.key === "Tab") {
      // Keep keyboard focus inside the card.
      const f = [...card.querySelectorAll("button:not([hidden])")];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === card)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  next.addEventListener("click", () => (i < live.length - 1 ? show(i + 1) : end()));
  back.addEventListener("click", () => i > 0 && show(i - 1));
  root.querySelector(".tour-skip").addEventListener("click", end);
  addEventListener("resize", place);
  addEventListener("scroll", place, true);
  document.addEventListener("keydown", onKey, true);
  show(0);
}
