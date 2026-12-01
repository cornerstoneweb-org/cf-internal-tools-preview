# IT Requests

Owner: Dennis

## Status
Built 2026-12-01 as a straight copy of Facilities Requests. Lives inside the
Staff Hub at `#/it`. Database tables applied 2026-12-01
(`db/migrations/0027_it_requests.sql`). Like Facilities, the preview site runs
on demo data and live/localhost use the real tables.

## Files
- `it.js` draws every page and handles every change (copy of facilities.js).
- `config.js` holds all wording, statuses, priorities, categories and the team.
- `store.js` real reads and writes (it_requests, it_updates, it-photos bucket).
- `history.js` plain-words History lines.
- `demo-data.js` made-up requests.
- `styles.css` only the priority colors; everything else uses the Facilities
  `fx-` styles, which the hub already loads.
- `app.js` / `index.html` only redirect this folder to the hub.

## Decisions (v1, Ryan 2026-12-01)
- Dennis is the whole IT team. All requests go to him, and he is the only
  name in Assigned to. Ryan (admin) can see and edit everything.
- Same priorities, statuses, Archive, notes (Private/Public), History and
  "staff edit their own open requests" as Facilities.
- Areas: Brentwood, Livermore, Walnut Creek, Central Services (Ryan, Dec 1). Optional category: Hardware, Software, Account or password,
  Network or Wi-Fi, AV, Other (blank saves as Other).
- Never type passwords into a request; the form says so.

## Before real requests
1. Done 2026-12-01: tables applied, Dennis added with the `it` role.
2. Teams card per new request (Urgent red): copy the facilities-notify edge
   function once Ryan picks the Teams chat or channel.
3. Done: `demo: "preview"` in config.js.
