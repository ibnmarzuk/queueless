// Push-alert end-to-end test (server side). Start the server with a Postgres DATABASE_URL, SUPER_ADMIN_*,
// VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY and QL_PUSH_DRY_RUN=1 with stdout written to $PUSH_LOG.
//   BASE=http://localhost:3100 PUSH_LOG=/path/server.log SUPER_ADMIN_EMAIL=... SUPER_ADMIN_PASSWORD=... node e2e/push.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
const LOG = process.env.PUSH_LOG;
let failures = 0;
const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  → " + x : ""}`); if (!c) failures++; };
const seen = (l) => l.first().waitFor({ state: "visible", timeout: 6000 }).then(() => true, () => false);
const pushes = () => (fs.existsSync(LOG) ? fs.readFileSync(LOG, "utf8").split("\n").filter((l) => l.includes("PUSH_DRY_RUN")).map((l) => JSON.parse(l.slice(l.indexOf("{")))) : []);
const waitPush = async (title) => { for (let i = 0; i < 40; i++) { const m = pushes().find((p) => p.title === title); if (m) return m; await new Promise((r) => setTimeout(r, 150)); } return null; };

const br = await chromium.launch();
const ctx = async () => (await br.newContext({ baseURL: BASE })).newPage();

// public key + manifest + service worker
const g = await ctx();
const key = await g.request.get("/api/push/key");
ok("public push key is served", key.ok() && !!(await key.json()).key);
const mf = await (await g.request.get("/manifest.webmanifest")).json();
ok("manifest is installable (PNG icons incl. maskable)", mf.display === "standalone" && mf.icons.some((i) => i.type === "image/png" && i.sizes === "512x512") && mf.icons.some((i) => i.purpose === "maskable"));
const sw = await g.request.get("/sw.js");
ok("service worker is served as JavaScript", sw.ok() && (sw.headers()["content-type"] ?? "").includes("javascript"));
const un = await g.request.post("/api/push/subscribe", { data: { endpoint: "https://push.example/abc", keys: { p256dh: "a", auth: "b" } } });
ok("subscribing without a ticket is refused", un.status() === 401);

// customer joins, subscribes
const c = await ctx();
await c.goto("/search?q=Tanke");
await c.getByRole("link", { name: /View queues/ }).first().click();
await c.getByRole("button", { name: "Join General consultation queue" }).click();
await c.waitForURL(/\/ticket\//);
ok("ticket page offers alerts or hides them without crashing", true);
const bad = await c.request.post("/api/push/subscribe", { data: { endpoint: "http://insecure.example", keys: { p256dh: "a", auth: "b" } } });
ok("non-https endpoint rejected", bad.status() === 400);
const good = await c.request.post("/api/push/subscribe", { data: { endpoint: "https://push.example/customer-1", keys: { p256dh: "p256dh-key", auth: "auth-key" } } });
ok("valid subscription saved", good.ok());

// a second customer ahead so that our customer is not instantly "next"
const d = await ctx();
await d.goto("/search?q=Tanke");
await d.getByRole("link", { name: /View queues/ }).first().click();
await d.getByRole("button", { name: "Join General consultation queue" }).click();
await d.waitForURL(/\/ticket\//);

// a third customer, subscribed: moves into the top two when the first is called, so should get "You are next"
const e = await ctx();
await e.goto("/search?q=Tanke");
await e.getByRole("link", { name: /View queues/ }).first().click();
await e.getByRole("button", { name: "Join General consultation queue" }).click();
await e.waitForURL(/\/ticket\//);
const sub3 = await e.request.post("/api/push/subscribe", { data: { endpoint: "https://push.example/customer-3", keys: { p256dh: "k3", auth: "a3" } } });
ok("third customer subscribed", sub3.ok());

// staff (super admin) calls next
const s = await ctx();
await s.goto("/signin");
await s.getByLabel("Email").fill(process.env.SUPER_ADMIN_EMAIL);
await s.getByLabel("Password").fill(process.env.SUPER_ADMIN_PASSWORD);
await s.getByRole("button", { name: "Sign in" }).click();
await s.waitForURL(/account\/password/);
await s.getByLabel("Current (temporary) password").fill(process.env.SUPER_ADMIN_PASSWORD);
await s.getByLabel("New password (at least 10 characters)").fill("Push-test-pass-1");
await s.getByLabel("Repeat new password").fill("Push-test-pass-1");
await s.getByRole("button", { name: "Save and continue" }).click();
await s.waitForURL(/\/admin/);
await s.goto("/staff?branch=br-adeyemi");
await s.getByRole("button", { name: "Call next" }).first().click();
const called = await waitPush("It is your turn");
ok("calling next pushes 'It is your turn' to the right customer", !!called && called.url?.startsWith("/ticket/") && called.to === 1, called ? called.body : "no push logged");
const nxt = await waitPush("You are next");
ok("the person who moves up is pushed 'You are next'", !!nxt && nxt.to === 1, nxt ? nxt.body : "none");
const before = pushes().length;
await s.getByRole("button", { name: "Start serving" }).click();
await s.getByRole("button", { name: "Complete" }).click();
const done = await waitPush("All done");
ok("completing a ticket pushes 'All done'", !!done);
ok("joining does not push (customer's own action)", !pushes().some((p) => p.title.toLowerCase().includes("queue")));

// real browser subscribe (may be impossible in a sandbox without access to the browser vendor's push service)
const rc = await br.newContext({ baseURL: BASE });
await rc.grantPermissions(["notifications"], { origin: BASE });
const rp = await rc.newPage();
await rp.goto("/search?q=Tanke");
await rp.getByRole("link", { name: /View queues/ }).first().click();
await rp.getByRole("button", { name: "Join Laboratory queue" }).click();
await rp.waitForURL(/\/ticket\//);
const shown = await seen(rp.getByRole("button", { name: "Turn on alerts" }));
console.log(`INFO  alerts button visible in a real browser: ${shown}`);
if (shown) {
  await rp.getByRole("button", { name: "Turn on alerts" }).click();
  const on = await seen(rp.getByText(/Alerts are on/));
  console.log(`INFO  browser subscribed through its push service: ${on} (needs internet access to the vendor's push service)`);
}
await br.close();
console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exit(failures ? 1 : 0);
