import { useEffect, useRef, useState, type ReactNode } from "react";
import { MessageItem } from "./Channel";
import { EventCard } from "./Cards";
import { runOp } from "./net";
import { Composer } from "./Composer";
import { channelGlyph, startHuddle } from "./Shell";
import { A, applyServer, chanLabel, chanOf, get, msgOf, repliesOf, useS } from "./store";
import type { Channel, Message, State } from "./types";
import { Avatar, Empty, Icon, RoleBadge } from "./ui";
import { CHAPTERS, fmtDate, nzClock } from "./util";

function PanelHead({ title, sub, onBack }: { title: string; sub?: ReactNode; onBack?: () => void }) {
  return (
    <header className="panel-head">
      {onBack && (
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <Icon name="left" />
        </button>
      )}
      <div>
        <h2>{title}</h2>
        {sub && <span>{sub}</span>}
      </div>
      <button className="icon-btn" onClick={() => A.panel(null)} aria-label="Close panel">
        <Icon name="x" />
      </button>
    </header>
  );
}

type EventDraft = { title: string; venue: string; first: string; second: string };
const blankEventDraft: EventDraft = { title: "", venue: "", first: "", second: "" };
const dateLabel = (time: number) =>
  new Date(time).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

function ThreadPlanner({
  parent,
  record,
  s,
  channel,
}: {
  parent: Message;
  record?: Message;
  s: State;
  channel: Channel;
}) {
  const plan = record?.eventPlan;
  const key = JSON.stringify(["thread-event", s.workspace?.id, s.me, parent.id]);
  const [draft, setDraft] = useState<EventDraft>(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(key) ?? "null");
      if (stored && Object.keys(blankEventDraft).every((k) => typeof stored[k] === "string")) return stored;
    } catch {
      /* Storage may be disabled. The draft still works in memory. */
    }
    return blankEventDraft;
  });
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const organiser = s.users[s.me]?.role === "organiser";
  const manages = channel.joined && (organiser || record?.userId === s.me);
  const scope = s.workspace?.id;
  function editDraft(field: keyof EventDraft, value: string) {
    const next = { ...draft, [field]: value };
    setDraft(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* In-memory fallback. */
    }
  }
  async function act(action: string, fields: Record<string, unknown> = {}) {
    if (!scope || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await runOp({
        data: {
          op: "threadEvent",
          workspaceId: scope,
          threadId: parent.id,
          action,
          revision: plan?.revision ?? 0,
          ...fields,
        },
      });
      if (get().workspace?.id !== scope || get().me !== s.me || !chanOf(get(), channel.id)?.joined) return;
      for (const ev of result) {
        if (ev.t === "error") {
          setError(ev.text);
          return;
        }
        applyServer(ev);
      }
      if (action === "share") {
        setOpen(false);
        setDraft(blankEventDraft);
        try {
          sessionStorage.removeItem(key);
        } catch {
          /* In-memory fallback. */
        }
      }
      setChoice(0);
    } catch {
      setError("The update could not be confirmed. Reopen this thread or try again.");
    } finally {
      setBusy(false);
    }
  }
  const feedback = error && (
    <small className="error" role="alert">
      {error}
    </small>
  );
  if (!plan || plan.stage === "withdrawn") {
    if (!channel.joined) return null;
    if (!open)
      return (
        <div className="thread-plan-entry">
          {plan && <small>Previous proposal withdrawn</small>}
          <button className="btn" onClick={() => setOpen(true)}>
            <Icon name="calendar" size={15} />
            {draft.title || draft.first || draft.venue ? "Continue event draft" : "Plan an event"}
          </button>
        </div>
      );
    return (
      <form
        className="thread-event-plan"
        aria-label="Private event draft"
        onSubmit={(e) => {
          e.preventDefault();
          const dates = [draft.first, draft.second].filter(Boolean).map((value) => new Date(value).getTime());
          if (
            !draft.title.trim() ||
            !draft.venue.trim() ||
            dates.some((date) => !Number.isFinite(date) || date <= Date.now()) ||
            new Set(dates).size !== dates.length
          ) {
            setError("Add a title, venue and different future times.");
            return;
          }
          void act("share", { title: draft.title, venue: draft.venue, dates });
        }}
      >
        <h3>Plan an event</h3>
        <p>This draft stays in this browser tab until you share it in #{channel.name}.</p>
        <label className="field">
          <span>Event title</span>
          <input
            required
            className="input"
            maxLength={120}
            value={draft.title}
            onChange={(e) => editDraft("title", e.target.value)}
          />
        </label>
        <label className="field">
          <span>Venue or meeting link</span>
          <input
            required
            className="input"
            maxLength={160}
            value={draft.venue}
            onChange={(e) => editDraft("venue", e.target.value)}
          />
        </label>
        <label className="field">
          <span>Date and time</span>
          <input
            required
            className="input"
            type="datetime-local"
            value={draft.first}
            onChange={(e) => editDraft("first", e.target.value)}
          />
        </label>
        <label className="field">
          <span>Second time for a poll (optional)</span>
          <input
            className="input"
            type="datetime-local"
            value={draft.second}
            onChange={(e) => editDraft("second", e.target.value)}
          />
        </label>
        <p>Times are in {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p>
        <div className="plan-actions">
          <button disabled={busy} className="btn btn-primary">
            {draft.second ? "Post date poll" : "Request organiser review"}
          </button>
          <button type="button" disabled={busy} className="btn" onClick={() => setOpen(false)}>
            Close draft
          </button>
        </div>
        {feedback}
      </form>
    );
  }
  if (plan.stage === "published") {
    const ev = s.events.find((e) => e.sourceThreadId === parent.id);
    return (
      <div className="thread-event-plan" data-mid={record?.id}>
        <h3>Event created</h3>
        {ev ? (
          <EventCard ev={ev} />
        ) : (
          <p>
            {plan.title} · {dateLabel(plan.start!)}
          </p>
        )}
      </div>
    );
  }
  const start = plan.start ?? (plan.dates.includes(choice) ? choice : 0);
  const poll = plan.stage === "poll";
  return (
    <section className="thread-event-plan" aria-label="Thread event plan" data-mid={record?.id}>
      <strong className="plan-status">
        {poll ? "Date poll" : plan.stage === "publishing" ? "Approval recorded" : "Organiser review"}
      </strong>
      <h3>{plan.title}</h3>
      <p>{plan.venue}</p>
      {poll ? (
        <>
          <p>Pick one time. You can change your vote until the poll closes.</p>
          <div className="plan-dates">
            {plan.dates.map((date) => {
              const votes = Object.values(plan.votes).filter((v) => v === date).length;
              const selected = plan.votes[s.me] === date;
              return (
                <button
                  key={date}
                  disabled={busy || !channel.joined}
                  className={selected ? "btn btn-on" : "btn"}
                  aria-pressed={selected}
                  onClick={() => act("vote", { start: date })}
                >
                  {dateLabel(date)} · {votes} {votes === 1 ? "vote" : "votes"}
                  {selected && " · Your vote"}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          {plan.start ? (
            <p>
              <strong>{dateLabel(plan.start)}</strong>
            </p>
          ) : (
            <>
              <p>The poll closed without a winning time. An organiser chooses the date.</p>
              {organiser && channel.joined && (
                <label className="field">
                  <span>Event time</span>
                  <select className="select" value={start} onChange={(e) => setChoice(Number(e.target.value))}>
                    <option value={0}>Choose a time</option>
                    {plan.dates.map((d) => (
                      <option key={d} value={d}>
                        {dateLabel(d)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
          <p>
            60 minutes · 20 places. Approval posts an RSVP card in this thread and lists the event in Events for people
            with access to #{channel.name}.
          </p>
        </>
      )}
      <div className="plan-actions">
        {poll && manages && (
          <button className="btn btn-primary" disabled={busy} onClick={() => act("close")}>
            Close poll for review
          </button>
        )}
        {!poll && organiser && channel.joined && (
          <button className="btn btn-primary" disabled={busy || !start} onClick={() => act("approve", { start })}>
            {plan.stage === "publishing" ? "Finish creating event" : "Approve and create event"}
          </button>
        )}
        {manages && plan.stage !== "publishing" && (
          <button className="btn btn-quiet" disabled={busy} onClick={() => act("withdraw")}>
            Withdraw proposal
          </button>
        )}
      </div>
      {feedback}
    </section>
  );
}

function ThreadPanel({ id, s }: { id: string; s: State }) {
  const parent = msgOf(s, id);
  const scroller = useRef<HTMLDivElement>(null);
  const replies = repliesOf(s, id);
  const count = replies.length;

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, id]);

  useEffect(() => {
    if (s.focusMsg)
      scroller.current?.querySelector(`[data-mid="${CSS.escape(s.focusMsg)}"]`)?.scrollIntoView({ block: "center" });
  }, [id, s.focusMsg]);

  if (!parent) {
    return (
      <>
        <PanelHead title="Thread" />
        <Empty glyph="🧵" title="This thread was deleted" />
      </>
    );
  }
  const c = chanOf(s, parent.channelId)!;
  return (
    <>
      <PanelHead title="Thread" sub={c.kind === "dm" ? chanLabel(s, c) : "#" + c.name} />
      <div className="panel-scroll" ref={scroller}>
        <MessageItem m={parent} s={s} inThread />
        <div className="reply-divider">
          <span>
            {count} {count === 1 ? "reply" : "replies"}
          </span>
        </div>
        {replies.map((r, i) => {
          if (r.eventPlan) return null;
          const prev = replies[i - 1];
          const compact = !!prev && prev.userId === r.userId && !prev.kind && !r.kind && r.ts - prev.ts < 5 * 60000;
          return <MessageItem key={r.id} m={r} s={s} inThread compact={compact} />;
        })}
        {s.workspace && c.kind === "channel" && !parent.kind && !parent.threadId && (
          <ThreadPlanner
            key={JSON.stringify([s.workspace.id, s.me, id])}
            parent={parent}
            channel={c}
            s={s}
            record={replies.find((r) => r.eventPlan)}
          />
        )}
      </div>
      {c.joined ? (
        <Composer channelId={c.id} threadId={id} autoFocus key={id} />
      ) : (
        <p className="panel-note">Join #{c.name} to reply.</p>
      )}
    </>
  );
}

function ProfilePanel({ id, s }: { id: string; s: State }) {
  const u = s.users[id];
  if (!u) return <PanelHead title="Profile" />;
  const me = id === s.me;
  const chapter = CHAPTERS[u.chapter];
  const shared = s.channels.filter((c) => c.kind === "channel" && c.joined && c.members.includes(id)).slice(0, 6);
  const presence = u.presence === "active" ? "Active" : u.presence === "away" ? "Away" : "Notifications paused";
  return (
    <>
      <PanelHead title="Profile" />
      <div className="panel-scroll profile">
        <div className="profile-hero" style={{ background: u.color }}>
          <svg viewBox="0 0 360 150" preserveAspectRatio="none" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <path
                key={i}
                d={`M-10 ${40 + i * 22} C 70 ${10 + i * 20}, 150 ${80 + i * 14}, 220 ${44 + i * 20} S 330 ${20 + i * 22}, 380 ${60 + i * 20}`}
                fill="none"
                stroke="rgba(255,255,255,.22)"
                strokeWidth="1.4"
              />
            ))}
          </svg>
          <Avatar user={u} size={96} />
        </div>
        <div className="profile-body">
          <h3>
            {u.name} {u.pronouns && <span className="pronouns">{u.pronouns}</span>}
          </h3>
          <p className="profile-title">
            {u.title}
            {u.org ? ` at ${u.org}` : ""}
          </p>
          <div className="profile-badges">
            {s.users[s.me]?.role === "organiser" && u.role !== "app" ? (
              <select
                className="select role-select"
                value={u.role}
                onChange={(e) => A.setRole(u.id, e.target.value as typeof u.role)}
                aria-label={`Role for ${u.name}`}
              >
                <option value="member">Member</option>
                <option value="volunteer">Volunteer</option>
                <option value="organiser">Organiser</option>
              </select>
            ) : (
              <RoleBadge user={u} />
            )}
            {u.mentoring && (
              <span className={"tag tag-" + u.mentoring}>
                {u.mentoring === "offering" ? "Offering mentoring" : "Seeking a mentor"}
              </span>
            )}
          </div>
          {u.status && (
            <p className="profile-status">
              <span>{u.status.emoji}</span> {u.status.text}
            </p>
          )}
          <div className="profile-actions">
            {me ? (
              <>
                <button className="btn" onClick={() => A.modal({ type: "status" })}>
                  Set a status
                </button>
                <button className="btn" onClick={() => A.modal({ type: "prefs", tab: "profile" })}>
                  Edit profile
                </button>
              </>
            ) : (
              <>
                <button className="btn btn-primary" onClick={() => A.openDm([id])}>
                  <Icon name="dm" size={15} /> Message
                </button>
                {u.role !== "app" && (
                  <button
                    className="btn"
                    onClick={() => {
                      A.openDm([id]);
                      const v = get().view;
                      if (v.type === "channel") startHuddle(v.id);
                    }}
                  >
                    <Icon name="headphones" size={15} /> Huddle
                  </button>
                )}
              </>
            )}
          </div>
          {u.bio && <p className="profile-bio">{u.bio}</p>}
          <dl className="profile-facts">
            {u.role !== "app" && (
              <>
                <dt>
                  <Icon name="mapPin" size={14} /> Chapter
                </dt>
                <dd>
                  {chapter.en}
                  <span>{chapter.en}</span>
                </dd>
                <dt>
                  <Icon name="clock" size={14} /> Local time
                </dt>
                <dd>{nzClock(chapter.tz)}</dd>
              </>
            )}
            <dt>
              <span className={"presence-dot presence-" + u.presence} /> Presence
            </dt>
            <dd>{u.role === "app" ? "Always on" : presence}</dd>
            <dt>
              <Icon name="calendar" size={14} /> Member since
            </dt>
            <dd>{u.joined}</dd>
          </dl>
          {u.crafts.length > 0 && (
            <>
              <h4>Craft</h4>
              <div className="job-tags">
                {u.crafts.map((c) => (
                  <span key={c} className="tag tag-soft">
                    {c}
                  </span>
                ))}
              </div>
            </>
          )}
          {!me && shared.length > 0 && (
            <>
              <h4>Channels you share</h4>
              <div className="shared">
                {shared.map((c) => (
                  <button key={c.id} className="shared-row" onClick={() => A.openChannel(c.id)}>
                    {channelGlyph(c, 14)} {c.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

function DetailsPanel({ id, tab, s }: { id: string; tab: "about" | "members" | "pins"; s: State }) {
  const c = chanOf(s, id);
  const [q, setQ] = useState("");
  const [editTopic, setEditTopic] = useState<string | null>(null);
  if (!c) return <PanelHead title="Details" />;
  const creator = s.users[c.createdBy];
  const members = c.members
    .map((u) => s.users[u])
    .filter((u) => u && u.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.presence === "active") - Number(a.presence === "active") || a.name.localeCompare(b.name));
  const pins = s.messages.filter((m) => m.channelId === id && m.pinnedBy);
  const setTab = (t: "about" | "members" | "pins") => A.panel({ type: "details", id, tab: t });

  return (
    <>
      <PanelHead
        title={c.kind === "dm" ? chanLabel(s, c) : "#" + c.name}
        sub={c.isPrivate ? "Private channel" : c.kind === "dm" ? "Group conversation" : "Channel"}
      />
      <div className="panel-tabs" role="tablist">
        {(["about", "members", "pins"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            className={"tab" + (tab === t ? " is-on" : "")}
            onClick={() => setTab(t)}
          >
            {t === "about" ? "About" : t === "members" ? `Members ${c.members.length}` : `Pins ${pins.length}`}
          </button>
        ))}
      </div>
      <div className="panel-scroll">
        {tab === "about" && (
          <div className="details">
            <div className="detail-box">
              <div className="detail-row">
                <h4>Topic</h4>
                {c.joined && editTopic === null && (
                  <button className="linkish" onClick={() => setEditTopic(c.topic)}>
                    Edit
                  </button>
                )}
              </div>
              {editTopic !== null ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    A.setTopic(id, editTopic.trim());
                    setEditTopic(null);
                  }}
                >
                  <input
                    className="input"
                    autoFocus
                    value={editTopic}
                    maxLength={120}
                    onChange={(e) => setEditTopic(e.target.value)}
                    aria-label="Channel topic"
                  />
                  <div className="form-actions">
                    <button type="button" className="btn" onClick={() => setEditTopic(null)}>
                      Cancel
                    </button>
                    <button className="btn btn-primary">Save topic</button>
                  </div>
                </form>
              ) : (
                <p>{c.topic || "No topic set."}</p>
              )}
            </div>
            <div className="detail-box">
              <h4>What this channel is for</h4>
              <p>{c.purpose || "No description yet."}</p>
            </div>
            <div className="detail-box">
              <h4>Created</h4>
              <p>
                {creator ? `By ${creator.id === s.me ? "you" : creator.name} on ` : ""}
                {fmtDate(c.createdAt)}
              </p>
            </div>
            {c.announce && (
              <div className="detail-box detail-note">
                <Icon name="megaphone" size={16} />
                <p>Only organisers post here. Everyone can react and reply in threads.</p>
              </div>
            )}
            {c.canvas && (
              <button className="detail-link" onClick={() => A.modal({ type: "canvas", channelId: id })}>
                <Icon name="canvas" size={16} /> {c.canvas.title}
              </button>
            )}
            <div className="detail-actions">
              {c.joined ? (
                <>
                  <button className="btn" onClick={() => A.updateChannel(id, { starred: !c.starred })}>
                    <Icon name="star" size={15} fill={!!c.starred} /> {c.starred ? "Starred" : "Star"}
                  </button>
                  <button className="btn" onClick={() => A.updateChannel(id, { muted: !c.muted })}>
                    <Icon name={c.muted ? "bell" : "bellOff"} size={15} /> {c.muted ? "Unmute" : "Mute"}
                  </button>
                  {c.kind === "channel" && (
                    <button className="btn btn-danger" onClick={() => A.leave(id)}>
                      Leave channel
                    </button>
                  )}
                </>
              ) : (
                <button className="btn btn-primary" onClick={() => A.join(id)}>
                  Join channel
                </button>
              )}
            </div>
          </div>
        )}
        {tab === "members" && (
          <div className="details">
            <input
              className="input"
              placeholder={
                c.joined && c.kind === "channel" ? "Find a member, or search to add someone" : "Find a member"
              }
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Find a member"
            />
            <div className="member-list">
              {members.map((u) => (
                <button key={u.id} className="member-row" onClick={() => A.panel({ type: "profile", id: u.id })}>
                  <Avatar user={u} size={32} presence />
                  <span>
                    <strong>
                      {u.name}
                      {u.id === s.me ? " (you)" : ""}
                    </strong>
                    <em>{u.role === "app" ? "App" : u.title}</em>
                  </span>
                  <RoleBadge user={u} />
                </button>
              ))}
              {!members.length && <p className="panel-note">Nobody here matches "{q}".</p>}
            </div>
            {c.joined && c.kind === "channel" && q.trim() && (
              <>
                <h4 className="mini-head">Not in this channel</h4>
                <div className="member-list">
                  {Object.values(s.users)
                    .filter(
                      (u) =>
                        u.role !== "app" && !c.members.includes(u.id) && u.name.toLowerCase().includes(q.toLowerCase()),
                    )
                    .slice(0, 8)
                    .map((u) => (
                      <div key={u.id} className="member-row">
                        <Avatar user={u} size={32} presence />
                        <span>
                          <strong>{u.name}</strong>
                          <em>{u.title}</em>
                        </span>
                        <button className="btn" onClick={() => A.addMembers(c.id, [u.id])}>
                          Add
                        </button>
                      </div>
                    ))}
                </div>
              </>
            )}
          </div>
        )}
        {tab === "pins" &&
          (pins.length ? (
            <div className="card-list">
              {pins.map((m) => (
                <div key={m.id} className="context-card">
                  <MessageItem m={m} s={s} context />
                </div>
              ))}
            </div>
          ) : (
            <Empty glyph="📌" title="Nothing pinned yet">
              Pin a message from its menu to keep it handy.
            </Empty>
          ))}
      </div>
    </>
  );
}

export function RightPanel() {
  const s = useS();
  const p = s.panel;
  if (!p) return null;
  return (
    <aside className="panel" aria-label="Details">
      {p.type === "thread" && <ThreadPanel id={p.id} s={s} />}
      {p.type === "profile" && <ProfilePanel id={p.id} s={s} />}
      {p.type === "details" && <DetailsPanel id={p.id} tab={p.tab} s={s} />}
    </aside>
  );
}
