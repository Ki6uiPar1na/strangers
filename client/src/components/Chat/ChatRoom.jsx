import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, SkipForward, Flag, Ban, MessageCircle, Users, ChevronDown, Volume2, VolumeX } from 'lucide-react';
import { Modal } from '../common/Modal';
import { ChatBubble } from './ChatBubble';
import { TypingIndicator } from './TypingIndicator';
import { ReportModal } from './ReportModal';
import { Button } from '../common/Button';
import { useSession } from '../../context/SessionContext';
import { isSoundOn, setSoundOn } from '../../utils/sound';

export function ChatRoom({
  status,
  inChat,
  connected = true,
  leftNotice,
  justConnected,
  room,
  messages,
  partner,
  partnerTyping,
  sendMessage,
  markSeen,
  reactToMessage,
  emitTyping,
  emitStopTyping,
  nextChat,
  reportUser,
  blockUser,
  error,
  setError,
  activeUsers,
  searchingCount,
  onBack,
}) {
  const [input, setInput] = useState('');
  const [showReport, setShowReport] = useState(false);
  const [showBlock, setShowBlock] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [soundOn, setSoundOnState] = useState(isSoundOn());
  const [isTyping, setIsTyping] = useState(false);
  const [inactiveCountdown, setInactiveCountdown] = useState(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimerRef = useRef(null);
  const inactivityTimerRef = useRef(null);
  const lastActivityRef = useRef(Date.now());
  const { session } = useSession();

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    const t = setTimeout(scrollToBottom, 60);
    return () => clearTimeout(t);
  }, [replyingTo, scrollToBottom]);

  // Tell the partner their messages were seen while this tab is open.
  useEffect(() => {
    if (status !== 'matched' || !markSeen) return;
    const check = () => {
      if (document.visibilityState === 'visible' && messages.some(m => m.senderId !== session?.id && !m.seenAt)) markSeen();
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [messages, status, markSeen, session?.id]);

  useEffect(() => {
    setReplyingTo(null);
    inputRef.current?.focus();
    setInactiveCountdown(null);
    lastActivityRef.current = Date.now();
  }, [room]);

  useEffect(() => {
    if (messages.length > 0) {
      lastActivityRef.current = Date.now();
      setInactiveCountdown(null);
    }
  }, [messages.length]);

  const resetActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    setInactiveCountdown(null);
  }, []);

  const canChat = status === 'matched' && connected;

  // Status changes appear as a popup from the top and vanish by themselves.
  const [toast, setToast] = useState(null);
  const statusKey = !connected ? 'offline'
    : status === 'partner_disconnected' ? 'left'
    : status === 'searching' ? 'finding'
    : status === 'matched' ? 'connected' : null;
  useEffect(() => {
    if (!statusKey || (statusKey === 'finding' && !inChat)) return;
    const name = partner?.nickname;
    const map = {
      offline: { text: 'Connecting...', tone: 'amber' },
      finding: { text: 'Finding...', tone: 'blue' },
      connected: { text: 'Connected', tone: 'green' },
      left: { text: `${name || 'Your partner'} left`, tone: 'red' },
    };
    setToast({ ...map[statusKey], k: Date.now() });
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusKey, room?.code]);

  const handleSend = () => {
    if (!input.trim() || !canChat) return;
    sendMessage(input, replyingTo?.id);
    setReplyingTo(null);
    setInput('');
    setIsTyping(false);
    emitStopTyping();
    clearTimeout(typingTimerRef.current);
    resetActivity();
    // keep the keyboard open, like Messenger / Telegram
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') setReplyingTo(null);
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
    resetActivity();
    if (!isTyping) {
      setIsTyping(true);
      emitTyping();
    }
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      setIsTyping(false);
      emitStopTyping();
    }, 2000);
  };

  if (status === 'searching' && !inChat) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80dvh] px-4 animate-fade-in">
        <div className="glass rounded-2xl p-6 sm:p-12 text-center max-w-md w-full space-y-6">
          <div className="relative inline-flex">
            <div className="w-20 h-20 glass rounded-2xl flex items-center justify-center">
              <Users className="w-8 h-8 text-neon-blue" />
            </div>
            <div className="absolute -top-1 -right-1">
              <span className="relative flex h-4 w-4">
                <span className="animate-ping absolute inset-0 rounded-full bg-neon-blue opacity-75" />
                <span className="relative rounded-full h-4 w-4 bg-neon-blue" />
              </span>
            </div>
          </div>
          <h3 className="text-xl font-semibold">Finding your match</h3>
          <p className="text-dark-300 text-sm">Looking for someone to chat with...</p>
          <p className="text-xs text-dark-400">
            {activeUsers} user{activeUsers !== 1 ? 's' : ''} online
            {searchingCount > 0 ? ` · ${searchingCount} searching` : ''}
          </p>
          <div className="flex justify-center">
            <div className="w-10 h-10 border-2 border-dark-500 border-t-neon-blue rounded-full animate-spin" />
          </div>
          <Button variant="secondary" size="sm" onClick={onBack}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  if ((status === 'idle' || !room) && !(inChat && (status === 'searching' || status === 'partner_disconnected'))) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80dvh] px-4 animate-fade-in">
        <div className="glass rounded-2xl p-6 sm:p-12 text-center max-w-md w-full space-y-6">
          <div className="w-20 h-20 glass rounded-2xl flex items-center justify-center mx-auto">
            <MessageCircle className="w-8 h-8 text-neon-purple" />
          </div>
          <h3 className="text-xl font-semibold">No Active Chat</h3>
          <p className="text-dark-300 text-sm">
            Find a match to start chatting with someone new.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col app-height overflow-hidden max-w-[680px] w-full mx-auto">
      {toast && (
        <div
          key={toast.k}
          role="status"
          className="fixed left-1/2 z-50 top-[calc(env(safe-area-inset-top)+0.75rem)] animate-drop-in pointer-events-none"
        >
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#241017]/95 border border-white/15 shadow-2xl text-sm font-semibold text-white whitespace-nowrap">
            <span className={`w-2.5 h-2.5 rounded-full ${
              toast.tone === 'green' ? 'bg-green-400' : toast.tone === 'red' ? 'bg-red-500'
              : toast.tone === 'amber' ? 'bg-amber-400 animate-pulse' : 'bg-sky-400 animate-pulse'
            }`} />
            <span className={toast.tone === 'green' ? 'text-green-300' : toast.tone === 'red' ? 'text-red-300' : toast.tone === 'amber' ? 'text-amber-300' : ''}>{toast.text}</span>
          </div>
        </div>
      )}
      <div className="absolute top-0 inset-x-0 sm:relative z-20 sm:mx-2.5 sm:mt-2 sm:rounded-2xl bg-[#1b0b10]/55 sm:bg-[#1b0b10]/90 backdrop-blur-md sm:border border-b border-white/10 shadow-lg safe-top pl-3.5 pr-1.5 py-2 flex items-center gap-2.5 flex-shrink-0">
        <div className="relative flex-shrink-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-red-600 flex items-center justify-center shadow-md">
            <span className="text-lg font-extrabold text-white uppercase">{partner?.nickname?.charAt(0) || '?'}</span>
          </div>
          {status === 'matched' && connected && (
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-green-400 ring-2 ring-[#1b0b10]" />
          )}
        </div>
        <div className="flex-1 min-w-0 leading-tight">
          <p className="font-bold text-white truncate">{partner?.nickname || 'Nazrulian'}</p>
          <p className="text-[12px] text-dark-200 truncate">Anonymous Nazrulian</p>
        </div>
        <span className="flex-shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[12px] text-white">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
          <b className="font-semibold">{activeUsers}</b>
        </span>
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen(o => !o)}
            className="p-2 rounded-xl text-dark-100 hover:bg-white/10"
            aria-label="Chat options"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <ChevronDown size={22} className={`transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-20 min-w-[210px] p-1.5 rounded-2xl bg-[#241017] border border-white/10 shadow-2xl grid">
                <button role="menuitem" onClick={() => { setMenuOpen(false); nextChat(); }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-white hover:bg-white/10">
                  <SkipForward size={18} className="opacity-80" /> Next Nazrulian
                </button>
                <button role="menuitem" disabled={!partner || (status !== 'matched' && status !== 'partner_disconnected')} onClick={() => { setMenuOpen(false); setShowReport(true); }}
                  className="disabled:opacity-40 flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-red-400 hover:bg-white/10">
                  <Flag size={18} className="opacity-80" /> Report
                </button>
                <button role="menuitem" disabled={!partner || (status !== 'matched' && status !== 'partner_disconnected')} onClick={() => { setMenuOpen(false); setShowBlock(true); }}
                  className="disabled:opacity-40 flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-red-400 hover:bg-white/10">
                  <Ban size={18} className="opacity-80" /> Block
                </button>
                <button role="menuitem" onClick={() => { const next = !soundOn; setSoundOn(next); setSoundOnState(next); }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-white hover:bg-white/10">
                  {soundOn ? <Volume2 size={18} className="opacity-80" /> : <VolumeX size={18} className="opacity-80" />}
                  Sound: {soundOn ? 'on' : 'off'}
                </button>
                <button role="menuitem" onClick={() => { setMenuOpen(false); onBack(); }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-white hover:bg-white/10">
                  <MessageCircle size={18} className="opacity-80" /> Leave chat
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-3 pb-3 pt-[calc(4.25rem+env(safe-area-inset-top))] sm:pt-3 flex flex-col scrollbar-thin bg-cover bg-center sm:mx-2.5 sm:my-2 sm:rounded-[26px] sm:border border-white/10 sm:shadow-lg"
        style={{
          backgroundImage:
            "linear-gradient(rgba(18,6,10,0.86), rgba(18,6,10,0.86)), url('/chat-bg.jpg')",
          backgroundPosition: 'center 20%',
        }}
      >
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <p className="text-dark-200 text-sm">{status === 'searching' ? 'Finding a new Nazrulian...' : 'Say hello to start the conversation!'}</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <ChatBubble
            key={msg.id}
            message={msg}
            onReact={reactToMessage}
            onReply={status === 'matched' ? (m) => { setReplyingTo(m); inputRef.current?.focus(); } : undefined}
            partnerName={partner?.nickname}
            firstInGroup={i === 0 || messages[i - 1].senderId !== msg.senderId}
            lastInGroup={i === messages.length - 1 || messages[i + 1].senderId !== msg.senderId}
          />
        ))}
        {status === 'partner_disconnected' && (
          <p className="text-center text-xs text-white/70 py-2">{partner?.nickname || 'Your partner'} left the chat</p>
        )}
        {partnerTyping && <TypingIndicator />}
        <div ref={messagesEndRef} />
      </div>

      <div className="flex-shrink-0 sm:mx-2.5 sm:mb-2.5 pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:pb-[max(0.1rem,env(safe-area-inset-bottom))] bg-[#1b0b10]/95 sm:bg-transparent border-t border-white/10 sm:border-0">
        {error && (
          <div className="mx-2 mt-2 mb-1 px-3 py-2 bg-neon-blue/10 border border-neon-blue/20 rounded-lg text-xs text-neon-blue flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-2 text-dark-400 hover:text-white">&times;</button>
          </div>
        )}
        {status === 'partner_disconnected' ? (
          <div className="p-2 sm:p-[7px]">
            <button
              type="button"
              onClick={() => nextChat()}
              className="w-full h-12 rounded-full bg-gradient-to-br from-red-500 to-rose-600 text-white font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform shadow-lg"
            >
              <Users size={18} />
              Find next Nazrulian
            </button>
          </div>
        ) : (
        <>
        {replyingTo && (
          <div className="flex items-center gap-2 mx-2 mt-2 sm:mx-3 px-3 py-2 rounded-xl bg-white/10 border-l-[3px] border-amber-400">
            <div className="flex-1 min-w-0 text-sm leading-snug">
              <p className="text-[11px] font-semibold text-amber-300">
                Replying to {replyingTo.senderId === session?.id ? 'yourself' : (partner?.nickname || 'Nazrulian')}
              </p>
              <p className="text-white/80 truncate">{replyingTo.content}</p>
            </div>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setReplyingTo(null); inputRef.current?.focus(); }}
              className="p-1.5 text-white/60 hover:text-white text-lg leading-none" aria-label="Cancel reply">&times;</button>
          </div>
        )}
        <div className="flex items-end gap-2 p-2 sm:p-[7px] sm:rounded-[28px] sm:bg-[#1b0b10]/90 sm:backdrop-blur sm:border border-white/10 sm:shadow-lg">
          <button
            type="button"
            onClick={nextChat}
            disabled={status === 'searching'}
            className="disabled:opacity-40 flex-none h-11 px-4 rounded-full bg-white text-[#1b0b10] font-bold active:scale-95 transition-transform"
            title="Next Nazrulian"
          >
            Next
          </button>
          <input
            ref={inputRef}
            type="text"
            enterKeyHint="send"
            autoComplete="off"
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={canChat ? 'Type a message' : status === 'searching' ? 'Finding someone...' : 'Connecting...'}
            disabled={!canChat}
            maxLength={2000}
            className="flex-1 min-w-0 h-11 bg-white/10 rounded-full px-4 text-base text-white placeholder-white/40 focus:outline-none focus:bg-white/15 transition-colors"
          />
          <button
            type="button"
            // stop the button from stealing focus, so the keyboard stays up
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => e.preventDefault()}
            onTouchEnd={(e) => { e.preventDefault(); handleSend(); }}
            onClick={handleSend}
            disabled={!input.trim() || !canChat}
            className="w-11 h-11 flex-shrink-0 rounded-full bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-90"
          >
            <Send size={18} className="text-white -ml-0.5" />
          </button>
        </div>
        </>
        )}
      </div>

      <ReportModal
        open={showReport}
        onClose={() => setShowReport(false)}
        onSubmit={(reason, details) => { reportUser(reason, details); nextChat(); }}
      />

      <Modal open={showBlock} onClose={() => setShowBlock(false)} title="Block this user?">
        <div className="space-y-4">
          <p className="text-sm text-dark-200">
            The chat will end and you will not be matched with them again.
          </p>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setShowBlock(false)} className="flex-1">Cancel</Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={() => { blockUser(); setShowBlock(false); nextChat(); }}
            >
              Block
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
