import fs from "node:fs";
import path from "node:path";
import webpush from "web-push";
import type { AlertItem, EventItem, NotificationSettings, OpeningItem } from "../lib/types.ts";
import { buildPendingNotifications } from "../lib/notifications.ts";

const STATE_DIR = path.resolve(process.cwd(), "data/state");
const SUBS_FILE = path.join(STATE_DIR, "push-subscriptions.json");
const SENT_FILE = path.join(STATE_DIR, "sent-notifications.json");

export interface StoredSubscription {
  endpoint: string;
  expirationTime?: number | null;
  keys: { p256dh: string; auth: string };
}

let vapidConfigured = false;

export function ensureVapidConfigured(): { publicKey: string; enabled: boolean } {
  const pub = process.env.VAPID_PUBLIC_KEY?.trim() || "";
  const priv = process.env.VAPID_PRIVATE_KEY?.trim() || "";
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:waga-niwa@localhost.invalid";
  if (pub && priv) {
    if (!vapidConfigured) {
      webpush.setVapidDetails(subject, pub, priv);
      vapidConfigured = true;
    }
    return { publicKey: pub, enabled: true };
  }
  return { publicKey: "", enabled: false };
}

function readJson<T>(file: string, fallback: T): T {
  if (!fs.existsSync(file)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: unknown): void {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n", "utf-8");
}

export function getSubscriptions(): StoredSubscription[] {
  return readJson<StoredSubscription[]>(SUBS_FILE, []);
}

export function saveSubscription(sub: StoredSubscription): void {
  const list = getSubscriptions().filter((s) => s.endpoint !== sub.endpoint);
  list.push(sub);
  writeJson(SUBS_FILE, list);
}

export function removeSubscription(endpoint: string): void {
  const list = getSubscriptions().filter((s) => s.endpoint !== endpoint);
  writeJson(SUBS_FILE, list);
}

export async function dispatchPendingPushNotifications(params: {
  alerts: AlertItem[];
  events: EventItem[];
  openings: OpeningItem[];
  settings: NotificationSettings;
  now?: Date;
}): Promise<{ sentCount: number; skippedQuietOrEmpty: boolean }> {
  const { enabled } = ensureVapidConfigured();
  const subs = getSubscriptions();
  const sentKeysArr = readJson<string[]>(SENT_FILE, []);
  const sentKeys = new Set(sentKeysArr);

  const pending = buildPendingNotifications({
    alerts: params.alerts,
    events: params.events,
    openings: params.openings,
    settings: params.settings,
    sentKeys,
    now: params.now
  });

  if (!enabled || subs.length === 0 || pending.length === 0) {
    return { sentCount: 0, skippedQuietOrEmpty: true };
  }

  let sentCount = 0;
  for (const notif of pending) {
    const payload = JSON.stringify({
      title: notif.title,
      body: notif.body,
      url: notif.url,
      badgeCount: notif.badgeCount ?? 0,
      tag: notif.dedupeKey
    });
    for (const sub of subs) {
      try {
        await webpush.sendNotification(sub, payload);
        sentCount++;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          removeSubscription(sub.endpoint);
        }
      }
    }
    sentKeys.add(notif.dedupeKey);
  }

  writeJson(SENT_FILE, Array.from(sentKeys).slice(-300));
  return { sentCount, skippedQuietOrEmpty: false };
}

export async function sendTestNotification(title: string, body: string, url: string): Promise<number> {
  const { enabled } = ensureVapidConfigured();
  if (!enabled) return 0;
  const subs = getSubscriptions();
  let sent = 0;
  const payload = JSON.stringify({ title, body, url, badgeCount: 1, tag: `test-${Date.now()}` });
  for (const sub of subs) {
    try {
      await webpush.sendNotification(sub, payload);
      sent++;
    } catch {
      // ignore failed test delivery
    }
  }
  return sent;
}
