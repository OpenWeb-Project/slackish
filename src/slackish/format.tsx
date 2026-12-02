import { Fragment, type ReactNode } from 'react';
import { shortcodeToEmoji } from './emoji';
import { A, chanOf, get } from './store';

interface Ctx {
  hl?: string;
  n: number;
}

type Rule = { re: RegExp; render: (m: RegExpExecArray, ctx: Ctx) => ReactNode };

const RULES: Rule[] = [
  { re: /¯\\_\(ツ\)_\/¯/, render: (m) => m[0] },
  { re: /`([^`\n]+)`/, render: (m, c) => <code key={c.n++} className="code">{m[1]}</code> },
  {
    re: /<@([^>\s]+)>/,
    render: (m, c) => {
      const s = get();
      const u = s.users[m[1]];
      if (!u) return '@' + m[1];
      return (
        <button
          key={c.n++}
          className={'mention' + (u.id === s.me ? ' mention-me' : '')}
          onClick={(e) => {
            e.stopPropagation();
            A.panel({ type: 'profile', id: u.id });
          }}
        >
          @{u.name}
        </button>
      );
    },
  },
  {
    re: /<#([^>\s]+)>/,
    render: (m, c) => {
      const ch = chanOf(get(), m[1]);
      if (!ch) return '#' + m[1];
      return (
        <button
          key={c.n++}
          className="mention mention-channel"
          onClick={(e) => {
            e.stopPropagation();
            A.openChannel(ch.id);
          }}
        >
          #{ch.name}
        </button>
      );
    },
  },
  { re: /<!(here|channel|everyone)>/, render: (m, c) => <span key={c.n++} className="mention mention-me">@{m[1]}</span> },
  {
    re: /https?:\/\/[^\s<>]*[^\s<>.,;:!?)]/,
    render: (m, c) => (
      <a key={c.n++} href={m[0]} target="_blank" rel="noreferrer noopener">
        {m[0]}
      </a>
    ),
  },
  {
    re: /:([a-z0-9_+-]+):/i,
    render: (m, c) => {
      const e = shortcodeToEmoji(m[1]);
      return e ? (
        <span key={c.n++} className="emoji" title={m[0]}>
          {e}
        </span>
      ) : (
        m[0]
      );
    },
  },
  { re: /\*(\S(?:[^*\n]*\S)?)\*/, render: (m, c) => <strong key={c.n++}>{inline(m[1], c)}</strong> },
  { re: /(?<![\p{L}\p{N}])_(\S(?:[^_\n]*\S)?)_(?![\p{L}\p{N}])/u, render: (m, c) => <em key={c.n++}>{inline(m[1], c)}</em> },
  { re: /~(\S(?:[^~\n]*\S)?)~/, render: (m, c) => <s key={c.n++}>{inline(m[1], c)}</s> },
];

function plain(text: string, ctx: Ctx): ReactNode {
  if (!text) return null;
  const hl = ctx.hl?.trim();
  if (!hl) return text;
  const lower = text.toLowerCase();
  const needle = hl.toLowerCase();
  const out: ReactNode[] = [];
  let from = 0;
  for (;;) {
    const at = lower.indexOf(needle, from);
    if (at < 0) break;
    if (at > from) out.push(text.slice(from, at));
    out.push(<mark key={ctx.n++}>{text.slice(at, at + needle.length)}</mark>);
    from = at + needle.length;
  }
  if (!out.length) return text;
  if (from < text.length) out.push(text.slice(from));
  return <Fragment key={ctx.n++}>{out}</Fragment>;
}

function inline(text: string, ctx: Ctx): ReactNode[] {
  let best: RegExpExecArray | null = null;
  let rule: Rule | null = null;
  for (const r of RULES) {
    const m = r.re.exec(text);
    if (m && (best === null || m.index < best.index)) {
      best = m;
      rule = r;
    }
  }
  if (!best || !rule) return [plain(text, ctx)];
  return [
    plain(text.slice(0, best.index), ctx),
    rule.render(best, ctx),
    ...inline(text.slice(best.index + best[0].length), ctx),
  ];
}

function withBreaks(rows: string[], ctx: Ctx): ReactNode {
  return rows.map((row, i) => (
    <Fragment key={ctx.n++}>
      {i > 0 && <br />}
      {inline(row, ctx)}
    </Fragment>
  ));
}

function prose(text: string, ctx: Ctx): ReactNode[] {
  const rows = text.split('\n');
  const out: ReactNode[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push(<p key={ctx.n++}>{withBreaks(para, ctx)}</p>);
    para = [];
  };
  let i = 0;
  while (i < rows.length) {
    const r = rows[i];
    if (/^#{1,2} /.test(r)) {
      flush();
      out.push(r.startsWith('## ') ? <h4 key={ctx.n++}>{inline(r.slice(3), ctx)}</h4> : <h3 key={ctx.n++}>{inline(r.slice(2), ctx)}</h3>);
      i++;
    } else if (/^>\s?/.test(r) || r === '>') {
      flush();
      const q: string[] = [];
      while (i < rows.length && /^>/.test(rows[i])) q.push(rows[i++].replace(/^>\s?/, ''));
      out.push(<blockquote key={ctx.n++}>{withBreaks(q, ctx)}</blockquote>);
    } else if (/^[-•] /.test(r)) {
      flush();
      const items: string[] = [];
      while (i < rows.length && /^[-•] /.test(rows[i])) items.push(rows[i++].slice(2));
      out.push(
        <ul key={ctx.n++}>
          {items.map((it) => (
            <li key={ctx.n++}>{inline(it, ctx)}</li>
          ))}
        </ul>,
      );
    } else if (/^\d+\. /.test(r)) {
      flush();
      const items: string[] = [];
      while (i < rows.length && /^\d+\. /.test(rows[i])) items.push(rows[i++].replace(/^\d+\. /, ''));
      out.push(
        <ol key={ctx.n++}>
          {items.map((it) => (
            <li key={ctx.n++}>{inline(it, ctx)}</li>
          ))}
        </ol>,
      );
    } else if (r.trim() === '') {
      flush();
      i++;
    } else {
      para.push(r);
      i++;
    }
  }
  flush();
  return out;
}

const JUMBO = /^(?:\s|\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|️|‍|⃣|[0-9#*])+$/u;

export function isJumbo(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 24 || /^[0-9#*\s]+$/.test(t)) return false;
  return JUMBO.test(t);
}

export function RichText({ text, hl }: { text: string; hl?: string }) {
  const ctx: Ctx = { hl, n: 0 };
  const parts = text.split('```');
  const out: ReactNode[] = [];
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      out.push(
        <pre key={'c' + i} className="codeblock">
          <code>{part.replace(/^\n+|\n+$/g, '')}</code>
        </pre>,
      );
    } else if (part.trim()) {
      out.push(...prose(part.replace(/^\n+|\n+$/g, ''), ctx));
    }
  });
  return <div className={'rich' + (isJumbo(text) ? ' rich-jumbo' : '')}>{out}</div>;
}
