// Supabase Edge Function: facilities-notify
//
// Posts a card to the Facilities channel in Teams when a new facilities
// request is saved (Ryan, 2026-11-30: new requests only, Urgent marked red).
// Called by a Supabase Database Webhook on INSERT into public.facility_requests
// (type "Supabase Edge Functions", so Supabase signs the call).
//
// The Teams address lives ONLY in the function secret
// TEAMS_FACILITIES_WEBHOOK_URL. Never in this repo, chat or files.
// The card carries no photos and only a short snippet of the details.

const SITE = "https://staff.cornerstoneweb.org/tools/staff-hub/";
const CAMPUS: Record<string, string> = {
  brentwood: "Brentwood", livermore: "Livermore", "walnut-creek": "Walnut Creek",
  hayward: "Hayward", "san-ramon-valley": "San Ramon Valley",
};
const PRIORITY: Record<string, string> = {
  urgent: "Urgent", high: "High", normal: "Normal", low: "Low",
};

type Row = {
  id: number; title: string; summary: string | null; campus: string; location: string; details: string | null;
  priority: string; requester_name: string | null; requester_email: string | null;
};

function card(r: Row) {
  const urgent = r.priority === "urgent";
  const snippet = (r.summary || r.details || "").replace(/\s+/g, " ").trim();
  const short = snippet.length > 150 ? snippet.slice(0, 147) + "..." : snippet;
  const body: unknown[] = [];
  if (urgent) {
    body.push({
      type: "Container", style: "attention", bleed: true,
      items: [{ type: "TextBlock", text: "URGENT: reach out to the requester today", weight: "Bolder", wrap: true }],
    });
  }
  body.push(
    { type: "TextBlock", text: `New facilities request #${r.id}`, size: "Small", isSubtle: true, wrap: true },
    { type: "TextBlock", text: r.title, size: "Large", weight: "Bolder", wrap: true },
    {
      type: "FactSet", facts: [
        { title: "Campus", value: CAMPUS[r.campus] ?? r.campus },
        { title: "Where", value: r.location },
        { title: "Priority", value: PRIORITY[r.priority] ?? r.priority },
        { title: "From", value: r.requester_name ?? r.requester_email ?? "" },
      ],
    },
  );
  if (short) body.push({ type: "TextBlock", text: short, wrap: true });
  return {
    type: "message",
    attachments: [{
      contentType: "application/vnd.microsoft.card.adaptive",
      content: {
        $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
        type: "AdaptiveCard", version: "1.4", body,
        actions: [{ type: "Action.OpenUrl", title: "Open request", url: `${SITE}#/facilities/r/${r.id}` }],
      },
    }],
  };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const hook = Deno.env.get("TEAMS_FACILITIES_WEBHOOK_URL");
  if (!hook) return new Response("Not configured", { status: 500 });

  let payload: { type?: string; table?: string; schema?: string; record?: Row };
  try { payload = await req.json(); } catch { return new Response("Bad request", { status: 400 }); }

  // Only new rows in public.facility_requests. Anything else is ignored.
  if (payload.type !== "INSERT" || payload.schema !== "public" || payload.table !== "facility_requests" || !payload.record?.id) {
    return new Response("Ignored", { status: 200 });
  }

  const res = await fetch(hook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(card(payload.record)),
  });
  if (!res.ok) {
    console.error("Teams post failed", res.status);
    return new Response("Teams post failed", { status: 502 });
  }
  return new Response("Posted", { status: 200 });
});
