"use client";
import { useEffect, useState } from "react";
import { btnGhost, btnPrimary } from "./ui";

type State = "checking" | "hidden" | "ios-install" | "off" | "on" | "denied" | "error";

const toKey = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export function AlertsToggle() {
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported) {
        // iPhones only allow web alerts for an app added to the Home Screen.
        const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
        const standalone = (navigator as unknown as { standalone?: boolean }).standalone;
        return setState(ios && !standalone ? "ios-install" : "hidden");
      }
      const k = await fetch("/api/push/key").catch(() => null);
      if (!k?.ok) return setState("hidden"); // alerts are not switched on for this site
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      setState(sub && Notification.permission === "granted" ? "on" : "off");
    })().catch(() => setState("hidden"));
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState(perm === "denied" ? "denied" : "off");
      const { key } = await (await fetch("/api/push/key")).json();
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) }));
      const r = await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!r.ok) throw new Error();
      setState("on");
    } catch {
      setState("error");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  if (state === "checking" || state === "hidden") return null;
  return (
    <div className="rounded-3xl bg-paper p-4 text-left" data-testid="alerts">
      {state === "on" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink"><span aria-hidden="true">🔔 </span>Alerts are on. We will notify you, even if this page is closed.</p>
          <button className={btnGhost} onClick={disable} disabled={busy}>Turn off</button>
        </div>
      ) : state === "ios-install" ? (
        <p className="text-sm text-ink"><strong>Get alerts on iPhone:</strong> tap Share, then <strong>Add to Home Screen</strong>, open QueueLess from your Home Screen, and turn alerts on from your ticket.</p>
      ) : state === "denied" ? (
        <p className="text-sm text-ink">Alerts are blocked in your browser. Allow notifications for this site in your browser settings, then reload.</p>
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink">Get an alert when you are next and when it is your turn. Works even if you close this page.</p>
          <button className={btnPrimary} onClick={enable} disabled={busy}>{busy ? "Turning on…" : "Turn on alerts"}</button>
          {state === "error" && <p role="alert" className="text-sm font-medium text-red-700">Could not turn on alerts on this device. Keep this page open instead, we will still update it live.</p>}
        </div>
      )}
    </div>
  );
}
