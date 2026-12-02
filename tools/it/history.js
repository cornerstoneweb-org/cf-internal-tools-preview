// One line of History for a change, in plain words, shared by real data
// (store.js reads it from it_updates) and the demo. Each change says
// what it was before and what it is now (Ryan, Nov 30); who and when are
// shown next to it.

import { CONFIG } from "./config.js";
import { CAMPUSES as SITE_CAMPUSES } from "../../config/site.config.js";

const CAMPUSES = [...SITE_CAMPUSES, ...(CONFIG.extraCampuses ?? [])];

const label = {
  status: (v) => CONFIG.statuses.find((s) => s.id === v)?.label ?? v,
  priority: (v) => CONFIG.priorities.find((p) => p.id === v)?.label ?? v,
  campus: (v) => CAMPUSES.find((c) => c.id === v)?.name ?? v,
  type: (v) => CONFIG.types.find((t) => t.id === v)?.label ?? v,
};
const FIELD = { type: "Category", title: "Name", location: "Location", campus: "Area", priority: "Priority", status: "Status", vendor: "Vendor" };
const quote = (s) => `“${String(s ?? "").slice(0, 120)}”`;

export function changeText(field, from, to, nameOf = (x) => x) {
  if (field === "details") return "Detailed description updated";
  if (field === "summary") return "Summary updated";
  if (field === "areas") {
    const names = (v) => (v ?? []).map((x) => x === "all" ? "Everyone" : label.campus(x)).join(", ");
    return (to ?? []).length ? `Area request: shown to ${names(to)}` : "No longer an area request";
  }
  if (field === "archived") return to ? "Archived" : "Restored from archive";
  if (field === "assign") {
    const a = from ? nameOf(from) : null, b = to ? nameOf(to) : null;
    if (!b) return a ? `Unassigned (was ${a})` : "Unassigned";
    return a ? `Reassigned from ${a} to ${b}` : `Assigned to ${b}`;
  }
  const show = label[field] ?? quote;
  if (from == null || from === "") return `${FIELD[field] ?? field} set to ${show(to)}`;
  return `${FIELD[field] ?? field} changed from ${show(from)} to ${show(to)}`;
}
