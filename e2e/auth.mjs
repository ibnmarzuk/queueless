// Account / login end-to-end test. Needs a Postgres DATABASE_URL and SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD
// on the server, plus the same SUPER_ADMIN_* values in this process.
//   DATABASE_URL=postgres://... SUPER_ADMIN_EMAIL=boss@example.com SUPER_ADMIN_PASSWORD=Temp-pass-123 npx next start -p 3100
//   BASE=http://localhost:3100 SUPER_ADMIN_EMAIL=... SUPER_ADMIN_PASSWORD=... node e2e/auth.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
const SA = { email: process.env.SUPER_ADMIN_EMAIL, pw: process.env.SUPER_ADMIN_PASSWORD };
let failures = 0;
const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  → " + x : ""}`); if (!c) failures++; };
const seen = (l) => l.first().waitFor({ state: "visible", timeout: 6000 }).then(() => true, () => false);
const br = await chromium.launch();
const page = async () => (await br.newContext({ baseURL: BASE })).newPage();
const signIn = async (p, email, pw) => { await p.goto("/signin"); await p.getByLabel("Email").fill(email); await p.getByLabel("Password").fill(pw); await p.getByRole("button", { name: "Sign in" }).click(); };
const choose = async (p, cur, next) => { await p.getByLabel("Current (temporary) password").fill(cur); await p.getByLabel("New password (at least 10 characters)").fill(next); await p.getByLabel("Repeat new password").fill(next); await p.getByRole("button", { name: "Save and continue" }).click(); };
const seenPw = new Set();
const temp = async (p) => {
  for (let i = 0; i < 60; i++) {
    const t = await p.getByRole("status").filter({ hasText: /[Tt]emporary password/ }).first().innerText().catch(() => "");
    const m = t.match(/[Tt]emporary password: (\S+?)\. /);
    if (m && !seenPw.has(m[1])) { seenPw.add(m[1]); return m[1]; }
    await p.waitForTimeout(150);
  }
  throw new Error("no new temporary password shown");
};

// ── guests and wrong passwords
const g = await page();
for (const path of ["/admin", "/org", "/staff", "/team"]) { await g.goto(path); ok(`guest cannot open ${path}`, g.url().includes("/signin")); }
await signIn(g, SA.email, "definitely-wrong");
ok("wrong password rejected", await seen(g.getByRole("alert").getByText("not correct")));
await signIn(g, "nobody@example.com", "whatever12345");
ok("unknown email gets the same message", await seen(g.getByRole("alert").getByText("not correct")));

// ── super admin: forced password change
const sa = await page();
await signIn(sa, SA.email, SA.pw);
await sa.waitForURL(/account\/password/);
ok("first sign-in forces a new password", true);
await sa.goto("/admin");
ok("cannot skip the password change", sa.url().includes("/account/password"));
await choose(sa, SA.pw, "Brand-new-Pass-1");
await sa.waitForURL(/\/admin/);
ok("super admin reaches the console", await seen(sa.getByRole("heading", { name: "Platform admin" })));

// ── super admin creates an org admin and a staff member
await sa.goto("/team");
await sa.getByLabel("Full name").fill("Ngozi Org");
await sa.getByLabel("Email", { exact: true }).fill("ngozi@clinic.test");
await sa.getByLabel("Role", { exact: true }).selectOption("org");
await sa.getByLabel("Organisation", { exact: true }).selectOption({ label: "Adeyemi Family Clinic" });
await sa.getByRole("button", { name: "Create account" }).click();
const orgPw = await temp(sa);
ok("org admin account created with a one-time password", orgPw.length === 12);
await sa.getByLabel("Full name").fill("Tunde Staff");
await sa.getByLabel("Email", { exact: true }).fill("tunde@clinic.test");
await sa.getByLabel("Role", { exact: true }).selectOption("staff");
await sa.getByLabel("Organisation", { exact: true }).selectOption({ label: "Adeyemi Family Clinic" });
await sa.getByLabel("Branch", { exact: true }).selectOption({ index: 1 });
await sa.getByRole("button", { name: "Create account" }).click();
const staffPw = await temp(sa);
ok("staff account created", staffPw.length === 12);
await sa.getByLabel("Full name").fill("Dup");
await sa.getByLabel("Email", { exact: true }).fill("TUNDE@clinic.test");
await sa.getByLabel("Branch", { exact: true }).selectOption({ index: 1 });
await sa.getByRole("button", { name: "Create account" }).click();
ok("duplicate email refused (case-insensitive)", await seen(sa.getByRole("alert").getByText("already exists")));

// ── staff: own branch only
const st = await page();
await signIn(st, "tunde@clinic.test", staffPw);
await st.waitForURL(/account\/password/);
await choose(st, staffPw, "Tunde-secret-99");
await st.waitForURL(/\/staff/);
ok("staff lands on the staff console", await seen(st.getByRole("heading", { name: "Counters" })));
const opts = await st.locator("#branch option").allInnerTexts();
ok("staff sees only their own branch", opts.length === 1, opts.join(" | "));
for (const path of ["/org", "/admin", "/team"]) { await st.goto(path); ok(`staff cannot open ${path}`, st.url().includes("/signin")); }

// ── org admin: own organisation only
const oa = await page();
await signIn(oa, "ngozi@clinic.test", orgPw);
await choose(oa, orgPw, "Ngozi-secret-99");
await oa.waitForURL(/\/org/);
ok("org admin sees their own organisation", await seen(oa.getByRole("heading", { name: "Adeyemi Family Clinic" })));
await oa.goto("/org?org=org-other-bank");
ok("org switcher cannot show another organisation", await seen(oa.getByRole("heading", { name: "Adeyemi Family Clinic" })));
await oa.goto("/admin");
ok("org admin cannot open the platform admin", oa.url().includes("/signin"));
await oa.goto("/team");
const orgOpts = await oa.locator("#u-role option").allInnerTexts();
ok("org admin can only create staff", orgOpts.length === 1 && /staff/i.test(orgOpts[0]), orgOpts.join(" | "));

// ── disabling an account ends its session at once
await sa.goto("/team");
await sa.getByRole("listitem").filter({ hasText: "tunde@clinic.test" }).getByRole("button", { name: "Disable" }).click();
await sa.getByRole("listitem").filter({ hasText: "tunde@clinic.test" }).getByText("Disabled").waitFor();
await st.goto("/staff");
ok("disabled staff are signed out immediately", st.url().includes("/signin"));
await signIn(st, "tunde@clinic.test", "Tunde-secret-99");
ok("disabled staff cannot sign back in", await seen(st.getByRole("alert").getByText("not correct")));

// ── password reset by org admin, lockout
await oa.goto("/team");
await sa.getByRole("listitem").filter({ hasText: "tunde@clinic.test" }).getByRole("button", { name: "Re-enable" }).click();
await oa.goto("/team");
await oa.getByRole("listitem").filter({ hasText: "tunde@clinic.test" }).getByRole("button", { name: "Reset password" }).click();
const newTemp = await temp(oa);
await signIn(st, "tunde@clinic.test", newTemp);
await st.waitForURL(/account\/password/);
ok("reset password works and forces a change again", true);
const lk = await page();
for (let i = 0; i < 6; i++) await signIn(lk, "ngozi@clinic.test", "wrong-wrong-" + i);
ok("account locks after repeated wrong passwords", await seen(lk.getByRole("alert").getByText(/Too many wrong attempts/)));

await br.close();
console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exit(failures ? 1 : 0);
