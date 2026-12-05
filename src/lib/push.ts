// Web Push (VAPID). No third-party account is needed: the browser vendor's push service delivers the message.
// Turned on by three environment variables; without them every function here quietly does nothing.
import { sendNotification, setVapidDetails } from "web-push";

let ready: boolean | undefined;
function configure(): boolean {
  if (ready !== undefined) return ready;
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (ready = false);
  setVapidDetails(process.env.VAPID_SUBJECT ?? "https://queueless.app", pub, priv);
  return (ready = true);
}
export const pushPublicKey = () => (configure() ? process.env.VAPID_PUBLIC_KEY! : null);

export interface PushMessage { title: string; body: string; url: string; tag: string }
export interface Sub { endpoint: string; p256dh: string; auth: string }

/** Sends to every subscription; returns the endpoints the push service says are gone (to delete). */
export async function deliver(subs: Sub[], msg: PushMessage): Promise<string[]> {
  if (process.env.QL_PUSH_DRY_RUN) { console.log("PUSH_DRY_RUN", JSON.stringify({ to: subs.length, ...msg })); return []; }
  if (!configure() || !subs.length) return [];
  const gone: string[] = [];
  await Promise.allSettled(subs.map(async (s) => {
    try {
      await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 600, urgency: "high", timeout: 8000 });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(s.endpoint);
    }
  }));
  return gone;
}
