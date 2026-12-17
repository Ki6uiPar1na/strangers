import { useState, useCallback } from 'react';
import { api } from '../../services/api';
import { useSession } from '../../context/SessionContext';
import { useChat } from '../../hooks/useChat';
import { Landing } from '../Landing/Landing';
import { ChatRoom } from '../Chat/ChatRoom';
import { VerifyStudent } from '../Chat/VerifyStudent';
import { PageSpinner } from '../common/Spinner';

export function AppLayout() {
  const { session, loading: sessionLoading, refresh } = useSession();
  const [showChat, setShowChat] = useState(false);
  const [needsVerify, setNeedsVerify] = useState(false);

  const {
    status, inChat, connected, leftNotice, justConnected, room, messages, partner, partnerTyping, error, activeUsers, searchingCount, markSeen, reactToMessage,
    gender, setGender, preferredGender, setPreferredGender, findMatch, sendMessage, emitTyping, emitStopTyping,
    nextChat, reportUser, blockUser, reset, setError,
  } = useChat();

  const handleStartChat = useCallback(() => {
    if (!session?.verified) {
      setNeedsVerify(true);
      return;
    }
    setGender('other');
    setPreferredGender('any');
    setShowChat(true);
    findMatch('other', 'any');
  }, [session, setGender, setPreferredGender, findMatch]);

  const handleVerifyStudent = useCallback(async (roll, reg) => {
    return api.verifyStudent(roll, reg);
  }, []);

  const handleVerifyPhone = useCallback(async (phone) => {
    await api.verifyPhone(phone);
    await refresh();
    setNeedsVerify(false);
    setGender('other');
    setPreferredGender('any');
    setShowChat(true);
    findMatch('other', 'any');
  }, [refresh, setGender, setPreferredGender, findMatch]);

  const handleBackToHome = useCallback(() => {
    if (status === 'matched' || status === 'searching' || status === 'partner_disconnected') {
      nextChat();
    }
    setShowChat(false);
    reset();
  }, [status, nextChat, reset]);

  const handleNextChat = useCallback(() => {
    setGender('other');
    setPreferredGender('any');
    nextChat();
  }, [setGender, setPreferredGender, nextChat]);

  if (sessionLoading) return <PageSpinner />;

  if (needsVerify && !session?.verified) {
    return <VerifyStudent onVerifyStudent={handleVerifyStudent} onVerifyPhone={handleVerifyPhone} onBack={() => setNeedsVerify(false)} />;
  }

  if (!showChat) {
    return <Landing onStartChat={handleStartChat} activeUsers={activeUsers} />;
  }

  return (
    <ChatRoom
      status={status}
      inChat={inChat}
      connected={connected}
      leftNotice={leftNotice}
      justConnected={justConnected}
      room={room}
      messages={messages}
      partner={partner}
      partnerTyping={partnerTyping}
      sendMessage={sendMessage}
      markSeen={markSeen}
      reactToMessage={reactToMessage}
      emitTyping={emitTyping}
      emitStopTyping={emitStopTyping}
      nextChat={handleNextChat}
      reportUser={reportUser}
      blockUser={blockUser}
      error={error}
      setError={setError}
      activeUsers={activeUsers}
      searchingCount={searchingCount}
      onBack={handleBackToHome}
    />
  );
}
