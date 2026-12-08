// Auth for every tool: Sign in with Microsoft (Entra, CF tenant only)
// through Supabase Auth. See docs/auth.md.
//
// This file only decides what to SHOW. It is not the lock. The lock is Row
// Level Security in the database (db/policies/): a browser that skips all of
// this still gets nothing back.

import { getClient } from "./supabase.js";

export const STAFF_DOMAIN = "cornerstoneweb.org";

// Resolves once any sign-in redirect (?code=...) has been processed.
export async function getSession() {
  const supabase = await getClient();
  const { data } = await supabase.auth.getSession();
  // Tidy the address bar after the Microsoft round trip.
  // Microsoft sends people back without the #/page they started on (Dec 2,
  // phone apps open at #/facilities or #/it), so put it back.
  if (new URLSearchParams(location.search).has("code")) {
    let back = location.hash;
    try { back = back || localStorage.getItem(RETURN_KEY) || ""; localStorage.removeItem(RETURN_KEY); } catch { /* fine */ }
    history.replaceState(null, "", location.pathname + back);
  }
  return data.session ?? null;
}

export function isStaff(session) {
  const email = session?.user?.email?.toLowerCase() ?? "";
  return email.endsWith("@" + STAFF_DOMAIN);
}

// The person's profile (name etc.). A session restored from the browser's
// storage does not always carry user_metadata, so fall back to the signed
// access token, which always includes it.
export function userMeta(session) {
  const m = session?.user?.user_metadata;
  if (m && (m.full_name || m.name)) return m;
  try {
    const part = session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(decodeURIComponent(escape(atob(part))));
    return { ...(claims.user_metadata ?? {}), ...(m ?? {}) };
  } catch {
    return m ?? {};
  }
}

export function displayName(session) {
  const m = userMeta(session);
  return m.full_name || m.name || session?.user?.email || "Signed in";
}

const RETURN_KEY = "cf-signin-return";

export async function signIn() {
  const supabase = await getClient();
  try { if (location.hash) localStorage.setItem(RETURN_KEY, location.hash); } catch { /* fine */ }
  await supabase.auth.signInWithOAuth({
    provider: "azure",
    options: {
      // "profile" is what makes Microsoft include the person's name.
      scopes: "openid email profile",
      // Come back to this exact page. Must match a Redirect URL in Supabase.
      redirectTo: location.origin + location.pathname,
    },
  });
}

export async function signOut() {
  const supabase = await getClient();
  await supabase.auth.signOut();
  location.replace(location.pathname);
}

// The caller's own roles, from private.app_roles. The database decides this
// from the signed token, so it can't be faked by editing the page. Any error
// means no roles.
export async function myRoles() {
  const supabase = await getClient();
  const { data, error } = await supabase.rpc("my_roles");
  // null, not [], so a caller can tell "no roles" from "couldn't check"
  // and fail closed (the Staff Hub then shows the volunteer view).
  if (error) { console.warn("[auth] my_roles:", error.message); return null; }
  return Array.isArray(data) ? data : [];
}

// Reads that go through RLS. Returns [] on any error so a page never breaks
// because the database said no.
export async function selectAll(table, orderBy) {
  const supabase = await getClient();
  let q = supabase.from(table).select("*");
  if (orderBy) q = q.order(orderBy);
  const { data, error } = await q;
  if (error) { console.warn(`[auth] ${table}:`, error.message); return []; }
  return data ?? [];
}

// Writes to a "your own row" table (one row per person, keyed by user_id).
// The database stamps user_id from the session, so the browser never sends it.
export async function saveMine(table, values) {
  const supabase = await getClient();
  const { error } = await supabase.from(table).upsert(values, { onConflict: "user_id" });
  if (error) throw error;
}
export async function clearMine(table) {
  const supabase = await getClient();
  // RLS limits this to the caller's own row; the filter just satisfies the API.
  const { error } = await supabase.from(table).delete().not("user_id", "is", null);
  if (error) throw error;
}
