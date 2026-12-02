import { describe, expect, it } from "vitest";
import { LocalDb } from "../slackish/demo/local-db";
import { seedDemo } from "../slackish/demo/seed-db";
import { handle } from "../slackish/core/workspace";

describe("Demo local database", () => {
  it("persists a posted message and reloads it from browser storage", async () => {
    localStorage.clear();
    const db = new LocalDb("t1");
    await seedDemo(db);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await handle(db as any, "me", { op: "send", id: "mtest1234", channelId: "intros", text: "hello demo" });
    db.flush();
    const again = new LocalDb("t1");
    expect(again.table("messages").find((m) => m["id"] === "mtest1234")?.["channel_id"]).toBe("intros");
  });
  it("makes the demo user the workspace owner", async () => {
    const db = new LocalDb("t2");
    await seedDemo(db);
    expect(db.table("workspace_roles").find((r) => r["member_id"] === "me")?.["role"]).toBe("owner");
  });
});
