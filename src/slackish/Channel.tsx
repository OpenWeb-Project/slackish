import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Attachments } from "./Cards";
import { Composer } from "./Composer";
import { EmojiPicker } from "./EmojiPicker";
import { QUICK_REACTIONS, emojiName } from "./emoji";
import { RichText } from "./format";
import { channelGlyph, startHuddle } from "./Shell";
import {
  A,
  chanLabel,
  chanOf,
  decodeText,
  dmOthers,
  encodeText,
  get,
  mentionsMe,
  repliesOf,
  topLevel,
  useS,
} from "./store";
import type { Channel, Message, State } from "./types";
import { Avatar, AvatarStack, Empty, Icon, MenuItem, MenuSep, Popover, RoleBadge, useAnchor } from "./ui";
import { CHAPTERS, ago, dayLabel, fmtDate, fmtShortTime, fmtStamp, fmtTime, nzClock, startOfDay } from "./util";

// ---------------- message ----------------

function EditBox({ m }: { m: Message }) {
  const [text, setText] = useState(() => decodeText(get(), m.text));
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }, [text]);
  const save = () => {
    const next = text.trim();
    if (!next && !m.attachments?.length) return A.modal({ type: "confirmDelete", id: m.id });
    if (next === decodeText(get(), m.text)) return A.editing(null);
    A.edit(m.id, encodeText(get(), next));
  };
  return (
    <div className="edit-box">
      <textarea
        ref={ref}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            A.editing(null);
          }
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            save();
          }
        }}
        aria-label="Edit message"
      />
      <div className="edit-actions">
        <span>
          <kbd>Esc</kbd> to cancel, <kbd>Enter</kbd> to save
        </span>
        <button className="btn" onClick={() => A.editing(null)}>
          Cancel
        </button>
        <button className="btn btn-primary" onClick={save}>
          Save changes
        </button>
      </div>
    </div>
  );
}

export function MessageItem({
  m,
  s,
  compact,
  inThread,
  hl,
  context,
}: {
  m: Message;
  s: State;
  compact?: boolean;
  inThread?: boolean;
  hl?: string;
  context?: boolean;
}) {
  const [emoji, openEmoji, closeEmoji] = useAnchor();
  const [menu, openMenu, closeMenu] = useAnchor();
  const u = s.users[m.userId];
  const mine = m.userId === s.me;
  const canDelete = mine || s.users[s.me]?.role === "organiser";
  const editing = s.editing === m.id;
  const saved = s.saved.some((x) => x.id === m.id);
  const replies = !inThread && !m.threadId ? repliesOf(s, m.id) : [];
  const c = chanOf(s, m.channelId);

  if (m.eventPlan) {
    return (
      <div className="msg msg-system" data-mid={m.id}>
        <span className="msg-gutter">
          <Icon name="calendar" size={16} />
        </span>
        <div>
          {m.text}{" "}
          <button className="linkish" onClick={() => A.jumpTo(m.id)}>
            Open event thread
          </button>
        </div>
      </div>
    );
  }
  if (m.kind === "system") {
    return (
      <div className="msg msg-system" data-mid={m.id}>
        <span className="msg-gutter" />
        <span>
          <button className="msg-name" onClick={() => A.panel({ type: "profile", id: m.userId })}>
            {u?.name}
          </button>{" "}
          {m.text} <time>{fmtTime(m.ts)}</time>
        </span>
      </div>
    );
  }

  if (m.kind === "ephemeral") {
    return (
      <div className="msg msg-ephemeral" data-mid={m.id}>
        <span className="msg-gutter">
          <Avatar user={u} size={36} />
        </span>
        <div className="msg-main">
          <div className="msg-meta">
            <span className="msg-name">{u?.name}</span>
            <span className="role role-app">App</span>
            <time>{fmtTime(m.ts)}</time>
          </div>
          <RichText text={m.text} />
          <p className="ephemeral-note">
            <Icon name="eye" size={13} /> Only visible to you.{" "}
            <button className="linkish" onClick={() => A.remove(m.id)}>
              Dismiss
            </button>
          </p>
        </div>
      </div>
    );
  }

  const cls =
    "msg" +
    (compact ? " msg-compact" : "") +
    (mentionsMe(s, m) && !mine ? " msg-mention" : "") +
    (m.pinnedBy ? " msg-pinned" : "") +
    (saved ? " msg-saved" : "") +
    (s.focusMsg === m.id ? " msg-focus" : "") +
    (emoji || menu ? " is-open" : "");

  const lastRepliers = [...new Set(replies.map((r) => r.userId).reverse())].slice(0, 3).map((id) => s.users[id]);
  const readOnly = context || (c ? !c.joined : true);

  return (
    <div className={cls} data-mid={m.id}>
      {(m.pinnedBy || saved || (m.threadId && m.alsoChannel && !inThread)) && (
        <div className="msg-flags">
          {m.pinnedBy && (
            <span className="flag flag-pin">
              <Icon name="pin" size={12} /> Pinned by{" "}
              {m.pinnedBy === s.me ? "you" : s.users[m.pinnedBy]?.name.split(" ")[0]}
            </span>
          )}
          {saved && (
            <span className="flag flag-save">
              <Icon name="bookmark" size={12} fill /> Saved for later
            </span>
          )}
          {m.threadId && m.alsoChannel && !inThread && (
            <button className="flag flag-thread" onClick={() => A.panel({ type: "thread", id: m.threadId! })}>
              <Icon name="reply" size={12} /> Replied to a thread
            </button>
          )}
        </div>
      )}
      <div className="msg-row">
        <span className="msg-gutter">
          {compact ? (
            <time className="msg-hover-time">{fmtShortTime(m.ts)}</time>
          ) : (
            <button
              className="avatar-btn"
              onClick={() => A.panel({ type: "profile", id: m.userId })}
              aria-label={`Open ${u?.name}'s profile`}
            >
              <Avatar user={u} size={36} />
            </button>
          )}
        </span>
        <div className="msg-main">
          {!compact && (
            <div className="msg-meta">
              <button className="msg-name" onClick={() => A.panel({ type: "profile", id: m.userId })}>
                {u?.name ?? "Unknown"}
              </button>
              {u && <RoleBadge user={u} />}
              {u?.status && (
                <span className="msg-status" title={u.status.text}>
                  {u.status.emoji}
                </span>
              )}
              <time title={new Date(m.ts).toLocaleString("en-NZ")}>{context ? fmtStamp(m.ts) : fmtTime(m.ts)}</time>
            </div>
          )}
          {editing ? (
            <EditBox m={m} />
          ) : (
            <>
              {m.text && (
                <div className="msg-text">
                  <RichText text={m.text} hl={hl} />
                  {m.edited && <span className="edited">(edited)</span>}
                </div>
              )}
              <Attachments m={m} />
            </>
          )}
          {m.reactions.length > 0 && (
            <div className="reactions">
              {m.reactions.map((r) => {
                const on = r.users.includes(s.me);
                const names = r.users.map((id) => (id === s.me ? "You" : s.users[id]?.name.split(" ")[0])).join(", ");
                return (
                  <button
                    key={r.emoji}
                    className={"reaction" + (on ? " is-on" : "")}
                    onClick={() => A.react(m.id, r.emoji)}
                    title={`${names} reacted with :${emojiName(r.emoji)}:`}
                    aria-pressed={on}
                  >
                    <span>{r.emoji}</span>
                    {r.users.length}
                  </button>
                );
              })}
              <button
                className="reaction reaction-add"
                onClick={openEmoji}
                aria-label="Add reaction"
                title="Add reaction"
              >
                <Icon name="smile" size={14} />
                <Icon name="plus" size={10} />
              </button>
            </div>
          )}
          {replies.length > 0 && (
            <button className="thread-summary" onClick={() => A.panel({ type: "thread", id: m.id })}>
              <AvatarStack users={lastRepliers} size={22} />
              <strong>
                {replies.length} {replies.length === 1 ? "reply" : "replies"}
              </strong>
              <span className="thread-last">Last reply {ago(replies[replies.length - 1].ts)}</span>
              <span className="thread-view">View thread</span>
              <Icon name="right" size={14} />
            </button>
          )}
        </div>
      </div>
      {!editing && (
        <div className="msg-actions" role="toolbar" aria-label="Message actions">
          {QUICK_REACTIONS.slice(0, 3).map((e) => (
            <button
              key={e}
              className="act act-emoji"
              onClick={() => A.react(m.id, e)}
              title={`React with ${e}`}
              aria-label={`React with ${emojiName(e)}`}
            >
              {e}
            </button>
          ))}
          <button className="act" onClick={openEmoji} title="Add reaction" aria-label="Add reaction">
            <Icon name="smile" size={17} />
          </button>
          {!inThread && !m.threadId && !readOnly && (
            <button
              className="act"
              onClick={() => A.panel({ type: "thread", id: m.id })}
              title="Reply in thread"
              aria-label="Reply in thread"
            >
              <Icon name="thread" size={17} />
            </button>
          )}
          {context && (
            <button className="act" onClick={() => A.jumpTo(m.id)} title="Go to message" aria-label="Go to message">
              <Icon name="forward" size={17} />
            </button>
          )}
          <button
            className={"act" + (saved ? " is-on" : "")}
            onClick={() => A.toggleSave(m.id)}
            title={saved ? "Remove from Later" : "Save for later"}
            aria-label="Save for later"
          >
            <Icon name="bookmark" size={17} fill={saved} />
          </button>
          <button className="act" onClick={openMenu} title="More actions" aria-label="More actions">
            <Icon name="more" size={17} />
          </button>
        </div>
      )}
      {emoji && (
        <Popover anchor={emoji} onClose={closeEmoji} placement="bottom-end">
          <EmojiPicker
            onPick={(e) => {
              closeEmoji();
              A.react(m.id, e);
            }}
          />
        </Popover>
      )}
      {menu && (
        <Popover anchor={menu} onClose={closeMenu} placement="bottom-end" className="menu">
          {!m.threadId && (
            <MenuItem icon="eye" label="Mark unread from here" onClick={() => (closeMenu(), A.markUnread(m.id))} />
          )}
          <MenuItem
            icon="link"
            label="Copy link to message"
            onClick={() => {
              closeMenu();
              const copy = navigator.clipboard?.writeText(
                `${location.origin}${s.workspace ? `/?workspace=${encodeURIComponent(s.workspace.slug)}` : "/"}#/${m.channelId}/${m.id}`,
              );
              if (copy)
                void copy.then(
                  () => A.toast("Link copied"),
                  () => A.toast("Could not copy the message link."),
                );
              else A.toast("Clipboard access is unavailable.");
            }}
          />
          {m.text.trim() && (
            <MenuItem
              icon="canvas"
              label="Copy for Tessera"
              onClick={() => {
                closeMenu();
                const clipboard = navigator.clipboard;
                if (!clipboard) {
                  A.toast("Clipboard access is unavailable.");
                  return;
                }
                const conversation = c ? chanLabel(s, c) : "Slackish";
                const source = {
                  format: "slackish-source-v1",
                  url: `${location.origin}${s.workspace ? `/?workspace=${encodeURIComponent(s.workspace.slug)}` : "/"}#/${m.channelId}/${m.id}`,
                  title: `${u?.name ?? "Slackish member"} in ${conversation}`,
                  detail: `${conversation} · ${new Date(m.ts).toISOString()}`,
                  text: decodeText(s, m.text),
                };
                void clipboard.writeText(JSON.stringify(source)).then(
                  () => A.toast("Copied for Tessera. Paste into a Slackish source to review."),
                  () => A.toast("Could not copy the message for Tessera."),
                );
              }}
            />
          )}
          <MenuItem
            icon="canvas"
            label="Copy text"
            onClick={() => {
              closeMenu();
              navigator.clipboard?.writeText(decodeText(s, m.text)).catch(() => undefined);
              A.toast("Message text copied");
            }}
          />
          <MenuItem
            icon="pin"
            label={m.pinnedBy ? "Unpin from this conversation" : "Pin to this conversation"}
            onClick={() => (closeMenu(), A.togglePin(m.id))}
          />
          {canDelete && (
            <>
              <MenuSep />
              {mine && <MenuItem icon="edit" label="Edit message" onClick={() => (closeMenu(), A.editing(m.id))} />}
              <MenuItem
                icon="trash"
                label={mine ? "Delete message" : "Remove as organiser"}
                danger
                onClick={() => (closeMenu(), A.modal({ type: "confirmDelete", id: m.id }))}
              />
            </>
          )}
        </Popover>
      )}
    </div>
  );
}

// ---------------- message list ----------------

function ChannelIntro({ c, s }: { c: Channel; s: State }) {
  if (c.kind === "dm") {
    const others = dmOthers(s, c).map((id) => s.users[id]);
    const one = others.length === 1 ? others[0] : null;
    return (
      <div className="intro">
        <div className="intro-avatars">
          {others.map((u) => (
            <Avatar key={u.id} user={u} size={64} />
          ))}
        </div>
        <h2>{chanLabel(s, c)}</h2>
        {one ? (
          <p>
            {one.role === "app"
              ? one.bio
              : `This conversation is just between you and ${one.name.split(" ")[0]}. ${one.title}${one.org ? " at " + one.org : ""}, ${CHAPTERS[one.chapter].en}.`}
          </p>
        ) : (
          <p>This is the start of your group conversation.</p>
        )}
        {one && one.role !== "app" && (
          <button className="btn" onClick={() => A.panel({ type: "profile", id: one.id })}>
            View profile
          </button>
        )}
      </div>
    );
  }
  const creator = s.users[c.createdBy];
  return (
    <div className="intro">
      <div className="intro-glyph">{channelGlyph(c, 26)}</div>
      <h2>
        This is the very start of <span>#{c.name}</span>
      </h2>
      <p>
        {c.purpose}{" "}
        {creator
          ? `${creator.id === s.me ? "You" : creator.name} created this channel on ${fmtDate(c.createdAt)}.`
          : ""}
      </p>
      <div className="intro-actions">
        <button className="btn" onClick={() => A.panel({ type: "details", id: c.id, tab: "about" })}>
          <Icon name="info" size={15} /> About this channel
        </button>
        <button className="btn" onClick={() => A.panel({ type: "details", id: c.id, tab: "members" })}>
          <Icon name="users" size={15} /> {c.members.length} {c.members.length === 1 ? "member" : "members"}
        </button>
      </div>
    </div>
  );
}

function MessageList({ c, s }: { c: Channel; s: State }) {
  const scroller = useRef<HTMLDivElement>(null);
  const msgs = useMemo(() => topLevel(s, c.id), [s.messages, c.id]);
  const [away, setAway] = useState(false);
  const lastId = msgs.length ? msgs[msgs.length - 1].id : "";
  const marker = s.marker && s.marker.channelId === c.id ? s.marker.ts : null;

  const toBottom = () => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  };

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const div = el.querySelector(".new-divider");
    if (div) (div as HTMLElement).scrollIntoView({ block: "center" });
    else toBottom();
  }, [c.id]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const last = msgs[msgs.length - 1];
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 260;
    if (near || last?.userId === s.me) toBottom();
  }, [lastId]);

  useEffect(() => {
    if (!s.focusMsg) return;
    const el = scroller.current?.querySelector(`[data-mid="${s.focusMsg}"]`);
    if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [s.focusMsg]);

  let prev: Message | null = null;
  let shownMarker = false;

  return (
    <div className="list-wrap">
      <div
        className="list"
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 500);
        }}
      >
        <ChannelIntro c={c} s={s} />
        {msgs.map((m) => {
          const newDay = !prev || startOfDay(prev.ts) !== startOfDay(m.ts);
          const showMarker = marker !== null && !shownMarker && m.ts > marker && m.userId !== s.me;
          if (showMarker) shownMarker = true;
          const compact =
            !newDay &&
            !showMarker &&
            !!prev &&
            prev.userId === m.userId &&
            !prev.kind &&
            !m.kind &&
            m.ts - prev.ts < 5 * 60000 &&
            !m.pinnedBy &&
            !(m.threadId && m.alsoChannel);
          prev = m;
          return (
            <Fragment key={m.id}>
              {newDay && (
                <div className="day-divider">
                  <span>{dayLabel(m.ts)}</span>
                </div>
              )}
              {showMarker && (
                <div className="new-divider">
                  <span>New</span>
                </div>
              )}
              <MessageItem m={m} s={s} compact={compact} />
            </Fragment>
          );
        })}
        <div className="list-end" />
      </div>
      {away && (
        <button className="jump-latest" onClick={toBottom}>
          <Icon name="down" size={15} /> Latest messages
        </button>
      )}
    </div>
  );
}

// ---------------- header + view ----------------

type Tab = "messages" | "canvas" | "pins" | "files";

function Header({ c, s, tab, setTab }: { c: Channel; s: State; tab: Tab; setTab: (t: Tab) => void }) {
  const [menu, openMenu, closeMenu] = useAnchor();
  const pins = s.messages.filter((m) => m.channelId === c.id && m.pinnedBy).length;

  const inHuddle = s.huddle?.channelId === c.id;
  const live = s.huddles[c.id]?.members.length ?? 0;
  const others = c.kind === "dm" ? dmOthers(s, c).map((id) => s.users[id]) : [];
  const one = others.length === 1 ? others[0] : null;

  return (
    <header className="chan-head">
      <div className="chan-title-row">
        {c.kind === "dm" ? (
          <button
            className="chan-title"
            onClick={() =>
              one ? A.panel({ type: "profile", id: one.id }) : A.panel({ type: "details", id: c.id, tab: "members" })
            }
          >
            {one ? <Avatar user={one} size={26} presence /> : <span className="group-count big">{others.length}</span>}
            <span>{chanLabel(s, c)}</span>
            {one?.status && <span className="chan-status">{one.status.emoji}</span>}
          </button>
        ) : (
          <button
            className="chan-title"
            onClick={() => A.panel({ type: "details", id: c.id, tab: "about" })}
            title="Channel details"
          >
            <span className="chan-glyph">{channelGlyph(c, 18)}</span>
            <span>{c.name}</span>
            <Icon name="down" size={14} />
          </button>
        )}
        <button
          className={"icon-btn star" + (c.starred ? " is-on" : "")}
          onClick={() => A.updateChannel(c.id, { starred: !c.starred })}
          aria-label={c.starred ? "Remove from Starred" : "Add to Starred"}
          title={c.starred ? "Remove from Starred" : "Add to Starred"}
          disabled={!c.joined}
        >
          <Icon name="star" size={16} fill={!!c.starred} />
        </button>
        <span className="chan-topic" title={c.topic}>
          {c.kind === "dm"
            ? one
              ? one.role === "app"
                ? "App"
                : `${one.presence === "active" ? "Active" : one.presence === "away" ? "Away" : "Notifications paused"}, ${nzClock(CHAPTERS[one.chapter].tz)} local time`
              : `${others.length + 1} people`
            : c.topic}
        </span>
        <div className="chan-tools">
          {c.kind === "channel" && (
            <button
              className="members-btn"
              onClick={() => A.panel({ type: "details", id: c.id, tab: "members" })}
              title="View members"
            >
              <AvatarStack users={c.members.slice(0, 3).map((id) => s.users[id])} size={22} />
              <span>{c.members.length}</span>
            </button>
          )}
          <button
            className={"icon-btn huddle-start" + (inHuddle ? " is-on" : "") + (live && !inHuddle ? " is-live" : "")}
            onClick={() => (inHuddle ? A.leaveHuddle() : startHuddle(c.id))}
            title={inHuddle ? "Leave huddle" : live ? `Join huddle, ${live} here` : "Start a huddle"}
            aria-label={inHuddle ? "Leave huddle" : live ? `Join huddle, ${live} here` : "Start a huddle"}
            disabled={!c.joined}
          >
            <Icon name="headphones" size={17} />
            {live > 0 && <span>{live}</span>}
          </button>
          <button className="icon-btn" onClick={openMenu} aria-label="More" title="More">
            <Icon name="more" size={17} />
          </button>
        </div>
      </div>
      <div className="chan-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={tab === "messages"}
          className={"tab" + (tab === "messages" ? " is-on" : "")}
          onClick={() => setTab("messages")}
        >
          <Icon name="reply" size={14} /> Messages
        </button>
        {c.canvas && (
          <button
            role="tab"
            aria-selected={tab === "canvas"}
            className={"tab" + (tab === "canvas" ? " is-on" : "")}
            onClick={() => setTab("canvas")}
          >
            <Icon name="canvas" size={14} /> {c.canvas.title}
          </button>
        )}
        <button
          role="tab"
          aria-selected={tab === "pins"}
          className={"tab" + (tab === "pins" ? " is-on" : "")}
          onClick={() => setTab("pins")}
        >
          <Icon name="pin" size={14} /> Pins{pins ? ` ${pins}` : ""}
        </button>
        <button
          role="tab"
          aria-selected={tab === "files"}
          className={"tab" + (tab === "files" ? " is-on" : "")}
          onClick={() => setTab("files")}
        >
          <Icon name="file" size={14} /> Files & links
        </button>
        {(c.bookmarks ?? [])
          .filter((b) => b.target !== "canvas")
          .map((b) => (
            <button
              key={b.label}
              className="tab tab-link"
              onClick={() => {
                if (b.target === "view:hui") A.nav({ type: "hui" });
                else if (b.target === "view:whanau") A.nav({ type: "whanau" });
              }}
            >
              <span>{b.emoji}</span> {b.label}
            </button>
          ))}
      </div>
      {menu && (
        <Popover anchor={menu} onClose={closeMenu} placement="bottom-end" className="menu">
          {c.kind === "channel" && (
            <MenuItem
              icon="info"
              label="Channel details"
              onClick={() => (closeMenu(), A.panel({ type: "details", id: c.id, tab: "about" }))}
            />
          )}
          <MenuItem
            icon={c.muted ? "bell" : "bellOff"}
            label={c.muted ? "Unmute conversation" : "Mute conversation"}
            onClick={() => (closeMenu(), A.updateChannel(c.id, { muted: !c.muted }))}
          />
          <MenuItem
            icon="link"
            label="Copy name"
            onClick={() => {
              closeMenu();
              navigator.clipboard?.writeText(c.kind === "dm" ? chanLabel(s, c) : "#" + c.name).catch(() => undefined);
              A.toast("Name copied");
            }}
          />
          {c.kind === "channel" && c.joined && (
            <>
              <MenuSep />
              <MenuItem icon="logout" label="Leave channel" danger onClick={() => (closeMenu(), A.leave(c.id))} />
            </>
          )}
        </Popover>
      )}
    </header>
  );
}

function Pins({ c, s }: { c: Channel; s: State }) {
  const pins = s.messages.filter((m) => m.channelId === c.id && m.pinnedBy);
  if (!pins.length) {
    return (
      <Empty glyph="📌" title="Nothing pinned yet">
        Pin a message from its menu to keep it handy for everyone here.
      </Empty>
    );
  }
  return (
    <div className="pane-scroll">
      <div className="card-list">
        {pins.map((m) => (
          <div key={m.id} className="context-card">
            <MessageItem m={m} s={s} context />
          </div>
        ))}
      </div>
    </div>
  );
}

function Files({ c, s }: { c: Channel; s: State }) {
  const rows = s.messages
    .filter((message) => message.channelId === c.id && !message.kind)
    .flatMap((message) => {
      const files = [];
      const urls = new Map<string, string>();
      for (const attachment of message.attachments ?? []) {
        if (attachment.type === "image" || attachment.type === "file") {
          files.push({ name: attachment.name, icon: attachment.type === "image" ? "eye" : "file", message });
        } else if (attachment.type === "link") {
          urls.set(attachment.url, attachment.title || attachment.url);
        }
      }
      for (const match of message.text.matchAll(/https?:\/\/[^\s<>]*[^\s<>.,;:!?)]/g)) {
        if (!urls.has(match[0])) urls.set(match[0], match[0]);
      }
      const links = [...urls].map(([, name]) => ({ name, icon: "link", message }));
      return [...files, ...links];
    })
    .reverse();

  if (!rows.length) {
    return (
      <Empty glyph="📎" title="No files or links here yet">
        Share a link in a message or use the plus button in the message box to attach a file.
      </Empty>
    );
  }

  return (
    <div className="pane-scroll">
      <div className="file-list">
        {rows.map(({ message, name, icon }, i) => (
          <button key={message.id + ":" + i} className="file-row" onClick={() => A.jumpTo(message.id)}>
            <span className="file-row-icon">
              <Icon name={icon} size={18} />
            </span>
            <span className="file-meta">
              <strong>{name}</strong>
              <span>
                Shared by {s.users[message.userId]?.name} on {fmtStamp(message.ts)}
              </span>
            </span>
            <span className="file-go">Go to message</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function CanvasDoc({ c }: { c: Channel }) {
  if (!c.canvas) return null;
  return (
    <article className="canvas-doc">
      <RichText text={c.canvas.body} />
    </article>
  );
}

export function ChannelView({ id }: { id: string }) {
  const s = useS();
  const c = chanOf(s, id);
  const [tab, setTab] = useState<Tab>("messages");
  useEffect(() => {
    if (s.focusMsg) setTab("messages");
  }, [s.focusMsg]);

  if (!c) {
    return (
      <main className="main">
        <Empty glyph="🧭" title="This conversation no longer exists">
          Pick another channel from the sidebar.
        </Empty>
      </main>
    );
  }

  return (
    <main className="main">
      <Header c={c} s={s} tab={tab} setTab={setTab} />
      {tab === "messages" && (
        <>
          <MessageList c={c} s={s} />
          {c.joined ? (
            <Composer channelId={c.id} autoFocus />
          ) : (
            <div className="join-bar">
              <div>
                <strong>You are previewing #{c.name}</strong>
                <span>{c.purpose}</span>
              </div>
              <button className="btn" onClick={() => A.nav({ type: "browse" })}>
                Back to browse
              </button>
              <button className="btn btn-primary" onClick={() => A.join(c.id)}>
                Join channel
              </button>
            </div>
          )}
        </>
      )}
      {tab === "canvas" && (
        <div className="pane-scroll">
          <CanvasDoc c={c} />
        </div>
      )}
      {tab === "pins" && <Pins c={c} s={s} />}
      {tab === "files" && <Files c={c} s={s} />}
    </main>
  );
}
