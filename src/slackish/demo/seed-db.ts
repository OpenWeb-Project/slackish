import { seedData } from "../seed";
import { BOT_KEYS, LEGACY_WORKSPACE } from "../workspace-scope";
import type { LocalDb } from "./local-db";

export const DEMO_AUTH = "demo-user";
export const DEMO_ME = "me";

/** Fills an empty local database with the demo workspace. */
export async function seedDemo(db: LocalDb) {
  const { users, channels, events, messages } = seedData();
  const ws = LEGACY_WORKSPACE;
  const now = new Date().toISOString();
  db.tables = {
    workspaces: [
      {
        id: ws,
        slug: "product-nz",
        name: "Product New Zealand",
        created_by: DEMO_AUTH,
        settings: { bots: Object.fromEntries(BOT_KEYS.map((k) => [k, true])) },
        created_at: now,
        updated_at: now,
      },
    ],
    profiles: [],
    workspace_members: [],
    workspace_roles: [],
    workspace_member_state: [],
    workspace_live: [],
    channels: [],
    messages: [],
    events: [],
    files: [],
    meta: [],
  };
  for (const u of Object.values(users)) {
    const app = u.role === "app";
    const profileId = app ? u.id : `p-${u.id}`;
    const { role, ...doc } = u;
    db.table("profiles").push({ id: profileId, auth_id: u.id === DEMO_ME ? DEMO_AUTH : null, doc: u });
    db.table("workspace_members").push({
      id: u.id,
      workspace_id: ws,
      profile_id: profileId,
      doc: { ...doc, ...(role === "app" ? { role: "app" } : {}), ...(role === "volunteer" ? { badge: "volunteer" } : {}) },
    });
    db.table("workspace_roles").push({
      workspace_id: ws,
      member_id: u.id,
      role: u.id === DEMO_ME ? "owner" : role === "organiser" ? "admin" : "member",
    });
  }
  await db.from("channels").insert(channels.map((c) => ({ id: c.id, workspace_id: ws, doc: c })));
  await db.from("messages").insert(messages.map((m) => ({ id: m.id, workspace_id: ws, doc: m })));
  await db.from("events").insert(events.map((e) => ({ id: e.id, workspace_id: ws, doc: e })));
  db.flush();
}
