// MADE-UP requests for the IT mockup. Every requester name here is fictional.
// "me" stands for whoever is signed in, so "My requests" has something in it.
// Used on the preview site (and everywhere until the it_requests tables exist).

const H = 3600000;
const D = 24 * H;

// A soft placeholder "screenshot" so the layout shows what an attached
// picture looks like without shipping a real image.
const photo = (label, a, b) => ({ name: label, url: "data:image/svg+xml;base64," + btoa(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-width="10" stroke-linejoin="round" opacity=".85"><rect x="120" y="90" width="160" height="104" rx="10"/><path d="M100 214h200"/></g><text x="200" y="250" font-family="Helvetica,Arial" font-size="20" fill="#fff" text-anchor="middle" opacity=".9">${label}</text></svg>`) });

export function demoRequests(now = Date.now()) {
  const at = (ago) => new Date(now - ago).toISOString();
  const a = (ago, by, text, extra = {}) => ({ at: at(ago), by, text, ...extra });
  // Teams entries record who got a message and why. The page words them.
  const teams = (ago, to, text) => ({ at: at(ago), by: "system", text, kind: "teams", to });

  return [
    {
      id: 2019, type: "network", campus: "livermore", location: "Whole office building",
      title: "Wi-Fi is down in the office",
      summary: "Staff Wi-Fi dropped for the whole Livermore office. The guest network is down too.",
      details: "",
      priority: "urgent", status: "progress", assignee: "dennis", areas: ["livermore"],
      requester: { id: "r7", name: "Marcus T." }, createdAt: at(1 * H),
      photos: [], approval: null,
      activity: [a(1 * H, "r7", "Submitted"), teams(1 * H, "dennis", "New urgent request"),
        a(50 * 60000, "dennis", "Area request: shown to Livermore"),
        a(45 * 60000, "dennis", "The internet provider has an outage in our area. They expect it back by 2 PM.", { note: true })],
    },
    {
      id: 2018, type: "av", campus: "brentwood", location: "Worship center, sound booth",
      title: "Stage monitors cutting out",
      summary: "The wedges on stage drop out for a few seconds at a time during rehearsal.",
      details: "Started at Thursday rehearsal. Mains are fine, only the stage monitors. Happens every few minutes.",
      priority: "urgent", status: "new", assignee: null,
      requester: { id: "r6", name: "Hannah B." }, createdAt: at(2 * H),
      photos: [], approval: null,
      activity: [a(2 * H, "r6", "Submitted"), teams(2 * H, "dennis", "New urgent request")],
    },
    {
      id: 2017, type: "account", campus: "livermore", location: "My laptop",
      title: "Locked out of Outlook",
      summary: "Outlook keeps asking me to sign in and then says my account is locked.",
      details: "Tried restarting. The phone app still works.",
      priority: "high", status: "progress", assignee: "dennis",
      requester: { id: "me", name: "" }, createdAt: at(1 * D + 3 * H),
      photos: [photo("outlook-error.png", "#3A6EA5", "#1E3A5F")], approval: null,
      activity: [
        a(1 * D + 3 * H, "me", "Submitted"),
        teams(1 * D + 3 * H, "dennis", "New request"),
        a(1 * D + 2 * H, "dennis", "Assigned to Dennis"),
        a(1 * D + 2 * H, "dennis", "Status changed from “New” to “In progress”"),
        a(1 * D + 1 * H, "dennis", "Reset your sign-in. Try again after lunch and let me know.", { note: true, internal: false }),
      ],
    },
    {
      id: 2016, type: "hardware", campus: "livermore", location: "Front office printer",
      title: "Printer says paper jam",
      summary: "The front office printer shows a paper jam, but there's no paper stuck.",
      details: "Opened every tray and the back panel. Nothing in there.",
      priority: "normal", status: "waiting", assignee: "dennis",
      requester: { id: "r2", name: "Ben O." }, createdAt: at(6 * D),
      photos: [], approval: null,
      activity: [
        a(6 * D, "r2", "Submitted"),
        teams(6 * D, "dennis", "New request"),
        a(5 * D, "dennis", "Assigned to Dennis"),
        a(4 * D, "dennis", "Status changed from “In progress” to “Waiting”"),
        a(4 * D, "dennis", "Sensor part ordered from the copier company.", { note: true, internal: true }),
      ],
    },
    {
      id: 2015, type: "network", campus: "walnut-creek", location: "Youth room",
      title: "Wi-Fi drops in the youth room",
      summary: "Phones and laptops lose Wi-Fi in the back half of the youth room.",
      details: "",
      priority: "normal", status: "new", assignee: null,
      requester: { id: "r3", name: "Grace L." }, createdAt: at(9 * D),
      photos: [], approval: null,
      activity: [a(9 * D, "r3", "Submitted"), teams(9 * D, "dennis", "New request")],
    },
    {
      id: 2014, type: "software", campus: "central", location: "Edit bay",
      title: "Adobe license expired",
      summary: "Premiere says the license expired and won't open projects.",
      details: "",
      priority: "high", status: "progress", assignee: "dennis",
      requester: { id: "r4", name: "Daniel P." }, createdAt: at(3 * D),
      photos: [], approval: null,
      activity: [
        a(3 * D, "r4", "Submitted"),
        teams(3 * D, "dennis", "New request"),
        a(3 * D - 2 * H, "dennis", "Assigned to Dennis"),
      ],
    },
    {
      id: 2013, type: "other", campus: "brentwood", location: "Lobby TV",
      title: "Lobby screen shows last week's slides",
      summary: "The lobby screen is still showing last week's announcements.",
      details: "",
      priority: "low", status: "new", assignee: null,
      requester: { id: "me", name: "" }, createdAt: at(2 * D),
      photos: [], approval: null,
      activity: [a(2 * D, "me", "Submitted"), teams(2 * D, "dennis", "New request")],
    },
    {
      id: 2012, type: "hardware", campus: "livermore", location: "Kids check-in station",
      title: "Label printer not printing",
      summary: "The check-in label printer is on but prints nothing.",
      details: "",
      priority: "normal", status: "done", assignee: "dennis",
      requester: { id: "r5", name: "Luis M." }, createdAt: at(14 * D), closedAt: at(11 * D),
      photos: [], approval: null,
      activity: [
        a(14 * D, "r5", "Submitted"),
        teams(14 * D, "dennis", "New request"),
        a(13 * D, "dennis", "Assigned to Dennis"),
        a(11 * D, "dennis", "Marked Done"),
        teams(11 * D, "r5", "Your request is done"),
      ],
    },
    {
      id: 2011, type: "account", campus: "livermore", location: "My laptop",
      title: "New Teams channel for the volunteer team",
      summary: "Could we get a Teams channel for the volunteer leaders?",
      details: "",
      priority: "low", status: "done", assignee: "dennis",
      requester: { id: "me", name: "" }, createdAt: at(20 * D), closedAt: at(18 * D),
      photos: [], approval: null,
      activity: [
        a(20 * D, "me", "Submitted"),
        teams(20 * D, "dennis", "New request"),
        a(19 * D, "dennis", "Assigned to Dennis"),
        a(18 * D, "dennis", "Marked Done"),
        teams(18 * D, "me", "Your request is done"),
      ],
    },
  ];
}
