import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { labelForPath } from "@/lib/analytics/labels";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/admin";

const FILE = path.join(process.cwd(), "data", "analytics.json");

export type AnalyticsEvent = {
  at: string;
  type: "view" | "click" | "book";
  path: string;
  label?: string;
  visitor?: string;
};

function readLocal(): AnalyticsEvent[] {
  if (!existsSync(FILE)) return [];
  try {
    const parsed: unknown = JSON.parse(readFileSync(FILE, "utf8"));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is AnalyticsEvent => Boolean(item && typeof item.at === "string" && typeof item.path === "string"));
  } catch {
    return [];
  }
}

function writeLocal(events: AnalyticsEvent[]) {
  mkdirSync(path.dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(events.slice(-5000)));
}

export async function recordEvent(event: Omit<AnalyticsEvent, "at">) {
  const row = { ...event, at: new Date().toISOString() };
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminClient();
    const { error } = await admin.from("analytics_events").insert({
      at: row.at,
      type: row.type,
      path: row.path,
      label: row.label ?? null,
      visitor: row.visitor ?? null,
    });
    if (error) return;
    if (Math.random() < 0.02) {
      const cutoff = new Date(Date.now() - 90 * 86_400_000).toISOString();
      await admin.from("analytics_events").delete().lt("at", cutoff);
    }
    return;
  }
  if (process.env.NODE_ENV === "production") return;
  try {
    const events = readLocal();
    events.push(row);
    writeLocal(events);
  } catch {
    // Lokalny plik jest tylko zapasem na komputerze dewelopera.
  }
}

async function loadEvents(): Promise<AnalyticsEvent[]> {
  if (!isSupabaseAdminConfigured()) return readLocal();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("analytics_events")
    .select("at, type, path, label, visitor")
    .gte("at", since)
    .order("at", { ascending: false })
    .limit(5000);
  if (error || !data) return [];
  return data.map((row) => ({
    at: row.at as string,
    type: row.type as AnalyticsEvent["type"],
    path: row.path as string,
    label: (row.label as string | null) ?? undefined,
    visitor: (row.visitor as string | null) ?? undefined,
  }));
}

function people(events: AnalyticsEvent[]) {
  const ids = new Set(events.map((event) => event.visitor).filter((id): id is string => Boolean(id)));
  return ids.size;
}

function rank(map: Map<string, number>, limit = 6) {
  return [...map.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([label, count]) => ({ label, count }));
}

export async function summarizeAnalytics() {
  const events = await loadEvents();
  const now = Date.now();
  const within = (days: number) => events.filter((event) => now - new Date(event.at).getTime() < days * 86_400_000);
  const recent = within(30);
  const views30 = recent.filter((event) => event.type === "view");
  const clicks30 = recent.filter((event) => event.type === "click");
  const books30 = recent.filter((event) => event.type === "book");
  const pages = new Map<string, number>();
  const topics = new Map<string, number>();
  for (const event of views30) {
    const label = labelForPath(event.path);
    if (!label) continue;
    pages.set(label, (pages.get(label) ?? 0) + 1);
    if (label !== "Strona główna") topics.set(label, (topics.get(label) ?? 0) + 1);
  }
  const clicks = new Map<string, number>();
  for (const event of clicks30) {
    const label = event.label?.trim();
    if (!label) continue;
    clicks.set(label, (clicks.get(label) ?? 0) + 1);
  }
  const interest = new Map<string, number>();
  const add = (label: string, weight: number) => interest.set(label, (interest.get(label) ?? 0) + weight);
  for (const [label, count] of topics) add(label, count);
  for (const event of clicks30) {
    const label = event.label?.trim();
    if (!label) continue;
    const service = label.startsWith("Usługa · ") ? label.slice("Usługa · ".length) : "";
    add(service || label, 2);
  }
  for (const event of books30) add(event.label?.trim() || "Rezerwacja", 3);
  return {
    people30: people(views30),
    views7: within(7).filter((event) => event.type === "view").length,
    views30: views30.length,
    clicks30: clicks30.length,
    books30: books30.length,
    pages: rank(pages),
    clicks: rank(clicks),
    interest: rank(interest),
  };
}
