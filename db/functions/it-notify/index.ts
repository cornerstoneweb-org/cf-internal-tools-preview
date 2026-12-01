// Supabase Edge Function: it-notify (copy of facilities-notify, Dec 1)
//
// Posts a card to the IT channel in Teams when a new IT request is saved
// (Ryan, 2026-12-01: new requests only, Urgent marked red).
//
// How it's called: a database trigger (migration 0028) sends {"id": <new
// request id>} with pg_net right after the insert. The function does not
// trust anything else in the call. It reads the request itself with the
// service role, and only posts if the request exists, is less than 10
// minutes old, and hasn't been posted before (it claims teams_notified_at
// first, so a request is never posted twice). That is why it can run
// without a sign-in token: a stranger calling it can't post anything that
// isn't a real, brand-new request.
//
// The Teams address lives ONLY in the function secret
// TEAMS_IT_WEBHOOK_URL. Never in this repo, chat or files.
// The card carries no photos and only a short snippet of the request.

import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "https://staff.cornerstoneweb.org/tools/staff-hub/";
const CAMPUS: Record<string, string> = {
  brentwood: "Brentwood", livermore: "Livermore", "walnut-creek": "Walnut Creek", central: "Central Services",
};
const PRIORITY: Record<string, string> = { urgent: "Urgent", high: "High", normal: "Normal", low: "Low" };
const TYPE: Record<string, string> = {
  hardware: "Hardware", software: "Software", account: "Account or password",
  network: "Network or Wi-Fi", av: "AV", other: "Other",
};

type Row = {
  id: number; type: string; title: string; summary: string | null; campus: string; location: string;
  details: string | null; priority: string; requester_name: string | null; requester_email: string | null;
};

function card(r: Row) {
  const snippet = (r.summary || r.details || "").replace(/\s+/g, " ").trim();
  const short = snippet.length > 150 ? snippet.slice(0, 147) + "..." : snippet;
  const body: unknown[] = [];
  if (r.priority === "urgent") {
    body.push({
      type: "Container", style: "attention", bleed: true,
      items: [{ type: "TextBlock", text: "URGENT: reach out to the requester today", weight: "Bolder", wrap: true }],
    });
  }
  body.push(
    { type: "TextBlock", text: `New IT request #${r.id}`, size: "Small", isSubtle: true, wrap: true },
    { type: "TextBlock", text: r.title, size: "Large", weight: "Bolder", wrap: true },
  );
  if (short) body.push({ type: "TextBlock", text: short, wrap: true });
  body.push({
    type: "FactSet", facts: [
      { title: "Area", value: CAMPUS[r.campus] ?? r.campus },
      { title: "Category", value: TYPE[r.type] ?? r.type },
      { title: "Where", value: r.location },
      { title: "Priority", value: PRIORITY[r.priority] ?? r.priority },
      { title: "From", value: r.requester_name ?? r.requester_email ?? "" },
    ],
  });
  return {
    type: "message",
    attachments: [{
      contentType: "application/vnd.microsoft.card.adaptive",
      content: {
        $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
        type: "AdaptiveCard", version: "1.4", body,
        actions: [{ type: "Action.OpenUrl", title: "Open request", url: `${SITE}#/it/r/${r.id}` }],
      },
    }],
  };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const hook = Deno.env.get("TEAMS_IT_WEBHOOK_URL");
  if (!hook) return new Response("Not configured", { status: 500 });

  let id: number;
  try { id = Number((await req.json()).id); } catch { return new Response("Bad request", { status: 400 }); }
  if (!Number.isInteger(id) || id <= 0) return new Response("Ignored", { status: 200 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // Claim it: only a request that is new (under 10 minutes) and not yet posted.
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data, error } = await db.from("it_requests")
    .update({ teams_notified_at: new Date().toISOString() })
    .eq("id", id).is("teams_notified_at", null).gte("created_at", since)
    .select("id, type, title, summary, campus, location, details, priority, requester_name, requester_email");
  if (error) { console.error("claim failed", error.message); return new Response("Error", { status: 500 }); }
  if (!data?.length) return new Response("Ignored", { status: 200 });

  const res = await fetch(hook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(card(data[0] as Row)),
  });
  if (!res.ok) {
    console.error("Teams post failed", res.status);
    // Let a later retry try again.
    await db.from("it_requests").update({ teams_notified_at: null }).eq("id", id);
    return new Response("Teams post failed", { status: 502 });
  }
  return new Response("Posted", { status: 200 });
});
