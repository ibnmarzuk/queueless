// Priority-line cap (demo mode). Run against a FRESH server, because joins are rate limited per server:
//   npx next start -p 3100 &   BASE=http://localhost:3100 node e2e/priority-cap.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
let failures = 0;
const ok = (name, cond) => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}`); if (!cond) failures++; };
const b = await chromium.launch();
const page = async () => (await b.newContext({ baseURL: BASE })).newPage();
const o = await page();
await o.goto("/org/branches/br-poly");
await o.getByLabel("Access code").fill("queueless-org");
await o.getByRole("button", { name: "Sign in" }).click();
const toggle = o.getByRole("button", { name: /^Priority line: off/ }).first();
await toggle.waitFor();
await toggle.click();
await o.getByRole("button", { name: /^Priority line: on/ }).waitFor();
let joined = 0, refused = 0, refusedText = "";
for (let i = 0; i < 7; i++) {
  const p = await page();
  await p.goto("/branch/br-poly");
  await p.getByLabel(/Priority line/).selectOption("pregnant");
  await p.getByRole("button", { name: /^Join/ }).first().click();
  await Promise.race([p.waitForURL(/\/ticket\//).catch(() => {}), p.getByText(/priority line is full/i).waitFor().catch(() => {})]);
  if (p.url().includes("/ticket/")) joined++;
  else { refused++; refusedText = await p.getByText(/priority line is full/i).first().innerText().catch(() => ""); }
}
ok("exactly 5 priority tickets are accepted", joined === 5);
ok("the rest are refused", refused === 2);
ok("refusal tells the customer to use the regular line", /priority line is full/i.test(refusedText) && /regular line/i.test(refusedText));
await b.close();
console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exit(failures ? 1 : 0);
