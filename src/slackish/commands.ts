import { A, canPost, chanOf, encodeText, get } from "./store";
import type { Attachment, ID } from "./types";
import { uid } from "./util";

export interface Command {
  name: string;
  hint: string;
  desc: string;
}

export const COMMANDS: Command[] = [
  { name: "help", hint: "", desc: "See everything you can do here" },
  { name: "poll", hint: '"Question" "Option one" "Option two"', desc: "Ask the channel to vote" },
  { name: "event", hint: "", desc: "Propose an event for your chapter" },
  { name: "job", hint: "Role | Company | Location | Salary band | Hybrid or remote", desc: "Post a role as a card" },
  { name: "word", hint: "", desc: "Share an English word of the day" },
  { name: "status", hint: "[emoji] [text]", desc: "Set your status, or clear it with no text" },
  { name: "away", hint: "", desc: "Switch between active and away" },
  { name: "dnd", hint: "", desc: "Pause or resume notifications" },
  { name: "topic", hint: "[text]", desc: "Set the channel topic" },
  { name: "who", hint: "", desc: "List the people in this channel" },
  { name: "huddle", hint: "", desc: "Start or join a huddle here" },
  { name: "mute", hint: "", desc: "Mute or unmute this channel" },
  { name: "leave", hint: "", desc: "Leave this channel" },
  { name: "shrug", hint: "[text]", desc: "Add a shrug to your message" },
  { name: "me", hint: "[action]", desc: "Describe what you are doing, in italics" },
];

interface SubmitOpts {
  threadId?: ID;
  attachments?: Attachment[];
  alsoChannel?: boolean;
}

const say = (channelId: ID, text: string, o: SubmitOpts = {}) => A.send(channelId, encodeText(get(), text), o);

export function submit(channelId: ID, raw: string, o: SubmitOpts = {}) {
  const s = get();
  const c = chanOf(s, channelId);
  if (!c) return;
  const text = raw.trim();
  if (!text && !o.attachments?.length) return;

  if (!text.startsWith("/") || text.startsWith("//")) {
    say(channelId, text, o);
    return;
  }

  const [head, ...restParts] = text.slice(1).split(" ");
  const cmd = head.toLowerCase();
  const rest = restParts.join(" ").trim();
  const me = s.users[s.me];
  const blocked = !o.threadId && !canPost(s, c);
  const whisper = (note: string) => A.whisper(channelId, note, o.threadId);

  switch (cmd) {
    case "help":
      whisper(
        "*Commands you can use here*\n" +
          COMMANDS.map((x) => `- \`/${x.name}${x.hint ? " " + x.hint : ""}\` ${x.desc}`).join("\n"),
      );
      return;
    case "shrug":
      say(channelId, `${rest} ¯\\_(ツ)_/¯`.trim(), o);
      return;
    case "me":
      if (rest) say(channelId, `_${rest}_`, o);
      return;
    case "kupu":
    case "word":
      if (blocked) return whisper("Only organisers can post here. Try `/word` in <#korero>.");
      A.kupu(channelId, o.threadId);
      return;
    case "poll": {
      if (blocked) return whisper("Only organisers can post here. Polls work in every other channel.");
      const parts = [...rest.matchAll(/["“]([^"”]+)["”]/g)].map((m) => m[1].trim());
      if (parts.length < 3) {
        whisper(
          'A poll needs a question and at least two options, each in quotes.\n`/poll "Best day for a meetup?" "Tuesday" "Wednesday" "Thursday"`',
        );
        return;
      }
      const [question, ...opts] = parts;
      A.send(channelId, "", {
        threadId: o.threadId,
        attachments: [
          { type: "poll", question, options: opts.slice(0, 8).map((t) => ({ id: "o" + uid(), text: t, votes: [] })) },
        ],
      });
      return;
    }
    case "mahi":
    case "job": {
      const f = rest.split("|").map((x) => x.trim());
      if (f.length < 4 || !f[0] || !f[3]) {
        whisper(
          "Roles need a salary band. Use this shape:\n`/job Senior PM | Example Company | Auckland | $140k to $160k | Hybrid`",
        );
        return;
      }
      const target = chanOf(s, "jobs")?.joined ? "jobs" : channelId;
      if (target === channelId && blocked) return whisper("Join <#jobs> first, then post the role there.");
      A.send(target, "", {
        attachments: [
          {
            type: "job",
            role: f[0],
            company: f[1],
            location: f[2],
            band: f[3],
            mode: f[4] || "Ask the poster",
            blurb: f[5] || `Message ${me.name.split(" ")[0]} for the details.`,
            tags: [],
          },
        ],
      });
      if (target !== channelId) A.toast("Role posted", { label: "View post", view: { type: "channel", id: target } });
      return;
    }
    case "hui":
    case "event":
      A.modal({ type: "newHui" });
      return;
    case "status": {
      if (!rest) {
        A.updateMe({ status: undefined });
        whisper("Status cleared.");
        return;
      }
      const m = rest.match(/^(\p{Extended_Pictographic}️?)\s*(.*)$/u);
      A.updateMe({ status: m ? { emoji: m[1], text: m[2] || "" } : { emoji: "💬", text: rest } });
      whisper(`Status set to "${rest}".`);
      return;
    }
    case "away": {
      const next = me.presence === "active" ? "away" : "active";
      A.updateMe({ presence: next });
      whisper(`You are now ${next}.`);
      return;
    }
    case "dnd":
      A.prefs({ paused: !s.prefs.paused });
      A.updateMe({ presence: s.prefs.paused ? "active" : "dnd" });
      whisper(s.prefs.paused ? "Notifications are back on." : "Notifications paused. Type `/dnd` again to resume.");
      return;
    case "topic":
      if (c.kind === "dm") return whisper("Direct messages do not have a topic.");
      A.setTopic(channelId, rest);
      return;
    case "who": {
      const names = c.members.map((u) => s.users[u]?.name).filter(Boolean);
      whisper(`*${names.length} ${names.length === 1 ? "person" : "people"} here*\n${names.join(", ")}`);
      return;
    }
    case "huddle":
      A.startHuddle(channelId);
      return;
    case "mute":
      A.updateChannel(channelId, { muted: !c.muted });
      whisper(
        c.muted
          ? "Unmuted. You will see unread badges here again."
          : "Muted. This conversation will stay quiet in your sidebar.",
      );
      return;
    case "leave":
      if (c.kind === "dm") return whisper("You cannot leave a direct message.");
      A.leave(channelId);
      return;
    default:
      whisper(`\`/${cmd}\` is not a command here. Type \`/help\` to see the list.`);
  }
}
