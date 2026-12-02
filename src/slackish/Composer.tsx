import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { COMMANDS, submit } from './commands';
import { EmojiPicker } from './EmojiPicker';
import { searchEmoji } from './emoji';
import { A, canPost, chanLabel, chanOf, get, useS } from './store';
import type { Attachment, ID } from './types';
import { Avatar, Icon, Popover, useAnchor } from './ui';
import { channelGlyph } from './Shell';
import { ATTACHMENT_LIMIT, FILE_LIMIT, humanSize } from './util';

interface Suggestion {
  key: string;
  insert: string;
  lead: ReactNode;
  label: string;
  hint?: string;
}

interface Auto {
  start: number;
  items: Suggestion[];
  title: string;
}

type ComposerAttachment = Attachment & { content?: string };

export function Composer({ channelId, threadId, autoFocus }: { channelId: ID; threadId?: ID; autoFocus?: boolean }) {
  const s = useS();
  const key = threadId ? `t:${threadId}` : channelId;
  const c = chanOf(s, channelId);
  const [text, setText] = useState(() => get().drafts[key] ?? '');
  const [files, setFiles] = useState<ComposerAttachment[]>([])
  const [readingFiles, setReadingFiles] = useState(false);
  const [auto, setAuto] = useState<Auto | null>(null);
  const [idx, setIdx] = useState(0);
  const [also, setAlso] = useState(false);
  const [showFormat, setShowFormat] = useState(true);
  const [emoji, openEmoji, closeEmoji] = useAnchor();
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const latest = useRef(text);
  latest.current = text;

  useEffect(() => {
    if (autoFocus) ta.current?.focus();
    return () => {
      if (get().me === s.me) A.draft(key, latest.current.trim() ? latest.current : '');
    };
  }, [key, autoFocus, s.me]);

  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 260) + 'px';
  }, [text]);

  if (!c) return null;

  if (!threadId && !canPost(s, c)) {
    return (
      <div className="composer-locked">
        <Icon name="megaphone" size={16} />
        <span>
          Only organisers post in <strong>#{c.name}</strong>. You can still react, and reply in threads.
        </span>
      </div>
    );
  }

  const compute = (value: string, caret: number): Auto | null => {
    const before = value.slice(0, caret);
    const slash = /^\/([a-z]*)$/i.exec(before);
    if (slash) {
      const items = COMMANDS.filter((x) => x.name.startsWith(slash[1].toLowerCase())).map((x) => ({
        key: x.name,
        insert: `/${x.name} `,
        lead: <Icon name="zap" size={15} />,
        label: `/${x.name}${x.hint ? ' ' + x.hint : ''}`,
        hint: x.desc,
      }));
      return items.length ? { start: 0, items, title: 'Commands' } : null;
    }
    const m = /(^|[\s(])([@#:])([\p{L}\p{N}._+-]*)$/u.exec(before);
    if (!m) return null;
    const trigger = m[2];
    const q = m[3].toLowerCase();
    const start = caret - q.length - 1;
    const st = get();
    if (trigger === '@') {
      const users = Object.values(st.users)
        .filter((u) => u.handle.includes(q) || u.name.toLowerCase().includes(q))
        .sort((a, b) => {
          const am = c.members.includes(a.id) ? 0 : 1;
          const bm = c.members.includes(b.id) ? 0 : 1;
          const as = a.name.toLowerCase().startsWith(q) ? 0 : 1;
          const bs = b.name.toLowerCase().startsWith(q) ? 0 : 1;
          return as - bs || am - bm || a.name.localeCompare(b.name);
        })
        .slice(0, 7)
        .map<Suggestion>((u) => ({
          key: u.id,
          insert: `@${u.handle} `,
          lead: <Avatar user={u} size={20} presence />,
          label: u.name + (u.id === st.me ? ' (you)' : ''),
          hint: u.role === 'app' ? 'App' : [u.title, u.org].filter(Boolean).join(', '),
        }));
      const special =
        c.kind === 'channel'
          ? ['here', 'channel']
              .filter((w) => w.startsWith(q))
              .map<Suggestion>((w) => ({
                key: w,
                insert: `@${w} `,
                lead: <Icon name="megaphone" size={15} />,
                label: `@${w}`,
                hint: w === 'here' ? 'Notify everyone active in this channel' : 'Notify everyone in this channel',
              }))
          : [];
      const items = [...users, ...special];
      return items.length ? { start, items, title: 'People' } : null;
    }
    if (trigger === '#') {
      const items = st.channels
        .filter((x) => x.kind === 'channel' && (!x.isPrivate || x.joined) && x.name.includes(q))
        .sort((a, b) => Number(b.joined) - Number(a.joined) || a.name.localeCompare(b.name))
        .slice(0, 8)
        .map<Suggestion>((x) => ({ key: x.id, insert: `#${x.name} `, lead: channelGlyph(x), label: x.name, hint: x.joined ? x.topic : 'Not joined' }));
      return items.length ? { start, items, title: 'Channels' } : null;
    }
    if (q.length < 2) return null;
    const items = searchEmoji(q, 8).map<Suggestion>(([ch, name]) => ({ key: ch, insert: ch + ' ', lead: <span className="auto-emoji">{ch}</span>, label: `:${name.replace(/ /g, '_')}:` }));
    return items.length ? { start, items, title: 'Emoji' } : null;
  };

  const update = (value: string, caret: number) => {
    setText(value);
    const next = compute(value, caret);
    setAuto(next);
    setIdx(0);
    A.draft(key, value.trim() ? value : '');
    if (value.trim() && !value.startsWith('/')) A.iAmTyping(channelId, key);
    else A.iAmTyping(channelId, key, false);
  };

  const setCaret = (pos: number, end = pos) => {
    window.requestAnimationFrame(() => {
      ta.current?.focus();
      ta.current?.setSelectionRange(pos, end);
    });
  };

  const choose = (item: Suggestion) => {
    const el = ta.current;
    if (!el || !auto) return;
    const caret = el.selectionStart;
    const value = text.slice(0, auto.start) + item.insert + text.slice(caret);
    setText(value);
    setAuto(null);
    setCaret(auto.start + item.insert.length);
  };

  const wrap = (pre: string, post = pre) => {
    const el = ta.current;
    if (!el) return;
    const a = el.selectionStart;
    const b = el.selectionEnd;
    const sel = text.slice(a, b);
    update(text.slice(0, a) + pre + sel + post + text.slice(b), a + pre.length);
    setCaret(a + pre.length, b + pre.length);
  };

  const prefixLines = (prefix: string | ((i: number) => string)) => {
    const el = ta.current;
    if (!el) return;
    const a = text.lastIndexOf('\n', el.selectionStart - 1) + 1;
    let b = text.indexOf('\n', el.selectionEnd);
    if (b < 0) b = text.length;
    const block = text
      .slice(a, b)
      .split('\n')
      .map((line, i) => (typeof prefix === 'string' ? prefix : prefix(i)) + line)
      .join('\n');
    update(text.slice(0, a) + block + text.slice(b), a + block.length);
    setCaret(a + block.length);
  };

  const insert = (str: string) => {
    const el = ta.current;
    const a = el ? el.selectionStart : text.length;
    const b = el ? el.selectionEnd : text.length;
    const value = text.slice(0, a) + str + text.slice(b);
    update(value, a + str.length);
    setCaret(a + str.length);
  };

  const send = () => {
    if (readingFiles || (!text.trim() && !files.length)) return;
    A.iAmTyping(channelId, key, false);
    submit(channelId, text, { threadId, attachments: files, alsoChannel: threadId ? also : undefined });
    latest.current = '';
    setText('');
    setFiles([]);
    setAuto(null);
    setAlso(false);
    A.draft(key, '');
    ta.current?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (auto) {
      if (e.key === 'ArrowDown') return e.preventDefault(), setIdx((i) => (i + 1) % auto.items.length);
      if (e.key === 'ArrowUp') return e.preventDefault(), setIdx((i) => (i - 1 + auto.items.length) % auto.items.length);
      if (e.key === 'Enter' || e.key === 'Tab') return e.preventDefault(), choose(auto.items[idx]);
      if (e.key === 'Escape') return e.preventDefault(), e.stopPropagation(), setAuto(null);
    }
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'b') return e.preventDefault(), wrap('*');
    if (mod && e.key.toLowerCase() === 'i') return e.preventDefault(), wrap('_');
    if (mod && e.shiftKey && e.key.toLowerCase() === 'x') return e.preventDefault(), wrap('~');
    if (mod && e.shiftKey && e.key.toLowerCase() === 'c') return e.preventDefault(), wrap('`');
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
      return;
    }
    if (e.key === 'ArrowUp' && !text) {
      const st = get();
      const mine = st.messages.filter((m) => m.userId === st.me && !m.kind && m.channelId === channelId && (threadId ? m.threadId === threadId : !m.threadId));
      const last = mine[mine.length - 1];
      if (last) {
        e.preventDefault();
        A.editing(last.id);
      }
    }
  };

  const addFiles = async (list: FileList | null) => {
    if (!list || readingFiles) return;
    const selected = Array.from(list);
    if (fileInput.current) fileInput.current.value = '';
    const available = ATTACHMENT_LIMIT - files.length;
    const accepted = selected.filter((file) => file.size <= FILE_LIMIT);
    if (accepted.length !== selected.length) A.toast(`Each attachment can be up to ${humanSize(FILE_LIMIT)}.`);
    if (accepted.length > available) A.toast(`You can attach up to ${ATTACHMENT_LIMIT} files per message.`);
    if (!available || !accepted.length) return;
    setReadingFiles(true);
    const results = await Promise.allSettled(accepted.slice(0, available).map((file) =>
      new Promise<ComposerAttachment>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
          const dataUrl = String(reader.result);
          if (/^data:image\/(png|jpe?g|gif|webp);base64,/.test(dataUrl)) {
            resolve({ type: 'image', name: file.name, dataUrl });
          } else {
            const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'file';
            resolve({ type: 'file', name: file.name, size: humanSize(file.size), ext, content: dataUrl.split(',')[1] });
          }
        };
        reader.readAsDataURL(file);
      }),
    ));
    const ready = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
    setFiles((current) => [...current, ...ready].slice(0, ATTACHMENT_LIMIT));
    if (ready.length !== results.length) A.toast('Some attachments could not be read.');
    setReadingFiles(false);
  };

  const label = c.kind === 'dm' ? chanLabel(s, c) : '#' + c.name;
  const placeholder = threadId ? 'Reply in thread' : `Message ${label}`;
  const typing = (s.typing[key] ?? []).map((u) => s.users[u]?.name.split(' ')[0]).filter(Boolean);
  const canSend = !readingFiles && (!!text.trim() || files.length > 0);

  const fmt: [string, string, () => void][] = [
    ['bold', 'Bold (⌘B)', () => wrap('*')],
    ['italic', 'Italic (⌘I)', () => wrap('_')],
    ['strike', 'Strikethrough (⌘⇧X)', () => wrap('~')],
    ['link', 'Link', () => insert('https://')],
    ['olist', 'Numbered list', () => prefixLines((i) => `${i + 1}. `)],
    ['list', 'Bulleted list', () => prefixLines('- ')],
    ['quote', 'Quote', () => prefixLines('> ')],
    ['code', 'Code (⌘⇧C)', () => wrap('`')],
    ['codeblock', 'Code block', () => wrap('```\n', '\n```')],
  ];

  return (
    <div className="composer-wrap">
      <div className="composer">
        {auto && (
          <div className="auto" role="listbox" aria-label={auto.title}>
            <div className="auto-title">{auto.title}</div>
            {auto.items.map((it, i) => (
              <button
                key={it.key}
                role="option"
                aria-selected={i === idx}
                className={'auto-item' + (i === idx ? ' is-on' : '')}
                onMouseEnter={() => setIdx(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(it);
                }}
              >
                <span className="auto-lead">{it.lead}</span>
                <span className="auto-label">{it.label}</span>
                {it.hint && <span className="auto-hint">{it.hint}</span>}
              </button>
            ))}
            <div className="auto-foot">
              <kbd>↑</kbd>
              <kbd>↓</kbd> to move, <kbd>Enter</kbd> to choose, <kbd>Esc</kbd> to close
            </div>
          </div>
        )}
        {showFormat && (
          <div className="composer-format">
            {fmt.map(([icon, title, run], i) => (
              <span key={icon} className="fmt-wrap">
                {(i === 3 || i === 4 || i === 6 || i === 7) && <span className="fmt-sep" />}
                <button className="fmt-btn" title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={run}>
                  <Icon name={icon} size={16} />
                </button>
              </span>
            ))}
          </div>
        )}
        <textarea
          ref={ta}
          rows={1}
          value={text}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => update(e.target.value, e.target.selectionStart)}
          onKeyDown={onKey}
          onClick={(e) => setAuto(compute(text, e.currentTarget.selectionStart))}
          onBlur={() => window.setTimeout(() => setAuto(null), 120)}
        />
        {files.length > 0 && (
          <div className="composer-files">
            {files.map((f, i) => (
              <span key={i} className="chip">
                {f.type === 'image' && f.dataUrl ? <img src={f.dataUrl} alt="" /> : <Icon name="file" size={15} />}
                <span>{'name' in f ? f.name : 'Attachment'}</span>
                <button onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))} aria-label="Remove attachment">
                  <Icon name="x" size={13} />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="composer-bar">
          <input ref={fileInput} type="file" multiple hidden onChange={(e) => addFiles(e.target.files)} />
          <button className="fmt-btn round" title="Attach a file" aria-label="Attach a file" disabled={readingFiles || files.length >= ATTACHMENT_LIMIT} onClick={() => fileInput.current?.click()}>
            <Icon name="plus" size={16} />
          </button>
          <button className={'fmt-btn' + (showFormat ? ' is-on' : '')} title="Show or hide formatting" aria-label="Show or hide formatting" onClick={() => setShowFormat((v) => !v)}>
            <span className="aa">Aa</span>
          </button>
          <button className="fmt-btn" title="Emoji" aria-label="Emoji" onClick={openEmoji}>
            <Icon name="smile" size={17} />
          </button>
          <button className="fmt-btn" title="Mention someone" aria-label="Mention someone" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(text && !/\s$/.test(text) ? ' @' : '@')}>
            <Icon name="at" size={17} />
          </button>
          <button
            className="fmt-btn"
            title="Commands"
            aria-label="Commands"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (!text) update('/', 1);
              setCaret(1);
            }}
            disabled={!!text}
          >
            <Icon name="zap" size={16} />
          </button>
          <span className="composer-spacer" />
          <button className={'send-btn' + (canSend ? ' is-ready' : '')} onClick={send} disabled={!canSend} aria-label="Send message" title="Send (Enter)">
            <Icon name="send" size={16} />
          </button>
        </div>
      </div>
      <div className="composer-under">
        {threadId && c.kind === 'channel' ? (
          <label className="also">
            <input type="checkbox" checked={also} onChange={(e) => setAlso(e.target.checked)} />
            Also send to #{c.name}
          </label>
        ) : (
          <span />
        )}
        <span className="typing" aria-live="polite">
          {typing.length > 0 && (
            <>
              <span className="dots">
                <i />
                <i />
                <i />
              </span>
              {typing.join(' and ')} {typing.length === 1 ? 'is' : 'are'} typing
            </>
          )}
        </span>
        <span className="composer-tip">
          <kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line
        </span>
      </div>
      {emoji && (
        <Popover anchor={emoji} onClose={closeEmoji} placement="top-start">
          <EmojiPicker
            onPick={(e) => {
              closeEmoji();
              insert(e);
            }}
          />
        </Popover>
      )}
    </div>
  );
}
