# Impeccable design skill

[Impeccable](https://impeccable.style) is a free, open source (Apache-2.0)
design skill for Claude Code by Paul Bakaus
([source](https://github.com/pbakaus/impeccable)). It teaches Claude design
rules and adds commands such as `/impeccable critique`, `/impeccable audit`
and `/impeccable polish`, plus a checker that flags generic "AI-looking"
design.

Our own brand rules in `DESIGN.md` and `PRODUCT.md` win over its defaults.

## What was added

| Path | What it is |
| --- | --- |
| `.claude/skills/impeccable/` | The skill, copied unchanged from `plugin/skills/impeccable` in release `skill-v4.12.0` (engine 0.1.32). `LICENSE` and `NOTICE.md` are copied from the repo root as Apache-2.0 asks. |
| `.claude/settings.json` | Sets `IMPECCABLE_NO_TELEMETRY=1` so the skill sends no usage pings. |
| `.impeccable/config.json` | `{"telemetry": false}`, a second off switch the checker also honors. |
| `.impeccable/design.json` | Design tokens the skill reads (made from `DESIGN.md`). |
| `.impeccable/critique/` | Saved critique reports. |
| `.gitignore` | Ignores the checker binary and the skill's scratch folders. |
| `CLAUDE.md` | A short "Design tool" note. |

The checker binary is not in the repo. On first run the launcher downloads it
into `~/.impeccable/` (outside the repo) and verifies its SHA-256 against
`scripts/engine-checksums.txt`.

Deliberately not used: hooks, npm packages, the Impeccable account or
sign-in, Pro rules, and image features.

## Updating

Replace `.claude/skills/impeccable/` with `plugin/skills/impeccable` from the
newest `skill-v*` tag, copy `LICENSE` and `NOTICE.md` back in, and update the
version above.

## Removing it

1. Delete `.claude/skills/impeccable/` and `.impeccable/`.
2. Delete `.claude/settings.json` (or just its `IMPECCABLE_NO_TELEMETRY` line
   if other settings were added later).
3. Remove the "Impeccable design skill" block from `.gitignore` and the
   "Design tool" section from `CLAUDE.md`.
4. Delete this file.
5. Optional, on each computer that ran it: delete `~/.impeccable/`.
