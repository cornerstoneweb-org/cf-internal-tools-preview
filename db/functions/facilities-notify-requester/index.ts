// Supabase Edge Function: facilities-notify-requester
//
// Sends the person who made a facilities request a personal Teams message
// when its status changes (Ryan, 2026-11-30): In progress, Waiting, Done.
//
// Called by a database trigger (migration 0021) with {"id": <request id>}.
// Like facilities-notify, it trusts nothing else in the call: it reads the
// request with the service role and claims requester_notified_status, so
// each status is announced once and a stranger calling it can't make it say
// anything new.
//
// It posts {recipient, card} to a Teams Workflow ("When a Teams webhook
// request is received" -> "Post card in a chat or channel", Flow bot, chat
// with the recipient). That Workflow's address lives ONLY in the function
// secret TEAMS_PERSON_WEBHOOK_URL.

import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://staff.cornerstoneweb.org/tools/staff-hub/";
const STATUS: Record<string, { label: string; line: string }> = {
  progress: { label: "In progress", line: "The facilities team is working on it." },
  waiting: { label: "Waiting", line: "It's waiting on parts, a vendor or an approval. The team will keep it moving." },
  done: { label: "Done", line: "It's finished. If something still isn't right, let the facilities team know." },
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const hook = Deno.env.get("TEAMS_PERSON_WEBHOOK_URL");
  if (!hook) return new Response("Not configured", { status: 500 });

  let id: number;
  try { id = Number((await req.json()).id); } catch { return new Response("Bad request", { status: 400 }); }
  if (!Number.isInteger(id) || id <= 0) return new Response("Ignored", { status: 200 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: row, error } = await db.from("facility_requests")
    .select("id, title, status, requester_email, requester_notified_status").eq("id", id).maybeSingle();
  if (error) { console.error("read failed", error.message); return new Response("Error", { status: 500 }); }
  if (!row || !STATUS[row.status] || !row.requester_email) return new Response("Ignored", { status: 200 });
  if (row.requester_notified_status === row.status) return new Response("Ignored", { status: 200 });

  // Claim this status so it is announced once.
  const { data: claimed, error: e2 } = await db.from("facility_requests")
    .update({ requester_notified_status: row.status })
    .eq("id", id).eq("status", row.status)
    .or(`requester_notified_status.is.null,requester_notified_status.neq.${row.status}`)
    .select("id");
  if (e2) { console.error("claim failed", e2.message); return new Response("Error", { status: 500 }); }
  if (!claimed?.length) return new Response("Ignored", { status: 200 });

  const s = STATUS[row.status];
  const card = {
    $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
    type: "AdaptiveCard", version: "1.4",
    body: [
      { type: "TextBlock", text: `Facilities request #${row.id}`, size: "Small", isSubtle: true, wrap: true },
      { type: "TextBlock", text: row.title, weight: "Bolder", size: "Medium", wrap: true },
      { type: "TextBlock", text: `Status: **${s.label}**`, wrap: true },
      { type: "TextBlock", text: s.line, wrap: true },
    ],
    actions: [{ type: "Action.OpenUrl", title: "Open request", url: `${SITE}#/facilities/r/${row.id}` }],
  };

  const res = await fetch(hook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recipient: row.requester_email, card }),
  });
  if (!res.ok) {
    console.error("Teams post failed", res.status);
    await db.from("facility_requests").update({ requester_notified_status: row.requester_notified_status }).eq("id", id);
    return new Response("Teams post failed", { status: 502 });
  }
  return new Response("Posted", { status: 200 });
});
