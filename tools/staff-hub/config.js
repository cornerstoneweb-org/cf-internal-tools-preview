// Copy, labels and feature flags for the Staff Hub.
// Wording changes belong here, not in app.js.
export const CONFIG = {
  id: "staff-hub",
  name: "Staff Hub",
  owner: "Ryan",

  features: {
    search: true,
    showDisabled: true,   // list disabled sections as "coming soon"
    freshness: false,     // owner + review state on PUBLIC cards. Off: it is
                          // internal bookkeeping, and stale metadata tells
                          // staff the wrong story. It lives on /admin now.
    announcement: true,   // the banner
    healthLine: false,    // "n items need checking" in the footer. Same reason.
    quickActions: false,  // "Your tools" on Home and its Edit screen. Off
                          // Nov 5 (Ryan): the top apps moved to "Start here"
                          // on Apps & Tools. quick_link_prefs stays in the
                          // database, unused, in case this comes back.
    browse: true,         // the tile grid of sections on Home. Back on with
                          // the top nav (2026-09-23): the nav is a thin row of
                          // words, the tiles say what each section is for.
    greeting: true,       // "Hi, Ryan" + date on the dark hero.
                          // Off: the plain "Welcome to the Staff Hub" text.
    tiles: false,         // stat tiles. Off in V1: this is not a dashboard.
    homePanels: false,    // "Your tools" and "Needs attention" on Home. Same reason.
  },

  defaultReviewEvery: 12,  // months
  dueSoonDays: 45,

  // The admin view at #/admin. It lists what has drifted.
  //
  // THE GATE IS A CURTAIN, NOT A LOCK. This is a static site with no server,
  // so anyone who opens dev tools can reach the admin view regardless. The
  // gate exists to keep an internal maintenance screen out of the way of
  // staff, not to protect anything. Never put anything behind it that would
  // matter if a staff member saw it. Real access control waits for the
  // Entra ID decision in docs/auth.md.
  //
  // The passphrase is stored as a SHA-256 hash so the string itself never
  // appears in the source. To set yours:
  //   node scripts/admin-passphrase.mjs "your phrase"
  // then paste the hash below.
  admin: {
    enabled: true,
    gate: "passphrase",      // "passphrase" or "none"
    passphraseHash: "",      // empty = not set yet, the view says so
    label: "Hub admin",
  },

  // Campus codes used in the staff roster. Label is what staff see.
  campuses: {
    LV:  { label: "Livermore",        color: "var(--teal)" },
    BW:  { label: "Brentwood",        color: "var(--orange)" },
    WC:  { label: "Walnut Creek",     color: "#32B9DB" },
    SRV: { label: "San Ramon Valley", color: "var(--lime-d)" },
    HW:  { label: "Hayward",          color: "#07AED9" },
    ON:  { label: "Online",           color: "#04758F" },
    CS:  { label: "Central Support",  color: "#4A5464" },
  },

  labels: {
    // Announcement banner tag, by level (content.js announcement.label overrides)
    annInfo: "Heads up",
    annUrgent: "Important",
    annHide: "Hide this",
    annMore: "Details",
    annWhen: "When",
    annWhere: "Where",
    weekHeading: "This week",
    weekToday: "Today",
    weekEvent: "Event",
    weekPayday: "Payday",
    weekClosed: "offices closed",
    startRequest: "Start a request",
    startShort: "Start",
    tellName: (n) => `Tell ${n}`,

    // Badge on the preview site and localhost (PREVIEW_HOSTS in site.config.js)
    previewBadge: "Preview",
    previewBadgeNote: "Preview site. Real data, same as live. Staff use the live site.",

    // Staff directory
    dirSearch: "Search by name or role",
    dirAll: "All",
    dirCount: (n) => `${n} ${n === 1 ? "person" : "people"}`,
    dirNone: "No one matches that. Try a first name, or clear the filters.",
    dirChat: "Chat",
    dirCall: "Call",
    dirEmail: "Email",
    dirChatLong: "Chat in Teams",
    hbSearch: "Search the handbook, like \"mileage\" or \"jury duty\"",
    hbCount: (n, term) => term ? `${n} ${n === 1 ? "section mentions" : "sections mention"} "${term}"` : `${n} sections`,
    hbNone: "Nothing in the handbook matches that. Try a shorter word, or ask HR.",
    hbPdf: "Open the PDF",
    hbPage: (n) => (n ? `Page ${n}` : ""),
    hbEdition: (e) => `Edition: ${e}`,
    hbExpand: "Expand all",
    hbCollapse: "Collapse all",
    dirCallLong: "Call in Teams",

    // Sign-in screen
    gateTitle: "Staff Hub",
    gateMsg: "Sign in with your Cornerstone Microsoft account to continue.",
    gateButton: "Sign in with Microsoft",
    gateNotStaff: (email) => `${email} isn't a Cornerstone staff account. Sign in with your @cornerstoneweb.org account.`,
    gateNotStaffButton: "Use a different account",
    gateError: "Something went wrong reaching the sign-in service. Refresh to try again.",
    signedInAs: "Signed in as",
    signOut: "Sign out",

    // First-login guided tour (tour.js). Shown once per browser, replayable
    // from the account menu. Steps whose spot isn't on the page are skipped.
    tour: {
      menuItem: "Take the tour",
      skip: "Skip tour",
      back: "Back",
      next: "Next",
      start: "Show me around",
      done: "Done",
      stepOf: (n, total) => `${n} of ${total}`,
      welcomeTitle: (name) => name ? `Welcome to the Staff Hub, ${name}` : "Welcome to the Staff Hub",
      welcomeBody: "One place for the forms, tools and info you need. Here's a one-minute look around.",
      searchTitle: "Search first",
      searchBody: "Not sure where something lives? Search here for a form, a tool, a person or a page.",
      requestsTitle: "Requests",
      requestsBody: "Need something from Facilities, IT or Communications? Start every request here.",
      hrTitle: "Human Resources",
      hrBody: "Holidays, pay dates, the Employee Handbook, benefits and the staff roster.",
      // The same stop for volunteers, who see only the roster under HR.
      hrBodyVolunteer: "Find anyone on staff in the roster, and chat, call or email them in Teams.",
      brandTitle: "Brand",
      brandBody: "Start your designs in Canva, where our templates, colors and fonts are already set up. Need a logo or our colors fast? They're here.",
      budgetTitle: "Your budget",
      budgetBody: "See how your ministry budget is tracking, updated each month after the books close.",
      endTitle: "More tools are on the way",
      endBody: "We'll keep adding tools to the Staff Hub, so bookmark it or add it to your phone's home screen. Have an idea? Share it on Ideas & roadmap. You can replay this tour from your account menu.",
    },

    // The Ideas board (ideas.js).
    ideas: {
      title: "Ideas",
      sub: "Share an idea for the Staff Hub, or vote for the ones you want most.",
      sideLink: "Ideas & roadmap",
      loading: "Loading ideas…",
      loadFailed: "We couldn't load ideas. Refresh to try again.",
      saveFailed: "That didn't save. Check your connection and try again.",
      empty: "No ideas yet. Be the first to share one.",
      share: "Share an idea",
      formTitle: "Your idea",
      formTitlePh: "A short name, like \"Shout-outs board\"",
      formDetails: "Tell us more (optional)",
      formDetailsPh: "What would it do, and who would it help?",
      formHint: "Ideas are anonymous. Everyone with access can see them and give a thumbs up or down. Ryan reviews each one.",
      formSubmit: "Share idea",
      formCancel: "Cancel",
      titleNeeded: "Give your idea a short name.",
      thanks: "Thanks! Your idea is on the board.",
      sortLabel: "Sort by",
      sortVotes: "Most votes",
      sortNew: "Newest",
      statusLabel: "Status",
      statusReview: "Under review",
      statusPlanned: "In development",
      statusBuilding: "Building",
      statusDone: "Done",
      statusNotNow: "Not now",
      groupBuilding: "Building now",
      groupPlanned: "In development",
      groupReview: "Ideas",
      groupDone: "Done",
      groupNotNow: "Not now",
      voteGroup: (t) => `Vote on ${t}`,
      upAria: "Thumbs up",
      downAria: "Thumbs down",
      scoreAria: (n) => `Score ${n}`,
      byline: (when) => `Shared ${when}`,
      hide: "Hide",
      unhide: "Show again",
      hiddenTag: "Hidden",
      hidden: "Idea hidden from staff.",
      unhidden: "Idea visible again.",
      statusSaved: "Status updated.",
    },
    // The Budget page (budget.js). Numbers come from Finance; this is only copy.
    budget: {
      title: "Budget",
      // "How current" note at the top of every budget page. Edit the title and
      // lines each month, or set howCurrent: null to turn it off.
      howCurrent: {
        title: "Numbers are through October 31",
        lines: [
          "October's books are closed and reconciled. November will show up here once its close is finished.",
        ],
      },
      // Last day of the last closed month. Ryan updates it each month along
      // with howCurrent above. Budget numbers never count past this date, even
      // when the load has later spending. Later this should come from the
      // Finance export (books_closed_through on the About sheet).
      booksClosedThrough: "2026-10-31",
      loading: "Loading your budget…",
      noneTitle: "You don't have a budget assigned",
      noneBody: "If you think this is a mistake, talk to your supervisor or Ryan.",
      // A new budget year whose first month hasn't closed yet.
      noneClosedTitle: "The new budget year is just starting",
      noneClosedBody: "The first month of this budget year hasn't closed yet. Numbers will show here once it does.",
      errorTitle: "We couldn't load your budget",
      errorBody: "Check your connection and refresh. If it keeps happening, tell Ryan.",
      through: (name, date) => `${name}, updated through ${date}`,
      throughAll: (date) => `Updated through ${date}`,
      back: "All budgets",
      remaining: "Remaining",
      remainingNote: "For the rest of the year",
      budgetNet: "Budget for the year",
      budgetNetNote: (e, i) => `${e} spending less ${i} income`,
      spending: "Spent so far",
      spendingNote: (p) => `${p} planned by now`,
      received: "Income received",
      receivedNote: (i) => `of ${i} planned for the year`,
      barLabel: (s, p, b) => `${s} spent, ${p} planned so far, ${b} budgeted for the year`,
      barSpent: (a, when) => `${a} spent through ${when}`,
      barPlanned: (a, when) => `${a} planned through ${when}`,
      barBudget: (a) => `${a} full-year spending budget`,
      campusHeading: "Campus income",
      campusReceived: (m) => `Received through ${m}`,
      campusNoFull: "Received",
      campusPlanned: "Planned",
      campusMonth: "Month",
      campusReceivedShort: "Received",
      campusLater: (m) => `${m} onward shows here as each month closes.`,
      campusNoneClosed: "Months show here as each one closes.",
      campusYear: "Year's plan",
      rentHeading: (m) => `By renter, ${m}`,
      rentRenter: "Renter",
      rentExpected: "Expected",
      rentBilled: "Billed",
      rentNote: "Billed is what was invoiced that month, not cash in the bank. A renter can be billed and still owe it; the note says so.",
      campusDiff: "Difference",
      campusBarLabel: (g, p, y) => `${g} received, ${p} planned so far, ${y} planned for the year`,
      campusPartial: (m, a) => `${m} so far: ${a}`,
      campusNote: "Monthly totals, compared through the last full month. Tap a line to see each month. This isn't part of the ministry numbers below.",
      spendingHeading: "Spending",
      incomeHeading: "Income",
      period: "Show",
      yearToDate: "Year to date",
      showBars: "Show bars",
      fullYear: "Full fiscal year",
      from: "From",
      to: "To",
      periodNote: (m, s) => `${m}: ${s} spent.`,
      futureNote: (d) => `Spending only runs through ${d}, so later months show the plan alone.`,
      colBudget: "Budget",
      colPlanned: "Planned",
      colSpent: "Spent",
      colLeft: "Left",
      colReceived: "Received",
      colToGo: "To go",
      colLeftMonth: "Left this month",
      colToGoMonth: "To go this month",
      colLeftRange: "Left in range",
      colToGoRange: "To go in range",
      over: (a) => `${a} over`,
      spentShort: (a) => `${a} spent`,
      leftShort: (a) => `${a} left`,
      listLine: (s, n) => `${s} spent of ${n}`,
      notInBudget: "Not in budget",
      underReview: "Under review",
      noPayee: "Not shown",
      noneYet: "Nothing here yet.",
      noneInPeriod: "Nothing in these dates.",
      hint: "Tap a line to see what's in it.",
      openQuestion: "Open question:",
      myMinistries: "My ministries",
      allCampuses: "All campuses",
      allCornerstone: "All Cornerstone",
      ryanChrisHeading: "Central Services and Online",
      ryanChrisNote: "Only Ryan and Chris see these (plus named owners, like Dennis for IT). They aren't part of the campus numbers above.",
      atLocation: (name, code) => `${name} · location ${code}`,
      bigPlanned: (p) => `of ${p} planned`,
      bigDiff: (a, up, giving) => giving ? (up ? `${a} ahead of plan` : `${a} behind plan`) : (up ? `${a} over plan` : `${a} under plan`),
      bigGiveNote: (m, y) => `Received through ${m || "the last full month"}. ${y} planned for the year.`,
      bigSpendNote: (m, y) => `Spent through ${m}. ${y} budgeted for the year.`,
      // What "Spent so far" covers (Ryan, Nov 30: Chris asked in a meeting).
      spendIncludes: "Includes ministry spending only: programs and events, missions and benevolence, equipment, building upkeep, and admin costs. Payroll, rent, utilities and insurance aren't included.",
      // Ryan and Chris's "every dollar" scoreboard (Dec 3, option A).
      score: {
        heading: "Every dollar",
        through: (d) => `Every dollar, through ${d}`,
        moneyIn: "Money in", moneyOut: "Money out", leftOver: "Left over",
        plan: (p) => `plan ${p}`,
        planSoFar: (p, y) => `plan so far ${p} · year ${y}`,
        diff: (a, up, inc) => inc ? `${a} ${up ? "ahead" : "behind"}` : `${a} ${up ? "over" : "under"}`,
        onPlan: "on plan",
        notBudgeted: "not budgeted",
        worthALook: "Worth a look:",
        in: "In", out: "Out", outWord: "out",
        giving: "Giving", rental: "Rental income", ministryIncome: "Ministry income", otherIncome: "Other income",
        area: "Area operating", central: "Central operating", payroll: "Payroll", payrollOne: "All staff, one total",
        occupancy: "Occupancy", notInBudget: "Not in a budget",
        capital: "Capital and debt", capitalWhat: "· building projects, loan principal, equipment",
        after: "After capital and debt:",
        // Shown after the amount so it's clear what it's left over from (Ryan, Dec 7).
        afterHow: (left, cap) => `(Left over ${left}, less ${cap} of building projects and loan principal)`,
        capitalNote: "Real money out, but not operating spending, so it isn't in Left over. The Finance Committee packet lists the capital commitments.",
        note: "Tap any line to open it. Money in matches the QuickBooks P&L for the closed months. Money out is every operating dollar; depreciation and lease amortization aren't money spent, so they're left out. Only Ryan and Chris see this. Payroll is one total, never by person. Payroll is on a paycheck basis, so Left over won't match the P&L's net income exactly.",
        drill: "Campuses and budgets",
      },
      giving: "Giving",
      campBudgets: (n) => `${n} ${n === 1 ? "budget" : "budgets"} · tap to see them`,
      rollSpend: (s, p, b) => `${s} spent · ${p} planned so far · ${b} for the year`,
      rollGive: (g, m, p, y) => `${g} received${m ? ` through ${m}` : ""} · ${p} planned · ${y} for the year`,
      myMinistriesNote: "This adds up your ministries only. It won't match the campus report, which also has staff, building costs and giving.",
    },

    // Staff sign-ins (admins only, see tools/staff-hub/signins.js)
    signInsMenu: "Staff sign-ins",
    signIns: {
      title: "Staff sign-ins",
      lede: "Who has signed in to the Staff Hub, most recent first. Pacific time.",
      loading: "Loading sign-ins…",
      error: "Couldn't load sign-ins. Try again in a minute.",
      empty: "No one has signed in yet.",
      groupSigned: "Signed in",
      groupNever: "Not signed in yet",
      today: "Today",
      yesterday: "Yesterday",
      firstOn: (d) => `First signed in ${d}`,
      notYetSub: "On the staff roster",
      notInRoster: "not in the staff roster",
      never: "Not yet",
      note: "Shows each person's first and latest sign-in. Staying signed in on a device doesn't count as a new sign-in, and no visit history is kept.",
      demoNote: "Preview shows made-up people. The real list is on the live site.",
    },

    // "View as" (admins only, see the view-as section in app.js)
    viewAs: "Sign in as a different user",
    viewAsExit: "Back to my view",
    viewAsTitle: "View the hub as",
    viewAsHelp: "This only changes what you see in this tab. You stay signed in as you, and nothing is saved as them.",
    viewAsSearch: "Search by name or role",
    viewAsNone: "No one matches that.",
    viewAsCancel: "Cancel",
    viewAsBar: (name) => `Viewing as ${name}`,
    viewAsBarNote: (you) => `You're still signed in as ${you}.`,
    viewAsNoSave: "You can't save changes while viewing as someone else.",

    // Volunteer view preview (admins, preview site only). Shows the hub the
    // way someone with the 'volunteer' role sees it. Hides things; saves nothing.
    volunteerPreview: "Preview the volunteer view",
    volunteerBar: "Previewing the volunteer view",
    volunteerBarNote: "Pay, benefits, the handbook, OnePoint and Ramp are hidden.",

    searchPlaceholder: "Search the hub, or ask where something lives",
    sectionSearchPlaceholder: (name) => `Search ${name.toLowerCase()}`,
    noResults: "Nothing matches that.",
    noResultsHint: "Try a shorter word, or clear the search.",
    resultsFor: (q, n) => `${n} result${n === 1 ? "" : "s"} for "${q}"`,
    comingSoon: "Coming soon",
    movingToSharePoint: "Moving to SharePoint",  // admin view only
    owner: "Kept by",
    reviewedOn: "Checked",
    dueSoon: "Review due",
    overdue: "Needs review",
    neverReviewed: "Not checked yet",
    open: "Open",
    // Voice matched to cornerstoneweb.org: warm, plain, second person, short
    // sentences. Internal, so it can be a little more direct than the public
    // site, but it should sound like the same church wrote it.
    welcomeTitle: "Welcome to the Staff Hub",
    welcomeLede: "We're so glad you're here.",
    welcomeBody: [],
    heroSub: "Welcome to the Staff Hub. We're so glad you're here.",
    // The "Connected" hero (2026-10-25): the greeting, then this line in a
    // CF color picked at random on each visit (green, blue or orange).
    heroWelcome: "Welcome to the Staff Hub",
    heroLine: "Connecting every one of us with the forms, tools and people we need.",
    // Used when the greeting itself does not already say their name.
    heroSubNamed: (name) => `Welcome to the Staff Hub, ${name}. We're so glad you're here.`,

    // The big greeting on Home. One is picked at random per visit. Every
    // line should include {name}, which becomes the person's first name from
    // their Microsoft account. If no name is available, ", {name}" is
    // dropped, so each line must still read fine without it.
    greetings: [
      "Hi, {name}",
      "Hello, {name}",
      "Hey there, {name}",
      "Good to see you, {name}",
    ],
    startHere: "Start here",
    homeStart: "Jump right in",   // Home only (Nov 10). Other ideas: "Jump to your favorites", "Frequently used"
    valueOfWeek: "Value of the week",
    moreTools: "Everything else",
    quickHeading: "Your tools",
    quickSub: "The apps and pages you use most. Outside apps open in a new tab.",
    opensNewTab: "opens in a new tab",
    quickEdit: "Edit",
    quickEditTitle: "Your tools",
    quickEditHelp: (n) => `Pick up to ${n}. Drag the dots to change the order. Your picks follow you to any device.`,
    quickShowing: "On your Home page",
    quickAdd: "Add more",
    quickAddOne: "Add",
    quickNone: "Nothing picked yet. Add some from the list below.",
    quickEmpty: "Nothing here yet. Tap Edit to pick some.",
    quickSave: "Save",
    quickCancel: "Cancel",
    quickReset: "Go back to the usual links",
    quickSaved: "Your tools are saved.",
    quickSaveFailed: "Couldn't save your tools. Check your connection and try again.",
    quickPageNote: "Staff Hub page",
    quickMove: (t) => `Move ${t}. Drag, or use the up and down arrow keys.`,
    quickRemove: (t) => `Remove ${t}`,
    quickGroups: { everyday: "Apps", software: "Software", requests: "Requests", pages: "Staff Hub pages" },
    heroSearch: "Search the hub, or ask where something lives",
    browseSub: "Everything you need to serve, in one place.",
    laterTitle: "Coming later",
    laterBody: "More is on the way.",
    searchLabel: "Search",
    valuesHeading: "How we work around here.",
    valuesLead: "We are",
    valuesHint: "Tap one to read what it means.",
    browseHeading: "Browse the hub",
    itemCount: (n) => `${n} item${n === 1 ? "" : "s"}`,
    toolsHeading: "Your tools",
    attentionHeading: "Needs attention",
    seeAll: "See all",
    nothingToAttend: "Everything is current. Nothing needs you right now.",
    healthAllGood: "Everything in the hub has been checked recently.",
    healthNeedsWork: (n) => `${n} item${n === 1 ? "" : "s"} in the hub ${n === 1 ? "needs" : "need"} checking.`,

    adminTitle: "What needs your attention",
    adminLede: "Internal maintenance view. Staff never see this page.",
    adminLocked: "Enter the passphrase",
    adminLockedHint: "This keeps a maintenance screen out of the way. It is not security.",
    adminNoHash: "No passphrase is set yet.",
    adminNoHashHint: "Run node scripts/admin-passphrase.mjs \"your phrase\" and paste the hash into config.js.",
    adminWrong: "That is not it.",
    adminUnlock: "Unlock",
    adminLock: "Lock again",
    adminClean: "Nothing has drifted. Every item is current and every link works.",
    adminHowTo: "To clear an item, set its reviewed date in content.js to today.",
    groupOverdue: "Past its review date",
    groupNever: "Never checked",
    groupDead: "Links that do not go anywhere yet",
    groupEmpty: "Sections with nothing in them",
    groupParked: "Parked for V2, content already written",
  },

  // Phone tab bar, left to right. `id` is a section id (or "home");
  // `search: true` opens search. Four or five is the most that fits.
  tabs: [
    { id: "home",      label: "Home",     icon: "home" },
    { id: "requests",  label: "Requests", icon: "requests" },
    { id: "hr",        label: "HR",       icon: "hr" },
    { id: "directory", label: "Roster",   icon: "person" },
    { search: true,    label: "Search",   icon: "search" },
  ],

  // Home tiles. Every value is computed from real content, never typed in,
  // so nothing here can quietly go stale or be wrong.
  // Add a tile by adding a key here and a case in app.js tileValue().
  tiles: ["items", "needsReview", "campuses", "keepers"],
  tileLabels: {
    items:       { k: "Items in the hub", n: "Links, guides and tools" },
    needsReview: { k: "Needs review",     n: "Past its check date" },
    campuses:    { k: "Campuses",         n: "LV · BW · WC · SRV · HW · Online" },
    keepers:     { k: "People keeping it current", n: "Named owners across the hub" },
  },
};
