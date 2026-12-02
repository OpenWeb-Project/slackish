// Demo transport: the workspace handlers run in the browser against a local
// database kept in localStorage. Changes fan out through the local change feed,
// so bots, threads, polls, huddles and workspace tools behave as they did online.
import { applyServer, bindTransport, flushWorkspaceState, get, scopeStore, set, setConn, setToken, type Op } from "./store";
import type { Channel, ID, User } from "./types";
import { LEGACY_WORKSPACE, workspaceHref, workspaceUser, type WorkspaceAction, type WorkspaceSummary } from "./workspace-scope";
import { handle, manage, tick, UserError } from "./core/workspace";
import { LocalDb, type Change } from "./demo/local-db";
import { DEMO_AUTH, seedDemo } from "./demo/seed-db";

const DB_KEY = "slackish-demo-v1";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

let db: LocalDb | null = null;
let workspaceId = LEGACY_WORKSPACE;
let me: ID = "";
let ready = false;
let unsubscribe: (() => void) | null = null;
let queue: Op[] = [];

async function database() {
  if (!db) {
    db = new LocalDb(DB_KEY);
    if (db.empty) await seedDemo(db);
  }
  return db;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const asAdmin = (d: LocalDb) => d as any;

function profileId(d: LocalDb) {
  return d.table("profiles").find((p) => p["auth_id"] === DEMO_AUTH)?.["id"] as string | undefined;
}

function listWorkspaces(d: LocalDb): WorkspaceSummary[] {
  const pid = profileId(d);
  const ids = new Set(d.table("workspace_members").filter((m) => m["profile_id"] === pid).map((m) => m["workspace_id"]));
  return d
    .table("workspaces")
    .filter((w) => ids.has(w["id"]))
    .map((w) => ({ id: w["id"], slug: w["slug"], name: w["name"] }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function usersOf(d: LocalDb, ws: string): User[] {
  const roles = d.table("workspace_roles").filter((r) => r["workspace_id"] === ws);
  const profiles = d.table("profiles");
  return d
    .table("workspace_members")
    .filter((m) => m["workspace_id"] === ws)
    .map((m) =>
      workspaceUser(
        m["id"],
        { ...m["doc"], ...(profiles.find((p) => p["id"] === m["profile_id"])?.["doc"]?.role === "app" ? { role: "app" } : {}) },
        roles.find((r) => r["member_id"] === m["id"])?.["role"],
      ),
    );
}

const canSee = (c: Channel) => (c.kind === "channel" && !c.isPrivate) || c.members.includes(me);

function huddlesOf(d: LocalDb) {
  const out: Record<ID, { startedAt: number; members: ID[] }> = {};
  for (const row of d.table("workspace_live")) {
    if (row["workspace_id"] !== workspaceId || !row["channel_id"] || !row["doc"]?.huddle) continue;
    if (Date.parse(row["expires_at"]) <= Date.now()) continue;
    const h = (out[row["channel_id"]] ??= { startedAt: row["doc"].since ?? Date.now(), members: [] });
    h.members.push(row["member_id"]);
  }
  return out;
}

let usersQueued = false;
function onChange(d: LocalDb, c: Change) {
  if (!ready || c.row["workspace_id"] !== workspaceId) return;
  const doc = c.row["doc"];
  switch (c.table) {
    case "messages": {
      if (c.type === "delete") return applyServer({ t: "msg_del", ids: [c.row["id"]] });
      const ch = d.table("channels").find((x) => x["workspace_id"] === workspaceId && x["id"] === doc.channelId);
      if (ch && canSee(ch["doc"])) applyServer({ t: "msg", msg: doc });
      return;
    }
    case "channels": {
      if (c.type === "delete" || !canSee(doc)) return applyServer({ t: "chan_gone", id: c.row["id"] });
      const isNew = !get().channels.some((x) => x.id === doc.id);
      applyServer({ t: "chan", channel: doc });
      if (isNew)
        applyServer({
          t: "msgs",
          list: d.table("messages").filter((m) => m["workspace_id"] === workspaceId && m["channel_id"] === doc.id).map((m) => m["doc"]),
        });
      return;
    }
    case "events":
      if (c.type !== "delete") applyServer({ t: "event", event: doc });
      return;
    case "workspace_members":
    case "workspace_roles":
      if (usersQueued) return;
      usersQueued = true;
      queueMicrotask(() => {
        usersQueued = false;
        for (const u of usersOf(d, workspaceId)) applyServer({ t: "user", user: u });
      });
      return;
    case "workspace_live": {
      const next = huddlesOf(d);
      for (const cid of new Set([...Object.keys(get().huddles), ...Object.keys(next)]))
        applyServer({ t: "huddle", channelId: cid, members: next[cid]?.members ?? [], startedAt: next[cid]?.startedAt ?? Date.now() });
      return;
    }
  }
}

export async function connect(requestedWorkspace = workspaceId) {
  if (ready && requestedWorkspace === workspaceId) return;
  disconnect();
  const d = await database();
  setToken("demo");
  const workspaces = listWorkspaces(d);
  const requested = new URLSearchParams(location.search).get("workspace");
  const selected = requested ? workspaces.find((w) => w.slug === requested) : undefined;
  const workspace = selected ?? workspaces.find((w) => w.id === requestedWorkspace) ?? workspaces[0];
  workspaceId = workspace?.id ?? LEGACY_WORKSPACE;
  scopeStore(workspaceId, DEMO_AUTH);
  set(() => ({ workspace: workspace ?? null, workspaces }));
  const pid = profileId(d);
  me = d.table("workspace_members").find((m) => m["workspace_id"] === workspaceId && m["profile_id"] === pid)?.["id"] ?? "";
  await tick(asAdmin(d), workspaceId).catch((e) => console.error("tick", e));
  const rows = (t: string) => d.table(t).filter((r) => r["workspace_id"] === workspaceId);
  const visible = rows("channels").map((r) => r["doc"] as Channel).filter(canSee);
  const ids = new Set(visible.map((c) => c.id));
  applyServer({
    t: "init",
    me,
    workspaceId,
    users: usersOf(d, workspaceId),
    channels: visible,
    messages: rows("messages").filter((m) => ids.has(m["channel_id"])).map((m) => m["doc"]),
    events: rows("events").map((e) => e["doc"]),
    state: rows("workspace_member_state").find((r) => r["member_id"] === me)?.["doc"] ?? {},
    huddles: huddlesOf(d),
  });
  ready = true;
  unsubscribe = d.onChange((c) => onChange(d, c));
  const pending = queue;
  queue = [];
  for (const op of pending) void send(op);
}

export function disconnect() {
  ready = false;
  unsubscribe?.();
  unsubscribe = null;
}

async function send(op: Op) {
  if (op.op === "typing") return;
  try {
    const events = await handle(asAdmin(await database()), me, op, workspaceId);
    for (const ev of events) applyServer(ev);
  } catch (e) {
    console.error(e);
    applyServer({ t: "error", text: "That did not go through. Try again." });
  }
}

bindTransport((op) => {
  if (ready) void send(op);
  else if (queue.length < 200) queue.push(op);
});

/** Same call shape as the old server function, used by thread event plans. */
export async function runOp({ data }: { data: Op & { workspaceId?: string } }): Promise<Json[]> {
  try {
    return (await handle(asAdmin(await database()), me, data, data.workspaceId ?? workspaceId)) as Json[];
  } catch (e) {
    console.error(e);
    return [{ t: "error", text: "That did not go through. Try again." }];
  }
}

export async function manageWorkspace({ data }: { data: WorkspaceAction }): Promise<Json> {
  try {
    return await manage(asAdmin(await database()), DEMO_AUTH, data);
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    console.error(error);
    return { error: "The workspace request could not be completed. Try again." };
  }
}

/** Clears every demo record and preference, then reloads the original sample workspace. */
export function resetDemo() {
  disconnect();
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith("slackish-demo") || k.startsWith("korero-local")) localStorage.removeItem(k);
  } catch {
    /* nothing stored */
  }
  db = null;
  location.assign("/");
}

export async function signOut() {
  resetDemo();
}

// The demo has no accounts; these keep the original sign-in screens usable if re-enabled.
export async function fetchRegistration() {
  return { inviteRequired: false };
}
export async function signIn(_email?: string, _password?: string) {
  await connect();
}
export async function signUp(_profile: Record<string, unknown>) {
  await connect();
}
export async function finishProfile(_profile: Record<string, unknown>) {
  await connect();
}

export function openWorkspace(slug: string) {
  flushWorkspaceState();
  db?.flush();
  location.assign(workspaceHref(slug));
}

export async function downloadFile(id: string, name: string) {
  const d = await database();
  const file = d.table("files").find((f) => f["workspace_id"] === workspaceId && f["id"] === id);
  const data = file && d.files.get(file["path"]);
  if (!data) throw new Error("This attachment is unavailable.");
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes]));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

window.addEventListener("beforeunload", () => db?.flush());
