import { afterEach, describe, expect, it, vi } from "vitest";
import { scheduleKey, workspaceInput, workspaceUser } from "../slackish/workspace-scope";
import { Store, threadEvent } from "../slackish/core/workspace";
import type { Channel, HuiEvent, Message, User } from "../slackish/types";
import { createElement } from "react";
import { act as renderUpdate, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RightPanel } from "../slackish/Panels";
import { set } from "../slackish/store";
import { runOp } from "../slackish/net";

describe("Workspace boundaries", () => {
  it("defaults older clients to the existing workspace", () => {
    expect(workspaceInput({})).toBe("product-aotearoa");
  });
  it("uses the selected workspace and rejects invalid identifiers", () => {
    expect(workspaceInput({ workspaceId: "another-workspace" })).toBe("another-workspace");
    expect(() => workspaceInput({ workspaceId: "../other" })).toThrow();
  });
  it("does not grant organiser privileges from a profile document", () => {
    expect(workspaceUser("member-a", { role: "organiser" }, "member").role).toBe("member");
    expect(workspaceUser("member-a", {}, "owner").role).toBe("organiser");
    expect(workspaceUser("member-a", {}, "admin").role).toBe("organiser");
  });
  it("keeps bot schedule claims independent across workspaces", () => {
    expect(scheduleKey("workspace-a", "kupu_day:2026-11-23")).toBe("workspace:workspace-a:kupu_day:2026-11-23");
    expect(scheduleKey("workspace-b", "kupu_day:2026-11-23")).not.toBe(
      scheduleKey("workspace-a", "kupu_day:2026-11-23"),
    );
  });
});

function plannerFixture() {
  const workspaceId = "test-workspace";
  const events = new Map<string, HuiEvent>();
  const messages = new Map<string, Message>();
  const organiser = { id: "organiser", role: "organiser", chapter: "wlg" } as User;
  const member = { id: "member", role: "member", chapter: "akl" } as User;
  const guest = { id: "outsider", role: "organiser" } as User;
  const threadId = "parent";
  const channel = {
    id: "private",
    kind: "channel",
    isPrivate: true,
    members: [member.id, organiser.id],
  } as Channel;
  messages.set(threadId, {
    id: threadId,
    channelId: channel.id,
    userId: member.id,
    text: "Meet up?",
    ts: 1,
    reactions: [],
  });
  const tables = { events, messages };
  let failAfterInsert = false;
  // Simulate only the inserts and compare-and-swap updates used by the workflow.
  const db = {
    from(table: keyof typeof tables) {
      return {
        async upsert(
          row: { id: string; workspace_id: string; doc: Message & HuiEvent },
          options: { ignoreDuplicates: boolean; onConflict: string },
        ) {
          expect(row.workspace_id).toBe(workspaceId);
          expect(options).toEqual({ onConflict: "workspace_id,id", ignoreDuplicates: true });
          if (!tables[table].has(row.id)) tables[table].set(row.id, structuredClone(row.doc));
          if (table === "events" && failAfterInsert) {
            failAfterInsert = false;
            throw new Error("Lost acknowledgement");
          }
          return { data: null, error: null };
        },
        update({ doc }: { doc: Message }) {
          const filters = new Map<string, string>();
          return {
            eq(key: string, value: string) {
              filters.set(key, value);
              return this;
            },
            async select() {
              expect(filters.get("workspace_id")).toBe(workspaceId);
              const current = messages.get(filters.get("id")!);
              const matches =
                current && String(current.eventPlan?.revision) === filters.get("doc->eventPlan->>revision");
              if (matches) messages.set(doc.id, structuredClone(doc));
              return { data: matches ? [{ id: doc.id }] : [], error: null };
            },
          };
        },
      };
    },
  };
  const store = new Store(db as unknown as Store["db"], workspaceId);
  for (const person of [member, organiser, guest]) store.users.set(person.id, person);
  store.channels.set(channel.id, channel);
  store.getMsg = async (id) => structuredClone(messages.get(String(id)) ?? null);
  store.getEvent = async (id) => structuredClone(events.get(String(id)) ?? null);
  const record = () => messages.get("plan:" + threadId)?.eventPlan;
  const act = (person: User, action: string, args: Record<string, unknown> = {}) =>
    threadEvent(store, person, {
      op: "threadEvent",
      threadId,
      action,
      revision: record()?.revision ?? 0,
      ...args,
    });
  const dates = [Date.now() + 86400000, Date.now() + 172800000];
  const share = (times = dates) => act(member, "share", { dates: times, title: "Design meetup", venue: "Studio 2" });
  return {
    act,
    share,
    dates,
    member,
    organiser,
    guest,
    events,
    messages,
    record,
    channel,
    loseAck: () => {
      failAfterInsert = true;
    },
  };
}

describe("Thread-to-event pilot", () => {
  it("keeps one proposed time under review until a channel organiser approves", async () => {
    const f = plannerFixture();
    await f.share([f.dates[0]]);
    expect(f.record()?.stage).toBe("review");
    expect((await f.act(f.member, "approve", { start: f.dates[0] }))[0].t).toBe("error");
    expect((await f.act(f.guest, "approve", { start: f.dates[0] }))[0].t).toBe("error");
    expect(f.events.size).toBe(0);
    await f.act(f.organiser, "approve", { start: f.dates[0] });
    expect([...f.events.values()]).toMatchObject([
      {
        channelId: f.channel.id,
        sourceThreadId: "parent",
        host: f.organiser.id,
        start: f.dates[0],
      },
    ]);
  });
  it("retains concurrent votes, lets a voter switch, and locks the winning time", async () => {
    const f = plannerFixture();
    await f.share();
    await Promise.all([
      f.act(f.member, "vote", { start: f.dates[0] }),
      f.act(f.organiser, "vote", { start: f.dates[1] }),
    ]);
    expect(Object.keys(f.record()!.votes)).toHaveLength(2);
    await f.act(f.member, "vote", { start: f.dates[1] });
    await f.act(f.member, "close");
    expect(f.record()?.start).toBe(f.dates[1]);
    expect((await f.act(f.member, "vote", { start: f.dates[0] }))[0].t).toBe("error");
    expect((await f.act(f.organiser, "approve", { start: f.dates[0] }))[0].t).toBe("error");
  });
  it.each([true, false])("requires an explicit choice after a tie, including no votes (%s)", async (withVotes) => {
    const f = plannerFixture();
    await f.share();
    if (withVotes) {
      await f.act(f.member, "vote", { start: f.dates[0] });
      await f.act(f.organiser, "vote", { start: f.dates[1] });
    }
    await f.act(f.member, "close");
    expect(f.record()?.start).toBeUndefined();
    expect((await f.act(f.organiser, "approve"))[0].t).toBe("error");
    await f.act(f.organiser, "approve", { start: f.dates[1] });
    expect(f.record()?.stage).toBe("published");
  });
  it("resumes after a lost event acknowledgement without creating another card or overwriting RSVPs", async () => {
    const f = plannerFixture();
    await f.share([f.dates[0]]);
    f.loseAck();
    await expect(f.act(f.organiser, "approve", { start: f.dates[0] })).rejects.toThrow("Lost acknowledgement");
    expect(f.record()?.stage).toBe("publishing");
    const event = [...f.events.values()][0];
    event.going.push(f.member.id);
    await Promise.all([f.act(f.organiser, "approve"), f.act(f.organiser, "approve")]);
    expect(f.record()?.stage).toBe("published");
    expect(f.events.size).toBe(1);
    expect(event.going).toContain(f.member.id);
    expect([...f.messages.values()].flatMap((m) => m.attachments ?? [])).toEqual([
      { type: "event", eventId: event.id },
    ]);
  });
  it("rejects private-channel outsiders, DMs, repeated dates and stale approvals", async () => {
    const f = plannerFixture();
    expect((await f.act(f.guest, "share", { dates: f.dates, title: "Meet", venue: "Studio" }))[0].t).toBe("error");
    expect((await f.share([f.dates[0], f.dates[0]]))[0].t).toBe("error");
    expect((await f.share([1]))[0].t).toBe("error");
    f.channel.kind = "dm";
    expect((await f.share())[0].t).toBe("error");
    f.channel.kind = "channel";
    await f.share([f.dates[0]]);
    const revision = f.record()?.revision;
    await f.act(f.member, "withdraw");
    await f.share([f.dates[0]]);
    expect((await f.act(f.organiser, "approve", { revision, start: f.dates[0] }))[0].t).toBe("error");
    expect(f.events.size).toBe(0);
  });
});

vi.mock("../slackish/net", () => ({ runOp: vi.fn() }));

describe("Event planning inside a thread", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    sessionStorage.clear();
  });
  it("keeps a draft local, posts a poll, reviews the result and opens the source from the calendar", async () => {
    const f = plannerFixture();
    const me = { ...f.organiser, name: "Alex Smith", handle: "alex", color: "#185d50", crafts: [] };
    const channel = { ...f.channel, name: "meetups", joined: true };
    set(() => ({
      workspace: { id: "test-workspace", slug: "test", name: "Test workspace" },
      me: me.id,
      users: { [me.id]: me },
      channels: [channel],
      events: [],
      messages: [{ ...f.messages.get("parent")!, userId: me.id }],
      view: { type: "channel", id: channel.id },
      panel: { type: "thread", id: "parent" },
    }));
    vi.mocked(runOp).mockImplementation(async ({ data }) => {
      const { action, ...args } = data;
      return f.act(me, String(action), args);
    });
    const panel = render(createElement(RightPanel));
    fireEvent.click(screen.getByRole("button", { name: "Plan an event" }));
    fireEvent.change(screen.getByLabelText("Event title"), { target: { value: "Design meetup" } });
    fireEvent.click(screen.getByRole("button", { name: "Close draft" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue event draft" }));
    expect(screen.getByLabelText("Event title")).toHaveValue("Design meetup");
    expect(runOp).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Venue or meeting link"), {
      target: { value: "Studio 2" },
    });
    const localTime = (date: number) => {
      const d = new Date(date);
      return new Date(date - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
    fireEvent.change(screen.getByLabelText("Date and time"), {
      target: { value: localTime(f.dates[0]) },
    });
    fireEvent.change(screen.getByLabelText("Second time for a poll (optional)"), {
      target: { value: localTime(f.dates[1]) },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post date poll" }));
    const buttons = await screen.findAllByRole("button", { name: /0 votes/ });
    fireEvent.click(buttons[0]);
    await screen.findByRole("button", { name: /1 vote · Your vote/ });
    fireEvent.click(screen.getByRole("button", { name: "Close poll for review" }));
    expect(await screen.findByText(/Approval posts an RSVP card in this thread/)).toHaveTextContent("#meetups");
    expect(f.events.size).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Approve and create event" }));
    await screen.findByRole("heading", { name: "Event created" });
    expect(screen.getByRole("button", { name: "Going" })).toBeEnabled();
    panel.unmount();
    const { EventCard } = await import("../slackish/Cards");
    const { get } = await import("../slackish/store");
    renderUpdate(() => set(() => ({ panel: null, view: { type: "hui" } })));
    render(createElement(EventCard, { ev: [...f.events.values()][0], wide: true }));
    fireEvent.click(screen.getByRole("button", { name: "Open source thread" }));
    await waitFor(() => expect(get().panel).toEqual({ type: "thread", id: "parent" }));
  });
});
