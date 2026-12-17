import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setSessionId, getSessionId, deviceHintsReady } from '../services/api';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  const initSession = useCallback(async () => {
    try {
      await deviceHintsReady;
      const hasSession = getSessionId();
      if (hasSession) {
        const data = await api.getSession();
        setSession(data);
      } else {
        const data = await api.createSession();
        setSession(data);
      }
    } catch (err) {
      console.error('Session init error:', err);
      try {
        const data = await api.createSession();
        setSession(data);
      } catch {
        console.error('Failed to create session');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initSession();
  }, [initSession]);

  const updateMood = async (mood) => {
    try {
      await api.updateMood(mood);
      setSession(prev => ({ ...prev, mood }));
    } catch (err) {
      console.error('Update mood error:', err);
    }
  };

  const updateGender = async (gender, preferredGender) => {
    try {
      const data = await api.updateGender(gender, preferredGender);
      setSession(prev => ({ ...prev, gender, preferredGender: data.preferredGender }));
    } catch (err) {
      console.error('Update gender error:', err);
    }
  };

  return (
    <SessionContext.Provider value={{ session, loading, updateMood, updateGender, refresh: initSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
