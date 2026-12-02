// Real data for Facilities Requests: reads and writes facility_requests,
// facility_updates and the private facility-photos bucket through Supabase.
// Row Level Security decides what each person gets back (staff: their own
// requests and non-internal history; facilities team and admin: everything).
// See db/migrations/0005, 0014, 0016 and db/policies/facility_requests.sql.
//
// Everything here returns requests in the same shape the demo uses, so the
// page code draws real and demo data the same way.

import { getClient } from "../../shared/js/supabase.js";
import { changeText } from "./history.js";

const BUCKET = "facility-photos";

let me = { uid: null, email: "" };
// While an admin views as someone (Dec 1), that person's requests count as "mine".
let viewAs = null;
export function setViewAs(email) { viewAs = email ? email.toLowerCase() : null; }
const isMine = (uid, email) => viewAs ? String(email ?? "").toLowerCase() === viewAs : (uid && uid === me.uid);

// Who is signed in, their roles, and the facilities team (for Assigned to).
export async function whoAmI() {
  const supabase = await getClient();
  const { data } = await supabase.auth.getSession();
  const u = data.session?.user;
  me = { uid: u?.id ?? null, email: (u?.email ?? "").toLowerCase() };
  const [roles, team] = await Promise.all([
    supabase.rpc("my_roles").then(({ data: d, error }) => (error ? [] : d ?? [])),
    supabase.rpc("facilities_team").then(({ data: d, error }) => {
      if (error) { console.warn("[facilities] team:", error.message); return []; }
      return (d ?? []).map((t) => ({ id: t.email, name: t.name, role: t.role }));
    }),
  ]);
  return { ...me, roles, team };
}

// Database wording -> what the page shows in History. Rows written since
// 0017 carry {field, from, to} as JSON; older rows carry "Kind: value".
function updateText(u, nameOf) {
  let j = null;
  try { j = JSON.parse(u.body); } catch { /* older plain-text row */ }
  if (j && j.field) return changeText(j.field, j.from, j.to, nameOf);
  const after = (u.body ?? "").replace(/^[A-Za-z]+:\s*/, "");
  switch (u.kind) {
    case "submitted": return "Submitted";
    case "status": return changeText("status", null, after);
    case "priority": return changeText("priority", null, after);
    case "assign": return changeText("assign", null, after === "nobody" ? null : after, nameOf);
    case "approval": return `Approval: ${after}`;
    case "edit": return "Edited the request";
    default: return u.body ?? "";
  }
}

function toRequest(row, updates, nameOf) {
  return {
    id: row.id, type: row.type, campus: row.campus, location: row.location,
    title: row.title, summary: row.summary ?? "", details: row.details ?? "", priority: row.priority, status: row.status,
    assignee: row.vendor ? "vendor" : (row.assignee_email ?? null),
    vendor: row.vendor ?? "",
    requester: { id: isMine(row.requester_id, row.requester_email) ? "me" : row.requester_email, name: row.requester_name ?? row.requester_email },
    createdAt: row.created_at, closedAt: row.closed_at,
    archivedAt: row.archived_at ?? null, archivedBy: row.archived_by ?? "",
    areas: row.area_campuses ?? [],
    photos: undefined,   // loaded when the request is opened
    approval: null,      // approvals are off for v1
    activity: updates.filter((u) => u.request_id === row.id).map((u) => ({
      id: u.id,
      at: u.created_at,
      by: !viewAs && u.author_id && u.author_id === me.uid ? "me" : (u.author_name || "system"),
      text: updateText(u, nameOf),
      internal: u.internal,
      note: u.kind === "comment",
    })),
  };
}

export async function loadRequests(nameOf) {
  const supabase = await getClient();
  const [reqs, ups] = await Promise.all([
    supabase.from("facility_requests").select("*").order("created_at", { ascending: false }),
    supabase.from("facility_updates").select("*").order("created_at"),
  ]);
  if (reqs.error) throw reqs.error;
  if (ups.error) throw ups.error;
  return reqs.data.map((row) => toRequest(row, ups.data, nameOf));
}

// New request. The database fills in who sent it, the status and the times.
export async function createRequest(fields) {
  const supabase = await getClient();
  const { data, error } = await supabase.from("facility_requests")
    .insert({ type: fields.type, campus: fields.campus, location: fields.location,
              title: fields.title, summary: fields.summary || null, details: fields.details || null,
              priority: fields.priority })
    .select("id").single();
  if (error) throw error;
  return data.id;
}

// Photos come in as small JPEG data URLs (the form shrinks them first).
// Stored at <request id>/<n>-<time>.jpg; the bucket allows 4 per request.
export async function uploadPhotos(id, photos) {
  const supabase = await getClient();
  const failed = [];
  for (const [i, p] of photos.entries()) {
    const blob = await (await fetch(p.url)).blob();
    const { error } = await supabase.storage.from(BUCKET)
      .upload(`${id}/${i + 1}-${Date.now()}.jpg`, blob, { contentType: "image/jpeg", upsert: false });
    if (error) { console.warn("[facilities] photo:", error.message); failed.push(p.name); }
  }
  return failed;
}

// Short-lived links to a request's photos (private bucket).
export async function photoLinks(id) {
  const supabase = await getClient();
  const { data: files, error } = await supabase.storage.from(BUCKET).list(String(id), { limit: 10 });
  if (error || !files?.length) return [];
  const paths = files.filter((f) => f.name && !f.name.startsWith(".")).map((f) => `${id}/${f.name}`);
  if (!paths.length) return [];
  const { data, error: e2 } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (e2) return [];
  return data.filter((d) => d.signedUrl).map((d, i) => ({ name: `Photo ${i + 1}`, url: d.signedUrl }));
}

// A team note (Ryan, Nov 30). Private (internal) is the facilities team and
// admin only; public also shows to the person who sent the request. RLS
// enforces both; the database stamps who wrote it and when.
export async function addNote(id, body, isPrivate) {
  const supabase = await getClient();
  const { error } = await supabase.from("facility_updates")
    .insert({ request_id: id, kind: "comment", body, internal: isPrivate });
  if (error) throw error;
}

// Delete a note (Ryan, Nov 30). RLS lets only the facilities team and admin
// delete, and only notes (kind = comment), never the change history.
export async function deleteNote(updateId) {
  const supabase = await getClient();
  const { error, count } = await supabase.from("facility_updates")
    .delete({ count: "exact" }).eq("id", updateId).eq("kind", "comment");
  if (error) throw error;
  if (!count) throw new Error("Note not deleted");
}

// Team changes. Only the facilities team and admin get past RLS.
export async function updateRequest(id, changes) {
  const supabase = await getClient();
  const { error } = await supabase.from("facility_requests").update(changes).eq("id", id);
  if (error) throw error;
}
