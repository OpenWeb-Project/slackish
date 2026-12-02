import { useRef, useState } from 'react';
import { EMOJI, emojiName, searchEmoji } from './emoji';
import { A, useS } from './store';

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const s = useS();
  const [q, setQ] = useState('');
  const [hover, setHover] = useState<[string, string] | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const results = q.trim() ? searchEmoji(q) : null;

  const pick = (e: string) => {
    A.useEmoji(e);
    onPick(e);
  };

  const cell = (ch: string, name: string, key: string) => (
    <button
      key={key}
      className="emoji-cell"
      onClick={() => pick(ch)}
      onMouseEnter={() => setHover([ch, name])}
      onFocus={() => setHover([ch, name])}
      aria-label={name}
    >
      {ch}
    </button>
  );

  return (
    <div className="emoji-picker">
      <div className="emoji-tabs" role="tablist">
        {EMOJI.map((c) => (
          <button
            key={c.id}
            className="emoji-tab"
            title={c.label}
            aria-label={c.label}
            onClick={() => {
              setQ('');
              window.setTimeout(() => scroller.current?.querySelector(`[data-cat="${c.id}"]`)?.scrollIntoView({ block: 'start' }), 0);
            }}
          >
            {c.icon}
          </button>
        ))}
      </div>
      <input className="emoji-search" autoFocus placeholder="Search emoji, try kiwi or chur" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search emoji" />
      <div className="emoji-scroll" ref={scroller}>
        {results ? (
          results.length ? (
            <div className="emoji-grid">{results.map(([ch, name]) => cell(ch, name, 'r' + ch))}</div>
          ) : (
            <p className="emoji-none">No emoji match "{q}". Try a simpler word.</p>
          )
        ) : (
          <>
            <h5>Recently used</h5>
            <div className="emoji-grid">{s.recentEmoji.map((ch) => cell(ch, emojiName(ch), 'recent' + ch))}</div>
            {EMOJI.map((c) => (
              <div key={c.id} data-cat={c.id}>
                <h5>{c.label}</h5>
                <div className="emoji-grid">{c.items.map(([ch, name]) => cell(ch, name.split(' ')[0], c.id + ch))}</div>
              </div>
            ))}
          </>
        )}
      </div>
      <div className="emoji-foot">
        {hover ? (
          <>
            <span className="emoji-preview">{hover[0]}</span>
            <code>:{hover[1].replace(/ /g, '_')}:</code>
          </>
        ) : (
          <span className="emoji-hint">Type : in a message to search as you write</span>
        )}
      </div>
    </div>
  );
}
