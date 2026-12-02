import { downloadFile } from "./net";
import { A, chanOf, useS } from "./store";
import type { Attachment, HuiEvent, Message } from "./types";
import { AvatarStack, Icon } from "./ui";
import { CHAPTERS, fmtTime, icsFor } from "./util";

const KIND_LABEL: Record<HuiEvent["kind"], string> = {
  meetup: "Meetup",
  workshop: "Workshop",
  conference: "Conference",
  online: "Online",
  social: "Social",
};

export function downloadIcs(ev: HuiEvent) {
  const blob = new Blob([icsFor(ev)], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download =
    ev.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") + ".ics";
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function EventCard({ ev, wide }: { ev: HuiEvent; wide?: boolean }) {
  const s = useS();
  const start = new Date(ev.start);
  const going = ev.going.includes(s.me);
  const full = ev.going.length >= ev.capacity;
  const left = ev.capacity - ev.going.length;
  const past = ev.start + ev.durationMin * 60000 < Date.now();
  const chapter = CHAPTERS[ev.chapter];
  const host = s.users[ev.host];
  const ch = chanOf(s, ev.channelId);
  const multiDay = ev.durationMin > 60 * 12;
  const when = multiDay
    ? `${start.toLocaleDateString("en-NZ", { weekday: "long" })}, two days`
    : `${start.toLocaleDateString("en-NZ", { weekday: "long" })}, ${fmtTime(ev.start)} to ${fmtTime(ev.start + ev.durationMin * 60000)}`;

  return (
    <article className={"event-card" + (wide ? " event-wide" : "") + (going ? " is-going" : "")}>
      <div className="event-date" aria-hidden="true">
        <span>{start.toLocaleDateString("en-NZ", { month: "short" })}</span>
        <strong>{start.getDate()}</strong>
      </div>
      <div className="event-body">
        <div className="event-tags">
          <span className={"tag tag-" + ev.kind}>{KIND_LABEL[ev.kind]}</span>
          <span className="tag">{chapter.en}</span>
          {!past && left > 0 && left <= 5 && (
            <span className="tag tag-warn">
              {left} {left === 1 ? "seat" : "seats"} left
            </span>
          )}
          {!past && full && <span className="tag tag-warn">Full</span>}
        </div>
        <h4>{ev.title}</h4>
        <p className="event-when">
          <Icon name="clock" size={14} /> {when}
        </p>
        <p className="event-when">
          <Icon name="mapPin" size={14} /> {ev.venue}
        </p>
        {wide && <p className="event-blurb">{ev.blurb}</p>}
        <div className="event-foot">
          <AvatarStack users={ev.going.map((u) => s.users[u])} size={22} max={4} />
          <span className="event-count">
            {ev.going.length} going{host ? `, hosted by ${host.id === s.me ? "you" : host.name.split(" ")[0]}` : ""}
          </span>
        </div>
        <div className="event-actions">
          {past ? (
            <span className="event-past">This event has ended</span>
          ) : (
            <button
              className={"btn " + (going ? "btn-on" : "btn-primary")}
              onClick={() => A.rsvp(ev.id)}
              disabled={!going && full}
            >
              {going ? (
                <>
                  <Icon name="check" size={15} /> Going
                </>
              ) : full ? (
                "Full"
              ) : (
                "RSVP"
              )}
            </button>
          )}
          <button className="btn" onClick={() => downloadIcs(ev)} title="Download a calendar file">
            <Icon name="download" size={15} /> Add to calendar
          </button>
          {wide && ch && (
            <button
              className="btn btn-quiet"
              onClick={() => {
                A.openChannel(ch.id);
                if (ev.sourceThreadId) A.panel({ type: "thread", id: ev.sourceThreadId });
              }}
            >
              {ev.sourceThreadId ? "Open source thread" : `Discuss in #${ch.name}`}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function OstArt() {
  const note = (x: number, y: number, w: number, fill: string, lines = 2) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={w} height="34" rx="3" fill={fill} />
      {Array.from({ length: lines }).map((_, i) => (
        <rect key={i} x={x + 6} y={y + 9 + i * 9} width={w - 12 - i * 10} height="3" rx="1.5" fill="rgba(0,0,0,.28)" />
      ))}
    </g>
  );
  const link = (x1: number, y1: number, x2: number, y2: number) => (
    <path
      key={`${x1}${y1}${x2}${y2}`}
      d={`M${x1} ${y1} C${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`}
      fill="none"
      stroke="#8a968f"
      strokeWidth="1.5"
    />
  );
  return (
    <svg
      viewBox="0 0 420 236"
      className="art"
      role="img"
      aria-label="Photo of a whiteboard with an opportunity solution tree made of sticky notes"
    >
      <rect width="420" height="236" fill="#eef1ec" />
      <rect x="10" y="10" width="400" height="216" rx="4" fill="#fbfcfa" stroke="#d3d9d3" />
      {link(210, 54, 100, 86)}
      {link(210, 54, 210, 86)}
      {link(210, 54, 322, 86)}
      {link(100, 120, 62, 152)}
      {link(100, 120, 136, 152)}
      {link(210, 120, 210, 152)}
      {link(322, 120, 290, 152)}
      {link(322, 120, 360, 152)}
      {note(160, 20, 100, "#f2b705", 2)}
      {note(56, 86, 88, "#9fd8cb")}
      {note(166, 86, 88, "#9fd8cb")}
      {note(278, 86, 88, "#9fd8cb")}
      {note(26, 152, 68, "#f7c8d6")}
      {note(102, 152, 68, "#f7c8d6", 1)}
      {note(176, 152, 68, "#f7c8d6")}
      {note(256, 152, 68, "#c9d7f5", 1)}
      {note(330, 152, 68, "#c9d7f5")}
      {note(176, 194, 68, "#fff2a8", 1)}
      <path d="M128 144l12 8-13 5" fill="none" stroke="#c22a3a" strokeWidth="2" strokeLinecap="round" />
      <circle cx="356" cy="146" r="9" fill="none" stroke="#c22a3a" strokeWidth="2" />
    </svg>
  );
}

const EXT_COLOR: Record<string, string> = {
  pdf: "#c22a3a",
  docx: "#2d6cb5",
  doc: "#2d6cb5",
  xlsx: "#2f8f5b",
  csv: "#2f8f5b",
  pptx: "#d0672a",
  fig: "#8a4fb0",
  zip: "#6b7a76",
};

export function Attachments({ m }: { m: Message }) {
  const s = useS();
  if (!m.attachments?.length) return null;
  return (
    <div className="attachments">
      {m.attachments.map((a, i) => (
        <AttachmentView key={i} a={a} m={m} me={s.me} />
      ))}
    </div>
  );
}

function AttachmentView({ a, m, me }: { a: Attachment; m: Message; me: string }) {
  const s = useS();
  switch (a.type) {
    case "file":
      return (
        <button
          className="file-card"
          disabled={!a.fileId}
          onClick={() => {
            if (a.fileId)
              void downloadFile(a.fileId, a.name).catch(() => A.toast("This attachment could not be downloaded."));
          }}
        >
          <span className="file-icon" style={{ background: EXT_COLOR[a.ext] ?? "#6b7a76" }}>
            {a.ext.slice(0, 4)}
          </span>
          <span className="file-meta">
            <strong>{a.name}</strong>
            <span>
              {a.size} {a.ext.toUpperCase()}
              {a.fileId ? "" : " · No download available"}
            </span>
          </span>
          {a.fileId && <Icon name="download" size={16} />}
        </button>
      );
    case "image":
      return (
        <figure className="image-card">
          {a.dataUrl ? (
            <button
              onClick={() => A.modal({ type: "image", src: a.dataUrl!, name: a.name })}
              aria-label={`Open ${a.name}`}
            >
              <img src={a.dataUrl} alt={a.name} />
            </button>
          ) : (
            <OstArt />
          )}
          <figcaption>{a.name}</figcaption>
        </figure>
      );
    case "link":
      return (
        <a className="link-card" href={a.url} target="_blank" rel="noreferrer noopener">
          <span className="link-site">{a.site}</span>
          <strong>{a.title}</strong>
          <span>{a.desc}</span>
        </a>
      );
    case "event": {
      const ev = s.events.find((e) => e.id === a.eventId);
      return ev ? <EventCard ev={ev} /> : null;
    }
    case "poll": {
      const total = a.options.reduce((n, o) => n + o.votes.length, 0);
      const top = Math.max(...a.options.map((o) => o.votes.length));
      return (
        <div className="poll">
          <h4>{a.question}</h4>
          {a.options.map((o) => {
            const pct = total ? Math.round((o.votes.length / total) * 100) : 0;
            const mine = o.votes.includes(me);
            return (
              <button
                key={o.id}
                className={"poll-opt" + (mine ? " is-mine" : "")}
                onClick={() => A.vote(m.id, o.id)}
                aria-pressed={mine}
              >
                <span className="poll-bar" style={{ width: pct + "%" }} />
                <span className="poll-check">{mine && <Icon name="check" size={13} />}</span>
                <span className="poll-text">{o.text}</span>
                <span className={"poll-pct" + (o.votes.length === top && total > 0 ? " is-top" : "")}>
                  {o.votes.length} <em>{pct}%</em>
                </span>
              </button>
            );
          })}
          <p className="poll-foot">
            {total} {total === 1 ? "vote" : "votes"}. Choose one, change it any time.
          </p>
        </div>
      );
    }
    case "job": {
      const saved = s.saved.some((x) => x.id === m.id);
      const poster = s.users[m.userId];
      const text = m.text.match(/<@([^>]+)>/);
      const contact = poster?.role === "app" && text ? text[1] : m.userId;
      return (
        <article className="job-card">
          <div className="job-head">
            <span className="job-icon">
              <Icon name="briefcase" size={18} />
            </span>
            <div>
              <h4>{a.role}</h4>
              <p>{a.company}</p>
            </div>
            <span className="job-band">{a.band}</span>
          </div>
          <p className="job-blurb">{a.blurb}</p>
          <div className="job-tags">
            <span className="tag">
              <Icon name="mapPin" size={12} /> {a.location}
            </span>
            <span className="tag">{a.mode}</span>
            {a.tags.map((t) => (
              <span key={t} className="tag tag-soft">
                {t}
              </span>
            ))}
          </div>
          <div className="event-actions">
            {contact !== me && (
              <button className="btn btn-primary" onClick={() => A.openDm([contact])}>
                Message {s.users[contact]?.name.split(" ")[0]}
              </button>
            )}
            <button className={"btn" + (saved ? " btn-on" : "")} onClick={() => A.toggleSave(m.id)}>
              <Icon name="bookmark" size={15} fill={saved} /> {saved ? "Saved" : "Save for later"}
            </button>
          </div>
        </article>
      );
    }
  }
}
