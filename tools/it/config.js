// Copy, labels and options for IT Requests. A straight copy of Facilities
// Requests (Dec 1) with Dennis as the whole IT team.
// Wording changes belong here, not in it.js.

export const CONFIG = {
  id: "it",
  name: "IT Requests",
  owner: "Dennis",

  // true: demo data everywhere. false: real Supabase data on live, the
  // preview site and localhost; ?demo in the address still shows demo data
  // (Ryan, 2026-12-07). Tables are in (0027, applied 2026-12-01).
  demo: false,
  demoHomeCampus: "livermore",  // mockup stand-in for the signed-in person's campus

  // Approvals are built (copied from Facilities) but off.
  features: { approvals: false },

  // Who works requests: Dennis only (Ryan, Dec 1). He stays in the Assigned
  // to dropdown like Joe and Eric do on Facilities. First names only in the
  // repo; the real list comes from the database (it_team()).
  team: [
    { id: "dennis", name: "Dennis", role: "IT" },
  ],
  approver: { id: "ryan", name: "Ryan" },

  // The Message button opens a 1:1 Teams chat with Dennis. His work email is
  // looked up from the IT team in the database at run time, so it stays out
  // of this public file.
  teamsContact: { name: "Dennis", email: "", firstNames: ["dennis"] },

  // IT areas (Ryan, Dec 1): Brentwood, Livermore, Walnut Creek and Central Services.
  // Central Services isn't a campus in site.config.js, so IT adds it here;
  // its code CS matches staff_directory, so Central staff get it pre-picked.
  campusExclude: ["online", "san-ramon-valley", "hayward"],
  extraCampuses: [{ id: "central", code: "CS", name: "Central Services" }],

  // Demo bar: who you are pretending to be.
  viewers: [
    { id: "staff",  label: "Staff member", note: "Submits and tracks their own" },
    { id: "dennis", label: "Dennis",       note: "Works every request" },
    { id: "ryan",   label: "Ryan",         note: "Sees everything" },
  ],

  // Optional category (Dec 1). Left blank on the form, it saves as Other.
  types: [
    { id: "hardware", label: "Hardware", icon: "laptop" },
    { id: "software", label: "Software", icon: "app" },
    { id: "account",  label: "Account or password", icon: "user" },
    { id: "network",  label: "Network or Wi-Fi", icon: "wifi" },
    { id: "av",       label: "AV", icon: "speaker" },
    { id: "other",    label: "Other", icon: "dots" },
  ],
  defaultType: "other",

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
  // form's default. Urgent also tells people to contact IT directly.
  priorities: [
    { id: "urgent", label: "Urgent", blurb: "A safety issue, or it stops a service or event. Same day." },
    { id: "high",   label: "High",   blurb: "It's blocking someone's work. Within 2 to 3 days." },
    { id: "normal", label: "Normal", blurb: "It needs fixing, but people can work around it. Within 2 weeks." },
    { id: "low",    label: "Low",    blurb: "Nice to have or cosmetic. When there's time." },
  ],

  labels: {
    title: "IT",
    sub: "Get help with a computer, account, network or AV problem, then follow it through to done.",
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

    mineEmpty: "You haven't sent any IT requests yet.",
    mineNoneOpen: "Nothing open right now. Finished requests are under Completed.",
    completed: "Completed",
    doneOn: (d) => `Done ${d}`,
    queueEmpty: "Nothing matches these filters.",
    approvalsEmpty: "Nothing is waiting on you.",

    formTitle: "New IT request",
    formType: "Category (optional)",
    formTypeHint: "Not sure? Leave it blank.",
    formCampus: "Area",
    formLocation: "Where, or which device?",
    formLocationHint: "Room, desk or device. \"Front office printer\" or \"My laptop\" is perfect.",
    // Three fields (Ryan, Nov 30): a short name to track it by, a one or two
    // sentence summary, then the full description.
    formTitleLabel: "Request name",
    formTitleHint: "A short name that's easy to track, like \"Printer won't print\".",
    formSummary: "What's going on?",
    formSummaryHint: "A sentence or two, like \"The front office printer shows paper jam but there's no paper stuck.\"",
    formDetails: "Detailed description",
    formDetailsHint: "Anything that helps: when it started, what you tried, any error message.",
    passwordWarn: "Never type a password into a request. Dennis will get it from you in person or by phone.",
    formPriority: "How urgent?",
    formPriorityNote: "IT may adjust the priority after taking a look. We'll do our best to let you know if it changes.",
    formPhotos: "Photos or screenshots",
    formPhotosHint: "Optional, up to 4. A screenshot of the error helps a lot.",
    formSubmit: "Send request",
    formCancel: "Cancel",
    // Urgent (Ryan, Nov 30): send the form first, then follow up directly.
    emergencyWarn: "Go ahead and send this form, then follow up by calling or texting IT so they know right away.",
    sentUrgent: "Your request is sent. Now follow up with a call or text to IT so they know right away.",
    photoPrivacy: "Photos go to private storage only IT and you can see.",

    loading: "Loading requests…",
    loadFailed: "We couldn't load IT requests. Refresh to try again.",
    sending: "Sending…",
    saveFailed: "That didn't save. Check your connection and try again.",
    photosFailed: (n) => `Your request was sent, but ${n === 1 ? "a photo" : `${n} photos`} didn't upload.`,
    sent: (id) => `Request #${id} sent. IT got a Teams message.`,
    // Drop-down confirmation after Send.
    sentTitle: (id) => `Got it. Request #${id} is in.`,
    sentNext: (label, rule) => `IT has it and got a Teams message. You marked it ${label}: ${rule.charAt(0).toLowerCase()}${rule.slice(1)}`,
    sentWho: "Let IT know if you have questions.",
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
    byCampus: "Total open by area",

    filterAll: "All",
    filterAllCampuses: "All areas",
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
    detailCampus: "Area",
    detailLocation: "Location",
    detailNeedBy: "Needed by",
    detailWho: "Access for",
    detailWhere: "Doors or rooms",
    unassigned: "Not assigned yet",
    timeline: "History",
    msgHead: "Questions or updates?",
    // Area requests (Ryan, Dec 2): one request shown to everyone at an area.
    areaHead: "Area request",
    areaEveryone: "Everyone",
    areaAllShort: "All",   // the picker shows short codes: LV, BW, WC, CS, All (Ryan, Dec 2)
    areaPick: "Area request: show to everyone at",
    areaHint: "Tick an area and this request shows in the list of everyone there, like an outage. Public notes show to them too.",
    areaBannerStaff: "IT is working on this for everyone in your area. No need to send your own request.",
    areaBannerTeam: "Everyone there sees this request and its public notes in their list.",
    // Team notes on a request (Ryan, Nov 30): status for the task.
    noteHead: "Add a note",
    notePlaceholder: "What's happening with this one?",
    noteWho: "Who can see this note",
    notePrivate: "Private",
    notePrivateHint: "IT and Ryan only",
    notePublic: "Public",
    notePublicHint: "Also shown to the person who sent it",
    notePrivateTag: "Private note · IT and Ryan only",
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
    msgBody: () => "Let IT know in Teams.",
    msgButton: () => "Message IT",
    msgPrefill: (id, title) => `About IT request #${id} (${title}): `,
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
