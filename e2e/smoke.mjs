// End-to-end test. Start a FRESH server first (demo state lives in memory):
//   npm run build && npx next start -p 3100
//   BASE=http://localhost:3100 npm run test:e2e
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE ?? "http://localhost:3100";
const CODES = { staff: process.env.STAFF_DEMO_CODE ?? "queueless-demo", org: process.env.ORG_DEMO_CODE ?? "queueless-org", admin: process.env.ADMIN_DEMO_CODE ?? "queueless-admin" };
let failures = 0;
const ok = (name, cond, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  → " + extra : ""}`);
  if (!cond) failures++;
};
// waits (up to 5 s) for an element instead of checking once
const seen = (loc) => loc.first().waitFor({ state: "visible", timeout: 5000 }).then(() => true, () => false);

const browser = await chromium.launch();
const ctx = async (opts = {}) => (await browser.newContext({ baseURL: BASE, ...opts })).newPage();
const signIn = async (p, code, path) => {
  await p.goto(path);
  await p.getByLabel("Access code").fill(code);
  await p.getByRole("button", { name: "Sign in" }).click();
};

// ── discovery
const a = await ctx();
await a.goto("/");
ok("home headline", (await a.locator("h1").innerText()).includes("Keep your place in line"));
ok("home lists the five sectors", await seen(a.getByRole("heading", { name: "Government centres" })));
await a.goto("/search?industry=healthcare");
ok("search finds Adeyemi Family Clinic", await seen(a.getByText("Adeyemi Family Clinic")));
await a.goto("/search?q=zzzz-nothing");
ok("empty search shows helpful message", await seen(a.getByText("Nothing matches yet")));
await a.goto("/search?lat=8.48&lng=4.62&industry=healthcare");
ok("GPS search shows distance", await seen(a.getByText(/km away/)));
await a.goto("/search?postcode=240001");
ok("postcode filter works", await seen(a.getByText("Adeyemi Family Clinic")));
ok("exact postcode is labelled", await seen(a.getByText(/Same postcode · 240001/)));
await a.goto("/search?postcode=2400");
ok("partial postcode finds the same area", (await seen(a.getByText("Same area · 240003"))) && (await seen(a.getByText("Same area · 240002"))));
await a.goto("/search?postcode=240001");
const order = await a.locator("li h3").allInnerTexts();
ok("exact postcode ranks first", order[0] === "Adeyemi Family Clinic", order.join(" | "));
await a.goto("/search?postcode=999999");
ok("unrelated postcode finds nothing", await seen(a.getByText("Nothing matches yet")));
await a.goto("/search?postcode=12");
ok("short postcode explains the format", await seen(a.getByRole("alert").getByText(/3 to 6 digits/)));

// ── customer A joins
await a.goto("/search?q=Tanke");
await a.getByRole("link", { name: /View queues/ }).first().click();
await a.getByRole("button", { name: "Join General consultation queue" }).click();
await a.waitForURL(/\/ticket\//);
const ticketUrl = a.url();
ok("A gets A-001 at position 1", (await a.locator("#tk").innerText()) === "A-001" && (await a.getByText("Position").locator("..").innerText()).includes("1"));
ok("first in line is told they are next", await seen(a.getByRole("heading", { name: /You are next/ })));
await a.goto("/notifications");
ok("join notification recorded", await seen(a.getByText("You are in the queue as A-001")));
await a.goto("/search?q=Tanke");
await a.getByRole("link", { name: /View queues/ }).first().click();
await a.getByRole("button", { name: "Join General consultation queue" }).click();
ok("duplicate join refused", await seen(a.getByRole("alert").getByText(/already have an active ticket/)));

// ── customer B; privacy
const b = await ctx();
await b.goto("/search?q=Tanke");
await b.getByRole("link", { name: /View queues/ }).first().click();
await b.getByRole("button", { name: "Join General consultation queue" }).click();
await b.waitForURL(/\/ticket\//);
ok("B gets A-002 with 1 ahead", (await b.locator("#tk").innerText()) === "A-002" && (await b.getByText("Ahead").locator("..").innerText()).includes("1"));
const spy = await ctx();
const r = await spy.request.get(ticketUrl.replace(/\/ticket\/(.*)/, "/api/ticket/$1"));
ok("other device cannot read A's ticket (404)", r.status() === 404);

// check-in
await a.goto(ticketUrl);
await a.getByRole("button", { name: "I have arrived" }).click();
ok("A can check in on arrival", await seen(a.getByText("You are checked in at the branch")));

// ── role protection
await spy.goto("/staff");
ok("staff console requires sign-in", spy.url().includes("/signin"));
await spy.goto("/org");
ok("org dashboard requires sign-in", spy.url().includes("/signin"));
await spy.goto("/admin");
ok("admin console requires sign-in", spy.url().includes("/signin"));

// ── staff
const s = await ctx();
await s.goto("/staff");
await s.getByLabel("Access code").fill("wrong");
await s.getByRole("button", { name: "Sign in" }).click();
ok("wrong code rejected", await seen(s.getByRole("alert").getByText("not correct")));
await s.getByLabel("Access code").fill(CODES.staff);
await s.getByRole("button", { name: "Sign in" }).click();
await s.getByRole("heading", { name: "Counters" }).waitFor();
ok("sign-in returns to the staff console", s.url().endsWith("/staff"));
ok("staff sees the arrival badge", await seen(s.getByText("Arrived")));
await s.goto("/org");
ok("staff role cannot open org dashboard", s.url().includes("/signin"));
await s.goto("/staff");
await s.getByLabel("Customer name").fill("Mama Tunde");
await s.getByRole("button", { name: "Add to queue" }).click();
ok("walk-in registered as A-003", await seen(s.getByText("Registered Mama Tunde as A-003")));
await s.getByRole("button", { name: "Call next" }).first().click();
ok("staff called A-001", await seen(s.getByText("Called A-001")));

await a.goto(ticketUrl);
await a.getByText("It is your turn").first().waitFor({ timeout: 10000 }).catch(() => {});
ok("A sees 'It is your turn' + counter", (await seen(a.getByText("It is your turn"))) && (await seen(a.getByText(/Counter 1/))));
await s.getByRole("button", { name: "Start serving" }).click();
await s.getByRole("button", { name: "Complete" }).click();
await s.getByRole("button", { name: "Call next" }).first().click();
ok("next call is A-002 (order preserved)", await seen(s.getByText("Called A-002")));
await a.reload();
ok("A's ticket shows served", await seen(a.getByText("All done. Thank you!")));
await a.locator('label:has(input[value="5"])').click();
await a.getByRole("button", { name: "Send feedback" }).click();
ok("A can rate the visit", await seen(a.getByText("Thank you for your feedback")));

// customer cancel + QR join
const c = await ctx();
await c.goto("/search?q=Tanke");
await c.getByRole("link", { name: /View queues/ }).first().click();
await c.getByRole("button", { name: "Join Laboratory queue" }).click();
await c.waitForURL(/\/ticket\//);
c.on("dialog", (d) => d.accept());
await c.getByRole("button", { name: "Cancel ticket" }).click();
ok("customer can cancel own ticket", await seen(c.getByText("Ticket cancelled").first()));
await c.goto("/join/sv-clear");
await c.getByRole("button", { name: "Get my ticket" }).click();
await c.waitForURL(/\/ticket\//);
ok("QR join issues ticket B-001", (await c.locator("#tk").innerText()) === "B-001");

// ── business registers, stays hidden until admin approves
await c.goto("/business");
await c.getByLabel("Organisation name").fill("Test Pharmacy");
await c.getByLabel("Industry").selectOption("healthcare");
await c.getByLabel("Street address").fill("1 Test Street");
await c.getByLabel("City").fill("Ilorin");
await c.getByLabel("State").fill("Kwara");
await c.getByRole("button", { name: "Submit for review" }).click();
ok("registration goes to review", await seen(c.getByText(/pending review/)));
await c.goto("/search?q=Test Pharmacy");
ok("pending org hidden from directory", await seen(c.getByText("Nothing matches yet")));

// ── organisation dashboard
const o = await ctx();
await signIn(o, CODES.org, "/org");
await o.getByRole("heading", { name: "Adeyemi Family Clinic" }).waitFor();
ok("org dashboard shows analytics", (await seen(o.getByText("Avg wait"))) && (await seen(o.getByText("Busiest hours"))));
ok("org dashboard lists branches", await seen(o.getByText("Tanke Branch")));
await o.getByRole("link", { name: "Add branch" }).click();
await o.getByLabel("Branch name").fill("Offa Road");
await o.getByLabel("Street address").fill("5 Offa Road");
await o.getByLabel("Opens").fill("18:00");
await o.getByLabel("Closes").fill("08:00");
await o.getByRole("button", { name: "Create branch" }).click();
ok("invalid hours are rejected", await seen(o.getByText("check the details")));
ok("form keeps what was typed after an error", (await o.getByLabel("Branch name").inputValue()) === "Offa Road");
await o.getByLabel("Opens").fill("00:00");
await o.getByLabel("Closes").fill("23:59");
for (const d of [6, 7]) await o.locator(`input[name="days"][value="${d}"]`).check({ force: true });
await o.getByRole("button", { name: "Create branch" }).click();
await o.getByRole("heading", { name: "Offa Road" }).waitFor();
ok("branch created and opened for editing", o.url().includes("/org/branches/"));
await o.getByLabel("Service name").fill("Dental");
await o.getByLabel("Letter").fill("D");
await o.getByLabel("Avg minutes").fill("15");
await o.getByRole("button", { name: "Add service" }).click();
ok("service added", await seen(o.getByText("Service added.")));
await o.getByLabel("Counter name").fill("Counter 2");
await o.getByRole("button", { name: "Add counter" }).click();
ok("counter added", await seen(o.getByText("Counter added.")));
await o.getByRole("link", { name: "QR posters" }).click();
ok("QR poster generated for the new service", (await seen(o.getByRole("heading", { name: "Dental" }))) && (await seen(o.getByRole("img", { name: /QR code to join the Dental queue/ }))));
await c.goto("/search?q=Offa");
ok("new branch is discoverable", await seen(c.getByText("Offa Road")));
await c.getByRole("link", { name: /View queues/ }).first().click();
await c.getByRole("button", { name: "Join Dental queue" }).click();
await c.waitForURL(/\/ticket\//);
ok("customers can join the new service (D-001)", (await c.locator("#tk").innerText()) === "D-001");

// ── platform admin
const ad = await ctx();
await signIn(ad, CODES.admin, "/admin");
await ad.getByRole("heading", { name: "Platform admin" }).waitFor();
ok("admin sees the pending organisation", await seen(ad.getByRole("heading", { name: /Awaiting review \(1\)/ })));
await ad.getByRole("button", { name: "Approve Test Pharmacy" }).first().click();
ok("admin approves it", await seen(ad.getByRole("heading", { name: /Awaiting review \(0\)/ })));
ok("audit log records it", await seen(ad.getByText("Test Pharmacy marked approved")));
await c.goto("/search?q=Test Pharmacy");
ok("approved org now appears in the directory", await seen(c.getByText("Test Pharmacy")));
await o.goto("/admin");
ok("org role cannot open admin", o.url().includes("/signin"));

// ── queue limit (remote-joining rule)
{
  const ow = await ctx();
  await signIn(ow, CODES.org, "/org/branches/br-poly");
  const limits = ow.getByLabel("Stop remote joining at");
  await limits.first().waitFor();
  const n = await limits.count();
  for (let i = 0; i < n; i++) {
    await limits.nth(i).fill("1");
    await ow.getByRole("button", { name: /^Save limit/ }).nth(i).click();
    await ow.waitForTimeout(500);
  }
  // Fill the queue up to the limit first (the demo seed may already have people waiting), then check the next join is refused.
  const c1 = await ctx(); const c2 = await ctx();
  await c1.goto("/branch/br-poly");
  await c1.getByRole("button", { name: /^Join/ }).first().click();
  await c1.waitForTimeout(1200);
  await c2.goto("/branch/br-poly");
  await c2.getByRole("button", { name: /^Join/ }).first().click();
  ok("a full queue refuses remote joins", await seen(c2.getByRole("alert").filter({ hasText: /queue is full/i })));
  for (let i = 0; i < n; i++) {
    await limits.nth(i).fill("");
    await ow.getByRole("button", { name: /^Save limit/ }).nth(i).click();
    await ow.waitForTimeout(500);
  }
  await c2.getByRole("button", { name: /^Join/ }).first().click();
  await c2.waitForURL(/\/ticket\//, { timeout: 5000 }).catch(() => {});
  ok("clearing the limit lets customers join again", c2.url().includes("/ticket/"));
}

// ── priority lane
{
  const ow = await ctx();
  await signIn(ow, CODES.org, "/org/branches/br-poly");
  const toggle = ow.getByRole("button", { name: /^Priority line: off/ }).first();
  await toggle.waitFor();
  await toggle.click();
  ok("org can turn the priority line on", await seen(ow.getByRole("button", { name: /^Priority line: on/ })));
  const pos = async (pg) => Number(await pg.locator("dt:has-text('Position') + dd").first().innerText());
  const reg = await ctx(); const pri = await ctx(); const none = await ctx();
  await none.goto("/branch/br-poly");
  ok("priority choice is offered to customers", await seen(none.getByLabel(/Priority line/)));
  await reg.goto("/branch/br-poly");
  await reg.getByRole("button", { name: /^Join/ }).first().click();
  await reg.waitForURL(/\/ticket\//);
  const before = await pos(reg);
  await pri.goto("/branch/br-poly");
  await pri.getByLabel(/Priority line/).selectOption("elderly");
  await pri.getByRole("button", { name: /^Join/ }).first().click();
  await pri.waitForURL(/\/ticket\//);
  ok("priority ticket shows its badge", await seen(pri.getByText(/Priority · Elderly/)));
  await reg.reload();
  const after = await pos(reg);
  const priPos = await pos(pri);
  ok("a priority ticket goes ahead of the regular line", after === before + 1 && priPos <= before);
}

// ── help and support
{
  const h = await ctx();
  await h.goto("/help");
  await h.getByLabel("How can we help?").fill("short");
  await h.getByRole("button", { name: "Send message" }).click();
  ok("a too-short message is refused by the form", h.url().endsWith("/help") && !(await h.getByRole("status").filter({ hasText: /Thank you/ }).count()));
  await h.getByLabel("How can we help?").fill("My ticket A-014 vanished after I refreshed the page.");
  await h.getByLabel(/Phone or email/).fill("0800 000 0000");
  await h.getByRole("button", { name: "Send message" }).click();
  ok("help message is accepted", await seen(h.getByRole("status").filter({ hasText: /Thank you/ })));
  const adm = await ctx();
  await signIn(adm, CODES.admin, "/admin");
  ok("admin sees the help message", await seen(adm.getByText("My ticket A-014 vanished")));
  await adm.getByRole("button", { name: "Mark resolved" }).first().click();
  ok("admin can resolve it", await seen(adm.getByRole("heading", { name: /Help requests \(0 open\)/ })));
}

// ── responsive: no horizontal overflow, mobile menu, screenshots
const SHOTS = process.env.SHOTS ?? "/tmp";
for (const [w, h] of [[360, 740], [768, 1024], [1280, 800]]) {
  const p = await ctx({ viewport: { width: w, height: h } });
  await signIn(p, CODES.admin, "/signin");
  await p.waitForURL(/\/admin/);
  for (const path of ["/", "/search", "/business", "/signin", "/notifications", "/my-tickets", "/staff", "/org", "/admin"]) {
    await p.goto(path);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`no horizontal scroll ${w}px ${path}`, over <= 0, over > 0 ? `${over}px overflow` : "");
  }
  if (w === 360) {
    await p.goto("/");
    await p.getByRole("button", { name: "Menu" }).or(p.locator("summary[aria-label='Menu']")).click();
    ok("mobile menu opens with navigation", await seen(p.getByRole("link", { name: "Find a queue" }).last()));
  }
  for (const [name, path] of [["home", "/"], ["search", "/search"], ["org", "/org"], ["admin", "/admin"], ["staff", "/staff"]]) {
    await p.goto(path);
    await p.screenshot({ path: `${SHOTS}/${name}-${w}.png`, fullPage: true });
  }
}
await browser.close();
console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exit(failures ? 1 : 0);
