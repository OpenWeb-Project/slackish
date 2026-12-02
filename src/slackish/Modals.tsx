import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CanvasDoc } from "./Channel";
import { EmojiPicker } from "./EmojiPicker";
import { manageWorkspace, openWorkspace, signOut } from "./net";
import {
  BOT_KEYS,
  workspaceHref,
  type BotKey,
  type WorkspaceAction,
  type WorkspaceBotSettings,
} from "./workspace-scope";
import { SECTIONS } from "./seed";
import { channelGlyph } from "./Shell";
import { A, chanLabel, chanOf, dmOthers, get, msgOf, plainText, unreadOf, useS } from "./store";
import type { ChapterId, HuiEvent, SectionId, State, ThemeId, User, View } from "./types";
import { Avatar, Icon, Modal, Popover, useAnchor } from "./ui";
import { CHAPTERS, CRAFTS, slug } from "./util";

const close = () => A.modal(null);

// ---------------- create channel ----------------

function CreateChannel() {
  const s = useS();
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [section, setSection] = useState<SectionId>("community");
  const [isPrivate, setPrivate] = useState(false);
  const clean = slug(name);
  const taken = s.channels.some((c) => c.kind === "channel" && c.name === clean);
  const error = taken ? `#${clean} already exists. Choose another name, or find it in Browse channels.` : "";
  return (
    <Modal
      title="Create a channel"
      onClose={close}
      footer={
        <>
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!clean || taken}
            onClick={() => {
              A.createChannel({ name: clean, purpose: purpose.trim(), section, isPrivate });
              A.modal(null);
            }}
          >
            Create channel
          </button>
        </>
      }
    >
      <label className="field">
        <span>Name</span>
        <div className="prefixed">
          <span>{isPrivate ? <Icon name="lock" size={15} /> : <Icon name="hash" size={15} />}</span>
          <input
            className="input"
            autoFocus
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            placeholder="craft-pricing"
          />
        </div>
        <small className={error ? "error" : ""}>
          {error || (clean && clean !== name ? `Will be created as #${clean}` : "Use lowercase letters and hyphens.")}
        </small>
      </label>
      <label className="field">
        <span>What is it for?</span>
        <input
          className="input"
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder="One sentence that helps people decide whether to join"
        />
      </label>
      <label className="field">
        <span>Sidebar section</span>
        <select className="select" value={section} onChange={(e) => setSection(e.target.value as SectionId)}>
          {SECTIONS.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </select>
      </label>
      <label className="switch-row">
        <span>
          <strong>Make private</strong>
          <em>Only people you invite can see a private channel. This cannot be undone later.</em>
        </span>
        <input type="checkbox" className="switch" checked={isPrivate} onChange={(e) => setPrivate(e.target.checked)} />
      </label>
    </Modal>
  );
}

// ---------------- preferences ----------------

const THEMES: { id: ThemeId; name: string; note: string; side: string; accent: string }[] = [
  { id: "pounamu", name: "Greenstone", note: "Forest green", side: "#0c3530", accent: "#f2b705" },
  { id: "moana", name: "Deep Ocean", note: "Midnight blue", side: "#0d2b45", accent: "#7fd4e6" },
  { id: "pohutukawa", name: "Crimson", note: "Summer red", side: "#4a1220", accent: "#ffd08a" },
  { id: "kapua", name: "Cloud", note: "Soft grey", side: "#e9eef0", accent: "#0b6b5d" },
];

function Prefs({ initial }: { initial?: "look" | "profile" | "notifications" }) {
  const s = useS();
  const [tab, setTab] = useState(initial ?? "look");
  const me = s.users[s.me];
  const p = s.prefs;
  const upd = (patch: Partial<User>) => A.updateMe(patch);

  return (
    <Modal title="Preferences" onClose={close} width={720} className="prefs">
      <div className="prefs-grid">
        <nav className="prefs-nav">
          {(
            [
              ["look", "Appearance", "sun"],
              ["profile", "Profile", "eye"],
              ["notifications", "Notifications and account", "bell"],
            ] as const
          ).map(([id, label, icon]) => (
            <button key={id} className={tab === id ? "is-on" : ""} onClick={() => setTab(id)}>
              <Icon name={icon} size={16} /> {label}
            </button>
          ))}
        </nav>
        <div className="prefs-body">
          {tab === "look" && (
            <>
              <h3>Sidebar theme</h3>
              <div className="theme-grid">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    className={"theme" + (p.theme === t.id ? " is-on" : "")}
                    onClick={() => A.prefs({ theme: t.id })}
                    aria-pressed={p.theme === t.id}
                  >
                    <span className="theme-swatch" style={{ background: t.side }}>
                      <i style={{ background: t.accent }} />
                      <i />
                      <i />
                    </span>
                    <strong>{t.name}</strong>
                    <em>{t.note}</em>
                  </button>
                ))}
              </div>
              <h3>Colour mode</h3>
              <div className="seg">
                <button className={p.mode === "light" ? "is-on" : ""} onClick={() => A.prefs({ mode: "light" })}>
                  <Icon name="sun" size={15} /> Light
                </button>
                <button className={p.mode === "dark" ? "is-on" : ""} onClick={() => A.prefs({ mode: "dark" })}>
                  <Icon name="moon" size={15} /> Dark
                </button>
              </div>
              <h3>Message density</h3>
              <div className="seg">
                <button className={p.density === "cosy" ? "is-on" : ""} onClick={() => A.prefs({ density: "cosy" })}>
                  Cosy
                </button>
                <button
                  className={p.density === "compact" ? "is-on" : ""}
                  onClick={() => A.prefs({ density: "compact" })}
                >
                  Compact
                </button>
              </div>
            </>
          )}
          {tab === "profile" && (
            <>
              <div className="profile-edit-top">
                <Avatar user={me} size={64} />
                <div className="swatches" role="radiogroup" aria-label="Avatar colour">
                  {["#0b6b5d", "#2d6cb5", "#8a4fb0", "#b4472f", "#c17a12", "#c2456b", "#356d7a", "#47648f"].map((c) => (
                    <button
                      key={c}
                      role="radio"
                      aria-checked={me.color === c}
                      className={me.color === c ? "is-on" : ""}
                      style={{ background: c }}
                      onClick={() => upd({ color: c })}
                      aria-label={`Colour ${c}`}
                    />
                  ))}
                </div>
              </div>
              <div className="two-col">
                <label className="field">
                  <span>Name</span>
                  <input className="input" value={me.name} onChange={(e) => upd({ name: e.target.value })} />
                </label>
                <label className="field">
                  <span>Pronouns</span>
                  <input
                    className="input"
                    value={me.pronouns ?? ""}
                    onChange={(e) => upd({ pronouns: e.target.value || undefined })}
                    placeholder="she/her, he/him, they/them, ia"
                  />
                </label>
                <label className="field">
                  <span>What you do</span>
                  <input className="input" value={me.title} onChange={(e) => upd({ title: e.target.value })} />
                </label>
                <label className="field">
                  <span>Where you work</span>
                  <input className="input" value={me.org} onChange={(e) => upd({ org: e.target.value })} />
                </label>
                <label className="field">
                  <span>Chapter</span>
                  <select
                    className="select"
                    value={me.chapter}
                    onChange={(e) => upd({ chapter: e.target.value as ChapterId })}
                  >
                    {(Object.keys(CHAPTERS) as (ChapterId | "online")[])
                      .filter((k) => k !== "online")
                      .map((k) => (
                        <option key={k} value={k}>
                          {CHAPTERS[k].en}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="field">
                  <span>Mentoring</span>
                  <select
                    className="select"
                    value={me.mentoring ?? ""}
                    onChange={(e) => upd({ mentoring: (e.target.value || undefined) as User["mentoring"] })}
                  >
                    <option value="">Not right now</option>
                    <option value="offering">Offering mentoring</option>
                    <option value="seeking">Seeking a mentor</option>
                  </select>
                </label>
              </div>
              <label className="field">
                <span>About you</span>
                <textarea
                  className="input"
                  rows={3}
                  value={me.bio ?? ""}
                  onChange={(e) => upd({ bio: e.target.value })}
                  placeholder="A sentence or two. What are you working on?"
                />
              </label>
              <div className="field">
                <span>Craft</span>
                <div className="pick-chips">
                  {CRAFTS.map((c) => {
                    const on = me.crafts.includes(c);
                    return (
                      <button
                        key={c}
                        className={"chip-btn" + (on ? " is-on" : "")}
                        aria-pressed={on}
                        onClick={() =>
                          upd({ crafts: on ? me.crafts.filter((x) => x !== c) : [...me.crafts, c].slice(0, 6) })
                        }
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          {tab === "notifications" && (
            <>
              <label className="switch-row">
                <span>
                  <strong>Pause notifications</strong>
                  <em>Hide pop-up alerts and show you as paused to others.</em>
                </span>
                <input
                  type="checkbox"
                  className="switch"
                  checked={p.paused}
                  onChange={(e) => {
                    A.prefs({ paused: e.target.checked });
                    A.updateMe({ presence: e.target.checked ? "dnd" : "active" });
                  }}
                />
              </label>
              <div className="danger-zone">
                <div>
                  <strong>Reset demo data</strong>
                  <em>Everything you changed in this demo is stored in this browser. Resetting restores the sample workspace.</em>
                </div>
                <button className="btn btn-danger" onClick={signOut}>
                  Reset demo
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ---------------- status ----------------

const PRESETS: [string, string][] = [
  ["🗓️", "In a meeting"],
  ["☕", "Coffee break"],
  ["🎧", "Focused work"],
  ["🔬", "In customer interviews"],
  ["🚌", "Commuting"],
  ["🏡", "Working from home"],
  ["🤒", "Out sick"],
  ["🏖️", "On leave"],
];

function Status() {
  const s = useS();
  const me = s.users[s.me];
  const [emoji, setEmoji] = useState(me.status?.emoji ?? "💬");
  const [text, setText] = useState(me.status?.text ?? "");
  const [anchor, open, shut] = useAnchor();
  return (
    <Modal
      title="Set a status"
      onClose={close}
      width={460}
      footer={
        <>
          {me.status && (
            <button className="btn btn-quiet" onClick={() => (A.updateMe({ status: undefined }), close())}>
              Clear status
            </button>
          )}
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!text.trim()}
            onClick={() => (A.updateMe({ status: { emoji, text: text.trim() } }), close())}
          >
            Save status
          </button>
        </>
      }
    >
      <div className="status-input">
        <button onClick={open} aria-label="Choose emoji">
          {emoji}
        </button>
        <input
          autoFocus
          value={text}
          maxLength={80}
          placeholder="What is your status?"
          onChange={(e) => setText(e.target.value)}
          aria-label="Status text"
        />
      </div>
      <h4 className="mini-head">Common in this community</h4>
      <div className="status-presets">
        {PRESETS.map(([e, t]) => (
          <button
            key={t}
            onClick={() => {
              setEmoji(e);
              setText(t);
            }}
          >
            <span>{e}</span> {t}
          </button>
        ))}
      </div>
      {anchor && (
        <Popover anchor={anchor} onClose={shut}>
          <EmojiPicker
            onPick={(e) => {
              setEmoji(e);
              shut();
            }}
          />
        </Popover>
      )}
    </Modal>
  );
}

// ---------------- quick switcher ----------------

interface Jump {
  key: string;
  label: string;
  hint: string;
  lead: ReactNode;
  badge?: number;
  go: () => void;
}

function buildJumps(s: State): Jump[] {
  const out: Jump[] = [];
  const view = (label: string, icon: string, v: View) =>
    out.push({ key: "v" + label, label, hint: "View", lead: <Icon name={icon} size={16} />, go: () => A.nav(v) });
  for (const c of s.channels.filter((x) => x.joined)) {
    const u = unreadOf(s, c).count;
    if (c.kind === "channel")
      out.push({
        key: c.id,
        label: c.name,
        hint: c.topic,
        lead: channelGlyph(c, 16),
        badge: u,
        go: () => A.openChannel(c.id),
      });
    else {
      const others = dmOthers(s, c);
      out.push({
        key: c.id,
        label: chanLabel(s, c),
        hint: others.length === 1 ? (s.users[others[0]]?.title ?? "") : "Group conversation",
        lead: <Avatar user={s.users[others[0]]} size={20} presence />,
        badge: u,
        go: () => A.openChannel(c.id),
      });
    }
  }
  out.sort((a, b) => (b.badge ?? 0) - (a.badge ?? 0));
  view("Events calendar", "calendar", { type: "hui" });
  view("People directory", "users", { type: "whanau" });
  view("Threads", "thread", { type: "threads" });
  view("Activity", "bell", { type: "activity" });
  view("Later", "bookmark", { type: "later" });
  view("Browse channels", "compass", { type: "browse" });
  const haveDm = new Set(
    s.channels.filter((c) => c.kind === "dm" && dmOthers(s, c).length === 1).map((c) => dmOthers(s, c)[0]),
  );
  for (const u of Object.values(s.users)) {
    if (u.id === s.me || haveDm.has(u.id)) continue;
    out.push({
      key: "u" + u.id,
      label: u.name,
      hint: u.role === "app" ? "App" : `${u.title}, ${u.org}`,
      lead: <Avatar user={u} size={20} presence />,
      go: () => A.openDm([u.id]),
    });
  }
  for (const c of s.channels.filter((x) => x.kind === "channel" && !x.joined && !x.isPrivate)) {
    out.push({
      key: c.id,
      label: c.name,
      hint: "Not joined",
      lead: channelGlyph(c, 16),
      go: () => A.openChannel(c.id),
    });
  }
  return out;
}

function Switcher() {
  const s = useS();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const all = useMemo(() => buildJumps(s), [s.channels, s.users, s.messages, s.lastRead]);
  const needle = q.trim().toLowerCase().replace(/^[#@]/, "");
  const shown = (
    needle ? all.filter((j) => j.label.toLowerCase().includes(needle) || j.hint.toLowerCase().includes(needle)) : all
  ).slice(0, 12);

  useEffect(() => {
    list.current?.querySelector(".is-on")?.scrollIntoView({ block: "nearest" });
  }, [idx]);

  const run = (j?: Jump) => {
    if (!j) return;
    A.modal(null);
    j.go();
  };

  return (
    <Modal onClose={close} width={600} className="switcher" hideClose>
      <div className="switcher-input">
        <Icon name="search" size={18} />
        <input
          autoFocus
          value={q}
          placeholder="Jump to a channel, person or view"
          aria-label="Jump to"
          onChange={(e) => {
            setQ(e.target.value);
            setIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setIdx((i) => Math.min(shown.length - 1, i + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setIdx((i) => Math.max(0, i - 1));
            } else if (e.key === "Enter") run(shown[idx]);
          }}
        />
        <kbd>Esc</kbd>
      </div>
      <div className="switcher-list" ref={list} role="listbox">
        {!needle && <div className="auto-title">Unread first, then everything else</div>}
        {shown.map((j, i) => (
          <button
            key={j.key}
            role="option"
            aria-selected={i === idx}
            className={"auto-item" + (i === idx ? " is-on" : "")}
            onMouseEnter={() => setIdx(i)}
            onClick={() => run(j)}
          >
            <span className="auto-lead">{j.lead}</span>
            <span className={"auto-label" + (j.badge ? " is-bold" : "")}>{j.label}</span>
            <span className="auto-hint">{j.hint}</span>
            {!!j.badge && <span className="badge">{j.badge}</span>}
          </button>
        ))}
        {!shown.length && (
          <p className="panel-note">
            Nothing matches "{q}". Press Enter in the search bar above to search messages instead.
          </p>
        )}
      </div>
    </Modal>
  );
}

// ---------------- shortcuts ----------------

const SHORTCUTS: [string, [string, string][]][] = [
  [
    "Get around",
    [
      ["⌘ K", "Jump to a channel, person or view"],
      ["⌘ G", "Search messages"],
      ["⌥ ↑ / ⌥ ↓", "Previous or next conversation"],
      ["⌘ ⇧ T", "Threads"],
      ["⌘ ⇧ M", "Activity"],
      ["⌘ ⇧ H", "Events calendar"],
      ["⌘ [ / ⌘ ]", "Back or forward"],
      ["Esc", "Close the side panel"],
    ],
  ],
  [
    "Write",
    [
      ["Enter", "Send"],
      ["⇧ Enter", "New line"],
      ["↑ in an empty box", "Edit your last message"],
      ["⌘ B / ⌘ I", "Bold or italic"],
      ["⌘ ⇧ X", "Strikethrough"],
      ["⌘ ⇧ C", "Inline code"],
      ["@  #  :  /", "Mention, link a channel, emoji, commands"],
    ],
  ],
  [
    "Housekeeping",
    [
      ["⌘ ,", "Preferences"],
      ["⌘ /", "This list"],
      ["⇧ Esc", "Mark everything as read"],
    ],
  ],
];

function Shortcuts() {
  return (
    <Modal title="Keyboard shortcuts" onClose={close} width={640}>
      <div className="shortcuts">
        {SHORTCUTS.map(([group, rows]) => (
          <section key={group}>
            <h4>{group}</h4>
            {rows.map(([keys, label]) => (
              <div key={keys} className="shortcut">
                <span>{label}</span>
                <kbd>{keys}</kbd>
              </div>
            ))}
          </section>
        ))}
      </div>
      <p className="panel-note">On Windows and Linux, use Ctrl in place of ⌘.</p>
    </Modal>
  );
}

// ---------------- new DM ----------------

function NewDm() {
  const s = useS();
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const needle = q.trim().toLowerCase();
  const people = Object.values(s.users)
    .filter((u) => u.id !== s.me && !picked.includes(u.id))
    .filter((u) => !needle || [u.name, u.title, u.org].join(" ").toLowerCase().includes(needle))
    .slice(0, 8);
  const hasApp = picked.some((id) => s.users[id].role === "app");
  return (
    <Modal
      title="New message"
      onClose={close}
      footer={
        <>
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!picked.length || (hasApp && picked.length > 1)}
            onClick={() => (A.modal(null), A.openDm(picked))}
          >
            {picked.length > 1 ? "Start group conversation" : "Open conversation"}
          </button>
        </>
      }
    >
      <div className="to-field">
        <span>To</span>
        {picked.map((id) => (
          <span key={id} className="chip">
            <Avatar user={s.users[id]} size={18} />
            <span>{s.users[id].name}</span>
            <button onClick={() => setPicked(picked.filter((x) => x !== id))} aria-label={`Remove ${s.users[id].name}`}>
              <Icon name="x" size={13} />
            </button>
          </span>
        ))}
        <input
          autoFocus
          value={q}
          placeholder={picked.length ? "Add another person" : "Name, role or company"}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !q && picked.length) setPicked(picked.slice(0, -1));
            if (e.key === "Enter" && people[0] && picked.length < 7) {
              setPicked([...picked, people[0].id]);
              setQ("");
            }
          }}
          aria-label="Find people"
        />
      </div>
      {hasApp && picked.length > 1 && <small className="error">Apps can only be messaged one to one.</small>}
      <div className="member-list">
        {people.map((u) => (
          <button
            key={u.id}
            className="member-row"
            onClick={() => {
              if (picked.length < 7) setPicked([...picked, u.id]);
              setQ("");
            }}
          >
            <Avatar user={u} size={32} presence />
            <span>
              <strong>{u.name}</strong>
              <em>{u.role === "app" ? "App" : `${u.title}${u.org ? ", " + u.org : ""}`}</em>
            </span>
            <span className="tag">{u.role === "app" ? "App" : CHAPTERS[u.chapter].short}</span>
          </button>
        ))}
        {!people.length && (
          <p className="panel-note">Nobody matches "{q}". Try the People directory for filters by chapter and craft.</p>
        )}
      </div>
    </Modal>
  );
}

// ---------------- new hui ----------------

function NewHui() {
  const s = useS();
  const me = s.users[s.me];
  const soon = new Date(Date.now() + 7 * 86400000);
  const [title, setTitle] = useState("");
  const [chapter, setChapter] = useState<ChapterId | "online">(me.chapter);
  const [kind, setKind] = useState<HuiEvent["kind"]>("meetup");
  const [date, setDate] = useState(
    `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, "0")}-${String(soon.getDate()).padStart(2, "0")}`,
  );
  const [time, setTime] = useState("17:30");
  const [duration, setDuration] = useState(120);
  const [venue, setVenue] = useState("");
  const [blurb, setBlurb] = useState("");
  const [capacity, setCapacity] = useState(40);
  const start = new Date(`${date}T${time}`).getTime();
  const past = !Number.isFinite(start) || start < Date.now();
  const ok = title.trim() && venue.trim() && !past;
  const target =
    (chapter === "online" ? undefined : chanOf(s, CHAPTERS[chapter].channel))?.name ?? "events-and-meetups";

  return (
    <Modal
      title="Propose an event"
      onClose={close}
      width={600}
      footer={
        <>
          <span className="foot-note">Posts to #{target}</span>
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!ok}
            onClick={() => {
              A.modal(null);
              A.createEvent({
                title: title.trim(),
                chapter,
                kind: chapter === "online" ? "online" : kind,
                start,
                durationMin: duration,
                venue: venue.trim(),
                blurb: blurb.trim() || "Details to come.",
                capacity,
              });
            }}
          >
            Post event
          </button>
        </>
      }
    >
      <label className="field">
        <span>What is it called?</span>
        <input
          className="input"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Product breakfast, pricing teardown, coffee catch-up"
        />
      </label>
      <div className="two-col">
        <label className="field">
          <span>Where</span>
          <select
            className="select"
            value={chapter}
            onChange={(e) => setChapter(e.target.value as ChapterId | "online")}
          >
            {(Object.keys(CHAPTERS) as (ChapterId | "online")[]).map((k) => (
              <option key={k} value={k}>
                {CHAPTERS[k].en}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Kind</span>
          <select
            className="select"
            value={chapter === "online" ? "online" : kind}
            disabled={chapter === "online"}
            onChange={(e) => setKind(e.target.value as HuiEvent["kind"])}
          >
            <option value="meetup">Meetup</option>
            <option value="workshop">Workshop</option>
            <option value="social">Social</option>
            {chapter === "online" && <option value="online">Online</option>}
          </select>
        </label>
        <label className="field">
          <span>Date</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field">
          <span>Starts</span>
          <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <label className="field">
          <span>Runs for</span>
          <select className="select" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
            {[30, 60, 90, 120, 180, 240].map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} minutes` : `${m / 60} ${m === 60 ? "hour" : "hours"}`}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Seats</span>
          <input
            className="input"
            type="number"
            min={2}
            max={1000}
            value={capacity}
            onChange={(e) => setCapacity(Math.max(2, Number(e.target.value) || 2))}
          />
        </label>
      </div>
      {past && <small className="error">Choose a date and time in the future.</small>}
      <label className="field">
        <span>Venue</span>
        <input
          className="input"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          placeholder={chapter === "online" ? "Huddle or video link" : "Name and street"}
        />
      </label>
      <label className="field">
        <span>What should people expect?</span>
        <textarea
          className="input"
          rows={3}
          value={blurb}
          onChange={(e) => setBlurb(e.target.value)}
          placeholder="Two sentences is plenty"
        />
      </label>
    </Modal>
  );
}

// ---------------- small ones ----------------

function ConfirmDelete({ id }: { id: string }) {
  const s = useS();
  const m = msgOf(s, id);
  if (!m) return null;
  const replies = s.messages.filter((x) => x.threadId === id).length;
  return (
    <Modal
      title="Delete message"
      onClose={close}
      width={480}
      footer={
        <>
          <button className="btn" onClick={() => (A.editing(null), close())}>
            Keep message
          </button>
          <button
            className="btn btn-danger"
            onClick={() => {
              A.remove(id);
              A.editing(null);
              close();
              A.toast("Message deleted");
            }}
          >
            Delete message
          </button>
        </>
      }
    >
      <p>
        This cannot be undone.
        {replies > 0 ? ` The ${replies} ${replies === 1 ? "reply" : "replies"} in its thread will be deleted too.` : ""}
      </p>
      <blockquote className="delete-preview">
        <strong>{s.users[m.userId]?.name}</strong>
        <span>{plainText(s, m.text).slice(0, 220) || "Attachment"}</span>
      </blockquote>
    </Modal>
  );
}

function CanvasModal({ channelId }: { channelId: string }) {
  const s = useS();
  const c = chanOf(s, channelId);
  if (!c?.canvas) return null;
  return (
    <Modal
      title={
        <>
          <Icon name="canvas" size={17} /> {c.canvas.title}
        </>
      }
      onClose={close}
      width={680}
      footer={
        <>
          <span className="foot-note">Canvas in #{c.name}</span>
          <button className="btn" onClick={() => (close(), A.openChannel(c.id))}>
            Open #{c.name}
          </button>
        </>
      }
    >
      <CanvasDoc c={c} />
    </Modal>
  );
}

export function ModalHost() {
  const s = useS();
  const m = s.modal;
  if (!m) return null;
  switch (m.type) {
    case "createWorkspace":
      return <CreateWorkspace />;
    case "workspaceInvites":
      return s.workspace ? <WorkspaceInvites workspaceId={s.workspace.id} /> : null;
    case "workspaceBots":
      return s.workspace ? <WorkspaceBots workspaceId={s.workspace.id} /> : null;
    case "createChannel":
      return <CreateChannel />;
    case "prefs":
      return <Prefs initial={m.tab} />;
    case "status":
      return <Status />;
    case "switcher":
      return <Switcher />;
    case "shortcuts":
      return <Shortcuts />;
    case "newDm":
      return <NewDm />;
    case "newHui":
      return <NewHui />;
    case "confirmDelete":
      return <ConfirmDelete id={m.id} />;
    case "canvas":
      return <CanvasModal channelId={m.channelId} />;
    case "image":
      return (
        <Modal title={m.name} onClose={close} width={900} className="image-modal">
          <img src={m.src} alt={m.name} />
        </Modal>
      );
  }
}

async function workspaceAction(data: WorkspaceAction) {
  const result = await manageWorkspace({ data });
  if ("error" in result && result.error) throw new Error(result.error);
  return result;
}

function CreateWorkspace() {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [editedAddress, setEditedAddress] = useState(false);
  const [channels, setChannels] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const names = channels
        .split(/[,\n]/)
        .map((value) => value.trim().replace(/^#/, ""))
        .filter(Boolean);
      const result = await workspaceAction({ action: "create", name, slug: address, channels: [...new Set(names)] });
      if (!("workspace" in result) || !result.workspace) throw new Error("Workspace could not be created.");
      openWorkspace(result.workspace.slug);
    } catch (error) {
      setError((error as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Create Workspace"
      onClose={busy ? () => undefined : close}
      footer={
        <>
          <button className="btn" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button className="btn btn-primary" form="workspace-create" disabled={busy || !name.trim() || !address}>
            {busy ? "Creating…" : "Create workspace"}
          </button>
        </>
      }
    >
      <form
        id="workspace-create"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void submit();
        }}
      >
        <label className="field">
          <span>Workspace name</span>
          <input
            className="input"
            autoFocus
            required
            maxLength={60}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!editedAddress) setAddress(slug(e.target.value).slice(0, 50).replace(/-$/, ""));
            }}
          />
        </label>
        <label className="field">
          <span>Workspace URL slug</span>
          <input
            className="input"
            required
            maxLength={50}
            value={address}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            onChange={(e) => {
              setEditedAddress(true);
              setAddress(e.target.value);
            }}
          />
          <small>
            {location.origin}
            {workspaceHref(address || "your-workspace")}
          </small>
        </label>
        <label className="field">
          <span>Initial channels</span>
          <textarea
            className="input"
            rows={3}
            maxLength={650}
            value={channels}
            onChange={(e) => setChannels(e.target.value)}
            placeholder="introductions, announcements"
          />
          <small>#general is included. Add up to 10 more, separated by commas or new lines.</small>
        </label>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

function WorkspaceInvites({ workspaceId }: { workspaceId: string }) {
  const [expires, setExpires] = useState<number | null>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    let live = true;
    workspaceAction({ action: "inviteStatus", workspaceId })
      .then((result) => {
        if (live && "expires" in result) setExpires(result.expires ?? null);
      })
      .catch((error) => {
        if (live) setError(error.message);
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [workspaceId]);

  async function change(action: "rotateInvite" | "revokeInvite") {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const result = await workspaceAction({ action, workspaceId });
      if ("expires" in result) setExpires(result.expires ?? null);
      const code = "code" in result ? result.code : undefined;
      setLink(code ? `${location.origin}/#invite=${encodeURIComponent(code)}` : "");
      setStatus(action === "revokeInvite" ? "Invite link revoked." : "Invite link generated.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Invite link copied.");
    } catch {
      setStatus("Select the link and copy it manually.");
    }
  }

  return (
    <Modal
      title="Workspace invite links"
      onClose={close}
      footer={
        <>
          {expires && (
            <button className="btn" disabled={busy} onClick={() => void change("revokeInvite")}>
              Revoke link
            </button>
          )}
          <button className="btn btn-primary" disabled={busy} onClick={() => void change("rotateInvite")}>
            {expires ? "Replace invite link" : "Generate invite link"}
          </button>
        </>
      }
    >
      <p>Anyone with the link can join this workspace after signing in. A link expires after seven days.</p>
      {expires && <p>Expires {new Date(expires).toLocaleString()}. Replacing the link invalidates the previous one.</p>}
      {link && (
        <label className="field">
          <span>Shareable invite link</span>
          <input className="input" readOnly value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
      {link && (
        <button className="btn" onClick={() => void copy()}>
          Copy link
        </button>
      )}
      {status && <p role="status">{status}</p>}
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}

const botLabels: Record<BotKey, [string, string]> = {
  kaiawhina: ["Workspace Assistant", "Answers common questions in direct messages."],
  kupu: ["Word of the Day", "Enables /word, direct replies and optional weekday posts."],
  huibot: ["Event Bot", "Announces events and posts reminders."],
  kawhebot: ["Coffee pairing", "Pairs members who join the selected channel every fortnight."],
};

function WorkspaceBots({ workspaceId }: { workspaceId: string }) {
  const [settings, setSettings] = useState<WorkspaceBotSettings | null>(null);
  const [channels, setChannels] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    workspaceAction({ action: "getBots", workspaceId })
      .then((result) => {
        if (live && "settings" in result && result.settings) {
          setSettings(result.settings);
          setChannels(result.channels);
        }
      })
      .catch((error) => {
        if (live) setError(error.message);
      });
    return () => {
      live = false;
    };
  }, [workspaceId]);

  async function save() {
    if (!settings) return;
    setBusy(true);
    setError("");
    try {
      await workspaceAction({ action: "saveBots", workspaceId, settings });
      A.toast("Workspace bot settings saved.");
      close();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const channelOptions = channels.map((c) => (
    <option key={c.id} value={c.id}>
      #{c.name}
    </option>
  ));
  return (
    <Modal
      title="Workspace bot settings"
      onClose={busy ? () => undefined : close}
      footer={
        <>
          <button className="btn" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={busy || !settings} onClick={() => void save()}>
            {busy ? "Saving…" : "Save settings"}
          </button>
        </>
      }
    >
      {!settings && !error && <p role="status">Loading bot settings…</p>}
      {settings && (
        <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
          {BOT_KEYS.map((key) => (
            <div key={key}>
              <label className="agree">
                <input
                  type="checkbox"
                  checked={settings.bots[key]}
                  onChange={(e) => setSettings({ ...settings, bots: { ...settings.bots, [key]: e.target.checked } })}
                />
                <span>
                  <strong>{botLabels[key][0]}</strong>
                  <br />
                  <small>{botLabels[key][1]}</small>
                </span>
              </label>
              {key === "kupu" && settings.bots.kupu && (
                <label className="field">
                  <span>Weekday word channel</span>
                  <select
                    className="input"
                    value={settings.kupuChannel ?? ""}
                    onChange={(e) => setSettings({ ...settings, kupuChannel: e.target.value || null })}
                  >
                    <option value="">No scheduled posts</option>
                    {channelOptions}
                  </select>
                </label>
              )}
              {key === "kawhebot" && settings.bots.kawhebot && (
                <label className="field">
                  <span>Coffee pairing channel</span>
                  <select
                    className="input"
                    value={settings.kawheChannel ?? ""}
                    onChange={(e) => setSettings({ ...settings, kawheChannel: e.target.value || null })}
                  >
                    <option value="">Choose a channel</option>
                    {channelOptions}
                  </select>
                </label>
              )}
            </div>
          ))}
        </fieldset>
      )}
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}
