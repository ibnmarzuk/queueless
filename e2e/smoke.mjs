// End-to-end smoke test. Run against a running server:  BASE=http://localhost:3100 node e2e/smoke.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE ?? "http://localhost:3100";
const CODE = process.env.STAFF_DEMO_CODE ?? "queueless-demo";
let failures = 0;
const ok = (name, cond, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  → " + extra : ""}`);
  if (!cond) failures++;
};

// waits (up to 5 s) for an element instead of checking once
const seen = (loc) => loc.first().waitFor({ state: "visible", timeout: 5000 }).then(() => true, () => false);

const browser = await chromium.launch();
const ctx = async (opts = {}) => (await browser.newContext({ baseURL: BASE, ...opts })).newPage();

// ── customer A joins
const a = await ctx();
await a.goto("/");
ok("home has headline", (await a.locator("h1").innerText()).includes("Less waiting"));
await a.goto("/search?industry=healthcare");
ok("search finds Adeyemi Family Clinic", await seen(a.getByText("Adeyemi Family Clinic").first()));
await a.goto("/search?q=zzzz-nothing");
ok("empty search shows helpful message", await seen(a.getByText("Nothing matches yet")));
await a.goto("/search?lat=8.48&lng=4.62&industry=healthcare");
ok("GPS search shows distance", await seen(a.getByText(/km away/).first()));
await a.goto("/search?q=Tanke");
await a.getByRole("link", { name: /View queues/ }).first().click();
await a.getByRole("button", { name: "Join General consultation queue" }).click();
await a.waitForURL(/\/ticket\//);
const ticketUrl = a.url();
ok("A gets ticket A-001 at position 1", (await a.locator("#tk").innerText()) === "A-001" && (await a.getByText("Position").locator("..").innerText()).includes("1"));

// duplicate join
await a.goBack(); await a.goBack().catch(() => {});
await a.goto("/search?q=Tanke");
await a.getByRole("link", { name: /View queues/ }).first().click();
await a.getByRole("button", { name: "Join General consultation queue" }).click();
ok("duplicate join is refused", await seen(a.getByRole("alert").getByText(/already have an active ticket/)));

// ── customer B joins; privacy
const b = await ctx();
await b.goto("/search?q=Tanke");
await b.getByRole("link", { name: /View queues/ }).first().click();
await b.getByRole("button", { name: "Join General consultation queue" }).click();
await b.waitForURL(/\/ticket\//);
ok("B gets A-002 with 1 ahead", (await b.locator("#tk").innerText()) === "A-002" && (await b.getByText("Ahead").locator("..").innerText()).includes("1"));
const spy = await ctx();
const r = await spy.request.get(ticketUrl.replace(/\/ticket\/(.*)/, "/api/ticket/$1"));
ok("another device cannot read A's ticket (404)", r.status() === 404);
await spy.goto(ticketUrl);
ok("ticket page for another device says not found", await seen(spy.getByText("Ticket not found")));

// ── staff
const s = await ctx();
await s.goto("/staff");
await s.getByLabel("Staff access code").fill("wrong");
await s.getByRole("button", { name: "Open staff console" }).click();
ok("wrong staff code rejected", await seen(s.getByRole("alert").getByText("not correct")));
await s.getByLabel("Staff access code").fill(CODE);
await s.getByRole("button", { name: "Open staff console" }).click();
await s.getByRole("heading", { name: /Counters/ }).waitFor();
await s.getByLabel("Branch").selectOption({ label: "Adeyemi Family Clinic — Tanke Branch" });
await s.getByRole("button", { name: "Switch" }).click();
await s.getByRole("heading", { name: "Tanke Branch" }).waitFor();
ok("staff sees 2 waiting", (await s.getByText("Waiting").first().locator("..").innerText()).includes("2"));
await s.getByLabel("Customer name").fill("Mama Tunde");
await s.getByRole("button", { name: "Add to queue" }).click();
ok("walk-in registered as A-003", await seen(s.getByText("Registered Mama Tunde as A-003")));
await s.getByRole("button", { name: "Call next" }).first().click();
ok("staff called A-001", await seen(s.getByText("Called A-001")));

// customer A sees the call live (polls every 4 s)
await a.goto(ticketUrl);
await a.getByText("It is your turn").first().waitFor({ timeout: 10000 }).catch(() => {});
ok("A sees 'It is your turn' + counter", await seen(a.getByText("It is your turn").first()) && await seen(a.getByText(/Counter 1/).first()));

await s.getByRole("button", { name: "Start serving" }).click();
await s.getByRole("button", { name: "Complete" }).click();
await s.getByRole("button", { name: "Call next" }).first().click();
ok("next call is A-002 (order preserved)", await seen(s.getByText("Called A-002")));
await a.reload();
ok("A's ticket shows served", await seen(a.getByText("All done. Thank you!")));

// customer cancel
const c = await ctx();
await c.goto("/search?q=Tanke");
await c.getByRole("link", { name: /View queues/ }).first().click();
await c.getByRole("button", { name: "Join Laboratory queue" }).click();
await c.waitForURL(/\/ticket\//);
c.on("dialog", (d) => d.accept());
await c.getByRole("button", { name: "Cancel ticket" }).click();
await c.getByText("Ticket cancelled").waitFor({ timeout: 5000 }).catch(() => {});
ok("customer can cancel own ticket", await seen(c.getByText("Ticket cancelled").first()));

// QR join + business register
await c.goto("/join/sv-clear");
await c.getByRole("button", { name: "Get my ticket" }).click();
await c.waitForURL(/\/ticket\//);
ok("QR join issues ticket B-001", (await c.locator("#tk").innerText()) === "B-001");
await c.goto("/business");
await c.getByLabel("Organisation name").fill("Test Pharmacy");
await c.getByLabel("Industry").selectOption("healthcare");
await c.getByLabel("Street address").fill("1 Test Street");
await c.getByLabel("City").fill("Ilorin");
await c.getByLabel("State").fill("Kwara");
await c.getByRole("button", { name: "Submit for review" }).click();
ok("business registration goes to review", await seen(c.getByText(/pending review/)));
await c.goto("/search?q=Test Pharmacy");
ok("pending org is hidden from directory", await seen(c.getByText("Nothing matches yet")));

// ── responsive: no horizontal overflow, screenshots
for (const [w, h] of [[360, 740], [768, 1024], [1280, 800]]) {
  const p = await ctx({ viewport: { width: w, height: h } });
  for (const path of ["/", "/search", "/business", "/staff"]) {
    await p.goto(path);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`no horizontal scroll ${w}px ${path}`, over <= 0, over > 0 ? `${over}px overflow` : "");
  }
  await p.goto("/");
  await p.screenshot({ path: `${process.env.SHOTS ?? "/tmp"}/home-${w}.png`, fullPage: true });
}
await browser.close();
console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exit(failures ? 1 : 0);
