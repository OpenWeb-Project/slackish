import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SECTIONS } from "./seed";
import { openWorkspace, signOut } from "./net";
import { A, activityUnread, chanLabel, chanOf, dmOthers, fallbackView, myThreads, unreadOf, useS } from "./store";
import type { Channel, State, View } from "./types";
import { Avatar, AvatarStack, Icon, MenuItem, MenuSep, Popover, useAnchor } from "./ui";
import { nzClock } from "./util";
import { BrandMark } from "./Brand";

export function channelGlyph(c: Channel, size = 15) {
  if (c.announce) return <Icon name="megaphone" size={size} />;
  if (c.isPrivate) return <Icon name="lock" size={size} />;
  return <Icon name="hash" size={size} />;
}

// ---------------- top bar ----------------

export function TopBar({ sidebarOpen, toggleSidebar }: { sidebarOpen: boolean; toggleSidebar: () => void }) {
  const s = useS();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [clock, setClock] = useState(nzClock());
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setInterval(() => setClock(nzClock()), 20000);
    return () => window.clearInterval(t);
  }, []);

  const wasSearch = useRef(false);
  useEffect(() => {
    if (s.view.type === "search") setQ(s.view.q);
    else if (wasSearch.current) setQ("");
    wasSearch.current = s.view.type === "search";
  }, [s.view]);

  useEffect(() => {
    const down = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, []);

  const needle = q.trim().toLowerCase();
  const channels = needle
    ? s.channels
        .filter((c) => c.kind === "channel" && (!c.isPrivate || c.joined) && c.name.includes(needle.replace(/^#/, "")))
        .slice(0, 4)
    : [];
  const people = needle
    ? Object.values(s.users)
        .filter(
          (u) =>
            u.id !== s.me &&
            (u.name.toLowerCase().includes(needle.replace(/^@/, "")) || u.org.toLowerCase().includes(needle)),
        )
        .slice(0, 4)
    : [];

  const go = (text: string) => {
    if (!text.trim()) return;
    setOpen(false);
    input.current?.blur();
    A.nav({ type: "search", q: text.trim() });
  };

  return (
    <header className="topbar">
      <button
        id="mobile-channels"
        className="top-btn mobile-channels"
        onClick={toggleSidebar}
        aria-label="Channels and messages"
        aria-expanded={sidebarOpen}
        aria-controls="workspace-sidebar"
      >
        <Icon name={sidebarOpen ? "x" : "list"} size={20} />
      </button>
      <div className="topbar-left">
        <button className="top-btn" onClick={A.back} disabled={s.histIdx <= 0} aria-label="Back" title="Back">
          <Icon name="back" size={17} />
        </button>
        <button
          className="top-btn"
          onClick={A.forward}
          disabled={s.histIdx >= s.hist.length - 1}
          aria-label="Forward"
          title="Forward"
        >
          <Icon name="forward" size={17} />
        </button>
      </div>
      <div className="topbar-search" ref={box}>
        <Icon name="search" size={15} />
        <input
          ref={input}
          id="global-search"
          value={q}
          placeholder={`Search ${s.workspace?.name ?? "Slackish"}`}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter") go(q);
            if (e.key === "Escape") {
              setOpen(false);
              input.current?.blur();
            }
          }}
          aria-label="Search"
        />
        {q && (
          <button className="top-clear" onClick={() => setQ("")} aria-label="Clear search">
            <Icon name="x" size={14} />
          </button>
        )}
        {open && (
          <div className="search-drop">
            {!needle && (
              <div className="search-hints">
                <p>Narrow your search</p>
                {[
                  ["from:@aroha", "Messages from one person"],
                  ["in:#jobs", "Messages in one channel"],
                  ["has:link", "Messages with a link, file, pin or reaction"],
                ].map(([ex, label]) => (
                  <button
                    key={ex}
                    className="search-row"
                    onClick={() => {
                      setQ(ex + " ");
                      input.current?.focus();
                    }}
                  >
                    <code className="code">{ex}</code>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            )}
            {needle && (
              <>
                <button className="search-row search-row-main" onClick={() => go(q)}>
                  <Icon name="search" size={15} />
                  <span>
                    Search messages for <strong>{q.trim()}</strong>
                  </span>
                  <kbd>Enter</kbd>
                </button>
                {channels.map((c) => (
                  <button
                    key={c.id}
                    className="search-row"
                    onClick={() => {
                      setOpen(false);
                      setQ("");
                      A.openChannel(c.id);
                    }}
                  >
                    {channelGlyph(c)}
                    <span>{c.name}</span>
                    {!c.joined && <em>Not joined</em>}
                  </button>
                ))}
                {people.map((u) => (
                  <button
                    key={u.id}
                    className="search-row"
                    onClick={() => {
                      setOpen(false);
                      setQ("");
                      A.panel({ type: "profile", id: u.id });
                    }}
                  >
                    <Avatar user={u} size={20} />
                    <span>{u.name}</span>
                    <em>
                      {u.title}
                      {u.org ? `, ${u.org}` : ""}
                    </em>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>
      <div className="topbar-right">
        <span className="nz-clock" title="Local time in New Zealand">
          New Zealand {clock}
        </span>
        <button
          className="top-btn"
          onClick={() => A.modal({ type: "shortcuts" })}
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts"
        >
          <Icon name="keyboard" size={17} />
        </button>
      </div>
    </header>
  );
}

// ---------------- rail ----------------

function lastChannelView(s: State): View {
  for (let i = s.histIdx; i >= 0; i--) {
    const v = s.hist[i];
    if (v.type === "channel") {
      const c = chanOf(s, v.id);
      if (c && c.kind === "channel" && c.joined) return v;
    }
  }
  return fallbackView(s);
}

export function Rail() {
  const s = useS();
  const me = s.users[s.me];
  const [menu, openMenu, closeMenu] = useAnchor();
  const [create, openCreate, closeCreate] = useAnchor();

  const dmUnread = s.channels.filter((c) => c.kind === "dm" && !c.muted).reduce((n, c) => n + unreadOf(s, c).count, 0);
  const activity = activityUnread(s);
  const later = s.saved.filter((x) => !x.done).length;
  const cur = s.view;
  const curChan = cur.type === "channel" ? chanOf(s, cur.id) : undefined;
  const homeActive =
    (cur.type === "channel" && curChan?.kind === "channel") ||
    cur.type === "threads" ||
    cur.type === "drafts" ||
    cur.type === "browse" ||
    cur.type === "search";
  const dmsActive = cur.type === "dms" || (cur.type === "channel" && curChan?.kind === "dm");

  const tabs: { id: string; icon: string; label: string; active: boolean; badge?: number; go: () => void }[] = [
    { id: "home", icon: "home", label: "Home", active: homeActive, go: () => A.nav(lastChannelView(s)) },
    { id: "dms", icon: "dm", label: "DMs", active: dmsActive, badge: dmUnread, go: () => A.nav({ type: "dms" }) },
    {
      id: "activity",
      icon: "bell",
      label: "Activity",
      active: cur.type === "activity",
      badge: activity,
      go: () => A.nav({ type: "activity" }),
    },
    {
      id: "later",
      icon: "bookmark",
      label: "Later",
      active: cur.type === "later",
      badge: later,
      go: () => A.nav({ type: "later" }),
    },
    { id: "hui", icon: "calendar", label: "Events", active: cur.type === "hui", go: () => A.nav({ type: "hui" }) },
    {
      id: "whanau",
      icon: "users",
      label: "People",
      active: cur.type === "whanau",
      go: () => A.nav({ type: "whanau" }),
    },
  ];

  return (
    <nav className="rail" aria-label="Workspace">
      <button
        className="rail-logo"
        onClick={() => A.nav(fallbackView(s))}
        title="Slackish — workspace home"
        aria-label="Workspace home"
      >
        <BrandMark tile />
      </button>
      <div className="rail-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={"rail-tab" + (t.active ? " is-active" : "")}
            onClick={t.go}
            aria-current={t.active ? "page" : undefined}
          >
            <span className="rail-icon">
              <Icon name={t.icon} size={19} fill={t.active && t.icon !== "calendar" && t.icon !== "users"} />
              {!!t.badge && <span className="badge rail-badge">{t.badge > 99 ? "99+" : t.badge}</span>}
            </span>
            <span className="rail-label">{t.label}</span>
          </button>
        ))}
      </div>
      <div className="rail-bottom">
        <button className="rail-create" onClick={openCreate} aria-label="Create new" title="Create new">
          <Icon name="plus" size={18} />
        </button>
        <button className="rail-me" onClick={openMenu} aria-label="Your profile and preferences">
          <Avatar user={me} size={36} presence />
        </button>
      </div>
      {create && (
        <Popover anchor={create} onClose={closeCreate} placement="top-start" className="menu">
          <MenuItem icon="compose" label="New message" onClick={() => (closeCreate(), A.modal({ type: "newDm" }))} />
          <MenuItem
            icon="hash"
            label="New channel"
            onClick={() => (closeCreate(), A.modal({ type: "createChannel" }))}
          />
          <MenuItem
            icon="calendar"
            label="Propose an event"
            onClick={() => (closeCreate(), A.modal({ type: "newHui" }))}
          />
        </Popover>
      )}
      {menu && (
        <Popover anchor={menu} onClose={closeMenu} placement="top-start" className="menu menu-wide">
          <div className="menu-profile">
            <Avatar user={me} size={40} presence />
            <div>
              <strong>{me.name}</strong>
              <span>
                {me.presence === "active" ? "Active" : me.presence === "away" ? "Away" : "Notifications paused"}
              </span>
            </div>
          </div>
          <button className="status-field" onClick={() => (closeMenu(), A.modal({ type: "status" }))}>
            {me.status ? (
              <>
                <span>{me.status.emoji}</span> {me.status.text || "Status set"}
              </>
            ) : (
              <>
                <Icon name="smile" size={16} /> Set a status
              </>
            )}
          </button>
          <MenuItem
            label={me.presence === "away" ? "Set yourself as active" : "Set yourself as away"}
            onClick={() => (closeMenu(), A.updateMe({ presence: me.presence === "away" ? "active" : "away" }))}
          />
          <MenuItem
            icon={s.prefs.paused ? "bell" : "bellOff"}
            label={s.prefs.paused ? "Resume notifications" : "Pause notifications"}
            onClick={() => {
              closeMenu();
              A.prefs({ paused: !s.prefs.paused });
              A.updateMe({ presence: s.prefs.paused ? "active" : "dnd" });
            }}
          />
          <MenuSep />
          <MenuItem icon="eye" label="Profile" onClick={() => (closeMenu(), A.panel({ type: "profile", id: s.me }))} />
          <MenuItem
            icon="sliders"
            label="Preferences"
            hint="⌘,"
            onClick={() => (closeMenu(), A.modal({ type: "prefs" }))}
          />
          <MenuSep />
          <MenuItem icon="check" label="Mark everything as read" onClick={() => (closeMenu(), A.markAllRead())} />
          <MenuItem icon="logout" label="Reset demo data" onClick={() => (closeMenu(), signOut())} />
        </Popover>
      )}
    </nav>
  );
}

// ---------------- sidebar ----------------

function Row({ c, s }: { c: Channel; s: State }) {
  const active = s.view.type === "channel" && s.view.id === c.id;
  const { count, mentions } = unreadOf(s, c);
  const unread = count > 0 && !active && !c.muted;
  const draft = !!s.drafts[c.id] && !active;
  const typing = (s.typing[c.id] ?? []).length > 0;

  let lead;
  if (c.kind === "dm") {
    const others = dmOthers(s, c).map((u) => s.users[u]);
    lead =
      others.length === 1 ? (
        <Avatar user={others[0]} size={20} presence />
      ) : (
        <span className="group-count">{others.length}</span>
      );
  } else lead = <span className="row-glyph">{channelGlyph(c)}</span>;

  const other = c.kind === "dm" && dmOthers(s, c).length === 1 ? s.users[dmOthers(s, c)[0]] : undefined;

  return (
    <button
      className={"row" + (active ? " is-active" : "") + (unread ? " is-unread" : "") + (c.muted ? " is-muted" : "")}
      data-cid={c.id}
      onClick={() => A.openChannel(c.id)}
      title={c.kind === "channel" ? c.topic || c.purpose : undefined}
    >
      {lead}
      <span className="row-name">
        {chanLabel(s, c)}
        {other?.id === s.me && <em> you</em>}
        {other?.status && <span className="row-status">{other.status.emoji}</span>}
      </span>
      {typing && !active && <span className="row-typing" aria-label="Someone is typing" />}
      {draft && <Icon name="edit" size={13} className="row-draft" />}
      {c.muted && <Icon name="bellOff" size={13} className="row-draft" />}
      {unread && mentions > 0 && <span className="badge">{mentions}</span>}
    </button>
  );
}

function Section({
  id,
  label,
  reo,
  rows,
  s,
  onAdd,
  addLabel,
  children,
}: {
  id: string;
  label: string;
  reo?: string;
  rows: Channel[];
  s: State;
  onAdd?: () => void;
  addLabel?: string;
  children?: ReactNode;
}) {
  const collapsed = !!s.collapsed[id];
  const visible = collapsed
    ? rows.filter((c) => (s.view.type === "channel" && s.view.id === c.id) || (unreadOf(s, c).count > 0 && !c.muted))
    : rows;
  return (
    <section className="side-section">
      <div className="side-head">
        <button className="side-toggle" onClick={() => A.toggleSection(id)} aria-expanded={!collapsed}>
          <Icon name={collapsed ? "right" : "down"} size={13} />
          <span>{label}</span>
          {reo && <span className="side-reo">{reo}</span>}
        </button>
        {onAdd && (
          <button className="side-add" onClick={onAdd} aria-label={addLabel} title={addLabel}>
            <Icon name="plus" size={15} />
          </button>
        )}
      </div>
      {visible.map((c) => (
        <Row key={c.id} c={c} s={s} />
      ))}
      {!collapsed && children}
    </section>
  );
}

export function Sidebar() {
  const s = useS();
  const [menu, openMenu, closeMenu] = useAnchor();

  const lastTs = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of s.messages) map[m.channelId] = m.ts;
    return map;
  }, [s.messages]);

  const joined = s.channels.filter((c) => c.joined);
  const starred = joined.filter((c) => c.starred);
  const channels = joined.filter((c) => c.kind === "channel" && !c.starred);
  const isApp = (c: Channel) => dmOthers(s, c).every((u) => s.users[u]?.role === "app");
  const dms = joined
    .filter((c) => c.kind === "dm" && !c.starred && !isApp(c))
    .sort((a, b) => (lastTs[b.id] ?? b.createdAt) - (lastTs[a.id] ?? a.createdAt));
  const apps = joined.filter((c) => c.kind === "dm" && !c.starred && isApp(c));
  const threads = myThreads(s);
  const threadUnread = threads.reduce((n, t) => n + t.unread, 0);
  const members = Object.values(s.users).filter((u) => u.role !== "app").length;
  const organiser = s.users[s.me]?.role === "organiser";

  return (
    <aside id="workspace-sidebar" className="sidebar" aria-label="Channels and messages">
      <div className="side-top">
        <button
          className="ws-btn"
          onClick={openMenu}
          aria-label="Switch workspace"
          aria-haspopup="menu"
          aria-expanded={Boolean(menu)}
        >
          <span className="ws-identity">
            <span className="ws-name">{s.workspace?.name ?? "Slackish"}</span>
            <span className="ws-community">slackish · by OpenWeb</span>
          </span>
          <Icon name="down" size={14} />
        </button>
        <button
          className="ws-compose"
          onClick={() => A.modal({ type: "newDm" })}
          aria-label="New message"
          title="New message"
        >
          <Icon name="compose" size={17} />
        </button>
      </div>
      <div className="side-scroll">
        <div className="side-links">
          <button
            className={"row" + (s.view.type === "threads" ? " is-active" : "") + (threadUnread ? " is-unread" : "")}
            onClick={() => A.nav({ type: "threads" })}
          >
            <span className="row-glyph">
              <Icon name="thread" size={15} />
            </span>
            <span className="row-name">Threads</span>
            {threadUnread > 0 && <span className="badge">{threadUnread}</span>}
          </button>
          <button
            className={"row" + (s.view.type === "drafts" ? " is-active" : "")}
            onClick={() => A.nav({ type: "drafts" })}
          >
            <span className="row-glyph">
              <Icon name="edit" size={15} />
            </span>
            <span className="row-name">Drafts</span>
          </button>
          <button
            className={"row" + (s.view.type === "browse" ? " is-active" : "")}
            onClick={() => A.nav({ type: "browse" })}
          >
            <span className="row-glyph">
              <Icon name="compass" size={15} />
            </span>
            <span className="row-name">Browse channels</span>
          </button>
          <button className="row" onClick={() => A.modal({ type: "switcher" })}>
            <span className="row-glyph">
              <Icon name="zap" size={15} />
            </span>
            <span className="row-name">Jump to</span>
            <kbd className="row-kbd">⌘K</kbd>
          </button>
        </div>

        {starred.length > 0 && <Section id="starred" label="Starred" rows={starred} s={s} />}

        {SECTIONS.map((sec) => {
          const rows = channels.filter((c) => c.section === sec.id);
          if (!rows.length) return null;
          return (
            <Section
              key={sec.id}
              id={sec.id}
              label={sec.label}
              rows={rows}
              s={s}
              onAdd={() => A.nav({ type: "browse" })}
              addLabel={`Find more ${sec.label.toLowerCase()} channels`}
            />
          );
        })}

        <Section
          id="dms"
          label="Direct messages"
          rows={dms}
          s={s}
          onAdd={() => A.modal({ type: "newDm" })}
          addLabel="New message"
        >
          <button className="row row-ghost" onClick={() => A.nav({ type: "whanau" })}>
            <span className="row-glyph">
              <Icon name="plus" size={15} />
            </span>
            <span className="row-name">Find people</span>
          </button>
        </Section>

        <Section id="apps" label="Apps" rows={apps} s={s}>
          {Object.values(s.users)
            .filter((u) => u.role === "app" && !apps.some((c) => dmOthers(s, c).includes(u.id)))
            .map((u) => (
              <button key={u.id} className="row" onClick={() => A.openDm([u.id])}>
                <Avatar user={u} size={20} />
                <span className="row-name">{u.name}</span>
              </button>
            ))}
        </Section>
        <p className="side-foot">
          {members} {members === 1 ? "member" : "members"}
        </p>
      </div>
      <HuddleBar />
      {menu && (
        <Popover anchor={menu} onClose={closeMenu} className="menu menu-wide">
          <div className="menu-title">
            <strong>Your workspaces</strong>
          </div>
          <MenuSep />
          {s.workspaces.map((workspace) => (
            <MenuItem
              key={workspace.id}
              label={workspace.name}
              checked={workspace.id === s.workspace?.id}
              onClick={() => {
                closeMenu();
                if (workspace.id !== s.workspace?.id) openWorkspace(workspace.slug);
              }}
            />
          ))}
          <MenuItem
            icon="plus"
            label="Create Workspace"
            onClick={() => (closeMenu(), A.modal({ type: "createWorkspace" }))}
          />
          {organiser && (
            <>
              <MenuSep />
              <MenuItem
                icon="link"
                label="Invite links"
                onClick={() => (closeMenu(), A.modal({ type: "workspaceInvites" }))}
              />
              <MenuItem
                icon="sliders"
                label="Bot settings"
                onClick={() => (closeMenu(), A.modal({ type: "workspaceBots" }))}
              />
            </>
          )}
          <MenuSep />
          <MenuItem
            icon="hash"
            label="Create a channel"
            onClick={() => (closeMenu(), A.modal({ type: "createChannel" }))}
          />
          <MenuItem icon="compass" label="Browse channels" onClick={() => (closeMenu(), A.nav({ type: "browse" }))} />
          <MenuItem icon="users" label="People directory" onClick={() => (closeMenu(), A.nav({ type: "whanau" }))} />
          <MenuItem icon="calendar" label="Events calendar" onClick={() => (closeMenu(), A.nav({ type: "hui" }))} />
          {chanOf(s, "panui")?.canvas && (
            <MenuItem
              icon="canvas"
              label="Community guidelines"
              onClick={() => (closeMenu(), A.modal({ type: "canvas", channelId: "panui" }))}
            />
          )}
          <MenuSep />
          <MenuItem icon="sliders" label="Preferences" onClick={() => (closeMenu(), A.modal({ type: "prefs" }))} />
          <MenuItem
            icon="keyboard"
            label="Keyboard shortcuts"
            onClick={() => (closeMenu(), A.modal({ type: "shortcuts" }))}
          />
        </Popover>
      )}
    </aside>
  );
}

// ---------------- huddle ----------------

function HuddleBar() {
  const s = useS();
  const [, force] = useState(0);
  const h = s.huddle;
  useEffect(() => {
    if (!h) return;
    const t = window.setInterval(() => force((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [h]);
  if (!h) return null;
  const c = chanOf(s, h.channelId);
  if (!c) return null;
  const secs = Math.floor((Date.now() - h.startedAt) / 1000);
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <div className="huddle">
      <div className="huddle-top">
        <span className="huddle-live" />
        <button className="huddle-name" onClick={() => A.openChannel(c.id)}>
          {c.kind === "dm" ? chanLabel(s, c) : "#" + c.name}
        </button>
        <span className="huddle-time">{time}</span>
      </div>
      <div className="huddle-row">
        <AvatarStack users={h.members.map((u) => s.users[u])} size={26} max={5} />
        <span className="huddle-status">
          {h.members.length === 1 ? "Waiting for others" : `${h.members.length} in the huddle`}. Live room check-in.
        </span>
      </div>
      <div className="huddle-actions">
        <button className="huddle-btn huddle-leave" onClick={A.leaveHuddle}>
          Leave
        </button>
      </div>
    </div>
  );
}

export function startHuddle(channelId: string) {
  A.startHuddle(channelId);
}

// ---------------- toasts ----------------

export function Toasts() {
  const s = useS();
  return (
    <div className="toasts" aria-live="polite">
      {s.toasts.map((t) => (
        <div key={t.id} className="toast">
          <span>{t.text}</span>
          {t.action && (
            <button
              onClick={() => {
                A.nav(t.action!.view);
                A.dismissToast(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button className="toast-x" onClick={() => A.dismissToast(t.id)} aria-label="Dismiss">
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
