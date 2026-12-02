import type { WorkspaceSummary } from "./workspace-scope";

export type ID = string;
export type Presence = "active" | "away" | "dnd";
export type ChapterId = "akl" | "wlg" | "chc" | "ham" | "dud" | "abroad";
export type SectionId = "start" | "community" | "craft" | "chapters" | "careers" | "events";
export type Role = "organiser" | "volunteer" | "member" | "app";

export interface User {
  id: ID;
  handle: string;
  name: string;
  title: string;
  org: string;
  chapter: ChapterId;
  color: string;
  presence: Presence;
  role: Role;
  glyph?: string;
  status?: { emoji: string; text: string };
  pronouns?: string;
  bio?: string;
  crafts: string[];
  mentoring?: "offering" | "seeking";
  joined: string;
}

export interface Bookmark {
  label: string;
  emoji: string;
  target: string;
}

export interface Channel {
  id: ID;
  kind: "channel" | "dm";
  name: string;
  topic: string;
  purpose: string;
  section: SectionId;
  isPrivate?: boolean;
  announce?: boolean;
  members: ID[];
  createdBy: ID;
  createdAt: number;
  joined: boolean;
  muted?: boolean;
  starred?: boolean;
  bookmarks?: Bookmark[];
  canvas?: { title: string; body: string };
}

export interface PollOption {
  id: string;
  text: string;
  votes: ID[];
}

export type Attachment =
  | { type: "file"; name: string; size: string; ext: string; fileId?: ID }
  | { type: "image"; name: string; dataUrl?: string; art?: string }
  | { type: "link"; url: string; site: string; title: string; desc: string }
  | { type: "event"; eventId: ID }
  | { type: "poll"; question: string; options: PollOption[] }
  | {
      type: "job";
      role: string;
      company: string;
      location: string;
      band: string;
      mode: string;
      blurb: string;
      tags: string[];
    };

export interface Reaction {
  emoji: string;
  users: ID[];
}

export interface ThreadEventPlan {
  stage: "poll" | "review" | "publishing" | "published" | "withdrawn";
  revision: number;
  title: string;
  venue: string;
  dates: number[];
  votes: Record<ID, number>;
  start?: number;
  approvedBy?: ID;
}

export interface Message {
  eventPlan?: ThreadEventPlan;
  id: ID;
  channelId: ID;
  userId: ID;
  text: string;
  ts: number;
  threadId?: ID;
  alsoChannel?: boolean;
  edited?: boolean;
  reactions: Reaction[];
  attachments?: Attachment[];
  pinnedBy?: ID;
  kind?: "system" | "ephemeral";
}

export interface HuiEvent {
  sourceThreadId?: ID;
  id: ID;
  title: string;
  chapter: ChapterId | "online";
  kind: "meetup" | "workshop" | "conference" | "online" | "social";
  start: number;
  durationMin: number;
  venue: string;
  host: ID;
  blurb: string;
  capacity: number;
  going: ID[];
  channelId: ID;
}

export type View =
  | { type: "channel"; id: ID }
  | { type: "threads" }
  | { type: "activity" }
  | { type: "later" }
  | { type: "drafts" }
  | { type: "dms" }
  | { type: "hui" }
  | { type: "whanau" }
  | { type: "browse" }
  | { type: "search"; q: string };

export type Panel =
  | null
  | { type: "thread"; id: ID }
  | { type: "profile"; id: ID }
  | { type: "details"; id: ID; tab: "about" | "members" | "pins" };

export type Modal =
  | null
  | { type: "createChannel" }
  | { type: "createWorkspace" }
  | { type: "workspaceInvites" }
  | { type: "workspaceBots" }
  | { type: "prefs"; tab?: "look" | "profile" | "notifications" }
  | { type: "status" }
  | { type: "switcher" }
  | { type: "shortcuts" }
  | { type: "canvas"; channelId: ID }
  | { type: "newDm" }
  | { type: "newHui" }
  | { type: "confirmDelete"; id: ID }
  | { type: "image"; src: string; name: string };

export type ThemeId = "pounamu" | "moana" | "pohutukawa" | "kapua";

export interface Prefs {
  theme: ThemeId;
  mode: "light" | "dark";
  density: "cosy" | "compact";
  paused: boolean;
}

export interface Saved {
  id: ID;
  done: boolean;
  at: number;
}

export interface Toast {
  id: ID;
  text: string;
  action?: { label: string; view: View };
}

export interface Huddle {
  channelId: ID;
  startedAt: number;
  members: ID[];
}

export type Conn = "signedOut" | "needsProfile" | "connecting" | "online" | "offline";

export interface State {
  me: ID;
  conn: Conn;
  workspace: WorkspaceSummary | null;
  workspaces: WorkspaceSummary[];
  users: Record<ID, User>;
  channels: Channel[];
  messages: Message[];
  events: HuiEvent[];
  lastRead: Record<ID, number>;
  threadRead: Record<ID, number>;
  saved: Saved[];
  drafts: Record<string, string>;
  collapsed: Record<string, boolean>;
  recentEmoji: string[];
  prefs: Prefs;
  view: View;
  hist: View[];
  histIdx: number;
  panel: Panel;
  // not persisted
  modal: Modal;
  marker: { channelId: ID; ts: number } | null;
  focusMsg: ID | null;
  editing: ID | null;
  typing: Record<string, ID[]>;
  toasts: Toast[];
  huddle: Huddle | null;
  huddles: Record<ID, { startedAt: number; members: ID[] }>;
}
