import { useState, useCallback, useRef, useEffect } from 'react';
import { useSocket } from './useSocket';
import { getSocket } from '../services/socket';
import { api } from '../services/api';
import { useSession } from '../context/SessionContext';
import { playReceive, playSent, playReaction } from '../utils/sound';

export function useChat() {
  const { session } = useSession();
  const myIdRef = useRef(null);
  myIdRef.current = session?.id;
  const messagesRef = useRef([]);
  const [status, setStatus] = useState('idle');
  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [partner, setPartner] = useState(null);
  const [error, setError] = useState(null);
  const [activeUsers, setActiveUsers] = useState(0);
  const [searchingCount, setSearchingCount] = useState(0);
  const [inChat, setInChat] = useState(false);        // has matched at least once this visit: keep the chat screen between partners
  const [connected, setConnected] = useState(() => getSocket().connected);
  const [leftNotice, setLeftNotice] = useState(null); // { name } shown briefly when the partner leaves
  const [justConnected, setJustConnected] = useState(false);
  const partnerRef = useRef(null);
  const nextChatRef = useRef(null);
  const inChatRef = useRef(false);
  const wasDisconnectedRef = useRef(false);
  const leftTimerRef = useRef(null);
  const connTimerRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const findMatchRef = useRef(null);
  const statusRef = useRef(status);
  statusRef.current = status;
  messagesRef.current = messages;
  partnerRef.current = partner;
  inChatRef.current = inChat;

  const [gender, setGender] = useState(null);
  const [preferredGender, setPreferredGender] = useState(null);

  const { emit } = useSocket();

  const findMatch = useCallback((g, pref) => {
    const myGender = g || gender || 'other';
    const myPref = pref || preferredGender || 'any';
    setStatus('searching');
    setError(null);
    setSearchingCount(0);
    api.matchActive().then(d => {
      if (d.searching !== undefined) setSearchingCount(d.searching);
    }).catch(() => {});
    emit('find-match', { gender: myGender, preferredGender: myPref }, (res) => {
      if (res?.error) {
        setError(res.error);
        setStatus('idle');
      }
    });
  }, [emit, gender, preferredGender]);

  findMatchRef.current = findMatch;

  const handleMatched = useCallback((data) => {
    setRoom({ code: data.roomCode, icebreaker: data.icebreaker });
    setPartner({ nickname: data.partnerNickname, id: data.partnerId || null });
    setStatus('matched');
    setInChat(true);
    setLeftNotice(null);
    setJustConnected(true);
    clearTimeout(connTimerRef.current);
    connTimerRef.current = setTimeout(() => setJustConnected(false), 3000);
    setMessages([]);
    setError(null);
    api.getMessages(data.roomCode)
      .then(res => setMessages(res.messages))
      .catch(() => {});
  }, []);

  const handleNewMessage = useCallback((data) => {
    if (data.senderId !== myIdRef.current) playReceive();
    setMessages(prev => [...prev, data]);
  }, []);

  const handleSeen = useCallback((data) => {
    setMessages(prev => prev.map(m =>
      m.senderId !== data.readerId && !m.seenAt ? { ...m, seenAt: data.seenAt } : m));
  }, []);

  const handleReaction = useCallback((data) => {
    // Sound only when the other person adds a new reaction (not for your own, or removals).
    const before = messagesRef.current.find(m => m.id === data.messageId)?.reactions || [];
    const added = (data.reactions || []).some(r =>
      r.senderId !== myIdRef.current && !before.some(b => b.senderId === r.senderId && b.emoji === r.emoji));
    if (added) playReaction();
    setMessages(prev => prev.map(m => m.id === data.messageId ? { ...m, reactions: data.reactions } : m));
  }, []);

  const handleTyping = useCallback(() => {
    setPartnerTyping(true);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => setPartnerTyping(false), 3000);
  }, []);

  const handleStopTyping = useCallback(() => {
    setPartnerTyping(false);
  }, []);

  const handleRoomClosed = useCallback((data) => {
    if ((statusRef.current === 'searching' || statusRef.current === 'partner_disconnected') && data?.reason !== 'opened-elsewhere') return;
    setRoom(null);
    // keep the partner's name when we're showing "<name> left"
    if (statusRef.current !== 'partner_disconnected') setPartner(null);
    setMessages([]);
    setPartnerTyping(false);
    setStatus(prev => prev === 'searching' || prev === 'partner_disconnected' ? prev : 'idle');
  }, []);

  const handleBanned = useCallback((data) => {
    setError(data.message || 'You have been banned');
    setStatus('banned');
  }, []);

  const handlePartnerDisconnected = useCallback(() => {
    if (statusRef.current !== 'matched') return;
    // Stay in the chat screen with the messages in place; the user taps "Find next Nazrulian".
    setPartnerTyping(false);
    setStatus('partner_disconnected');
  }, []);

  const handleActiveUsers = useCallback((data) => {
    setActiveUsers(data.count || 0);
  }, []);

  useEffect(() => {
    const socket = getSocket();
    socket.on('matched', handleMatched);
    socket.on('new-message', handleNewMessage);
    socket.on('messages-seen', handleSeen);
    socket.on('message-reaction', handleReaction);
    socket.on('typing', handleTyping);
    socket.on('stop-typing', handleStopTyping);
    socket.on('room-closed', handleRoomClosed);
    socket.on('banned', handleBanned);
    socket.on('partner-disconnected', handlePartnerDisconnected);
    socket.on('active-users', handleActiveUsers);
    const onDisconnect = () => {
      wasDisconnectedRef.current = true;
      setConnected(false);
    };
    const onConnect = () => {
      setConnected(true);
      // After a network drop the server closed our chat: look for someone new automatically.
      if (wasDisconnectedRef.current && inChatRef.current && statusRef.current !== 'partner_disconnected') {
        wasDisconnectedRef.current = false;
        nextChatRef.current?.(true);
      }
      wasDisconnectedRef.current = false;
    };
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    socket.on('connect', onConnect);
    return () => {
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onDisconnect);
      socket.off('connect', onConnect);
      socket.off('matched', handleMatched);
      socket.off('new-message', handleNewMessage);
      socket.off('messages-seen', handleSeen);
      socket.off('message-reaction', handleReaction);
      socket.off('typing', handleTyping);
      socket.off('stop-typing', handleStopTyping);
      socket.off('room-closed', handleRoomClosed);
      socket.off('banned', handleBanned);
      socket.off('partner-disconnected', handlePartnerDisconnected);
      socket.off('active-users', handleActiveUsers);
    };
  }, []);

  const sendMessage = useCallback((content, replyTo) => {
    if (!room?.code || !content.trim()) return;
    emit('send-message', { content: content.trim(), roomCode: room.code, replyTo: replyTo || undefined });
    playSent();
  }, [emit, room]);

  const markSeen = useCallback(() => {
    if (room?.code) emit('mark-seen', { roomCode: room.code });
  }, [emit, room]);

  const reactToMessage = useCallback((messageId, emoji) => {
    if (room?.code) emit('react-message', { roomCode: room.code, messageId, emoji });
  }, [emit, room]);

  const emitTyping = useCallback(() => {
    if (room?.code) emit('typing', { roomCode: room.code });
  }, [emit, room]);

  const emitStopTyping = useCallback(() => {
    if (room?.code) emit('stop-typing', { roomCode: room.code });
  }, [emit, room]);

  const nextChat = useCallback((keepMessages = false) => {
    setStatus('searching');
    setRoom(null);
    if (keepMessages !== true) {
      setPartner(null);
      setMessages([]);
    }
    setPartnerTyping(false);
    setError(null);
    setSearchingCount(0);
    api.matchActive().then(d => {
      if (d.searching !== undefined) setSearchingCount(d.searching);
    }).catch(() => {});
    emit('next-chat', { gender, preferredGender }, (res) => {
      if (res?.error) {
        setError(res.error);
        setStatus('idle');
      } else {
        emit('find-match', { gender, preferredGender });
      }
    });
  }, [emit, gender, preferredGender]);
  nextChatRef.current = nextChat;

  const reportUser = useCallback((reason, details) => {
    if (!partner) return;
    emit('report-user', {
      reportedSessionId: partner.id,
      reason, details,
      roomCode: room?.code,
      messages: messages.map(m => ({
        sender: m.senderId === partner.id ? 'reported' : 'reporter',
        content: m.content,
        timestamp: m.sentAt || new Date().toISOString(),
      })),
    }, (res) => {
      if (res?.reported) setError('Report submitted. Thank you.');
    });
  }, [emit, partner, room, messages]);

  const blockUser = useCallback(() => {
    if (!partner?.id) return;
    emit('block-user', { blockedSessionId: partner.id });
  }, [emit, partner]);

  const reset = useCallback(() => {
    setStatus('idle');
    setRoom(null);
    setPartner(null);
    setMessages([]);
    setPartnerTyping(false);
    setError(null);
    setInChat(false);
    setLeftNotice(null);
  }, []);

  return {
    status, inChat, connected, leftNotice, justConnected, room, messages, partner, partnerTyping, error, activeUsers, searchingCount,
    findMatch, sendMessage, markSeen, reactToMessage, emitTyping, emitStopTyping,
    gender, setGender, preferredGender, setPreferredGender, nextChat, reportUser, blockUser, reset, setError,
  };
}
