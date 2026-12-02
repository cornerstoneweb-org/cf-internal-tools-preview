// Phone apps (Ryan, Dec 2): opening the hub at #/facilities or #/it points
// "Add to Home Screen" at that tool's own name, icon and start page, so
// the Facilities and IT teams get an app that opens straight to their queue.
// Plain script (not a module) so it runs before the browser reads the head.
(function () {
  var apps = {
    facilities: { title: "Facilities", icon: "facilities" },
    it: { title: "IT Requests", icon: "it" }
  };
  var head = document.head;
  var touch = document.querySelector('link[rel="apple-touch-icon"]');
  var made = [];
  function add(tag, attrs) {
    var el = document.createElement(tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    head.appendChild(el);
    made.push(el);
  }
  function apply() {
    var key = (location.hash.replace(/^#\/?/, "").split("/")[0] || "").toLowerCase();
    var app = apps[key];
    // Leave the last app's tags in place when moving around inside it.
    if (!app || made.key === key) return;
    made.forEach(function (el) { el.remove(); });
    made = [];
    made.key = key;
    add("link", { rel: "manifest", href: key + ".webmanifest?v=1" });
    add("meta", { name: "apple-mobile-web-app-capable", content: "yes" });
    add("meta", { name: "mobile-web-app-capable", content: "yes" });
    add("meta", { name: "apple-mobile-web-app-title", content: app.title });
    if (touch) touch.setAttribute("href", "../../shared/assets/app-icons/" + app.icon + "-180.png");
  }
  apply();
  window.addEventListener("hashchange", apply);
})();
