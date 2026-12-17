import { io } from 'socket.io-client';
import { getSessionId, getDeviceId } from './api';

let socket;

export function getSocket() {
  if (!socket) {
    socket = io('/', {
      auth: (cb) => cb({ sessionId: getSessionId(), deviceId: getDeviceId() }),
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socket.on('connect', () => {
      console.log('[AnonChat] Socket connected');
    });

    socket.on('connect_error', (err) => {
      console.error('[AnonChat] Socket connection error:', err.message);
    });

    socket.on('disconnect', (reason) => {
      console.log('[AnonChat] Socket disconnected:', reason);
    });
  }
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
