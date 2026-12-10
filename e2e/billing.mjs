// Billing end-to-end (simulated Stripe). Start the server with:
//   BILLING_SIMULATE=1 STRIPE_WEBHOOK_SECRET=whsec_test npx next start -p 3100
//   BASE=http://localhost:3100 STRIPE_WEBHOOK_SECRET=whsec_test node e2e/billing.mjs
import { createRequire } from "node:module";
import { createHmac } from "node:crypto";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
const SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "whsec_test";
let failures = 0;
const ok = (name, cond) => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}`); if (!cond) failures++; };

const sign = (payload, t = Math.floor(Date.now() / 1000), secret = SECRET) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}`;
const send = (event, sig) => {
  const payload = JSON.stringify(event);
  return fetch(`${BASE}/api/stripe/webhook`, { method: "POST", body: payload, headers: { "stripe-signature": sig ?? sign(payload) } });
};

// ── webhook security
const probe = { id: "evt_probe", type: "ping", data: { object: {} } };
ok("unsigned webhook is rejected", (await send(probe, "")).status === 400);
ok("wrong-secret webhook is rejected", (await send(probe, sign(JSON.stringify(probe), undefined, "whsec_wrong"))).status === 400);
ok("stale webhook is rejected", (await send(probe, sign(JSON.stringify(probe), Math.floor(Date.now() / 1000) - 3600))).status === 400);
ok("correctly signed webhook is accepted", (await send(probe)).status === 200);

// ── simulated checkout through the UI
const browser = await chromium.launch();
const p = await (await browser.newContext({ baseURL: BASE })).newPage();
await p.goto("/org/billing?org=org-adeyemi");
await p.getByLabel("Access code").fill("queueless-org");
await p.getByRole("button", { name: "Sign in" }).click();
await p.getByRole("heading", { name: "Plan and billing" }).waitFor();
ok("billing page shows the test-mode banner", await p.getByText(/payments here are simulated/i).count() > 0);
ok("starts on the free pilot plan", await p.getByText("Free pilot").count() > 0);
await p.getByRole("button", { name: "Choose Starter" }).click();
await p.getByText("SIMULATED CHECKOUT").waitFor();
ok("simulated checkout is clearly labelled", true);
await p.getByRole("button", { name: "Simulate successful payment" }).click();
await p.getByText(/Thank you. Your payment is being confirmed/).waitFor();
ok("plan becomes Starter and active after payment", await p.getByText("Your current plan").count() === 1 && await p.getByText("Active", { exact: true }).count() === 1);
ok("renewal date is shown", await p.getByText(/Renews on/).count() === 1);

// ── webhook events drive status
const evt = (id, type, object) => ({ id, type, data: { object } });
let r = await send(evt("evt_fail_1", "invoice.payment_failed", { customer: "cus_sim_org-adeyemi", subscription: "sub_sim_org-adeyemi" }));
ok("payment_failed webhook accepted", r.status === 200 && (await r.json()).result === "past_due");
await p.reload();
ok("page shows the failed payment", await p.getByText("Payment failed", { exact: true }).count() === 1);
r = await send(evt("evt_fail_1", "invoice.payment_failed", { customer: "cus_sim_org-adeyemi", subscription: "sub_sim_org-adeyemi" }));
ok("a re-delivered event is applied once", (await r.json()).result === "duplicate");
r = await send(evt("evt_del_1", "customer.subscription.deleted", { customer: "cus_sim_org-adeyemi", id: "sub_sim_org-adeyemi" }));
ok("subscription deleted webhook accepted", (await r.json()).result === "cancelled");
await p.reload();
ok("cancelled subscription returns the org to the pilot plan", await p.getByText("Cancelled", { exact: true }).count() === 1 && await p.getByText("Your current plan").count() === 0);
r = await send(evt("evt_other", "customer.created", {}));
ok("unknown event types are acknowledged and ignored", (await r.json()).result === "ignored");

// ── access control
const anon = await (await browser.newContext({ baseURL: BASE })).newPage();
await anon.goto("/org/billing");
ok("billing page requires sign-in", anon.url().includes("/signin"));
await browser.close();
console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exit(failures ? 1 : 0);
