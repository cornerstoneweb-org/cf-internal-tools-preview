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

  demo: true,   // shows the demo bar and uses demo data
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
  teamsContact: { name: "Joe", email: "" },

  // Campuses come from config/site.config.js. Online and San Ramon Valley
  // have no building (Ryan, 2026-11-30). Anyone whose home campus is not on
  // the list (San Ramon, Central Support, Online) gets nothing pre-picked.
  campusExclude: ["online", "san-ramon-valley"],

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
  // form's default. Urgent tells people to call Joe as well.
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
    formTitleLabel: "What's going on?",
    formTitleHint: "A short summary, like \"Sink leaking in the café\".",
    formDetails: "Details",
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
    emergencyWarn: "Don't wait on the form. Call or text Joe now, then send this so it gets tracked.",
    codesWarn: "Never type door codes or alarm codes into a request. Joe will handle those in person or by phone.",
    photoPrivacy: "In the real version, photos go to private storage only the facilities team and you can see.",

    sent: (id) => `Request #${id} sent. The facilities team got a Teams message.`,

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
    msgBody: (name) => `Message ${name} in Teams.`,
    msgButton: (name) => `Message ${name}`,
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
    back: "Back",
  },
};
