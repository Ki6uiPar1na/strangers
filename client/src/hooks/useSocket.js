import { useCallback } from 'react';
import { getSocket } from '../services/socket';

export function useSocket() {
  const emit = useCallback((event, data, callback) => {
    const socket = getSocket();
    if (callback) {
      socket.emit(event, data, callback);
    } else {
      socket.emit(event, data);
    }
  }, []);

  return { emit };
}
