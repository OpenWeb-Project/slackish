import type { User } from "./types";

export const LEGACY_WORKSPACE = "product-aotearoa";

export function workspaceInput(input: { workspaceId?: string }) {
  const workspaceId = input.workspaceId ?? LEGACY_WORKSPACE;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(workspaceId)) throw new Error("Invalid workspace.");
  return workspaceId;
}

export function workspaceUser(id: string, doc: Record<string, unknown>, role?: string): User {
  return {
    ...doc,
    id,
    role:
      doc["role"] === "app"
        ? "app"
        : role === "owner" || role === "admin"
          ? "organiser"
          : doc["badge"] === "volunteer"
            ? "volunteer"
            : "member",
  } as User;
}

export const scheduleKey = (workspaceId: string, key: string) => `workspace:${workspaceId}:${key}`;
export interface WorkspaceSummary {
  id: string;
  slug: string;
  name: string;
}

export const BOT_KEYS = ["kaiawhina", "kupu", "huibot", "kawhebot"] as const;
export type BotKey = (typeof BOT_KEYS)[number];
export interface WorkspaceBotSettings {
  bots: Record<BotKey, boolean>;
  kupuChannel: string | null;
  kawheChannel: string | null;
}

export type WorkspaceAction =
  | { action: "create"; name: string; slug: string; channels: string[] }
  | { action: "join"; code: string }
  | { action: "rotateInvite" | "inviteStatus" | "revokeInvite" | "getBots"; workspaceId: string }
  | { action: "saveBots"; workspaceId: string; settings: WorkspaceBotSettings };

export function workspaceHref(slug: string) {
  return `/?workspace=${encodeURIComponent(slug)}`;
}
