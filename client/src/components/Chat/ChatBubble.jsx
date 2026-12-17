import { useState, useRef } from 'react';
import { SmilePlus, Check, CheckCheck, Reply } from 'lucide-react';
import { useSession } from '../../context/SessionContext';

const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

export function ChatBubble({ message, onReact, onReply, partnerName, firstInGroup = true, lastInGroup = true }) {
  const { session } = useSession();
  const isOwn = message.senderId === session?.id;
  const [picking, setPicking] = useState(false);
  const [custom, setCustom] = useState('');
  const reactions = message.reactions || [];
  const quote = message.replyTo;
  const quoteName = quote ? (quote.senderId === session?.id ? 'You' : (partnerName || 'Nazrulian')) : '';

  // Swipe right to reply (touch / pen), like Messenger. touch-action: pan-y lets the page
  // scroll vertically while horizontal drags come to us instead of being taken by the browser.
  const [dx, setDx] = useState(0);
  const drag = useRef(null);
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse') return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, locked: false, buzzed: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const mx = (e.clientX - d.x) * (isOwn ? -1 : 1); // own messages swipe left, theirs swipe right
    const my = e.clientY - d.y;
    if (!d.locked) {
      if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) { drag.current = null; return; }
      if (mx > 12) { d.locked = true; e.currentTarget.setPointerCapture?.(e.pointerId); }
    }
    if (d.locked) {
      const v = Math.max(0, Math.min(mx, 80));
      setDx(v);
      if (v >= 55 && !d.buzzed) { d.buzzed = true; navigator.vibrate?.(15); }
      if (v < 55) d.buzzed = false;
    }
  };
  const endDrag = (e, cancelled) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!cancelled && d.locked && dx >= 55 && onReply) onReply(message);
    setDx(0);
    drag.current = null;
  };

  const groups = reactions.reduce((acc, r) => {
    acc[r.emoji] = acc[r.emoji] || { count: 0, mine: false };
    acc[r.emoji].count += 1;
    if (r.senderId === session?.id) acc[r.emoji].mine = true;
    return acc;
  }, {});
  const hasReactions = Object.keys(groups).length > 0;

  const react = (emoji) => {
    onReact?.(message.id, emoji);
    setPicking(false);
  };

  // Take the first emoji from whatever the user typed/pasted with their keyboard.
  const submitCustom = (e) => {
    e.preventDefault();
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    for (const { segment } of seg.segment(custom)) {
      if (/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(segment)) {
        react(segment);
        setCustom('');
        return;
      }
    }
    setCustom('');
  };

  // Messenger/Telegram-style corners: the side facing the edge is squarer inside a group.
  const r = 'rounded-[18px]';
  const corners = isOwn
    ? `${r} ${!firstInGroup ? 'rounded-tr-md' : ''} ${!lastInGroup ? 'rounded-br-md' : 'rounded-br-md'}`
    : `${r} ${!firstInGroup ? 'rounded-tl-md' : ''} ${!lastInGroup ? 'rounded-bl-md' : 'rounded-bl-md'}`;

  const time = new Date(message.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div id={`msg-${message.id}`} className={`group flex ${isOwn ? 'justify-end' : 'justify-start'} animate-slide-up flex-shrink-0 ${firstInGroup ? 'mt-3' : 'mt-1'} ${hasReactions ? 'mb-4' : ''}`}>
      <div className={`max-w-[80%] sm:max-w-[65%] flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
        <div
          className={`relative flex items-center gap-1 ${isOwn ? 'flex-row-reverse' : ''}`}
          style={{ touchAction: 'pan-y', transform: dx ? `translateX(${isOwn ? -dx : dx}px)` : undefined, transition: dx ? 'none' : 'transform .18s ease' }}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove}
          onPointerUp={(e) => endDrag(e, false)} onPointerCancel={(e) => endDrag(e, true)}
        >
          {dx > 8 && (
            <span
              className={`absolute top-1/2 ${isOwn ? '-right-10' : '-left-10'} w-7 h-7 rounded-full bg-white/15 flex items-center justify-center text-white pointer-events-none`}
              style={{ opacity: Math.min(dx / 55, 1), transform: `translateY(-50%) scale(${dx >= 55 ? 1.15 : 0.8})` }}
            >
              <Reply size={15} />
            </span>
          )}
          <div className="relative">
            {quote && (
              <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                <span className="text-[11px] text-white/50 mb-0.5 px-1 flex items-center gap-1">
                  <Reply size={11} />
                  {isOwn ? 'You replied to ' : `${partnerName || 'Nazrulian'} replied to `}
                  {quote.senderId === message.senderId ? (isOwn ? 'yourself' : 'themselves') : (quote.senderId === session?.id ? 'you' : (partnerName || 'Nazrulian'))}
                </span>
                <button
                  type="button"
                  onClick={() => document.getElementById(`msg-${quote.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                  className={`max-w-full px-3 pt-1.5 pb-4 rounded-[16px] text-[13px] leading-snug text-left text-white/70 ${
                    isOwn ? 'bg-rose-950/70' : 'bg-white/10'
                  }`}
                >
                  <span className="block line-clamp-1 break-words [overflow-wrap:anywhere]">{quote.content}</span>
                </button>
              </div>
            )}
            <div
              onDoubleClick={() => react('❤️')}
              className={`${quote ? '-mt-3 relative' : ''} pl-3.5 pr-3 pt-2 pb-1.5 text-[15px] leading-snug break-words [overflow-wrap:anywhere] shadow-sm ${corners} ${
                isOwn
                  ? 'bg-gradient-to-br from-red-500 to-rose-600 text-white'
                  : 'bg-[#2c1a20] text-white'
              }`}
            >
              <span className="whitespace-pre-wrap">{message.content}</span>
              <span className={`float-right ml-3 mt-2 flex items-center gap-0.5 text-[10px] leading-none ${isOwn ? 'text-white/70' : 'text-white/40'}`}>
                {time}
                {isOwn && (message.seenAt
                  ? <CheckCheck size={13} className="text-amber-300" aria-label="Seen" />
                  : <Check size={13} aria-label="Not seen" />)}
              </span>
              <span className="clear-both block" />
            </div>

            {hasReactions && (
              <div className={`absolute -bottom-3 flex gap-1 ${isOwn ? 'right-2' : 'left-2'}`}>
                {Object.entries(groups).map(([emoji, g]) => (
                  <button key={emoji} type="button" onClick={() => react(emoji)}
                    className={`text-xs px-1.5 py-0.5 rounded-full border shadow ${
                      g.mine ? 'border-amber-400/60 bg-[#3a1c24]' : 'border-white/10 bg-[#2c1a20]'
                    }`}>
                    {emoji}{g.count > 1 ? ` ${g.count}` : ''}
                  </button>
                ))}
              </div>
            )}
          </div>

          {onReply && (
            <button
              type="button"
              onClick={() => onReply(message)}
              className="p-1.5 rounded-full text-white/30 hover:text-white hover:bg-white/10 sm:opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
              title="Reply"
            >
              <Reply size={15} />
            </button>
          )}
          {onReact && (
            <button
              type="button"
              onClick={() => setPicking(p => !p)}
              className="p-1.5 rounded-full text-white/30 hover:text-white hover:bg-white/10 sm:opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
              title="React"
            >
              <SmilePlus size={15} />
            </button>
          )}
        </div>

        {picking && (
          <div className="flex items-center gap-1 mt-1.5 bg-[#2c1a20] border border-white/10 rounded-full px-2 py-1 shadow-lg">
            {EMOJIS.map(e => (
              <button key={e} type="button" onClick={() => react(e)}
                className="text-xl px-0.5 hover:scale-125 transition-transform">{e}</button>
            ))}
            <form onSubmit={submitCustom} className="flex items-center">
              <input
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="😀 any"
                maxLength={16}
                className="w-16 bg-transparent border-b border-white/20 text-base sm:text-sm text-white placeholder-white/30 focus:outline-none focus:border-amber-400/60 px-1"
              />
            </form>
          </div>
        )}

        {isOwn && lastInGroup && (
          <span className="text-[10px] text-white/40 mt-0.5 mr-1">{message.seenAt ? 'Seen' : 'Not seen'}</span>
        )}
      </div>
    </div>
  );
}
