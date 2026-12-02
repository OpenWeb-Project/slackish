import { useSyncExternalStore } from "react";
import { shortcodeToEmoji } from "./emoji";
import type {
  Attachment,
  Channel,
  Conn,
  HuiEvent,
  ID,
  Message,
  Modal,
  Panel,
  Prefs,
  Saved,
  State,
  Toast,
  User,
  View,
} from "./types";
import { CHAPTERS, channelDisplayName, legacyChannelName, slug, uid } from "./util";
import { LEGACY_WORKSPACE } from "./workspace-scope";

const TOKEN_KEY = "korero-token";
let localKey = "korero-local-signed-out";

// ---------- transport (bound by net.ts) ----------

export type Op = { op: string } & Record<string, unknown>;
let transport: (op: Op) => void = () => undefined;
export function bindTransport(fn: (op: Op) => void) {
  transport = fn;
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable: the session lasts until the tab closes */
  }
}

// ---------- state ----------

const DEFAULT_PREFS: Prefs = { theme: "pounamu", mode: "light", density: "cosy", paused: false };
const HOME: View = { type: "channel", id: "panui" };

function readLocal(): { drafts?: Record<string, string>; view?: View; prefs?: Partial<Prefs> } {
  try {
    return JSON.parse(localStorage.getItem(localKey) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function blank(): State {
  const local = readLocal();
  const view = local.view ?? HOME;
  return {
    me: "",
    workspace: null,
    workspaces: [],
    conn: getToken() ? "connecting" : "signedOut",
    users: {},
    channels: [],
    messages: [],
    events: [],
    lastRead: {},
    threadRead: {},
    saved: [],
    drafts: local.drafts ?? {},
    collapsed: {},
    recentEmoji: ["🤙", "🙌", "🥝", "👍", "❤️", "😂", "🎉", "👀"],
    prefs: { ...DEFAULT_PREFS, ...local.prefs },
    view,
    hist: [view],
    histIdx: 0,
    panel: null,
    modal: null,
    marker: null,
    focusMsg: null,
    editing: null,
    typing: {},
    toasts: [],
    huddle: null,
    huddles: {},
  };
}

let state: State = blank();
const subs = new Set<() => void>();
let saveTimer: number | undefined;
let hydrated = false;
let lastSent = "";

function userBlob(s: State) {
  return {
    lastRead: s.lastRead,
    threadRead: s.threadRead,
    saved: s.saved,
    starred: s.channels.filter((c) => c.starred).map((c) => c.id),
    muted: s.channels.filter((c) => c.muted).map((c) => c.id),
    recentEmoji: s.recentEmoji,
    prefs: s.prefs,
    collapsed: s.collapsed,
    drafts: s.drafts,
  };
}

function saveLocal() {
  if (!state.me) return;
  try {
    localStorage.setItem(localKey, JSON.stringify({ drafts: state.drafts, view: state.view, prefs: state.prefs }));
  } catch {
    /* storage full or unavailable */
  }
}

export function flushWorkspaceState() {
  window.clearTimeout(saveTimer);
  saveLocal();
  if (!hydrated || state.conn !== "online") return;
  const blob = userBlob(state);
  const raw = JSON.stringify(blob);
  if (raw !== lastSent) {
    lastSent = raw;
    transport({ op: "state", state: blob });
  }
}

function persist() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushWorkspaceState, 400);
}

export const get = () => state;

export function scopeStore(workspaceId: string, authId: string) {
  const nextKey = `korero-local:${authId}:${workspaceId}`;
  if (localKey === nextKey) return;
  window.clearTimeout(saveTimer);
  hydrated = false;
  lastSent = "";
  localKey = nextKey;
  state = { ...blank(), conn: "connecting" };
  subs.forEach((f) => f());
}

export function set(fn: (s: State) => Partial<State>) {
  state = { ...state, ...fn(state) };
  persist();
  subs.forEach((f) => f());
}

export function useS(): State {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    () => state,
  );
}

// ---------- selectors ----------

export const chanOf = (s: State, id: ID) => s.channels.find((c) => c.id === id);
export const msgOf = (s: State, id: ID) => s.messages.find((m) => m.id === id);
export const isDm = (c: Channel) => c.kind === "dm";
export const dmOthers = (s: State, c: Channel) => c.members.filter((u) => u !== s.me);
const readSince = (s: State, key: ID) => s.lastRead[key] ?? s.lastRead.__base ?? 0;

export function chanLabel(s: State, c: Channel): string {
  if (c.kind === "channel") return c.name;
  const others = dmOthers(s, c);
  if (others.length === 1) return s.users[others[0]]?.name ?? "Unknown";
  return others.map((u) => s.users[u]?.name.split(" ")[0]).join(", ");
}

export const topLevel = (s: State, channelId: ID) =>
  s.messages.filter((m) => m.channelId === channelId && (!m.threadId || m.alsoChannel));

export const repliesOf = (s: State, id: ID) => s.messages.filter((m) => m.threadId === id);

export const mentionsMe = (s: State, m: Message) => m.text.includes(`<@${s.me}>`);

export function unreadOf(s: State, c: Channel): { count: number; mentions: number } {
  const since = readSince(s, c.id);
  let count = 0;
  let mentions = 0;
  for (const m of s.messages) {
    if (m.channelId !== c.id || m.ts <= since || m.userId === s.me || m.kind) continue;
    if (m.threadId && !m.alsoChannel) continue;
    count++;
    if (c.kind === "dm" || mentionsMe(s, m)) mentions++;
  }
  return { count, mentions };
}

export interface ThreadInfo {
  parent: Message;
  replies: Message[];
  unread: number;
  last: number;
}

export function myThreads(s: State): ThreadInfo[] {
  const byParent = new Map<ID, Message[]>();
  for (const m of s.messages) {
    if (!m.threadId) continue;
    const list = byParent.get(m.threadId);
    if (list) list.push(m);
    else byParent.set(m.threadId, [m]);
  }
  const out: ThreadInfo[] = [];
  for (const [pid, replies] of byParent) {
    const parent = msgOf(s, pid);
    if (!parent) continue;
    const c = chanOf(s, parent.channelId);
    if (!c || !c.joined) continue;
    const involved =
      parent.userId === s.me || mentionsMe(s, parent) || replies.some((r) => r.userId === s.me || mentionsMe(s, r));
    if (!involved) continue;
    const since = s.threadRead[pid] ?? readSince(s, "__threads");
    out.push({
      parent,
      replies,
      unread: replies.filter((r) => r.ts > since && r.userId !== s.me).length,
      last: replies[replies.length - 1].ts,
    });
  }
  return out.sort((a, b) => b.last - a.last);
}

export function canPost(s: State, c: Channel): boolean {
  if (!c.announce) return true;
  return s.users[s.me]?.role === "organiser";
}

// ---------- mention encoding ----------

export function encodeText(s: State, text: string): string {
  let out = text.replace(/(^|[\s(])@([\p{L}\p{N}._-]+)/gu, (all, pre: string, handle: string) => {
    const h = handle.toLowerCase().replace(/[.,!?]+$/, "");
    const tail = handle.slice(h.length);
    if (h === "here" || h === "channel" || h === "everyone") return `${pre}<!${h}>${tail}`;
    const u = Object.values(s.users).find((x) => x.handle === h);
    return u ? `${pre}<@${u.id}>${tail}` : all;
  });
  out = out.replace(/(^|[\s(])#([\p{L}\p{N}_-]+)/gu, (all, pre: string, name: string) => {
    const c = s.channels.find(
      (x) =>
        x.kind === "channel" &&
        (x.name === name.toLowerCase() ||
          (s.workspace?.id === LEGACY_WORKSPACE && legacyChannelName(x.id) === name.toLowerCase())),
    );
    return c ? `${pre}<#${c.id}>` : all;
  });
  return out;
}

export function decodeText(s: State, text: string): string {
  return text
    .replace(/<@([^>]+)>/g, (_, id: string) => "@" + (s.users[id]?.handle ?? id))
    .replace(/<#([^>]+)>/g, (_, id: string) => "#" + (chanOf(s, id)?.name ?? id))
    .replace(/<!([^>]+)>/g, (_, w: string) => "@" + w);
}

export function plainText(s: State, text: string): string {
  return text
    .replace(/<@([^>]+)>/g, (_, id: string) => "@" + (s.users[id]?.name ?? id))
    .replace(/<#([^>]+)>/g, (_, id: string) => "#" + (chanOf(s, id)?.name ?? id))
    .replace(/<!([^>]+)>/g, (_, w: string) => "@" + w)
    .replace(/:([a-z0-9_+-]+):/gi, (all, code: string) => shortcodeToEmoji(code) ?? all)
    .replace(/```/g, "")
    .replace(/[*_~`]/g, "");
}

// ---------- navigation helpers ----------

function enter(s: State, view: View): Partial<State> {
  const out: Partial<State> = { view, focusMsg: null, marker: null };
  const panel = s.panel;
  if (view.type === "channel") {
    const prev = readSince(s, view.id);
    const hasUnread = s.messages.some(
      (m) => m.channelId === view.id && (!m.threadId || m.alsoChannel) && m.ts > prev && m.userId !== s.me && !m.kind,
    );
    if (hasUnread) out.marker = { channelId: view.id, ts: prev };
    out.lastRead = { ...s.lastRead, [view.id]: Date.now() };
    if (panel?.type === "thread") {
      if (msgOf(s, panel.id)?.channelId !== view.id) out.panel = null;
    } else if (panel?.type === "details") {
      out.panel = null;
    }
  } else if (panel?.type === "details") {
    out.panel = null;
  }
  return out;
}

const sameView = (a: View, b: View) => JSON.stringify(a) === JSON.stringify(b);

export function fallbackView(s: State): View {
  const home =
    s.channels.find((c) => c.id === "panui") ??
    s.channels.find((c) => c.kind === "channel" && !c.isPrivate && c.name === "general") ??
    s.channels.find((c) => c.kind === "channel" && c.joined);
  return home ? { type: "channel", id: home.id } : { type: "browse" };
}

// ---------- server events ----------

const BUILT_IN_CHANNEL_COPY = [
  [
    "Pānui means notice. This is where organisers share news about hui, the conference and the community.",
    "Organisers share news about events, the conference and the community here.",
  ],
  ["Kawa: how we look after each other", "Community guidelines"],
  ["Hui calendar", "Events calendar"],
  [
    "Kawa is the way things are done in a place. This is ours. It is short on purpose.",
    "These are the guidelines for taking part in the community.",
  ],
  ["No selling in the kōrero", "No selling in the channels"],
  ["#mahi-jobs", "#jobs"],
  [
    "Look after te reo Māori\nUse it, learn it, and spell it with macrons. If you're unsure, ask. Nobody here will mind.",
    "Respect people’s languages\nTake care when spelling names and unfamiliar words. If you’re unsure, ask.",
  ],
  ["Say kia ora. Template in the canvas.", "Say hello. There’s a template in the canvas."],
  ["outside mahi", "outside work"],
  ["Outside mahi", "Outside work"],
  ["Whānau directory", "People directory"],
  ["Kia ora! I'm *[name]*", "Hello! I'm *[name]*"],
  ["local hui", "local events"],
  [
    "General chat, kupu o te rā, and Wellington weather reports",
    "General chat, Word of the Day, and Wellington weather reports",
  ],
  ["Kōrero means conversation. The community living room.", "General conversation for the community."],
  ["Next hui is Wednesday.", "The next event is on Wednesday."],
  ["Breakfast hui monthly.", "Monthly breakfast meetup."],
  ["Local kōrero and hui for Tāmaki Makaurau Auckland.", "Local conversations and events for Auckland."],
  ["Local kōrero and hui for Te Whanganui-a-Tara Wellington.", "Local conversations and events for Wellington."],
  ["Local kōrero and hui for Ōtautahi Christchurch.", "Local conversations and events for Christchurch."],
  ["Local kōrero and hui for Kirikiriroa Hamilton.", "Local conversations and events for Hamilton."],
  ["Local kōrero and hui for Ōtepoti Dunedin.", "Local conversations and events for Dunedin."],
  [
    "Mahi means work. Product roles in Aotearoa, posted by members.",
    "Product roles in New Zealand, posted by members.",
  ],
  ["Posting rules for mahi", "Rules for posting jobs"],
  ["`/mahi`", "`/job`"],
  ["Every hui across the motu, posted by the Hui app", "Events across New Zealand, posted by the Event Bot"],
  ["the Hui tab", "the Events tab"],
  ["volunteers running hui", "volunteers running events"],
] as const;

function displayStarterCopy(text: string): string {
  return BUILT_IN_CHANNEL_COPY.reduce((copy, [from, to]) => copy.replaceAll(from, to), text);
}

function displayChannel(workspaceId: string | undefined, c: Channel): Channel {
  if (workspaceId !== LEGACY_WORKSPACE || c.kind !== "channel") return c;
  if (channelDisplayName(c) === c.name && !["intros", "crew"].includes(c.id)) return c;
  return {
    ...c,
    name: channelDisplayName(c),
    topic: displayStarterCopy(c.topic),
    purpose: displayStarterCopy(c.purpose),
    bookmarks: c.bookmarks?.map((bookmark) => ({ ...bookmark, label: displayStarterCopy(bookmark.label) })),
    canvas: c.canvas && { title: displayStarterCopy(c.canvas.title), body: displayStarterCopy(c.canvas.body) },
  };
}

const BOT_COPY: Record<string, { name: string; handle: string; bio: string }> = {
  kaiawhina: {
    name: "Workspace Assistant",
    handle: "assistant",
    bio: "Ask about events, jobs and mentoring, or type /help.",
  },
  kupu: {
    name: "Word of the Day",
    handle: "word-of-the-day",
    bio: "An English word each weekday with an example from product work.",
  },
  huibot: { name: "Event Bot", handle: "event-bot", bio: "Announces new events and posts reminders." },
  kawhebot: { name: "Coffee Pairing", handle: "coffee-pairing", bio: "Pairs members for a coffee every fortnight." },
};

function displayUser(u: User): User {
  const copy = u.role === "app" ? BOT_COPY[u.handle] : undefined;
  return copy ? { ...u, ...copy, org: "Slackish" } : u;
}

function displayMessage(m: Message): Message {
  if (m.id !== "mwelcome0001" || m.userId !== "kaiawhina") return m;
  return {
    ...m,
    text: m.text.replace("Nau mai, haere mai", "Welcome").replace("Our kawa", "Our community guidelines"),
  };
}

const withFlags = (me: ID, c: Channel, old?: Channel): Channel => ({
  ...c,
  joined: c.members.includes(me),
  starred: old?.starred,
  muted: old?.muted,
});

function upsertMessages(list: Message[], incoming: Message[]): Message[] {
  const at = new Map(list.map((m, i) => [m.id, i]));
  const out = [...list];
  let sort = false;
  for (const m of incoming) {
    const i = at.get(m.id);
    if (i !== undefined) {
      if ((out[i].eventPlan?.revision ?? 0) > (m.eventPlan?.revision ?? 0)) continue;
      if (out[i].ts !== m.ts) sort = true;
      out[i] = m;
    } else {
      if (out.length && out[out.length - 1].ts > m.ts) sort = true;
      at.set(m.id, out.length);
      out.push(m);
    }
  }
  return sort ? out.sort((a, b) => a.ts - b.ts) : out;
}

function notify(s: State, m: Message) {
  if (s.prefs.paused || m.userId === s.me || m.kind) return;
  const c = chanOf(s, m.channelId);
  if (!c || !c.joined || c.muted) return;
  const viewing = s.view.type === "channel" && s.view.id === m.channelId && document.hasFocus();
  const inThread = !!m.threadId && s.panel?.type === "thread" && s.panel.id === m.threadId;
  if ((viewing && !m.threadId) || inThread) return;
  const mine =
    !!m.threadId && s.messages.some((x) => x.userId === s.me && (x.id === m.threadId || x.threadId === m.threadId));
  if (c.kind !== "dm" && !mentionsMe(s, m) && !mine) return;
  const who = s.users[m.userId]?.name.split(" ")[0] ?? "Someone";
  const body = plainText(s, m.text) || "Shared an attachment";
  A.toast(`${who}${c.kind === "dm" ? "" : ` in #${c.name}`}: ${body.length > 70 ? body.slice(0, 70) + "…" : body}`, {
    label: "Open",
    view: { type: "channel", id: c.id },
  });
}

const typingTimers = new Map<string, number>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyServer(ev: any) {
  switch (ev.t) {
    case "init": {
      const st = ev.state ?? {};
      const starred = new Set<ID>(st.starred ?? []);
      const muted = new Set<ID>(st.muted ?? []);
      set((s) => {
        const me: ID = ev.me;
        const users: Record<ID, User> = {};
        for (const u of ev.users as User[]) users[u.id] = displayUser(u);
        const channels = (ev.channels as Channel[]).map((c) => ({
          ...withFlags(me, displayChannel(s.workspace?.id, c)),
          starred: starred.has(c.id) || undefined,
          muted: muted.has(c.id) || undefined,
        }));
        const huddles = ev.huddles ?? {};
        const mine = Object.entries(huddles as State["huddles"]).find(([, h]) => h.members.includes(me));
        const next: State = {
          ...s,
          me,
          conn: "online",
          users,
          channels,
          messages: (ev.messages as Message[]).map(displayMessage).sort((a, b) => a.ts - b.ts),
          events: ev.events,
          lastRead: st.lastRead ?? {},
          threadRead: st.threadRead ?? {},
          saved: st.saved ?? [],
          drafts: st.drafts ?? s.drafts,
          recentEmoji: st.recentEmoji ?? s.recentEmoji,
          collapsed: st.collapsed ?? {},
          prefs: { ...DEFAULT_PREFS, ...s.prefs, ...st.prefs },
          huddles,
          huddle: mine ? { channelId: mine[0], startedAt: mine[1].startedAt, members: mine[1].members } : null,
        };
        const valid = next.view.type !== "channel" || channels.some((c) => c.id === (next.view as { id: ID }).id);
        const view = valid ? next.view : fallbackView(next);
        return { ...next, hist: valid ? s.hist : [view], histIdx: valid ? s.histIdx : 0, ...enter(next, view) };
      });
      hydrated = true;
      return;
    }
    case "msg": {
      const m = displayMessage(ev.msg as Message);
      const isNew = !msgOf(state, m.id);
      set((s) => {
        const out: Partial<State> = { messages: upsertMessages(s.messages, [m]) };
        if (isNew && m.userId !== s.me) {
          const viewing = s.view.type === "channel" && s.view.id === m.channelId && document.hasFocus();
          if (viewing && (!m.threadId || m.alsoChannel)) out.lastRead = { ...s.lastRead, [m.channelId]: m.ts };
          if (m.threadId && s.panel?.type === "thread" && s.panel.id === m.threadId)
            out.threadRead = { ...s.threadRead, [m.threadId]: m.ts };
          const key = m.threadId ? `t:${m.threadId}` : m.channelId;
          if (s.typing[key]?.includes(m.userId))
            out.typing = { ...s.typing, [key]: s.typing[key].filter((u) => u !== m.userId) };
        }
        return out;
      });
      if (isNew) notify(state, m);
      return;
    }
    case "msgs":
      set((s) => ({ messages: upsertMessages(s.messages, (ev.list as Message[]).map(displayMessage)) }));
      return;
    case "msg_del": {
      const ids = new Set<ID>(ev.ids);
      set((s) => ({
        messages: s.messages.filter((m) => !ids.has(m.id)),
        saved: s.saved.filter((x) => !ids.has(x.id)),
        panel: s.panel?.type === "thread" && ids.has(s.panel.id) ? null : s.panel,
      }));
      return;
    }
    case "chan": {
      const c = ev.channel as Channel;
      set((s) => {
        const old = chanOf(s, c.id);
        const next = withFlags(s.me, displayChannel(s.workspace?.id, c), old);
        return { channels: old ? s.channels.map((x) => (x.id === c.id ? next : x)) : [...s.channels, next] };
      });
      return;
    }
    case "chan_gone":
      dropChannel(ev.id);
      return;
    case "alias": {
      const viewing = state.view.type === "channel" && state.view.id === ev.from;
      dropChannel(ev.from, false);
      if (viewing) A.nav({ type: "channel", id: ev.to });
      return;
    }
    case "user": {
      const u = ev.user as User;
      set((s) => ({ users: { ...s.users, [u.id]: displayUser(u) } }));
      return;
    }
    case "event": {
      const e = ev.event as HuiEvent;
      set((s) => ({
        events: s.events.some((x) => x.id === e.id) ? s.events.map((x) => (x.id === e.id ? e : x)) : [...s.events, e],
      }));
      return;
    }
    case "typing": {
      const k = `${ev.key}|${ev.userId}`;
      window.clearTimeout(typingTimers.get(k));
      A.typing(ev.key, ev.userId, !!ev.on);
      if (ev.on)
        typingTimers.set(
          k,
          window.setTimeout(() => A.typing(ev.key, ev.userId, false), 6000),
        );
      return;
    }
    case "huddle": {
      const { channelId, members, startedAt } = ev as { channelId: ID; members: ID[]; startedAt: number };
      set((s) => {
        const huddles = { ...s.huddles };
        if (members.length) huddles[channelId] = { members, startedAt };
        else delete huddles[channelId];
        let huddle = s.huddle;
        if (members.includes(s.me)) huddle = { channelId, startedAt, members };
        else if (s.huddle?.channelId === channelId) huddle = null;
        return { huddles, huddle };
      });
      return;
    }
    case "error":
      A.toast(String(ev.text ?? "Something went wrong."));
      return;
  }
}

function dropChannel(id: ID, redirect = true) {
  const viewing = state.view.type === "channel" && state.view.id === id;
  set((s) => ({
    channels: s.channels.filter((c) => c.id !== id),
    messages: s.messages.filter((m) => m.channelId !== id),
    events: s.events.filter((e) => e.channelId !== id),
    panel: s.panel?.type === "details" && s.panel.id === id ? null : s.panel,
  }));
  if (viewing && redirect) A.nav(fallbackView(state));
}

export function setConn(conn: Conn) {
  if (state.conn !== conn) set(() => ({ conn }));
}

export function signedOut() {
  hydrated = false;
  lastSent = "";
  setToken(null);
  try {
    localStorage.removeItem(localKey);
  } catch {
    /* nothing to clear */
  }
  window.clearTimeout(saveTimer);
  localKey = "korero-local-signed-out";
  state = { ...blank(), conn: "signedOut" };
  subs.forEach((f) => f());
}

// ---------- actions ----------

let lastTyping: Record<string, number> = {};

export const A = {
  nav(view: View) {
    set((s) => {
      if (sameView(s.view, view)) return enter(s, view);
      const hist = [...s.hist.slice(0, s.histIdx + 1), view].slice(-60);
      return { ...enter(s, view), hist, histIdx: hist.length - 1 };
    });
  },
  back() {
    set((s) => (s.histIdx > 0 ? { ...enter(s, s.hist[s.histIdx - 1]), histIdx: s.histIdx - 1 } : {}));
  },
  forward() {
    set((s) => (s.histIdx < s.hist.length - 1 ? { ...enter(s, s.hist[s.histIdx + 1]), histIdx: s.histIdx + 1 } : {}));
  },
  openChannel(id: ID) {
    A.nav({ type: "channel", id });
  },
  openDm(userIds: ID[]) {
    const s = get();
    const want = [...userIds].sort().join("|");
    let c = s.channels.find((x) => x.kind === "dm" && dmOthers(s, x).sort().join("|") === want);
    if (!c) {
      const fresh: Channel = {
        id: "dm-" + uid(),
        kind: "dm",
        name: "",
        section: "community",
        topic: "",
        purpose: "",
        joined: true,
        members: [s.me, ...userIds],
        createdBy: s.me,
        createdAt: Date.now(),
      };
      c = fresh;
      set((st) => ({ channels: [...st.channels, fresh] }));
      transport({ op: "createDm", id: fresh.id, members: userIds });
    }
    A.nav({ type: "channel", id: c.id });
  },
  panel(panel: Panel) {
    set((s) => {
      const out: Partial<State> = { panel };
      if (panel?.type === "thread") out.threadRead = { ...s.threadRead, [panel.id]: Date.now() };
      return out;
    });
  },
  modal(modal: Modal) {
    set(() => ({ modal }));
  },
  jumpTo(id: ID) {
    const s = get();
    const m = msgOf(s, id);
    if (!m) return;
    A.nav({ type: "channel", id: m.channelId });
    if (m.threadId) A.panel({ type: "thread", id: m.threadId });
    set(() => ({ focusMsg: id }));
    window.setTimeout(() => {
      if (get().focusMsg === id) set(() => ({ focusMsg: null }));
    }, 2600);
  },

  /** Sends a message as you. Shown at once, then confirmed by the server. */
  send(channelId: ID, text: string, o: { threadId?: ID; attachments?: Attachment[]; alsoChannel?: boolean } = {}): ID {
    const id = "m" + uid();
    set((s) => {
      const msg: Message = {
        id,
        channelId,
        userId: s.me,
        text,
        ts: Date.now(),
        reactions: [],
        threadId: o.threadId,
        alsoChannel: (o.threadId && o.alsoChannel) || undefined,
        attachments: o.attachments?.map((a) => {
          if (a.type !== "file") return a;
          const { name, size, ext } = a;
          return { type: "file", name, size, ext };
        }),
      };
      const out: Partial<State> = {
        messages: [...s.messages, msg],
        lastRead: { ...s.lastRead, [channelId]: msg.ts },
        marker: null,
      };
      if (o.threadId) out.threadRead = { ...s.threadRead, [o.threadId]: msg.ts };
      return out;
    });
    transport({
      op: "send",
      id,
      channelId,
      text,
      threadId: o.threadId,
      attachments: o.attachments,
      alsoChannel: o.alsoChannel,
    });
    return id;
  },
  /** A note from Kaiāwhina that only you can see. Never leaves this device. */
  whisper(channelId: ID, text: string, threadId?: ID) {
    set((s) => ({
      messages: [
        ...s.messages,
        {
          id: "eph" + uid(),
          channelId,
          userId: "kaiawhina",
          text,
          ts: Date.now(),
          reactions: [],
          threadId,
          kind: "ephemeral",
        },
      ],
    }));
  },
  editing(id: ID | null) {
    set(() => ({ editing: id }));
  },
  edit(id: ID, text: string) {
    set((s) => ({ editing: null, messages: s.messages.map((m) => (m.id === id ? { ...m, text, edited: true } : m)) }));
    transport({ op: "edit", id, text });
  },
  remove(id: ID) {
    const m = msgOf(get(), id);
    set((s) => ({
      messages: s.messages.filter((x) => x.id !== id && x.threadId !== id),
      saved: s.saved.filter((x) => x.id !== id),
      panel: s.panel?.type === "thread" && s.panel.id === id ? null : s.panel,
    }));
    if (m && m.kind !== "ephemeral") transport({ op: "delete", id });
  },
  react(id: ID, emoji: string) {
    set((s) => {
      const who = s.me;
      const messages = s.messages.map((m) => {
        if (m.id !== id) return m;
        const existing = m.reactions.find((r) => r.emoji === emoji);
        let reactions;
        if (!existing) reactions = [...m.reactions, { emoji, users: [who] }];
        else if (existing.users.includes(who)) {
          reactions = m.reactions
            .map((r) => (r.emoji === emoji ? { ...r, users: r.users.filter((u) => u !== who) } : r))
            .filter((r) => r.users.length);
        } else reactions = m.reactions.map((r) => (r.emoji === emoji ? { ...r, users: [...r.users, who] } : r));
        return { ...m, reactions };
      });
      return { messages, recentEmoji: [emoji, ...s.recentEmoji.filter((e) => e !== emoji)].slice(0, 16) };
    });
    transport({ op: "react", id, emoji });
  },
  useEmoji(emoji: string) {
    set((s) => ({ recentEmoji: [emoji, ...s.recentEmoji.filter((e) => e !== emoji)].slice(0, 16) }));
  },
  toggleSave(id: ID) {
    const was = get().saved.some((x) => x.id === id);
    set((s) => ({
      saved: was ? s.saved.filter((x) => x.id !== id) : [{ id, done: false, at: Date.now() } as Saved, ...s.saved],
    }));
    A.toast(was ? "Removed from Later" : "Saved for later");
  },
  savedDone(id: ID, done: boolean) {
    set((s) => ({ saved: s.saved.map((x) => (x.id === id ? { ...x, done } : x)) }));
  },
  togglePin(id: ID) {
    const m = msgOf(get(), id);
    set((s) => ({
      messages: s.messages.map((x) => (x.id === id ? { ...x, pinnedBy: x.pinnedBy ? undefined : s.me } : x)),
    }));
    transport({ op: "pin", id });
    A.toast(m?.pinnedBy ? "Unpinned" : "Pinned to this conversation");
  },
  markUnread(id: ID) {
    set((s) => {
      const m = msgOf(s, id);
      if (!m) return {};
      return {
        lastRead: { ...s.lastRead, [m.channelId]: m.ts - 1 },
        marker: { channelId: m.channelId, ts: m.ts - 1 },
      };
    });
  },
  markRead(channelId: ID) {
    set((s) => ({ lastRead: { ...s.lastRead, [channelId]: Date.now() } }));
  },
  markAllRead() {
    const now = Date.now();
    set(() => ({ lastRead: { __base: now, __threads: now, __activity: now }, threadRead: {}, marker: null }));
    A.toast("Everything marked as read");
  },
  draft(key: string, text: string) {
    if (!state.me || (state.drafts[key] ?? "") === text) return;
    set((s) => {
      const drafts = { ...s.drafts };
      if (text) drafts[key] = text;
      else delete drafts[key];
      return { drafts };
    });
    saveLocal();
  },
  join(id: ID) {
    set((s) => ({
      channels: s.channels.map((c) =>
        c.id === id ? { ...c, joined: true, members: c.members.includes(s.me) ? c.members : [...c.members, s.me] } : c,
      ),
      lastRead: { ...s.lastRead, [id]: Date.now() },
    }));
    transport({ op: "join", channelId: id });
  },
  leave(id: ID) {
    const s = get();
    const c = chanOf(s, id);
    if (!c) return;
    set((st) => ({
      channels: st.channels.map((x) =>
        x.id === id ? { ...x, joined: false, starred: undefined, members: x.members.filter((u) => u !== st.me) } : x,
      ),
      panel: null,
    }));
    transport({ op: "leave", channelId: id });
    if (s.view.type === "channel" && s.view.id === id) A.nav({ type: "browse" });
    A.toast(`You left #${c.name}`);
  },
  createChannel(o: { name: string; purpose: string; section: Channel["section"]; isPrivate: boolean }) {
    const id = "c-" + uid();
    set((s) => ({
      channels: [
        ...s.channels,
        {
          id,
          kind: "channel",
          name: slug(o.name),
          topic: "",
          purpose: o.purpose,
          section: o.section,
          isPrivate: o.isPrivate || undefined,
          members: [s.me],
          createdBy: s.me,
          createdAt: Date.now(),
          joined: true,
        },
      ],
    }));
    transport({ op: "createChannel", id, ...o });
    A.openChannel(id);
    return id;
  },
  /** Star and mute are yours alone; they sync to your account, not the channel. */
  updateChannel(id: ID, patch: Pick<Partial<Channel>, "starred" | "muted">) {
    set((s) => ({ channels: s.channels.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  },
  setTopic(id: ID, topic: string) {
    set((s) => ({ channels: s.channels.map((c) => (c.id === id ? { ...c, topic } : c)) }));
    transport({ op: "setTopic", channelId: id, topic });
  },
  addMembers(id: ID, userIds: ID[]) {
    transport({ op: "addMembers", channelId: id, userIds });
  },
  vote(msgId: ID, optionId: string) {
    set((s) => ({
      messages: s.messages.map((m) => {
        if (m.id !== msgId || !m.attachments) return m;
        return {
          ...m,
          attachments: m.attachments.map((a) => {
            if (a.type !== "poll") return a;
            const had = a.options.find((o) => o.id === optionId)?.votes.includes(s.me);
            return {
              ...a,
              options: a.options.map((o) => ({
                ...o,
                votes:
                  o.id === optionId
                    ? had
                      ? o.votes.filter((v) => v !== s.me)
                      : [...o.votes, s.me]
                    : o.votes.filter((v) => v !== s.me),
              })),
            };
          }),
        };
      }),
    }));
    transport({ op: "vote", msgId, optionId });
  },
  rsvp(eventId: ID) {
    const s = get();
    const ev = s.events.find((e) => e.id === eventId);
    if (!ev) return;
    const going = ev.going.includes(s.me);
    if (!going && ev.going.length >= ev.capacity) {
      A.toast("This event is full. Ask the host about the waitlist.");
      return;
    }
    set((st) => ({
      events: st.events.map((e) =>
        e.id === eventId ? { ...e, going: going ? e.going.filter((u) => u !== st.me) : [...e.going, st.me] } : e,
      ),
    }));
    transport({ op: "rsvp", eventId });
    A.toast(going ? "RSVP removed" : `You're going to ${ev.title}`);
  },
  createEvent(o: Omit<HuiEvent, "id" | "going" | "host" | "channelId">) {
    const s = get();
    const id = "e-" + uid();
    const local = o.chapter === "online" ? undefined : chanOf(s, CHAPTERS[o.chapter].channel);
    const channelId =
      local?.id ??
      s.channels.find((c) => c.kind === "channel" && !c.isPrivate && c.name === "hui")?.id ??
      s.channels.find((c) => c.kind === "channel" && !c.isPrivate && c.name === "general")?.id ??
      "hui";
    set((st) => ({ events: [...st.events, { ...o, id, going: [st.me], host: st.me, channelId }] }));
    transport({ op: "createEvent", id, ...o });
    const target = chanOf(s, channelId);
    A.toast(
      "Event posted",
      target?.joined
        ? { label: "View post", view: { type: "channel", id: channelId } }
        : { label: "Open Events", view: { type: "hui" } },
    );
    return id;
  },
  updateMe(patch: Partial<User>) {
    set((s) => ({ users: { ...s.users, [s.me]: { ...s.users[s.me], ...patch } } }));
    const wire: Record<string, unknown> = { ...patch };
    for (const k of ["status", "pronouns", "mentoring"] as const)
      if (k in patch && patch[k] === undefined) wire[k] = null;
    transport({ op: "updateMe", patch: wire });
  },
  setRole(userId: ID, role: User["role"]) {
    transport({ op: "setRole", userId, role });
  },
  prefs(patch: Partial<Prefs>) {
    set((s) => ({ prefs: { ...s.prefs, ...patch } }));
  },
  toggleSection(id: string) {
    set((s) => ({ collapsed: { ...s.collapsed, [id]: !s.collapsed[id] } }));
  },
  typing(key: string, userId: ID, on: boolean) {
    set((s) => {
      const cur = s.typing[key] ?? [];
      if (on === cur.includes(userId)) return {};
      return { typing: { ...s.typing, [key]: on ? [...cur, userId] : cur.filter((u) => u !== userId) } };
    });
  },
  /** Tells other people in the conversation that you are typing, at most every three seconds. */
  iAmTyping(channelId: ID, key: string, on = true) {
    const now = Date.now();
    if (on && now - (lastTyping[key] ?? 0) < 3000) return;
    if (!on && !lastTyping[key]) return;
    lastTyping = { ...lastTyping, [key]: on ? now : 0 };
    transport({ op: "typing", channelId, key, on });
  },
  kupu(channelId: ID, threadId?: ID) {
    transport({ op: "kupu", channelId, threadId });
  },
  toast(text: string, action?: Toast["action"]) {
    const id = uid();
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, action }] }));
    window.setTimeout(() => A.dismissToast(id), action ? 6000 : 3200);
  },
  dismissToast(id: ID) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
  startHuddle(channelId: ID) {
    set((s) => ({
      huddle: {
        channelId,
        startedAt: s.huddles[channelId]?.startedAt ?? Date.now(),
        members: [...(s.huddles[channelId]?.members ?? []), s.me],
      },
    }));
    transport({ op: "huddle", channelId, action: "join" });
  },
  leaveHuddle() {
    const h = get().huddle;
    set(() => ({ huddle: null }));
    if (h) transport({ op: "huddle", channelId: h.channelId, action: "leave" });
  },
};

// ---------- activity ----------

export interface ActivityItem {
  id: string;
  kind: "mention" | "thread" | "reaction";
  ts: number;
  msg: Message;
  userId: ID;
  emoji?: string;
  count?: number;
}

export function activityItems(s: State): ActivityItem[] {
  const mine = new Set<ID>();
  for (const m of s.messages) {
    if (m.userId !== s.me) continue;
    mine.add(m.threadId ?? m.id);
  }
  const out: ActivityItem[] = [];
  for (const m of s.messages) {
    if (m.kind) continue;
    const c = chanOf(s, m.channelId);
    if (!c || !c.joined) continue;
    if (m.userId !== s.me) {
      if (mentionsMe(s, m)) out.push({ id: "men-" + m.id, kind: "mention", ts: m.ts, msg: m, userId: m.userId });
      else if (m.threadId && mine.has(m.threadId))
        out.push({ id: "thr-" + m.id, kind: "thread", ts: m.ts, msg: m, userId: m.userId });
    } else {
      for (const r of m.reactions) {
        const others = r.users.filter((u) => u !== s.me);
        if (others.length) {
          out.push({
            id: "rx-" + m.id + r.emoji,
            kind: "reaction",
            ts: m.ts,
            msg: m,
            userId: others[0],
            emoji: r.emoji,
            count: others.length,
          });
        }
      }
    }
  }
  return out.sort((a, b) => b.ts - a.ts);
}

export function activitySince(s: State): number {
  return s.lastRead.__activity ?? readSince(s, "__threads");
}

export function activityUnread(s: State): number {
  const since = activitySince(s);
  return activityItems(s).filter((i) => i.kind !== "reaction" && i.ts > since).length;
}
