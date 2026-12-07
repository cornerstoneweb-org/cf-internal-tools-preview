// Copy, labels and options for Facilities Requests.
// Wording changes belong here, not in facilities.js.
//
// MOCKUP (2026-09-30): runs entirely on demo data in the browser. Nothing is
// sent anywhere and no database is involved yet. Real requests wait for the
// Supabase tables, RLS and Pro backups (see docs/privacy.md).

export const CONFIG = {
  id: "facilities",
  name: "Facilities Requests",
  owner: "Joe",

  // true: demo data everywhere. false: real Supabase data on live, the
  // preview site and localhost; ?demo in the address still shows demo data
  // (Ryan, 2026-12-07: preview is a true preview of live).
  demo: false,
  demoHomeCampus: "livermore",  // mockup stand-in for the signed-in person's campus

  // Feature switches. Approvals are built but off for v1 (tracking only).
  features: { approvals: false },

  // Who works requests. First names only in the repo; the real list will come
  // from Supabase once roles exist.
  team: [
    { id: "joe",    name: "Joe",    role: "Facilities lead" },
    { id: "eric",   name: "Eric",   role: "Facilities" },
    { id: "vendor", name: "Vendor", role: "Outside vendor" },
  ],
  approver: { id: "ryan", name: "Ryan" },

  // Updates and questions happen in Teams, not on the request page. The
  // button opens a 1:1 Teams chat with this person, prefilled with the
  // request number. email is Joe's work sign-in. Left blank, the button
  // just opens Teams.
  // The email is looked up from the facilities team in the database at run
  // time (facilities.js contactEmail), so it stays out of this public file.
  teamsContact: { name: "Joe", email: "", firstNames: ["joe", "joseph"] },

  // Campuses come from config/site.config.js. Facilities covers Brentwood,
  // Livermore and Walnut Creek only (Ryan, 2026-11-30); Hayward, San Ramon
  // Valley and Online get no requests. Anyone whose home campus is not on
  // the list gets nothing pre-picked on the form.
  campusExclude: ["online", "san-ramon-valley", "hayward"],

  // Demo bar: who you are pretending to be.
  viewers: [
    { id: "staff", label: "Staff member", note: "Submits and tracks their own" },
    { id: "eric",  label: "Eric",         note: "Works assigned requests" },
    { id: "joe",   label: "Joe",          note: "Triages everything" },
    { id: "ryan",  label: "Ryan",         note: "Overview and approvals" },
  ],

  types: [
    { id: "repair", label: "Repair or maintenance", blurb: "Something is broken, leaking, worn out or not working.", icon: "wrench" },
    // Keys / access dropped from v1 (not requested often enough). The database still allows it.
    // { id: "keys",   label: "Keys or access",        blurb: "A key, a door that won't lock, an access or alarm problem.", icon: "key" },
  ],

  // Waiting = stuck on something outside the team: parts, a vendor, or an
  // approval (Ryan, 2026-11-30). Done requests leave the requester's main
  // list and move to a Completed section with the date they were finished.
  statuses: [
    { id: "new",      label: "New",         tone: "new" },
    { id: "progress", label: "In progress", tone: "progress" },
    { id: "waiting",  label: "Waiting",     tone: "waiting" },
    { id: "done",     label: "Done",        tone: "done" },
  ],

  // Four levels, each with a plain rule (Ryan, 2026-11-30). Normal is the
  // form's default. Urgent also tells people to contact the team directly.
  priorities: [
    { id: "urgent", label: "Urgent", blurb: "A safety issue, or it stops a service or event. Same day." },
    { id: "high",   label: "High",   blurb: "It's blocking someone's work. Within 2 to 3 days." },
    { id: "normal", label: "Normal", blurb: "It needs fixing, but people can work around it. Within 2 weeks." },
    { id: "low",    label: "Low",    blurb: "Nice to have or cosmetic. When there's time." },
  ],

  labels: {
    title: "Facilities",
    sub: "Report a repair or flag anything that needs the facilities team, then follow it through to done.",
    demoTag: "Demo",
    demoNote: "Mockup with made-up requests. Nothing you do here is saved anywhere but this browser.",
    demoViewing: "Viewing as",
    demoReset: "Reset demo",

    tabMine: "My requests",
    tabQueue: "Queue",
    tabApprovals: "Approvals",
    newRequest: "New request",
    newShort: "New",
    filtersBtn: "Filters",
    phoneSummary: (open, urgent, old) => `${open} open · ${urgent} urgent · ${old} over 7 days`,

    mineEmpty: "You haven't sent any facilities requests yet.",
    mineNoneOpen: "Nothing open right now. Finished requests are under Completed.",
    completed: "Completed",
    doneOn: (d) => `Done ${d}`,
    queueEmpty: "Nothing matches these filters.",
    approvalsEmpty: "Nothing is waiting on you.",

    formTitle: "New facilities request",
    formType: "What kind of request?",
    formCampus: "Campus",
    formLocation: "Where exactly?",
    formLocationHint: "Room, building or area. \"Kids wing, room 4\" is perfect.",
    // Three fields (Ryan, Nov 30): a short name to track it by, a one or two
    // sentence summary, then the full description.
    formTitleLabel: "Request name",
    formTitleHint: "A short name that's easy to track, like \"Café sink leak\".",
    formSummary: "What's going on?",
    formSummaryHint: "A sentence or two, like \"The sink under the café counter drips into the cabinet.\"",
    formDetails: "Detailed description",
    formDetailsHint: "Anything that helps: when it started, what you tried, how bad it is.",
    formPriority: "How urgent?",
    formPriorityNote: "The facilities team may adjust the priority after taking a look. We'll do our best to let you know if it changes.",
    formPhotos: "Photos",
    formPhotosHint: "Optional, up to 4. A picture saves a trip.",
    formKeysWho: "Who needs access?",
    formKeysWhoHint: "Name of the person, or \"me\".",
    formKeysWhere: "Which doors or rooms?",
    formNeedBy: "Needed by",
    formSubmit: "Send request",
    formCancel: "Cancel",
    // Urgent (Ryan, Nov 30): send the form first, then follow up directly.
    emergencyWarn: "Go ahead and send this form, then follow up by calling or texting a facilities team member so they know right away.",
    sentUrgent: "Your request is sent. Now follow up with a call or text to a facilities team member so they know right away.",
    codesWarn: "Never type door codes or alarm codes into a request. The facilities team will handle those in person or by phone.",
    photoPrivacy: "In the real version, photos go to private storage only the facilities team and you can see.",

    loading: "Loading requests…",
    loadFailed: "We couldn't load facilities requests. Refresh to try again.",
    sending: "Sending…",
    saveFailed: "That didn't save. Check your connection and try again.",
    photosFailed: (n) => `Your request was sent, but ${n === 1 ? "a photo" : `${n} photos`} didn't upload.`,
    sent: (id) => `Request #${id} sent. The facilities team got a Teams message.`,
    // Drop-down confirmation after Send.
    sentTitle: (id) => `Got it. Request #${id} is in.`,
    sentNext: (label, rule) => `The facilities team has it and got a Teams message. You marked it ${label}: ${rule.charAt(0).toLowerCase()}${rule.slice(1)}`,
    sentWho: "Let our facilities team know if you have questions.",
    sentClose: "Got it",

    // Tile headings start with whose numbers they are: "My open", "All urgent".
    tileWhoAll: "All",
    tileWhoMe: "My",
    tileWhoNone: "Unassigned",
    tileWhoName: (name) => `${name}'s`,
    tileOpen: "Open",
    tileOpenN: "Everything not done yet",
    tileEmergency: "Urgent",
    tileEmergencyN: "Open and urgent",
    tileOld: "Older than 7 days",
    tileOldN: "Still open",
    tileApproval: "Waiting on Ryan",
    tileApprovalN: "Sent for approval",
    byCampus: "Total open by campus",

    filterAll: "All",
    filterAllCampuses: "All campuses",
    filterAllPriorities: "Any priority",
    filterAllOpen: "All open",
    filterAnyone: "Anyone",
    filterMe: "Me",
    filterAssigned: "Assigned to",
    filterOpen: "Open",
    filterMine: "Assigned to me",
    filterUnassigned: "Unassigned",
    searchPlaceholder: "Search requests",

    detailRequested: "Requested by",
    detailSubmitted: "Submitted",
    detailAssigned: "Assigned to",
    detailCampus: "Campus",
    detailLocation: "Location",
    detailNeedBy: "Needed by",
    detailWho: "Access for",
    detailWhere: "Doors or rooms",
    unassigned: "Not assigned yet",
    timeline: "History",
    msgHead: "Questions or updates?",
    // Area requests (Ryan, Dec 2, same as IT): one request shown to everyone at a campus.
    areaHead: "Area request",
    areaEveryone: "Everyone",
    areaAllShort: "All",   // the picker shows short codes: BW, LV, WC, All
    areaPick: "Area request: show to everyone at",
    areaHint: "Tick a campus and this request shows in the list of everyone there, like a power outage. Public notes show to them too.",
    areaBannerStaff: "Facilities is working on this for everyone at your campus. No need to send your own request.",
    areaBannerTeam: "Everyone there sees this request and its public notes in their list.",
    // Team notes on a request (Ryan, Nov 30): status for the task.
    noteHead: "Add a note",
    notePlaceholder: "What's happening with this one?",
    noteWho: "Who can see this note",
    notePrivate: "Private",
    notePrivateHint: "Facilities team and Ryan only",
    notePublic: "Public",
    notePublicHint: "Also shown to the person who sent it",
    notePrivateTag: "Private note · facilities team and Ryan only",
    notePublicTag: "Public note · the requester can see this",
    noteAdd: "Add note",
    noteDelete: "Delete note",
    noteDeleteConfirm: "Delete this note? This can't be undone.",
    noteDeleted: "Note deleted.",
    noteSavedPrivate: "Private note added.",
    noteSavedPublic: "Public note added. The requester can see it.",
    edit: "Edit",
    // Archive (Ryan, Nov 30): no longer needed, kept on record, not "Done".
    archive: "Archive",
    restore: "Restore",
    archivedHead: "Archived",
    archivedPill: "Archived",
    archivedOn: (d) => `Archived ${d}`,
    archivedBanner: (d, who) => `Archived ${d}${who ? ` by ${who}` : ""}. It's no longer being worked on.`,
    archiveConfirm: "Archive this request? It won't be worked on, but it stays on record under Archived.",
    archivedToast: "Request archived.",
    restoredToast: "Request restored.",
    editRequest: "Edit request",
    editAria: (id, title) => `Edit request #${id}, ${title}`,
    editTitle: (id) => `Edit request #${id}`,
    editSave: "Save changes",
    editSaved: "Changes saved.",
    msgBody: () => "Let our facilities team know in Teams.",
    msgButton: () => "Message the facilities team",
    msgPrefill: (id, title) => `About facilities request #${id} (${title}): `,
    notified: (name) => `${name} notified in Teams`,
    manage: "Manage",
    status: "Status",
    assign: "Assign to",
    priority: "Priority",
    sendApproval: "Send to Ryan for approval",
    approvalAmount: "Estimated cost",
    approvalNote: "Why it needs approval",
    approvalSend: "Send for approval",
    approve: "Approve",
    decline: "Decline",
    approvalPending: (amt) => `Waiting on Ryan's approval${amt ? ` · ${amt}` : ""}`,
    approvalApproved: (amt) => `Approved by Ryan${amt ? ` · ${amt}` : ""}`,
    approvalDeclined: "Declined by Ryan",
    teamsTag: "Teams",
    viewAsNoSave: "You can't save changes while viewing as someone else.",
    back: "Back",
  },
};
