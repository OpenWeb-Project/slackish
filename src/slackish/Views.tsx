import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { EventCard } from "./Cards";
import { MessageItem } from "./Channel";
import { SECTIONS } from "./seed";
import { channelGlyph } from "./Shell";
import {
  A,
  activityItems,
  activitySince,
  chanLabel,
  chanOf,
  dmOthers,
  msgOf,
  myThreads,
  plainText,
  set,
  unreadOf,
  useS,
} from "./store";
import type { ChapterId, Message, State } from "./types";
import { Avatar, AvatarStack, Empty, Icon, RoleBadge } from "./ui";
import { CHAPTERS, CRAFTS, ago, fmtStamp, greeting } from "./util";

function ViewHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="view-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="view-tools">{children}</div>
    </header>
  );
}

function Chips<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: [T, string, number?][];
}) {
  return (
    <div className="chips" role="tablist">
      {options.map(([id, label, n]) => (
        <button
          key={id}
          role="tab"
          aria-selected={value === id}
          className={"chip-btn" + (value === id ? " is-on" : "")}
          onClick={() => onChange(id)}
        >
          {label}
          {n !== undefined && <span>{n}</span>}
        </button>
      ))}
    </div>
  );
}

const where = (s: State, m: Message) => {
  const c = chanOf(s, m.channelId);
  if (!c) return "";
  return c.kind === "dm" ? chanLabel(s, c) : "#" + c.name;
};

// ---------------- threads ----------------

export function ThreadsView() {
  const s = useS();
  const threads = myThreads(s);
  const unread = threads.reduce((n, t) => n + t.unread, 0);
  return (
    <main className="main">
      <ViewHead title="Threads" sub="Conversations you started, replied to or were mentioned in">
        {unread > 0 && (
          <button
            className="btn"
            onClick={() =>
              set((st) => ({
                threadRead: Object.fromEntries(threads.map((t) => [t.parent.id, Date.now()])),
                lastRead: { ...st.lastRead, __threads: Date.now() },
              }))
            }
          >
            <Icon name="check" size={15} /> Mark all as read
          </button>
        )}
      </ViewHead>
      <div className="pane-scroll">
        {threads.length === 0 ? (
          <Empty glyph="🧵" title="No threads yet">
            Reply to any message to start one. Threads you take part in collect here.
          </Empty>
        ) : (
          <div className="card-list">
            {threads.map((t) => {
              const c = chanOf(s, t.parent.channelId)!;
              const tail = t.replies.slice(-2);
              const hidden = t.replies.length - tail.length;
              const people = [...new Set([t.parent.userId, ...t.replies.map((r) => r.userId)])];
              return (
                <section key={t.parent.id} className={"thread-card" + (t.unread ? " is-unread" : "")}>
                  <header>
                    <button className="thread-chan" onClick={() => A.openChannel(c.id)}>
                      {c.kind === "channel" && channelGlyph(c, 14)} {chanLabel(s, c)}
                    </button>
                    <span className="thread-people">
                      {people.map((id) => (id === s.me ? "you" : s.users[id]?.name.split(" ")[0])).join(", ")}
                    </span>
                    {t.unread > 0 && <span className="badge">{t.unread} new</span>}
                  </header>
                  <MessageItem m={t.parent} s={s} inThread context />
                  {hidden > 0 && (
                    <button className="thread-more" onClick={() => A.panel({ type: "thread", id: t.parent.id })}>
                      Show {hidden} earlier {hidden === 1 ? "reply" : "replies"}
                    </button>
                  )}
                  {tail.map((r) => (
                    <MessageItem key={r.id} m={r} s={s} inThread context />
                  ))}
                  <button className="thread-reply" onClick={() => A.panel({ type: "thread", id: t.parent.id })}>
                    <Icon name="reply" size={15} /> Reply
                  </button>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

// ---------------- activity ----------------

export function ActivityView() {
  const s = useS();
  const [tab, setTab] = useState<"all" | "mention" | "thread" | "reaction">("all");
  const since = useRef(activitySince(s));
  useEffect(() => {
    A.markRead("__activity");
  }, []);
  const items = activityItems(s);
  const shown = tab === "all" ? items : items.filter((i) => i.kind === tab);
  const count = (k: string) => items.filter((i) => i.kind === k).length;

  return (
    <main className="main">
      <ViewHead title="Activity" sub="Mentions, replies and reactions to your messages">
        <Chips
          value={tab}
          onChange={setTab}
          options={[
            ["all", "All", items.length],
            ["mention", "Mentions", count("mention")],
            ["thread", "Threads", count("thread")],
            ["reaction", "Reactions", count("reaction")],
          ]}
        />
      </ViewHead>
      <div className="pane-scroll">
        {shown.length === 0 ? (
          <Empty glyph="🔔" title="All quiet">
            When someone mentions you, replies to your thread or reacts to a message, it shows up here.
          </Empty>
        ) : (
          <div className="activity-list">
            {shown.map((i) => {
              const u = s.users[i.userId];
              const isNew = i.kind !== "reaction" && i.ts > since.current;
              const what =
                i.kind === "mention"
                  ? "mentioned you in"
                  : i.kind === "thread"
                    ? "replied to a thread in"
                    : `${i.count! > 1 ? `and ${i.count! - 1} more ` : ""}reacted in`;
              const body = plainText(s, i.msg.text) || "Shared an attachment";
              return (
                <button
                  key={i.id}
                  className={"activity-row" + (isNew ? " is-new" : "")}
                  onClick={() => A.jumpTo(i.msg.id)}
                >
                  <span className="activity-icon">
                    {i.kind === "reaction" ? (
                      <span className="activity-emoji">{i.emoji}</span>
                    ) : (
                      <Avatar user={u} size={36} />
                    )}
                    <span className={"activity-kind kind-" + i.kind}>
                      <Icon name={i.kind === "mention" ? "at" : i.kind === "thread" ? "reply" : "smile"} size={11} />
                    </span>
                  </span>
                  <span className="activity-main">
                    <span className="activity-top">
                      <strong>{u?.name}</strong> {what} <strong>{where(s, i.msg)}</strong>
                    </span>
                    <span className="activity-body">{body.length > 180 ? body.slice(0, 180) + "…" : body}</span>
                  </span>
                  <time>{ago(i.ts)}</time>
                  {isNew && <span className="new-dot" aria-label="New" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

// ---------------- later ----------------

export function LaterView() {
  const s = useS();
  const [tab, setTab] = useState<"todo" | "done">("todo");
  const rows = s.saved
    .map((x) => ({ x, m: msgOf(s, x.id) }))
    .filter((r): r is { x: (typeof s.saved)[number]; m: Message } => !!r.m);
  const todo = rows.filter((r) => !r.x.done);
  const done = rows.filter((r) => r.x.done);
  const shown = tab === "todo" ? todo : done;
  return (
    <main className="main">
      <ViewHead title="Later" sub="Messages you saved to come back to">
        <Chips
          value={tab}
          onChange={setTab}
          options={[
            ["todo", "In progress", todo.length],
            ["done", "Completed", done.length],
          ]}
        />
      </ViewHead>
      <div className="pane-scroll">
        {shown.length === 0 ? (
          <Empty
            glyph={tab === "todo" ? "🔖" : "✅"}
            title={tab === "todo" ? "Nothing saved" : "Nothing completed yet"}
          >
            {tab === "todo"
              ? "Hover a message and choose the bookmark to save it for later. Roles in #jobs have their own save button."
              : "Tick off a saved message and it moves here."}
          </Empty>
        ) : (
          <div className="card-list">
            {shown.map(({ x, m }) => (
              <section key={x.id} className="later-card">
                <header>
                  <button className="thread-chan" onClick={() => A.jumpTo(m.id)}>
                    {where(s, m)}
                  </button>
                  <span className="thread-people">Saved {ago(x.at)}</span>
                  <span className="later-actions">
                    <button className="btn" onClick={() => A.savedDone(x.id, !x.done)}>
                      <Icon name={x.done ? "refresh" : "check"} size={15} /> {x.done ? "Move back" : "Mark complete"}
                    </button>
                    <button className="btn btn-quiet" onClick={() => A.toggleSave(x.id)}>
                      Remove
                    </button>
                  </span>
                </header>
                <MessageItem m={m} s={s} inThread context />
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export function DraftsView() {
  const s = useS();
  const drafts = Object.entries(s.drafts).flatMap(([key, text]) => {
    const parent = key.startsWith("t:") ? msgOf(s, key.slice(2)) : undefined;
    const channel = chanOf(s, parent?.channelId ?? key);
    return channel?.joined ? [{ key, text, parent, channel }] : [];
  });

  return (
    <main className="main">
      <ViewHead title="Drafts" sub="Unsent messages saved in this browser" />
      <div className="pane-scroll">
        {drafts.length === 0 ? (
          <Empty glyph="✎" title="No drafts">
            Unsent messages will appear here while you write.
          </Empty>
        ) : (
          <div className="card-list">
            {drafts.map(({ key, text, parent, channel }) => (
              <section key={key} className="later-card draft-card">
                <header>
                  <button
                    className="thread-chan"
                    onClick={() => (parent ? A.jumpTo(parent.id) : A.openChannel(channel.id))}
                  >
                    {parent && "Thread in "}
                    {channel.kind === "dm" ? chanLabel(s, channel) : "#" + channel.name}
                  </button>
                  <div className="later-actions">
                    <button className="btn btn-quiet" onClick={() => A.draft(key, "")}>
                      Discard draft
                    </button>
                  </div>
                </header>
                <p>{text}</p>
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

// ---------------- direct messages ----------------

export function DmsView() {
  const s = useS();
  const [q, setQ] = useState("");
  const rows = s.channels
    .filter((c) => c.kind === "dm")
    .map((c) => {
      const msgs = s.messages.filter((m) => m.channelId === c.id && !m.threadId && m.kind !== "ephemeral");
      return { c, last: msgs[msgs.length - 1], unread: unreadOf(s, c).count };
    })
    .filter((r) => chanLabel(s, r.c).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.last?.ts ?? b.c.createdAt) - (a.last?.ts ?? a.c.createdAt));
  return (
    <main className="main">
      <ViewHead title="Direct messages" sub="One to one and small group conversations">
        <button className="btn btn-primary" onClick={() => A.modal({ type: "newDm" })}>
          <Icon name="compose" size={15} /> New message
        </button>
      </ViewHead>
      <div className="pane-scroll">
        <div className="narrow">
          <input
            className="input"
            placeholder="Find a conversation"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Find a conversation"
          />
          <div className="dm-list">
            {rows.map(({ c, last, unread }) => {
              const others = dmOthers(s, c).map((id) => s.users[id]);
              const preview = last
                ? (last.userId === s.me
                    ? "You: "
                    : others.length > 1
                      ? `${s.users[last.userId]?.name.split(" ")[0]}: `
                      : "") + (plainText(s, last.text) || "Shared an attachment")
                : "No messages yet";
              return (
                <button
                  key={c.id}
                  className={"dm-row" + (unread ? " is-unread" : "")}
                  onClick={() => A.openChannel(c.id)}
                >
                  {others.length === 1 ? (
                    <Avatar user={others[0]} size={40} presence />
                  ) : (
                    <AvatarStack users={others} size={28} max={2} />
                  )}
                  <span className="dm-main">
                    <strong>{chanLabel(s, c)}</strong>
                    <span>{preview}</span>
                  </span>
                  <time>{last ? ago(last.ts) : ""}</time>
                  {unread > 0 && <span className="badge">{unread}</span>}
                </button>
              );
            })}
            {!rows.length && <p className="panel-note">No conversations match "{q}".</p>}
          </div>
        </div>
      </div>
    </main>
  );
}

// ---------------- hui ----------------

export function HuiView() {
  const s = useS();
  const [filter, setFilter] = useState<"all" | "mine" | ChapterId | "online">("all");
  const me = s.users[s.me];
  const upcoming = s.events
    .filter((e) => e.start + e.durationMin * 60000 > Date.now())
    .sort((a, b) => a.start - b.start);
  const shown = upcoming.filter((e) =>
    filter === "all" ? true : filter === "mine" ? e.going.includes(s.me) : e.chapter === filter,
  );
  const mine = upcoming.filter((e) => e.going.includes(s.me));
  const local = upcoming.find((e) => e.chapter === me.chapter);
  const groups = new Map<string, typeof shown>();
  for (const e of shown) {
    const key = new Date(e.start).toLocaleDateString("en-NZ", { month: "long", year: "numeric" });
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  const chapters = (Object.keys(CHAPTERS) as (ChapterId | "online")[]).filter((k) =>
    upcoming.some((e) => e.chapter === k),
  );

  return (
    <main className="main">
      <ViewHead title="Events" sub="Meetups, workshops and the conference across New Zealand">
        <button className="btn btn-primary" onClick={() => A.modal({ type: "newHui" })}>
          <Icon name="plus" size={15} /> Propose an event
        </button>
      </ViewHead>
      <div className="pane-scroll">
        <div className="hui">
          <div className="hui-summary">
            <div>
              <strong>{mine.length}</strong>
              <span>events you’re attending</span>
            </div>
            <div>
              <strong>{upcoming.length}</strong>
              <span>coming up across New Zealand</span>
            </div>
            <div className="hui-next">
              <span>Next in {CHAPTERS[me.chapter].en}</span>
              <strong>
                {local
                  ? `${local.title}, ${new Date(local.start).toLocaleDateString("en-NZ", { weekday: "short", day: "numeric", month: "short" })}`
                  : "Nothing scheduled yet. Propose one."}
              </strong>
            </div>
          </div>
          <Chips
            value={filter}
            onChange={setFilter}
            options={[
              ["all", "All events", upcoming.length],
              ["mine", "Going", mine.length],
              ...chapters.map((k) => [k, CHAPTERS[k].en] as [ChapterId | "online", string]),
            ]}
          />
          {shown.length === 0 ? (
            <Empty glyph="🗓️" title={filter === "mine" ? "You have not RSVPed to anything yet" : "No events here yet"}>
              {filter === "mine"
                ? "Choose All events and RSVP to one that suits."
                : "Be the one who starts it. Propose an event and it will be shared with the chapter."}
            </Empty>
          ) : (
            [...groups.entries()].map(([month, list]) => (
              <section key={month} className="hui-month">
                <h2>{month}</h2>
                {list.map((e) => (
                  <EventCard key={e.id} ev={e} wide />
                ))}
              </section>
            ))
          )}
        </div>
      </div>
    </main>
  );
}

// ---------------- whānau ----------------

export function WhanauView() {
  const s = useS();
  const [q, setQ] = useState("");
  const [chapter, setChapter] = useState<"all" | ChapterId>("all");
  const [craft, setCraft] = useState("");
  const [mentoring, setMentoring] = useState<"all" | "offering" | "seeking">("all");
  const people = Object.values(s.users).filter((u) => u.role !== "app");
  const needle = q.trim().toLowerCase();
  const shown = people
    .filter((u) => chapter === "all" || u.chapter === chapter)
    .filter((u) => !craft || u.crafts.includes(craft))
    .filter((u) => mentoring === "all" || u.mentoring === mentoring)
    .filter((u) => !needle || [u.name, u.title, u.org, ...u.crafts].join(" ").toLowerCase().includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name));
  const dirty = q || chapter !== "all" || craft || mentoring !== "all";

  return (
    <main className="main">
      <ViewHead
        title="People"
        sub={`${greeting()}. ${people.length} product people, from Auckland to Dunedin and beyond`}
      />
      <div className="pane-scroll">
        <div className="whanau">
          <div className="filters">
            <div className="search-field">
              <Icon name="search" size={15} />
              <input
                placeholder="Search by name, role, company or craft"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search members"
              />
            </div>
            <select
              className="select"
              value={craft}
              onChange={(e) => setCraft(e.target.value)}
              aria-label="Filter by craft"
            >
              <option value="">Any craft</option>
              {CRAFTS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              className="select"
              value={mentoring}
              onChange={(e) => setMentoring(e.target.value as typeof mentoring)}
              aria-label="Filter by mentoring"
            >
              <option value="all">Mentoring: anyone</option>
              <option value="offering">Offering mentoring</option>
              <option value="seeking">Seeking a mentor</option>
            </select>
            {dirty && (
              <button
                className="btn btn-quiet"
                onClick={() => {
                  setQ("");
                  setChapter("all");
                  setCraft("");
                  setMentoring("all");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          <Chips
            value={chapter}
            onChange={setChapter}
            options={[
              ["all", "Everywhere", people.length],
              ...(Object.keys(CHAPTERS) as (ChapterId | "online")[])
                .filter((k): k is ChapterId => k !== "online")
                .map(
                  (k) =>
                    [k, CHAPTERS[k].en, people.filter((u) => u.chapter === k).length] as [ChapterId, string, number],
                ),
            ]}
          />
          {shown.length === 0 ? (
            <Empty glyph="🔍" title="Nobody matches those filters">
              Loosen a filter or clear them all to see everyone.
            </Empty>
          ) : (
            <div className="people-grid">
              {shown.map((u) => (
                <article key={u.id} className="person">
                  <button className="person-main" onClick={() => A.panel({ type: "profile", id: u.id })}>
                    <Avatar user={u} size={52} presence />
                    <span>
                      <strong>
                        {u.name}
                        {u.id === s.me ? " (you)" : ""}
                      </strong>
                      <em>
                        {u.title}
                        {u.org ? `, ${u.org}` : ""}
                      </em>
                    </span>
                  </button>
                  <div className="person-tags">
                    <span className="tag">
                      <Icon name="mapPin" size={12} /> {CHAPTERS[u.chapter].en}
                    </span>
                    <RoleBadge user={u} />
                    {u.mentoring && (
                      <span className={"tag tag-" + u.mentoring}>
                        {u.mentoring === "offering" ? "Offering mentoring" : "Seeking a mentor"}
                      </span>
                    )}
                  </div>
                  <div className="person-crafts">{u.crafts.slice(0, 3).join(", ") || "No craft listed yet"}</div>
                  {u.id !== s.me && (
                    <button className="btn person-msg" onClick={() => A.openDm([u.id])}>
                      <Icon name="dm" size={15} /> Message
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

// ---------------- browse channels ----------------

export function BrowseView() {
  const s = useS();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "joined" | "other">("all");
  const all = s.channels.filter((c) => c.kind === "channel" && (!c.isPrivate || c.joined));
  const needle = q.trim().toLowerCase();
  const shown = all
    .filter((c) => (filter === "all" ? true : filter === "joined" ? c.joined : !c.joined))
    .filter((c) => !needle || (c.name + " " + c.purpose + " " + c.topic).toLowerCase().includes(needle));
  return (
    <main className="main">
      <ViewHead title="Browse channels" sub={`${all.length} channels, ${all.filter((c) => c.joined).length} joined`}>
        <button className="btn btn-primary" onClick={() => A.modal({ type: "createChannel" })}>
          <Icon name="plus" size={15} /> Create channel
        </button>
      </ViewHead>
      <div className="pane-scroll">
        <div className="browse">
          <div className="filters">
            <div className="search-field">
              <Icon name="search" size={15} />
              <input
                placeholder="Search channels by name or purpose"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search channels"
              />
            </div>
            <Chips
              value={filter}
              onChange={setFilter}
              options={[
                ["all", "All"],
                ["joined", "Joined"],
                ["other", "Not joined"],
              ]}
            />
          </div>
          {shown.length === 0 && (
            <Empty glyph="🧭" title="No channels match">
              Try another word, or create the channel you were looking for.
            </Empty>
          )}
          {SECTIONS.map((sec) => {
            const rows = shown.filter((c) => c.section === sec.id);
            if (!rows.length) return null;
            return (
              <section key={sec.id} className="browse-section">
                <h2>{sec.label}</h2>
                {rows.map((c) => (
                  <div key={c.id} className="browse-row">
                    <button className="browse-main" onClick={() => A.openChannel(c.id)}>
                      <strong>
                        {channelGlyph(c, 15)} {c.name}
                      </strong>
                      <span>
                        {c.joined && (
                          <em className="joined">
                            <Icon name="check" size={12} /> Joined
                          </em>
                        )}
                        {c.members.length} members
                        {c.purpose ? `. ${c.purpose}` : ""}
                      </span>
                    </button>
                    <button className="btn" onClick={() => A.openChannel(c.id)}>
                      {c.joined ? "Open" : "Preview"}
                    </button>
                    {c.joined ? (
                      <button className="btn btn-quiet" onClick={() => A.leave(c.id)}>
                        Leave
                      </button>
                    ) : (
                      <button className="btn btn-primary" onClick={() => (A.join(c.id), A.openChannel(c.id))}>
                        Join
                      </button>
                    )}
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}

// ---------------- search ----------------

function parseQuery(q: string) {
  let from = "";
  let inn = "";
  const has: string[] = [];
  const words: string[] = [];
  for (const tok of q.split(/\s+/)) {
    if (/^from:/i.test(tok)) from = tok.slice(5).replace(/^@/, "").toLowerCase();
    else if (/^in:/i.test(tok)) inn = tok.slice(3).replace(/^#/, "").toLowerCase();
    else if (/^has:/i.test(tok)) has.push(tok.slice(4).toLowerCase());
    else if (tok) words.push(tok);
  }
  return { from, inn, has, text: words.join(" ").toLowerCase() };
}

function attachmentText(m: Message): string {
  return (m.attachments ?? [])
    .map((a) => {
      if (a.type === "job") return `${a.role} ${a.company} ${a.location} ${a.blurb}`;
      if (a.type === "poll") return `${a.question} ${a.options.map((o) => o.text).join(" ")}`;
      if (a.type === "link") return `${a.title} ${a.desc}`;
      if (a.type === "file" || a.type === "image") return a.name;
      return "";
    })
    .join(" ");
}

export function SearchView({ q }: { q: string }) {
  const s = useS();
  const [tab, setTab] = useState<"messages" | "channels" | "people">("messages");
  const p = useMemo(() => parseQuery(q), [q]);

  const messages = useMemo(() => {
    const out: Message[] = [];
    for (const m of s.messages) {
      if (m.kind) continue;
      const c = chanOf(s, m.channelId);
      if (!c || (c.isPrivate && !c.joined) || (c.kind === "dm" && !c.joined)) continue;
      if (p.from) {
        const u = s.users[m.userId];
        const ok =
          p.from === "me"
            ? m.userId === s.me
            : u && (u.handle.includes(p.from) || u.name.toLowerCase().includes(p.from));
        if (!ok) continue;
      }
      if (p.inn && !(c.kind === "channel" ? c.name.includes(p.inn) : chanLabel(s, c).toLowerCase().includes(p.inn)))
        continue;
      let ok = true;
      for (const h of p.has) {
        const att = m.attachments ?? [];
        if (h === "link") ok = ok && (/https?:\/\//.test(m.text) || att.some((a) => a.type === "link"));
        else if (h === "file") ok = ok && att.some((a) => a.type === "file" || a.type === "image");
        else if (h === "pin") ok = ok && !!m.pinnedBy;
        else if (h === "reaction") ok = ok && m.reactions.length > 0;
        else if (h === "poll") ok = ok && att.some((a) => a.type === "poll");
        else if (h === "hui" || h === "event") ok = ok && att.some((a) => a.type === "event");
        else if (h === "mahi" || h === "job") ok = ok && att.some((a) => a.type === "job");
      }
      if (!ok) continue;
      if (p.text && !(plainText(s, m.text) + " " + attachmentText(m)).toLowerCase().includes(p.text)) continue;
      out.push(m);
    }
    return out.reverse().slice(0, 80);
  }, [s.messages, s.channels, p]);

  const text = p.text || p.inn || p.from;
  const channels = text
    ? s.channels.filter(
        (c) =>
          c.kind === "channel" &&
          (!c.isPrivate || c.joined) &&
          (c.name + " " + c.purpose).toLowerCase().includes(p.text || p.inn),
      )
    : [];
  const people = text
    ? Object.values(s.users).filter((u) =>
        [u.name, u.title, u.org, u.handle, ...u.crafts]
          .join(" ")
          .toLowerCase()
          .includes(p.text || p.from),
      )
    : [];

  return (
    <main className="main">
      <ViewHead
        title={`Results for "${q}"`}
        sub="Search understands from:@name, in:#channel and has:link, file, pin, reaction, poll, event or job"
      >
        <Chips
          value={tab}
          onChange={setTab}
          options={[
            ["messages", "Messages", messages.length],
            ["channels", "Channels", channels.length],
            ["people", "People", people.length],
          ]}
        />
      </ViewHead>
      <div className="pane-scroll">
        {tab === "messages" &&
          (messages.length ? (
            <div className="card-list">
              {messages.map((m) => (
                <section key={m.id} className="later-card">
                  <header>
                    <button className="thread-chan" onClick={() => A.jumpTo(m.id)}>
                      {where(s, m)}
                    </button>
                    <span className="thread-people">
                      {fmtStamp(m.ts)}
                      {m.threadId ? ", in a thread" : ""}
                    </span>
                  </header>
                  <MessageItem m={m} s={s} inThread context hl={p.text} />
                </section>
              ))}
            </div>
          ) : (
            <Empty glyph="🔍" title="No messages match">
              Check the spelling, try fewer words, or drop a filter.
            </Empty>
          ))}
        {tab === "channels" &&
          (channels.length ? (
            <div className="browse">
              {channels.map((c) => (
                <div key={c.id} className="browse-row">
                  <button className="browse-main" onClick={() => A.openChannel(c.id)}>
                    <strong>
                      {channelGlyph(c, 15)} {c.name}
                    </strong>
                    <span>
                      {c.members.length} members. {c.purpose}
                    </span>
                  </button>
                  <button className="btn" onClick={() => A.openChannel(c.id)}>
                    {c.joined ? "Open" : "Preview"}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <Empty glyph="🧭" title="No channels match" />
          ))}
        {tab === "people" &&
          (people.length ? (
            <div className="narrow">
              <div className="member-list">
                {people.map((u) => (
                  <button key={u.id} className="member-row" onClick={() => A.panel({ type: "profile", id: u.id })}>
                    <Avatar user={u} size={36} presence />
                    <span>
                      <strong>{u.name}</strong>
                      <em>
                        {u.role === "app" ? "App" : u.title}
                        {u.org && u.role !== "app" ? `, ${u.org}` : ""}
                      </em>
                    </span>
                    <RoleBadge user={u} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <Empty glyph="👥" title="No people match" />
          ))}
      </div>
    </main>
  );
}
