// web-push 4 ships no type declarations; this covers the two calls we use.
declare module "web-push" {
  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  export function sendNotification(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload?: string,
    options?: { TTL?: number; urgency?: "very-low" | "low" | "normal" | "high"; timeout?: number },
  ): Promise<unknown>;
}
