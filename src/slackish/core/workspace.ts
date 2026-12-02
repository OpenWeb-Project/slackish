// Workspace rules ported from the original Slackish Node server (server/index.ts).
// It runs against a Supabase-style client: LocalDb in the demo, or a real database when self-hosted.
// Handlers only return events meant for the calling member (errors, aliases, removals).
import type { SupabaseClient } from "@supabase/supabase-js";
import { kupuText, KUPU } from "../kupu";
import {
  BOT_KEYS,
  LEGACY_WORKSPACE,
  scheduleKey,
  workspaceUser,
  type WorkspaceAction,
  type WorkspaceBotSettings,
  type WorkspaceSummary,
} from "../workspace-scope";
import type { Attachment, Channel, ChapterId, HuiEvent, ID, Message, SectionId, ThreadEventPlan, User } from "../types";
import { ATTACHMENT_LIMIT, CHAPTERS, CRAFTS, FILE_LIMIT, channelDisplayName, humanSize, slug } from "../util";

type Doc = Record<string, unknown>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Op = { op: string } & Record<string, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = SupabaseClient<any>;

const COLOURS = [
  "#0b6b5d",
  "#2d6cb5",
  "#8a4fb0",
  "#b4472f",
  "#c17a12",
  "#c2456b",
  "#356d7a",
  "#47648f",
  "#3f7d4e",
  "#a8553a",
];
const DEFAULT_CHANNELS = ["panui", "intros", "ask", "korero", "wins", "hui"];

export class UserError extends Error {}

const randomId = (prefix: string) => {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  return prefix + btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, "x");
};
let lastTs = 0;
const nextTs = () => (lastTs = Math.max(Date.now(), lastTs + 1));
const validId = (id: unknown): id is string => typeof id === "string" && /^[A-Za-z0-9-]{4,48}$/.test(id);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const canSee = (userId: ID, c: Channel) => (c.kind === "channel" && !c.isPrivate) || c.members.includes(userId);

// ---------------- data access ----------------

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data;
}

export class Store {
  users = new Map<ID, User>();
  channels = new Map<ID, Channel>();
  settings: {
    bots?: Record<string, boolean>;
    channels?: Record<string, string | null>;
    botIds?: Record<string, string>;
  } = {};
  constructor(
    public db: Admin,
    public workspaceId = LEGACY_WORKSPACE,
  ) {}

  async all(table: string) {
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const page = (await must(this.rows(table).range(offset, offset + 999))) as any[];
      rows.push(...page);
      if (page.length < 1000) return rows;
    }
  }

  rows(table: string) {
    return this.db.from(table).select("*").eq("workspace_id", this.workspaceId);
  }

  async load() {
    const [u, c] = await Promise.all([this.all("workspace_members"), this.all("channels")]);
    const workspace = (await must(
      this.db.from("workspaces").select("settings").eq("id", this.workspaceId).single(),
    )) as { settings: Store["settings"] };
    this.settings = workspace.settings ?? {};
    const roles = (await this.all("workspace_roles")) as { member_id: string; role: string }[];
    const apps = (await must(
      this.db
        .from("profiles")
        .select("id, doc")
        .in(
          "id",
          (u as { profile_id: string }[]).map((r) => r.profile_id),
        ),
    )) as { id: string; doc: User }[];
    for (const r of u as { id: string; profile_id: string; doc: User }[]) {
      const app = apps.find((p) => p.id === r.profile_id)?.doc.role === "app";
      this.users.set(
        r.id,
        workspaceUser(
          r.id,
          { ...r.doc, ...(app ? { role: "app" } : {}) },
          roles.find((x) => x.member_id === r.id)?.role,
        ),
      );
    }
    for (const r of c as { id: string; doc: Channel }[]) this.channels.set(r.id, r.doc);
    return this;
  }
  channelId(key: string) {
    if (this.settings.channels && key in this.settings.channels) return this.settings.channels[key] ?? undefined;
    return this.workspaceId === LEGACY_WORKSPACE ? key : [...this.channels.values()].find((c) => c.name === key)?.id;
  }
  botId(key: string) {
    return (
      this.settings.botIds?.[key] ?? [...this.users.values()].find((u) => u.role === "app" && u.handle === key)?.id
    );
  }
  isApp = (id: ID) => this.users.get(id)?.role === "app";
  humans = () => [...this.users.values()].filter((u) => u.role !== "app");

  async saveUser(u: User) {
    this.users.set(u.id, u);
    const { role, ...doc } = u;
    delete (doc as unknown as Doc)["badge"];
    await must(
      this.db
        .from("workspace_members")
        .update({ doc: { ...doc, ...(role === "volunteer" ? { badge: "volunteer" } : {}) } })
        .eq("workspace_id", this.workspaceId)
        .eq("id", u.id),
    );
  }
  async saveChannel(c: Channel) {
    this.channels.set(c.id, c);
    await must(
      this.db
        .from("channels")
        .upsert({ id: c.id, workspace_id: this.workspaceId, doc: c }, { onConflict: "workspace_id,id" }),
    );
  }
  async getMsg(id: unknown): Promise<Message | null> {
    if (typeof id !== "string") return null;
    const rows = (await must(this.rows("messages").eq("id", id).limit(1))) as { doc: Message }[];
    return rows[0]?.doc ?? null;
  }
  async saveMsg(m: Message) {
    await must(
      this.db
        .from("messages")
        .upsert(
          { id: m.id, workspace_id: this.workspaceId, channel_id: m.channelId, doc: m },
          { onConflict: "workspace_id,id" },
        ),
    );
  }
  async postAs(userId: ID, channelId: ID, text: string, extra: Partial<Message> = {}) {
    if (!this.channels.has(channelId) || !this.users.has(userId))
      throw new UserError("This workspace helper is unavailable.");
    const msg: Message = { id: randomId("m"), channelId, userId, text, ts: nextTs(), reactions: [], ...extra };
    await this.saveMsg(msg);
    return msg;
  }
  async getEvent(id: unknown): Promise<HuiEvent | null> {
    if (typeof id !== "string") return null;
    const rows = (await must(this.rows("events").eq("id", id).limit(1))) as { doc: HuiEvent }[];
    return rows[0]?.doc ?? null;
  }
  async saveEvent(e: HuiEvent) {
    await must(
      this.db
        .from("events")
        .upsert({ id: e.id, workspace_id: this.workspaceId, doc: e }, { onConflict: "workspace_id,id" }),
    );
  }
  async getMeta(k: string): Promise<string | null> {
    const rows = (await must(this.rows("meta").eq("k", scheduleKey(this.workspaceId, k)).limit(1))) as { v: string }[];
    return rows[0]?.v ?? null;
  }
  async putMeta(k: string, v: string) {
    await must(this.db.from("meta").upsert({ k: scheduleKey(this.workspaceId, k), workspace_id: this.workspaceId, v }));
  }
  /** Claims a one-time marker; returns false when another request already claimed it. */
  async claim(k: string, v = "1"): Promise<boolean> {
    const { error } = await this.db
      .from("meta")
      .insert({ k: scheduleKey(this.workspaceId, k), workspace_id: this.workspaceId, v });
    return !error;
  }
}

// ---------------- registration ----------------

export async function register(
  db: Admin,
  body: Doc,
  env: { invite?: string; organiser?: string },
  existing?: { id: string; email: string },
) {
  const name = str(body["name"], 60).trim();
  const email = existing ? existing.email.trim().toLowerCase() : str(body["email"], 200).trim().toLowerCase();
  const password = typeof body["password"] === "string" ? body["password"] : "";
  if (env.invite && body["inviteCode"] !== env.invite)
    throw new UserError("Enter the invite code from your organiser.");
  const s = await new Store(db).load();
  const memberCount = s.humans().length;
  if (memberCount === 0 && env.organiser && email !== env.organiser)
    throw new UserError("The workspace organiser needs to create their account first.");
  if (!name) throw new UserError("Enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new UserError("Enter a valid email address.");
  if (!existing && (password.length < 8 || password.length > 200))
    throw new UserError("Use a password of at least 8 characters.");

  const chapterRaw = String(body["chapter"]);
  const chapter = (
    Object.keys(CHAPTERS).includes(chapterRaw) && chapterRaw !== "online" ? chapterRaw : "akl"
  ) as ChapterId;
  const craftsRaw = body["crafts"];
  const crafts = Array.isArray(craftsRaw)
    ? craftsRaw.filter((c): c is string => CRAFTS.includes(c as string)).slice(0, 6)
    : [];
  const mentoring = body["mentoring"] === "offering" || body["mentoring"] === "seeking" ? body["mentoring"] : undefined;
  const base = slug(name).replace(/-/g, ".") || "member";
  let handle = base;
  for (let i = 2; [...s.users.values()].some((u) => u.handle === handle); i++) handle = `${base}${i}`;
  const first = memberCount === 0;

  if (existing) {
    const { data: had } = await db.from("profiles").select("id").eq("auth_id", existing.id).maybeSingle();
    if (had) return { ok: true };
  }
  const created = existing
    ? { error: null, data: { user: { id: existing.id } } }
    : await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
  if (created.error || !created.data.user) {
    const msg = created.error?.message ?? "";
    if (/already|exists|registered/i.test(msg))
      throw new UserError("An account with that email already exists. Sign in instead.");
    if (/password/i.test(msg)) throw new UserError(msg);
    throw new Error(msg || "Could not create the account.");
  }
  const user: User = {
    id: randomId("u"),
    handle,
    name,
    title: str(body["title"], 80).trim() || "Product person",
    org: str(body["org"], 80).trim(),
    chapter,
    color: COLOURS[memberCount % COLOURS.length] ?? "#0b6b5d",
    presence: "active",
    role: first ? "organiser" : "member",
    crafts,
    ...(mentoring ? { mentoring } : {}),
    joined: String(new Date().getFullYear()),
  };
  await must(db.from("profiles").insert({ id: user.id, auth_id: created.data.user.id, doc: user }));
  s.users.set(user.id, user);
  const now = nextTs();
  for (const id of [...DEFAULT_CHANNELS, CHAPTERS[chapter].channel]) {
    const c = s.channels.get(id);
    if (c && c.kind === "channel" && !c.isPrivate && !c.members.includes(user.id)) {
      c.members.push(user.id);
      await s.saveChannel(c);
    }
  }
  await must(db.from("user_state").insert({ user_id: user.id, doc: { lastRead: { __base: now } } }));
  if (!s.settings.bots?.["kaiawhina"]) return { ok: true };
  const dm: Channel = {
    id: randomId("dm-"),
    kind: "dm",
    name: "",
    topic: "",
    purpose: "",
    section: "community",
    joined: false,
    members: [user.id, "kaiawhina"],
    createdBy: "kaiawhina",
    createdAt: now,
  };
  await s.saveChannel(dm);
  const ch = CHAPTERS[chapter].channel;
  await s.postAs(
    "kaiawhina",
    dm.id,
    `Welcome <@${user.id}>! Three good first steps:\n- Say hello in <#intros>. The template is in the canvas.\n- See what is on near you in <#${ch}>, or open the *Events* tab.\n- Read our community guidelines in <#panui>. It takes two minutes.\n\n${first ? "You are the first person here, so you are an organiser. You can post in <#panui> and change other members’ roles from their profile.\n\n" : ""}Ask me about *events*, *jobs* or *mentoring* any time.`,
  );
  return { ok: true };
}

// ---------------- apps ----------------

async function botAnswer(s: Store, text: string, userId: ID): Promise<string> {
  const t = text.toLowerCase();
  if (/hui|event|meetup|meet up|conference/.test(t)) {
    const rows = (await must(s.rows("events"))) as { doc: HuiEvent }[];
    const next = rows
      .map((r) => r.doc)
      .filter((e) => {
        const channel = s.channels.get(e.channelId);
        return channel && canSee(userId, channel) && e.start > Date.now();
      })
      .sort((a, b) => a.start - b.start)
      .slice(0, 3);
    if (!next.length)
      return "Nothing is scheduled yet. Type `/event` in your chapter channel to propose the first one.";
    const lines = next.map((e) => {
      const day = new Date(e.start).toLocaleDateString("en-NZ", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "Pacific/Auckland",
      });
      return `- *${e.title}*, ${day}, ${CHAPTERS[e.chapter].en}`;
    });
    return `Here is what is coming up:\n${lines.join("\n")}\n\nOpen the *Events* tab to RSVP, or type \`/event\` in a channel to propose your own.`;
  }
  if (/mahi|job|role|hiring|salary/.test(t)) {
    const jobs = s.channelId("jobs");
    const channel = jobs ? s.channels.get(jobs) : undefined;
    if (!channel || !canSee(userId, channel)) return "No job channel is available here.";
    const rows = (await must(s.rows("messages").eq("channel_id", jobs))) as { doc: Message }[];
    const count = rows.filter((r) => r.doc.attachments?.some((a) => a.type === "job")).length;
    return `There ${count === 1 ? "is 1 role" : `are ${count} roles`} in <#${channel.id}> right now. To post one, type \`/job\` in that channel. A salary band is required.`;
  }
  if (/mentor/.test(t)) {
    const offering = s.humans().filter((u) => u.mentoring === "offering").length;
    return `${offering} ${offering === 1 ? "member is" : "members are"} offering mentoring. Open *People*, filter by "Offering mentoring", and message someone directly. Set your own under Preferences, Profile.`;
  }
  if (s.workspaceId !== LEGACY_WORKSPACE && /kawa|guideline|rule|conduct/.test(t))
    return "Ask your workspace organiser where to find your community guidelines.";
  if (/kawa|guideline|rule|conduct/.test(t))
    return "Our community guidelines in one line: be generous, be kind and direct, no selling, what is said here stays here. The full version is in the canvas at the top of <#panui>.";
  if (/kupu|word|reo/.test(t))
    return s.settings.bots?.["kupu"] ? kupuText() : "Word of the Day is turned off in this workspace.";
  if (/kawhe|coffee/.test(t)) {
    const channel = s.channelId("kawhe");
    return channel && s.settings.bots?.["kawhebot"]
      ? `Join <#${channel}> to meet other members over a coffee. Leave the channel to opt out.`
      : "Coffee pairing is turned off in this workspace.";
  }
  if (/kia ora|hello|\bhi\b|hey|mōrena|morena/.test(t))
    return "Hello! Ask me about *events*, *jobs*, *mentoring*, *community guidelines* or *Word of the Day*.";
  if (/help|command|what can/.test(t))
    return "Type `/help` in any channel to see every command. In short: `/poll`, `/event`, `/job`, `/word`, `/status`, `/huddle`.";
  if (s.workspaceId !== LEGACY_WORKSPACE)
    return "Ask me about *events*, *jobs*, *mentoring*, *Word of the Day* or *coffee pairing*.";
  return "I'm a simple helper, so I only know a few things: *events*, *jobs*, *mentoring*, *community guidelines*, *Word of the Day* and *coffee pairing*. For anything else, <#ask> is full of people smarter than me.";
}

async function appReply(s: Store, msg: Message, c: Channel) {
  if (c.kind !== "dm" || c.members.length !== 2) return;
  const other = c.members.find((m) => m !== msg.userId);
  if (!other || !s.isApp(other) || !s.settings.bots?.[s.users.get(other)?.handle ?? other]) return;
  const text =
    other === s.botId("kaiawhina")
      ? await botAnswer(s, msg.text, msg.userId)
      : other === s.botId("kupu")
        ? kupuText()
        : "I only post in channels, but thanks for saying hello.";
  await s.postAs(other, c.id, text, msg.threadId ? { threadId: msg.threadId } : {});
}

function nzParts() {
  const parts = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    weekday: "short",
    hour: "numeric",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { get, day: `${get("year")}-${get("month")}-${get("day")}` };
}

async function dailyKupu(s: Store) {
  const channelId = s.channelId("korero");
  const botId = s.botId("kupu");
  if (!channelId || !botId || !s.channels.has(channelId)) return;
  const { get, day } = nzParts();
  if (["Sat", "Sun"].includes(get("weekday")) || Number(get("hour")) < 8) return;
  if (!(await s.claim(`kupu_day:${day}`))) return;
  const index = Number((await s.getMeta("kupu_index")) ?? -1) + 1;
  await s.putMeta("kupu_index", String(index % KUPU.length));
  await s.postAs(botId, channelId, kupuText(index));
}

async function kawheRoulette(s: Store) {
  const channelId = s.channelId("kawhe");
  const botId = s.botId("kawhebot");
  const c = channelId ? s.channels.get(channelId) : undefined;
  if (!c || !botId) return;
  const { get, day } = nzParts();
  const week = Math.floor(Date.parse(`${day}T00:00:00Z`) / (7 * 86400000));
  if (get("weekday") !== "Mon" || Number(get("hour")) < 9 || week % 2 !== 0) return;
  if (!(await s.claim(`kawhe_day:${day}`))) return;
  const people = c.members.filter((m) => !s.isApp(m)).sort(() => Math.random() - 0.5);
  if (people.length < 2) return;
  const pairs: string[] = [];
  while (people.length >= 2) {
    const group = people.length === 3 ? people.splice(0, 3) : people.splice(0, 2);
    pairs.push("- " + group.map((u) => `<@${u}>`).join(" and "));
  }
  await s.postAs(
    botId,
    c.id,
    `*Coffee pairing* ☕\n\nThis fortnight's pairs:\n${pairs.join("\n")}\n\nFind 20 minutes, in person or on a call. No agenda needed.`,
  );
}

async function huiReminders(s: Store) {
  const botId = s.botId("huibot");
  if (!botId) return;
  const now = Date.now();
  const rows = (await must(s.rows("events"))) as { doc: HuiEvent }[];
  for (const { doc: e } of rows) {
    if (e.start < now || e.start - now > 24 * 3600000) continue;
    if (!(await s.claim(`reminded:${e.id}`))) continue;
    if (s.channels.has(e.channelId))
      await s.postAs(
        botId,
        e.channelId,
        `Reminder: *${e.title}* starts within a day. ${e.going.length} going so far.`,
        { attachments: [{ type: "event", eventId: e.id }] },
      );
  }
}

/** Scheduled bot work. Idempotent, so it is safe to run from any request and from the cron route. */
export async function tick(db: Admin, workspaceId?: string) {
  let q = db.from("workspaces").select("id, settings");
  if (workspaceId) q = q.eq("id", workspaceId);
  const workspaces = (await must(q)) as {
    id: string;
    settings: {
      bots?: Record<string, boolean>;
      channels?: Record<string, string | null>;
      botIds?: Record<string, string>;
    };
  }[];
  for (const workspace of workspaces) {
    const bots = workspace.settings?.bots ?? {};
    if (!Object.values(bots).some(Boolean)) continue;
    const s = await new Store(db, workspace.id).load();
    if (bots["kupu"]) await dailyKupu(s);
    if (bots["kawhebot"]) await kawheRoulette(s);
    if (bots["huibot"]) await huiReminders(s);
  }
}

// ---------------- operations ----------------

type UploadedFile = { id: ID; bytes: Uint8Array };

function b64decode(content: string): Uint8Array | null {
  try {
    const bin = atob(content);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function cleanAttachments(list: unknown, files: UploadedFile[]): Attachment[] {
  if (!Array.isArray(list)) return [];
  const out: Attachment[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const a of list.slice(0, ATTACHMENT_LIMIT) as any[]) {
    if (!a || typeof a !== "object") continue;
    if (a.type === "file") {
      if (typeof a.content !== "string" || a.content.length > Math.ceil(FILE_LIMIT / 3) * 4) continue;
      const bytes = b64decode(a.content);
      if (!bytes || bytes.length > FILE_LIMIT) continue;
      const name =
        str(a.name, 120)
          .replace(/[\x00-\x1f\x7f/\\]/g, "_")
          .trim() || "attachment";
      const ext =
        str(a.ext, 8)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "") || "file";
      const id = randomId("f");
      files.push({ id, bytes });
      out.push({ type: "file", name, size: humanSize(bytes.length), ext, fileId: id });
    } else if (
      a.type === "image" &&
      typeof a.dataUrl === "string" &&
      /^data:image\/(png|jpe?g|gif|webp);base64,/.test(a.dataUrl) &&
      a.dataUrl.length < 1_100_000
    )
      out.push({ type: "image", name: str(a.name, 120), dataUrl: a.dataUrl });
    else if (a.type === "poll" && Array.isArray(a.options)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const options = a.options
        .slice(0, 8)
        .map((o: any, i: number) => ({
          id: validId(o?.id) ? o.id : "o" + i,
          text: str(o?.text, 120),
          votes: [] as ID[],
        }))
        .filter((o: { text: string }) => o.text.trim());
      if (str(a.question, 200).trim() && options.length >= 2)
        out.push({ type: "poll", question: str(a.question, 200), options });
    } else if (a.type === "job" && str(a.role, 120).trim() && str(a.band, 60).trim()) {
      out.push({
        type: "job",
        role: str(a.role, 120),
        company: str(a.company, 80),
        location: str(a.location, 80),
        band: str(a.band, 60),
        mode: str(a.mode, 60),
        blurb: str(a.blurb, 400),
        tags: Array.isArray(a.tags) ? a.tags.slice(0, 5).map((x: unknown) => str(x, 30)) : [],
      });
    }
  }
  return out;
}

async function threadIds(s: Store, parentId: ID): Promise<ID[]> {
  const rows = (await must(s.rows("messages").eq("thread_id", parentId))) as { id: string }[];
  return rows.map((r) => r.id);
}

// The thread reply is the durable workflow record. Its revision serializes votes,
// poll closure and approval across clients. Event insertion can safely be resumed.
export async function threadEvent(s: Store, me: User, op: Op): Promise<Doc[]> {
  const reject = (text: string) => [{ t: "error", text }];
  const parent = await s.getMsg(op["threadId"]);
  const channel = parent && s.channels.get(parent.channelId);
  if (!parent || parent.threadId || parent.kind || channel?.kind !== "channel" || !channel.members.includes(me.id))
    return reject("Open a thread in a channel you have joined.");
  const id = `plan:${parent.id}`;
  const eventId = `thread-event:${parent.id}`;
  const action = op["action"];
  const organiser = me.role === "organiser";
  const insertOnce = (table: string, record: Message | HuiEvent) =>
    must(
      s.db.from(table).upsert(
        {
          id: record.id,
          workspace_id: s.workspaceId,
          ...(table === "messages" ? { channel_id: channel.id } : {}),
          doc: record,
        },
        { onConflict: "workspace_id,id", ignoreDuplicates: true },
      ),
    );
  const update = async (current: Message, plan: ThreadEventPlan, extra: Partial<Message> = {}) => {
    const msg = {
      ...current,
      ...extra,
      eventPlan: { ...plan, revision: current.eventPlan!.revision + 1 },
    };
    const changed = await must(
      s.db
        .from("messages")
        .update({ doc: msg })
        .eq("workspace_id", s.workspaceId)
        .eq("id", id)
        .eq("doc->eventPlan->>revision", String(current.eventPlan!.revision))
        .select("id"),
    );
    return changed?.length ? msg : null;
  };
  // Re-read on a competing write, so independent votes are retained.
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await s.getMsg(id);
    const plan = current?.eventPlan;
    let next: Message | null = null;
    if (action === "share" && (!current || plan?.stage === "withdrawn")) {
      const title = str(op["title"], 120).trim();
      const venue = str(op["venue"], 160).trim();
      const dates: unknown = op["dates"];
      if (
        !title ||
        !venue ||
        !Array.isArray(dates) ||
        dates.length < 1 ||
        dates.length > 2 ||
        !dates.every((d) => Number.isSafeInteger(d) && d > Date.now() && d <= 8640000000000000) ||
        new Set(dates).size !== dates.length
      )
        return reject("Add a title, venue and one or two different future times.");
      if ((op["revision"] ?? 0) !== (plan?.revision ?? 0)) return reject("Reopen the planner to start a fresh draft.");
      const fresh: ThreadEventPlan = {
        revision: 1,
        stage: dates.length === 2 ? "poll" : "review",
        title,
        venue,
        dates,
        votes: {},
        ...(dates.length === 1 ? { start: dates[0] } : {}),
      };
      const text = dates.length === 2 ? `Date poll for ${title}` : `Event proposal for ${title}`;
      if (current) next = await update(current, fresh, { userId: me.id, text });
      else {
        await insertOnce("messages", {
          id,
          threadId: parent.id,
          channelId: channel.id,
          userId: me.id,
          ts: nextTs(),
          reactions: [],
          text,
          eventPlan: fresh,
        });
        continue;
      }
    } else if (!current || !plan || current.threadId !== parent.id || current.channelId !== channel.id) {
      return reject("This event plan is unavailable.");
    } else if (action === "share") {
      return [{ t: "msg", msg: current }];
    } else if (action === "vote" && plan.stage === "poll" && plan.dates.includes(op["start"])) {
      if (plan.votes[me.id] === op["start"]) return [{ t: "msg", msg: current }];
      next = await update(current, { ...plan, votes: { ...plan.votes, [me.id]: op["start"] } });
    } else if (action === "close" && plan.stage === "poll" && (organiser || current.userId === me.id)) {
      const counts = plan.dates.map((date) => Object.values(plan.votes).filter((vote) => vote === date).length);
      const start = counts[0] === counts[1] ? undefined : plan.dates[counts[0] > counts[1] ? 0 : 1];
      next = await update(current, { ...plan, stage: "review", start }, { text: `Event proposal for ${plan.title}` });
    } else if (
      action === "withdraw" &&
      ["review", "poll"].includes(plan.stage) &&
      (organiser || current.userId === me.id)
    ) {
      if (op["revision"] !== plan.revision) return reject("The plan changed. Review it and try again.");
      next = await update(
        current,
        { ...plan, stage: "withdrawn" },
        { text: `Event proposal withdrawn for ${plan.title}` },
      );
    } else if (action === "approve" && organiser && plan.stage === "review") {
      const start = op["start"];
      if (op["revision"] !== plan.revision || !plan.dates.includes(start) || (plan.start && plan.start !== start))
        return reject("Review the proposed time before approving.");
      if (start <= Date.now()) return reject("This date has passed. Withdraw the plan to propose a new date.");
      next = await update(current, { ...plan, stage: "publishing", approvedBy: me.id, start });
      if (next) continue;
    } else if (action === "approve" && organiser && (plan.stage === "publishing" || plan.stage === "published")) {
      if (plan.stage === "publishing") {
        const host = plan.approvedBy!;
        await insertOnce("events", {
          id: eventId,
          title: plan.title,
          venue: plan.venue,
          start: plan.start!,
          sourceThreadId: parent.id,
          channelId: channel.id,
          host,
          kind: "meetup",
          chapter: s.users.get(host)?.chapter ?? "akl",
          durationMin: 60,
          capacity: 20,
          going: [host],
          blurb: "",
        });
        next = await update(
          current,
          { ...plan, stage: "published" },
          {
            text: `Event created from this thread: ${plan.title}`,
            attachments: [{ type: "event", eventId }],
          },
        );
        if (!next) continue;
      }
      const event = await s.getEvent(eventId);
      if (!event) return reject("The event is unavailable. Reopen the thread and try again.");
      return [
        { t: "event", event },
        { t: "msg", msg: next ?? current },
      ];
    } else {
      return reject("This action is unavailable. Check the current plan and your workspace role.");
    }
    if (next) return [{ t: "msg", msg: next }];
  }
  return reject("Someone else updated this plan. Check the latest votes and try again.");
}

export async function handle(db: Admin, userId: ID, op: Op, workspaceId = LEGACY_WORKSPACE): Promise<Doc[]> {
  const s = await new Store(db, workspaceId).load();
  const me = s.users.get(userId);
  if (!me) return [];
  const out: Doc[] = [];
  const reject = (text: string) => (out.push({ t: "error", text }), out);
  const memberOf = (id: unknown): Channel | null => {
    const c = typeof id === "string" ? s.channels.get(id) : undefined;
    return c && c.members.includes(userId) ? c : null;
  };
  const sys = (cid: ID, text: string) => s.postAs(userId, cid, text, { kind: "system" });

  switch (op.op) {
    case "threadEvent":
      return threadEvent(s, me, op);
    case "live":
    case "typing":
    case "huddle": {
      const channelId = op.op === "live" ? "" : String(op["channelId"] ?? "");
      if (channelId && !memberOf(channelId)) return out;
      const previous = (await must(
        s.rows("workspace_live").eq("member_id", userId).eq("channel_id", channelId).maybeSingle(),
      )) as { doc?: Doc } | null;
      const doc = { ...(previous?.doc ?? {}), uid: userId };
      if (op.op === "typing") {
        const key = str(op["key"], 150);
        if (key !== channelId) {
          const parent = key.startsWith("t:") ? await s.getMsg(key.slice(2)) : null;
          if (!parent || parent.channelId !== channelId) return out;
        }
        Object.assign(doc, { typing: !!op["on"], key, typingUntil: Date.now() + 5000 });
      }
      if (op.op === "huddle")
        Object.assign(doc, {
          huddle: op["action"] === "join",
          since: previous?.doc?.["huddle"] ? previous.doc["since"] : Date.now(),
        });
      await must(
        db.from("workspace_live").upsert({
          workspace_id: workspaceId,
          member_id: userId,
          channel_id: channelId,
          doc,
          expires_at: new Date(op.op === "live" && op["on"] === false ? 0 : Date.now() + 75000).toISOString(),
        }),
      );
      return out;
    }
    case "send": {
      const c = memberOf(op["channelId"]);
      if (!c) return reject("Join the channel before posting.");
      let threadId: ID | undefined;
      if (op["threadId"]) {
        const parent = await s.getMsg(op["threadId"]);
        if (!parent || parent.channelId !== c.id || parent.threadId) return reject("That thread no longer exists.");
        threadId = parent.id;
      }
      if (c.announce && !threadId && me.role !== "organiser") return reject(`Only organisers can post in #${c.name}.`);
      const text = str(op["text"], 8000);
      if (!validId(op["id"])) return reject("That message could not be identified.");
      const existing = await s.getMsg(op["id"]);
      if (existing) {
        if (existing.userId === userId && existing.channelId === c.id) out.push({ t: "msg", msg: existing });
        return out;
      }
      const files: UploadedFile[] = [];
      const attachments = cleanAttachments(op["attachments"], files);
      if (Array.isArray(op["attachments"]) && attachments.length !== op["attachments"].length) {
        out.push({ t: "msg_del", ids: [op["id"]] });
        return reject("An attachment could not be saved.");
      }
      if (!text.trim() && !attachments.length) return out;
      const msg: Message = { id: op["id"], channelId: c.id, userId, text, ts: nextTs(), reactions: [] };
      if (threadId) msg.threadId = threadId;
      if (threadId && op["alsoChannel"] && !(c.announce && me.role !== "organiser")) msg.alsoChannel = true;
      if (attachments.length) msg.attachments = attachments;
      try {
        for (const f of files) {
          const { error } = await db.storage
            .from("attachments")
            .upload(`${workspaceId}/${f.id}`, f.bytes, { contentType: "application/octet-stream" });
          if (error) throw new Error(error.message);
        }
        await s.saveMsg(msg);
        if (files.length)
          await must(
            db.from("files").insert(
              files.map((f) => ({
                id: f.id,
                message_id: msg.id,
                path: `${workspaceId}/${f.id}`,
                workspace_id: workspaceId,
              })),
            ),
          );
      } catch (error) {
        if (files.length) await db.storage.from("attachments").remove(files.map((f) => `${workspaceId}/${f.id}`));
        await db.from("messages").delete().eq("workspace_id", workspaceId).eq("id", msg.id);
        out.push({ t: "msg_del", ids: [msg.id] });
        throw error;
      }
      out.push({ t: "msg", msg });
      await appReply(s, msg, c);
      return out;
    }
    case "edit": {
      const m = await s.getMsg(op["id"]);
      const c = m && s.channels.get(m.channelId);
      if (!m || m.eventPlan || !c || !canSee(userId, c) || m.userId !== userId || m.kind) return out;
      const text = str(op["text"], 8000);
      if (!text.trim() && !m.attachments?.length) return out;
      m.text = text;
      m.edited = true;
      await s.saveMsg(m);
      return out;
    }
    case "delete": {
      const m = await s.getMsg(op["id"]);
      if (!m || m.eventPlan || (m.userId !== userId && me.role !== "organiser")) return out;
      const c = s.channels.get(m.channelId);
      if (!c || !canSee(userId, c)) return out;
      const ids = [m.id, ...(await threadIds(s, m.id))];
      const fileRows = (await must(s.rows("files").in("message_id", ids))) as { path: string }[];
      await must(db.from("messages").delete().eq("workspace_id", workspaceId).in("id", ids));
      if (fileRows.length) await db.storage.from("attachments").remove(fileRows.map((f) => f.path));
      out.push({ t: "msg_del", ids });
      return out;
    }
    case "react": {
      const m = await s.getMsg(op["id"]);
      const emoji = str(op["emoji"], 16);
      if (!m || m.eventPlan || !emoji || m.kind) return out;
      const c = s.channels.get(m.channelId);
      if (!c || !canSee(userId, c)) return out;
      const r = m.reactions.find((x) => x.emoji === emoji);
      if (!r) {
        if (m.reactions.length >= 24) return out;
        m.reactions.push({ emoji, users: [userId] });
      } else if (r.users.includes(userId)) {
        r.users = r.users.filter((u) => u !== userId);
        m.reactions = m.reactions.filter((x) => x.users.length);
      } else r.users.push(userId);
      await s.saveMsg(m);
      return out;
    }
    case "pin": {
      const m = await s.getMsg(op["id"]);
      if (!m || m.eventPlan || !memberOf(m.channelId)) return out;
      if (m.pinnedBy) delete m.pinnedBy;
      else m.pinnedBy = userId;
      await s.saveMsg(m);
      return out;
    }
    case "vote": {
      const m = await s.getMsg(op["msgId"]);
      if (!m || m.eventPlan || !m.attachments) return out;
      const c = s.channels.get(m.channelId);
      if (!c || !canSee(userId, c)) return out;
      for (const a of m.attachments) {
        if (a.type !== "poll") continue;
        const had = a.options.find((o) => o.id === op["optionId"])?.votes.includes(userId);
        for (const o of a.options) {
          o.votes = o.votes.filter((v) => v !== userId);
          if (o.id === op["optionId"] && !had) o.votes.push(userId);
        }
      }
      await s.saveMsg(m);
      return out;
    }
    case "join": {
      const c = typeof op["channelId"] === "string" ? s.channels.get(op["channelId"]) : undefined;
      if (!c || c.kind !== "channel" || c.isPrivate || c.members.includes(userId)) return out;
      c.members.push(userId);
      await s.saveChannel(c);
      await sys(c.id, "joined the channel");
      return out;
    }
    case "leave": {
      const c = memberOf(op["channelId"]);
      if (!c || c.kind !== "channel") return out;
      c.members = c.members.filter((m) => m !== userId);
      await s.saveChannel(c);
      if (c.isPrivate) out.push({ t: "chan_gone", id: c.id });
      return out;
    }
    case "createChannel": {
      const name = slug(str(op["name"], 60));
      const taken = [...s.channels.values()].some(
        (c) =>
          c.kind === "channel" &&
          (c.name === name || (s.workspaceId === LEGACY_WORKSPACE && channelDisplayName(c) === name)),
      );
      if (!validId(op["id"]) || s.channels.has(op["id"]) || !name || taken) {
        out.push({ t: "chan_gone", id: op["id"] });
        return reject(taken ? `#${name} already exists.` : "That channel could not be created.");
      }
      const section = (
        ["start", "community", "craft", "chapters", "careers", "events"].includes(op["section"])
          ? op["section"]
          : "community"
      ) as SectionId;
      const c: Channel = {
        id: op["id"],
        kind: "channel",
        name,
        topic: "",
        purpose: str(op["purpose"], 250),
        section,
        members: [userId],
        createdBy: userId,
        createdAt: nextTs(),
        joined: false,
      };
      if (op["isPrivate"]) c.isPrivate = true;
      await s.saveChannel(c);
      out.push({ t: "chan", channel: c });
      await sys(c.id, "created this channel");
      return out;
    }
    case "setTopic": {
      const c = memberOf(op["channelId"]);
      if (!c || c.kind !== "channel") return out;
      c.topic = str(op["topic"], 160).trim();
      await s.saveChannel(c);
      await sys(c.id, c.topic ? `set the channel topic: ${c.topic}` : "cleared the channel topic");
      return out;
    }
    case "addMembers": {
      const c = memberOf(op["channelId"]);
      if (!c || c.kind !== "channel" || !Array.isArray(op["userIds"])) return out;
      const fresh = (op["userIds"] as unknown[])
        .filter((u): u is ID => typeof u === "string" && s.users.has(u) && !s.isApp(u) && !c.members.includes(u))
        .slice(0, 50);
      if (!fresh.length) return out;
      c.members.push(...fresh);
      await s.saveChannel(c);
      await sys(c.id, `added ${fresh.map((u) => `<@${u}>`).join(", ")}`);
      return out;
    }
    case "createDm": {
      const raw: unknown[] = Array.isArray(op["members"]) ? op["members"] : [];
      const others = [
        ...new Set(raw.filter((u): u is ID => typeof u === "string" && s.users.has(u) && u !== userId)),
      ].slice(0, 7);
      if (!others.length || !validId(op["id"])) return (out.push({ t: "chan_gone", id: op["id"] }), out);
      if (others.length > 1 && others.some(s.isApp)) return (out.push({ t: "chan_gone", id: op["id"] }), out);
      const want = [userId, ...others].sort().join("|");
      const existing = [...s.channels.values()].find(
        (c) => c.kind === "dm" && [...c.members].sort().join("|") === want,
      );
      if (existing) {
        out.push({ t: "chan", channel: existing });
        if (existing.id !== op["id"]) out.push({ t: "alias", from: op["id"], to: existing.id });
        return out;
      }
      if (s.channels.has(op["id"])) return (out.push({ t: "chan_gone", id: op["id"] }), out);
      const c: Channel = {
        id: op["id"],
        kind: "dm",
        name: "",
        topic: "",
        purpose: "",
        section: "community",
        members: [userId, ...others],
        createdBy: userId,
        createdAt: nextTs(),
        joined: false,
      };
      await s.saveChannel(c);
      out.push({ t: "chan", channel: c });
      return out;
    }
    case "rsvp": {
      const e = await s.getEvent(op["eventId"]);
      if (!e || !s.channels.get(e.channelId) || !canSee(userId, s.channels.get(e.channelId) as Channel)) return out;
      if (e.going.includes(userId)) e.going = e.going.filter((u) => u !== userId);
      else if (e.going.length < e.capacity) e.going.push(userId);
      else reject("This event is full.");
      await s.saveEvent(e);
      return out;
    }
    case "createEvent": {
      const chapter = Object.keys(CHAPTERS).includes(op["chapter"])
        ? (op["chapter"] as HuiEvent["chapter"])
        : me.chapter;
      const start = Number(op["start"]);
      const title = str(op["title"], 120).trim();
      if (
        !validId(op["id"]) ||
        (await s.getEvent(op["id"])) ||
        !title ||
        !Number.isFinite(start) ||
        start < Date.now() - 60000
      )
        return reject("That event could not be posted. Check the date.");
      const kind =
        chapter === "online" ? "online" : ["meetup", "workshop", "social"].includes(op["kind"]) ? op["kind"] : "meetup";
      const localId = s.channelId(CHAPTERS[chapter].channel);
      const huiId = s.channelId("hui");
      const local = localId ? s.channels.get(localId) : undefined;
      const target =
        (chapter !== "online" ? local : undefined) ??
        (huiId ? s.channels.get(huiId) : undefined) ??
        [...s.channels.values()].find((c) => c.kind === "channel" && !c.isPrivate && c.name === "general");
      if (!target || !canSee(userId, target)) return reject("No event channel is available in this workspace.");
      const e: HuiEvent = {
        id: op["id"],
        title,
        chapter,
        kind,
        start,
        durationMin: Math.min(Math.max(Number(op["durationMin"]) || 60, 15), 60 * 48),
        venue: str(op["venue"], 160).trim() || "Venue to be confirmed",
        host: userId,
        blurb: str(op["blurb"], 600).trim() || "Details to come.",
        capacity: Math.min(Math.max(Math.floor(Number(op["capacity"])) || 20, 2), 2000),
        going: [userId],
        channelId: target.id,
      };
      await s.saveEvent(e);
      out.push({ t: "event", event: e });
      const note = `New event proposed by <@${userId}>.`;
      const botId = s.settings.bots?.["huibot"] ? s.botId("huibot") : undefined;
      if (botId) {
        await s.postAs(botId, target.id, note, { attachments: [{ type: "event", eventId: e.id }] });
        if (huiId && s.channels.has(huiId) && target.id !== huiId)
          await s.postAs(botId, huiId, note, { attachments: [{ type: "event", eventId: e.id }] });
      } else await s.postAs(userId, target.id, note, { attachments: [{ type: "event", eventId: e.id }] });
      return out;
    }
    case "updateMe": {
      const p = op["patch"] ?? {};
      if (typeof p.name === "string" && p.name.trim()) me.name = p.name.slice(0, 60);
      if (typeof p.title === "string") me.title = p.title.slice(0, 80);
      if (typeof p.org === "string") me.org = p.org.slice(0, 80);
      if (typeof p.bio === "string") me.bio = p.bio.slice(0, 400);
      if ("pronouns" in p) {
        const v = str(p.pronouns, 30);
        if (v) me.pronouns = v;
        else delete me.pronouns;
      }
      if (typeof p.color === "string" && /^#[0-9a-f]{6}$/i.test(p.color)) me.color = p.color;
      if (typeof p.chapter === "string" && p.chapter !== "online" && p.chapter in CHAPTERS)
        me.chapter = p.chapter as ChapterId;
      if (Array.isArray(p.crafts))
        me.crafts = p.crafts.filter((c: unknown): c is string => CRAFTS.includes(c as string)).slice(0, 6);
      if ("mentoring" in p) {
        if (p.mentoring === "offering" || p.mentoring === "seeking") me.mentoring = p.mentoring;
        else delete me.mentoring;
      }
      if ("status" in p) {
        if (p.status && typeof p.status === "object")
          me.status = { emoji: str(p.status.emoji, 16) || "💬", text: str(p.status.text, 80) };
        else delete me.status;
      }
      if (p.presence === "active" || p.presence === "away" || p.presence === "dnd") me.presence = p.presence;
      await s.saveUser(me);
      out.push({ t: "user", user: me });
      return out;
    }
    case "setRole": {
      const target = typeof op["userId"] === "string" ? s.users.get(op["userId"]) : undefined;
      if (me.role !== "organiser" || !target || target.role === "app")
        return reject("Only organisers can change roles.");
      if (!["organiser", "volunteer", "member"].includes(op["role"])) return out;
      if (
        target.id === userId &&
        op["role"] !== "organiser" &&
        s.humans().filter((u) => u.role === "organiser").length < 2
      )
        return reject("Make someone else an organiser first.");
      const roleRows = (await must(s.rows("workspace_roles"))) as { member_id: string; role: string }[];
      if (roleRows.some((r) => r.member_id === target.id && r.role === "owner"))
        return reject("The workspace owner role cannot be changed here.");
      target.role = op["role"];
      await must(
        db.from("workspace_roles").upsert({
          workspace_id: workspaceId,
          member_id: target.id,
          role: target.role === "organiser" ? "admin" : "member",
        }),
      );
      await s.saveUser(target);
      out.push({ t: "user", user: target });
      return out;
    }
    case "state": {
      const raw = JSON.stringify(op["state"] ?? {});
      if (raw.length > 300_000) return out;
      await must(
        db
          .from("workspace_member_state")
          .upsert({ workspace_id: workspaceId, member_id: userId, doc: JSON.parse(raw) }),
      );
      return out;
    }
    case "kupu": {
      const c = memberOf(op["channelId"]);
      if (!c || (c.announce && me.role !== "organiser")) return out;
      const parent = op["threadId"] ? await s.getMsg(op["threadId"]) : null;
      const botId = s.settings.bots?.["kupu"] ? s.botId("kupu") : undefined;
      if (!botId) return reject("This workspace helper is disabled.");
      await s.postAs(botId, c.id, kupuText(), parent && parent.channelId === c.id ? { threadId: parent.id } : {});
      return out;
    }
  }
  return out;
}

export { canSee };

// Workspace administration reuses the tenant tables and keeps invite hashes in
// service-only metadata. No raw invite token is written to the database.
type ProfileRow = { id: string; doc: User };
type WorkspaceRow = WorkspaceSummary & { settings: Store["settings"] };
type InviteRecord = { hash: string; expires: number };
const workspaceResult = ({ id, slug, name }: WorkspaceSummary) => ({ id, slug, name });
const inviteKey = (id: string) => scheduleKey(id, "invite");
const inviteHash = async (code: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code))), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

async function accountProfile(db: Admin, authId: string): Promise<ProfileRow> {
  const profile = (await must(
    db.from("profiles").select("id, doc").eq("auth_id", authId).maybeSingle(),
  )) as ProfileRow | null;
  if (!profile) throw new UserError("Finish setting up your profile first.");
  return profile;
}

function memberDoc(user: User) {
  const { role: _role, ...doc } = user;
  return doc;
}

async function createWorkspace(db: Admin, authId: string, command: Extract<WorkspaceAction, { action: "create" }>) {
  const name = typeof command.name === "string" ? command.name.trim() : "";
  const address = command.slug;
  if (!name || name.length > 60) throw new UserError("Enter a workspace name of up to 60 characters.");
  if (typeof address !== "string" || address.length > 50 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(address)) {
    throw new UserError("Use up to 50 lowercase letters, numbers and hyphens for the address.");
  }
  if (
    !Array.isArray(command.channels) ||
    command.channels.length > 10 ||
    command.channels.some((c) => typeof c !== "string" || c.length > 60 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c))
  ) {
    throw new UserError("Add up to 10 channel names using lowercase letters, numbers and hyphens.");
  }
  const profile = await accountProfile(db, authId);
  const botProfiles = (await must(
    db
      .from("profiles")
      .select("id, doc")
      .in("id", [...BOT_KEYS]),
  )) as ProfileRow[];
  if (BOT_KEYS.some((key) => !botProfiles.some((p) => p.id === key && p.doc.role === "app"))) {
    throw new Error("Workspace bot profiles are unavailable.");
  }
  const id = crypto.randomUUID();
  const ownerId = randomId("u");
  const botMembers = botProfiles.map((p) => ({
    id: randomId("u"),
    workspace_id: id,
    profile_id: p.id,
    doc: memberDoc(p.doc),
  }));
  const { error } = await db.from("workspaces").insert({
    id,
    slug: address,
    name,
    created_by: authId,
    settings: {
      bots: Object.fromEntries(BOT_KEYS.map((key) => [key, false])),
      botIds: Object.fromEntries(botMembers.map((row) => [row.profile_id, row.id])),
    },
  });
  if (error?.code === "23505") throw new UserError("That workspace address is already taken.");
  if (error) throw new Error(error.message);
  try {
    const channels = [...new Set(["general", ...command.channels])].map((channelName): Channel => ({
      id: randomId("c-"),
      kind: "channel",
      name: channelName,
      topic: "",
      purpose: "",
      section: channelName === "general" ? "start" : "community",
      members: [ownerId],
      createdBy: ownerId,
      createdAt: nextTs(),
      joined: false,
    }));
    await must(db.from("channels").insert(channels.map((c) => ({ id: c.id, workspace_id: id, doc: c }))));
    await must(
      db
        .from("workspace_members")
        .insert([
          ...botMembers,
          { id: ownerId, workspace_id: id, profile_id: profile.id, doc: memberDoc(profile.doc) },
        ]),
    );
    await must(db.from("workspace_roles").insert({ workspace_id: id, member_id: ownerId, role: "owner" }));
  } catch (error) {
    await must(db.from("workspace_members").delete().eq("workspace_id", id));
    await must(db.from("channels").delete().eq("workspace_id", id));
    await must(db.from("workspaces").delete().eq("id", id));
    throw error;
  }
  return { workspace: { id, slug: address, name } };
}

async function activeInvite(db: Admin, workspaceId: string): Promise<InviteRecord | null> {
  const row = (await must(
    db.from("meta").select("v").eq("workspace_id", workspaceId).eq("k", inviteKey(workspaceId)).maybeSingle(),
  )) as { v: string } | null;
  if (!row) return null;
  const record = JSON.parse(row.v) as InviteRecord;
  return record.expires > Date.now() ? record : null;
}

async function joinWorkspace(db: Admin, authId: string, code: unknown) {
  const match = typeof code === "string" && /^([a-z0-9-]{1,80})\.([a-f0-9]{64})$/.exec(code);
  const invite = match && (await activeInvite(db, match[1]));
  if (!match || !invite || invite.hash !== (await inviteHash(match[2]))) {
    throw new UserError("This invite has expired or been revoked. Ask an organiser for a new link.");
  }
  const workspace = (await must(
    db.from("workspaces").select("id, slug, name").eq("id", match[1]).single(),
  )) as WorkspaceSummary;
  const profile = await accountProfile(db, authId);
  // Missing role is interpreted as a regular member. Ignore duplicate joins,
  // including a concurrent retry, so an existing organiser keeps their role.
  await must(
    db.from("workspace_members").upsert(
      {
        id: randomId("u"),
        workspace_id: workspace.id,
        profile_id: profile.id,
        doc: memberDoc(profile.doc),
      },
      { onConflict: "workspace_id,profile_id", ignoreDuplicates: true },
    ),
  );
  return { workspace: workspaceResult(workspace) };
}

async function organiserWorkspace(db: Admin, authId: string, workspaceId: unknown): Promise<WorkspaceRow> {
  if (typeof workspaceId !== "string" || !/^[a-z0-9-]{1,80}$/.test(workspaceId))
    throw new UserError("Invalid workspace.");
  const profile = await accountProfile(db, authId);
  const membership = (await must(
    db
      .from("workspace_members")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("profile_id", profile.id)
      .maybeSingle(),
  )) as { id: string } | null;
  if (!membership) throw new UserError("Workspace unavailable.");
  const role = (await must(
    db
      .from("workspace_roles")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("member_id", membership.id)
      .maybeSingle(),
  )) as { role: string } | null;
  if (role?.role !== "owner" && role?.role !== "admin")
    throw new UserError("Only workspace organisers can manage these settings.");
  return (await must(
    db.from("workspaces").select("id, slug, name, settings").eq("id", workspaceId).single(),
  )) as WorkspaceRow;
}

async function botSettings(db: Admin, workspace: WorkspaceRow, update?: WorkspaceBotSettings) {
  const s = await new Store(db, workspace.id).load();
  const channels = [...s.channels.values()]
    .filter((c) => c.kind === "channel" && !c.isPrivate)
    .map((c) => ({ id: c.id, name: workspace.id === LEGACY_WORKSPACE ? channelDisplayName(c) : c.name }));
  const publicIds = new Set(channels.map((c) => c.id));
  const available = (id?: string) => (id && publicIds.has(id) ? id : null);
  const current: WorkspaceBotSettings = {
    bots: {
      kaiawhina: Boolean(s.settings.bots?.["kaiawhina"]),
      kupu: Boolean(s.settings.bots?.["kupu"]),
      huibot: Boolean(s.settings.bots?.["huibot"]),
      kawhebot: Boolean(s.settings.bots?.["kawhebot"]),
    },
    kupuChannel: available(s.channelId("korero")),
    kawheChannel: available(s.channelId("kawhe")),
  };
  if (update === undefined) return { settings: current, channels };
  if (!update?.bots || BOT_KEYS.some((key) => typeof update.bots[key] !== "boolean"))
    throw new UserError("Choose which bots to enable.");
  for (const id of [update.kupuChannel, update.kawheChannel]) {
    if (id !== null && (typeof id !== "string" || !publicIds.has(id)))
      throw new UserError("Choose a public channel in this workspace.");
  }
  if (update.bots.kawhebot && !update.kawheChannel) throw new UserError("Choose a channel for Coffee pairing.");
  const bots = Object.fromEntries(BOT_KEYS.map((key) => [key, update.bots[key]]));
  const settings = {
    ...workspace.settings,
    bots,
    channels: { ...workspace.settings.channels, korero: update.kupuChannel, kawhe: update.kawheChannel },
  };
  await must(db.from("workspaces").update({ settings, updated_at: new Date().toISOString() }).eq("id", workspace.id));
  return {
    settings: { bots: update.bots, kupuChannel: update.kupuChannel, kawheChannel: update.kawheChannel },
    channels,
  };
}

export async function manage(db: Admin, authId: string, command: WorkspaceAction) {
  if (!command || typeof command !== "object") throw new UserError("Invalid workspace request.");
  switch (command.action) {
    case "create":
      return createWorkspace(db, authId, command);
    case "join":
      return joinWorkspace(db, authId, command.code);
    case "inviteStatus":
    case "revokeInvite":
    case "rotateInvite":
    case "getBots":
    case "saveBots":
      break;
    default:
      throw new UserError("Invalid workspace request.");
  }
  const workspace = await organiserWorkspace(db, authId, command.workspaceId);
  switch (command.action) {
    case "inviteStatus":
      return { expires: (await activeInvite(db, workspace.id))?.expires ?? null };
    case "revokeInvite":
      await must(db.from("meta").delete().eq("workspace_id", workspace.id).eq("k", inviteKey(workspace.id)));
      return { expires: null };
    case "rotateInvite": {
      const secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      const expires = Date.now() + 7 * 86400000;
      const v = JSON.stringify({ hash: await inviteHash(secret), expires });
      await must(db.from("meta").upsert({ workspace_id: workspace.id, k: inviteKey(workspace.id), v }));
      return { expires, code: `${workspace.id}.${secret}` };
    }
    case "getBots":
      return botSettings(db, workspace);
    case "saveBots":
      if (!command.settings) throw new UserError("Choose which bots to enable.");
      return botSettings(db, workspace, command.settings);
  }
}
