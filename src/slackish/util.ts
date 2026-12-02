import type { ChapterId } from "./types";

const DAY = 86400000;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function fmtTime(ts: number): string {
  return new Date(ts).toLocaleTimeString("en-NZ", { hour: "numeric", minute: "2-digit" });
}

export function fmtShortTime(ts: number): string {
  return new Date(ts).toLocaleTimeString("en-NZ", { hour: "numeric", minute: "2-digit" }).replace(/\s?(am|pm)/i, "");
}

export function dayLabel(ts: number): string {
  const diff = Math.round((startOfDay(Date.now()) - startOfDay(ts)) / DAY);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  const d = new Date(ts);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-NZ", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function fmtDate(ts: number): string {
  return new Date(ts).toLocaleDateString("en-NZ", { day: "numeric", month: "long", year: "numeric" });
}

export function fmtStamp(ts: number): string {
  const diff = Math.round((startOfDay(Date.now()) - startOfDay(ts)) / DAY);
  if (diff === 0) return fmtTime(ts);
  if (diff === 1) return `Yesterday at ${fmtTime(ts)}`;
  return `${new Date(ts).toLocaleDateString("en-NZ", { day: "numeric", month: "short" })} at ${fmtTime(ts)}`;
}

export function ago(ts: number): string {
  const s = Math.max(0, Date.now() - ts) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) {
    const h = Math.floor(s / 3600);
    return `${h} hour${h === 1 ? "" : "s"} ago`;
  }
  const d = Math.floor(s / 86400);
  if (d < 30) return `${d} day${d === 1 ? "" : "s"} ago`;
  return fmtDate(ts);
}

export function nzClock(tz = "Pacific/Auckland"): string {
  return new Date().toLocaleTimeString("en-NZ", { hour: "numeric", minute: "2-digit", timeZone: tz });
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function slug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const CHAPTERS: Record<ChapterId | "online", { en: string; short: string; channel: string; tz: string }> = {
  akl: { en: "Auckland", short: "AKL", channel: "akl", tz: "Pacific/Auckland" },
  wlg: { en: "Wellington", short: "WLG", channel: "wlg", tz: "Pacific/Auckland" },
  chc: { en: "Christchurch", short: "CHC", channel: "chc", tz: "Pacific/Auckland" },
  ham: { en: "Hamilton", short: "HAM", channel: "ham", tz: "Pacific/Auckland" },
  dud: { en: "Dunedin", short: "DUD", channel: "dud", tz: "Pacific/Auckland" },
  abroad: { en: "Kiwis abroad", short: "Abroad", channel: "abroad", tz: "Australia/Sydney" },
  online: { en: "Online", short: "Online", channel: "hui", tz: "Pacific/Auckland" },
};

const BUILT_IN_CHANNELS = new Map<string, readonly [string, string]>([
  ["panui", ["pānui", "announcements"]],
  ["korero", ["kōrero", "general-chat"]],
  ["kawhe", ["kawhe-roulette", "coffee-pairing"]],
  ["akl", ["akl-tāmaki-makaurau", "auckland"]],
  ["wlg", ["wlg-te-whanganui-a-tara", "wellington"]],
  ["chc", ["chc-ōtautahi", "christchurch"]],
  ["ham", ["ham-kirikiriroa", "hamilton"]],
  ["dud", ["dud-ōtepoti", "dunedin"]],
  ["jobs", ["mahi-jobs", "jobs"]],
  ["hui", ["hui-and-meetups", "events-and-meetups"]],
]);

export function channelDisplayName(c: { id: string; name: string }): string {
  const builtIn = BUILT_IN_CHANNELS.get(c.id);
  return builtIn && c.name === builtIn[0] ? builtIn[1] : c.name;
}

export function legacyChannelName(id: string): string | undefined {
  return BUILT_IN_CHANNELS.get(id)?.[0];
}

export const CRAFTS = [
  "Discovery",
  "Strategy",
  "AI product",
  "Metrics",
  "Growth",
  "Product ops",
  "Design",
  "Research",
  "Leadership",
  "B2B SaaS",
  "Fintech",
  "Health",
  "Climate and energy",
  "Public sector",
  "Marketplaces",
];

export function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function icsFor(ev: {
  title: string;
  start: number;
  durationMin: number;
  venue: string;
  blurb: string;
  id: string;
}): string {
  const f = (t: number) =>
    new Date(t)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const esc = (t: string) => t.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Slackish//Product New Zealand//EN",
    "BEGIN:VEVENT",
    `UID:${ev.id}@korero.local`,
    `DTSTAMP:${f(Date.now())}`,
    `DTSTART:${f(ev.start)}`,
    `DTEND:${f(ev.start + ev.durationMin * 60000)}`,
    `SUMMARY:${esc(ev.title)}`,
    `LOCATION:${esc(ev.venue)}`,
    `DESCRIPTION:${esc(ev.blurb)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export const FILE_LIMIT = 240 * 1024;
export const ATTACHMENT_LIMIT = 6;

export function humanSize(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 1024)} KB`;
}
