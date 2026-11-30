---
target: Staff Hub main pages
p3_count: 0
url: "http://localhost:5173/tools/staff-hub/"
pr: 
title: "Staff Hub | Cornerstone Fellowship"
total_score: 28
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
p2_count: 2
heuristics: [{"n":1,"score":3},{"n":2,"score":3},{"n":3,"score":3},{"n":4,"score":2},{"n":5,"score":2},{"n":6,"score":3},{"n":7,"score":3},{"n":8,"score":3},{"n":9,"score":3},{"n":10,"score":3}]
target_identity: "file:/home/user/cf-internal-tools-preview/tools/staff-hub/index.html"
target_fingerprint: "sha256:8b2811e4933d54d78f2ccaf3409bdf5b22549c3c0b5668eba2b2887f7958ce4f"
target_path: /home/user/cf-internal-tools-preview/tools/staff-hub/index.html
timestamp: 2026-11-30T18-23-48Z
slug: tools-staff-hub-index-html
---
Method: dual-agent (A: design review sub-agent · B: detector + browser sub-agent)

# Staff Hub critique, 2026-11-30 (Impeccable skill-v4.12.0)

Scope: tools/staff-hub, 12 routes (home, requests, software, hr, brand, values, directory, handbook, holidays, paydates, laborlaw, budget) at 1366 and 390 wide, signed in with made-up data on a local copy.

## Design Health Score: 28/40 (Good)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | On phone nothing on screen says which section you are in except the page title |
| 2 | Match system / real world | 3 | Holiday and pay date rows had no year across Dec/Jan |
| 3 | User control and freedom | 3 | Top-level pages on phone have no back path except the menu |
| 4 | Consistency and standards | 2 | Link color changed per section (olive, brown, teal), against "Deep Teal for every link" |
| 5 | Error prevention | 2 | Dates without a year; some off-site links lack an off-site cue |
| 6 | Recognition rather than recall | 3 | Roster contact buttons are icon-only |
| 7 | Flexibility and efficiency | 3 | "/" search and quick links are good; no edit control on Home tiles |
| 8 | Aesthetic and minimalist design | 3 | Calm; heavy identical header bands; desktop Home under-filled |
| 9 | Error recovery | 3 | Search no-results email is excellent; handbook could print "Page undefined" |
| 10 | Help and documentation | 3 | "Can't find something?" on every page; no hint of what happens after "Start a request" |

## Design specificity
Content is specific to Cornerstone (value of the week, campus roster, next payday answers, labor notices, email-Ryan search fallback). The frame is a common admin template; keep the staff-voted look and add character inside it.
Detector: index.html 4 findings (avatar 2.3:1 contrast real; nested-cards, dark-glow, repeating-stripes not reproducible in the page = false positives). 262 DESIGN.md token-drift advisories in CSS (not user-facing). In-page overlay: HR links 4.38:1, faint grey on tinted ground 4.3 to 4.4:1, skipped headings (h1 to h3), sub-12px text (week strip 10.5px, Coming soon pill 11px), phone header buttons 42px. No console errors, no horizontal overflow.

## Priority issues
- [P1] "Coming soon" still shown (Requests > IT Support, Apps > Central "Guide documents") against Product Principle 3. Needs Ryan's call. (/impeccable clarify)
- [P1] Section-colored link text breaks "teal means press" and fails AA on HR (4.38:1). FIXED: .link uses Deep Teal. (/impeccable colorize)
- [P1] Phone nav is a top-left drawer; DESIGN.md's Thumb Reach Rule says bottom tabs. Build and doc disagree. Needs Ryan's call. (/impeccable adapt)
- [P2] Date tables had no year across the year boundary. FIXED: year rows when a table spans years. (/impeccable clarify)
- [P2] Contrast and size misses: avatar 2.3 to 3:1, faint grey on tinted ground, 10.5px week strip labels, 11px pill, 42px phone buttons, "Page undefined" fallback. FIXED. (/impeccable harden)

## Persona red flags
- Campus pastor on a phone: sees only a hamburger, IT Support is a grey dead end.
- First-timer: "Start a request" doesn't say what happens next.
- Keyboard / screen reader: contrast misses (fixed), icon-only roster buttons, skipped heading levels.

## Minor
Random greeting changes per visit; "Can't find something?" twice on desktop; 5 tiles in a 4-column grid; Brand page all expanded; Budget nav shown to people with no budget; DESIGN.md drift (tab bar, active nav fill, link colors).

## Questions
1. Should the phone keep the drawer (update DESIGN.md) or get bottom tabs back?
2. Should Home lead with "Start a request"?
3. Should IT Support show a real contact until the IT tool ships, or hide?
